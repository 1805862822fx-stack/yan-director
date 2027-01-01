'use strict';
// Use the same in-memory exercise as the workbench, with no project or storage.
(()=>{
  const $=s=>document.querySelector(s),holder=$('#dialog');
  const btn=(action,caption,style='')=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.a=action;b.className=style;b.textContent=caption;
    return b.outerHTML;
  };
  YanRehearsal.open({$,btn,modal:(_title,html)=>{holder.innerHTML=html}});
  $('#studyView').setAttribute('role','img');
  $('#studyView').setAttribute('aria-label','大厅里，人们让开一条路，红椅滑过地砖。');
  $('#studyResult').setAttribute('role','status');
  const wave=document.createElement('canvas');
  wave.setAttribute('aria-hidden','true');
  wave.width=1600;wave.height=68;
  const sound=YanRehearsal.sound(),ctx=wave.getContext('2d');
  ctx.fillStyle='#9bc6b9';
  for(let i=0;i<400;i++){
    const values=sound.subarray(i*480,(i+1)*480);
    const peak=values.reduce((max,x)=>Math.max(max,Math.abs(x)),0);
    const size=Math.max(1,Math.min(33,Math.sqrt(peak)*40));
    ctx.fillRect(i*4,34-size,2,2*size);
  }
  $('#studySeek').before(wave);
  const seek=$('#studySeek');seek.value=49;seek.dispatchEvent(new Event('input'));
  const video=$('video');
  video.preload='auto';
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){$('[data-a="study-pause"]').click();video.pause()}
  });
  video.addEventListener('play',()=>$('[data-a="study-pause"]').click());
  holder.addEventListener('click',()=>video.pause(),true);
})();
