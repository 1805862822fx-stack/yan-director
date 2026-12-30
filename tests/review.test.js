'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
require('../src/director.js');
require('../src/review.js');
require('../src/agent.js');
const {Yan: Y, YanReview: R, YanAgent: A} = globalThis;

// Deliberately use raw projects. A comparison must never repair a missing ID on import.
function film(...shots) {
  return {
    format: 'YAN/1', mode: 'drama', ratio: '16:9', fps: 24,
    shots: shots.map((s, i) => ({id: 'F' + String(i + 1).padStart(3, '0'),
      action: '纸船靠岸', frames: 24, ...s}))
  };
}

test('all three modes have a relevant starting point without any extra text', () => {
  for (const [mode, title] of Object.entries({
    drama: '知道与行动', chorus: '乐句与群像', machine: '重复要有差异'
  })) {
    assert.deepEqual(R.cards({mode}).map(c => c.title), [title]);
    assert.ok(R.brief({mode}).startsWith(title + '｜'));
  }
});

test('a brief, title or style selects actionable notes across the production stages', () => {
  const cues = [
    ['讽刺寓言', '选择的代价'], ['秘密', '知道与行动'], ['喜剧', '笑点先演一遍'],
    ['广告', '产品参与高潮'], ['台词', '听者也要行动'], ['系列', '系列音色'],
    ['动画', '同镜试画'], ['踩水', '接触与重量'], ['倒影', '绕行与揭示'],
    ['补拍', '镜组与补拍'], ['转场', '三镜连放'], ['花字', '一次看懂'],
    ['副歌', '乐句与群像'], ['齿轮', '重复要有差异'], ['拟音', '声音接过动作'],
    ['试听', '同画面换声'], ['双语', '双语与专名'], ['只改结尾', '只改指定段'],
    ['竖屏', '发布与复盘']
  ];
  assert.ok(R.count >= cues.length);
  for (const [text, title] of cues) {
    for (const field of ['title', 'style', 'brief']) {
      const card = R.cards({[field]: text}).find(c => c.title === title);
      assert.ok(card?.phase && card.action && card.test, field + ' / ' + title);
    }
  }
  const brief = R.brief({brief: cues.map(([text]) => text).join(' ')});
  assert.equal(brief.split('\n').length, 5);
});

test('a specific retake note outranks the shot, project and mode, without duplicate cards', () => {
  const p = film({action: '抬起一桶水', note: '像ppt翻页，转场生硬', status: '返修',
    required: '伞面', dialogue: '接着！'});
  p.brief = '喜剧';
  const picks = R.cards(p, p.shots[0]);
  const titles = picks.map(c => c.title);
  assert.equal(titles[0], '三镜连放');
  assert.equal(new Set(titles).size, titles.length);
  for (const title of ['接触与重量', '听者也要行动', '镜组与补拍', '只改指定段', '笑点先演一遍']) {
    assert.ok(titles.includes(title), title);
  }
  assert.deepEqual(R.checks(p), []);
});

test('real reads use net frames across contiguous silent continuations and charge extra reaction once', () => {
  const p = film({dialogue: '再等一场雨。', event: 'D1', frames: 7, readFrames: 22,
    afterFrames: 5, head: 30, tail: 30}, {event: 'D1', frames: 11}, {event: 'D1', frames: 9});
  assert.deepEqual(R.checks(p), []);
  p.shots[0].afterFrames++;
  const issues = R.checks(p);
  assert.deepEqual(issues.map(i => [i.id, i.kind]), [['F001', '需修正']]);
  assert.match(issues[0].msg, /超出 1 帧/);
});

test('no time is borrowed through a gap, a different event, another spoken line or an unset ID', () => {
  for (const middle of [{}, {event: 'D2'}, {event: 'D1', dialogue: '嗯'}]) {
    const p = film({event: 'D1', dialogue: '再等一场雨。', readFrames: 25}, middle, {event: 'D1'});
    assert.deepEqual(R.checks(p).map(i => i.id), ['F001']);
  }
  assert.equal(R.checks(film({dialogue: '走吧', readFrames: 25}, {}))[0].kind, '需修正');
});

