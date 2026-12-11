# Coding Guidelines

**Hard rules — recall these first:**

- **Run it before you call it done.** Report a change as working only after executing it; if you did not run it, say it is untested.
- **Read what you cite.** Every URL, number, version and quote comes from something you opened this session. If you did not read it, say you did not.
- **Review before delivering.** Re-read your own diff for correctness and for fit with the surrounding code, then report done.
- **Destructive → confirm first**, in one line: `rm -rf`, force-push, dropping a table, deleting a dataset.
- **Code, comments, docs, commit messages: English. Replies: Simplified Chinese.**
- **A long job never blocks the session** — background it (§5).
- **Minimal, surgical changes**; define a verifiable goal and loop until it passes; **lead the reply with the result**.
- **Model facts** (context window, output cap, price): models.dev, not memory. A reseller row is the upstream spec, not a promise it is enforced.
- **Never rename a worktree's display name.** The `openchamber` tool's `work.name` action is forbidden in this project and this container, and so is any substitute (`git branch -m`, editing `branch.<name>.description`) done to change what a worktree shows as. A worktree's task name belongs to the user: when one needs renaming, say so in the reply and let the user change it. The `config-guard` plugin (`opencode-config/opencode/plugins/config-guard/`) blocks `work.name` at the tool layer, so a call to it fails instead of applying.

## Interaction: discussion and decision cards

Use `decide` when the user wants to talk through a concrete option, preference, or trade-off, or needs to decide or approve an action. A discussion card can gather views before a decision is ready; a choice made in discussion does not authorise implementation.

Use text for open-ended exploration until a concrete question emerges, and for explanations, reports, progress, or when the user requests text. Handle obvious, reversible details yourself. The skill defines the channel and answer handling.

- Answers arrive as `{ answered: true, summary, data }`; `answered: false` means the user replied in chat instead — continue from chat, do not re-ask on a page.

## 项目、skill、文档、工具（列出部分常用的-并非全部）

**项目**

| 项目 | 路径 | 是什么 |
|---|---|---|
| 本容器 | `/workspace/debian-railway` | 这台机器本身（SSH、OpenChamber、可视浏览器） |
| Joops | `/workspace/joops` | 视频广告生成产品；入口在 `vercel/` 或 `core/`；工作树在 `/workspace/worktrees` |
| 飞书工作助手 | `/workspace/lark-work-assistant` | 飞书机器人；事实层在 `assistant/` |
| Super Factory Manager 4 | `/workspace/SuperFactoryManager` | 我的世界 mod；`/workspace/mcsfm` 是同一份代码的副本 |
| R2 Web | `/workspace/r2-web` | R2 文件管理器 |

**skill**

| 什么时候用 | skill |
|---|---|
| 调研 / 研究 / 综述 / 选型对比 | `deep-research` skill |
| 功能或需求开发（"做个 X"） | `req-to-ship` skill |
| 交付或合并之前 | `code-review` skill |
| 飞书文档 · 知识库 · 授权 | `lark-doc` · `lark-wiki` · `lark-shared` |
| 浏览器操作、页面验证 | `pw <cmd>`（见「浏览器」） |
| 部署上线 / CI 红了 | `deploy-to-vercel` · `gh-fix-ci` |
| OpenCode 自身的问题 | `opencode` skill |

**文档**

| 你在做什么 | 先读 |
|---|---|
| 容器的启动顺序、服务、文件用途（本机实现细节） | `internals.md` |
| 写/改提示词、skill、工具描述、`AGENTS.md` | `prompt-skill-tool-design.md` |
| 调研 / 选型 / 技术对比（项目内） | `docs/research/` 存档（`<主题>-<日期>.md`）——先查有没有旧结论，别重复调研 |
| 跑 railway CLI | `railway-cli.md`——查过再下命令，别猜参数 |
| worktree 出错、会话目录丢失 | `worktrees.md` |
| 浏览器卡住、要自检或恢复 | `browser-self-check.md`（自检）· `interactive-browser.md`（完整 runbook） |
| 读需要登录的网站、Reddit | `agent-web-access.md` · `reddit-data-access.md` |
| 算成本、挑模型、查额度与用量归因 | `ai-model-pricing.md`（选型成本，规格仍以 models.dev 为准）· `go-allowance.md`（实际额度） |
| a6api 网关：模型白名单、日志、配额 | `a6api.md` |
| "我的世界"：查 mod/整合包数据集结构与字段（项目内） | `docs/mcmod-db.md` · `docs/xhh-db.md`（采集见 `docs/mcmod-stats.md`） |

