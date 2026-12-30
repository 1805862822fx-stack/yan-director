'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/director');require('../src/room');require('../src/stage');require('../src/rehearsal');
const R=YanRehearsal;
test('the blind exercise uses the same absolute and local clocks as the editable shot',()=>{
  const p=YanRoom.demo(),s=p.shots[4],t=YanRoom.timing(p,s);
  assert.equal(R.fps,p.fps);assert.equal(R.first,t.a);assert.equal(R.length,s.frames);
  assert.equal(R.cue+R.first,s.direction.beat);assert.equal(R.cue+4,s.direction.hit);
  assert.equal(R.pose(60,60).dx,240);assert.ok(R.pose(60,64).dx<240);
  for(let n=0;n<92;n++)assert.deepEqual(R.pose(n,60),R.pose(n+4,64));
  assert.ok(YanStage(s,'chorus').includes('data-seat='));
});
test('the two choices share deterministic original audio with a contact transient on the target frame',()=>{
  const a=R.sound();
  assert.deepEqual(a,R.sound());
  assert.equal(a.length,R.length*R.rate/R.fps);
  const peak=a.reduce((m,x,i)=>Math.abs(x)>Math.abs(a[m])?i:m,0);
  assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  assert.ok(Math.abs(a[peak])>.2);
  assert.equal(Math.floor(peak*R.fps/R.rate),R.cue);
});
