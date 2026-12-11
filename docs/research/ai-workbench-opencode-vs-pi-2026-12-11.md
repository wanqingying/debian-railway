# 云端 AI 工作台选型：opencode + OpenChamber vs pi + pi-web

日期：2026-12-11 · 口径：deep-research（一手仓库/官方文档 + 本机实测 + 第三方评测，冲突处并列）
实测环境：本容器（cgroup 16 GB / 48 vCPU），opencode 2.5.1、@openchamber/web 2.9.1、pi 1.9.1、@agegr/pi-web 0.22.0

---

## 0. 结论

1. **做“自用云端工作台”，现在选 opencode + OpenChamber**。它是两边唯一把“工作台”当产品做全的：会话/项目/工作树/终端/审阅/定时任务/手机端/推送/私有中继，加上 opencode 自带的 v2 Web 客户端作为兜底。
2. **pi 是更好的“内核”，不是更好的“工作台”**。它的优势在 token 效率、可编程性（扩展/SDK/RPC/durable）和工程纪律；但官方 Web（p2/p4）一个明示要废弃、一个要 Node 26 早期形态，实际上要靠社区 `agegr/pi-web` 兜，功能面明显更薄。
3. **资源占用不是决定性差距**：空载 RSS 全部在 130–280 MB，启动 0.3–2.2 s；真正的分水岭是功能面、鉴权/远程访问形态、以及社区规模。
4. **要做多租户产品**，两者都不是成品：用 opencode Server API（212 个操作）或 pi 的 Durable/p4 当内核自建 UI；产品形态参照 OpenHands / Vibe Kanban。

---

## 1. 两个组合到底是什么

### 1.1 opencode + OpenChamber

- **opencode 2.5.1**：MIT，Rust 原生二进制（262 MB），`opencode serve` 就是“v2 API and web server”。**自带 Web 客户端**（访问 `/` 得到“连接到服务器”页，可用配对链接或密码登录；登录后是 项目 / 最近会话 / Automations / 设置）。核心能力：build/plan 双 agent、子 agent（general/explore/scout）、工作树 API、PTY、权限规则（allow/ask/deny + shell 命令扫描器）、插件、Skills、MCP、SDK、ACP。
- **OpenChamber 2.9.1**：MIT，**独立项目，官方明示“not affiliated with the OpenCode team”**。定位是工作流层：Session Goals（自动续跑到目标）、Multi-run/Fusion（同一任务 5 个模型/工作树对比后合并）、Changes Walkthrough（把大 diff 变成逐步讲解）、Preview（点页面元素把截图+样式+报错发给 agent）、GitHub issue/PR 上下文与合并、Scheduled tasks、项目文件夹/笔记/todo、Desktop / Web-PWA / VS Code / iOS / Android、Private Relay（一次性 QR 配对，E2E 加密，不开放端口）。CLI/Web 与 Docker 镜像**内置匹配版本的 opencode**。
- 关系：OpenChamber 是 opencode 的前端 + 工作流编排；二者可单用。上游要求 `opencode >= 2.2.4`、Node `>= 24.14`。

### 1.2 pi + pi-web

- **pi 1.9.1**（earendil-works/pi，原 badlogic/pi-mono）：MIT，TypeScript monorepo。设计哲学是“最小 harness”：内置工具只有 read/write/edit/bash + 一个 TUI，**明确不内置子 agent 和 plan mode**，**明确不提供权限系统**（README 直说要用容器/沙箱隔离）。换取的是极强可编程性：扩展（3,394 行文档，可拦截/改写工具调用、注册工具与命令、自定义 UI/压缩/渲染）、Skills、prompt templates、themes、npm/git 分发的 Pi packages、`--mode rpc`（JSONL 长驻子进程）、TypeScript SDK、@earendil-works/durable（崩溃安全会话/任务运行时）、chord（插件化对象运行时）、codemode（脚本编排 agent）、Nix、供应链加固（依赖精确锁定、install-lock、审计）。
- **官方 Web：还没有可用的正式形态。**
  - `apps/p2`：README 顶部警告 **“p2 is a prototype. It will be gone soon.”**
  - `apps/p4`：更新的官方形态（“One Pi per person”，每会话一个 worker 进程、owner link 登录、插件热更新、POSIX only），要求 **Node 26.3.1+**，仍在早期。
