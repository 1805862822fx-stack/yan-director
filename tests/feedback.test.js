'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
require('../src/director.js');
require('../src/feedback.js');
const {Yan: Y, YanFeedback: F} = globalThis;
const choices = {outcome: 'partial', topic: 'sound', effort: 'unknown'};
const report = {version: '0.3.0-rc.2', ...choices, shots: '1-10', retakes: '0'};

test('rc.1 reports remain readable but never mix with rc.2 or the earlier series', () => {
  const previous={...report,version:'0.3.0-rc.1'};
  assert.equal(F.summarize([previous,previous]).total,2);
  assert.equal(F.summarize([previous]).version,previous.version);
  for(const version of ['0.3.0-rc.2','0.2.0']){
    assert.throws(()=>F.summarize([previous,{...report,version}]),/版本/);
  }
});

test('feedback uses only selections and coarse counts, without reading project text or writing to it', () => {
  const p = Y.normalize({title: 'private-title', brief: 'not for sharing', shots: [{
    action: 'private-action', clip: 'draft.mov', dialogue: 'private-dialogue', log: ['private-log'],
    note: 'private-note', asset: 'local/source', id: 'F222'
  }]});
  for (const item of [p, p.shots[0]]) {
    Object.defineProperty(item, 'private', {enumerable: true, get() { throw Error('read private data'); }});
    Object.freeze(item);
  }
  const data = F.create(p, Object.freeze({...choices}));
  assert.deepEqual(data, report);
  assert.deepEqual(F.validate(JSON.parse(JSON.stringify(data))), report);
  assert.deepEqual(F.create(Y.sample(), choices), data);
});

test('each selection is mandatory, no free text, no extra keys, no implicit first option', () => {
  const p = Y.sample();
  assert.deepEqual(Object.keys(F.labels).sort(), ['effort', 'outcome', 'topic']);
  for (const [key, mapping] of Object.entries(F.labels)) {
    const missing = {...choices};
    delete missing[key];
    assert.throws(() => F.create(p, missing));
    assert.throws(() => F.create(p, {...choices, [key]: ''}));
    assert.throws(() => F.create(p, {...choices, [key]: 'unspecified'}));
    for (const option of Object.keys(mapping)) {
      assert.equal(F.create(p, {...choices, [key]: option})[key], option);
    }
  }
  assert.throws(() => F.create(p, {...choices, comment: 'private'}));
  assert.throws(() => F.create(p));
  assert.throws(() => { F.labels.topic.free = 'any'; });
});

test('all shot count and current retake bucket boundaries', () => {
  for (const [n, expected] of [[1, '1-10'], [10, '1-10'], [11, '11-30'], [30, '11-30'],
    [31, '31-100'], [100, '31-100'], [101, '101+'], [500, '101+']]) {
    const p = Y.normalize({shots: Array.from({length: n}, () => ({action: '转身'}))});
    assert.equal(F.create(p, choices).shots, expected);
  }
  const p = Y.sample();
  for (const [n, expected] of [[0, '0'], [1, '1-3'], [3, '1-3'], [4, '4+']]) {
    p.shots.forEach((s, i) => { s.status = i < n ? '返修' : '通过'; s.take = 17; });
    assert.equal(F.create(p, choices).retakes, expected);
  }
  for (const shots of [null, [], [{}], [null], [{status: 'unknown'}], Array(501)]) {
    assert.throws(() => F.create({shots}, choices));
  }
});

test('unknown fields, wrong versions, types and inherited codes fail without echoing raw data', () => {
  for (const key of Object.keys(report)) {
    const missing = {...report};
    delete missing[key];
    assert.throws(() => F.validate(missing));
    for (const value of [0, false, null, undefined, [report[key]], {}, '__proto__', 'constructor', 'private-text']) {
      assert.throws(() => F.validate({...report, [key]: value}), e => !e.message.includes('private-text'));
    }
  }
  const withGetter = Object.defineProperty({...report}, 'topic', {get() { throw Error('getter ran'); }});
  const extra = JSON.parse('{"__proto__":{"topic":"visual"}}');
  for (const bad of [null, true, 1, [], 'data', Object.create(report), {...report, version:'0.2.1'},
    {...report, ...extra}, {...report, projectId: 'private'}, {...report, [Symbol()]: 1}, withGetter]) {
    assert.throws(() => F.validate(bad), /反馈/);
  }
});

test('aggregation rejects invalid batches and counts reports without identifying users', () => {
  const other = {...report, topic:'rhythm', outcome:'useful', effort:'lighter', retakes:'1-3'};
  const stats = JSON.parse(JSON.stringify(F.summarize([report, report, other])));
  assert.equal(stats.total, 3);
  assert.equal(stats.topic.sound, 2);
  assert.equal(stats.byTopic.sound.partial, 2);
  assert.equal(stats.byTopic.rhythm.useful, 1);
  assert.equal(stats.byTopic.sound.missed, 0);
  for (const field of ['outcome', 'topic', 'effort', 'shots', 'retakes']) {
    assert.equal(Object.values(stats[field]).reduce((a,b) => a + b, 0), 3);
  }
  for (const invalid of [null, report, [], Array(1), [other, { ...report, path: 'private' }]]) {
    assert.throws(() => F.summarize(invalid));
  }
});

test('feedback runs as an offline browser script with no host APIs or modules', () => {
  const source = readFileSync(require.resolve('../src/feedback.js'), 'utf8');
  const js = source + '\nJSON.stringify(YanFeedback.create({shots:[{status:"待验收"}]}, ' +
    JSON.stringify(choices) + '));';
  assert.deepEqual(JSON.parse(vm.runInNewContext(js, {})), report);
});
