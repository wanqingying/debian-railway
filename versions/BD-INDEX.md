# BD 索引

> 当前生效的 BD 与历史时间线。**判断"这台容器应该跑什么版本"只看本文件**；细节去 `bd/BD-<nnn>.md`。

## 当前生效

| 项 | 值 |
| --- | --- |
| BD | [BD-008](bd/BD-008.md) |
| 冻结日期 | 2026-12-11 |
| 状态 | `current`（2026-12-11 部署；含 BD-006 r1 的 OpenChamber 提示词补丁与 r2 的 `/ctx-clean`；下游开发容器未同步） |

## 时间线

| BD | 冻结日期 | opencode | OpenChamber | magic-context | codegraph | playwright | 状态 | 下游开发容器同步 | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [BD-001](bd/BD-001.md) | 2026-10-27 | 2.1.4 | 2.5.1 | 0.49.21 | —（当时未锁） | — | `superseded by BD-002` | ✅ 已同步 | 首次冻结：锁住容器当时实际在跑的组合 |
| [BD-001](bd/BD-001.md)（r1） | 2026-10-29 | 2.1.4 | 2.5.1 | 0.49.21 | **1.6.2** | — | `superseded by BD-002` | ✅ 已同步 | codegraph 从"未锁、每次启动跟随上游"改为精确锁定；`CODEGRAPH_UPGRADE` 默认改为 `0` |
| [BD-001](bd/BD-001.md)（r2） | 2026-10-29 | 2.1.4 | 2.5.1 | 0.49.21 | 1.6.2 | **1.64.1** | `superseded by BD-002` | ✅ 已同步 | 新增 `playwright`（L1）：CLI + library，不下载浏览器，只用 CDP 接管容器内 KasmVNC 的 Chromium |
| [BD-002](bd/BD-002.md) | 2026-11-03 | **2.2.5** | 2.5.3 | **0.49.34** | 1.6.2 | 1.64.1 | `superseded by BD-002 (r1)` | —（下游直接跳到 r2） | 首次按"证据判定、不看发布天数"的规则组合：两个 L0 各因一个未修重大 bug 取次新版本。已实际部署并验证运行正常 |
| [BD-002](bd/BD-002.md)（r1） | 2026-11-03 | 2.2.5 | **2.6.0** | 0.49.34 | 1.6.2 | 1.64.1 | `superseded by BD-002 (r2)` | —（下游直接跳到 r2） | owner 决定 OpenChamber 直接跟 latest：解除它的 Hold，两个未修回归改为"已知并接受"（#6131 问答表单、#6084 git 探测风暴） |
| [BD-002](bd/BD-002.md)（r2） | 2026-11-03 | 2.2.5 | **2.6.0（fork 构建）** | 0.49.34 | 1.6.2 | 1.64.1 | `superseded by BD-003` | ✅ 已同步（2026-11-04） |
| [BD-003](bd/BD-003.md) | 2026-11-09 | **2.2.6** | **2.7.0（fork 构建）** | **0.49.43** | 1.6.2 | **1.65.0** | `superseded by BD-003 (r1)` | ⏳ 待同步 | 一次跳到当时全部 latest：两个旧 Hold（#838、#6131）均解除；fork 补丁零冲突 rebase 到 v2.7.0 |
| [BD-003](bd/BD-003.md)（r1） | 2026-11-09 | 2.2.6 | **2.7.0（fork 构建，第 2 个补丁）** | 0.49.43 | 1.6.2 | 1.65.0 | `superseded by BD-004` | ⏳ R2 已上传（2.7.0 / `22ec02bd…`）；下游 `init.sh` 待改 | 版本矩阵不变，只换 fork 产物：新增 `fix(ui-blocks): write root last in the guidance and its examples`（3fdff97fc），tarball sha256 `22ec02bd…` |
| [BD-004](bd/BD-004.md) | 2026-11-09 | 2.2.6 | 2.7.0（fork 构建，第 2 个补丁） | 0.49.43 | 1.6.2 | 1.65.0 | `superseded by BD-005` | ✅ 已同步（2026-11-10，`0ca1796`） | 只新增 L1 工具 `@larksuite/cli@1.0.99`（L0 组合沿用 BD-003 r1）；读 docx/wiki 实测通过后才冻结，凭证目录软链到卷，重部署免重登 |
| [BD-005](bd/BD-005.md) | 2026-11-27 | 2.4.2 | 2.8.0（官方 npm） | 0.49.85 | 1.6.4 | 1.65.1 | `superseded by BD-006` | 未同步 | 移除 OpenChamber 自维护构建；同时升级 pnpm、KasmVNC 和 Bookworm digest。06:58 UTC 首发因 KasmVNC 资产名 404 失败，`981acd2` 修正后 07:0x 部署成功 |
| [BD-006](bd/BD-006.md) | 2026-12-01 | **2.4.3** | 2.8.0（官方 npm，保持） | **0.49.93** | **1.6.7** | 1.65.1 | `superseded by BD-006 (r1)` | 未同步 | magic-context 修掉 OpenCode 2.3/2.4 请求超窗、`MC-S06` 后每轮被拒、历史缩短后消息漏发、网关 413 后十分钟 `Aborted`；OpenChamber 因 #7706 留在 2.8.0 |
| [BD-006](bd/BD-006.md)（r1） | 2026-12-03 | 2.4.3 | 2.8.0（官方 npm，保持） | 0.49.93 | 1.6.7 | 1.65.1 | `superseded by BD-006 (r2)` | 待构建部署（代码已并入下游镜像源码 `7574851`） | 版本矩阵不变，新增**构建期 OpenChamber 提示词补丁**：把「工作方向必须原生 ui」改成交给 `decide` 选载体；三处字面量替换，幂等，上游改措辞时跳过并告警、不中断构建与启动 |
| [BD-006](bd/BD-006.md)（r2） | 2026-12-03 | 2.4.3 | 2.8.0（官方 npm，保持） | 0.49.93 | 1.6.7 | 1.65.1 | `superseded by BD-007` | 代码已并入下游镜像源码（`3aed4b3`），待构建部署 | 版本矩阵不变，新增 `/ctx-clean` 命令 + `ctx-flush` 辅助脚本：agent 标记后同一轮立即 flush，省掉手动 `/ctx-flush`；`/ctx-reduce` 保持原样（只标记），避免模型例行清理被强制 flush；r1 的提示词补丁继续生效 |
| [BD-007](bd/BD-007.md) | 2026-12-01 | 2.4.3 | 2.8.0（官方 npm，Hold） | 0.49.93 | 1.6.7 | 1.65.1 | `superseded by BD-008` | 未同步 | 浏览器层换成无头 Chrome for Testing（playwright 自带，`--headless=new`，CDP only），移除 KasmVNC / Debian chromium / fluxbox / X 依赖；人肉步骤改为截图或隧道 DevTools |
| [BD-008](bd/BD-008.md) | 2026-12-11 | **2.5.1** | **2.9.1**（官方 npm，Hold 解除） | **0.49.132** | 1.6.7（latest） | **1.66.0**（Chrome 160） | `current` | 未同步 | 一次性升到最新：2.9.1 修掉 2.9.0 的发送滚动（#8219 行为）；MC 0.49.95→0.49.132 修网关 413 重试、instruction notice 累积、摘要/索引/重载卡全服务器会话；OpenCode 2.5.x 远程 MCP 跨目录共享连接；playwright 1.66 换 Chrome 160 |

