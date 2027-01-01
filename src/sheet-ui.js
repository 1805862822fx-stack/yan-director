'use strict';
globalThis.YanSheetUI=({$,h,btn,area,field,sel,block,modal,toast,download,get,install,go,room})=>{
  const S=YanSheet,R=YanRoom,Y=Yan;
  const tabs=['总览','资产清单','节奏与声音','字幕','失败复盘'];
  const number=(name,title,v)=>field(name,title,v,'number','min="0" step="1"');
  const hint=t=>'<p class="muted">'+h(t)+'</p>';
  const tag=(name,label,i,c='')=>btn('sh-'+name,label,c,'data-idx="'+i+'"');
  const submit=t=>'<button class="primary" type="submit">'+h(t)+'</button>';
  const row=(t,...buttons)=>'<div class="shRow"><p>'+h(t)+'</p><div>'+buttons.join('')+'</div></div>';
  const form=(key,html,title)=>'<form data-kind="'+key+'">'+html+submit(title)+'</form>';
  const sample='试做「晚了四帧」';
  let dirty=false;
  function discard(){return !dirty||!$('#sheetView')||confirm('本页还有未保存的输入，要舍弃吗？')}
  function demo(){
    if(!confirm('载入练习会替换当前工程，断开临时挂载的媒体。已另存需要的工程吗？'))return;
    install(S.demo(),4,true);open(2);
  }
  function graph(p,s,a){
    const line=(tag,n,span,color)=>{
      const x=100*Math.max(0,Math.min(s.frames,n))/s.frames;
      const w=100*Math.min(s.frames-n,span)/s.frames;
      const bar=n===null||n<0||n>=s.frames?'':'<span style="left:'+x+'%;width:'+w+'%;background:var(--'+color+')"></span>';
      return '<div><b>'+tag+'</b><div class="shRail">'+bar+'</div><code>'+h(n===null?'—':n)+'</code></div>';
    };
    const d=R.note(s.direction||{}),t=R.timing(p,s),diff=t.delta===null?'待标定':t.delta===0?'同帧':
      '动作'+(t.delta>0?'晚':'早')+Math.abs(t.delta)+' 帧';
    return '<div class="shScore"><div class="spread"><strong>'+h(s.id)+'　'+diff+'</strong><small>全片 ['+t.a+', '+t.b+') · '+p.fps+' fps</small></div>'+
      '<div class="shMarks">'+line('重拍',d.beat===null?null:d.beat-t.a,1,'green')+line('动作',d.hit,1,'orange')+
      line('冲击',a?.start??null,a?.span||1,'orange')+line('反应',a?.protect??null,s.frames,'green')+
      '</div>'+hint('右列为已保存的镜内帧号。从 0 开始，切出帧不计。画条仅示意登记位置。')+'</div>';
  }
  function open(tab=0,edit=-1){
    const {p,at}=get(),s=p.shots[at],q=S.read(p),w=R.read(p),notes=S.checks(p);
    const warn=a=>{const d=S.drift(p,a.anchor);return d.length?'旧版 · '+d.join('、')+'已变':'当前快照'};
    const nav='<div class="roomTabs">'+tabs.map((label,i)=>tag('tab',label,i,tab===i?'sel':'')).join('')+'</div>';
    const jump=sel('cursor',Object.fromEntries(p.shots.map((v,i)=>[i,v.id+'　'+v.action.slice(0,32)])),at,'工作镜头');
    const menu='<div class="shTools">'+[btn('sh-save','另存工程'),btn('sh-csv','清单 CSV'),btn('sh-report','复核 TXT')].join('')+'</div>';
    const header='<div class="shIntro"><strong>'+h(p.title)+'</strong><span>'+h([w.rev||'版本待填',w.track||'母轨待填',p.fps+' fps'].join('　/　'))+'</span>'+menu+'</div>';
    const category={local:1,conflict:1,music:1,rights:1,missing:1,unlisted:1,evidence:1,offset:2,track:2,beat:2,hit:2,mask:2,overrun:2,rest:2,pending:4,limit:4};
    const related=n=>category[n.code]??(n.code==='source'?0:n.id&&n.code!=='impact-text'?2:3);
    const messages=notes.filter(n=>!tab||(related(n)===tab&&(tab!==2||n.id===s.id))||(tab===2&&n.code==='impact-text'&&n.id===s.id));
    const summary=messages.length?'<div class="shNotes">'+messages.slice(0,tab?5:16).map(n=>
      '<button type="button" data-a="sh-check" data-idx="'+notes.indexOf(n)+'"><b>'+h(n.id||'全片')+'</b>'+h(n.msg)+'</button>').join('')+
      (messages.length>(tab?5:16)?hint('其余条目见「复核 TXT」。'):'')+'</div>':'';
    let body='';
    if(tab===0){
      body='<div class="shWelcome"><div><h3>先听那一下，再看谁慢了半拍。</h3><p>载入红椅练习，找出动作晚了几帧，试着保留最后一人的迟疑。例中的素材、轨道和授权代号均为虚构。</p></div>'+
        btn('sh-demo',sample,'primary')+'</div>'+
        '<div class="shCounts">'+[[q.assets.length,'项资产'],[q.accents.length,'镜重音'],[q.subs.length,'轨字幕'],[q.trials.length,'次试改']].map(([v,t],i)=>tag('tab',v+' '+t,i+1)).join('')+'</div>'+
        row('换剪点、帧率、工作版或母轨后，旧记录会提示重核。',btn('sh-room','登记版本与母轨'))+
        '<h3>需要复看 '+notes.length+' 处</h3>'+summary+hint('核对人工填写的记录和帧号。请另验真实文件、授权、声音与观众反应。工程、表格及制片包均含内部信息，只在团队内使用。');
    }
    if(tab===1){
      const a=q.assets[edit]||{id:s.id};
      const use=sel('id',Object.fromEntries([['*','全片共用'],...p.shots.map(v=>[v.id,v.id])]),a.id,'适用镜头');
      body=jump+form('links',block(field('required','本镜必需 · 逗号分隔',s.required,'text','maxlength="1500"'),field('asset','给模型的预排顺序 · 逗号分隔',s.asset,'text','maxlength="1500"')),
        '保存本镜顺序')+hint('制作单启用后，提示词只列出来源和依据齐备、允许交模型且符合参考分工的预排项。不会传送文件。')+summary+
        '<h3>'+(edit<0?'新增来源':'编辑来源')+'</h3>'+hint('使用代号。不要粘贴账号、链接、令牌、合同或原始任务编号。全片同名项可被镜头专用项覆盖。')+
        form('assets',block(use,field('name','单项代号',a.name,'text','required maxlength="120"'),sel('role',S.roles,a.role,'用途'))+
        block(field('source','来源',a.source),sel('scope',S.scopes,a.scope,'使用范围'),field('proof','授权依据代号',a.proof))+
        '<details '+(a.role==='生成回片'||a.tool||a.target?'open':'')+'><summary>计划和实际生成记录 · 回片需填写</summary><div class="shStack">'+
        block(field('target','计划模型',a.target),field('tool','实际工具 / 模型',a.tool),field('version','实际版本',a.version))+
        block(field('date','实际日期',a.date,'date'),field('receipt','本地凭据代号',a.receipt))+
        block(area('conditions','输入、规格与条件',a.conditions),area('limits','限制和未测项',a.limits))+'</div></details>',
        edit<0?'登记来源':'保存来源')+
        '<h3>已登记 '+q.assets.length+' 项</h3><div class="shList">'+q.assets.map((v,i)=>row((v.id==='*'?'全片':v.id)+'  /  '+v.name+' · '+v.role+' · '+v.scope,tag('edit','编辑',i),tag('del','移除',i))).join('')+'</div>';
    }
    if(tab===2){
      const d=R.note(s.direction||{}),a=q.accents.find(v=>v.id===s.id);
      body=jump+graph(p,s,a)+summary+(a&&S.drift(p,a.anchor).length?hint('上图包含旧版标记。与当前素材逐项对照，再保存。'):'')+
        form('accents',block(number('beat','重拍 · 全片帧',d.beat),number('hit','动作接触 · 镜内帧',d.hit),sel('origin',R.origins,d.origin,'重拍依据'))+
        block(sel('type',S.kinds,a?.type,'冲击效果'),number('start','效果起帧 · 镜内',a?.start),number('span','持续帧数',a?.span),number('protect','反应起帧 · 镜内',a?.protect))+
        field('phrase','听到什么，画面发生什么',a?.phrase)+block(area('foley','拟音落点与留白',a?.foley),area('reveal','要看清谁的反应',a?.reveal)),
        '按当前时间线保存重音')+hint('只改登记值不会实际移动素材。原速连看前后镜，保留一遍无效果版。若故意错拍，在复盘里写下理由。');
    }
    if(tab===3){
      const a=q.subs[edit]||{lane:S.lanes.find(x=>!q.subs.some(t=>t.lane===x))||S.lanes[0]};
      body='<div class="shList">'+q.subs.map((v,i)=>row(v.lane+' · '+v.band+'区 · '+S.parse(v.body,v.anchor.fps).length+' 条 · '+warn(v),tag('edit','复核',i),tag('del','移除',i))).join('')+'</div>'+
        summary+form('subs',block(sel('lane',S.lanes,a.lane,'轨道'),sel('band',S.bands,a.band,'画面区域'))+
        '<label>选择本机 SRT 或在下方粘贴<input type="file" id="shFile" accept=".srt,text/plain"></label>'+
        area('body','UTF-8 SRT · 以空行分隔，使用毫秒时间',a.body,6,'required maxlength="300000" placeholder="1&#10;00:00:01,000 --> 00:00:02,000&#10;请坐。"'),
        '按当前时间线保存字幕')+hint('同名轨道会更新。过期轨保留在工程，复核前不单独导出。上中下只用于重叠提醒，SRT 不保存摆位，请在剪辑软件中检查字号与遮挡。');
    }
    if(tab===4){
      const t=q.trials[edit];
      body=(t?'<h3>'+h(t.id+' · '+t.anchor.rev+' / '+t.anchor.track+' · '+warn(t))+'</h3><p>'+h(t.problem+'　只改 '+t.change)+'</p>'+
        form('finish',area('result','复看版本、所见与取舍',t.result)+area('exception','哪些情况不适用',t.exception),'补记结论，保留原试改'):
        jump+form('trials',block(sel('stage',S.work,w.phase,'环节'),sel('evidence',R.evidence,'文字','实际依据'))+
        area('problem','哪里没看懂或没听清')+block(area('keep','必须保护什么'),area('change','这一轮只改什么'))+
        block(area('result','复看版本与结果 · 待验可留空'),area('exception','适用限制与反例')),'记录一次试改'))+
        '<h3>试改记录 · '+q.trials.length+'</h3><div class="shList">'+q.trials.map((v,i)=>row([v.id,v.anchor.rev,v.anchor.track,v.stage,v.evidence,v.problem,'保留 '+v.keep,'只改 '+v.change,v.result||'待验',v.exception].filter(Boolean).join(' · '),v.result?'':tag('edit','补记复看',i))).reverse().join('')+'</div>';
    }
    modal('制作核对','<div id="sheetView">'+header+nav+body+'</div>');
    const root=$('#sheetView'),cursor=root.querySelector('[name=cursor]');dirty=false;
    function commit(next,msg){
      dirty=false;install(next,at);open(tab);toast(msg);
    }
    root.oninput=e=>{
      if(e.target!==cursor)dirty=true;
      if(e.target.name==='beat')e.target.dataset.touched='1';
    };
    if(cursor)cursor.onchange=()=>{if(!discard()){cursor.value=at;return}go(+cursor.value);open(tab)};
    if($('#shFile'))$('#shFile').onchange=async e=>{
      const f=e.target.files[0],target=root.querySelector('[name=body]');if(!f)return;
      try{
        if(f.size>1048576)throw Error('字幕文件超过 1 MiB。');
        const body=await f.text();if(!root.isConnected||get().p!==p)return;
        const n=S.parse(body,p.fps).length;target.value=body;dirty=true;toast('读到 '+n+' 条，还未保存。');
      }catch(err){if(root.isConnected)toast(err.message)}
    };
    root.onsubmit=e=>{
      e.preventDefault();e.stopPropagation();
      try{
        const k=e.target.dataset.kind,v=Object.fromEntries(new FormData(e.target));
        let next=p;
        if(k==='links'||k==='accents'){
          next=structuredClone(p);
          const target=next.shots[at];
          if(k==='links'){Object.assign(target,{asset:v.asset,required:v.required});next.sheet=S.read(p)}
          else{
            const d=R.note(target.direction||{});
            const recheck=d.track!==w.track||d.origin==='字幕估计'&&!['待测','字幕估计'].includes(v.origin);
            if(recheck&&d.beat!==null&&v.beat===String(d.beat)&&!e.target.elements.beat.dataset.touched)
              throw Error('母轨或落点依据已变。请重新输入或清空重拍帧。');
            target.direction=R.note({...d,beat:v.beat,hit:v.hit,origin:v.origin,track:w.track});
          }
        }
        if(k==='finish')next=S.finish(p,edit,v.result,v.exception);
        else if(k!=='links'){
          if(k==='assets'||k==='subs'){
            const old=q[k].findIndex(x=>k==='assets'?x.id===v.id&&x.name===v.name.trim():x.lane===v.lane);
            if(old!==-1&&old!==edit&&!confirm('要替换已有的同名记录吗？'))return;
            if(edit!==-1)next=S.remove(next,k,edit);
          }
          next=S.update(next,k,{id:s.id,...v});
        }
        commit(next,'已保存。请另存工程备份。');
      }catch(err){toast(err.message)}
    };
    root.onclick=e=>{
      const el=e.target.closest('button[data-a]');if(!el)return;
      e.stopPropagation();
      const a=el.dataset.a,i=Number(el.dataset.idx);
      try{
        if(a==='sh-save')return download('YAN_project.json',JSON.stringify(p,null,2),'application/json');
        if(a==='sh-csv')return download('YAN_assets.csv',S.csv(p),'text/csv;charset=utf-8');
        if(a==='sh-report')return download('YAN_check.txt',S.report(p));
        if(!discard())return;
        if(a==='sh-tab')open(i);
        if(a==='sh-room')room.open(0);
        if(a==='sh-demo')demo();
        if(a==='sh-edit')open(tab,i);
        if(a==='sh-check'){
          const n=notes[i],index=p.shots.findIndex(v=>v.id===n.id);
          if(index>=0)go(index);
          if(n.code==='source')room.open(0);else open(related(n));
        }
        if(a==='sh-del'&&confirm('移除这条登记？原始文件不会修改。'))commit(S.remove(p,tab===1?'assets':'subs',i),'已移除登记。');
      }catch(err){toast(err.message)}
    };
  }
  return {open,demo,discard};
};
