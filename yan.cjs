#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
require('./src/director.js');
require('./src/room.js');
require('./src/sheet.js');
require('./src/bridge.js');
require('./src/review.js');
require('./src/feedback.js');
require('./src/agent.js');
require('./src/pack.js');
const { Yan: Y, YanAgent: A, YanPack: P } = globalThis;

const usage = [
  'YAN Director · 本地制片命令',
  'node yan.cjs sample chorus|drama|machine out.json',
  'node yan.cjs brief brief.json',
  'node yan.cjs accept brief.json reply.json out.json',
  'node yan.cjs audit project.json',
  'node yan.cjs room project.json',
  'node yan.cjs sheet project.json',
  'node yan.cjs inventory project.json assets.csv',
  'node yan.cjs subtitles project.json 对白|歌词|叙事 上|中|下 text.srt out.json',
  'node yan.cjs blind|peer project.json F001',
  'node yan.cjs hub-in timeline_parsed.json project.json',
  'node yan.cjs hub-out project.json timeline_parsed.json',
  'node yan.cjs compare locked.json current.json',
  'node yan.cjs slate R2 24 720 notes.md',
  'node yan.cjs feedback file.json [file.json ...]',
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
  if(cmd==='feedback' && args.length){
    const rows=args.map(file=>{
      if(fs.statSync(file).size>4096)throw Error('单份反馈不能超过 4 KiB。');
      return load(file);
    });
    return console.log(JSON.stringify(YanFeedback.summarize(rows),null,2));
  }
  const arity = {sheet:1,inventory:2,subtitles:5,room:1,blind:2,peer:2,'hub-in':2,'hub-out':2,slate:4,compare:2,sample:2, brief:1, accept:3, audit:1, pack:2, migrate:2};
  if (!cmd || cmd === '--help' || cmd === '-h') return console.log(usage);
  if (!Object.hasOwn(arity, cmd) || args.length !== arity[cmd]) throw Error(usage);
  const [a,b,c] = args;
  switch (cmd) {
    case 'hub-in':return save(b,YanBridge.fromHub(load(a)));
    case 'hub-out':return save(b,YanBridge.toHub(Y.normalize(load(a))));
    case 'sheet':{
      const p=Y.normalize(load(a));
      console.log(YanSheet.report(p));
      if (YanSheet.checks(p).length) process.exitCode=2;
      return;
    }
    case 'inventory':return save(b,Buffer.from(YanSheet.csv(Y.normalize(load(a))),'utf8'));
    case 'subtitles':{
      const stat=fs.statSync(args[3]);
      if (!stat.isFile()||stat.size>1048576)throw Error('字幕文件须为 1 MiB 以内的 UTF-8 SRT。');
      const p=Y.normalize(load(a)),body=fs.readFileSync(args[3],'utf8');
      return save(args[4],YanSheet.update(p,'subs',{lane:b,band:c,body}));
    }
    case 'room':return console.log(YanRoom.report(Y.normalize(load(a))));
    case 'blind':case 'peer':{
      const p=Y.normalize(load(a)),shot=p.shots.find(x=>x.id===b);
      if(!shot)throw Error('未找到镜号。');
      return console.log(YanRoom.brief(p,shot,cmd==='blind'));
    }
    case 'sample':
      if (!Object.hasOwn(Y.modes, a)) throw Error('仅支持 chorus、drama、machine。');
      return save(b, Y.sample(a));
    case 'brief': return console.log(A.instruction(brief(a)));
    case 'accept': {
      const info = brief(a);
      return save(c, A.accept(load(b), info));
    }
    case 'migrate': return save(b, Y.legacy(load(a)));
    case 'slate': {
      const file=args[3], stat=fs.statSync(file);
      if(!stat.isFile()||stat.size>1048576)throw Error('请选择 1 MiB 以内的 UTF-8 声音说明。');
      const notes=YanReview.checkSlate({revision:a,fps:+b,frames:+c},require('node:path').basename(file),fs.readFileSync(file,'utf8'));
      console.log(JSON.stringify(notes,null,2));
      if(notes.length)process.exitCode=2;
      return;
    }
    case 'compare': {
      const changes=YanReview.compare(load(a),load(b));
      console.log(JSON.stringify(changes,null,2));
      if(changes.length) process.exitCode=2;
      return;
    }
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