> 「下游同步」= 同一组锁点已落到下游开发容器（顺序与核对项见[手册 §9](README.md)）。没打勾说明该 BD 只在 railway 生效，两个容器行为会不一致。

## 活跃 Hold（刻意不升级）

以下为**现网 BD-008** 的 Hold。

| 组件 | 暂缓 | 解除条件 |
| --- | --- | --- |
| pnpm | `12.29.0`：只服务飞书桥的 lockfile 安装，收益低于一次镜像验证 | 飞书桥 lockfile 需要新特性时 |
| lark-cli | `1.0.100`：文档创建/更新失败的报告尚未排除（[#2935](https://github.com/larksuite/cli/issues/2935)）；凭证刷新也有待核对（[#2936](https://github.com/larksuite/cli/issues/2936)） | 新版在隔离授权下通过文档读写及暂时网络失败后的续期 |
| ttyd | `1.7.7`：可选 Web 终端存在崩溃报告（[#1546](https://github.com/tsl0922/ttyd/issues/1546)）；保留旧 pin 不等于断言旧版不受影响 | 官方稳定版修复并验证鉴权及终端连接 |

OpenChamber 的 Hold（`2.8.1`/`2.8.2` 长跑后 `/health` 阻塞，[#7706](https://github.com/openchamber/openchamber/issues/7706)）在 BD-008 解除：2.9.1 的 libc 探测已带缓存，且 2.8.0 本身没有这段探测代码。

上一条（magic-context 停在 `0.49.34`、不升 `0.49.35`）已解除：其阻断项 [#838](https://github.com/cortexkit/magic-context/issues/838)（host fold 给无历史子会话写空摘要，OpenCode 2.2 每轮被 `Schema validation failed` 拒绝）于 2026-11-06 关闭，BD-003 直接取 `0.49.43`，并拿回 host fold 的长会话提速（25k 消息会话实测 1.3–2.0s → 0.33–0.49s/step）。[#834](https://github.com/cortexkit/magic-context/issues/834)（每 pass 复制全量历史 2–3 次）仍 open，但已不阻断升级。

> **BD-002 起接受的取舍**：OpenChamber 的侧栏 Tree/List 切换在 2.5.2 被上游**故意**移除（[#5669](https://github.com/openchamber/openchamber/issues/5669)），而 2.5.1 装不上 opencode 2.2，所以升级 opencode 就必须接受"works"式侧栏。BD-002 r1 起跑 2.6.0，它的自定义 sections（可按项目分组、可按 `kind=worktree` 过滤）就是这条取舍的替代方案；此外还有**钉住 worktree**与**按分支命名 worktree**。r2 起镜像装的是**本仓库 fork 的 2.6.0 构建**：2.6.0 源码 + `sidebarGroupRootWorktrees`（worktree 分组开关，默认开），因此不再依赖 sections 绕开混排。

> **r1 的取舍由谁定**：2.6.0 的两个未修回归（#6131、#6084）在 r0 时被写进 Hold；r1 由 owner 判断"BD 可回退、新 UI 值得"，解除 Hold 并改为"已知并接受"（记录在 `BD-002.md`）。这不是规则失效——规则仍是默认，override 必须落到 BD 文档里留痕。

## 观察项（下个 BD 必看）

| 组件 | 观察什么 |
| --- | --- |
| OpenChamber | #6084（主进程 ~3 git/s）是否修（2.7.0 仍 open，盯 `pids.current`）；上游 #5669（Tree 视图）是否重开或给出分组方案，届时可评估丢弃 fork 补丁；`MINIMUM_OPENCODE_VERSION` 是否再次抬升（2.7.0 仍是 2.2.4）；2.7.x 新增的 `sherpa-onnx-node` / `7zip-bin` 对镜像体积与常驻内存的实际影响；**r1 的三处提示词是否还在原文件里**（升级后看启动日志 `[decide-patch]`，若 rc=3 需按新版文案更新 `scripts/patch-openchamber-decide.cjs`） |
| magic-context | #834（每 pass 全量复制）是否修；0.50 线何时出现；host fold 重新开启后长会话与**子会话**是否稳定（#838 的触发路径，本 BD 观察期的重点） |
| opencode | 2.2.x 的 patch 密度与同版本回归 issue；`@opencode/ai` / OpenTUI 的 breaking 是否波及我们的本地插件（`sysinfo`、`session-search`）；2.2.6 的 MCP `pool: true` 是否值得为内网网关开启 |
| codegraph / playwright | 两者当前都是 latest；codegraph 1.6.2 自 10-03 未动，留意上游发布节奏 |
| lark-cli | 1.0.99 之后的发布节奏（1.0.9x 间隔 5~22 天）；`skills read` 的内嵌副本与本机烤入的三个 skill 是否开始漂；上游是否出现「读文档」路径上的回归（`docs +fetch` 是核心用法，优先测它）；DPoP 若默认改为 `required`，需要在容器里确认密钥文件仍可解锁 |