test('unrecorded lines use a density reminder, not a verdict about performance', () => {
  const p = film({dialogue: '风、铃 5 A 🌙！', afterFrames: 8});
  assert.deepEqual(R.checks(p), []); // Four letters or digits in 16 frames at 24 fps.
  p.fps = 25;
  const [dense] = R.checks(p);
  assert.equal(dense.kind, '提醒');
  assert.match(dense.msg, /4 个文字或数字.*0\.64 秒/);
  p.shots[0].readFrames = 16;
  assert.deepEqual(R.checks(p), []);
  p.shots[0].readFrames = 0;
  p.shots[0].afterFrames = 24;
  assert.equal(R.checks(p)[0].kind, '需修正');
});

test('only a change of registered voice for the same person triggers a reminder pointing to the first take', () => {
  const p = film({speaker: '船长'}, {speaker: '船长', voice: 'V1'}, {speaker: '舵手', voice: 'V2'},
    {speaker: '船长', voice: 'V1'}, {voice: 'V2'}, {speaker: '船长', voice: 'V2'});
  const issues = R.checks(p);
  assert.deepEqual(issues.map(i => [i.id, i.kind]), [['F006', '提醒']]);
  assert.match(issues[0].msg, /F002/);
});

test('registered performance survives round-trip and reaches diagnosis, prompt and report', () => {
  const raw = film({dialogue: '潮水来了！', speaker: '船长', voice: 'V8', event: 'D1',
    readFrames: '41', afterFrames: '8', note: '分屏看不懂'}, {event: 'D1'});
  const p = Y.normalize(raw);
  assert.deepEqual(Y.normalize(JSON.parse(JSON.stringify(p))), p);
  assert.deepEqual([p.shots[0].readFrames, p.shots[0].afterFrames], [41, 8]);
  assert.equal(raw.shots[0].readFrames, '41');
  const d = A.diagnose(p, p.shots[0]);
  assert.equal(d.next, 'F001');
  assert.deepEqual(d.flags.filter(f => f.kind === '需修正'), R.checks(p));
  assert.equal(d.cards[0].title, '一次看懂');
  assert.ok(d.local.includes(d.cards[0].action));
  assert.match(Y.prompt(p, p.shots), /船长.*潮水来了！.*另留 8 帧/);
  assert.ok(Y.report(p).includes(R.report(p)));
  assert.match(A.instruction({mode: 'machine', brief: '广告', seconds: 18}), /产品参与高潮/);
});

test('old projects compare cleanly with empty new fields and malformed input cannot falsify timings', () => {
  const old = film({});
  const current = film({speaker: '', voice: '', afterFrames: 0, readFrames: 0});
  assert.deepEqual(R.compare(old, current), []);
  assert.deepEqual(Y.normalize(old), Y.normalize(current));
  for (const field of ['readFrames', 'afterFrames']) {
    for (const value of [-1, 0.5, '2秒', '1e2', true, [3], {}, NaN, Infinity, 18000001]) {
      assert.throws(() => Y.normalize(film({[field]: value})), /整数帧/);
    }
  }
});

test('lock comparison follows shot IDs across insertions, deletions and genuine reordering', () => {
  const base = film({}, {}, {});
  const [a, , c] = base.shots;
  const next = film(a, {id: 'F900'}, c);
  assert.deepEqual(R.compare(base, next), [
    {id: 'F002', what: '原镜缺失'}, {id: 'F900', what: '新增镜头'}
  ]);
  assert.deepEqual(R.compare(base, film(...base.shots.slice().reverse())),
    [{id: '全片', what: '原镜顺序变化'}]);
});

test('dialogue, punctuation and event identity survive comparison even if total duration is unchanged', () => {
  const base = film({dialogue: '船靠岸了？', event: 'D1'}, {});
  const next = film({dialogue: '船靠岸了。', event: 'D2', frames: 20}, {frames: 28});
  const diff = R.compare(base, next);
  assert.equal(diff.filter(d => d.what.startsWith('净帧变化')).length, 2);
  assert.ok(diff.some(d => d.id === 'F001' && /船靠岸了？.*船靠岸了。/.test(d.what)));
  assert.ok(diff.some(d => d.id === 'F001' && d.what.includes('事件')));
  assert.ok(!diff.some(d => d.id === '全片'));
});

