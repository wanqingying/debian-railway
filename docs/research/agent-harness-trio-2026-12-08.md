# agent harness 三选一：pi / opencode / dsh

**问题：** `earendil-works/pi`、`anomalyco/opencode`、`deepseek-ai/deepseek-harness` 各自的定位、能力与成熟度如何，这台容器该用哪个？
**日期：** 2026-12-08  **数据截止：** 2026-12-08 10:40 UTC
**方法：** GitHub REST API（star/fork/contributor/commit/issue/PR/release）、npm registry + downloads API、三个仓库浅克隆到 `/tmp/opencode/repos` 后读源码与文档、`npx` 实测版本。
**前作：** `opencode-openchamber-alternatives-2026-11-09/`（当时结论：引擎不换、dsh 设观察点）。本文是它的一个月后复核，范围扩到 pi。

## TL;DR

- **三者不是同一层的产品。** pi 是「可编程 harness + SDK」，opencode 是「完整产品/平台」，dsh 是「插件化的 agent 操作系统」，默认形态是 Web UI。
- **日常主力仍然是 opencode。** 本仓库的 magic-context、session_search、飞书桥、OpenChamber 全绑在它的插件/服务/会话层，换引擎是重写而不是换装；opencode 也是三者里唯一同时有 TUI、桌面端、Web、Docker、ACP、企业策略的。
- **pi 的安装量最大（npm 周下载 8.79M，opencode 双包合计 4.46M，dsh 0.67M），但它刻意不做服务端与权限系统**：没有内置子代理/计划模式/todo/网页搜索，默认按启动用户权限执行。它适合「自己写 harness」或嵌入，不适合当多端工作区。
- **dsh 能力面最宽、架构最激进**（连 agent loop 都是可替换插件），但停在 `0.2.x` developer preview，README 明写会有破坏性变更，且**不接受外部 PR、关闭 issue 区**（只有 Discussions）。可以试，不能进生产主链。
- **一句话选型：** 自用/生产 → opencode；要嵌进自己的产品 → pi；要研究下一代 agent 架构、或需要计划模式+子代理团队+定时任务这类自主能力 → dsh（沙箱里）。

## 硬数据（2026-12-08）

| 指标 | pi | opencode | dsh |
|---|---|---|---|
| star / fork | 126,178 / 16,331 | 231,754 / 31,701 | 292,189 / 36,698 |
| 建仓时间 | 2025-08-09 | 2025-04-30 | 2026-08-13 |
| contributors | 323 | 1,111 | 74 |
| 近 30 天 commit | 3,743 | 1,884 | 3,747 |
| 近 30 天 issue 开/关 | 655 / 614 | 2,717 / 2,423 | issue 区关闭 |
| 未关闭 issue / PR | 279 / 51 | 2,955 / 1,280 | — / 0（不收外部 PR） |
| 近 30 天 PR 合入 | 181 / 301 | 1,881 / 3,660 | 0 |
| npm 周下载 | 8,788,938 | 1,109,923（v2）+ 3,349,185（v1） | 666,965 |
| 最新版本 | v1.8.0（12-03） | v2.4.6（12-08） | v0.2.3-alpha.4（12-05）；npm `latest` 0.2.2-rc.5 |
| 1.0 时间 | 2026-10-01 | v2 线 2026-09-11 | 未到 |
| 仓库规模 | 6,629 文件 / 86 MB tracked / 514k 行 TS | 16,054 / 249 MB / 532k TS + 337k Rust | 25,279 / 240 MB / 481k TS + 20k Py |
| 测试文件 | 1,879 | 2,129 | 3,333 |
| 许可 | MIT | MIT | MIT |

读数口径：star/fork/issue/PR 取自 GitHub API；下载量取自 npm `last-week`（2026-11-30 ~ 12-06），opencode 的 v1 包 `opencode-ai` 与 v2 包 `@opencode/cli` 合计；行数用 `git ls-files | wc -l`。

## 三者的产品逻辑

### pi —— 最小内核 + 全能扩展

