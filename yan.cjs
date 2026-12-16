#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
require('./src/director.js');
require('./src/agent.js');
require('./src/pack.js');
const { Yan: Y, YanAgent: A, YanPack: P } = globalThis;

const usage = [
  'YAN Director · 本地制片命令',
  'node yan.cjs sample chorus|drama|machine out.json',
  'node yan.cjs brief brief.json',
  'node yan.cjs accept brief.json reply.json out.json',
  'node yan.cjs audit project.json',
  'node yan.cjs pack project.json out.zip',
  'node yan.cjs migrate mapping.json out.json'
].join('\n');

function load(file) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024) throw Error('请提供 64 MiB 以内的普通 JSON 文件。');
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(text); }
  catch { throw Error('无效 JSON 文件 ' + file); }
}
function brief(file) {
  const b = load(file);
  if (typeof b?.brief !== 'string' || !b.brief.trim()) throw Error('brief 需要一句非空的创作命题。');
  const {mode, fps = 24, seconds = 30, ratio = '16:9'} = b;
  if (mode && mode !== 'auto' && !Object.hasOwn(Y.modes, mode)) throw Error('未知项目类型。');
  if (![24, 25, 30].includes(+fps) || !Y.ratios.includes(ratio)) throw Error('帧率或画幅不支持。');
  if (!Number.isInteger(+seconds) || +seconds < 5 || +seconds > 1800) throw Error('seconds 需为 5–1800 的整数。');
  const out = {mode, fps: +fps, seconds: +seconds, ratio, brief: b.brief};
  for (const k of ['title', 'style', 'subject', 'place', 'prop']) {
    if (typeof b[k] === 'string') out[k] = b[k];
  }
  return out;
}
function save(path, data) {
  const bytes = data instanceof Uint8Array ? data : JSON.stringify(data, null, 2) + '\n';
  fs.writeFileSync(path, bytes, {flag: 'wx', mode: 0o600});
}
function main([cmd, ...args]) {
  const arity = {sample:2, brief:1, accept:3, audit:1, pack:2, migrate:2};
  if (!cmd || cmd === '--help' || cmd === '-h') return console.log(usage);
  if (!Object.hasOwn(arity, cmd) || args.length !== arity[cmd]) throw Error(usage);
  const [a,b,c] = args;
  switch (cmd) {
    case 'sample':
      if (!Object.hasOwn(Y.modes, a)) throw Error('仅支持 chorus、drama、machine。');
      return save(b, Y.sample(a));
    case 'brief': return console.log(A.instruction(brief(a)));
    case 'accept': {
      const info = brief(a);
      return save(c, A.accept(load(b), info));
    }
    case 'migrate': return save(b, Y.legacy(load(a)));
    case 'audit': {
      const p = Y.normalize(load(a));
      console.log(Y.report(p));
      if (Y.inspect(p).some(x => x.kind === '需修正')) process.exitCode = 2;
      return;
    }
    case 'pack': {
      const p = Y.normalize(load(a));
      return save(b, P.build(p, {single: s => Y.prompt(p, [s], true),
        group: shots => Y.prompt(p, shots, false), report: () => Y.report(p)}));
    }
  }
}
try { main(process.argv.slice(2)); }
catch (e) {
  console.error(e.code === 'EEXIST' ? '输出已存在，请换用新文件名。' : e.message);
  process.exitCode = 1;
}
