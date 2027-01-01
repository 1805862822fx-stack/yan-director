'use strict';
(()=>{
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s)),Y=Yan,A=YanAgent;
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(a,t,c='',props='')=>'<button type="button" class="'+c+'" data-a="'+a+'" '+props+'>'+h(t)+'</button>';
const field=(k,t,v='',type='text',attrs='')=>'<label>'+h(t)+'<input name="'+k+'" type="'+type+'" value="'+h(v)+'" '+attrs+'></label>';
const area=(k,t,v='',n=2,attrs='')=>'<label>'+h(t)+'<textarea name="'+k+'" rows="'+n+'" '+attrs+'>'+h(v)+'</textarea></label>';
const sel=(k,opts,v,t='')=>'<label>'+h(t)+'<select name="'+k+'" aria-label="'+h(t||k)+'">'+(Array.isArray(opts)?opts.map(x=>[x,x]):Object.entries(opts)).map(([x,y])=>'<option value="'+h(x)+'" '+(String(v)===String(x)?'selected':'')+'>'+h(y)+'</option>').join('')+'</select></label>';
const block=(...s)=>'<div class="'+(['','','pair','trio','quart'][s.length]||'pair')+'">'+s.join('')+'</div>';
let timer,tab=0,one=true,at=0,frame=0,playing=false,token=0,history=[],links=new Map(),music='',results,offsets=[],total=0,p=Y.sample(),backend={ready:false},pending=false;
const storeKey='yan-director-v03-rc2', dialog=$('#dialog'), audio=$('#audio');
const room=YanRoomUI({$,h,btn,field,area,block,sel,modal,toast,download,copy,get:()=>({p,at}),install,go});
const sheet=YanSheetUI({$,h,btn,area,field,sel,block,modal,toast,download,get:()=>({p,at}),install,go,room});
const screening=YanScreening({$,modal,btn,toast,get:()=>({p,frame}),go,room});
function theme(dark){
 document.documentElement.classList.toggle('light',!dark);$('#theme').textContent=dark?'浅色':'深色';
}
try{theme(localStorage.getItem('yan-light')==='dark')}catch{theme(false)}
const current=()=>p.shots[at], demo=()=>p.origin==='原创示例', pic=(s,t,small=false)=>YanStage({...s,demo:demo()},p.mode,t,p.ratio,small);
const state=()=>JSON.stringify({p,at});
function save(){
 try{localStorage.setItem(storeKey,state());$('#saved').textContent='已存至本机'}catch{$('#saved').textContent='请另存工程'}
 $('#undo').disabled=!history.length;
}
function toast(s){
 if(dialog.open){$('#err').textContent=s;return}
 const el=$('#notice');el.textContent=s;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3400);
}
function modal(title,html){
 stop();dialog.innerHTML='<div class="spread"><h2>'+h(title)+'</h2>'+btn('close','×','plain close','aria-label="关闭"')+'</div><div class="dlg">'+html+'<div id="err" class="error" role="status"></div></div>';
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function form(title,body,label,fn){
 modal(title,'<form>'+body+'<button class="primary" type="submit">'+h(label)+'</button></form>');
 $('#dialog form').onsubmit=async e=>{e.preventDefault();if(pending)return;try{await fn(Object.fromEntries(new FormData(e.target)))}catch(err){toast(err.message)}};
}
function record(){
 history.push(state());
 while(history.length>1&&(history.length>20||history.reduce((n,s)=>n+s.length,0)>32*1024*1024))history.shift();
}
function clearMedia(){stop();screening.clear();for(const l of links.values())URL.revokeObjectURL(l.url);links.clear();audio.removeAttribute('src');if(music)URL.revokeObjectURL(music);music='';$('#music').textContent='♫ 加载母轨'}
function install(data,i=0,fresh=false){
 const next=Y.normalize(data);stop();record();if(fresh)clearMedia();p=next;at=Math.min(i,p.shots.length-1);frame=Y.tc(p,current());if(dialog.open)dialog.close();
 $('#search').value='';$('#filter').selectedIndex=0;draw();save();
}
function restore(x){let v=JSON.parse(x);p=Y.normalize(v.p);at=Math.max(0,Math.min(p.shots.length-1,Number(v.at)||0));frame=Y.tc(p,current())}
try{const saved=localStorage.getItem(storeKey);if(saved)restore(saved)}catch{toast('本机缓存无法恢复，已打开原创示例。')}
function buildRail(){
 const q=$('#search').value.toLowerCase().trim(),f=$('#filter').value;let prev='',html='';
 p.shots.forEach((s,i)=>{
 if((f!=='全部'&&s.status!==f)||![s.id,Y.key(s),s.subject,s.action,s.beats].join(' ').toLowerCase().includes(q))return;
 if(s.scene!==prev){prev=s.scene;html+='<div class="part"><span>'+h(s.scene+'   /   '+(s.beats||'未命名'))+'</span><small>'+p.shots.filter(x=>x.scene===s.scene).length+' 镜</small></div>'}
 html+='<button class="item '+(i===at?'on':'')+'" data-i="'+i+'" title="'+h(s.action)+'"><div class="thumb" data-thumb="'+i+'"></div><div class="rowtext"><div class="spread"><b>'+h(s.id)+'</b><small class="mono">'+Y.sec(s.frames,p.fps)+'s</small><i title="'+s.status+'" data-state="'+s.status+'"></i></div><div>'+h(s.action)+'</div></div></button>';
 });
 $('#rail').innerHTML=html||'<p class="muted inset">没有匹配的镜头</p>';
 observer.disconnect();all('[data-thumb]').forEach(el=>observer.observe(el));
}
function centerRail(){
 const rail=$('#rail'),el=$('#rail .on');if(!el)return;
 const v=rail.getBoundingClientRect(),r=el.getBoundingClientRect();
 if(r.top<v.top||r.bottom>v.bottom)rail.scrollTop+=r.top-v.top-v.height/2+r.height/2;
 if(r.left<v.left||r.right>v.right)rail.scrollLeft+=r.left-v.left-v.width/2+r.width/2;
}
const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
 if(!isIntersecting||!target.isConnected)return;
 const s=p.shots[+target.dataset.thumb],l=links.get(s.id);if(l&&!l.video){const img=document.createElement('img');img.src=l.url;target.replaceChildren(img)}else target.innerHTML=pic(s,.55,true);observer.unobserve(target);
}),{root:$('#rail'),rootMargin:'250px'});
function draw(){
 total=0;offsets=p.shots.map(s=>{let v=total;total+=s.frames;return v});frame=Math.max(offsets[at],Math.min(frame,offsets[at]+current().frames-1));
 $('#roomOpen').textContent='导演交接'+(p.room?.rev?' · '+p.room.rev:'');
 $('#title').textContent=p.title;$('#meta').textContent=p.ratio+'   /   '+p.fps+' FPS';$('#origin').textContent=p.origin;
 $('#stats').textContent=p.shots.filter(s=>s.status==='通过').length+' / '+p.shots.length+' 通过';
 $('#length').textContent='/ '+Y.clock(total,p.fps);$('#scrub').max=total-1;
 $('#strip').style.gap=p.shots.length>100?'0':'1px';
 $('#strip').innerHTML=p.shots.map((s,i)=>'<span style="flex:'+s.frames+' 1 0" title="'+s.id+'">'+(s.frames/total>0.085?s.id:'')+'</span>').join('');
 buildRail();select();paint();$('#undo').disabled=!history.length;
}
function select(){
 const s=current(), l=links.get(s.id);
 all('#rail .item.on').forEach(el=>el.classList.remove('on'));$('#rail [data-i="'+at+'"]')?.classList.add('on');centerRail();
 all('#strip span').forEach((el,i)=>el.classList.toggle('on',i===at));
 $('#scene').textContent=Y.key(s)+'   /   '+(s.beats||s.subject||s.id);$('#stageType').textContent=l?'查看 / 更换素材':'＋ 挂载分镜或回片';
 $('#slate').textContent=s.id+'  /  '+(l?(l.video?'回片 · 静音':'参考图'):'调度示意')+'  /  '+s.lens+' MM';
 $('#media').replaceChildren();$('#stage').innerHTML='';
 if(l){const el=document.createElement(l.video?'video':'img');el.src=l.url;el.muted=true;el.playsInline=true;el.onerror=()=>toast('本机浏览器无法解码这份素材。');if(l.video)el.onloadedmetadata=()=>{if(el.isConnected){el.currentTime=Math.min(el.duration,(Y.sourceIn(s)+frame-offsets[at])/p.fps);if(playing)el.play().catch(()=>{})}};$('#media').append(el)}
 $('#shotname').innerHTML='<span class="accent mono">'+s.id+'</span>　'+h((s.sourceId&&s.sourceId!==s.id?s.sourceId+' / ':'')+(s.subject||s.beats||'镜头调度'));
 $('#story').innerHTML='<div class="chiprow">'+[s.size,s.move,s.lens+' mm',s.frames+' 帧 / '+Y.sec(s.frames,p.fps)+' s',s.status].map(x=>'<span class="tag">'+h(x)+'</span>').join('')+'</div><p class="action">'+h(s.action)+'</p><div class="details">'+[['起幅',s.start],['落幅',s.end],['声音',s.sound],['对白',s.dialogue],['接戏',s.check],['运镜',s.camera]].filter(x=>x[1]).map(([a,b])=>'<span>'+a+'</span><div>'+h(b)+'</div>').join('')+'</div>';
 results=A.diagnose(p,s);
 $('#coach').innerHTML=btn('recommend','砚 · 建议 ↗')+'<div>'+h([...results.local,results.advice].join(' '))+'<br>'+btn('director-review','查看本镜复核 · '+results.cards.length+' 项','plain')+'</div>';
 panel();
}
function paint(){
 const s=current(),pos=frame-offsets[at],vid=$('#media video');
 $('#clock').textContent=Y.clock(frame,p.fps);$('#framelabel').textContent='镜内 '+pos+'  /  全片 '+frame+' F';$('#scrub').value=frame;
 if(!links.has(s.id))$('#stage').innerHTML=pic(s,pos/Math.max(1,s.frames-1));
 if(vid&&vid.readyState&&(!playing||Math.abs(vid.currentTime-(pos+Y.sourceIn(s))/p.fps)>.18))vid.currentTime=Math.min(vid.duration,(pos+Y.sourceIn(s))/p.fps);
}
function stop(){playing=false;token++;$('#play').textContent='▶';audio.pause();$('#media video')?.pause()}
function seek(f){frame=Math.max(0,Math.min(total-1,Math.round(f)));const i=offsets.findLastIndex(o=>o<=frame);if(i!==at){at=i;select()}paint()}
function go(i){if(i<0||i>=p.shots.length)return;stop();seek(offsets[i]);centerRail();save()}
function play(){
 if(playing){stop();return}
 if(frame===total-1)seek(0);
 const st=performance.now(),f=frame,n=++token;playing=true;$('#play').textContent='Ⅱ';
 if(music){audio.currentTime=f/p.fps;audio.play().catch(()=>toast('音轨无法播放，请检查格式。'))}
 $('#media video')?.play().catch(()=>{});
 function loop(t){if(!playing||n!==token)return;const v=f+Math.floor((t-st)*p.fps/1000);if(v!==frame)seek(v);if(v>=total){stop();return}requestAnimationFrame(loop)}
 requestAnimationFrame(loop);
}
function textPrompt(){return Y.prompt(p,one?[current()]:Y.shotsOf(p,current()),one)}
function panel(){
 const s=current(),g=Y.shotsOf(p,s),issues=results.flags;
 all('#tabs button').forEach((e,i)=>{e.classList.toggle('on',tab===i);e.setAttribute('aria-selected',tab===i)});
 $('#tabs button:last-child').textContent='校验'+(issues.length?' ('+issues.length+')':'');
 const local=issues.filter(x=>x.id===s.id);
 let html='';
 if(tab===0){
 const needed=Y.totalNeeded(s);
 html='<div class="seg">'+btn('one','单镜补拍',one?'on':'')+btn('group','整组生成 · '+g.length+' 镜',!one?'on':'')+'</div>'+
 block(sel('model',Y.models,p.model,'提示词格式'),sel('ref',['组合参考','已有首帧'],s.ref,'当前镜头参考'))+
 '<div class="spread"><h3>'+h(one?s.id:Y.key(s))+' <small> / '+Y.sec(one?needed:Y.sum(g),p.fps)+' 秒</small></h3>'+btn('copy','复制提示词','primary')+'</div>'+
 '<textarea id="prompt" readonly aria-label="完整提示词">'+h(textPrompt())+'</textarea>'+
 '<div class="muted">'+(one?'净 '+s.frames+' 帧 ＋ 首 '+s.head+' 帧 ＋ 尾 '+s.tail+' 帧。源片至少 '+needed+' 帧。':'整组按净帧连续切换，单镜余量不计入整组。')+'</div>'+
 '<div class="rule"><div class="spread"><b>参考素材</b>'+btn('assets','配置素材','plain')+'</div><p class="muted">'+h(s.asset||'尚未登记挂载顺序')+'</p>'+
 (p.sheet?'<p class="muted">已按制作单筛选提示词参考顺序。请另查正文、返修要求与附件。</p>'+btn('sheet','核对制作单','plain'):'')+'</div>'+
 (local.length?btn('checks','本镜有 '+local.length+' 条核对项  →','wide'):'')+
 btn('room-tab','参考分工与节拍  ↗','wide','data-page="1"')+
 '<p class="muted">只生成文本。提交前按所用平台实际顺序核对素材和时长限制。</p>';
 }else if(tab===1){
 html='<div class="spread"><h3>'+s.id+' · 第 '+s.take+' 版</h3>'+btn('media','查看素材')+'</div><div class="tip">建议命名　'+h(Y.version(s))+'<br>源片最短 '+Y.totalNeeded(s)+' 帧，净用 '+s.frames+' 帧。</div>'+
 field('clip','回片文件名',s.clip,'text','placeholder="'+Y.version(s)+'"')+
 block(field('source','同帧率源片总帧 · 未知填 0',s.source,'number','min="0" max="500000"'),field('sourceIn','源入帧 · 默认跳过首余量',s.sourceIn??'','number','min="0" max="500000" placeholder="'+s.head+'"'))+
 '<p class="muted">已存源区间 ['+Y.sourceIn(s)+', '+(Y.sourceIn(s)+s.frames)+')，出帧不含。此处按原速处理。</p>'+
 area('note','验收意见 / 下版修改要求',s.note,3,'placeholder="例：人物手别错误，保留落幅"')+
 '<p class="muted">更改后点下方状态保存。通过前请人工复看表演、方向、道具和声音。</p>'+
 block(btn('review','待验收'),btn('reject','标记返修','danger'))+btn('accept','通过并采用','primary')+
 btn('take','保留记录，开下一版')+
 '<details><summary>历史记录 ('+s.log.length+')</summary>'+s.log.slice().reverse().map(x=>'<p>'+h(x)+'</p>').join('')+'</details>';
 }else{
 html='<div class="spread"><h3>制作核对</h3>'+btn('settings','项目设置')+'</div><div class="tip"><strong>'+issues.filter(x=>x.kind==='需修正').length+' 项冲突 · '+issues.length+' 条记录</strong>'+h(results.advice)+'</div>'+
 '<p class="muted">按登记信息比对。未分析画面像素，也不替代人工验收。点击条目定位镜头。</p>'+
 block(btn('director-review','导演复核'),btn('baseline','对照锁定版'))+
 '<div class="issues">'+issues.map((x,i)=>'<button class="issue" data-issue="'+i+'" data-kind="'+x.kind+'"><b>'+h(x.id||'时间线')+' · '+x.kind+'</b>'+h(x.msg)+'</button>').join('')+'</div>'+
 '<div class="rule"><h3>建议先试拍</h3><p class="muted">优先核对复杂接触、快速切换、环绕和对白。</p></div><div class="chiprow">'+results.risks.slice(0,5).map(x=>btn('jump',x.id,'','data-id="'+x.id+'"')).join('')+'</div>'+btn('report','下载校验报告');
 }
 $('#inspector').innerHTML=html;
}
function edit(add=false){
 let s=current();
 if(add)s={...s,id:'F'+Y.pad(1+Math.max(...p.shots.map(x=>+x.id.slice(1))),3),beats:'补镜',start:s.end,action:'',end:'',cue:s.continuity,continuity:'',note:'',clip:'',source:0,status:'待生成',sound:'',locationSound:'',event:'',dialogue:'',speaker:'',voice:'',readFrames:0,afterFrames:0,log:[],take:1,asset:''};
 form((add?'新增 ':'编辑 ')+s.id,
 block(field('scene','场号',s.scene,'text','pattern="S[0-9]{2,5}" required'),field('group','镜组',s.group,'text','pattern="P[0-9]{2,5}" required'),field('beats','叙事意图',s.beats))+
 field('subject','主体',s.subject)+area('action','主动作',s.action,2,'required')+
 block(area('start','起幅',s.start),area('end','落幅',s.end))+
 block(sel('size',Y.sizes,s.size,'景别'),sel('move',Y.moves,s.move,'运镜'),field('lens','焦距 mm',s.lens,'number','min="8" max="400" required'))+
 block(...[['frames','净帧'],['head','首余帧'],['tail','尾余帧']].map(([k,t])=>field(k,t,s[k],'number','min="'+(k==='frames'?1:0)+'" max="'+(k==='frames'?36000:3000)+'" required')))+
 field('sound','后期声音与音乐切点 · 不进视频提示词',s.sound)+
 field('locationSound','同期环境与动作拟音 · 写入视频提示词',s.locationSound||'','text','maxlength="300" placeholder="例　近处两次轻敲，门外脚步声渐远。不要填配乐或音色编号。"')+area('check','接戏要求',s.check)+
 '<details><summary>表演、对白与连续性标记</summary>'+field('role','人物与场景设定',s.role)+field('camera','详细运镜',s.camera)+block(field('cue','接入状态代号',s.cue),field('continuity','交出状态代号',s.continuity))+block(field('dialogue','逐字台词',s.dialogue),field('event','跨镜台词编号',s.event))+
 block(field('speaker','说话角色',s.speaker||'','text','maxlength="80"'),field('voice','音色代号',s.voice||'','text','maxlength="80"'))+
 block(field('readFrames','实读帧数',s.readFrames||0,'number','min="0" max="18000000"'),field('afterFrames','另留反应帧',s.afterFrames||0,'number','min="0" max="18000000"'))+
 '<p class="muted">实读未知填 0。反应只加没和说话重叠的部分。跨镜时，后续连续镜只填同一台词编号。</p></details>'+
 (add?'':block(btn('remove','移除此镜','danger',p.shots.length===1?'disabled':''),btn('assets','参考素材'))),
 add?'在当前镜后插入':'保存镜头',d=>{
 const next=structuredClone(p);const item={...s,...d};
 if(add){delete item.sourceIn;delete item.direction;delete item.sourceId;}
 if(!add&&s.status==='通过'&&Object.keys(d).some(k=>String(s[k]??(['readFrames','afterFrames'].includes(k)?0:''))!==d[k]))item.status='待验收';
 next.shots.splice(at+(add?1:0),add?0:1,item);install(next,at+(add?1:0));
 });
}
function settings(){
 form('项目设置',field('title','片名',p.title,'text','maxlength="80" required')+area('brief','故事梗概',p.brief,3)+area('style','全片视觉约束',p.style,3)+
 block(sel('mode',Y.modes,p.mode,'导演方法'),sel('ratio',Y.ratios,p.ratio,'画幅'))+
 block(field('limit','参考数量上限',p.limit,'number','min="0" max="100"'),field('groupSec','整组上限 / 秒',p.groupSec,'number','min="0" max="600"'),field('target','目标总帧',p.target,'number','min="0" max="10000000"'))+
 '<p>0 表示不设置。当前 '+p.fps+' fps，实际 '+total+' 帧。为保护回剪点，工程建立后锁定帧率。更换方法只改变调度模板，保留已有分镜。</p>',
 '保存设置',d=>install({...p,...d},at));
}
function assets(){
 const s=current();
 form('素材核对 · '+s.id,'<p>每个素材用一致的代号或文件名。用中文逗号或换行分隔。待用清单与实际提交的顺序分别登记，系统会检查漏项和超限。</p>'+
 area('required','必需素材 · 例  主角母版，蓝色信封，镜头预演',s.required,4)+area('asset','实际挂载清单 · 按提交顺序',s.asset,4)+
 field('limit','全片参考数量上限 · 0 不限制',p.limit,'number','min="0" max="100"')+
 '<p>这里登记素材标识。工作台预览的文件不会自动发送给视频模型。</p>','保存并检查',d=>{
 const next=structuredClone(p);next.limit=d.limit;Object.assign(next.shots[at],{required:d.required,asset:d.asset});install(next,at);tab=2;panel()
 });
}
function newProject(){
 form('新建短片',area('brief','创作命题 · 一句话描述想拍什么','',3,'required maxlength="3000" placeholder="例如，流水线工人每天都要给自己的时间盖上合格章。"')+
 field('title','片名（可选）','')+block(sel('mode',{auto:'自动判断',...Y.modes},'auto','创作方法'),sel('ratio',Y.ratios,'16:9','画幅'))+
 block(field('seconds','时长 / 秒',30,'number','min="5" max="1800" required'),sel('fps',[24,25,30],24,'帧率'))+
 block(field('subject','主角','','text','placeholder="流水线工人"'),field('prop','关键道具','','text','placeholder="打卡钟"'),field('place','主要空间','','text','placeholder="车间"'))+
 area('style','美术与摄影（留空用默认）','',2)+
 '<p>离线草稿用主角、道具、地点和时长套用镜头结构。想按故事自由编剧，可复制导演指令交给对话模型，把 JSON 结果粘回下方。仅在点击调用时才会向已配置的模型提供商发送此表文字。</p>'+
 block(btn('briefcopy','复制导演指令'),btn('direct',backend.ready?'调用模型生成':'模型未配置','',backend.ready?'':'disabled'))+
 '<details><summary>粘贴模型返回的 JSON</summary>'+area('result','模型稿','',5)+btn('pasteplan','校验并载入模型稿','wide')+'</details>',
 '生成离线结构草稿',d=>{delete d.result;install(Y.plan(d),0,true)});
}
function promptData(){
 const form=$('#dialog form');if(!form.reportValidity())return;
 const b=Object.fromEntries(new FormData(form));const raw=b.result;delete b.result;
 return {b,raw,instruction:A.instruction(b)};
}
function toJson(t){return JSON.parse(t.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}
async function direct(){
 const info=promptData();if(!info||pending)return;
 const {b,instruction}=info,el=$('[data-a="direct"]');pending=true;el.disabled=true;el.textContent='分镜生成中…';
 const frm=$('#dialog form');
 try{
 const r=await fetch('/api/direct',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:instruction})});const data=await r.json();
 if(!r.ok)throw Error(data.error||'模型调用未完成。');
 if(!frm.isConnected||!dialog.open)return;
 frm.elements.result.value=JSON.stringify(data.result,null,2);
 install(A.accept(data.result,b),0,true);
 }catch(e){if(frm.isConnected&&dialog.open)toast('未更改原工程。'+e.message+' 可检查粘贴区或生成离线草稿。')}
 finally{pending=false;el.disabled=false;el.textContent='调用模型生成'}
}
function starters(){
 const tasks=Object.keys(YanRoom.starters),paths=Object.keys(YanRoom.routes);
 modal('创作者任务卡','<p>选择眼下这一步。只复制空白模板，在你使用的助手里补入愿意分享的材料。这张卡不读取当前工程。</p>'+
 block(sel('stageTask',tasks,tasks[0],'这次要做什么'),sel('storyRoute',paths,paths[0],'创作路径'))+
 area('starterText','待复制的任务','',10,'readonly')+
 '<p class="muted">盲读、仅记录不带路径提示。先把同一份无答案的材料分给双方，之后再交换意见。需要回填工作台时，请用「新建」中的导演指令。</p>'+
 block(btn('starter-copy','复制空白任务','primary'),btn('help','查看使用指南')));
 const task=$('[name=stageTask]'),route=$('[name=storyRoute]');
 const update=()=>{
   route.disabled=['审稿与盲读','只记意见'].includes(task.value);
   $('[name=starterText]').value=YanRoom.starter(route.value,task.value);
   $('#err').textContent='';
 };
 task.onchange=update;route.onchange=update;update();
}
function samples(){
 modal('原创示例 · 选择创作方法','<p>选择项目示例会替换当前工作区，请先另存工程。只想试听可选择下方四秒练习，保留当前工程与素材。</p>'+
 Object.keys(Y.modes).map(k=>{const v=Y.sample(k);return '<button class="example" data-sample="'+k+'"><div class="thumb">'+YanStage({...v.shots[0],demo:true},k,.5,'16:9',true)+'</div><div><strong>'+v.title+'　<small>'+Y.modes[k]+'</small></strong>'+h(v.brief)+'</div></button>'}).join('')+
 btn('study','先试一次 · 红椅盲听练习（不改工程）','primary')+block(btn('room-demo','双人互审示例 · 红椅错拍'),btn('sheet-example','制作核对示例 · 晚了四帧'))+block(btn('starters','创作者任务卡'),btn('json','先另存当前工程')));
}
function download(name,bytes,type='text/plain;charset=utf-8'){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([bytes],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function copy(t){
 try{await navigator.clipboard.writeText(t);toast('已复制到剪贴板。')}catch{
 const a=document.createElement('textarea');a.value=t;(dialog.open?dialog:document.body).append(a);a.select();const ok=document.execCommand('copy');if(ok)a.remove();else if(!dialog.open)modal('手动复制',area('copy','文本',t,10));toast(ok?'已复制。':'请选中文本手动复制。')
 }}
function review(kind){
 const s=current(),formData=Object.fromEntries(all('#inspector [name]').map(e=>[e.name,e.value]));
 if(!all('#inspector [name]').every(e=>e.reportValidity()))return;
 const n=structuredClone(p),x=n.shots[at];Object.assign(x,formData);x.source=+x.source;if(x.sourceIn==='')delete x.sourceIn;else x.sourceIn=+x.sourceIn;
 if(kind==='accept'){
 x.status='通过';
 const problem=Y.inspect(n).find(z=>z.kind==='需修正'&&z.id===s.id);if(problem){toast(problem.msg);return}
 if(!x.source){toast('请登记实际可用帧数。');return}
 }else if(kind==='reject'){
 if(!x.note.trim()){toast('先写下返修原因，便于下一版对照。');return}x.status='返修'
 }else if(kind==='review')x.status='待验收';
 x.log.push(['v'+x.take,x.status,x.clip,x.source+' 帧','源入 '+Y.sourceIn(x),x.action,x.note].filter(Boolean).join(' · '));
 if(kind==='take'){x.take++;x.clip='';x.source=0;delete x.sourceIn;x.status='待生成';drop(s.id)}
 install(n,at);toast(kind==='take'?'已开新版本，上一版保留在记录中。':'已保存验收结果。');
}
function drop(id){const l=links.get(id);if(l)URL.revokeObjectURL(l.url);links.delete(id)}
function media(){
 const s=current(),l=links.get(s.id);
 if(!l){$('#picture').click();return}
 modal('本地预览 · '+s.id,'<p>'+h(l.name)+'。本地文件引用在刷新时释放，导出包只保存手动登记的信息。</p><div id="localview"></div>'+block(btn('swap','更换素材'),btn('detach','解除预览'))+(l.video?btn('register','登记此回片，待验收','primary'):''));
 const el=document.createElement(l.video?'video':'img');el.style.cssText='width:100%;max-height:44vh;object-fit:contain';el.src=l.url;el.controls=true;$('#localview').append(el);
}
function showReview(){
 const s=current(), prev=p.shots[at-1], next=p.shots[at+1];
 const route=[[prev,'前镜交出',prev?.end],[s,'本镜动作',s.action],[next,'后镜接入',next?.start]];
 modal('导演复核 · '+s.id,
   '<div class="review-strip">'+route.map(([x,k,v])=>'<div><small>'+h(x?.id)+' '+k+'</small><p>'+h(x?(v||'待补记'):'—')+'</p></div>').join('')+'</div>'+
   '<p class="muted">依据命题、镜头文字及返修意见选出以下建议。请对照实片判断。</p>'+
   results.cards.map(c=>'<div class="review-card"><small>'+h(c.phase)+'</small><b>'+h(c.title)+'</b><p>'+h(c.action)+'</p><div>'+h(c.test)+'</div></div>').join('')+
   block(btn('baseline','对照锁定版'),btn('report','保存全片复核报告')));
}
function feedback(){
 const F=YanFeedback, options=k=>({'':'请选择',...F.labels[k]});
 modal('自愿反馈 · 仅本地预览',
   '<p>选三项即可预览。另附版本号、总镜数区间和当前返修镜数区间。没有片名、剧本、提示词、媒体、路径或账号。</p>'+
   block(sel('outcome',options('outcome'),'','建议有帮助吗？'),sel('topic',options('topic'),'','主要评价哪个环节？'))+
   sel('effort',options('effort'),'','与以往同类工作相比，返工量如何？')+
   '<pre id="preview" aria-live="polite">选完三项后显示完整内容</pre>'+
   '<label class="opt-in"><input type="checkbox" id="agree" disabled>我已核对上述内容，愿意生成这份本地反馈。</label>'+
   block(btn('save-feedback','保存 JSON','primary','disabled'),btn('copy-feedback','复制内容','','disabled'))+
   '<p class="muted">工作台不会自动发送。若愿意分享，请自行到有访问权限的 GitHub 仓库新建议题，仅粘贴上方 JSON。提交会显示账号，仓库公开后议题也可能公开。请勿附加工程或个人信息。</p>'+
   '<p class="muted">请使用你选择的项目维护者提供的反馈渠道。这里没有内置收件地址。</p>');
 const agree=$('#agree'), preview=$('#preview'), buttons=all('#dialog button[data-a$="-feedback"]');
 const enable=()=>buttons.forEach(b=>b.disabled=agree.disabled||!agree.checked);
 agree.onchange=enable;
 const selects=all('#dialog select');
 for(const el of selects)el.onchange=()=>{
   agree.checked=false;
   agree.disabled=selects.some(e=>!e.value);
   enable();
   preview.textContent='选完三项后显示完整内容';
   $('#err').textContent='';
   if(!agree.disabled)preview.textContent=JSON.stringify(F.create(p,Object.fromEntries(selects.map(e=>[e.name,e.value]))),null,2);
 };
}
function shareFeedback(saveFile){
 const agree=$('#agree');
 if(!agree?.checked||agree.disabled)return;
 const data=YanFeedback.validate(JSON.parse($('#preview').textContent));
 const text=JSON.stringify(data,null,2);
 if(saveFile){download('YAN_feedback.json',text,'application/json');toast('已请求保存到本机，未发送。')}
 else copy(text);
}
$('#baseline').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
   if(file.size>64*1024*1024)throw Error('工程文件超过 64 MiB。');
   const changes=YanReview.compare(toJson(await file.text()),p);
   modal('锁定版对照 · '+changes.length+' 处差异',
     '<p>'+h(file.name)+' → 当前工程。原稿未载入或改写。仅比对登记字段，不核验真实音画。</p>'+
     (changes.length?'<div class="diff-list">'+changes.map(x=>'<p><b>'+h(x.id)+'</b> '+h(x.what)+'</p>').join('')+'</div>':'<p>所查字段未见差异。</p>')+
     block(btn('baseline','选择其他版本'),btn('close','返回工作台','primary')));
 }catch(err){toast('无法对照。'+err.message)}
};
function handle(a,el){
 if(a==='starters'){starters();return}
 if(a==='starter-copy'){copy($('[name=starterText]').value);return}
 if(a==='sheet'){sheet.open();return}
 if(a==='sheet-example'){sheet.demo();return}
 if(a==='study'){YanRehearsal.open({$,btn,modal});return}
 if(a==='room-demo'){install(YanRoom.demo(),4,true);room.open(2);return}
 if(a==='room'||a.startsWith('room-')){room.handle(a,el);return}
 switch(a){
 case 'theme':{const dark=document.documentElement.classList.contains('light');theme(dark);try{localStorage.setItem('yan-light',dark?'dark':'light')}catch{}break}
 case 'close':if(room.discard()&&sheet.discard())dialog.close();break;
 case 'screen':screening.open();break;
 case 'director-review':showReview();break;
 case 'baseline':stop();$('#baseline').click();break;
 case 'feedback':feedback();break;
 case 'save-feedback':case 'copy-feedback':shareFeedback(a==='save-feedback');break;
 case 'new':newProject();break;
 case 'samples':samples();break;
 case 'settings':settings();break;
 case 'assets':assets();break;
 case 'edit':edit();break;
 case 'add':edit(true);break;
 case 'remove':if(p.shots.length>1){const n=structuredClone(p);n.shots.splice(at,1);install(n,at);toast('镜头已移除，可撤销。')}break;
 case 'recommend':if(results.next)go(p.shots.findIndex(x=>x.id===results.next));tab=2;panel();$('.desk').scrollTop=0;break;
 case 'jump':go(p.shots.findIndex(x=>x.id===el.dataset.id));break;
 case 'checks':tab=2;panel();break;
 case 'one':case 'group':one=a==='one';panel();break;
 case 'play':play();break;
 case 'back':go(at-1);break;
 case 'next':go(at+1);break;
 case 'copy':copy(textPrompt());break;
 case 'review':case 'reject':case 'accept':case 'take':review(a);break;
 case 'media':stop();media();break;
 case 'batch':modal('按镜号配分镜','<p>选择存放分镜的文件夹。工作台在浏览器本地查找 F001.jpg 或 01_F001.png 这样的文件，也支持 WebP。旧版工作包可直接选择「01_场景」。</p><p>优先匹配登记的相对路径。多个候选无法区分时跳过。已挂载的预览保留，不会更改模型挂载清单和验收状态。关闭页面后需重新配图。</p>'+btn('choosefolder','选择本地文件夹','primary'));break;
 case 'choosefolder':dialog.close();$('#batchfile').click();break;
 case 'swap':dialog.close();$('#picture').click();break;
 case 'detach':drop(current().id);dialog.close();draw();break;
 case 'register':{
 const x=$('#localview video');if(!Number.isFinite(x.duration)){toast('暂时读不到时长。');break}
 const n=structuredClone(p);delete n.shots[at].sourceIn;Object.assign(n.shots[at],{clip:links.get(current().id).name,source:Math.floor(x.duration*p.fps+.0001),status:'待验收'});tab=1;install(n,at);toast('已按工程帧率估算源帧数，采用前请复核。');break;
 }
 case 'music':stop();if(!music)$('#audiofile').click();else modal('母轨','<p>从工程第 0 帧同步播放，音频仅保留在本次会话中。</p>'+block(btn('changemusic','更换'),btn('mute','移除')));break;
 case 'changemusic':dialog.close();$('#audiofile').click();break;
 case 'mute':dialog.close();audio.removeAttribute('src');URL.revokeObjectURL(music);music='';$('#music').textContent='♫ 加载母轨';break;
 case 'undo':if(history.length){clearMedia();restore(history.pop());$('#search').value='';$('#filter').selectedIndex=0;draw();save();toast('已恢复上一版工程数据。临时媒体需要重新挂载。')}break;
 case 'briefcopy':{const info=promptData();if(info)copy(info.instruction);break}
 case 'direct':direct();break;
 case 'pasteplan':{const info=promptData();if(info)install(A.accept(toJson(info.raw),info.b),0,true);break}
 case 'json':download('YAN_'+current().id+'_project.json',JSON.stringify(p,null,2),'application/json');break;
 case 'load':stop();$('#jsonfile').click();break;
 case 'report':download('YAN_report.txt',Y.report(p));break;
 case 'export':modal('交付 · '+p.title,'<div class="tip"><strong>'+p.shots.length+' 镜 / '+new Set(p.shots.map(Y.key)).size+' 组 / '+total+' 帧</strong>工程校验有 '+results.flags.length+' 条信息，已采用 '+p.shots.filter(s=>s.status==='通过').length+' 镜。</div>'+
 (p.sheet?'<p>制作单另有 '+YanSheet.checks(p).length+' 条提醒。ZIP 包括资产清单、复核记录和当前时间线的试排字幕。过期字幕只留在工程里。</p>':'')+
 '<p>ZIP 含工程 JSON、镜组与单镜提示词、CSV 镜头表、EDL 剪辑占位和校验报告。无视频或音频。全包供内部协作，分享前请检查私人文字和路径。</p>'+btn('zip','下载 ZIP 制片包','primary')+block(btn('json','工程 JSON'),btn('csv','镜头表 CSV'),btn('edl','剪辑 EDL')));break;
 case 'zip':{
 const bytes=YanPack.build(p,{single:s=>Y.prompt(p,[s],true),group:g=>Y.prompt(p,g,false),report:()=>Y.report(p)});
 download('YAN_'+p.title.replace(/[^\w\u4e00-\u9fa5-]/g,'_')+'.zip',bytes,'application/zip');dialog.close();toast('制片包已生成。');break}
 case 'csv':download('YAN_shots.csv',YanPack.csv(p),'text/csv');break;
 case 'edl':download('YAN_cut.edl',YanPack.edl(p));break;
 case 'help':modal('砚 · 导演工作台',block(btn('starters','创作者任务卡'),btn('study','试试红椅盲听练习'))+btn('sheet','制作核对 · 资产、节奏、字幕与复盘')+'<h3>01　先决定拍什么</h3><p>新建时选择群像、剧情或隐喻。离线模式按字段搭出结构。也可复制导演指令交给对话模型，再粘回结果。源码包中的 studio.py 可连接配置好的模型。</p><h3>02　先试高风险镜头</h3><p>点「砚 · 建议」定位。方向键切镜，空格播放，拖动时间线逐帧看。图形是固定场景的调度示意，挂载本地图片或视频可替换它。母轨从零点播放，回片在主视图静音。</p><h3>03　以净帧回剪</h3><p>填写参考和回片后逐镜验收。生成前核查起幅、落幅与模型限制。EDL 是占位剪辑。用源码包的预演脚本可以由工程 JSON 生成 Blender 工程。</p><h3>04　复核与锁稿</h3><p>进入校验，点击导演复核连看三镜状态。对照锁定版只读取另存的工程 JSON。实读与额外反应在编辑镜头里登记。自愿反馈默认关闭，不上传内容。</p><h3>05　工程与隐私</h3><p>浏览器只自动保留最近一份项目数据。换项目或设备前请另存工程。可直接导入 V4.1 镜组映射或 StudioHub 的 timeline_parsed.json。撤销只还原数据。视觉示意与回片需人工校验。</p>'+'<h3>06　导演交接</h3><p>先标明版本、保护项和范围。分开记录独立意见、试验、技术检查与导演决定，交付前请核对实际文件。此版使用独立缓存，旧版工程请另存后导入。MIT · © 2026 YAN Director contributors。</p>'+block(btn('samples','打开示例'),btn('new','新建短片','primary')));break;
 }
}