- 内核只带 8 个工具：`read/write/edit/bash/powershell/grep/find/ls`，无 todo、无网页、无子代理、无计划模式（子代理/计划模式是 `examples/extensions/` 里的官方示例，不是内置）。
- 扩展是**进程内 TypeScript**：`pi.on(...)` 可挂生命周期、会话、模型、工具、输入事件；能注册工具、命令、快捷键、provider、TUI 渲染器，甚至 `ctx.newSession()/fork()/navigateTree()`。`extensions.md` 单文件 160 KB。
- 会话是 JSONL 树，分支/克隆/分支摘要/缓存感知压缩都是原语；压缩文档 24 KB，讲清 cut point、cache write 禁用与溢出恢复。
- 四种宿主形态：TUI、print、JSON 事件流、RPC、TS SDK——这是它真正的差异化，**给程序用**。
- v1.8 开始有 `p4`（每用户一个常驻 server + Web 页）和 macOS/Windows 原生壳，但 `p4` 是 `0.0.1` private，`p2` 自述「prototype，will be gone soon」。
- 订阅登录铺得很全：ChatGPT/Codex、GitHub Copilot、Kimi Code、Meta Muse、SuperGrok、Z.AI、Qwen、小米 MiMo，加上 OpenCode Go/Zen。
- 明确没有权限系统：「runs with the permissions of the user and process that launched it」，要边界就容器化/微 VM（Gondolin）/OpenShell。

### opencode —— 完整产品，正在平台化

- 内置 build/plan 双 agent、general 子代理、todo、webfetch/websearch、snapshot 撤销重做、LSP/formatter、MCP、skills、commands、plugins、automations。
- 权限是核心设计：`permissions` 的 allow/ask/deny 有序规则（按 action + resource 通配匹配），之上还有企业级 `policies`（托管配置、MDM 分发、console 下发，只能收紧不能放宽）。
- 多端同引擎：TUI、桌面 app（dmg/deb/rpm/AppImage/exe）、`opencode pair` 的本地 Web、Docker、VS Code 扩展、ACP、TS SDK，另有 Rust 原生客户端 `cli-rs`（337k 行）。
- v2 是 Effect 重写：event-sourced session + SQLite、OpenAPI 协议层、server/CLI/TUI/app 分层。代价是仓库巨大、依赖重（effect、solid、hono、drizzle）。
- 商业面已经成形：OpenCode Zen/Go 网关、免费层、Console 工作区、enterprise policies——这也是它 issue/PR 积压（2,955 / 1,280）的来源：它已经是个有企业客户的平台。

### dsh —— 一切皆插件

- 底层是 Cordis（依赖注入 + 可逆效应 + HMR），`packages/` 62 个包；模型适配器、工具注册表、会话日志、**agent loop 本身**都是插件，靠 profile + bundle + patch 组装，`dsh --dump-config` 可打印整棵树并逐行替换。
- 默认形态是 `dsh web`（127.0.0.1:3080），另有 `tui`、`headless`、`acp`、`sdk`（TS + Python）、Electron 桌面端。
- 内置能力最宽：plan mode（`exit_plan_mode` + 审批）、subagent + 子代理控制 + team 任务板、goal、schedule（RFC 5545 递归）、jobs、持久 PTY 终端、LSP、browser-use（Stagehand）、computer-use、Office 文档、deliverables、IM 工具、worktree、session 查询/追踪。
- provider 层直接用了 pi 的 `pi-ai` 作适配器（`packages/llm/llm-pi-ai`），同时有 DeepSeek 原生适配；自定义端点支持 OpenAI Chat/Responses、Anthropic、Gemini 四种协议。
- 工程化不弱：3,333 个测试文件，CI 覆盖 Windows、Python SDK、桌面发布、e2e/snapshot/压力/Web 性能；文档中英双语带 i18n 校验。
- 但版本号是 `0.2.3-alpha`，README 写死「THERE WILL BE COMPATIBILITY-BREAKING CHANGES」，SAFETY.md 写「未做安全审计，不得当作生产可用」；issue 关闭、PR 一律不收，74 个 contributor 说明是内部团队主导。

