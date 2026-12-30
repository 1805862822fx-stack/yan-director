'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const run=require('node:child_process').spawnSync;
for(const module of ['director','room','bridge','review','agent','feedback','pack'])require('../src/'+module+'.js');
const {Yan:Y,YanRoom:R,YanBridge:B}=globalThis;
const demo=()=>R.demo();
const input=()=>({project_title:'楼梯',fps:25,aspect_ratio:'16:9',shots:[
  {shot_id:'SH030',visual:'幕布落下',frames:61,scene_id:'S02',start_frame:0,end_frame:61},
  {shot_id:'SH109',visual:'观众回头',duration_frames:69,scene_id:'S02',start_frame:61,end_frame:130}
],total_frames:130});
test('the editable example has no claimed film acceptance',()=>{
  const p=demo();assert.deepEqual(p,require('../examples/room.json'));
  assert.deepEqual(Y.normalize(p),p);
  assert.ok(p.shots.every(s=>s.status==='待生成'));
  assert.ok(R.checks(p).some(x=>x.msg.includes('R1')));
});
test('old projects do not acquire made-up reviews, directions or approvals',()=>{
  const p=Y.normalize(require('../examples/chorus.json'));
  assert.ok(!p.room); assert.deepEqual(R.read(p).reviews,[]);
  assert.deepEqual(R.checks(p),[]);assert.ok(!p.room);
});
test('independent task does not disclose answers, author notes, model, title, source or media',()=>{
  const p=demo(),s=p.shots[4];
  p.title=p.style=p.brief=p.room.goal=p.room.locks=p.room.reviews[0].observed='private-identity';
  for(const x of p.shots) x.asset=x.dialogue=x.sound=x.note=x.clip=x.action=x.sourceId='private-material';
  assert.doesNotMatch(R.brief(p,s),/private|先试|椅|齐退|Mix-B/);
  assert.match(R.brief(p,s),/F004.*F005.*F006/);
  assert.match(R.brief(p,s,false),/private-identity/);
  assert.doesNotMatch(R.brief(p,p.shots[0]),/F009/);
});
test('old review cannot silently become today’s decision',()=>{
  const p=demo(),r=p.room.reviews[0];p.room.rev='R8';
  r.observed='historic-note';assert.equal(R.status(p,r),'历史版本');
  assert.doesNotMatch(R.brief(p,p.shots[4],false),/historic-note/);
  assert.match(R.report(p),/historic-note/);p.room.rev='R2';p.shots[0].frames++;
  assert.equal(R.status(p,r),'剪点已变');p.shots.splice(4,1);assert.equal(R.status(p,r),'原镜已移除');
});
test('a decision needs a reason and cannot be set by a model reply',()=>{
  const p=demo(),r=p.room.reviews[0];r.decision='驳回';r.reason='';
  assert.throws(()=>Y.normalize(p),/依据/);
  const b={brief:'晚归',seconds:24,fps:24,ratio:'16:9'};
  p.shots.forEach(s=>s.seconds=3);
  const clean=YanAgent.accept(p,b);assert.ok(!clean.room);assert.ok(!clean.shots[4].direction);
});
test('planned accent and within-shot contact occupy different clocks; zero and last frame are valid',()=>{
  const p=demo(),s=p.shots[4],n=s.direction;
  assert.equal(R.timing(p,s).delta,4);
  n.beat=0;n.hit=0;assert.equal(R.timing(p,s).delta,264);
  n.hit=s.frames-1;assert.equal(R.timing(p,s).hit,359);
  n.hit=s.frames;assert.ok(R.checks(p).some(x=>x.msg.includes('触点')));
  n.hit=null;assert.equal(R.timing(p,s).delta,null);
  for(const v of ['-1','3.5',false,NaN,'123456789'])assert.throws(()=>R.note({hit:v}));
});
test('the score changed and subtitle-estimated onsets both require review',()=>{
  const p=demo();p.room.track='Mix-D';p.shots[4].direction.origin='字幕估计';
  assert.equal(R.checks(p).filter(x=>x.id==='F005').length,2);
  assert.equal(R.status(p,p.room.reviews[0]),'母轨已变');
  const diff=YanReview.compare(demo(),p);assert.ok(diff.some(d=>d.what.includes('母轨')));
  assert.ok(diff.some(d=>d.what.includes('落点')));
});
test('previs-only assets do not appear in a generation brief; private deliberation stays out',()=>{
  const p=demo(),s=p.shots[4];s.asset='front.png，walk.mov';s.direction.ref='视频仅供本地预演';
  s.direction.takeaway='private-result';p.room.reviews[0].observed='private-review';
  const out=Y.prompt(p,[s],true);
  assert.match(out,/front\.png/);assert.doesNotMatch(out,/walk\.mov|private-/);
  assert.ok(Y.inspect(p).some(x=>x.kind==='协作'&&x.id==='F005'));
  s.direction.ref=R.refs[2];assert.match(Y.prompt(p,[s],true),/walk\.mov/);
  s.direction.ref='纯文字';assert.doesNotMatch(Y.prompt(p,[s]),/front\.png|walk\.mov/);
});
test('technical status cannot imply creative approval, publication requires a reported basis',()=>{
  const p=demo(),d=p.room.deliveries[0];
  d.qc='技术通过';assert.equal(Y.normalize(p).room.deliveries[0].approval,'待审');
  d.sent='已发';assert.throws(()=>Y.normalize(p),/凭据/);
  d.proof='本人记录';assert.ok(R.checks(p).some(x=>x.msg.includes('不代表')));
  d.fps=25;assert.ok(R.checks(p).some(x=>x.msg.includes('基准')));
});
test('cannot insert extra private keys into the voluntary form; historical reports aggregate by version',()=>{
  const p=demo();p.room.goal='private';const row=YanFeedback.create(p,{outcome:'useful',topic:'visual',effort:'same'});
  assert.equal(Object.keys(row).length,6);assert.doesNotMatch(JSON.stringify(row),/private|Mix-|R2/);
  const old={...row,version:'0.2.0'};
  assert.equal(YanFeedback.summarize([old]).version,'0.2.0');
  assert.throws(()=>YanFeedback.summarize([old,row]));
  assert.throws(()=>YanFeedback.validate({...row,room:p.room}));
});
test('production package includes the ledger without changing the project',()=>{
  const p=demo(),bytes=YanPack.build(p,{single:()=>'',group:()=>'',report:()=>''});
  const raw=Buffer.from(bytes).toString('utf8');assert.match(raw,/07_协作\/导演交接.txt/);
  assert.match(raw,/07_协作\/timeline_parsed.json/);assert.deepEqual(p,demo());
});
test('hub preserves source shot numbers, does not inherit paths, statuses or approvals',()=>{
  const t=input();Object.assign(t.shots[0],{image_path:'secret.png',status:'通过',prompt:'private',asset:'private'});
  const p=B.fromHub(t);
  assert.equal(p.shots[0].id,'F001');assert.equal(p.shots[1].sourceId,'SH109');
  assert.match(YanPack.csv(p),/SH109/);assert.doesNotMatch(JSON.stringify(p),/secret\.png|private/);
  assert.equal(p.room.mode,'仅记录');assert.equal(p.shots[0].status,'待生成');
  const out=B.toHub(p);assert.deepEqual(out.shots.map(x=>[x.shot_id,x.start_frame,x.end_frame]),[['SH030',0,61],['SH109',61,130]]);
  assert.equal(B.fromHub(out).target,130);
});
test('bad fps, duplicate identifiers, gaps, overlap and inconsistent end points must fail',()=>{
  for(const fn of [t=>t.fps=23.97,t=>t.drop_frame=true,t=>t.end_exclusive=false,t=>t.total_frames++,
    t=>t.shots[1].shot_id='SH030',t=>t.shots[0].duration_sec=4,t=>t.shots[0].end_frame--,
    t=>t.shots[1].start_frame++,t=>t.shots[1].start_frame--,t=>t.shots[1].duration_frames='69']){
    const t=input();fn(t);assert.throws(()=>B.fromHub(t));
  }
});
test('source frame zero is real, EDL and CSV use the recorded in-point, handles stay separate',()=>{
  const p=Y.normalize({fps:24,shots:[{id:'F001',action:'转头',frames:19,sourceIn:72,head:4,tail:0,source:91}]});
  const s=p.shots[0];assert.equal(Y.totalNeeded(s),23);
  assert.match(YanPack.edl(p),/00:00:03:00 00:00:03:19/);
  assert.match(YanPack.csv(p),/"72","91","0","19"/);
  assert.equal(B.fromHub(B.toHub(p)).shots[0].sourceIn,72);
  s.tail=1;assert.ok(Y.inspect(p).some(x=>x.msg.includes('源片短 1')));
  s.sourceIn=0;assert.ok(Y.inspect(p).some(x=>x.msg.includes('早于首余量')));
  assert.throws(()=>Y.normalize({...p,shots:[{...s,sourceIn:-1}]}));
});
test('timestamps truncated at a microsecond cannot move a cut to the preceding shot',()=>{
  for(const fps of [24,25,30]) for(let i=0;i<5000;i++){
    const t=Math.floor(1e6*i/fps)/1e6;
    assert.equal(R.frameAt(t,fps),i);
    assert.equal(R.frameAt(t+0.9/fps,fps),i);
  }
});
test('CLI import, handoff, comparison brief and export run offline without overwriting', t=>{
  const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'yan-demo-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  function cli(...args){return run(process.execPath,[path.join(root,'yan.cjs'),...args],{cwd:dir,encoding:'utf8'})}
  fs.writeFileSync(path.join(dir,'in.json'),JSON.stringify(input()));
  assert.equal(cli('hub-in','in.json','p.json').status,0);
  assert.equal(cli('hub-in','in.json','p.json').status,1);
  assert.match(cli('room','p.json').stdout,/SH109/);
  assert.doesNotMatch(cli('blind','p.json','F001').stdout,/幕布|楼梯/);
  assert.match(cli('peer','p.json','F001').stdout,/幕布/);
  assert.equal(cli('blind','p.json','F999').status,1);
  assert.equal(cli('hub-out','p.json','out.json').status,0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'out.json'))).total_frames,130);
});