- **社区 Web（事实上的“pi web”）**：
  - `agegr/pi-web` 0.22.0：Next.js，8.7k star，周更，Docker 镜像、PWA、密码登录、i18n（含简中）、会话树分支、worktree 切换、文件预览、Web 内配置 provider/模型/skills、扩展可在网页里画卡片。**构建产物里另有终端（`/api/terminal`+事件流）、git、MCP、plugins、push、subagents 路由**（README 未列全）。默认只监听 127.0.0.1，明文 HTTP 需反代。
  - `jmfederico/pi-web`（pi-web.dev）：985 star，“remote-first runtime”，有 terminal、Machines 舰队、插件；安全声明“不是沙箱、不是多租户”。
  - 另有 pi-dashboard.dev、PiClaw（带 Steel 浏览器）等，生态分散。

---

## 2. 功能面（面向“云端工作台”）

| 能力 | opencode 2.5.1（自带 Web） | opencode + OpenChamber | pi 1.9.1（CLI/RPC） | pi + agegr/pi-web |
|---|---|---|---|---|
| 会话管理/恢复 | 有 | 有 + 文件夹/笔记/todo | JSONL 树状会话 | 有 + 分支/导出 |
| 子 agent | 内置 3 个 | 同左 | **无（需扩展）** | 无 |
| plan mode | 内置 | 同左 | **无（需扩展）** | 无 |
| 权限控制 | allow/ask/deny + shell 扫描器 | 同左（UI 审批） | **无** | 无（仅沙箱） |
| 工作树 | API + UI | 有 + 多工作树并行 | 靠外部 | 有切换/创建 |
| 终端 (PTY) | API | 有（libghostty 适配） | 有（TUI bash） | **有**（`/api/terminal/[id]/events`，已编译进 0.22.0，README 未宣传） |
| diff/审阅 | diff API | Walkthrough 讲解 + 合并 | 无 | git diff 查看 |
| 定时任务 | Automations | Scheduled tasks + Goals | 无（cron 外部） | 无 |
| 移动端 | 推送设备 API | **iOS/Android 原生 + PWA** | 无 | PWA |
| 远程访问 | 配对链接 / `pair --remote` 隧道 | Private Relay (E2E) / 隧道 / SSH | 无 | 密码 + 反代（自担风险） |
| 多模型同任务对比 | 无 | **Multi-run / Fusion** | 无 | 无 |
| 应用预览/元素拾取 | 无 | **有** | 无 | 无 |
| GitHub 集成 | 无 | **issue/PR/CI/合并** | 无 | 无 |
| 扩展模型 | 插件 + Skills + MCP + GUI 插件 | 同左 | **扩展/Skills/Packages/MCP/SDK/RPC/durable** | 复用 pi 扩展 + Web 卡片 |
| 多租户 | 无（单密码） | 无（单密码） | 无 | 无 |

一句话：**opencode 侧是“产品功能齐”，pi 侧是“扩展点齐”。** 工作台用户感知最强的工作树并行、审阅、定时、手机、推送、远程配对，只有 opencode+OpenChamber 这条线是开箱即用。

---

## 3. 资源占用（本机实测，空载，单实例）

| 项 | opencode | OpenChamber | pi | pi-web (agegr) |
|---|---|---|---|---|
| 安装体积 | 262 MB（单二进制） | 409 MB（含 opencode） | 172 MB（npm 安装） | 590 MB（node_modules） |
| 空载 RSS | **137 MB**（单进程） | 217 MB，另起 opencode 137 MB → **≈354 MB** | **131 MB**（单进程） | **276 MB**（54 + next-server 222） |
| 冷启动到可用 | **268 ms** | 2,174 ms | 318 ms（RPC 首响应） | ≈1.2 s |
| 每会话模型 | 同进程协程，增量小 | 同左 | 同进程（RPC） | 同进程，空闲 10 min 回收；p4 则是每会话一个 worker 进程 |

**真实部署参考（本容器，运行 35 min、40+ 会话、48 个 codegraph MCP 子进程）**：opencode 942 MB + OpenChamber 672 MB ≈ 1.6 GB。**内存大头是每项目的 MCP/LSP 子进程，不是 harness 本身**；两个栈都受这一点支配。

