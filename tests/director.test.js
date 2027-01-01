'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/director.js');
const Y = globalThis.Yan;

// Small invented shots. No source media, prior project exports or model access.
function reel(shots, options = {}) {
  return Y.normalize({
    mode: 'drama', fps: 25, ...options,
    shots: shots.map(s => ({
      start: '灯未亮', action: '按下开关', end: '灯亮', frames: 25, ...s
    }))
  });
}
const errors = p => Y.inspect(p).filter(i => i.kind === '需修正');
const messages = issues => issues.map(i => i.msg).join('\n');

test('25 fps: source handles are outside both the edit and the next shot in-point', () => {
  const p = reel([{ frames: 175, head: 12, tail: 13, source: 200 }, { frames: 26 }]);
  const [s, next] = p.shots;
  assert.equal(Y.totalNeeded(s), 200);
  assert.equal(Y.tc(p, s), 0);
  assert.equal(Y.tc(p, next), 175);
  assert.equal(Y.clock(Y.sum(p.shots), p.fps), '00:00:08:01');
  assert.deepEqual(Y.inspect(p), []);
  const single = Y.prompt(p, [s], true);
  assert.match(single, /8 秒（200 帧）/);
  assert.match(single, /0\.48–7\.48s +F001/);
  const group = Y.prompt(p, p.shots);
  assert.match(group, /0–7s +F001/);
  assert.match(group, /7–8\.04s +F002/);
  s.source--;
  assert.match(messages(errors(p)), /短 1 帧/);
});

test('timecodes roll over without floating-point drift at supported frame rates', () => {
  for (const fps of [24, 25, 30]) {
    assert.equal(Y.clock(0, fps), '00:00:00:00');
    assert.equal(Y.clock(fps * 3600 - 1, fps), '00:59:59:' + (fps - 1));
    assert.equal(Y.clock(fps * 3600, fps), '01:00:00:00');
    assert.equal(Y.sec(fps * 60, fps), '60');
  }
});

test('asset IDs are deduplicated in upload order, never matched by substring or truncated', () => {
  const assets = ' A、B，C;D；E\nL10, A ';
  assert.deepEqual(Y.split(assets), ['A', 'B', 'C', 'D', 'E', 'L10']);
  const p = reel([{ asset: assets, required: 'L1、A、E、L1' }], { limit: 5 });
  const problems = messages(errors(p));
  assert.match(problems, /未挂载 L1(?:\n|$)/);
  assert.match(problems, /6 项.*5 项/);
  assert.match(Y.prompt(p, p.shots, true), /A → B → C → D → E → L10/);
  p.shots[0].asset = 'E、L1、A、B、C';
  assert.deepEqual(Y.inspect(p), []);
});

test('group capacity uses the union of assets and the net time, once per group', () => {
  const p = reel([{ asset: 'a,b', tail: 16 }, { asset: 'b,c', head: 16 },
    { asset: 'd,e', scene: 'S02' }], { limit: 3, groupSec: 2 });
  assert.deepEqual(Y.inspect(p), []);
  p.limit = 2;
  p.shots[1].frames++;
  const flags = Y.inspect(p);
  assert.equal(flags.length, 2);
  assert.ok(flags.every(i => i.kind === '拆组' && i.id === 'F001'));
  assert.match(messages(flags), /S01-P01.*2 秒/);
  assert.match(messages(flags), /参考数量/);
  p.limit = p.groupSec = 0;
  assert.deepEqual(Y.inspect(p), []);
});

test('continuity checks span groups in one scene and reset at a scene cut', () => {
  const p = reel([{ continuity: '左手' },
    { group: 'P02', cue: '右手', continuity: '亮' },
    { scene: 'S02', cue: '暗' }]);
  assert.deepEqual(errors(p).map(i => i.id), ['F002']);
  assert.match(messages(errors(p)), /左手.*右手/);
  p.shots[1].cue = '左手';
  assert.deepEqual(Y.inspect(p), []);
});

test('one dialogue event plays once across cuts and pickups, independent of line text', () => {
  const line = '灯灭了吗？';
  const p = reel([{ event: 'A' }, { event: 'A', dialogue: line },
    { event: 'A', dialogue: line }, { event: 'B', dialogue: line }]);
  assert.deepEqual(errors(p).map(i => i.id), ['F003']);
  assert.match(messages(errors(p)), /对白事件 A/);
  assert.equal(Y.prompt(p, p.shots).split(line).length - 1, 2);
  assert.ok(!Y.prompt(p, [p.shots[2]], true).includes(line));
  p.shots[2].dialogue = '';
  assert.deepEqual(Y.inspect(p), []);
});