## 能力矩阵

| 维度 | pi | opencode | dsh |
|---|---|---|---|
| 内置工具 | 文件 + shell 共 8 个 | 文件/shell/搜索/网页/todo/子代理/skill/question/codemode/生成 | 文件/shell/终端/jobs/todo/plan/子代理/team/goal/schedule/LSP/浏览器/Office/IM |
| 子代理 | 官方示例扩展 | 内置 | 内置 + 控制 + team 任务板 |
| 计划模式 | 官方示例扩展 | 内置 plan agent | 内置 `exit_plan_mode` + 审批 |
| 扩展机制 | 进程内 TS，可改 UI/事件/provider | 插件包 + agent/skill/command md | 连核心都可替换（Cordis 插件树） |
| 权限/沙箱 | 无（仅 project trust） | allow/ask/deny + 企业 policies | sandbox policy + approval + guard |
| 常驻服务 | p4（0.0.1，private） | `serve`（同进程 Web + API） | `dsh web` / `sdk` / `acp` |
| 桌面端 | macOS/Windows 壳（包 p4 页） | 官方 dmg/deb/rpm/AppImage | Electron（签名分发） |
| 协议/SDK | print/JSON/RPC/TS SDK | HTTP + OpenAPI + TS SDK + ACP | JSON-RPC SDK（TS/Python）+ ACP |
| 压缩/上下文 | 分支树 + 分支摘要 + 缓存感知压缩 | event-sourced + 全文压缩（复用 prompt cache） | 独立 compaction 包 + session 投影 |
| 权限默认值 | 全放开 | 未匹配规则默认 ask | 有政策但自述非安全边界 |
| 成熟度 | 1.8.0，接口稳定 | 2.4.6，产品化 | 0.2.x alpha，破坏性变更 |

## 风险

- **pi**：默认无权限边界；核心团队集中（badlogic 7,201 commits，第二 1,081）；服务端形态未成熟；不内置 plan/subagent 意味着开箱体验比另外两个「薄」。
- **opencode**：2,955 open issue / 1,280 open PR 是真实的回归与评审压力；Effect 重写后包体积与启动成本上升；v1→v2 的迁移摩擦仍在（本机装的还是 2.4.3，落后 3 个补丁版本）。
- **dsh**：alpha + 破坏性变更 + 未审计；第三方插件市场意味着任意代码执行；关闭 issue 区使问题追踪只能靠 Discussions；不收外部 PR，出问题只能等官方。

## 推荐

1. **主链不动：opencode**（可以顺手升到 2.4.6）。插件、会话库、HTTP/ACP、企业策略四件套齐全，且本容器的 OpenChamber/magic-context/飞书桥都依赖它。
2. **pi 作为第二种工具，而不是替代品**：需要「订阅额度 + 极简 CLI」时直接用；要写自己的 agent 产品时用它的 SDK/RPC 和 pi-ai。它的 `pi-tui` 已被 39.6 万 star 的 OpenClaw 采用，库层面的稳定性高于产品层面。
3. **dsh 进沙箱试用，不进主链**：值得试的点是 plan mode + 子代理团队 + schedule 这套自主工作流，以及「核心可替换」的插件树。触发复核的条件：发布 1.0、README 去掉破坏性变更警告、开放 PR 或至少开放 issue。
4. **不建议**把 dsh 或 pi 当作 OpenChamber 的引擎：前者会换掉整个会话/插件模型，后者没有常驻 Web 工作区。

## 未验证

- 三者都没有跑真实任务做能力对比（token 消耗、工具成功率、长任务稳定性）；本文的能力判断来自代码、文档与版本自述。
- 内存/启动开销只在旧报告里测过 opencode（`serve` 约 790 MB）；pi 与 dsh 未测。
- npm 下载量不等于用户数（含 CI、镜像、重复安装），只作量级参考。
- dsh 的 292k star 与 74 个 contributor 的组合未进一步核实（star 增速异常，但仓库、文档、CI、测试均为真实规模）。