结论：单用户云工作台，**4 GB 机器都够**；差别只在 0.1–0.3 GB 级，不构成选型理由。

**进程级拆分（2026-12-11 02:50–03:20 UTC，热态：已跑 20 min、多会话、19 个 codegraph MCP）**：opencode serve 856 MB + OpenChamber 395 MB + MCP 1,085 MB + pty 53 MB ≈ 2.48 GB；一次性任务峰值 RSS：裸 pi 285–289 MB、opencode 连已有服务 86 MB、自起服务并加载插件 626 MB。与上表的差别来自采样时点与并发（上表是空载单实例），大头同样是 MCP——按项目各起一份，收敛到按需启动可省 0.8–1 GB。同一轮还确认：worktree 里的 `.codegraph` 只来自显式 `codegraph init`，`serve --mcp` / `explore` / `sync` 都不会自动建索引，`wt new` 因此会清掉它。

---

## 4. 扩展与自定义

| 维度 | opencode | pi |
|---|---|---|
| 插件/扩展 | TS 插件（server/tui/gui/rpc 四类）、Skills、Agents、Commands、MCP、GUI 插件包 | TS 扩展（生命周期事件、工具拦截、自定义 TUI/压缩/渲染）、Skills、prompt templates、themes、Provider/MCP 注册 |
| 外部集成 | Server API 212 操作 + OpenAPI、JS/Effect SDK、ACP、RPC 插件路由 | RPC（JSONL）、TS SDK、durable（崩溃恢复）、chord、codemode、pi-chat |
| 文档厚度 | API 参考完整；插件文档分 server/tui/gui/rpc | 扩展文档 3.4k 行，示例多（权限门、git checkpoint、路径保护…） |
| 定制自由度 | “可配置 + 可插件化”，核心功能内置、改不动的部分多 | “几乎一切都能改”，代价是很多东西要自己写 |
| 生态包 | 插件市场 + OpenChamber 插件 | npm/git 分发 Pi packages；`pi install npm:...` |

pi 的可编程性上限更高（连 permission gate、plan mode 都能作为扩展被社区 5 小时写出来）；opencode 的扩展更多是“在既有产品上加”，但产品自带的东西你不用写。

---

## 5. 社区与维护（2026-12-11 GitHub API / npm API）

| 项目 | Stars | Forks | Open issues | 90 天 commits | 30 天 releases | npm 月下载 | 30 天新建/关闭 issue |
|---|---|---|---|---|---|---|---|
| anomalyco/opencode | 232,342 | 31,842 | 4,271 | ~5,563 | 20 | 15.5M（opencode-ai）+ 4.4M（@opencode/cli） | 2,772 / 2,531 |
| openchamber/openchamber | 13,672 | 1,618 | 566 | ~5,646 | 8 | 86k | 888 / 769 |
| earendil-works/pi | 126,643 | 16,402 | 326 | ~5,729 | 6 | 33.4M | 642 / 610 |
| agegr/pi-web | 8,665 | 1,333 | 9 | ~869 | 7 | — | 125 / 151 |
| jmfederico/pi-web | 985 | 207 | 52 | ~1,039 | 3 | — | — |

判读：
- **harness 层两者都是顶级活跃**（opencode 232k / pi 127k star，各 ~5.6k commits/90d，issue 关闭速度都跟得上新建）。
- **Web/工作台层的差距是数量级**：OpenChamber 13.7k star、462 名贡献者、日更级提交；pi-web 最热的 agegr 8.7k star 但只有 869 commits/90d，且是单人主导的社区项目。pi 官方 Web 仍在 p2→p4 换代。
- opencode 的 4,271 open issues 与 20 releases/30d 说明迭代极快，也意味着 **v2 的 `/api/experimental/*` 会漂**（生产集成要锁版本）。
- pi 的治理：新贡献者的 issue/PR 默认自动关闭、由维护者每日复审——好处是质量，坏处是外部修 bug 的门槛高。

---

## 5.5 社区口碑（Reddit / HN / 个人长文，2026-12 汇总）

