'use strict';
// Original four-second blocking exercise. No project, microphone, file or network access.
globalThis.YanRehearsal=(()=>{
  const fps=24,length=96,cue=60,first=264,rate=48000;
  function pose(frame,stop){
    const t=Math.max(0,Math.min(1,(frame-(stop-46))/46));
    // Ease into the slide. The leg catches on the seam, with a small elastic tilt.
    const d=frame-stop;
    return {dx:240*t*t*(2-t),tilt:d<0?0:1.5*Math.exp(-d*.24)*Math.sin(d*.86)};
  }
  function sound(){
    const data=new Float32Array(rate*length/fps);
    let seed=1827,air=0,low=0,prev=0;
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      const t=i/rate,u=t-cue/fps;
      air+=.16*(noise-air);low+=.017*(air-low);
      const gate=Math.min(1,t*7,(length/fps-t)*9);
      const slide=Math.min(1,Math.max(0,(t-.44)*2))*Math.min(1,Math.max(0,-u*45));
      let v=.022*low*gate+slide*((air-low)*(.056+.021*Math.sin(47*t))+.01*Math.sin(6.283*(104*t+16*t*t)));
      if(u>=0){
        const ping=(f,k)=>Math.sin(2*Math.PI*f*u)*Math.exp(-k*u);
        v+=.31*ping(161,24)+.18*ping(545,50)+.1*ping(993,63)+.14*noise*Math.exp(-105*u);
      }
      prev=.14*prev+.86*v;
      data[i]=prev*gate;
    }
    // Short room reflections. Both cuts use this exact same buffer.
    for(const [delay,gain] of [[.043,.15],[.081,.074],[.116,.042]]){
      const offset=Math.round(delay*rate);
      for(let i=data.length-1;i>=offset;i--)data[i]+=data[i-offset]*gain;
    }
    return data;
  }
  function open({$,btn,modal}){
    const order=Math.random()<.5?[60,64]:[64,60];
    const action=(id,label,style='')=>btn('study-'+id,label,style);
    const scene=YanStage({id:'F005',move:'固定',size:'中景'},'chorus',0);
    modal('红椅停下的瞬间 · 4 秒盲听练习',
      '<div id="study"><p>各放一遍。哪次先听到撞击、后看见停下？先凭感觉，再对帧。</p>'+
      '<div id="studyView">'+scene+'</div>'+
      '<div class="spread"><b class="mono" id="studyFrame"></b><span>F005　 /　24 fps</span></div>'+
      '<input id="studySeek" type="range" min="0" max="95" step="1" value="0" aria-label="镜内帧号">'+
      '<div class="switchRow">'+action('a','播放 A','primary')+action('b','播放 B','primary')+
      action('pause','暂停')+action('prev','退一帧')+action('next','进一帧')+'</div>'+
      '<div class="switchRow">'+action('swap','同帧切到 B')+action('cue','到撞击声')+action('answer','揭晓时机')+'</div>'+
      '<p id="studyStatus" role="status"></p><div class="roomHint" id="studyResult" hidden></div>'+
      '<p class="muted">原创调度示意与合成拟音。每次打开随机排序，不改工程。浏览器和耳机可能带来延迟，不能作为设备校准依据。</p></div>');
    const root=$('#study'),view=$('#studyView [data-seat]'),seek=$('#studySeek'),status=$('#studyStatus');
    const get=id=>root.querySelector('[data-a="study-'+id+'"]');
    let context,buffer,source,side=0,frame=0,token=0,raf,start=0,usingSound=false;
    function render(n){
      frame=Math.min(length-1,Math.max(0,n));
      const {dx,tilt}=pose(frame,order[side]);
      view.setAttribute('transform','translate('+dx+' 0) rotate('+tilt+' 707 586)');
      $('#studyFrame').textContent='AB'[side]+'　镜内 '+frame+'　全片 '+(frame+first);
      seek.value=frame;
      get('swap').textContent='同帧切到 '+'BA'[side];
      get('prev').disabled=frame===0;get('next').disabled=frame===length-1;
    }
    function stop(){
      token++;cancelAnimationFrame(raf);
      if(source){try{source.stop()}catch{}source.disconnect();source=null}
      get('pause').disabled=true;
    }
    function now(){return usingSound?context.currentTime:performance.now()/1000}
    async function play(i){
      stop();side=i;render(0);
      const run=token;
      usingSound=false;status.textContent='';
      try{
        if(!context)context=new AudioContext();
        if(context.state!=='running')await context.resume();
        if(run!==token)return;
        if(!buffer){
          const values=sound();
          buffer=context.createBuffer(1,values.length,rate);buffer.copyToChannel(values,0);
        }
        source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);
        start=context.currentTime+.06;source.start(start);usingSound=true;
      }catch{
        if(run!==token)return;
        status.textContent='音频不可用，目前只有画面。请允许该页面播放声音。';
      }
      if(!usingSound)start=now();
      get('pause').disabled=false;
      function tick(){
        if(run!==token||!root.isConnected)return;
        const n=Math.floor((now()-start)*fps);
        if(n>=length){render(length-1);stop();return}
        if(n>=0&&n!==frame)render(n);
        raf=requestAnimationFrame(tick);
      }
      tick();
    }
    root.onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      e.stopPropagation();
      const k=b.dataset.a.slice(6);
      if(k==='a'||k==='b'){play(k==='b'?1:0);return}
      if(k==='answer'){
        const r=$('#studyResult');
        r.textContent='声响都在镜内帧号 60（全片 324）。A 在 '+order[0]+' 停下，B 在 '+order[1]+
          ' 停下。晚 4 帧约 167 毫秒。停在声响帧来回切，比较椅脚与地砖。你更想保留哪一种迟疑？';
        r.hidden=!r.hidden;b.textContent=r.hidden?'揭晓时机':'收起答案';return;
      }
      stop();
      if(k==='swap')side=1-side;
      render(k==='cue'?cue:frame+(k==='prev'?-1:k==='next'?1:0));
    };
    seek.oninput=()=>{stop();render(+seek.value)};
    const dialog=$('#dialog');
    dialog.addEventListener('close',()=>{stop();if(context)context.close().catch(()=>{})},{once:true});
    get('pause').disabled=true;render(0);
  }
  return {open,pose,sound,fps,length,cue,first,rate};
})();
