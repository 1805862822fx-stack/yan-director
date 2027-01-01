'use strict';
// Human-authored production notes. No paths are dereferenced and no media is uploaded.
globalThis.YanSheet=(()=>{
  const Y=globalThis.Yan, R=globalThis.YanRoom;
  const roles=['起幅','中段姿势','落幅','无声运镜','外观参考','母轨','节拍试听','同期','动作拟音','配音','生成回片','字幕','其他'];
  const scopes=['待核','仅本地','可交模型','可公开展示','可交模型及公开展示'];
  const lanes=['对白','歌词','叙事'], bands=['下','上','中'];
  const kinds=['无','局部亮度','物体形变','短促推近','色块','其他'];
  const work=['分镜','预演','回片','精剪','声音','字幕','交付'];
  const text=(v,max=180)=>{
    if(v==null)return '';
    if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0B\x0C\x0E-\x1f]/.test(v))throw Error('制作单文字无效或长度超过 '+max+' 字。');
    return v.trim()
  };
  const obj=v=>{
    if(!v||Array.isArray(v)||typeof v!=='object')throw Error('制作单需要对象。');
    return v;
  };
  const rows=(v,n,fn)=>{
    if(v==null)return [];
    if(!Array.isArray(v)||v.length>n)throw Error('制作单条目超出上限 '+n+'。');
    return v.map(x=>fn(obj(x)));
  };
  const pick=(v,menu)=>{if(!menu.includes(v))throw Error('未知制作单选项。');return v};
  const num=(v,n=99999999)=>{
    if(v===null||v===undefined||v==='')return null;
    if(!['string','number'].includes(typeof v)||!/^\d{1,8}$/.test(String(v))||+v>n)throw Error('帧号必须是非负整数，未知请留空。');
    return +v;
  };
  function shot(v){
    if(!/^F\d{2,5}$/.test(text(v,6)))throw Error('请核对制作单的镜号。');
    return v.trim();
  }
  function day(v){
    const t=text(v,10);if(!t)return '';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(t)||!Number.isFinite(Date.parse(t))||new Date(t).toISOString().slice(0,10)!==t)throw Error('请用有效的 YYYY-MM-DD 日期。');
    return t;
  }
  function asset(v){
    const a={id:v.id==='*'?'*':shot(v.id),name:text(v.name,120),role:pick(v.role,roles),
      source:text(v.source),scope:pick(v.scope,scopes),proof:text(v.proof),
      target:text(v.target,80),tool:text(v.tool,80),version:text(v.version,60),date:day(v.date),
      conditions:text(v.conditions,350),limits:text(v.limits,350),receipt:text(v.receipt,100)};
    if(!a.name||/[,，、;；\r\n\\/]/.test(a.name))throw Error('请填写单个素材代号，不含路径、换行或分隔符。');
    return a;
  }
  function anchor(p){
    const w=R.read(p);
    return {rev:w.rev,track:w.track,fps:p.fps,cut:p.shots.map(s=>[s.id,s.frames,Y.sourceIn(s),s.take].join('.')).join('|')};
  }
  function bind(d){
    const v=obj(d);
    const res={rev:text(v.rev,40),track:text(v.track,120),fps:pick(v.fps,[24,25,30]),cut:text(v.cut,18000)};
    if(!/^F\d{2,5}\.\d{1,5}\.\d{1,6}\.\d{1,4}(\|F\d{2,5}\.\d{1,5}\.\d{1,6}\.\d{1,4}){0,499}$/.test(res.cut))throw Error('缺失有效剪点快照。');
    return res;
  }
  function drift(p,b,ref=anchor(p)){
    return [['rev','工作版'],['track','母轨'],['fps','帧率'],['cut','剪点或源片']].filter(([key])=>b[key]!==ref[key]).map(z=>z[1]);
  }
  function accent(v){
    const a={id:shot(v.id),anchor:bind(v.anchor),type:pick(v.type,kinds),
      start:num(v.start),span:num(v.span,36000),protect:num(v.protect),foley:text(v.foley,350),
      reveal:text(v.reveal,350),phrase:text(v.phrase,240)};
    if(a.type==='无'){a.start=null;a.span=null}
    else if(a.start===null||!a.span)throw Error('使用冲击效果时需要镜内起帧与正整数持续帧数。');
    return a;
  }
  function trial(v){
    const t={id:shot(v.id),anchor:bind(v.anchor),stage:pick(v.stage,work),evidence:pick(v.evidence,R.evidence),
      problem:text(v.problem,500),keep:text(v.keep,500),change:text(v.change,500),result:text(v.result,500),
      exception:text(v.exception,500)};
    if(!t.problem||!t.keep||!t.change)throw Error('请写清问题、保护项和这次只改的一处。');
    return t;
  }
  const timing=/^(\d\d):([0-5]\d):([0-5]\d),(\d{3})[ \t]+-->[ \t]+(\d\d):([0-5]\d):([0-5]\d),(\d{3})$/;
  const millis=(m,i)=>((+m[i]*60+ +m[i+1])*60+ +m[i+2])*1000+ +m[i+3];
  // A frame is displayed if its presentation timestamp lies in [in, out).
  function parse(body,fps){
    pick(fps,[24,25,30]);
    const raw=text(body,300000).replace(/\r\n?/g,'\n');
    if(!raw||raw.includes('\uFFFD'))throw Error('需要非空 UTF-8 SRT 字幕。');
    const parts=raw.split(/\n(?:[ \t]*\n)+/);
    if(parts.length>1500)throw Error('每轨最多 1500 条字幕。');
    return parts.map((block,i)=>{
      const [id,stamp,...lines]=block.split('\n'),m=timing.exec(stamp?.trim()||'');
      const msg=lines.join('\n').trim();
      if(!/^\d{1,8}$/.test(id.trim())||!m||!msg||msg.length>800||msg.includes('-->'))throw Error('第 '+(i+1)+' 块需含序号、标准毫秒时间行和正文，各块以空行分隔。');
      const a=millis(m,1),b=millis(m,5);
      if(b<=a)throw Error('第 '+(i+1)+' 条的结束应晚于开始。');
      return {i:i+1,a,b,from:Math.ceil(a*fps/1000),until:Math.ceil(b*fps/1000),msg};
    });
  }
  function subtitle(v){
    const d={lane:pick(v.lane,lanes),band:pick(v.band,bands),anchor:bind(v.anchor),body:text(v.body,300000).replace(/\r\n?/g,'\n')};
    parse(d.body,d.anchor.fps);return d;
  }
  function normalize(v){
    obj(v);
    if(v.format!=='YAN/sheet/1')throw Error('未知制作单版本。');
    const q={format:v.format,assets:rows(v.assets,1000,asset),accents:rows(v.accents,500,accent),
      subs:rows(v.subs,3,subtitle),trials:rows(v.trials,300,trial)};
    for(const [list,id] of [[q.assets,r=>r.id+'|'+r.name],[q.accents,r=>r.id],[q.subs,r=>r.lane]]){
      if(new Set(list.map(id)).size!==list.length)throw Error('重复的素材、镜头重音或字幕轨。');
    }
    return q;
  }
  const read=p=>p.sheet||normalize({format:'YAN/sheet/1'});
  const keys={assets:v=>v.id+'|'+v.name,accents:v=>v.id,subs:v=>v.lane};
  function update(p,section,v){
    const q=read(p);
    if(!Object.hasOwn(keys,section)&&section!=='trials')throw Error('制作单分区无效。');
    const data={...v};
    if(section!=='assets')data.anchor=anchor(p);
    if(section!=='subs'&&!(section==='assets'&&v.id==='*')&&!p.shots.some(s=>s.id===v.id))throw Error('未找到该镜头。');
    const list=q[section].slice(),key=keys[section],index=key?list.findIndex(x=>key(x)===key(data)):-1;
    if(index===-1)list.push(data);else list[index]=data;
    return Y.normalize({...p,sheet:{...q,[section]:list}});
  }
  function remove(p,section,index){
    const q=read(p);
    if(!Object.hasOwn(keys,section)||!Number.isInteger(index)||!q[section][index])throw Error('请核对要移除的条目。');
    return Y.normalize({...p,sheet:{...q,[section]:q[section].filter((_,i)=>i!==index)}});
  }
  function finish(p,index,result,exception){
    const q=read(p),row=q.trials[index];
    if(!Number.isInteger(index)||!row||row.result)throw Error('请选择尚未复看的记录。');
    if(!text(result,500)||!text(exception,500))throw Error('请写下复看依据、结论与适用限制。');
    const trials=q.trials.map((t,i)=>i===index?{...t,result,exception}:t);
    return Y.normalize({...p,sheet:{...q,trials}});
  }
  function demo(){
    let p=R.demo();
    const s=p.shots[4],id=s.id;
    s.required='红椅造型，滑行运镜';s.asset='红椅造型，听拍片段';s.direction.ref='图定造型，视频管机位';
    p=update(p,'assets',{id,name:'红椅造型',role:'外观参考',source:'练习用虚构原画',scope:'可交模型',proof:'练习 A'});
    p=update(p,'assets',{id,name:'听拍片段',role:'节拍试听',source:'练习用虚构音轨',scope:'仅本地',proof:'练习 B'});
    p=update(p,'accents',{id,type:'短促推近',start:64,span:4,protect:66,phrase:'椅脚停，最后一只鞋还没退。',
      foley:'椅脚摩擦声在停车处断掉。留空，等鞋底蹭地。',reveal:'保留迟一步的脚尖，看清她想坐。'});
    p=update(p,'subs',{lane:'歌词',band:'下',body:'1\n00:00:13,500 --> 00:00:14,500\n谁先坐下'});
    p=update(p,'subs',{lane:'叙事',band:'下',body:'1\n00:00:13,600 --> 00:00:14,800\n还剩一把椅子'});
    return update(p,'trials',{id,stage:'精剪',evidence:'文字',problem:'椅脚停在重拍之后，推近可能挡住迟疑。',
      keep:'锁定母轨、椅子方向和退步。',change:'先关掉推近。看完前后各一镜，再问谁想坐。'});
  }
  function inventory(p){
    const m=new Map(read(p).assets.map(a=>[a.id+'|'+a.name,a]));
    const all=[],used=new Set();
    for(const s of p.shots){
      const need=Y.split(s.required),mounted=Y.split(s.asset);
      for(const k of new Set([...need,...mounted])){
        const a=m.get(s.id+'|'+k)||m.get('*|'+k);
        const status=mounted.includes(k)?'已登记':'缺挂载';
        all.push({id:s.id,name:k,order:mounted.indexOf(k)+1,need:need.includes(k),status,a});
        if(a)used.add(a);
      }
    }
    for(const a of m.values())if(!used.has(a))all.push({id:a.id,name:a.name,order:0,need:false,status:'仅清单',a});
    return all;
  }
  const supplied=x=>!!x&&!/^(?:[-—?？]+|无|未知|不详|待填|待查|待验|待核(?:实)?|未核(?:实)?|未确认|未提供|未记录|unknown|n\/?a|tbd)$/i.test(x.trim());
  const eligible=a=>!!(a&&a.scope.includes('可交模型')&&supplied(a.proof)&&supplied(a.source));
  function suits(a,ref){
    if(ref==='纯文字')return false;
    if(['仅图','视频仅供本地预演'].includes(ref))return ['起幅','中段姿势','落幅','外观参考'].includes(a.role);
    return true;
  }
  function refs(p,s){
    const list=read(p).assets;
    return Y.split(s.asset).filter(name=>{
      const a=list.find(v=>v.id===s.id&&v.name===name)||list.find(v=>v.id==='*'&&v.name===name);
      return eligible(a)&&suits(a,s.direction?.ref);
    });
  }
  function checks(p){
    const q=read(p), issues=[],total=Y.sum(p.shots),base=anchor(p),map=new Map(p.shots.map(s=>[s.id,s]));
    const add=(code,id,msg)=>issues.push({code,id,msg});
    const stale=(r,label)=>{
      const bad=drift(p,r.anchor,base);
      if(bad.length)add('stale',r.id||'',label+' 的'+bad.join('、')+'已改变，请按新时间线复核。');
      return bad.length>0;
    };
    if(!base.rev||!base.track)add('source','','请在导演交接里登记工作版和母轨版本。无母轨可记“无声”。');
    for(const a of q.assets){
      if(a.id!=='*'&&!map.has(a.id))add('orphan',a.id,a.name+' 的原镜已移除。');
      if(a.scope==='待核'||!supplied(a.source)||!supplied(a.proof))add('rights',a.id,a.name+' 缺少来源、使用范围或依据，请留在本地核对。');
      if(a.role==='生成回片'&&![a.tool,a.version,a.receipt,a.date,a.conditions,a.limits].every(supplied))
        add('evidence',a.id,a.name+' 缺少实际模型、版本、回执代号、日期、条件或限制。目标模型不能作证。');
    }
    for(const r of inventory(p)){
      if(r.status==='缺挂载')add('missing',r.id,r.name+' 是必需项，未登记挂载。');
      if(!r.a)add('unlisted',r.id,r.name+' 没有来源清单。');
      else if(r.order&&!eligible(r.a))add('local',r.id,r.name+' 已登记挂载，但没有完整的交模型依据。');
      else if(r.order&&!suits(r.a,map.get(r.id)?.direction?.ref))add('conflict',r.id,r.name+' 和本镜的参考分工不符，已从提示词参考顺序排除。');
      if(r.order&&['母轨','节拍试听'].includes(r.a?.role))add('music',r.id,r.name+' 列在挂载顺序中。若只供本地听拍，移出提交清单。');
    }
    const chars=[],ranges=[];
    for(const s of p.shots){
      const d=s.direction;if(!d)continue;
      const t=R.timing(p,s);
      if(d.hit!==null&&d.hit>=s.frames)add('hit',s.id,'触点超出镜内范围。');
      if(d.beat!==null&&d.beat>=total)add('beat',s.id,'声音重拍超出全片。');
      if(d.beat!==null&&(!d.track||d.track!==base.track))add('track',s.id,'重拍的母轨版本不符或未填写，请重听。');
      if(t.delta)add('offset',s.id,'动作比声音'+(t.delta>0?'晚 ':'早 ')+Math.abs(t.delta)+' 帧。原速复听后决定是否保留。');
    }
    for(const a of q.accents){
      const s=map.get(a.id);if(!s){add('orphan',a.id,'重音原镜已移除。');continue}
      if(stale(a,'重音'))continue;
      if(a.protect!==null&&a.protect>=s.frames)add('rest',a.id,'保护反应的起帧超出镜内范围。');
      if(a.type==='无')continue;
      const end=a.start+a.span;
      if(end>s.frames)add('overrun',a.id,'冲击效果越过切点 '+(end-s.frames)+' 帧。');
      if(a.protect!==null&&end>a.protect)add('mask',a.id,'效果侵入反应保护段。先试一次无效果版本。');
      const pos=Y.tc(p,s)+a.start;
      ranges.push({id:s.id,start:pos,end:pos+a.span});
    }
    for(const track of q.subs){
      if(stale(track,track.lane))continue;
      let previous=null,furthest=-1;
      for(const c of parse(track.body,p.fps)){
        const label=track.lane+' #'+c.i;
        if(c.b*p.fps>1000*total)add('subtitle-end','',label+' 超出成片末尾。');
        if(c.until<=c.from)add('invisible','',label+' 没有覆盖可显示帧。');
        if(previous&&previous.a>c.a)add('order','',label+' 起点早于上一条。');
        else if(c.a<furthest)add('overlap','',label+' 与本轨前字幕重叠。');
        previous=c;furthest=Math.max(c.b,furthest);
        if(c.until>c.from){
          const hits=ranges.filter(hit=>c.from<hit.end&&c.until>hit.start);
          if(hits.length)add('impact-text',hits[0].id,label+' 与冲击画面同帧。'+(hits.length>1?'共 '+hits.length+' 处。':'')+'原速检查识读。');
        }
        chars.push({...c,label,lane:track.lane,band:track.band});
      }
    }
    chars.sort((a,b)=>a.from-b.from);
    const active=new Map();
    for(const c of chars){
      if(c.until<=c.from)continue;
      for(const z of active.values())if(c.lane!==z.lane&&c.band===z.band&&c.from<z.until)
        add('collision','',z.label+' 和 '+c.label+' 同时占用'+c.band+'区。');
      const k=c.lane+'|'+c.band;if((active.get(k)?.until||-1)<c.until)active.set(k,c);
    }
    for(const t of q.trials){
      if(!t.result)add('pending',t.id,'试改尚无复看结果。');
      if(t.result&&!t.exception)add('limit',t.id,'补写可能不适用的情形，避免把一次结果当作定律。');
    }
    return issues;
  }
  const shown=x=>x==null||x===''?'未填':String(x);
  function report(p){
    const q=read(p),ref=anchor(p),issues=checks(p);
    return ['制作核对 · '+p.title,'工作版 '+shown(ref.rev)+' / 母轨 '+shown(ref.track)+' / '+p.fps+' fps / '+Y.sum(p.shots)+' 帧',
      '这是人工登记与时码比较，不验证授权、音频内容、实际提交或成片效果。','',
      '需要复看 '+issues.length+' 处',...issues.map(a=>[a.id,a.msg].filter(Boolean).join('  ')),
      '','重拍 / 触点 / 冲击效果 / 反应保护（出点不含）',
      ...p.shots.filter(s=>s.direction||q.accents.some(a=>a.id===s.id)).map(s=>{
        const n=R.note(s.direction||{}),a=q.accents.find(v=>v.id===s.id),t=R.timing(p,s);
        const pos= a&&drift(p,a.anchor,ref).length?'旧版重音待复核':a&&a.type!=='无'?a.type+' 镜内 ['+a.start+','+(a.start+a.span)+')':'无冲击';
        return [s.id,'重拍 '+shown(n.beat),'全片触点 '+shown(t.hit),'帧差 '+shown(t.delta),
          pos,'镜内保护 '+shown(a?.protect),a?.phrase,a?.foley,a?.reveal].filter(Boolean).join(' | ');
      }),'','字幕（SRT 不含屏幕位置）',...q.subs.map(r=>[r.lane,r.band+'区',parse(r.body,r.anchor.fps).length+' 条',drift(p,r.anchor,ref).length?'旧版待复核':'当前快照'].join(' | ')),
      '','失败复盘（历史记录保留原版本）',...q.trials.map(r=>[r.id,r.anchor.rev,r.anchor.track,r.stage,r.evidence,'问题 '+r.problem,
        '保留 '+r.keep,'只改 '+r.change,'复看 '+(r.result||'待验'),'限制 '+(r.exception||'待验')].join(' | '))].join('\n');
  }
  function csv(p){
    const cells=[['镜号','标识','必需','挂载顺序','清单状态','用途','来源','范围','依据代号','预定模型','实际模型','版本','日期','回执代号','测试条件','适用限制']];
    for(const {id,name,need,order,status,a} of inventory(p))
      cells.push([id,name,need?'是':'否',order||'',status,a?.role,a?.source,a?.scope,a?.proof,a?.target,a?.tool,a?.version,a?.date,a?.receipt,a?.conditions,a?.limits]);
    return '\uFEFF'+cells.map(row=>row.map(YanPack.cell).join(',')).join('\r\n')+'\r\n';
  }
  function outputs(p){
    const q=read(p),files=[['04_总表与进度/项目资产清单.csv',csv(p)],['05_校验/制作复核.txt',report(p)]];
    for(const t of q.subs)if(!drift(p,t.anchor).length)files.push(['08_字幕/'+t.lane+'.srt',t.body.replace(/\n/g,'\r\n')+'\r\n']);
    return files;
  }
  return {roles,scopes,lanes,bands,kinds,work,anchor,drift,parse,normalize,read,update,remove,finish,demo,inventory,refs,checks,report,csv,outputs};
})();