test('each voice, sound, timing, staging and cut field is independently tracked', () => {
  const base = film({});
  const cases = [
    [/声音|表演/, {speaker: '舵手', voice: 'V3', sound: '风铃', readFrames: 8, afterFrames: 2}],
    [/调度|接戏/, {subject: '小舟', action: '纸船离岸', start: '帆落', end: '帆起', move: '横移',
      camera: '岸边', size: '近景', lens: 35, scene: 'S02', group: 'P03', continuity: '开', cue: '关'}]
  ];
  for (const [pattern, values] of cases) {
    for (const [key, value] of Object.entries(values)) {
      const diff = R.compare(base, film({[key]: value}));
      assert.equal(diff.length, 1, key);
      assert.equal(diff[0].id, 'F001');
      assert.match(diff[0].what, pattern, key);
    }
  }
  const next = {...film({frames: 25}), fps: 30, ratio: '9:16'};
  const globals = R.compare(base, next).filter(d => d.id === '全片').map(d => d.what);
  for (const pattern of [/帧率.*24.*30/, /画幅/, /总帧数.*24.*25/]) {
    assert.ok(globals.some(s => pattern.test(s)));
  }
});

test('approved take changes are flagged without disclosing media paths', () => {
  const base = film({status: '通过', clip: 'old-asset.mov', source: 30, take: 1, head: 3, tail: 3});
  for (const [field, value] of Object.entries({
    status: '返修', clip: 'another-asset.mov', source: 40, take: 2, head: 4, tail: 2
  })) {
    const diff = R.compare(base, film({...base.shots[0], [field]: value}));
    assert.ok(diff.some(d => d.id === 'F001' && d.what.includes('已采用')), field);
    assert.doesNotMatch(JSON.stringify(diff), /asset\.mov/);
  }
});

test('invalid lock files cannot silently create IDs, coerce frames or expose rejected text', () => {
  const base = film({});
  const bad = [null, {}, {...base, format: 'YAN/2'}, {...base, fps: '24'}, {...base, fps: 60},
    film(), {...base, shots: [null]}, {...base, shots: Array(1)}, film({}, {id: 'F001'}), film({action: '  '}),
    film({id: 'rejected-text'}), film({id: 'F1'}), film({id: 'F123456'}), film({id: undefined}),
    film({dialogue: 1}), film({event: []}), ...[0, -1, 1.5, '24', 36001].map(frames => film({frames})),
    film(...Array(501).fill({}))];
  for (const p of bad) {
    for (const [left, right] of [[p, base], [base, p]]) {
      assert.throws(() => R.compare(left, right),
        e => /YAN\/1/.test(e.message) && !/rejected-text/.test(e.message));
    }
  }
  const limit = film(...Array(500).fill({frames: 36000}));
  assert.deepEqual(R.compare(limit, structuredClone(limit)), []);
});

test('review is read-only, lists the selected recommendations once and excludes private free text', () => {
  const p = film({note: '花字 mock-note', dialogue: 'mock-line', speaker: '舵手', voice: 'V7',
    readFrames: 18, afterFrames: 6, clip: 'mock-clip', asset: 'mock-still', log: ['mock-log']},
    {note: '花字 mock-note'});
  p.title = 'mock-title';
  p.brief = 'mock-brief';
  const baseline = structuredClone(p);
  for (const entry of [p, ...p.shots]) {
    Object.defineProperty(entry, 'extra', {get() { throw Error('unexpected metadata read'); }});
    Object.freeze(entry);
  }
  Object.freeze(p.shots);
  Object.freeze(p.shots[0].log);
  const report = R.report(p);
  assert.match(report, /人工验证/);
  assert.match(report, /F001.*舵手.*V7.*实读 18 帧.*另留 6 帧/);
  assert.equal(report.split('剪辑 · 一次看懂').length, 2);
  assert.doesNotMatch([report, R.brief(p), JSON.stringify(R.cards(p, p.shots[0])),
    JSON.stringify(R.checks(p))].join('\n'), /mock-/);
  assert.deepEqual(R.compare(baseline, p), []);
  assert.deepEqual(p, baseline);
});

test('browser review works without storage, network or Node host APIs', () => {
  const sources = ['director', 'review'].map(name =>
    readFileSync(require.resolve('../src/' + name + '.js'), 'utf8')).join('\n');
  const p = film({dialogue: '看月亮。', readFrames: 25});
  const result = vm.runInNewContext(sources +
    '\nJSON.stringify([YanReview.checks(p), YanReview.report(p), YanReview.compare(p, p)])', {p});
  assert.deepEqual(JSON.parse(result), [R.checks(p), R.report(p), []]);
});
