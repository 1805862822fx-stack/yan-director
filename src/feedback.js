'use strict';
globalThis.YanFeedback = (() => {
  const version = '0.3.0-rc.2';
  const labels = Object.freeze({
    outcome: Object.freeze({
      useful: '有帮助', partial: '部分有帮助', missed: '没帮上忙', pending: '还没验证'
    }),
    topic: Object.freeze({
      story: '故事与动机', dialogue: '对白与表演', continuity: '接戏与空间',
      rhythm: '剪辑与节奏', visual: '画面与美术', sound: '声音与配乐',
      delivery: '导出与交付', workflow: '工作流程'
    }),
    effort: Object.freeze({
      lighter: '返工减少', same: '大致相同', heavier: '返工增加', unknown: '无法比较'
    })
  });
  const answers = Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, Object.keys(v)]));
  const buckets = {
    ...answers,
    shots: ['1-10', '11-30', '31-100', '101+'],
    retakes: ['0', '1-3', '4+']
  };
  const fields = {version: [version,'0.3.0-rc.1','0.2.0'], ...buckets};

  // Rebuild from a closed list. Never serialize a project or echo rejected values.
  function check(value, schema) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        ![null, Object.prototype].includes(Object.getPrototypeOf(value)) ||
        Reflect.ownKeys(value).length !== Object.keys(schema).length) {
      throw Error('反馈格式无效，请只使用完整的反馈字段。');
    }
    const result = {};
    for (const [key, choices] of Object.entries(schema)) {
      const item = Object.getOwnPropertyDescriptor(value, key);
      if (!item?.enumerable || !choices.includes(item.value)) {
        throw Error('反馈选项缺失或无效（' + key + '）。');
      }
      result[key] = item.value;
    }
    return result;
  }

  function validate(data) {
    return check(data, fields);
  }

  function create(p, choices) {
    const selected = check(choices, answers);
    if (!Array.isArray(p?.shots) || !p.shots.length || p.shots.length > 500) {
      throw Error('请先载入含 1–500 个镜头的工程。');
    }
    const count = p.shots.length;
    let changes = 0;
    for (const shot of p.shots) {
      if (!['待生成', '待验收', '返修', '通过'].includes(shot?.status)) {
        throw Error('请先核对镜头状态。');
      }
      if (shot.status === '返修') changes++;
    }
    return validate({
      version, ...selected,
      shots: count <= 10 ? '1-10' : count <= 30 ? '11-30' : count <= 100 ? '31-100' : '101+',
      retakes: changes === 0 ? '0' : changes <= 3 ? '1-3' : '4+'
    });
  }

  function counts(values) {
    return Object.fromEntries(values.map(v => [v, 0]));
  }

  function summarize(reports) {
    if (!Array.isArray(reports) || !reports.length) throw Error('请提供至少一份反馈。');
    const summary = {version:validate(reports[0]).version, total: reports.length};
    for (const [key, values] of Object.entries(buckets)) summary[key] = counts(values);
    summary.byTopic = {};
    for (const data of reports) {
      const row = validate(data);
      if(row.version!==summary.version)throw Error('请按版本分别汇总反馈。');
      for (const key of Object.keys(buckets)) summary[key][row[key]]++;
      const topic = summary.byTopic[row.topic] ??= counts(answers.outcome);
      topic[row.outcome]++;
    }
    return summary;
  }

  return Object.freeze({labels, create, validate, summarize});
})();
