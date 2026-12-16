'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/pack.js');
const {build, csv, edl} = globalThis.YanPack;
const p = {title:'测试', fps:25, shots:[
  {scene:'S01',group:'P01',id:'F001',head:12,frames:175,tail:13,action:'抬头，转身',note:'\t=1+1'},
  {scene:'S01',group:'P01',id:'F002',head:0,frames:26,take:2,action:' @abc',note:'"a,\nb"'},
  {scene:'S02',group:'P01',id:'F003',head:3,frames:49,tail:4,action:'停下'}
]};
const helpers = {single:s => s.action, group:ss => ss.map(s => s.id).join('/'), report:() => '校验结果'};

function readZip(bytes) {
  const b = Buffer.from(bytes);
  const end = b.length - 22, files = new Map();
  assert.equal(b.readUInt32LE(end), 0x06054b50);
  let pos = b.readUInt32LE(end + 16);
  assert.equal(pos + b.readUInt32LE(end + 12), end);
  while (pos < end) {
    assert.equal(b.readUInt32LE(pos), 0x02014b50);
    assert.equal(b.readUInt16LE(pos + 8), 0x800);
    assert.equal(b.readUInt16LE(pos + 10), 0);
    const length = b.readUInt16LE(pos + 28), n = b.readUInt32LE(pos + 20);
    const name = b.toString('utf8', pos + 46, pos + 46 + length);
    const local = b.readUInt32LE(pos + 42);
    assert.equal(b.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + length;
    assert.equal(b.toString('utf8', local + 30, start), name);
    const data = b.subarray(start, start + n);
    let c = -1;
    for (const x of data) {
      c ^= x;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    assert.equal(~c >>> 0, b.readUInt32LE(pos + 16));
    assert.equal(~c >>> 0, b.readUInt32LE(local + 14));
    files.set(name, data.toString());
    pos += 46 + length;
  }
  assert.equal(pos, end);
  assert.equal(files.size, b.readUInt16LE(end + 10));
  return files;
}
test('UTF-8 ZIP, stable output, group and single shot handoff', () => {
  const bytes = build(p, helpers);
  assert.ok(bytes instanceof Uint8Array);
  assert.deepEqual(bytes, build(p, helpers));
  const files = readZip(bytes);
  assert.deepEqual(JSON.parse(files.get('project.json')), p);
  assert.equal(files.get('01_场景/S01/S01-P01/整组提示词.txt'), 'F001/F002');
  assert.equal(files.get('01_场景/S02/S02-P01/04_单镜补拍/F003/补拍提示词.txt'), '停下');
  assert.equal(files.get('05_校验/校验报告.txt'), '校验结果');
  assert.equal(files.get('04_总表与进度/镜头表.csv'), csv(p));
  assert.equal(files.get('04_总表与进度/剪辑占位.edl'), edl(p));
});
test('CSV protects formulas and reflects net timing and version', () => {
  const t = csv(p);
  assert.ok(t.startsWith('\ufeff'));
  assert.ok(t.includes('"F001_v01.mp4","待生成","25","175","7","12","13","200","8","12","187","0","175"'));
  assert.ok(t.includes('"F002_v02.mp4"'));
  assert.ok(t.includes('"\u0027\t=1+1"') && t.includes('"\u0027 @abc"'));
  assert.ok(t.includes('"""a,\nb"""'));
});
test('EDL skips source head handles and joins net frames without gaps', () => {
  assert.match(edl(p), /00:00:00:12 00:00:07:12 01:00:00:00 01:00:07:00/);
  assert.match(edl(p), /00:00:00:00 00:00:01:01 01:00:07:00 01:00:08:01/);
  assert.match(edl(p), /00:00:00:03 00:00:02:02 01:00:08:01 01:00:10:00/);
  for (const fps of [24,25,30]) {
    assert.match(edl({fps,shots:[{frames:fps*60+1}]}), /01:01:00:01/);
  }
});
test('Empty input, missing identifiers, traversal and case collisions', () => {
  assert.equal(readZip(build({}, helpers)).size, 8);
  const ids = ['F001','f001','../../oops','CON','bad\\path','NUL','...',null,'F001_02'];
  const files = readZip(build({shots: ids.map(id => ({id, scene:'../root', group:'a:b'}))},helpers));
  const names = [...files.keys()].map(x => x.toUpperCase());
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.filter(x => x.endsWith('补拍提示词.TXT')).length, ids.length);
  for (const n of names) assert.doesNotMatch(n, /:|\\|\.\.|^\/|\/(CON|NUL)\//);
});
