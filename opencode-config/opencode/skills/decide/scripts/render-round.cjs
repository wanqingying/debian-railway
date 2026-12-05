const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const text = value => typeof value === 'string' && value.trim().length > 0;
const reserved = new Set(['explain', 'custom', '__explain__']);

function renderRound(questions) {
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 8) {
    throw new Error('QUESTIONS 必须包含 1–8 张卡');
  }
  const ids = new Set();
  for (const [index, q] of questions.entries()) {
    const fail = message => { throw new Error(`第 ${index + 1} 张卡：${message}`); };
    if (!text(q?.id) || q.id !== q.id.trim()) fail('id 须为非空字符串，且首尾无空白');
    if (ids.has(q.id)) fail(`重复 id：${q.id}`);
    ids.add(q.id);
    if (q.type !== 'single' && q.type !== 'multi') fail('type 必须是 single 或 multi');
    if (!text(q.title)) fail('缺少题目 title');
    if (q.body !== undefined && typeof q.body !== 'string') fail('body 必须是字符串');
    if (q.detail !== undefined && typeof q.detail !== 'string') fail('detail 必须是字符串');
    if (q.requireExplicit !== undefined && typeof q.requireExplicit !== 'boolean') fail('requireExplicit 必须是布尔值');
    if (q.requireExplicit && q.type !== 'single') fail('明确确认卡只支持单选');
    if (q.allowEmptyDefault !== undefined && typeof q.allowEmptyDefault !== 'boolean') fail('allowEmptyDefault 必须是布尔值');
    if (!Array.isArray(q.options) || q.options.length < 2) fail('至少需要两个选项');
    const choices = new Set();
    let primaryCount = 0;
    for (const o of q.options) {
      if (!text(o?.choice) || o.choice !== o.choice.trim() || !text(o.label)) fail('选项需要非空的 choice 和 label');
      if (reserved.has(o.choice) || choices.has(o.choice)) fail(`选项值保留或重复：${o.choice}`);
      if (o.primary !== undefined && typeof o.primary !== 'boolean') fail('primary 必须是布尔值');
      choices.add(o.choice);
      if (o.primary) primaryCount++;
    }
    if (q.type === 'single' && primaryCount > 1) fail('单选最多一个推荐项');
    if (q.type === 'single' && primaryCount === 0 && !q.requireExplicit) {
      fail('单选需要一个 primary（默认选中项），否则请设 requireExplicit: true 不预选');
    }
    if (q.type === 'multi' && primaryCount === 0 && q.allowEmptyDefault !== true) {
      fail('多选默认全不勾＝全部不要；请标出默认保留项，或显式设 allowEmptyDefault: true');
    }
  }

  const template = readFileSync(join(__dirname, '../assets/round.html'), 'utf8');
  const marker = /(?<=\/\/ ---------- fill this ----------\n)const QUESTIONS = \[[\s\S]*?\n\];(?=\n\n\/\/ ---------- plumbing ----------)/;
  if (!marker.test(template)) throw new Error('骨架的 QUESTIONS 标记缺失');
  // JSON 进内联脚本前转义 '<'，避免题目里的标签提前关闭脚本。
  const data = JSON.stringify(questions).replaceAll('<', '\\u003c');
  const html = template.replace(marker, () => `const QUESTIONS = ${data};`);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!script) throw new Error('骨架缺少脚本');
  new Script(script, { filename: 'decide-round.js' });
  if (html.length > 200_000) throw new Error('页面超过 200000 字符；缩短背景或拆轮');
  return html;
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error('用法: node render-round.cjs <questions.json>（不支持从标准输入读取，会看起来像卡住）');
    process.exit(2);
  }
  try {
    process.stdout.write(renderRound(JSON.parse(readFileSync(file, 'utf8'))));
  } catch (error) {
    console.error(`decide: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { renderRound };
