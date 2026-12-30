'use strict';
globalThis.YanBridge = (()=>{
  const Y=globalThis.Yan;
  const txt=(x,n=1500)=>typeof x==='string'?x.trim().slice(0,n):'';
  // Import a timeline projection only. Never open any of the paths in the input.
  function fromHub(t){
    if(!t||!Array.isArray(t.shots)||!t.shots.length||t.shots.length>500||
       ![24,25,30].includes(t.fps)||!Y.ratios.includes(t.aspect_ratio)||
       (t.end_exclusive!=null&&t.end_exclusive!==true)||t.drop_frame)
      throw Error('需要非丢帧、出点不含、24/25/30 fps 的 StudioHub 时间线和已支持的画幅。');
    if(!txt(t.project_title,80))throw Error('缺少时间线名称 project_title。');
    const ids=new Set(),mapping=new Map(),fps=t.fps;
    let cursor=0;
    const shots=t.shots.map((v,i)=>{
      const id=txt(v?.shot_id,40);
      if(!id||id!==v.shot_id||ids.has(id)||!txt(v.visual))throw Error('第 '+(i+1)+' 镜原镜号缺失、重复、过长或缺 visual。');
      ids.add(id);
      const err=()=>{throw Error(id+' 帧区间不连续、冲突或超限。请检查出点是否不含。')};
      const start=v.start_frame??cursor;
      let len=v.duration_frames??v.frames;
      if(len==null){
        if(v.end_frame!=null)len=v.end_frame-start;
        else if(typeof v.duration_sec==='number'&&Number.isFinite(v.duration_sec))len=Math.round(v.duration_sec*fps);
      }
      if(!Number.isInteger(start)||start!==cursor||!Number.isInteger(len)||len<1||len>36000||
        (v.frames!=null&&v.frames!==len)||(v.end_frame!=null&&v.end_frame!==start+len))err();
      for(const [sec,expected] of [[v.start_sec,start],[v.end_sec,start+len],[v.duration_sec,len],[v.start,start],[v.end,start+len]]){
        if(sec!=null&& (typeof sec!=='number'||!Number.isFinite(sec)||Math.abs(sec*fps-expected)>0.51))err();
      }
      cursor+=len;
      const raw=txt(v.scene_id), sec=txt(v.section)||'单场';
      if(!mapping.has(sec))mapping.set(sec,'S'+Y.pad(mapping.size+1));
      const scene=/^S\d{2,5}$/.test(raw)?raw:mapping.get(sec);
      const g=txt(v.group_id)||(/^P\d{2,5}$/.test(raw)?raw:'');
      const group=/^P\d{2,5}$/.test(g)?g:'P'+Y.pad(i+1,3);
      const size=txt(v.shot_size), camera=txt(v.camera_move), lens=parseFloat(v.lens);
      const move=/绕/.test(camera)?'环绕':/跟/.test(camera)?'跟随':/横移|平移/.test(camera)?'横移':/推/.test(camera)?'推近':/拉/.test(camera)?'拉远':'固定';
      return {id:'F'+Y.pad(i+1,3),sourceId:id,sourceIn:v.yan_source_in,scene,group,frames:len,action:txt(v.visual),
        beats:txt(v.title)||sec,subject:txt(v.subject)||txt(v.title),speaker:txt(v.speaker),dialogue:txt(v.dialogue),
        size:/微距|特写/.test(size)?'特写':/近/.test(size)?'近景':/全/.test(size)?'全景':/远/.test(size)?'远景':'中景',
        move,camera:[size,camera].filter(Boolean).join(' · '),lens:lens>=8&&lens<=400?lens:50,
        sound:[txt(v.sfx),txt(v.audio_bridge),txt(v.music)].filter(Boolean).join(' / '),
        check:txt(v.edit_out)||txt(v.cut),head:v.proposed_head_frames??0,tail:v.proposed_tail_frames??0};
    });
    if(t.total_frames!=null&&t.total_frames!==cursor)throw Error('StudioHub 总帧数与逐镜累计不一致。');
    return Y.normalize({title:txt(t.project_title,80),fps,ratio:t.aspect_ratio,target:cursor,mode:'drama',
      origin:'StudioHub · 待核试排',shots,style:'待确认。原工程视觉与声音资料需另核。',
      room:{mode:'仅记录',phase:'分镜',goal:'对照原镜号、时间基准和导演指定稿。景别、运镜及焦距为映射或占位。另核台词事件、资产与母轨。'}});
  }
  function toHub(p){
    let a=0;
    const seen=new Set(p.shots.map(s=>s.sourceId||s.id));
    if(seen.size!==p.shots.length)throw Error('原镜号与新增镜号重复，需先整理映射。');
    return {project_title:p.title,aspect_ratio:p.ratio,fps:p.fps,total_frames:Y.sum(p.shots),
      end_exclusive:true,drop_frame:false,source_type:'yan_timing_draft',shots:p.shots.map(s=>{
        const start=a;a+=s.frames;
        return {shot_id:s.sourceId||s.id,yan_source_in:s.sourceIn,scene_id:s.scene,group_id:s.group,section:s.beats,
          start_frame:start,end_frame:a,duration_frames:s.frames,duration_sec:s.frames/p.fps,
          shot_size:s.size,camera_move:s.camera||s.move,lens:s.lens,visual:s.action,
          proposed_head_frames:s.head,proposed_tail_frames:s.tail,speaker:s.speaker||'',dialogue:s.dialogue,sfx:s.sound,edit_out:s.check,prompt:Y.prompt(p,[s],true)};
      })};
  }
  return {fromHub,toHub};
})();