test('an existing first frame must describe its state and must not replay the action', () => {
  const p = reel([{ ref: '已有首帧', start: '' }]);
  assert.match(messages(errors(p)), /首帧/);
  p.shots[0].start = '右手已经握住门把';
  assert.deepEqual(Y.inspect(p), []);
  const prompt = Y.prompt(p, p.shots, true);
  assert.match(prompt, /首帧.*延续/);
  assert.ok(!prompt.includes('起幅 右手已经握住门把'));
});

test('approved takes require media records, pickup notes stay local to the failed shot', () => {
  const p = reel([{ status: '通过', note: '过期要求' },
    { status: '返修', note: '修正投影方向', take: 3 }]);
  const issues = Y.inspect(p);
  assert.match(messages(issues), /回片名/);
  assert.match(messages(issues), /可用帧数/);
  assert.deepEqual(issues.filter(i => i.kind === '返修').map(i => i.id), ['F002']);
  assert.equal(Y.version(p.shots[1]), 'F002_v03.mp4');
  assert.doesNotMatch(Y.prompt(p, [p.shots[0]], true), /过期要求|修正投影/);
  assert.match(Y.prompt(p, [p.shots[1]], true), /修正投影方向/);
  Object.assign(p.shots[0], { source: 25, clip: 'F001_v01.mp4' });
  assert.deepEqual(errors(p), []);
});

function mapping() {
  return [
    { id: 'S03-P02', scene: '开灯', title: '夜市', music: 'beat.wav', ref: '位置',
      check: '光位稳定', shots: [
        { id: 'F011', f: 48, desc: '摊主抬手', size: '大全景', lens: 28,
          cam: '慢推', check: '不越轴', pic: 'a.png', video: 'a.mp4' },
        { id: 'F012', f: 36, desc: '开关落下', size: '微距', lens: 80, cam: '固定' }
      ] },
    { id: 'S04-P02', scene: '收摊', title: '街角', shots: [
      { id: 'F013', f: 24, desc: '灯泡熄灭', size: '近景', cam: '后退' }
    ] }
  ];
}

test('legacy mapping keeps shot IDs and camera without inferring a provider from file layout', () => {
  const input = mapping(), p = Y.legacy(input);
  assert.deepEqual(input, mapping());
  assert.equal(p.fps, 24);
  assert.equal(p.mode, 'chorus');
  assert.equal(p.model, '通用');
  assert.equal(Y.sum(p.shots), 108);
  assert.deepEqual(p.shots.map(Y.key), ['S03-P02', 'S03-P02', 'S04-P02']);
  assert.deepEqual(Y.shotsOf(p, p.shots[1]).map(s => s.id), ['F011', 'F012']);
  assert.deepEqual(p.shots.map(s => s.move), ['推近', '固定', '拉远']);
  assert.deepEqual(p.shots.map(s => s.size), ['远景', '特写', '近景']);
  const s = p.shots[0];
  assert.equal(s.lens, 28);
  assert.match(s.sound, /beat\.wav/);
  assert.match(s.check, /不越轴.*光位稳定/);
  assert.equal(s.role, '位置');
  assert.equal(s.asset, '');
  assert.match(messages(errors(p)), /a\.png.*a\.mp4/);
  s.asset = 'a.png,a.mp4';
  assert.deepEqual(errors(p), []);
  assert.doesNotMatch(Y.prompt(p, Y.shotsOf(p, s)), /F013/);
});

test('reject broken maps, duplicate shot IDs and non-contiguous groups', () => {
  for (const bad of [null, [], {}, [{ id: 'S03', shots: [] }], [{ id: 'S03-P02' }]]) {
    assert.throws(() => Y.legacy(bad));
  }
  assert.throws(() => reel([{ id: 'F010' }, { id: 'F010' }]), /F010/);
  assert.throws(() => reel([{}, { group: 'P02' }, {}]), /相邻/);
});

test('legacy import never silently renumbers malformed groups or invents timing', () => {
  const imported = (id, f) => Y.legacy([{ id, shots: [{ f, desc: '转身' }] }]);
  for (const id of ['S1-P9', 'S03-P3', 'S123456-P05', ['S02-P02']]) {
    assert.throws(() => imported(id, 24), /镜组/);
  }
  for (const f of [undefined, null, NaN, 0, -2, 24.5, 36001]) {
    assert.throws(() => imported('S01-P09', f), /帧数/);
  }
  for (const f of [1, 36000]) {
    const p = imported('S01-P09', f);
    assert.equal(p.shots[0].frames, f);
    assert.equal(Y.key(p.shots[0]), 'S01-P09');
    assert.equal(p.shots[0].camera, '');
    assert.doesNotMatch(Y.report(p) + Y.prompt(p, p.shots), /undefined/);
  }
});