dialog.addEventListener('cancel',e=>{if(!room.discard()||!sheet.discard())e.preventDefault()});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 try{
 const d=b.dataset;
 if(d.i!==undefined)go(+d.i);
 else if(d.tab!==undefined){tab=+d.tab;panel();$('.desk').scrollTop=0}
 else if(d.sample)install(Y.sample(d.sample),0,true);
 else if(d.issue!==undefined){const z=results.flags[+d.issue];if(z.kind==='协作'){if(z.id)go(p.shots.findIndex(x=>x.id===z.id));room.open(z.id?1:0)}else if(!z.id)settings();else{go(p.shots.findIndex(s=>s.id===z.id));if(/挂载|参考/.test(z.msg))assets();else if(/源片|采用|补拍/.test(z.msg)){tab=1;panel();$('.desk').scrollTop=0}else edit()}}
 else if(d.a)handle(d.a,b);
 }catch(err){toast(err.message)}
});
$('#inspector').onchange=e=>{
 const {name,value}=e.target;
 if(!['model','ref'].includes(name))return;
 stop();record();if(name==='model')p.model=value;else current().ref=value;draw();save();
};
$('#filter').onchange=buildRail;$('#search').oninput=buildRail;
$('#scrub').oninput=e=>{stop();seek(+e.target.value)};$('#scrub').onchange=save;
$('#batchfile').onchange=e=>{
 const pool=new Map();let used=0,skipped=0;
 for(const f of e.target.files){
 const m=f.name.match(/^(?:\d+_)?(F\d{2,5})\.(?:jpg|jpeg|png|webp)$/i);if(!m)continue;
 const id=m[1].toUpperCase();if(!pool.has(id))pool.set(id,[]);pool.get(id).push(f);
 }
 for(const s of p.shots){
 if(links.has(s.id))continue;
 const set=pool.get(s.id)||[],paths=Y.split(s.required);
 const exact=set.filter(f=>paths.some(x=>f.webkitRelativePath===x||f.webkitRelativePath.endsWith('/'+x)));
 const candidates=exact.length?exact:set;
 if(candidates.length!==1){skipped++;continue}
 const f=candidates[0];links.set(s.id,{url:URL.createObjectURL(f),video:false,name:f.name});used++;
 }
 e.target.value='';draw();toast('新配对 '+used+' 镜，缺失或重名跳过 '+skipped+' 镜。');
};
$('#jsonfile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
 if(file.size>64*1024*1024)throw Error('工程文件超过 64 MiB。');
 const raw=toJson(await file.text());
 if(raw?.project_title&&raw.format!=='YAN/1'&&raw?.shots?.[0]?.shot_id){
   install(YanBridge.fromHub(raw),0,true);room.open();toast('已导入 StudioHub 试排。请核原镜号、版本、时间线和占位参数。');return
 }
 if(!Array.isArray(raw)&&raw?.format!=='YAN/1')throw Error('请选择 YAN 工程、StudioHub 时间线或 V4.1 镜组映射。');
 install(Array.isArray(raw)?Y.legacy(raw):raw,0,true);toast('已载入 '+p.shots.length+' 镜，'+total+' 帧。')
 }catch(err){toast('导入失败，原工程已保留。'+err.message)}
};
$('#audiofile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(music)URL.revokeObjectURL(music);music=URL.createObjectURL(f);audio.src=music;$('#music').textContent='♫ '+f.name};
$('#picture').onchange=e=>{stop();const f=e.target.files[0];e.target.value='';if(!f)return;drop(current().id);links.set(current().id,{url:URL.createObjectURL(f),video:f.type.startsWith('video'),name:f.name});draw();toast('已临时挂载。点击查看素材可登记视频回片。')};
document.addEventListener('keydown',e=>{
 if(dialog.open||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play()}
 if(e.key==='ArrowLeft')go(at-1);if(e.key==='ArrowRight')go(at+1)
});
draw();save();
function openSection(){
 if(dialog.open)return;
 if(location.hash==='#study')YanRehearsal.open({$,btn,modal});
 if(location.hash==='#sheet')sheet.open();
 if(location.hash==='#cards')starters();
}
openSection();
window.addEventListener('hashchange',openSection);
if(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)){
 fetch('/api/status').then(r=>r.json()).then(v=>{backend=v;$('#backend').textContent=v.ready?(v.local?'本机模型 · ':'远端模型 · ')+v.model:'离线工作台 · 模型未配置'}).catch(()=>{});
}
})();
