'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'yan-test-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  const run = (...args) => spawnSync(process.execPath, [path.join(__dirname, '..', 'yan.cjs'), ...args],
    {cwd, encoding:'utf8', timeout:15000});
  const bytes = file => fs.readFileSync(path.join(cwd, file));
  const read = file => JSON.parse(bytes(file));
  const write = (file, obj) => fs.writeFileSync(path.join(cwd, file), '\ufeff' + JSON.stringify(obj));
  return {run, read, write, bytes};
}
test('CLI samples, audit exit codes, ZIP and collision protection', t => {
  const {run, read, write, bytes} = fixture(t);
  for (const mode of ['drama','chorus','machine']) {
    assert.equal(run('sample',mode,mode+'.json').status,0);
    assert.equal(read(mode+'.json').mode,mode);
  }
  assert.equal(run('sample','drama','machine.json').status,1);
  assert.equal(read('machine.json').mode,'machine');
  const p = read('drama.json');
  const good = run('audit','drama.json');
  assert.equal(good.status,0);
  assert.ok(good.stdout.includes(p.title));
  p.shots[0].source = 1;
  write('short.json',p);
  const bad = run('audit','short.json');
  assert.equal(bad.status,2);
  assert.match(bad.stdout,/需修正/);
  assert.equal(run('pack','drama.json','out.zip').status,0);
  assert.equal(bytes('out.zip').readUInt32LE(),0x04034b50);
  assert.equal(run('pack','drama.json','out.zip').status,1);
});
test('CLI brief and model reply go through the same director contract', t => {
  const {run, read, write} = fixture(t);
  write('brief.json',{brief:'雨中等车',fps:25,seconds:31,token:'DO_NOT_PRINT'});
  const result = run('brief','brief.json');
  assert.equal(result.status,0);
  assert.match(result.stdout,/雨中等车/);
  assert.doesNotMatch(result.stdout,/DO_NOT_PRINT/);
  assert.equal(run('sample','drama','demo.json').status,0);
  const reply = read('demo.json');
  reply.shots.forEach(s => { s.seconds = s.frames / reply.fps; s.status = '通过'; });
  write('reply.json',reply);
  assert.equal(run('accept','brief.json','reply.json','out.json').status,0);
  const p = read('out.json');
  assert.equal(p.shots.reduce((n,s)=>n+s.frames,0),775);
  assert.ok(p.shots.every(s=>s.status==='待生成'));
  assert.equal(run('accept','brief.json','brief.json','bad.json').status,1);
  assert.throws(()=>read('bad.json'),{code:'ENOENT'});
});
test('CLI imports only the named mapping and rejects invalid requests', t => {
  const {run, read, write} = fixture(t);
  write('映射.json',[{id:'S01-P02',shots:[{id:'F003',desc:'关门',f:72}]}]);
  assert.equal(run('migrate','映射.json','out.json').status,0);
  assert.equal(read('out.json').shots[0].frames,72);
  assert.equal(run('migrate','out.json','bad.json').status,1);
  assert.equal(run('audit','missing.json').status,1);
  assert.equal(run('sample','unknown','x.json').status,1);
  assert.equal(run('brief').status,1);
});
