'use strict';
// Two explicitly selected local exports. Media is never part of the saved ledger.
globalThis.YanScreening=({$,modal,btn,toast,get,go,room})=>{
  const Y=Yan;
  let movies={},side='A',mode='连续声画',t=0,seq=0;
  const player=()=>$('#screenVideo');
  const clear=()=>{
    seq++;
    player()?.pause();
    for(const x of Object.values(movies))URL.revokeObjectURL(x.url);
    side='A';mode='连续声画';movies={};t=0;
  };
  function open(){
    const {p,frame}=get(),fps=p.fps,end=Y.sum(p.shots);
    const starts=[];let total=0;
    for(const s of p.shots){starts.push(total);total+=s.frames}
    t=frame/fps;
    const index=n=>Math.max(0,starts.findLastIndex(x=>x<=n));
    const clamp=n=>Math.max(0,Math.min(end-1,n));
    const fid=()=>clamp(YanRoom.frameAt(player()?.currentTime||0,fps));
    const both=['A','B'];
    const top=both.map(key=>'<label>'+key+' · 选本地审片文件<input type="file" id="pick'+key+'" accept="video/*"></label>').join('');
    modal('原速审片','<div class="screening"><div class="pair">'+top+'</div>'+
      '<div id="screenBox"><video controls playsinline id="screenVideo"></video><span id="screenHint"></span></div>'+
      '<div class="spread"><b class="mono" id="currentCut"></b><span class="muted" id="screenName"></span></div>'+
      '<div class="switchRow">'+both.map(k=>btn('film-'+k,'看 '+k)).join('')+
      ['无声连续画面','只听声音','连续声画'].map((v,i)=>btn('film-mode'+i,v)).join('')+'</div>'+
      '<div class="switchRow">'+btn('film-play','播放 / 暂停')+btn('film-prev','退一帧')+btn('film-next','进一帧')+btn('film-three','连放相邻三镜')+
      btn('film-note','带位置记意见','primary')+'</div>'+
      '<p class="muted">使用同一零点、同一帧率的完整导出片。切换 A / B 时保留播放位置。画面时码按工程 '+fps+' fps 估算，浏览器定位仅供审看。媒体只保留在本次会话。</p></div>');
    const root=$('.screening'),v=player();
    let stopAt=null,ready=false;
    function refresh(){
      const n=fid(),i=index(n),s=p.shots[i];
      $('#currentCut').textContent=ready?side+'   '+Y.clock(n,fps)+'  ·  '+s.id+'  +'+(n-starts[i])+' F':'尚未载入';
      $('#screenName').textContent=movies[side]?.name||'';
      const diff=ready?Math.round(v.duration*fps)-end:0;
      $('#screenHint').textContent=!ready?'选择 A 或 B，按当前镜号开始':mode==='只听声音'?'只听声音':'';
      root.querySelectorAll('button').forEach(b=>{
        const k=b.dataset.a.slice(5);
        b.disabled=both.includes(k)?!movies[k]:!ready;
        b.classList.toggle('chosen',k===side||b.textContent===mode);
        if(k==='note'&&diff)b.disabled=true;
      });
      if(diff)$('#screenHint').textContent='片长相差 '+diff+' 帧，请先确认版本';
    }
    function show(key){
      if(!movies[key])return;
      if(ready)t=v.currentTime;
      const id=++seq;
      ready=false;side=key;stopAt=null;v.pause();
      v.onloadedmetadata=()=>{
        if(id!==seq||!v.isConnected)return;
        if(!Number.isFinite(v.duration)||v.duration<=0){toast('不能确认片长。');return}
        ready=true;v.currentTime=Math.min(t,Math.max(0,v.duration-1/fps));refresh();
      };
      v.onerror=()=>{if(id===seq&&v.isConnected)toast('浏览器无法播放此文件，请换兼容的本地视频。')};
      v.src=movies[key].url;refresh();
    }
    function update(){
      if(!v.isConnected)return;
      if(stopAt!==null&&v.currentTime>=stopAt){
        v.pause();v.currentTime=Math.max(0,stopAt-1/fps);stopAt=null;
      }
      refresh();
    }
    for(const key of both)$('#pick'+key).onchange=e=>{
      const file=e.target.files[0];if(!file)return;
      if(movies[key])URL.revokeObjectURL(movies[key].url);
      movies[key]={name:file.name,url:URL.createObjectURL(file)};show(key);
    };
    v.ontimeupdate=update;v.onseeked=update;v.onended=update;
    v.onplay=()=>{
      const active=seq;
      function follow(){
        if(active!==seq||!v.isConnected||v.paused)return;
        if(stopAt!==null&&v.currentTime>=stopAt)update();
        else requestAnimationFrame(follow);
      }
      follow();
    };
    function setMode(){
      v.muted=mode==='无声连续画面';
      v.classList.toggle('audioOnly',mode==='只听声音');
      refresh();
    }
    v.onvolumechange=()=>{if(mode==='无声连续画面'&&!v.muted)v.muted=true};
    $('#dialog').addEventListener('close',()=>{v.pause();v.removeAttribute('src');v.load()},{once:true});
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      e.stopPropagation();const k=b.dataset.a.slice(5);
      if(both.includes(k)){show(k);return}
      const n=fid(),i=index(n);stopAt=null;
      if(k.startsWith('mode')){mode=b.textContent;setMode();return}
      if(k==='play'){if(v.paused){v.playbackRate=1;v.play().catch(()=>toast('请检查播放格式。'))}else v.pause();return}
      v.pause();
      if(k==='prev'||k==='next')v.currentTime=clamp(n+(k==='next'?1:-1))/fps;
      if(k==='three'){
        v.playbackRate=1;v.currentTime=starts[Math.max(0,i-1)]/fps;
        stopAt=(starts[i+2]??end)/fps;
        v.play().catch(()=>toast('请用播放器控件播放。'));
      }
      if(k==='note'){
        const detail=side+' · '+Y.clock(n,fps)+' · 镜内帧号 '+(n-starts[i])+'　';
        v.pause();go(i);room.open(2);
        const f=$('#roomForm');
        f.elements.observed.value=detail;f.elements.observed.focus();
        f.elements.observed.dispatchEvent(new Event('input',{bubbles:true}));
        toast('仅带入位置。请按实际观看或听辨情况选择依据。');
      }
    };
    setMode();if(movies[side])show(side);
  }
  return {open,clear};
};