> 口径：论坛与个人博客属于自选择样本，只能看“反复出现的抱怨/赞誉”，不能当统计。

### opencode + OpenChamber

正面（高频、多来源）：
- “OpenChamber 是 opencode 的 drop-in upgrade”（r/opencodeCLI）：补上了 stock GUI 缺的 agent/插件/MCP 配置、上下文用量、文件浏览、git diff。
- 工作树管理是决定性优点：r/opencodeCLI 的 homelab 帖里，多人称 Paseo 不能即时识别 worktree，而 OpenChamber 可以；PWA + Tailscale 在平板上“和桌面一样”。
- 更新极快：“OpenCode 修 bug 的时候，OpenChamber 隔天就发新功能。”
- 六个月长文（tomrochette.com，2026-08）：2,430 会话 / 61 项目 / 54k 消息 / 3.8B tokens 日常使用；作者提了 99 个 issue、合了 29 个 PR。原话是“**我每天还在用，不是因为它精致，而是核心循环值得这些摩擦，而且摩擦大到不能忍时我能自己修**”。

负面（同样高频，且跨来源一致）：
- **卡顿/臃肿**：r/opencode 2026-11 帖里两人说“功能多但 sluggish”“信息密度过高、越来越慢”，并转向 T3 Code。
- **稳定性**：2026-08 帖称“聊天 UI 经常崩、子 agent 莫名挂起、要重装两次才能加载”，并称“每次更新更糟”。
- **终端**：六个月的作者点名终端会话会自己关闭（“这是这类工具最不该有的失败模式”）、Linux 上终端侧栏偶尔空白；内置编辑器明显不如 VS Code。
- **定位**：同一篇的结论是“一次只跑一个 agent 的人不需要它；同时开多个 agent 对着同一批仓库，才值得”。

### opencode 本身的安全口碑（对“云端工作台”直接相关）

- HN 2026-10-17《OpenCode Hacked: User credentials leaked》977 分：官方称“legacy system 被未授权访问，存在 workspace 里的第三方 provider key 可能泄露”。**边界要说清**：这是其托管 workspace，不是本地/自托管部署直接中招；HN 高赞评论第一句也在问“本地用自己 key 的人会不会受影响”。但它反映的是厂商侧的安全姿态。
- HN 2026-01-11《Unauthenticated remote code execution in OpenCode》432 分：CLI 本地 HTTP 服务的未鉴权 RCE + CORS 绕过；研究者 2025-11 报告后多次无回应，维护者在帖内承认“安全报告处理得很差”，随后启动 bug bounty 与审计。**教训是这类“给 UI 用的本地 HTTP 服务”默认就有攻击面**，云端部署必须前面加鉴权/隔离。
- HN 2026-07-20《Annoying and alarming things about OpenCode》420 分：系统提示里带当前日期、每轮重读 AGENTS.md 导致 prompt cache 失效、压缩策略粗糙。这些是社区自己测出来的成本问题，与第 7 节的 token 效率差评一致。

### pi

正面：
- “bare bone vs batteries included；**pi 更可编程，opencode 更可配置**”（r/PiCodingAgent 高赞总结）。
- “5 小时里我让它给自己加了 LSP、子 agent、plan mode、搜索、todo、侧栏”——扩展体系的天花板确实高。
- “换到 Pi 后工具调用明显变好、bug 更少”（HN 2026-07 评论区，与 opencode 的差评同帖）。
- 轻、快、不臃肿，是几乎所有正面评价的共同词；第三方 30 任务评测（Composio，DeepSeek V4 Flash）称 Pi 通过率最高、单任务成本最低（$0.012）、中位耗时最短（132 s）。
- 模型接入广：40+ provider，含 OAuth 订阅登录。

负面：
- “Pi 在没有任何扩展时缓存管理很糟”（r/PiCodingAgent）。
- 一切都要自己搭：“spare yourself from building a complex coding agent and just use OpenCode”；“我先是觉得 OpenCode 受限，去了 Pi，又觉得受限且不安全，最后用 Pi 自己造”。
- 没有免费模型（HN 评论：“pi.dev 没有免费推理端点”），开箱没有子 agent / plan mode / 权限系统。

### pi 的 Web 生态：碎片化是主要信号