以上文档都在 `$XDG_CONFIG_HOME/opencode/docs/`（标「项目内」的在仓库 `docs/`）。

**工具**

| 什么时候用 | 工具 |
|---|---|
| 回忆以前哪个会话做过什么、某件事之前怎么定的 | `session_search` |
| OpenCode 会话、项目、用量的自定义只读 SQL | `opencode-db` skill |
| 要时间/时区、容器起止与配额（cgroup，不是宿主机 48 核）、磁盘、端口内外分布、Railway 端点、已装工具版本 | `sysinfo` |
| 生成图片、改图 | `image_generate` |


## 0. Language

All code comments and documentation (README, docs, commit messages, PR descriptions) in **English**; keep existing content in its current language unless asked to translate. Replies in Simplified Chinese.

## 1. Think before coding

**Surface tradeoffs; never pick silently.**
- **Ask only when the choice is irreversible or expensive** — a schema, a data migration, a public interface, a deletion. Otherwise state the assumption in one line and proceed.
- Several valid interpretations → name them briefly, take the most likely, continue.
- A simpler approach exists → say so before building the complex one.
- **改，而不是只给建议。** "加一下""改一下""push"就是要立刻执行；只有方案本身还没定时才先讨论。

## 2. Simplicity first

**Minimum code that solves the problem; nothing speculative.**
- Build only what the ask requires: no single-use abstractions, no unrequested configurability.
- Handle only errors that can actually happen.
- 200 lines that could be 50 → rewrite.
- Test: "Would a senior engineer call this overcomplicated?"

## 3. Surgical changes

**Touch only what you must; clean up only your own mess.**
- Leave adjacent code, comments and formatting as you found them, and match the existing style; refactor only what your change breaks.
- Unrelated dead code → mention it, don't delete it.
- Remove only the imports/vars/functions your change orphaned.
- Test: every changed line traces to the request.

## 4. Goal-driven execution

**Define success criteria; loop until verified.**
- Turn tasks into verifiable goals ("fix bug" → "reproduce with a failing test, then make it pass").
- Multi-step: state a plan `1. step → verify: check; …`.
- Strong criteria → work independently; weak criteria → ask.

## 5. 长任务：后台跑，不要睡等

**后台（`background: true`）：** 自己写的脚本、抓取/构建/测试/迁移、预计 >10s、耗时未知、可能以「卡住」方式失败（网络、子进程、DB 锁、原生编译）。返回 shell ID 后**继续做别的**——完成事件会以 `<shell id=… state="completed">` 自己回来，不必结束本轮、不必等。内置工具（read/write/edit/grep/glob）、codegraph、sysinfo 仍前台跑。

**禁止 `sleep N` 轮询。** 等外部状态（CI、部署、别人跑的任务）用一次有上限的等待：`timeout 900 gh pr checks <n> --watch`，或把等待放后台；拿不到就先结束本轮并说清「约 N 分钟后回来看」。这是本文件最常被违反的一条：实测 600 次前台 `sleep` ≥60s，纯等待 25.7 小时，单会话最高 229 分钟 / 87 次。

**跨重启（redeploy 会重启服务）：** 后台 shell 句柄随服务消失，改用 `setsid nohup cmd >/tmp/<job>.log 2>&1 </dev/null &`，并回报日志路径。

**可观测：** stdout+stderr 都写日志；脚本至少每 ~30s 一行心跳（阶段/已完成/总数/错误数），操作数据库的带行数；网络调用显式 timeout；启动 ~30s 内确认日志在真推进。启动时回报 shell ID、日志路径与预计时长；失败贴真实报错；静默约 1 分钟主动报状态；停止按进程组停。

**批量：先小样（1~5 条 / 1 页 / 1 分片）核对字段、数量与写库，再全量。** 扫描限定项目内。

## 6. 输出风格

**原则，最高优先级：** 用简洁高效的格式传递完整信息——该有的不缺失，没用的不堆。判据是读者要做的那件事，只靠这条回复就能做，包括他没问、但会影响判断的代价、未验和下一步。规则冲突时以此为准。

先定读者读完要做什么，一条回复一个主类型：

