'use strict';
globalThis.YanRoomUI=({$,h,btn,field,area,block,sel,modal,toast,download,copy,get,install,go})=>{
  const R=YanRoom,Y=Yan, tabs=['接手','镜头与节拍','双人互审','分版交付','交接单'];
  const form=(inside,label)=>'<form id="roomForm">'+inside+'<button type="submit" class="primary">'+h(label)+'</button></form>';
  const caps=(n,extra='')=>'maxlength="'+n+'" '+extra;
  const muted=t=>'<p class="muted">'+h(t)+'</p>';
  const item=(title,body)=>'<div class="roomItem"><b>'+h(title)+'</b><p>'+h(body)+'</p></div>';
  const option=(k,o,x,title)=>sel(k,o,x,title);
  let dirty=false;
  function open(tab=0){
    const {p,at}=get(),s=p.shots[at],w=R.read(p),q=R.checks(p),n=R.note(s.direction||{}),t=R.timing(p,s);
    const nav='<div class="roomTabs">'+tabs.map((label,i)=>btn('room-tab',label,tab===i?'sel':'','data-page="'+i+'"')).join('')+'</div>';
    const lead='<div class="roomLead"><b>'+h(p.title)+'</b><span>'+h([w.rev||'未标版',w.phase,w.mode].join('  /  '))+'</span><span class="mono">'+s.id+'　'+Y.clock(t.a,p.fps)+'　'+p.fps+' fps</span></div>';
    let html='';
    if(tab===0){
      html='<div id="guide" class="roomHint"></div>'+
        form(block(option('route',Object.keys(R.routes),w.route,'主要创作路径'),option('phase',Object.keys(R.phases),w.phase,'这轮做到哪儿'),option('mode',R.modes,w.mode,'本轮范围'))+
          block(field('rev','工作版',w.rev,'text',caps(40,'placeholder="如 R3"')),field('board','看板所写版本',w.board,'text',caps(40,'placeholder="没有可留空"')),field('track','母轨版本',w.track,'text',caps(120,'placeholder="如 Mix-02"')))+
          area('goal','本轮要让观众在哪一刻改变看法',w.goal,2,caps(600,'placeholder="例　第三排的人往后让开，观众才发现大家是在躲椅子。"'))+
          block(area('locks','已认可的部分、范围和版本',w.locks,3,caps(600,'placeholder="例　只锁台词与母轨，结尾还在试。"')),area('next','交给谁，接下来验证什么',w.next,3,caps(600,'placeholder="例　剪辑师试两种退步声，画面不动。"'))),
          '保存交接范围')+
        muted('协作范围供人和助理核对，不会限制手动编辑或触发外部任务。新版本请另存工程。');
    }
    if(tab===1){
      const line=p.shots.slice(Math.max(at-1,0),at+2).map(x=>'<button type="button" class="roomShot'+(x===s?' sel':'')+'" data-a="room-shot" data-id="'+x.id+'"><b>'+h(x.id+(x.sourceId?' / '+x.sourceId:''))+'</b><span>'+h(x.action)+'</span></button>').join('');
      html='<div class="roomShots">'+line+'</div>'+
        form(block(option('ref',R.refs,n.ref,'参考素材各管什么'),field('change','这次动作多了什么',n.change,'text',caps(600)))+
        area('bridge','怎样接上前镜，又将什么留给后镜',n.bridge,2,caps(600))+
        '<div class="roomHint" id="delta"></div>'+
        block(option('origin',R.origins,n.origin,'落点依据'),field('beat','目标 · 全片帧号',n.beat??'','number','min="0" max="'+(Y.sum(p.shots)-1)+'"'),field('hit','触点 · 镜内第几帧',n.hit??'','number','min="0" max="'+(s.frames-1)+'"'))+
        muted('软件从 0 起算，口述第 1 帧对应帧号 0。本镜 ['+t.a+', '+t.b+')，触点可填 0 至 '+(s.frames-1)+'。目标可在镜外。换母轨需重听字头和器乐重音。')+
        area('takeaway','复看结果或还缺的动作',n.takeaway,2,caps(600)),'保存 '+s.id+' 的参考和节拍');
    }
    if(tab===2){
      const list=w.reviews.map((r,i)=>'<details'+(r.id===s.id&&i===w.reviews.length-1?' open':'')+'><summary>'+h([r.rev||'未标版',r.id,r.phase,r.decision,R.status(p,r)].join(' · '))+'</summary>'+
        item(r.evidence,r.observed)+item('独立意见',r.first+'\n'+r.second)+item('反证与裁决',[r.test,r.reason,r.result].filter(Boolean).join('\n'))+
        btn('room-follow','续记复看','plain','data-index="'+i+'"')+'</details>').reverse().join('');
      html=block(btn('room-blind','预览盲看任务'),btn('room-peer','预览对照任务'))+
        muted('请另外准备无批注的片段，两边先独立看。交换意见后再对照。单人可留乙栏空白。')+
        '<div id="roomPacket" hidden></div>'+
        (list?'<div class="roomHistory"><h3>历次意见 · '+w.reviews.length+'</h3>'+list+'</div>':'')+
        form(block(option('evidence',R.evidence,'文字','实际依据'),field('observed','本镜的观察或原意见','','text',caps(600,'required')))+
          block(area('first','甲 · 独立意见','',2,caps(600)),area('second','乙 · 独立意见','',2,caps(600)))+
          area('test','怎样推翻这个判断，先做哪个小试验','',2,caps(600))+
          block(option('decision',R.decisions,'待定','导演决定'),field('reason','采纳或驳回的依据','','text',caps(600)))+
          field('result','试完看到了什么，可稍后续记','','text',caps(600)),'追加 '+s.id+' 的审看记录');
    }
    if(tab===3){
      html=muted('基准为 '+(w.rev||'未标版，请先填工作版')+'，'+Y.sum(p.shots)+' 帧。试看片可填内部审阅。每次追加保留旧状态，不会发片。')+
        form(block(field('channel','平台或用途','','text',caps(100,'required')),field('file','文件标识','','text',caps(200,'required')))+
          block(field('subs','字幕组合','','text',caps(120)),option('mark',R.marking,'未定','画面标识'),field('mix','音轨组合','','text',caps(120)))+
          block(option('qc',R.qc,'未核','技术核查'),option('approval',R.approval,'待审','导演意见'),option('sent',R.shipping,'未发','外发状态'))+
          area('proof','核对依据或发布凭据，避免填写私密链接','',2,caps(600)),'登记一份交付')+
          '<h3>交付历史 · '+w.deliveries.length+'</h3>'+w.deliveries.slice().reverse().map(d=>item([d.rev,d.channel,d.file].join('   /   '),
            [d.subs,d.mark,d.mix,d.qc,d.approval,d.sent,d.proof].filter(Boolean).join('  ·  '))).join('');
    }
    if(tab===4){
      html=muted('下方含内部意见和素材标识。团队交接前自行复查。自愿反馈使用独立的六项选项。')+
        '<pre class="roomReport">'+h(R.report(p))+'</pre>'+
        block(btn('room-txt','存交接单','primary'),btn('room-hub','导出时间线 JSON'),btn('json','另存完整工程'))+
        muted('时间线用作 StudioHub 试排，保留原镜号和帧区间。完整工程另存，路径、媒体和审批不会同步。');
    }
    const warn=tab!==4&&q.length?'<details class="roomWarnings"><summary>有 '+q.length+' 条需核对　'+h(q[0].msg)+'</summary>'+q.map(x=>'<p>'+h(x.id+' '+x.msg)+'</p>').join('')+'</details>':'';
    modal('导演交接','<div id="roomView">'+nav+lead+warn+html+'</div>');
    dirty=false;
    const f=$('#roomForm');
    if(!f)return;
    const live=()=>{
      const values=Object.fromEntries(new FormData(f));
      if(tab===0)$('#guide').textContent=R.phases[values.phase].join('　')+'\n'+R.routes[values.route].join(' ');
      if(tab===1){
        const b=values.beat===''?null:+values.beat, a=values.hit===''?null:t.a+(+values.hit);
        const diff=a===null||b===null?'两项都填后可比较动作和重音。':(a===b?'动作恰落在目标帧。':'动作比目标'+(a>b?'晚':'早')+Math.abs(a-b)+' 帧，约 '+Math.round(1000*Math.abs(a-b)/p.fps)+' 毫秒。');
        $('#delta').textContent=diff+'  '+(values.origin==='字幕估计'||values.origin==='待测'?'只作估计。':'错拍可以保留。')+'  母轨 '+(w.track||'待标');
      }
    };
    live(); f.oninput=()=>{dirty=true;live()};
    f.onsubmit=e=>{
      e.preventDefault();
      try{
        const d=Object.fromEntries(new FormData(f)),next=structuredClone(p);
        next.room=structuredClone(w);
        if(tab===0)Object.assign(next.room,d);
        if(tab===1){
          const shot=next.shots[at];
          const old=shot.direction||{};
          if((w.track!==n.track||old.origin==='字幕估计'&&!['待测','字幕估计'].includes(d.origin))&&n.beat!==null&&d.beat===String(n.beat)&&!f.querySelector('[name=beat]').dataset.touched)
            throw Error('母轨或落点依据已变。请重新输入或清空目标帧。');
          shot.direction={...d,track:w.track};
          if(shot.status==='通过'&&['ref','change','bridge'].some(k=>(old[k]||'')!==d[k]))shot.status='待验收';
        }
        if(tab===2)next.room.reviews.push({...d,rev:w.rev,baseTrack:w.track,phase:w.phase,id:s.id,from:t.a,until:t.b});
        if(tab===3)next.room.deliveries.push({...d,rev:w.rev,fps:p.fps,frames:Y.sum(p.shots)});
        install(next,at);open(tab);toast('已记入当前工程。');
      }catch(err){toast(err.message)}
    };
    if(tab===1)f.elements.beat.addEventListener('input',e=>{e.target.dataset.touched='1'});
  }
  function handle(a,el){
    const {p,at}=get(),s=p.shots[at],w=R.read(p);
    if(a==='room'){open();return}
    if(['room-tab','room-shot','room-follow'].includes(a)&&dirty&&!confirm('本页有未保存的内容，舍弃这些修改吗？'))return;
    if(a==='room-tab')open(+el.dataset.page);
    if(a==='room-shot'){go(p.shots.findIndex(x=>x.id===el.dataset.id));open(1)}
    if(a==='room-follow'){
      const r=w.reviews[+el.dataset.index],i=p.shots.findIndex(x=>x.id===r.id);
      if(i<0)throw Error('原镜已移除，请在替代镜上另记。');
      go(i);open(2);
      const f=$('#roomForm');
      for(const k of ['observed','first','second','test'])f.elements[k].value=r[k];
      f.elements.observed.focus();dirty=true;toast('已带入原问题。请按当前工作版重新填写实际依据与导演决定。');
    }
    if(['room-blind','room-peer'].includes(a)){
      const target=$('#roomPacket');target.hidden=false;
      target.innerHTML=area('task','手动转交，先核对内容',R.brief(p,s,a==='room-blind'),6,'readonly')+btn('room-copy','复制这份任务');
    }
    if(a==='room-copy')copy($('#roomPacket textarea').value);
    if(a==='room-txt')download('YAN_handoff.txt',R.report(p));
    if(a==='room-hub')download('timeline_parsed.json',JSON.stringify(YanBridge.toHub(p),null,2),'application/json');
  }
  function discard(){
    return !dirty||!$('#roomView')||confirm('本页有未保存的内容，舍弃这些修改吗？');
  }
  return {open,handle,discard};
};
