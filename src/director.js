'use strict';
globalThis.Yan = (() => {
const modes={chorus:'群像 · 音乐驱动',drama:'剧情 · 人物接戏',machine:'隐喻 · 动作变奏'};
const styles={chorus:'冷青灰的建筑与深色人群，单一朱红物件。逆光勾勒衣料，保留自然肤质。',drama:'室内暖钨丝灯，窗外冷光，人物左右关系不变。低反差，观察细小停顿。',machine:'工业红、骨白、炭黑。几何硬边，丝网颗粒，固定纹理和单一主光。'};
const sizes=['远景','全景','中景','近景','特写'], moves=['固定','推近','拉远','横移','环绕','跟随'];
const models=['通用','HappyWan','Seedance','可灵'], ratios=['16:9','9:16','4:3'], states=['待生成','待验收','返修','通过'];
const str=(v,max=1500)=>typeof v==='string'?v.trim().slice(0,max):'';
const num=(v,l,h,d)=>Number.isFinite(+v)?Math.min(h,Math.max(l,Math.round(+v))):d;
const option=(v,a,d)=>a.includes(v)?v:d;
const pad=(v,n=2)=>String(v).padStart(n,'0');
const clock=(f,r)=>[Math.floor(f/(3600*r)),Math.floor(f/(60*r))%60,Math.floor(f/r)%60,f%r].map(x=>pad(x)).join(':');
const sec=(f,r)=>String(+(f/r).toFixed(3));
const sum=a=>a.reduce((t,s)=>t+s.frames,0);
const split=s=>[...new Set((s||'').split(/[,，、;；\n]/).map(x=>x.trim()).filter(Boolean))];
const slug=(v,p,i)=>typeof v==='string'&&new RegExp('^'+p+'[0-9]{2,5}$').test(v)?v:p+pad(i,p==='F'?3:2);
const shotsOf=(p,s)=>p.shots.filter(x=>x.group===s.group&&x.scene===s.scene);
const tc=(p,s)=>p.shots.slice(0,p.shots.indexOf(s)).reduce((a,x)=>a+x.frames,0);
const key=s=>s.scene+'-'+s.group;
const totalNeeded=s=>s.frames+s.head+s.tail;
const sourceIn=s=>s.sourceIn??s.head;
const version=s=>s.id+'_v'+pad(s.take)+'.mp4';
const arrangements={
 chorus:[
 ['开场','大厅中央只空出一把红椅子','所有人背朝椅子，站在两侧','一个人向空椅试探半步','左脚悬停','远景','推近','站厅底噪，远处传来脚步',4],
 ['同步','墙上的时钟','秒针接近十二点','秒针跨过最上方的刻度','指针停住','特写','固定','秒针放大成一次干响',2],
 ['同步','候车人群','左脚悬着','所有人同时向左挪一步','让出更宽的空地','中景','横移','鞋底摩擦齐落在拍上',3],
 ['偏差','椅脚与地砖','椅脚压在砖缝上','椅脚忽然向右滑开一寸','原位剩下浅色压痕','近景','固定','一声刺耳的刮擦',2],
 ['偏差','红椅子','椅子偏离大厅中线','空椅朝最疲惫的那个人滑去','停在她的膝后','中景','跟随','椅脚声延长，音乐停半拍',4],
 ['升级','整列候车人','第一排看见椅子逼近','两列人齐齐退到墙根','空地比刚才大了一倍','全景','拉远','整齐退步声，最后漏掉一拍',3],
 ['选择','提着纸袋的女人','身体贴着墙','她回头看向对面抱孩子的人','视线停在对方膝上','近景','固定','只留她的呼吸',3],
 ['选择','女人与椅子','她的手搭在椅背','女人将椅子转向对面','椅面朝着抱孩子的人','全景','固定','纸袋轻响，椅脚转动',4],
 ['尾声','两名陌生人','红椅子横在二人之间','两人对视后在椅子旁席地而坐','纸袋放下，红椅仍空着','全景','拉远','落座声后，秒针重新响起',5]
 ],
 drama:[
 ['立约','父亲和女儿','父亲在左，女儿在右','父亲把一封未封口的信推到桌中央','信封开口朝左','全景','固定','电扇与街道声',5],
 ['试探','女儿右手','手在桌沿，信未动','食指按住信封的一角','信封停在桌面中线','特写','固定','纸张窸窣',3],
 ['迟疑','父亲','父亲望着桌面','父亲收回停在半空的手','左手藏到桌下','近景','推近','远处的车声遮掉一次吸气',4],
 ['误读','女儿','指尖压住纸角','女儿把信原样推回去','开口依旧朝左','中景','固定','墙钟走了两下',4],
 ['揭示','桌上的信封','信封滑向左侧','一张空白信纸从开口露出来','未写一个字','特写','横移','纸边刮过木纹',4],
 ['回应','桌边两人','两人都低头看纸','父亲把唯一的笔递给女儿','两只手在笔的两端停住','全景','拉远','电扇声停，窗外雨响',6]
 ],
 machine:[
 ['规则','传送带上一排圆片','齿槽空着','圆片按等距落入齿槽','所有圆片排齐','远景','固定','每拍一响',4],
 ['重复','最前面的圆片','圆片是骨白色','滚轮压过圆片留下一道红线','红线与边缘相切','特写','跟随','单次滚轮声',2],
 ['加速','连续三排圆片','红线尚未对齐','滚轮加速把红线连成一条','整排成线','全景','横移','拍距减半',2],
 ['偏差','末尾一片','圆片平卧','最后一片在轮缘上立了起来','圆片以侧面对准缺口','近景','固定','机械声突然抽空',3],
 ['脱轨','立起的圆片','圆片在缺口前摇摆','圆片从缝里滚出队列','它停在画面空白处','中景','跟随','短促滚动后静默',5],
 ['余韵','整条传送带','空槽沿原轨循环','白色缺口随循环一圈圈经过镜头','红线上留下一个呼吸的空隙','远景','拉远','每四拍空一拍',6]
 ]};
const samples={chorus:['请稍坐','为什么人人都累，却没有一个人敢先坐下？'],drama:['空信','父女都在等对方先写下离家的理由。'],machine:['空一拍','一枚圆片从队列里滚走，整条生产线第一次有了休止符。']};
function sample(mode='chorus'){
 let [title,brief]=samples[mode],fps=mode==='drama'?25:24;
 return normalize({title,brief,mode,fps,style:styles[mode],origin:'原创示例',shots:arrangements[mode].map(([beats,subject,start,action,end,size,move,sound,seconds],i,a)=>{
 const n=mode==='chorus'?3:2;
 return {scene:'S'+pad(1+Math.floor(i/n)),group:'P'+pad(1+(i%n>=2?1:0)),beats,subject,start,action,end,size,move,sound,frames:fps*seconds,lens:[24,32,45,65,90][sizes.indexOf(size)],head:Math.floor(fps/2),tail:Math.ceil(fps/2),check:mode==='drama'?'父左女右，不越轴。信封开口始终朝左。':mode==='machine'?'圆片直径恒定，偏差前速度均匀。':'服装与站位不跳，红椅只保留一把。'};
 })});
}
function normalize(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.shots)||!raw.shots.length||raw.shots.length>500)throw Error('工程应包含 1–500 个镜头。');
 if(raw.format!=null&&raw.format!=='YAN/1')throw Error('不支持这个工程版本。请先核对格式。');
 if(raw.format==='YAN/1'&&(![24,25,30].includes(Number(raw.fps))||!['number','string'].includes(typeof raw.fps)))throw Error('已存工程的帧率缺失或不支持。请核对母版，支持 24、25 或 30 fps。');
 let fps=option(+raw.fps,[24,25,30],24),mode=option(raw.mode,Object.keys(modes),'chorus');
 let p={format:'YAN/1',title:str(raw.title,80)||'未命名短片',brief:str(raw.brief,5000),origin:str(raw.origin,40)||'导入工程',fps,ratio:option(raw.ratio,ratios,'16:9'),mode,style:str(raw.style)||styles[mode],model:option(raw.model,models,'通用'),limit:num(raw.limit,0,100,0),groupSec:num(raw.groupSec,0,600,0),target:num(raw.target,0,10000000,0)};
 if(raw.room!=null)p.room=YanRoom.normalize(raw.room,mode);
 if(raw.sheet!=null)p.sheet=YanSheet.normalize(raw.sheet);
 let seen=new Set(),groups=new Set(),prev;
 p.shots=raw.shots.map((v,i)=>{
   if(!v||!str(v.action))throw Error('第 '+(i+1)+' 镜缺少可见动作。');
   let s={id:slug(v.id,'F',i+1),scene:slug(v.scene,'S',1+Math.floor(i/4)),group:slug(v.group,'P',1),lens:num(v.lens,8,400,50),size:option(v.size,sizes,'中景'),move:option(v.move,moves,'固定'),frames:num(v.frames,1,36000,4*fps),head:num(v.head,0,3000,0),tail:num(v.tail,0,3000,0),take:num(v.take,1,9999,1),status:option(v.status,states,'待生成'),source:num(v.source,0,500000,0),ref:option(v.ref,['组合参考','已有首帧'],'组合参考')};
   for(const k of ['beats','subject','start','action','end','sound','check','note','asset','required','clip','camera','dialogue','event','continuity','cue','role'])s[k]=str(v[k]);
   if(str(v.locationSound,300))s.locationSound=str(v.locationSound,300);
   for(const k of ['speaker','voice'])if(str(v[k],80))s[k]=str(v[k],80);
   for(const k of ['readFrames','afterFrames']){
     if(v[k]==null||v[k]===''||v[k]===0||v[k]==='0')continue;
     if(!['string','number'].includes(typeof v[k])||!/^\d+$/.test(String(v[k]))||+v[k]>18000000)throw Error('实读与额外反应请填写非负整数帧。');
     if(+v[k]>0)s[k]=+v[k];
   }
   if(v.sourceIn!==undefined&&v.sourceIn!==''&&v.sourceIn!==null){
     if(!['string','number'].includes(typeof v.sourceIn)||!/^\d+$/.test(String(v.sourceIn))||+v.sourceIn>500000)throw Error('源入帧须为 0 到 500000 的整数。');
     s.sourceIn=+v.sourceIn;
   }
   if(v.direction!=null)s.direction=YanRoom.note(v.direction);
   if(v.sourceId!=null){
     if(typeof v.sourceId!=='string'||!v.sourceId.trim()||v.sourceId.length>40)throw Error('原镜号无效。');
     s.sourceId=v.sourceId.trim();
   }
   s.log=(Array.isArray(v.log)?v.log:[]).slice(-60).filter(x=>typeof x==='string').map(x=>str(x,4000));
   if(seen.has(s.id))throw Error('重复镜号 '+s.id);
   if(prev!==key(s)&&groups.has(key(s)))throw Error('同一镜组必须相邻，请调整 '+key(s)+'。');
   seen.add(s.id);groups.add(key(s));prev=key(s);return s;
 });
 return p;
}
function legacy(arr){
 if(!Array.isArray(arr)||!arr.length||!arr.every(g=>Array.isArray(g?.shots)&&g.shots.length&&typeof g.id==='string'&&/^S\d{2,5}-P\d{2,5}$/.test(g.id)&&g.shots.every(s=>Number.isInteger(s?.f)&&s.f>0&&s.f<=36000)))throw Error('无法识别镜组映射或帧数。');
 return normalize({title:'V4.1 · 导入时间线',origin:'旧版映射 · 24 fps',mode:'chorus',fps:24,model:'通用',style:'以原项目分镜、人物母版及运镜为准。',brief:arr.map(g=>g.id+' '+str(g.title)).join(' / '),shots:arr.flatMap(g=>g.shots.map(s=>{
 const c=s.cam||'',size=/特写|微距|极近/.test(s.size)?'特写':/近/.test(s.size)?'近景':/远|大全景/.test(s.size)?'远景':/全景|广角/.test(s.size)?'全景':'中景';
 return {scene:g.id.split('-')[0],group:g.id.split('-')[1],id:s.id,subject:g.title,beats:g.scene,action:s.desc,frames:s.f,lens:s.lens,size,move:/绕/.test(c)?'环绕':/拉|后退/.test(c)?'拉远':/横移/.test(c)?'横移':/跟/.test(c)?'跟随':/推/.test(c)?'推近':'固定',camera:[str(s.size),str(c)].filter(Boolean).join('。'),check:[s.check,g.check].filter(Boolean).join(' '),role:g.ref,required:[s.pic,s.video].filter(Boolean).join('，'),sound:g.music?'核对原音乐片段 '+g.music:''};
 }))});
}
function guess(txt){
 const scores={machine:/压榨|隐喻|寓言|机器|传送|抽象|齿轮|物件|流水线|循环|工厂/.test(txt)?3:0,chorus:/音乐|群像|群体|所有人|大家|节拍|荒诞|MV/i.test(txt)?2:0,drama:/父|母|亲|女儿|家人|对话|剧情|情感|离别|重逢|两人/.test(txt)?3:0};
 return Object.values(scores).some(Boolean)?Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0]:'drama';
}
function allocate(weights,total){
 if(!Number.isSafeInteger(total)||!Array.isArray(weights)||!weights.length||total<weights.length||weights.some(w=>!(Number(w)>0&&Number.isFinite(+w)))||!Number.isFinite(weights.reduce((a,b)=>a+Number(b),0)))throw Error('镜头权重或总帧数无效。');
 const unit=(total-weights.length)/weights.reduce((a,w)=>a+(+w),0);
 let used=0,last=0;return weights.map(w=>{used+=unit*w;const n=Math.round(used)-last;last+=n;return n+1});
}
function plan(b){
 const mode=option(b.mode,Object.keys(modes),guess(b.brief)),fps=option(+b.fps,[24,25,30],24);
 const thing=b.prop||({machine:'圆片',drama:'信封',chorus:'椅子'})[mode], who=b.subject||({machine:'工人',drama:'先到的人',chorus:'排队的人'})[mode];
 const where=b.place||({machine:'车间',drama:'桌边',chorus:'候车厅'})[mode];
 const sequences={
 chorus:[['共识',who+'站在'+where+'两侧，视线都避开'+thing,'全景','固定','环境声铺底'],['口令','远处提示音响起，所有人同时抬头','近景','推近','一声短鸣'],['重复','第一排伸手，将'+thing+'传给下一排','中景','横移','落在重拍'],['变奏','最后一人把手收回，传递的动作落空','特写','固定','漏一拍'],['偏差',who+'逆着队伍的方向走回原位','中景','跟随','步点错半拍'],['代价','全队转身，给'+thing+'让出一条空路','远景','拉远','人声切断'],['回应',who+'把'+thing+'留在队列之外','近景','固定','一次呼气'],['余韵','人群继续传递，手里已经空了','全景','拉远','开场短鸣再响']],
 drama:[['关系',who+'在'+where+'等候，给右侧来人让出一点位置','全景','固定','空间底噪'],['锚点',who+'将'+thing+'摆到两人之间','近景','推近','接触声'],['试探','对方伸手，停在离'+thing+'一指的位置','特写','固定','衣料声'],['防备',who+'偷偷把'+thing+'往自己这边挪了一点','中景','固定','椅子轻响'],['选择','对方收手，把掌心翻向上方','近景','横移','留两拍沉默'],['回应',who+'把手放到对方手里','特写','固定','抬高环境声'],['收束','两人并肩离开，留下'+thing,'全景','拉远','脚步远去']],
 machine:[['规则',where+'里，'+who+'将'+thing+'送上输送带','全景','固定','低频起'],['重复','挡板把每个'+thing+'推到同一条线上','中景','横移','每拍一下'],['加速','编号滚轮把一道红线印在'+thing+'表面','特写','跟随','节奏加倍'],['偏差','其中一个'+thing+'卡在挡板边缘','近景','固定','漏掉一拍'],['脱轨','它从挡板侧面滑出队列','中景','跟随','刮擦声'],['停顿',who+'摊开手，接住落下的'+thing,'近景','推近','只留呼吸'],['反转','输送带继续前进，滚轮把红印盖在空气里','远景','拉远','空响一次']]
 };
 const seq=sequences[mode],total=num(b.seconds,5,1800,30)*fps;
 const base=Math.max(seq.length,Math.min(240,Math.ceil(total/fps/6))), lengths=allocate(seq.map((x,i)=>i===seq.length-1?1.6:(mode==='machine'&&i<3?0.75:1)),base);
 const shots=[];
 seq.forEach(([beats,action,size,move,sound],i)=>{
   for(let j=0;j<lengths[i];j++){
    const sz=j%3===1?'特写':j%3===2?'全景':size;
    shots.push({scene:'S'+pad(1+Math.floor(i/3)),group:'P'+pad(1+i%3),beats,subject:who+' · '+thing,role:where,action:j?['回到空间全貌，保留动作的后果','停在动作接触点，记录细小余动','切到旁观位置，观察其余人的反应'][j%3]:action,start:j?'延续上一镜最终姿势':i?'承接「'+seq[i-1][0]+'」后的站位':'建立人物、道具与空间关系',end:j<lengths[i]-1?'主动作结束，保留余动':'动作落定，保持方向',size:sz,move:j?'固定':move,lens:[24,32,45,65,85][sizes.indexOf(sz)],sound:j?'延续上镜音轨，避免重新起音':sound,check:{chorus:'群体同步，第一次偏差之前不要抢拍。',machine:'物件尺寸与纹理不变，运动方向从左至右。',drama:'先到者在左，保持轴线、手别和道具归属。'}[mode],head:Math.floor(fps/2),tail:Math.ceil(fps/2)});
   }
 });
 let frames=allocate(shots.map((s,i)=>i===shots.length-1?1.6:mode==='machine'&&i<3?.7:1),total);
 shots.forEach((s,i)=>s.frames=frames[i]);
 return normalize({...b,mode,origin:'离线结构草稿',target:total,shots});
}
function inspect(p){
 let issues=[],seen=new Set(),ev=new Set(),prev;
 const add=(s,msg,kind='提醒')=>issues.push({id:s?.id||'',kind,msg});
 if(p.target&&sum(p.shots)!==p.target)add(null,'目标与当前时长相差 '+(sum(p.shots)-p.target)+' 帧。','需修正');
 for(const s of p.shots){
  const a=split(s.asset),missing=split(s.required).filter(x=>!a.includes(x));
  if(missing.length)add(s,'未挂载 '+missing.join('、'),'需修正');
  if(p.limit&&a.length>p.limit)add(s,'已挂载 '+a.length+' 项，超过上限 '+p.limit+' 项。请拆分参考。','需修正');
  if(sourceIn(s)<s.head)add(s,'源入帧早于首余量，请核对实际窗口。','需修正');
  const need=sourceIn(s)+s.frames+s.tail;
  if(s.source&&s.source<need)add(s,'源片短 '+(need-s.source)+' 帧，重新取材或改余量。','需修正');
  if(!s.source&&s.status==='通过')add(s,'已采用，尚未登记可用帧数。');
  if(s.status==='通过'&&!s.clip)add(s,'已采用，尚未登记回片名。','需修正');
  if(s.status==='返修')add(s,'先试现有素材，只处理此镜，保护其余镜头和母轨。'+s.note,'返修');
  if(s.ref==='已有首帧'&&!s.start)add(s,'首帧模式需要注明画面里已经成立的状态。','需修正');
  if(s.ref==='已有首帧'&&s.direction?.ref==='纯文字')add(s,'纯文字与已有首帧冲突，请确认实际提供的素材。','需修正');
  if(!s.start||!s.end)add(s,'补记起幅和落幅，核对相邻镜。');
  if(s.event&&s.dialogue){if(ev.has(s.event))add(s,'对白事件 '+s.event+' 已在前镜出现，仅保留一次。','需修正');ev.add(s.event)}
  if(prev&&prev.scene===s.scene&&prev.continuity&&s.cue&&prev.continuity!==s.cue)add(s,'接戏标记不一致，前镜落幅为 '+prev.continuity+'，本镜起幅为 '+s.cue+'。','需修正');
  if(!seen.has(key(s))){
   const g=shotsOf(p,s);seen.add(key(s));
   if(p.groupSec&&sum(g)>p.groupSec*p.fps)add(s,key(s)+' 整组超过 '+p.groupSec+' 秒，建议拆组或改单镜。','拆组');
   if(p.limit&&new Set(g.flatMap(x=>split(x.asset))).size>p.limit)add(s,key(s)+' 整组参考数量超限，改用单镜。','拆组');
  }
  prev=s;
 }
 return issues.concat(globalThis.YanReview?.checks(p) || [],globalThis.YanRoom?.checks(p)||[]);
}
function prompt(p,shots,one=false){
 const f=p.fps,s=shots[0],dur=one?totalNeeded(s):sum(shots);
 const pre={'通用':'按镜号绑定参考。','HappyWan':'按挂载顺序绑定参考，@图序号对应外观，@视频序号对应运镜。','Seedance':'参考视频只控制机位和运动，参考图片只控制人物、构图和材质。','可灵':'先锁定主体与环境，再描述镜头轨迹和动作终点。'}[p.model];
 const a=[(shots.some(x=>x.direction?.ref&&x.direction.ref!=='未分工')?'逐镜按下列参考分工。':pre)+p.ratio+'，'+f+' fps，'+sec(dur,f)+' 秒（'+dur+' 帧）。'+p.style, one?'单镜连续。片头余量 '+s.head+' 帧，片尾余量 '+s.tail+' 帧，前后延续状态。':'按下面时间点硬切，段内不自行插镜。'];
 let t=one?s.head:0;
 for(const x of shots){
  const tags=[x.subject,x.role,x.size+' '+x.lens+'mm',x.move,x.camera].filter(Boolean).join(' · ');
  a.push(sec(t,f)+'–'+sec(t+x.frames,f)+'s  '+x.id+'  '+tags);
  const ref=x.direction?.ref;
  if(ref==='图定造型，视频管机位')a.push('以图定人物、材质与表演姿态。无声视频只约束机位和空间路径，不沿用灰模外观和肢体僵硬感。');
  if(ref==='仅图'||ref==='视频仅供本地预演')a.push('只用图片锁定构图和造型，动作按文字完成。');
  if(ref==='纯文字')a.push('本镜按文字执行，不依赖外部参考。');
  const refs=(p.sheet?YanSheet.refs(p,x):split(x.asset)).filter(v=>ref!=='纯文字'&&(!['仅图','视频仅供本地预演'].includes(ref)||!(/\.(mp4|mov|webm|mkv)\b|视频|运镜预演/i.test(v))));
  if(refs.length)a.push('参考顺序 '+refs.join(' → '));
  if(x.ref==='已有首帧'&&ref!=='纯文字')a.push('沿用所给首帧，从画面已有状态自然延续。保留尚未发生的动作及其反应。');
  else if(x.start)a.push('起幅 '+x.start);
  a.push(x.action+(x.end?'。落幅 '+x.end:''));
  if(x.direction?.change)a.push('动作变化 '+x.direction.change);
  if(x.direction?.bridge)a.push('交接 '+x.direction.bridge);
  if(x.check)a.push('接戏 '+x.check);
  if(x.dialogue&&!p.shots.slice(0,p.shots.indexOf(x)).some(y=>x.event&&y.event===x.event&&y.dialogue))a.push((x.speaker?x.speaker+' · ':'')+'同期对白「'+x.dialogue+'」'+(x.afterFrames?'，说完另留 '+x.afterFrames+' 帧给反应。':''));
  if(x.locationSound)a.push('同期环境与动作拟音 '+x.locationSound);
  if(x.note&&x.status!=='通过')a.push('返修要求 '+x.note);
  t+=x.frames;
 }
 a.push('保持身份、手别、服装和道具图案，不加字幕或标识。无配乐、无背景音乐，仅保留指定同期对白、环境声和动作拟音。');
 return a.join('\n');
}
function report(p){
 const issues=inspect(p);
 return [p.title+' · '+p.ratio+' · '+p.fps+' fps',p.brief,p.style,'共 '+p.shots.length+' 镜 / '+sum(p.shots)+' 帧 / '+clock(sum(p.shots),p.fps),'自动核对范围为时间、登记信息与接戏标记。画面、版权、表演和声音需人工确认。',...issues.map(i=>[i.id,i.kind,i.msg].join('  ')),'','逐镜导演与声音备注',...p.shots.map(s=>[s.id,s.beats,s.sound,s.dialogue,s.check,s.note,...s.log].filter(Boolean).join(' | ')),...(globalThis.YanReview?['',YanReview.report(p)]:[])].join('\n');
}
return {modes,styles,sizes,moves,models,ratios,states,clock,sec,sum,split,shotsOf,tc,key,totalNeeded,sourceIn,version,sample,normalize,legacy,guess,allocate,plan,inspect,prompt,report,pad};
})();