r/PiCodingAgent 一个“Best Web UI for Pi?”帖里，被点名的就有：agegr/pi-web、jmfederico/pi-web（pi-web.dev）、tau（已停更）、pi-dashboard、PiChamber、pi-livecraft、ashwin-pc/pi-web、ygncode/pi-web、woxQAQ/pi-web、pi-kot、pi-pod（沙箱）、Pi GPUI（原生 Rust GUI）。评价集中在：
- agegr/pi-web：“简单、干净、直观”“居然自带子 agent”“**但还没有 dashboard/kanban**”；扩展与子 agent“开箱和别的扩展打架”。
- PiChamber：**OpenChamber 的社区 fork，把内核换成 Pi SDK**，卖点是“同一会话在桌面/浏览器/手机 + 一次性配对 + 凭据不出主机”。这说明连 Pi 社区自己也认为 OpenChamber 的 UX 是值得抄的答案。
- 另一派用户明确不要 dashboard：“web UI 管理子 pi 会话不可组合，我要的是把已有 pi 会话镜像到浏览器”。

一句话：**社区对 OpenChamber 的判断是“功能最全、体验最好，但卡顿和不稳定要忍”；对 pi 的判断是“最省、最可改，但你得自己造”；对 pi-web 的判断是“选择很多、没有标准答案”。**

## 6. 安全（云端暴露是硬约束）

| | opencode | pi |
|---|---|---|
| 权限系统 | 有：allow/ask/deny、shell 扫描器、external_directory、可存“总是允许”规则、组织级 policy 硬拒 | **无**（官方建议容器/微 VM/OpenShell） |
| 服务鉴权 | 单密码 + 一次性配对码；`pair --remote` 可主动开隧道（默认需确认） | 无服务端；pi-web 单密码 + Basic Auth |
| 多用户隔离 | 无 | 无 |
| 公网暴露建议 | 反代 + 密码；本地默认 127.0.0.1 | pi-web 明确“不要直接暴露公网”，走 VPN/反代 |

给云端工作台的实操结论：**两者都必须放在“每用户一容器”里**，鉴权靠外层（反代/隧道/VPN）。opencode 至少还有命令级权限规则可以兜一层；pi 全靠容器边界。

---

## 7. 上下文效率与成本（第三方数据，非本人复测）

- r/PiCodingAgent 复现实验（2026-08，同一 bugfix、同一模型）：Pi 267.4k 总输入 / 104 s；OpenCode stable 1,797.1k / 274 s，但**两者均 3/3 正确**。作者据此弃用 OpenCode。
- 另一份 150 次任务统计（2026-10）：多文件功能 Pi 8.4 轮 vs OpenCode 14.2 轮；一次通过率 Pi 普遍高 7–18 个百分点；周成本 Pi ≈1.8M tokens vs OpenCode ≈2.1M。
- everpod 新机对比（2026-10，Pi 1.2.0 / OpenCode 2.0.28）：Pi 装 7 s/153 MB、空载 ~150 MB；OpenCode 装 3 s/202 MB、空载 ~300 MB + 界面；OpenCode 自带 11 个免费模型，Pi 需 `/login`。**与我实测的 137 MB（opencode 2.5.1）不一致**，最可能是版本/计量口径差异（是否含界面/旧 daemon），以我本机数字为准、趋势一致。
- 结论：**pi 的系统提示与上下文装配更省 token，这是真实且可复现的方向性优势**；但 opencode 2.x 已明显改善，且“少花 token 但多跑几轮”会抵消一部分收益。

---

## 7.5 社区口碑（抓取于 2026-12-11）

**opencode + OpenChamber**
- 好评集中在：`drop-in upgrade`（直接接管现有 opencode 配置/会话）、worktree 管理比同类顺手、PWA + Tailscale 在平板上好用、功能更新"每两天一批"。r/opencode 有人明确说"我还在服务器上跑 opencode，OpenChamber 只是给我能用的安卓/桌面 GUI"。
- 差评集中在三点，反复出现：
  1. **重/慢**："sluggish"、"information-heavy UI 开始显得臃肿并有卡顿"（2026-11）；对比 T3 Code "UI 整体快得多"。
  2. **不稳定**：chat UI 经常崩、subagent 无故挂起、严重时要重装两次、"每次更新后更糟"（2026-08）。
  3. **细节**：终端会话会自行关闭、Linux 下终端侧栏偶尔空白、内置编辑器明显弱于 VS Code。