test('array-shaped codes cannot masquerade as valid string identifiers', () => {
  const [s] = reel([{ id: ['F222'], scene: ['S55'], group: ['P88'] }]).shots;
  assert.deepEqual([s.id, s.scene, s.group], ['F001', 'S01', 'P01']);
});

test('mode recognition, manual override and physical progression of a machine loop', () => {
  assert.equal(Y.guess('工厂里的齿轮'), 'machine');
  assert.equal(Y.guess('荒诞群像 MV'), 'chorus');
  assert.equal(Y.guess('两人离别'), 'drama');
  const b = { brief: '传送带上的物件', prop: '黄铜钮扣', subject: '裁缝', place: '缝纫室' };
  const p = Y.plan(b);
  assert.equal(p.mode, 'machine');
  assert.match(p.shots[0].action, /缝纫室.*裁缝.*黄铜钮扣/);
  assert.deepEqual(p.shots.map(s => s.beats), ['规则','重复','加速','偏差','脱轨','停顿','反转']);
  assert.ok(p.shots[0].frames < p.shots.at(-1).frames);
  assert.equal(Y.plan({ ...b, mode: 'drama' }).mode, 'drama');
});

test('weighted allocation always leaves a frame per shot and exactly conserves time', () => {
  for (const weights of [[1], [1, 1], [0.7, 1, 1.6], [1, 90, 1, 2]]) {
    for (const total of [weights.length, weights.length + 1, 59, 2399, 54000]) {
      const frames = Y.allocate(weights, total);
      assert.equal(frames.length, weights.length);
      assert.ok(frames.every(n => Number.isInteger(n) && n > 0));
      assert.equal(frames.reduce((a, b) => a + b, 0), total);
    }
  }
  for (const bad of [[], [0], [-1], [1, Infinity], [NaN], ['bad'], [Number.MAX_VALUE, Number.MAX_VALUE]]) {
    assert.throws(() => Y.allocate(bad, 12));
  }
  for (const total of [1, NaN, Infinity, 5.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => Y.allocate([1, 1], total));
  }
});

for (const mode of ['machine', 'chorus', 'drama']) {
  test(mode + ' sample is independent, serializable and free of automatic flags', () => {
    const p = Y.sample(mode), before = JSON.stringify(p);
    assert.equal(p.mode, mode);
    assert.deepEqual(Y.inspect(p), []);
    assert.deepEqual(Y.normalize(JSON.parse(before)), p);
    assert.match(Y.report(p), /人工确认/);
    for (const s of p.shots) assert.ok(Y.prompt(p, [s], true).includes(s.action));
    assert.equal(JSON.stringify(p), before);
    p.shots[0].action = '新动作';
    assert.equal(JSON.stringify(Y.sample(mode)), before);
  });
  test(mode + ' plans preserve exact target and one second of handles at all rates', () => {
    for (const fps of [24, 25, 30]) {
      for (const seconds of [5, 31, 57, 1800]) {
        const p = Y.plan({ mode, fps, seconds, brief: '测试' });
        assert.equal(p.target, seconds * fps);
        assert.equal(Y.sum(p.shots), p.target);
        assert.ok(p.shots.every(s => s.frames > 0 && s.head + s.tail === fps));
        assert.deepEqual(Y.inspect(p), []);
      }
    }
  });
}

test('normalization rejects unusable projects, limits history and sanitizes bad options', () => {
  for (const p of [null, [], {}, { shots: [] }, { shots: new Array(501).fill({ action: '走' }) }]) {
    assert.throws(() => Y.normalize(p));
  }
  assert.throws(() => reel([{}, { action: '  ' }]), /2.*可见动作/);
  const log = Array.from({ length: 63 }, (_, i) => 'take' + i);
  const p = reel([{ log, lens: -1, take: 0, head: -1, tail: 4000, status: '未知' }],
    { title: '  新作 ', fps: 0, ratio: '3:2', model: '未知' });
  const s = p.shots[0];
  assert.deepEqual(s.log, log.slice(-60));
  assert.deepEqual([p.title, p.fps, p.ratio, p.model], ['新作', 24, '16:9', '通用']);
  assert.deepEqual([s.lens, s.take, s.head, s.tail, s.status], [8, 1, 0, 3000, '待生成']);
  assert.equal(reel(Array.from({ length: 500 }, () => ({}))).shots.length, 500);
});

test('report shows signed target drift and keeps sound, notes and review history', () => {
  const p = reel([{ sound: '压低风声', log: ['首版过曝'], note: '沿用旧轨' }], { target: 26 });
  const report = Y.report(p);
  for (const item of ['-1 帧', '压低风声', '首版过曝', '沿用旧轨', 'F001']) {
    assert.ok(report.includes(item));
  }
  p.target = 24;
  assert.match(messages(errors(p)), /相差 1 帧/);
  p.target = 25;
  assert.deepEqual(Y.inspect(p), []);
});
