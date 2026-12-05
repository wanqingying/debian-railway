#!/usr/bin/env node
// 让 OpenChamber 把「讨论/决策用哪种交互」交给 decide skill，而不是强制原生 UI。
//
// 用法：
//   node patch-openchamber-decide.cjs [--check] <@openchamber/web 包根目录>
//   DECIDE_PATCH_STRICT=1 node patch-openchamber-decide.cjs <root>   # 有补丁没生效就退出 1
//
// 设计目标：OpenChamber 升级改了措辞时，**不崩溃、不静默**。
//   - 已经打过 → 跳过（幂等）
//   - 原文对得上 → 替换
//   - 原文对不上但锚点还在 → 跳过该处并明确告警（上游文案变了，需人工核对）
//   - 文件都没了 → 跳过并告警（结构变了）
//   - 退出码：0 全部生效 / 3 有跳过 / 4 文件缺失；加 STRICT 时一律 1
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const packageRoot = args.filter(a => !a.startsWith('--'))[0];
if (!packageRoot) {
  console.error('用法: node patch-openchamber-decide.cjs [--check] <@openchamber/web 包根目录>');
  process.exit(2);
}

const PATCHES = [
  {
    file: 'build/server/lib/session-knowledge/ui-blocks-guidance.js',
    // 这份文件是单个 JS 字符串字面量，换行在里面写作转义的 \n
    anchor: 'Asking the user, by what the answer needs:',
    find: 'Asking the user, by what the answer needs:\\n- a quick clarification its options fully answer: the question tool;\\n- a choice that sets the direction of the work (scope, approach, a trade-off): always openchamber_render with ui (this language) and awaitAnswer, never the question tool, so the user can add conditions to the option they pick; the form adds a note field itself, read it in data.note;\\n- decisions on several separate items, each with its own context: a block in your reply, a Card per item, a Button per option, value = the item. Choices collect until each decision has one (or the user sends early), then reach you together as your next turn, with any note the user wrote on a card.',
    replace: 'Asking the user, by what the answer needs:\\n- a discussion or a decision the user takes part in: follow the `decide` skill, which picks the carrier. Its HTML round gives recommended defaults, a per-question note box, an as-the-answer switch and an explain option; use native ui when it fits and as the fallback.\\n- a quick clarification whose options fully answer it, with no discussion needed: the question tool.',
  },
  {
    file: 'build/server/lib/session-knowledge/runtime.js',
    anchor: 'A choice that sets the direction of the work goes through ui with awaitAnswer',
    find: ' A choice that sets the direction of the work goes through ui with awaitAnswer (see UI blocks);"\n    + " a choice between visual designs, through an html page with awaitAnswer."',
    replace: ' A discussion or decision the user takes part in follows the `decide` skill, which chooses the carrier and uses html for it."',
  },
  {
    file: 'build/server/lib/agent-tool/runtime.js',
    anchor: 'A choice that sets the direction of the work: send ui with awaitAnswer',
    find: '+ "A choice that sets the direction of the work: send ui with awaitAnswer; the form adds a note field for the user\'s conditions. A decision the rest of the task does not wait on: answerLater instead, and keep working. html is for mockups and custom drawings. "',
    replace: '+ "A discussion or decision the user takes part in follows the `decide` skill, which picks ui or html and passes awaitAnswer when the work waits on the answer. Native ui is the fallback. "',
  },
];

const count = (source, needle) => source.split(needle).length - 1;

const results = PATCHES.map(p => {
  const path = join(packageRoot, p.file);
  if (!existsSync(path)) return { ...p, path, state: 'missing-file' };
  const source = readFileSync(path, 'utf8');
  if (count(source, p.replace) === 1) return { ...p, path, source, state: 'applied' };
  if (count(source, p.find) === 1) return { ...p, path, source, state: 'patchable' };
  return {
    ...p,
    path,
    source,
    state: count(source, p.anchor) === 1 ? 'stale' : 'vanished',
  };
});

const LABEL = {
  applied: '已生效（无需改动）',
  patchable: '待打补丁',
  stale: '跳过：锚点在、原文已变（上游改了措辞，需人工核对）',
  vanished: '跳过：锚点也找不到（结构变了，或文件已被换掉）',
  'missing-file': '跳过：文件不存在',
};

let bad = 0;
for (const r of results) {
  console.log(`[decide-patch] ${r.file} — ${LABEL[r.state]}`);
  if (r.state === 'stale' || r.state === 'vanished' || r.state === 'missing-file') bad++;
}

const toWrite = results.filter(r => r.state === 'patchable' && !checkOnly);
for (const r of toWrite) writeFileSync(r.path, r.source.replace(r.find, () => r.replace));

if (checkOnly) {
  const ok = results.every(r => r.state === 'applied');
  console.log(`[decide-patch] 检查结果：${results.filter(r => r.state === 'applied').length}/${results.length} 处已是新文案`);
  process.exit(ok ? 0 : 3);
}

const applied = results.filter(r => r.state === 'applied').length + toWrite.length;
console.log(`[decide-patch] 汇总：${applied}/${results.length} 处生效，${results.length - applied} 处跳过`);
if (bad > 0) {
  console.warn(
    '[decide-patch] 警告：部分提示词未替换。此时 OpenChamber 仍能正常启动，' +
    '但「讨论/决策」的载体策略退回它自己的默认（偏向原生 ui）。' +
    '升级 OpenChamber 后请对照新版文案更新本脚本。'
  );
}
if (process.env.DECIDE_PATCH_STRICT === '1' && (bad > 0 || applied !== results.length)) {
  console.error('[decide-patch] STRICT=1：存在未生效的补丁，退出 1');
  process.exit(1);
}
process.exit(bad > 0 && results.some(r => r.state === 'missing-file') ? 4 : bad > 0 ? 3 : 0);