- 长文《Six Months with OpenChamber》（2026-08）是最可信的一手记录：6 个月 2,430 个会话、61 个项目、5.4 万条消息、38 亿 token；作者开了 99 个 issue、合了 29 个 PR，结论是"**留下不是因为精致，而是核心循环值得这点摩擦**"，并直说"只跑一个 agent 的人不需要它，多 agent 并行 + 自动 worktree 才值"。
- HN 讨论（190 pts / 93 评论）总体正面，但一半人在拿它和 Paseo 比"能不能换 harness"。

**opencode 本体（比 UI 更要紧）**
- 2026-01 HN 432 pts：**未认证 RCE**——本地 server 的 `session/:id/shell` 端点 + CORS 放行，且 server 会静默启动；披露后两个月无响应，维护者公开承认"安全报告处理得很差"。
- 2026-10 HN 977 pts：**遗留系统被入侵，托管工作区里保存的第三方 provider key 可能泄露**，官方要求用户轮换 key。
- 2026-07 HN 420 pts：《Annoying and alarming things about OpenCode》指出每轮重读 AGENTS.md、system prompt 写入当天日期导致 **prompt cache 整段失效**、compaction 体验差——与"opencode 省 token"的说法直接冲突。
- 也有用户从 opencode 迁到 pi，理由是 tool calling 更稳、bug 更少（HN 评论，单一来源）。
- 结论：**自建云端工作台必须锁版本、server 不直接暴露公网、不要把 key 交给托管侧**；这几点比 UI 选型更重要。

**pi**
- 社区共识一句话：**"pi 是裸机，opencode 是满配"**；"pi 更像 neovim，不臃肿；opencode 胜在插件多、社区大"。
- 喜欢：启动快、上下文省、可编程（有人 5 小时给它加上 LSP、subagent、plan mode、搜索、todo、侧栏）；"对轻度/定制任务 pi 无限好"。
- 抱怨：默认 cache 管理差（"raw pi 的 cache 管理很糟"）、很多东西要自己搭、有人用下来觉得"受限且不安全"；"不想自己造 agent 就用 opencode"。
- 安全：无权限系统，社区做法是容器 / 微 VM（Gondolin）/ OpenShell / Pi pod。

**pi-web**
- 呈"军阀混战"：agegr/pi-web（8.7k star，最主流）、jmfederico/pi-web.dev（远程优先 + 舰队 + 插件）、tau（扩展镜像派，**仓库已 404，停止维护**）、pi-dashboard、PiChamber、pi-livecraft、pi-kot、woxQAQ、ygncode、ashwin-pc……
- 对 agegr 的评价：简单、干净、直觉，"还自带 subagent"；不足是"没有 dashboard/kanban"，且 subagent 与其他扩展的兼容性一般。
- 最有信息量的信号：**PiChamber（8 月上线，4,112 commits）是 OpenChamber 的社区 fork 移植到 pi SDK**。社区用脚投票，认为 OpenChamber 的交互层是这轮竞争里最值钱的部分，只是想把内核换成 pi。

**元工作台（新变量）**
- T3 Code（96k star）用 ACP 统一驱动 Claude Code / Codex / opencode 等，社区评价"UI 更快、远控更好、多 harness 编排"；Paseo、Orca 同类。它们不直接支持 pi（pi 没有 ACP），但正在蚕食"工作台"这一层：OpenChamber 的对手不再是 opencode 自带 UI，而是这些多 harness 前端。



纳入标准：能在 Linux 服务器常驻、浏览器可用、跑编码 agent、自托管、开源或可私有部署。由此纳入：

