'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
require('../src/director.js'); require('../src/agent.js');require('../src/stage.js');
const b=require('../examples/brief.json');
const draft=()=>({shots:Yan.sample().shots.map(s=>({...s,seconds:s.frames/24,status:'通过',asset:'fake',clip:'fake',log:['fake']}))});
test('untrusted plan cannot mark any take accepted or supply audit history',()=>{
 const p=YanAgent.accept(draft(),b); assert.equal(Yan.sum(p.shots),720);
 assert.ok(p.shots.every(s=>!s.asset && !s.clip && s.status==='待生成' && !s.log.length));
 assert.equal(p.ratio,'16:9');
});
test('reject bad lens, empty action and no weights',()=>{
 for(const bad of [{lens:600},{action:''},{seconds:0},{size:'UNKNOWN'},{scene:'../path'}]){
 const d=draft();Object.assign(d.shots[0],bad);assert.throws(()=>YanAgent.accept(d,b))}
});
test('prioritize missing assets over new shots, then choose a retake',()=>{
 const p=Yan.sample();p.shots[8].status='返修';p.shots[3].required='A';
 assert.equal(YanAgent.diagnose(p,p.shots[0]).next,'F004');
 p.shots[3].asset='A';assert.equal(YanAgent.diagnose(p,p.shots[0]).next,'F009');
});
test('SVG uses a fresh namespace and ignores free text',()=>{
 const s={...Yan.sample().shots[0],action:'<script>',subject:'<script>'};
 for (const m of Object.keys(Yan.modes))for(const r of Yan.ratios){
 const svg=YanStage(s,m,.2,r);assert.doesNotMatch(svg,/NaN|Infinity|<script/);
 assert.notEqual(svg,YanStage(s,m,.2,r))}
});
test('examples remain in sync with the workbench',()=>{
 for(const name of Object.keys(Yan.modes))assert.deepEqual(Yan.sample(name),require('../examples/'+name+'.json'))
});
