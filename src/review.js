'use strict';
// Creative prompts are suggestions. Only contradictions in declared production data are errors.
globalThis.YanReview = (() => {
  const Y = globalThis.Yan;
  const library = [
    ['故事','选择的代价',/讽刺|剥削|权力|代价|寓言|荒诞|财产|压榨/,
      '交代谁控制资源、谁付代价。让人物先被迫，再有一次可以停手的机会。用他主动伸手的动作交代选择。',
      '撤掉最后的评语，观众能否指出获利者和受损者？结局改变了谁的处境？'],
    ['故事','知道与行动',/悬疑|揭示|反转|误读|缺席|秘密|证据|发现|认出/,
      '登记谁先看到证据。铺垫和揭示使用同一件可辨认的物件。把发现、决定、弥补分开演。',
      '逐镜暂停，人物只能依据刚才看见或听见的信息行动。遮住揭示镜，后果还会无缘无故发生吗？'],
    ['故事','笑点先演一遍',/喜剧|梗|滑稽|笑|荒诞|反差|意外|包袱/,
      '先让观众猜到下一步，再打断它。起幅留在触发前，意外之后给对手一个清楚的反应。',
      '遮去解释，复述起势、触发、意外、反应。声音梗另做仅听测试。缺起势先查现有素材的前后余量。'],
    ['故事','产品参与高潮',/广告|产品|品牌|功能|演示|工具|操作界面/,
      '让主角亲自操作此前受阻的对象，展示操作前后同一位置的改变，再切回人物反应。',
      '原速首看能指出谁操作、改了什么、结果怎样。去掉产品若仍可解决问题，重写高潮。'],
    ['表演','听者也要行动',/对白|对话|台词|回应|开口|接话|口型|配音|声线/,
      '逐句写给谁听、想换来什么。听者用视线或手部动作改变下一拍。试读后只加未与说话重合的反应时间。',
      '对照锁稿逐字听，核称谓、停连、口型和语气。先保留反应，再决定拆镜或缩句。锁稿有变化须另记。'],
    ['表演','系列音色',/音色|配音|声线|系列|跨集|试音/,
      '给角色登记同一音色代号，另存有权使用的样本、来源、参数及表演说明。先试三句情绪跨度大的对白。',
      '把相隔最远的两场连听。分别记录音色一致性和表演是否有效，试音与正式采用分列。'],
    ['美术','同镜试画',/画风|美术|参考图|定风格|动画|插画|摩尔纹|噪点|材质/,
      '同一机位、动作和光线只换一个造型变量。先缩小看剪影和受力，再放大检查纹理、噪点与摩尔纹。',
      '锁定的是哪一幅的哪些特征？单张通过后先试运动。记录被否定特征的适用范围，避免扩大到整个题材。'],
    ['预演','接触与重量',/咬|踩|抬|握|接住|抓|伸手|触碰|推|递给|抱|滑|扯|脚|摔|撞|碰/,
      '拆成接触前、首次接触、承重和余动。接触点落在同一位置，力传到身体和道具。先做最难一小段。',
      '逐帧查手别、脚底、遮挡和惯性。接触后物件才动，主体受力有反馈，无突然穿插或滑步。'],
    ['预演','绕行与揭示',/绕|旋转|图案|倒影|透视|背面|遮挡|翻转/,
      '锁住平面图案和背面位置，明确运镜的目的、转向与停点。用灰模或运动参考先走一遍。',
      '核起、中、末帧及遮挡临界帧。图案跟随物体透视，背面信息不抢先出现，区分机位验证和表演验收。'],
    ['预演','镜组与补拍',/镜组|参考|首帧|补镜|重抽|补拍|返修|重做/,
      '列外观、起幅、运动三类参考与实际挂载顺序。先试风险最高的一镜。首帧已有的动作从下一步写起。',
      '先找可剪的入出点。仅在缺口仍在时列补拍镜号、所需帧数和成本。按本次授权安排生成。'],
    ['剪辑','三镜连放',/转场|翻页|生硬|衔接|连贯|接戏|剪辑|PPT|跳切|跳帧/i,
      '前镜从哪边出、这一镜接哪一拍、下一镜停在哪里？把动作方向和持续的环境声贯穿两处切口。',
      '原速连放三镜再逐帧看切口。关掉转场特效后，仍能跟住动作和视线。留意闪帧与反复起音。'],
    ['剪辑','一次看懂',/分屏|字效|字幕|廉价|看不懂|晦涩|特效|首屏|花字/,
      '先用一幅画面和一个动词讲清动作。分屏要有阅读先后。字效跟随真实物体的边缘、运动或遮挡。',
      '按目标屏幕尺寸原速播放一次，能复述对象、动作、结果再加装饰。读不完就延长、拆开或简化。'],
    ['剪辑','乐句与群像',/音乐|副歌|群像|合唱|节拍|人群|全队|队列|合影|MV/i,
      '按实听标出强拍、歌词起音和休止。群体先同步，再让一人错拍，下一次重复改变具体后果。',
      '对齐动作落点与母轨。分镜平淡先改因果，剪成后平淡先试听重音。跨段的同一口令只响一次。'],
    ['剪辑','重复要有差异',/隐喻|重复|传送|机械|齿轮|循环|脱轨|变奏/,
      '第一遍立运动规则，第二遍只改速度或阻力，第三遍让一个物件脱轨。保留静止或余动。',
      '隐藏说明后能否复述哪次重复改变了局面？看前后物件比例、运动方向和缺口位置。'],
    ['声音','声音接过动作',/声音|音效|环境|拟音|混音|响度|收声|呼吸|配乐|声场|发声/,
      '写明谁先响、哪一帧接触、谁收声。对白、环境、拟音、音乐分开保留，从同一零点对齐。夹乐原轨隔离后复听。',
      '单听对白再回到全混。不要把总混与分轨叠放。估算拆分要标串音，响度读数不能代替对白可懂度试听。'],
    ['声音','同画面换声',/音乐|配乐|音效|听感|平淡|退步|试听|研究|声音设计/,
      '锁住画面和对白，匹配回放响度再切换两种音乐或环境声。说出选择改变了谁的情绪或哪一刻的判断。',
      '记下偏好、反例和不确定处。需要归因时再保声换画，一轮只换一个变量。'],
    ['交付','双语与专名',/字幕|双语|粤语|方言|翻译|术语|专名/,
      '定上下行语种、简繁和专名表。按呼吸分段。片头文字单设样式，注明有意重叠的双行时间窗。',
      '原速查可读性、安全区与口型，逐条排意外重叠。纯加字幕需比对原声和总帧数。'],
    ['交付','只改指定段',/锁稿|锁定|局部|只改|替换|母版|返修|重剪|修订|发布/,
      '复制认可版再改。记录起帧含、止帧不含的范围。把源镜号、版本、实用入出点和变速对齐。',
      '检查段外帧与声音、片长、切口和字幕。核对文件名、正文版本与实测时长，分清试排、技术通过和用户认可。'],
    ['美术','参考分工',/灰模|表演僵|穿帮|太僵|机位参考|视频参考|三维预演/,
      '用同一镜比较只用图和增加无声机位参考。视频管路径，图管外观。表演先看重心、停顿与施力。',
      '如果空间因此清楚，表演却被拉直，保留机位数据做内部预演。用关键姿态重试局部。'],
    ['剪辑','切点与触点',/重奏|慢半拍|动接动|字头|伸手太慢|重音|卡点/,
      '在母轨上标记发声或重音，再找画面接触帧。切入点可以早于接触，保住预备动作与余势。',
      '同段只变一个接点。听拍、静音、合看各一次，记录提前或滞后的帧数与主观观感。'],
    ['表演','群体与个人',/群舞|舞蹈|反摆|齐舞|合唱|领舞/,
      '让上一人的动作成为下一人的原因。用重心传递压力，再保留一个人没跟上的部位。',
      '静音看能否说清谁先动、谁被带走。去掉插舞后若人物选择没有变化，换回故事里的动作。'],
    ['画面','闪暗与扫影',/闪黑|发灰|灰片|闪屏|黑帧|扫影/,
      '先查时间戳与近黑帧，再看相邻帧的局部明暗、遮挡和叠层。全帧不黑也可能有局部闪暗。',
      '固定调色去掉一层遮挡，原速与同帧各看一次。保留现场阴影和合理明暗，不凭平均亮度定案。'],
    ['交付','版本分流',/双语|水印|活动版|带标|净版|多版本/,
      '用同一母版分出字幕、标识和混音组合。改名、换画幅或换字幕后核对首尾与片名。',
      '逐个登记用途、文件、技术检查、导演意见和发布凭据。试看片与外发版单列。'],
    ['交付','发布与复盘',/发布|流量|平台|投放|手机|横竖|封面|竖屏|传播/,
      '保留母版，单做传播剪。核首屏、构图、音画完整性、素材来源和发布授权。记录版本、统计口径和时窗。',
      '相互覆盖的累计读数不能相加。将观察、推测和验证分栏，不能用播放量直接证明某次修改有效。']
  ];
  const fallback = {drama:'知道与行动', chorus:'乐句与群像', machine:'重复要有差异'};
  function cards(p,s) {
    const brief = [p.title,p.brief,p.style].join(' ');
    const shot = s ? [s.action,s.start,s.end,s.beats,s.check,s.move,s.camera,s.sound,s.dialogue?'对白':'',s.required?'参考':'',s.status==='返修'?'返修':''].join(' ') : '';
    return library.map(([phase,title,re,action,test])=>({
      phase,title,action,test,
      weight:(s && re.test(s.note||'')?10:0)+(re.test(shot)?4:0)+(re.test(brief)?2:0)+(title===fallback[p.mode]?1:0)
    })).filter(c=>c.weight).sort((a,b)=>b.weight-a.weight);
  }
  function brief(b){
    return cards(b).slice(0,5).map(c=>c.title+'｜'+c.action).join('\n');
  }
  function checks(p) {
    const issues=[], voices=new Map();
    const add=(s,msg,kind='提醒')=>issues.push({id:s.id,kind,msg});
    for (let i=0;i<p.shots.length;i++) {
      const s=p.shots[i];
      if(s.speaker&&s.voice){
        const first=voices.get(s.speaker);
        if(first && first.voice!==s.voice)add(s,'同一角色的音色代号与 '+first.id+' 不同。确认是否有意换声。');
        else if(!first)voices.set(s.speaker,s);
      }
      if(!s.dialogue)continue;
      let frames=s.frames;
      // Only consecutive silent continuation shots with the same event can carry this line.
      for(let j=i+1;s.event && j<p.shots.length;j++){
        const next=p.shots[j];
        if(next.event!==s.event||next.dialogue)break;
        frames+=next.frames;
      }
      const pause=s.afterFrames||0;
      if(s.readFrames){
        const deficit=s.readFrames+pause-frames;
        if(deficit>0)add(s,'实读与额外反应合计超出 '+deficit+' 帧。延长、登记连续跨镜或重排。','需修正');
      } else if(pause>=frames) {
        add(s,'额外反应已占满对白窗口，请重排。','需修正');
      } else {
        const count=(s.dialogue.match(/[\p{L}\p{N}]/gu)||[]).length;
        if(count*p.fps>6*(frames-pause))add(s,'对白较密，'+count+' 个文字或数字仅余 '+Y.sec(frames-pause,p.fps)+' 秒。请录一次实读再判断。');
      }
    }
    return issues;
  }
  function compare(base,current){
    // Require explicit identities instead of guessing IDs during import.
    for(const p of [base,current]){
      if(p?.format!=='YAN/1'||![24,25,30].includes(p.fps)||!Array.isArray(p.shots)||!p.shots.length||p.shots.length>500||
          Array.from(p.shots).some(s=>typeof s?.id!=='string'||!/^F\d{2,5}$/.test(s.id)||!Number.isInteger(s.frames)||s.frames<1||s.frames>36000||
             typeof s.action!=='string'||!s.action.trim()||['event','dialogue'].some(k=>s[k]!=null&&typeof s[k]!=='string'))||
          new Set(p.shots.map(s=>s.id)).size!==p.shots.length)throw Error('请使用带唯一镜号、帧率及净帧数的 YAN/1 工程。');
    }
    const changes=[];
    function add(id,what){ changes.push({id,what}); }
    if(base.fps!==current.fps)add('全片','帧率变化 '+base.fps+' → '+current.fps);
    if((base.room?.track||'')!==(current.room?.track||''))add('全片','母轨标识变化');
    if((base.room?.locks||'')!==(current.room?.locks||''))add('全片','保护项变化');
    if(base.ratio!==current.ratio)add('全片','画幅变化');
    if(Y.sum(base.shots)!==Y.sum(current.shots))add('全片','总帧数变化 '+Y.sum(base.shots)+' → '+Y.sum(current.shots));
    const old=new Map(base.shots.map(s=>[s.id,s])), now=new Map(current.shots.map(s=>[s.id,s]));
    const order=(a,b)=>[...a.keys()].filter(id=>b.has(id)).join(' ');
    if(order(old,now)!==order(now,old))add('全片','原镜顺序变化');
    for(const [id,s] of old){
      const t=now.get(id);
      if(!t){add(id,'原镜缺失');continue;}
      if(s.frames!==t.frames)add(id,'净帧变化 '+s.frames+' → '+t.frames);
      if((s.dialogue||'')!==(t.dialogue||''))add(id,'对白变化 '+(s.dialogue||'∅')+' → '+(t.dialogue||'∅'));
      if((s.event||'')!==(t.event||''))add(id,'台词事件变化');
      if(['speaker','voice','sound'].some(k=>(s[k]??'')!==(t[k]??''))||['readFrames','afterFrames'].some(k=>(s[k]||0)!==(t[k]||0)))add(id,'声音或表演登记变化');
      if(['subject','action','start','end','move','camera','size','lens','scene','group','continuity','cue'].some(k=>(s[k]??'')!==(t[k]??'')))add(id,'画面调度或接戏变化');
      if(JSON.stringify(s.direction)!==JSON.stringify(t.direction))add(id,'参考分工或落点登记变化');
      if((s.sourceIn??s.head)!==(t.sourceIn??t.head))add(id,'回剪源入点变化');
      if((s.sourceId||'')!==(t.sourceId||''))add(id,'原镜号映射变化');
      if(s.status==='通过'&&['clip','status','source','take','head','tail'].some(k=>s[k]!==t[k]))add(id,'已采用回片或余量变化');
    }
    for(const id of now.keys())if(!old.has(id))add(id,'新增镜头');
    return changes;
  }
  function report(p){
    const book=new Map(), rows=[];
    for(const s of p.shots){
      const picks=cards(p,s).slice(0,3);
      for(const c of picks)book.set(c.title,c);
      const voice=[s.speaker,s.voice,s.readFrames?'实读 '+s.readFrames+' 帧':'',s.afterFrames?'另留 '+s.afterFrames+' 帧':''].filter(Boolean);
      rows.push([s.id,...voice,...picks.map(c=>c.title)].join(' / '));
    }
    return ['导演复核建议 · 仅依据工程文字与登记，需人工验证',...rows,
      ...[...book.values()].map(c=>c.phase+' · '+c.title+'\n'+c.action+'\n复核　'+c.test)].join('\n');
  }
  // Explicitly compare a production note with a target. No file discovery or media inference.
  function checkSlate(expected,filename,body) {
    if(!/^[RV]\d+(?:\.\d+)*$/i.test(expected?.revision||'')||
       !Number.isSafeInteger(expected.frames)||expected.frames<1||![24,25,30].includes(expected.fps)||
       typeof filename!=='string'||typeof body!=='string') throw Error('需要版本号、总帧数、帧率和声音说明。');
    const intro=body.split(/\r?\n/).filter(s=>s.trim()).slice(0,2).join(' ');
    const marks=s=>s.match(/(?<![a-zA-Z0-9])[RV]\d+(?:\.\d+)*(?![a-zA-Z0-9])/i)?.[0]?.toUpperCase();
    const revision=expected.revision.toUpperCase(), notes=[];
    for(const [key,text] of [['文件名',filename],['说明开头',intro]]){
      const found=marks(text);
      if(!found)notes.push(key+'未找到版本号，请人工核对。');
      else if(found!==revision)notes.push(key+'版本 '+found+' 与目标 '+revision+' 不一致。');
    }
    const frames=intro.match(/(?<![\d,.])(\d+)\s*帧(?!\s*(?:每|\/|率|预排))/);
    const fps=intro.match(/(\d+)\s*(?:fps|帧每秒|帧\/秒)/i);
    if(fps && Number(fps[1])!==expected.fps)notes.push('说明帧率与目标不一致。');
    if(frames && Number(frames[1])!==expected.frames)notes.push('说明帧数相差 '+(Number(frames[1])-expected.frames)+' 帧。');
    if(!fps||!frames)notes.push('说明开头未完整标明帧率与帧数。');
    if(/没有(?:演员)?对白|无演员对白|未录对白|没有录制对白|无对白录音|不含演员对白/.test(body))notes.push('说明注明尚无演员对白，勿作正式配音验收。');
    return notes;
  }
  return {cards,brief,checks,compare,checkSlate,report,count:library.length};
})();