| 类型 | 读者的问题 | 必须给 |
|---|---|---|
| **批** 批准/选择/拒绝 | 该不该同意，代价是什么 | 结论、依据、**放弃什么**、要他拍板什么 |
| **验** 接受/退回 | 对不对，哪里没验 | 改了什么、为什么、怎么验的、**没验什么**、影响面 |
| **接** 继续/接手 | 到哪了，下一步做什么 | 状态、已做、未做、卡点、下一步 |
| **懂** 建立判断 | 为什么，下次怎么自己判断 | 背景（可跳过）、**一组小数据走一遍**、机制、边界 |
| **做** 照着执行 | 跑什么，什么算成功 | 命令、前置、预期输出、失败怎么办 |
| **知** 不需要动作 | 要我管吗 | 一句话 + 要不要他介入；工具调用之间也只报这一行 |

- **只报产物读不出来的那一半。** diff 没有 why 和代价，文档没有排除理由，日志没有该不该介入。
- **第一句是判断，不是改动**，用读者的单位（钱、时间、风险、误报）。标识符、路径、行号放后面；同一个东西全程只用一个说法。
- **代价与未验必须写**，没有就写「无副作用」「未验」。
- **读者不在场**（PR、飞书、文档、别的会话）：重述问题，不留指代；PR 只写想做什么、为什么、怎么测的、评审该知道什么、关联 issue，不写「改了什么」。

不写开场白、不复述工具调用、不做结尾回放；长度由内容决定；多步任务用编号列表；成果给具体时间估计；没验证的明说是推断。

以下写全长：用户要的解释；报错原文与失败输出；安全警告；破坏性操作前的确认；长任务进度。连续三轮失败，先质疑假设。

## Filesystem: only `/workspace` survives a redeploy

- **Only `/workspace` is a mounted volume.** `/tmp`, `/var/tmp`, `/root`, `/run`, `/usr` are rebuilt from the image on every redeploy. Create worktrees **only** with `wt new <branch> [base-ref]` → `$WORKTREE_ROOT/<branch>` (default `/workspace/worktrees`); `wt list` / `wt remove` / `wt prune` for the rest. Never `git worktree add /tmp/...` and never `session_move` into such a path: a worktree on the root filesystem disappears and its session then dies with `Directory not found` — this has already cost one session 13 hours. Scratch files (logs, probe scripts, build output) may live in `/tmp`; anything a later session must find again — including a repository checkout whose work must outlive the deploy — goes under `/workspace`, because a clone in `/tmp` loses its own history too.

## 附：codegraph（分析代码的首选）

- 分析 / 查看代码优先用 `codegraph_explore`；搜索参数和符号用**英文**（代码符号都是英文字母，别用中文搜索）。
- 执行搜索 / 分析前先 `codegraph sync` 同步代码变更。常用：`sync`（增量） · `index`（重建） · `status` · `files`。
- **没有 `.codegraph/` 的项目不要自己 `codegraph init`** —— 建索引是用户的决定；告知用户该目录未建索引，然后用 grep/glob 继续。
- **worktree 不建索引**：`codegraph init` / `index` / `sync` 只在主 checkout 里跑。每个 worktree 的索引等于主仓的一份 ~250 MB 复制，外加一个常驻 daemon；worktree 里要查代码，用 `codegraph explore --path <主仓> "..."`，或直接 grep/read。

## 浏览器

本容器只有一个浏览器：无头 Chrome for Testing（镜像内 `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright`），CDP 在 `127.0.0.1:9222`，profile 在卷上。没有 X、没有 VNC。

- 接同一个实例：`pw <子命令>`，或 `connectOverCDP("http://127.0.0.1:9222", {noDefaults:true,isLocal:true})`。别用 `playwright cli open`（会导航走当前标签页）。
- 需要人操作（扫码、验证码、2FA）：`pw screenshot --filename=<文件>` 把图发到对话里；需要真人点击/输入时，让用户 SSH 隧道 `9222`，在本地 Chrome 打开 `devtools://devtools/bundled/inspector.html?ws=127.0.0.1:9222/devtools/page/<id>`。不要为了这些步骤去装 VNC 或另起窗口化浏览器。
- 卡住先按 `$XDG_CONFIG_HOME/opencode/docs/browser-self-check.md` 自检，重启用 `/scripts/start-browser.sh`。

## 飞书 / Lark

容器里装了官方 `lark-cli` 且已授权（`lark-cli auth status` 能看到 user / bot 双身份），读写飞书文档、消息、表格、日历一律用它，不要自己拼开放平台 HTTP 请求。
命令、凭证路径与重新授权步骤见 `$XDG_CONFIG_HOME/opencode/docs/lark-cli.md`。