test('named saved projects require a supported format and explicit time base',()=>{
  const p=demo();p.fps=29.97;
  assert.throws(()=>Y.normalize(p),/帧率/);
  delete p.fps;assert.throws(()=>Y.normalize(p),/帧率/);
  p.fps='25';assert.equal(Y.normalize(p).fps,25);
  p.format='YAN/2';assert.throws(()=>Y.normalize(p),/版本/);
  assert.throws(()=>B.fromHub({...input(),project_title:'  '}),/名称/);
});
test('unversioned observations stay in the ledger but never in a current peer brief',()=>{
  const p=demo(),r=p.room.reviews[0];
  r.rev=p.room.rev='';r.observed='unscoped-review';
  assert.equal(R.status(p,r),'版本未标');
  assert.match(R.report(p),/unscoped-review/);
  assert.doesNotMatch(R.brief(p,p.shots[4],false),/unscoped-review/);
  assert.ok(R.checks(p).some(x=>x.msg.includes('版本未标')));
});
test('existing frames preserve what is still to happen; text-only prompts do not request an image',()=>{
  const p=demo(),s=p.shots[4];s.ref='已有首帧';
  assert.match(Y.prompt(p,[s]),/首帧.*尚未发生/);
  s.direction.ref='纯文字';
  assert.ok(Y.inspect(p).some(x=>x.kind==='需修正'&&x.id===s.id&&x.msg.includes('首帧')));
  const result=Y.prompt(p,[s]);assert.match(result,/起幅/);assert.doesNotMatch(result,/沿用所给首帧/);
});
test('production sound is explicit while editorial music and voice metadata stay in the project',()=>{
  const p=demo(),s=p.shots[4];
  s.locationSound='近处敲门两次';s.sound='后期电吉他';s.voice='reserved-code';
  const q=Y.normalize(p),out=Y.prompt(q,[q.shots[4]],true);
  assert.match(out,/近处敲门两次/);assert.match(out,/无配乐/);assert.doesNotMatch(out,/电吉他|reserved-code/);
  assert.match(YanPack.csv(q),/近处敲门两次/);
});
test('plain-language task cards stay neutral for first reads and meeting notes',()=>{
  const paths=Object.keys(R.routes);
  for(const task of Object.keys(R.starters)){
    const cards=paths.map(route=>R.starter(route,task));
    for(const card of cards){
      assert.match(card,/［填/);assert.doesNotMatch(card,/F005|红椅|Mix-B|R2/);
    }
    assert.equal(new Set(cards).size,['审稿与盲读','只记意见'].includes(task)?1:paths.length);
  }
  assert.throws(()=>R.starter('toString','只记意见'),/选择/);
});
