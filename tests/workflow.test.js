'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
require('../src/director.js');
require('../src/review.js');
require('../src/feedback.js');
require('../src/pack.js');

function fixture(t) {
  const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'yan-workflow-'));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}));
  const run=(...args)=>spawnSync(process.execPath,[require.resolve('../yan.cjs'),...args],{cwd,encoding:'utf8',timeout:10000});
  const write=(name,obj)=>fs.writeFileSync(path.join(cwd,name),typeof obj==='string'?obj:JSON.stringify(obj));
  return {run,write};
}
test('compare keeps a baseline intact and distinguishes changed, same and malformed input',t=>{
  const {run,write}=fixture(t), p=Yan.sample();
  write('a.json',p);
  assert.equal(run('compare','a.json','a.json').status,0);
  p.shots[2].dialogue='抬一下。';write('b.json',p);
  const r=run('compare','a.json','b.json');
  assert.equal(r.status,2);
  assert.deepEqual(JSON.parse(r.stdout).map(i=>i.id),['F003']);
  delete p.shots[1].id;write('c.json',p);
  assert.equal(run('compare','a.json','c.json').status,1);
});
test('CLI collects only closed-set reports and rejects an entire mixed batch',t=>{
  const {run,write}=fixture(t);
  const row=YanFeedback.create(Yan.sample(),{topic:'rhythm',outcome:'partial',effort:'same'});
  write('a.json',row);write('b.json',{...row,topic:'delivery'});
  assert.equal(JSON.parse(run('feedback','a.json','b.json').stdout).total,2);
  write('private.json',{...row,script:'UNEXPECTED'});
  for(const args of [[],['a.json','private.json']]){
    const r=run('feedback',...args);assert.equal(r.status,1);
    assert.equal(r.stdout,'');assert.doesNotMatch(r.stderr,/UNEXPECTED/);
  }
  write('big.json',' '.repeat(4097));assert.equal(run('feedback','big.json').status,1);
});
test('a mismatched audio note is flagged separately from project and filename',t=>{
  const {write,run}=fixture(t);
  write('mix_R2.md','# R1 声音设计\n\n24 帧每秒 · 600 帧。\n试排没有对白。');
  const r=run('slate','R2','24','720','mix_R2.md');
  assert.equal(r.status,2);assert.equal(JSON.parse(r.stdout).length,3);assert.match(r.stdout,/-120 帧/);
  write('mix_R2.md','# R2 混音\n24 fps，720 帧\n\n历史 R1 只做对照。');
  assert.equal(run('slate','R2','24','720','mix_R2.md').status,0);
  assert.equal(run('slate','R2','abc','720','mix_R2.md').status,1);
  assert.ok(YanReview.checkSlate({fps:25,frames:720,revision:'V2.1'},'note.md','').length);
});
test('voice information reaches CSV safely, generation keeps the post score out',()=>{
  const p=Yan.sample();Object.assign(p.shots[0],{speaker:'@actor',voice:'voice_4',event:'L1',dialogue:'等会儿。',readFrames:23,afterFrames:6,sound:'后期弦乐'});
  const csv=YanPack.csv(p);
  assert.match(csv,/"'@actor","voice_4","等会儿。","23","6"/);
  for(const one of [true,false]){
    const out=Yan.prompt(p,one?[p.shots[0]]:p.shots,one);
    assert.match(out,/无配乐/);assert.doesNotMatch(out,/后期弦乐|voice_4/);
  }
});
test('the offline page is the deterministic source build and has no remote scripts',()=>{
  const src=n=>fs.readFileSync(path.resolve(__dirname,'../src/',n),'utf8').replace(/\r\n/g,'\n');
  const page=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').replace(/\r\n/g,'\n');
  const expected=src('shell.html').replace(/\{\{([\w.-]+)\}\}/g,(_,name)=>name==='LICENSE'?src('../LICENSE').trimEnd():src(name));
  assert.equal(page===expected,true);assert.doesNotMatch(page,/<script[^>]*\bsrc=/i);
  assert.match(page,/data-a="feedback"/);
});
