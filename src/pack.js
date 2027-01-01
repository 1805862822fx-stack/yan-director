/* UTF-8 text handoff. No network calls or media reads. */
globalThis.YanPack = (() => {
  'use strict';
  const enc = new TextEncoder();
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const count = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isSafeInteger(n) && n >= 0 ? n : fallback;
  };
  const rate = p => [24, 25, 30].includes(+p.fps) ? +p.fps : 24;
  const tc = (n, fps) => {
    const s = Math.floor(n / fps);
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, n % fps]
      .map(x => pad(x)).join(':');
  };

  // Never construct paths from free text. Reserve each segment on case-insensitive
  // platforms as well. Keep the original identifiers intact inside project.json.
  function segment(value, fallback, reserved) {
    const raw = String(value ?? '');
    const base = /^[a-zA-Z0-9_-]{1,48}$/.test(raw) &&
      !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(raw) ? raw : fallback;
    let name = base, i = 1;
    while (reserved.has(name.toUpperCase())) name = base + '_' + pad(++i);
    reserved.add(name.toUpperCase());
    return name;
  }
  function timeline(p) {
    const fps = rate(p), scenes = new Map(), sceneNames = new Set(), ids = new Set();
    let cursor = 0;
    return (p.shots || []).map((s, index) => {
      const sk = String(s.scene || 'S01'), gk = String(s.group || 'P01');
      if (!scenes.has(sk)) scenes.set(sk, {
        name: segment(sk, 'S' + pad(scenes.size + 1), sceneNames),
        groups: new Map(), names: new Set()
      });
      const bucket = scenes.get(sk), scene = bucket.name;
      if (!bucket.groups.has(gk)) bucket.groups.set(gk,
        segment(gk, 'P' + pad(bucket.groups.size + 1), bucket.names));
      const group = bucket.groups.get(gk);
      const id = segment(s.id, 'F' + pad(index + 1, 3), ids);
      const ver = 'v' + pad(count(s.take) || 1), file = id + '_' + ver + '.mp4';
      const head = count(s.head), tail = count(s.tail), frames = count(s.frames) || fps;
      const a = cursor, b = cursor += frames, min = head + frames + tail;
      if (![min, b].every(Number.isSafeInteger)) throw Error('帧数超过可用范围');
      return { s, src:count(s.sourceIn??head,head), scene, group, id, ver, file, head, tail, frames, a, b, min,
        dir: '01_场景/' + scene + '/' + scene + '-' + group + '/' };
    });
  }

  function cell(v) {
    let t = String(v ?? '').replace(/\0/g, '');
    // Excel may evaluate formulas even when CSV quoting is present.
    if (/^[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(t)) t = "'" + t;
    return '"' + t.replace(/"/g, '""') + '"';
  }
  function csv(p, rows = timeline(p)) {
    const fps = rate(p);
    const table = [['场景','镜组','镜号','版本','回片建议名','状态','帧率','净帧','净秒',
      '首余帧','尾余帧','源片最少帧','源片最少秒（向上取整）','源入帧','源出帧（不含）',
      '目标入帧','目标出帧（不含）','时间线入点','时间线出点（不含）','主体','起态',
      '动作','末态','景别','运镜','焦距 mm','声音','参考素材','登记回片','备注','原镜号','对白事件','说话角色','音色代号','逐字台词','实读帧','额外反应帧','同期环境与动作拟音']];
    for (const r of rows) {
      const s = r.s;
      table.push([r.scene, r.group, r.id, r.ver, r.file, s.status || '待生成', fps, r.frames,
        +(r.frames / fps).toFixed(4), r.head, r.tail, r.min, Math.ceil(r.min / fps),
        r.src, r.src + r.frames, r.a, r.b, tc(fps * 3600 + r.a, fps), tc(fps * 3600 + r.b, fps),
        s.subject, s.start, s.action, s.end, s.size, s.move, s.lens, s.sound, s.asset,
        s.clip, s.note, s.sourceId||s.id, s.event, s.speaker, s.voice, s.dialogue, s.readFrames, s.afterFrames, s.locationSound]);
    }
    return '\uFEFF' + table.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  function edl(p, rows = timeline(p)) {
    const fps = rate(p), at = n => tc(n, fps);
    const lines = ['TITLE: YAN DIRECTOR OFFLINE PLACEHOLDERS', 'FCM: NON-DROP FRAME', ''];
    rows.forEach((r, i) => {
      const reel = 'R' + pad(i + 1, 7);
      const timing = [r.src, r.src + r.frames, 3600 * fps + r.a, 3600 * fps + r.b];
      lines.push(pad(i + 1, 3) + '  ' + reel + ' V     C        ' + timing.map(at).join(' '),
        '* FROM CLIP NAME: ' + r.file, '');
    });
    return lines.join('\r\n') + '\r\n';
  }

  // Stored ZIP32 with a fixed DOS date (1980-01-01), reproducible on any host.
  const crcTable = Uint32Array.from({length: 256}, (_, x) => {
    for (let i = 0; i < 8; i++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0);
    return x;
  });
  function crc32(data) {
    let sum = 0xffffffff;
    for (const b of data) sum = (sum >>> 8) ^ crcTable[(sum ^ b) & 255];
    return (sum ^ 0xffffffff) >>> 0;
  }
  function zip(files) {
    if (files.length >= 65535) throw Error('文件过多，请按场景分包');
    const parts = [], central = [], names = new Set();
    let size = 0, dirSize = 0;
    for (const [path, content] of files) {
      const key = path.toUpperCase();
      if (names.has(key)) throw Error('重复文件路径 ' + path);
      names.add(key);
      const name = enc.encode(path), data = enc.encode(String(content ?? ''));
      const local = new Uint8Array(30 + name.length), entry = new Uint8Array(46 + name.length);
      const a = new DataView(local.buffer), b = new DataView(entry.buffer);
      a.setUint32(0, 0x04034b50, true);
      a.setUint16(4, 20, true);
      a.setUint16(6, 0x800, true);
      a.setUint16(12, 33, true);
      a.setUint32(14, crc32(data), true);
      a.setUint32(18, data.length, true);
      a.setUint32(22, data.length, true);
      a.setUint16(26, name.length, true);
      local.set(name, 30);
      b.setUint32(0, 0x02014b50, true);
      b.setUint16(4, 20, true);
      entry.set(local.subarray(4, 30), 6);
      b.setUint32(42, size, true);
      entry.set(name, 46);
      size += local.length + data.length;
      dirSize += entry.length;
      if (size + dirSize >= 0xffffffff) throw Error('制作包过大，请按场景分包');
      parts.push(local, data);
      central.push(entry);
    }
    const footer = new Uint8Array(22), end = new DataView(footer.buffer);
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, dirSize, true);
    end.setUint32(16, size, true);
    const bytes = new Uint8Array(size + dirSize + 22);
    let offset = 0;
    for (const part of [...parts, ...central, footer]) {
      bytes.set(part, offset);
      offset += part.length;
    }
    return bytes;
  }

  function build(p, helpers) {
    const rows = timeline(p), fps = rate(p), groups = new Map();
    const frames = rows.length ? rows[rows.length - 1].b : 0;
    const files = [
      ['project.json', JSON.stringify(p, null, 2)],
      ['00_先看这里.md', [
        '# 砚 · 制作交接单', '',
        rows.length + ' 镜 · ' + fps + ' fps · ' + frames + ' 净帧 · ' + tc(frames, fps) + '（时分秒帧）', '',
        '1. 用工作台导入 project.json 继续编辑。先核对 05_校验 中的报告。',
        '2. 先查交接范围与参考分工。01_场景 按镜组备词。返修先试现有素材，再考虑 04_单镜补拍。',
        '3. 按镜头表核对参考和版本。将真实媒体另行收集到素材库和回片目录。',
        '4. 在同帧率时间线中导入 EDL 检查剪辑节奏。它只有视频轨直切占位，需人工链接素材、核对源入出和声轨。', '',
        '镜头表的帧号从 0 开始，出点不计入时长。源入点优先用登记值，未填时跳过首余帧，时间线从 01:00:00:00 起算。',
        '生成最少帧 = 首余帧 + 净帧 + 尾余帧。回剪还要检查源入帧 + 净帧 + 尾余帧。若源片不足，先补拍或调整剪辑，再重新导出。',
        '异常或重复镜号会在导出目录和表中重命名，原始值保留在项目文件中。',
        '本包仅含文本和项目数据。制作核对表、字幕、提示词、记录和路径可能带私人信息，全包只供内部使用。字幕是试排稿，不含字体与摆位。旧版变更后的字幕保留在工程中，复核后再导出。'
      ].join('\r\n')],
      ['02_素材库/归档说明.txt', '按镜号分开存放起帧、人物与服装参考、运镜预演、配音与音乐。此处未附带媒体。'],
      ['03_回片/回片建议名.txt', ['以下仅为建议文件名，不表示已生成或已通过验收。', ...rows.map(r => r.file)].join('\r\n')],
      ['04_总表与进度/镜头表.csv', csv(p, rows)],
      ['04_总表与进度/剪辑占位.edl', edl(p, rows)],
      ['05_校验/校验报告.txt', helpers.report()],
      ['06_预演与工程/预演说明.txt', [
        '解压制作包，进入含有 tools/previs.py 的 YAN Director 仓库目录。',
        '把下方两个路径改成实际路径，输出目录请使用新目录。', '',
        'blender -b -t 4 -P tools/previs.py -- "制作包/project.json" "制作包/06_预演与工程/预演01"',
        '', '需要渲染时在命令末尾添加 --render。更多说明见仓库 tools/PREVIS.md。',
        '预演用于核对镜头时长和机位，真实美术与表演需另行制作。'
      ].join('\r\n')]
    ];
    if (p.sheet) files.push(...YanSheet.outputs(p));
    if (p.room || p.shots?.some(s=>s.direction||s.sourceId)) {
      files.push(['07_协作/导演交接.txt', YanRoom.report(p)]);
      if(globalThis.YanBridge)files.push(['07_协作/timeline_parsed.json', JSON.stringify(YanBridge.toHub(p),null,2)]);
    }
    for (const r of rows) {
      if (!groups.has(r.dir)) groups.set(r.dir, []);
      groups.get(r.dir).push(r.s);
      files.push([r.dir + '04_单镜补拍/' + r.id + '/补拍提示词.txt', helpers.single(r.s)]);
    }
    for (const [dir, shots] of groups) files.push([dir + '整组提示词.txt', helpers.group(shots)]);
    return zip(files);
  }
  return {build, csv, edl, cell};
})();