| 方案 | 形态 | 与本议题关系 |
|---|---|---|
| opencode + OpenChamber | agent + 工作台 | 本次主选项，功能面最全 |
| pi + pi-web | agent + 社区工作台 | 本次主选项，内核最可编程 |
| OpenHands | 一体化 Web 工作台（95k star，Docker，K8s） | 真正的“平台型”参照，多用户/沙箱更成熟，但更重、agent 内核不如前两者灵活 |
| Vibe Kanban | 多 agent 看板（29k star，Rust） | 编排层，可挂 claude code/codex/gemini/opencode；适合“多任务并行看板”而非单机工作台 |
| Claude Code + 社区 Web（claude-code-webui / Happy / Omnara） | CLI + 包装 | 模型体验强，但绑定 Anthropic、无自托管产品形态 |
| Codex CLI | CLI + 官方云 | 不自托管工作台 |

未纳入：纯 IDE 插件（Cline/Roo）、纯云 SaaS（Cursor）、无 Web 的纯 CLI（Aider/Gemini CLI）。

---

## 9. 推荐（按场景）

**A. 自用云端工作台（本容器这种）→ opencode + OpenChamber**
- 理由：唯一“开箱即用”的工作台面（工作树/审阅/定时/手机/推送/远程配对），社区大一个数量级，且 opencode 自带 Web 可作降级路径。
- 部署：官方 `ghcr.io/openchamber/openchamber`（内置匹配 opencode）或 npm CLI；外面加反代 + 密码；每用户一容器。
- 代价：内存比 pi 线高约 0.2 GB；opencode 迭代快，锁版本；OpenChamber 是独立项目，长期维护取决于其作者/赞助。社区实测的真实风险是**卡顿/不稳定**（见 5.5）：建议锁版本、保留 opencode 自带 Web 作兜底、升级前先在自己的项目上跑一轮。

**B. 想要极限 token 效率、愿意自己长功能 → pi + `agegr/pi-web`**
- 理由：上下文最省、扩展点最全、单进程最轻；适合“我自己就是 harness 作者”。
- 代价：没有权限系统、没有子 agent/plan mode（要自己写扩展）；Web 是社区单点维护；官方 Web（p4）要 Node 26.3.1，短期不能当生产。
- 若看重终端能力，agegr/pi-web 0.22.0 其实已内置（README 未宣传）；`jmfederico/pi-web` 的长处是 Machines 多机舰队与插件体系，但生态更小。

**C. 做多租户/团队产品 → 两者都只当内核，但别把 `pi-web` 当底座**
- 选内核的两条硬事实：
  - **权限与审计**：opencode 有现成的命令级 allow/ask/deny、saved rules、组织级 policy 硬拒；pi 明确“没有权限系统”，团队要的审批流得自己写扩展。
  - **单位成本**：pi 的上下文更省（第三方同任务 267k vs 1797k 输入 token），规模化后是实打实的 COGS 差异；这是 pi 当产品内核的最强理由。
- UI 层不要从 `agegr/pi-web` 起步：它是单人维护的 Next.js 应用、默认单密码、官方声明“不是沙箱、不是多租户”，且社区公认缺 dashboard/kanban——团队工作台最需要的恰是这些。
- 更现实的起点是 **OpenChamber 的交互层 + 可替换内核**：PiChamber 已经证明这条路可行（OpenChamber 的社区 fork，内核换成 pi SDK，4,112 commits）。但 fork 一个 13.7k star、462 贡献者、日更的项目意味着持续背合并成本。
- 结论：团队产品 = 自建多租户/鉴权/隔离/计费，内核算成本选 pi、算权限与生态选 opencode；UI 自建或以 OpenChamber/PiChamber 为参照，而不是 fork 一个单人项目。
- 产品级参照 OpenHands（沙箱/多用户）与 Vibe Kanban / T3 Code（多 agent 编排）。

**不推荐**：pi `p2`（官方标注将废弃）、把 `pi-web` 直接暴露公网（无多租户、无 HTTPS）、把 opencode `/api/experimental/*` 当稳定契约做产品。

---

## 10. 未验证 / 不确定

- 未在两边跑同一真实任务的端到端对比（需要模型 key 与费用）；token 效率结论来自第三方，标注为第三方。
- 未实测 iOS/Android 客户端、Private Relay、OpenChamber Multi-run/Fusion 的实际体验。
- pi-web 三个分支（agegr / jmfederico / pi-dashboard）只读了 README 与仓库指标，未逐个部署体验。
- 未验证 ARM64 云主机的安装/运行（opencode 与 OpenChamber 都发布 arm64；pi 走 Node，理论可行）。
