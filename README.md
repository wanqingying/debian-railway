# Debian-Railway Dev Container

基于 `debian:bookworm-slim` 的远程开发容器，部署在 Railway 上，通过 **VS Code Remote-SSH** 连接使用。

- 🐧 Debian Bookworm Slim
- 🔒 SSH 访问（VS Code Remote-SSH 主入口）+ ttyd 网页终端（可选兜底）
- 🤖 **opencode** AI 编程助手 + **OpenChamber** Web UI（自动托管 opencode，开机自启）
- 📦 Node.js 24 + build-essential + git + python3
- 💻 neofetch

## 功能

- **SSH + Remote-SSH**：在 VS Code 装 `Remote - SSH` 扩展，连接到 Railway 暴露的端口即获得完整 IDE 体验（IntelliSense / 端口转发 / 多终端）。
- **OpenChamber（Web UI）**：运行 `openchamber serve`，**自动托管并启动内置的 `opencode serve`**（不再单独启动 opencode），提供网页聊天、会话管理、diff review、远程访问等完整工作台。带 basic auth（opencode 侧）与 UI 密码。
- **ttyd 网页终端（可选）**：作为无客户端时的兜底，在独立端口提供网页 shell。
- **持久化**：opencode 的配置、会话、数据库、账号及 magic-context 记忆，以及 OpenChamber 的设置/项目/主题，全部落到挂载卷 `/workspace/.opencode`，重启后保留。

## OpenChamber / opencode 访问

**OpenChamber**（`openchamber serve`）监听 `3001`（可 `OPENCHAMBER_PORT` 覆盖），默认绑定 `0.0.0.0`，UI 密码取 `OPENCHAMBER_UI_PASSWORD`（缺省回退 `OPENCODE_SERVER_PASSWORD`，默认 `qingying`）。

**opencode** 由 OpenChamber 自动托管启动（监听 `OPENCODE_PORT`，默认 `4096`，绑定 `127.0.0.1`），HTTP basic auth：

- 用户：`opencode`（`OPENCODE_SERVER_USERNAME` 覆盖）
- 密码：`qingying`（`OPENCODE_SERVER_PASSWORD` 覆盖）

Railway 一个 service 默认只暴露一个公开端口（给 SSH）。要访问 OpenChamber，需在 **Service → Settings → Networking → TCP proxy** 额外添加一个公开端口，映射到容器端口 `3001`，然后用 `https://<该域名>.up.railway.app` 访问 Web UI。opencode（4096）由 OpenChamber 内部代理访问，无需单独暴露。

### 配置来源

`opencode-config/` 存放从本机全局配置复制的**非敏感**配置（`opencode.jsonc`、`AGENTS.md`、`skills/`、`plugins/`、`cortexkit/magic-context.jsonc` 等），构建时打包进镜像，首次启动复制到挂载卷 `$XDG_CONFIG_HOME`（`/workspace/.opencode/config`）。

> ⚠️ **敏感凭据不打包**：API key（`auth.json` / `account.json`）和会话数据库（`opencode.db`）不进入镜像或仓库。容器里需通过环境变量（provider key）或 `opencode auth login` 提供凭据。

### 版本组合（OpenCode 2 + OpenChamber 2 + magic-context）

镜像内三个组件都使用**上游官方发布包**并锁定版本。候选版本与暂缓升级项见 [BD 索引](versions/BD-INDEX.md)。

| 组件          | 包                                  | 版本                                                                                                           |
| ------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| OpenChamber   | `@openchamber/web` | `2.9.1` |
| OpenCode      | `@opencode/cli` | `2.5.1` |
| magic-context | `@cortexkit/opencode-magic-context` | `0.49.132` |

BD-005 起不再使用自维护的 OpenChamber 构建（BD-008 起用官方 2.9.1）。侧栏 worktree 分组采用上游行为；UI Blocks 的「工作方向用哪种交互」提示词由 BD-006 r1 的一处构建期补丁（`scripts/patch-openchamber-decide.cjs`）改为跟随 `decide` skill 选载体，其余提示词不动。Dockerfile 和启动补装直接安装同一个官方 npm 版本。

几点须知：

- **不要装 v1 的 `opencode-ai`**：OpenChamber 2.x 只驱动 OpenCode 2.x，装 v1 会在日志里报 `Configured OpenCode binary not found` 并降级为「无 agent」模式（Web UI 能开，但发消息无响应）。
- **`opencode.jsonc` 用 v2 原生结构**：`providers`（`package`/`settings`/`modelID`/`capabilities`）、`permissions`、`plugins`、`update`、`mcp.servers`、`agents.title|summary`。OpenCode 2 仍*接受* v1 键（`provider` 的 `npm`/`options`/`id`、`plugin`、`permission`、`autoupdate`、`mcp.<name>`），但**别把已退役的键加回来**（模型上的 `release_date`/`reasoning`/`attachment`/`temperature`/`status`/`experimental`、顶层 `server`/`logLevel`/`subagent_depth`/`compaction.prune`/`tail_turns`、`experimental.batch_tool` 等）：v2 每次解析配置都会逐键重新诊断，会刷爆日志并吃满 CPU。
- **同步锁点**：`Dockerfile` 是镜像版本真值；`scripts/install-tools.sh` 仅在二进制缺失时补装，两处一起改。magic-context 的 `plugins` 和 `entrypoint.sh` 的 `MC_PLUGIN_CACHE_SPEC` 也要一起改，并用对应 tag 的 schema 验证配置。
- **选版和回滚**：见 [BD 手册](versions/README.md)。稳定版也要过兼容门禁；遇到影响日常使用的未修重大问题，见 [Hold 表](versions/BD-INDEX.md#活跃-hold刻意不升级)。
- **指令文件只用 `AGENTS.md`**：OpenCode 2 读 `AGENTS.md`，**不再加载 `CLAUDE.md`**（故 `opencode-config/` 中不含 `CLAUDE.md`）。
- **会话库自动迁移**：v1 的 `opencode.db`（含 `message`/`part` 表）会被 magic-context 判定为 `expected v2, found v1` 并拒绝访问，导致每轮对话静默中断。`entrypoint.sh` 启动时自动检测并把 v1 库改名为 `opencode.db.v1-backup-<时间戳>`（只保留最近一份），让 v2 重建新库。旧会话在 UI 中不再可见，但数据保留在备份文件里。

### 如何调用 skill（重要）

OpenChamber **2.0.1** 起，下面三种写法都会走原生 `POST /api/session/{id}/prompt`，把 skill 正文完整注入上下文：

- **顶格**：`/req-to-ship 处理这个需求`
- **句中提及**：`请用 /req-to-ship 处理这个需求：…`
- **斜杠前留一个空格**：`␣/req-to-ship 处理这个需求`（`␣` 是一个半角空格）

> 2.0.0 的 bug：它把「首字符是 `/`」的消息一律丢给 `POST /api/session/{id}/command`，而 OpenCode 2 的该端点只解析**命令**注册表 —— skill 和命令是两个互不相通的注册表，所以顶格写 skill 名必然报 `Command not found: <skill>`（上游 issue #3877）。2.0.1 改为识别 skill 后按 prompt 发送（PR #3895 / commit `61e6535`，另见 `7f01569`）。
>
> ⚠️ **不要**为此在 `opencode-config/opencode/commands/` 下加同名「桥接命令」：选择逻辑是「同名 command 优先于 skill」，桥接命令会**永久遮蔽**原生 skill 通道。

### 更新 OpenChamber

- **Web UI 里的「立即更新」**只修改当前容器，会跳过 BD 的版本门禁；下次部署恢复 Dockerfile 中锁定的官方版本。已有 Hold 时不要用它跟随 `latest`。
- **重新部署**（长期一致）：`/usr` 是临时文件系统，就地更新会在下次 `railway up` 时被重装一遍。**升级请改仓库里的 pin 后 `railway up`**（OpenChamber 就是换掉 `vendor/` 里的 tarball），而不是在容器里就地装。

### 飞书 / Lark CLI（lark-cli）

镜像里钉了官方的 [`@larksuite/cli`](https://github.com/larksuite/cli) `1.0.99`（BD-004），Agent 可以直接读写飞书文档、发消息、操作多维表格/日历/任务。授权状态、常用命令、凭证落盘方式与排错见 [docs/lark-cli.md](docs/lark-cli.md)。

## 文档

- **版本锁定（BD）**：[versions/README.md](versions/README.md) — 这套环境所有开源组件的版本锁定手册（需锁定清单、如何判定"最新稳定版"、更新/跟车/回滚流程、验证清单、已知陷阱）；当前生效版本与刻意不升级项见 [versions/BD-INDEX.md](versions/BD-INDEX.md)，逐 BD 的取舍记录在 [versions/bd/](versions/bd/)。
- **Railway CLI 完整参考**：[docs/railway-cli.md](docs/railway-cli.md) — 整理自 [Railway 官方 CLI 文档](https://docs.railway.com/cli)，覆盖安装、认证、全局选项及全部命令的详细用法（版本 5.41.2）。
- **容器内无头浏览器（CDP）**：[docs/interactive-browser.md](docs/interactive-browser.md) — 镜像内烤入 Chrome for Testing，以 `--headless=new` 常驻、CDP 只在 `127.0.0.1:9222`，profile 在卷上；agent 用 `pw`/`connectOverCDP`，需要人扫码时把截图发到对话或走 SSH 隧道开 DevTools 前端。无 X、无 VNC。含启动、配置、人类步骤、排错与验证清单。
- **工作区（worktree）固定落盘**：[docs/worktrees.md](docs/worktrees.md) — worktree 就是会话的工作目录，所以必须建在卷上的 `/workspace/worktrees`：`wt` 封装（`new/list/remove/prune`，拒绝 `/workspace` 之外的根）、OpenChamber「新建 worktree」走同一目录的机制，以及目录被重部署删掉后如何把会话接回来。
- **浏览器方案选型记录**：[docs/container-browser-gui.md](docs/container-browser-gui.md) — 各方案（自建 HTML5 桌面 / 无头 CDP 投屏 / 云浏览器 / ssh -X）的对比与决策依据。
- **把工具链烘进镜像（改造本项目的计划）**：[docs/image-baking.md](docs/image-baking.md) — 来自 devcontainer 的一次真实迁移：运行时安装为什么会静默失败（镜像源 <1KB/s、发行版编译的浏览器需要更新的基础库）、由此得出的 7 条规则，以及**把本项目 `install-tools.sh` 的工作搬进 Dockerfile 的分步计划**（§4）。动 Dockerfile 的安装层之前先读它。
- **Agent 联网 / 登录态取数**：[docs/agent-web-access.md](docs/agent-web-access.md) — 适配器 CLI（`opencli` 走 `OPENCLI_CDP_ENDPOINT`、Agent-Reach）与 Playwright/CDP 两条路的实测对比、把浏览器登录态交给 CLI 的凭证桥，以及 OpenCLI `reddit search` 不分页的上游缺口与本地补丁。
- **Reddit 取数迁移指南**：[docs/reddit-data-access.md](docs/reddit-data-access.md) — 把"第三方 API 抓 Reddit"迁到"驱动登录态浏览器（CDP）"的独立文档：操作步骤、踩坑、实测数据结论与迁移清单。
- **MC百科 模组数据**：[docs/mcmod-stats.md](docs/mcmod-stats.md)（取数与排序运行手册：`scripts/mcmod/scrape.mjs` / `rank.mjs`，驱动容器内可见浏览器、后台运行 + `runs` 进度表、DOM 配方、"需登录"结论、踩坑、以及「最值得玩」排序算法的完整定义与依据）· [docs/mcmod-db.md](docs/mcmod-db.md)（数据集结构：`data/mcmod.db` 的 DDL、逐列注释与查询示例）。
- **模型指纹归因（ModelTrace）**：[docs/modeltrace/](docs/modeltrace/README.md) — 用"无语义整数分布"判断 API 背后到底是哪个模型：原理、完整评测运行手册、实测结论（含"同一个模型换渠道"的量化代价）、踩坑清单，以及本次采集的 **DeepSeek-V4.1-Flash 官方指纹库**（36 条回答 + 单模型库 + 19 模型统一库）与可复用脚本。

## Railway 配置

### 环境变量

| 变量                       | 必填 | 默认值                      | 说明                                                                                                                                              |
| -------------------------- | ---- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                     | 是   | —                           | Railway 自动注入的公开端口，SSH 监听该端口                                                                                                        |
| `SSH_PORT`                 | 否   | `$PORT`                     | SSH 监听端口，显式设置时优先于 `PORT`                                                                                                             |
| `SSH_PUBLIC_KEY`           | 推荐 | —                           | SSH 公钥，写入 `/root/.ssh/authorized_keys`，实现免密登录；重启不丢                                                                               |
| `PASSWORD`                 | 否   | —                           | root 登录密码（密钥之外的第二通道兜底）                                                                                                           |
| `USERNAME`                 | 否   | `root`                      | ttyd 网页终端的登录用户名                                                                                                                         |
| `TTYD_PORT`                | 否   | —                           | 设置后启动 ttyd 网页终端，监听该端口                                                                                                              |
| `OPENCODE_PORT`            | 否   | `4096`                      | opencode serve 监听端口（由 OpenChamber 托管启动）                                                                                                |
| `OPENCODE_SERVER_USERNAME` | 否   | `opencode`                  | opencode HTTP basic auth 用户名                                                                                                                   |
| `OPENCODE_SERVER_PASSWORD` | 否   | `qingying`                  | opencode HTTP basic auth 密码                                                                                                                     |
| `OPENCHAMBER_PORT`         | 否   | `3001`                      | OpenChamber Web UI 监听端口                                                                                                                       |
| `OPENCHAMBER_UI_PASSWORD`  | 否   | `$OPENCODE_SERVER_PASSWORD` | OpenChamber Web UI 密码（缺省回退 opencode 密码）                                                                                                 |
| `GIT_USER_NAME`            | 否   | —                           | git 全局身份（`git commit` 署名用），启动时写入卷上 git config                                                                                    |
| `GIT_USER_EMAIL`           | 否   | —                           | git 全局邮箱（`git commit` 署名用），启动时写入卷上 git config                                                                                    |
| `GITHUB_TOKEN`             | 否   | —                           | GitHub PAT，写入卷上 git credential store，HTTPS clone/push 免交互                                                                                |
| `GITHUB_HOST`              | 否   | `github.com`                | 配合 `GITHUB_TOKEN` 使用（如企业版 GitHub 自定义域名）                                                                                            |
| `DOPPLER_TOKEN`            | 否   | —                           | Doppler Service/Personal token，启动时自动 `doppler configure set`                                                                                |
| `NEON_API_KEY`             | 否   | —                           | Neon CLI（neonctl）原生认证，无需登录步骤                                                                                                         |
| `EMBEDDING_API_KEY`        | 否   | —                           | magic-context embedding（text-embedding-3-small）API key                                                                                          |
| `COMMANDCODE_API_KEY`      | 推荐 | —                           | Command Code Provider API key（GOAT/Pro/Max 套餐额度），opencode 默认模型走此 provider（deepseek-v4.1-flash）；也可在容器内 `/connect` 交互式填入 |
| `ANTHROPIC_API_KEY`        | 否   | —                           | 如需调用 Claude 系列模型时设置；也可在容器内 `opencode auth login` 替代                                                                           |

> 说明：`SSH_PUBLIC_KEY` 通过 entrypoint 每次启动注入，即使 Railway 没有挂持久卷也能保证密钥存在。强烈建议设置，否则只能用密码登录。

> 说明：`XDG_DATA_HOME`/`XDG_CONFIG_HOME` 固定指向 `/workspace/.opencode/*`，将 opencode 与 magic-context 状态持久化到挂载卷；`OPENCHAMBER_DATA_DIR` 固定指向 `/workspace/.opencode/config/openchamber`，将 OpenChamber 自身的设置（`settings.json`/`preferences.json`）、项目配置、主题、托管 chats 同样持久化（OpenChamber 默认写在会被清空的 `/root/.config/openchamber`，且不读取 `XDG_CONFIG_HOME`）。entrypoint 会把 `~/.config/openchamber` 软链到该目录，使少数硬编码默认路径的辅助写入（托管进程记录、遥测 install id）也一并持久化。请为项目挂载 **Railway Volume** 到 `/workspace`。

### 环境变量注入方式与原则

所有需要**从外部注入**的变量（上表）都通过 **Railway → Service → Variables** 配置，entrypoint/install-tools 在启动时读取并落盘。关键原则：

- **敏感凭据不进镜像也不进仓库**：token/key（`GITHUB_TOKEN`、`DOPPLER_TOKEN`、`NEON_API_KEY`、`EMBEDDING_API_KEY`、LLM key）只在 Railway 变量里，运行时注入。`auth.json`/`account.json`/`opencode.db` 被 `opencode-config/` 与 `.railwayignore` 排除。
- **仅用「当前生效」变量**：如 `SSH_PORT` 未设则回退 `PORT`；`OPENCODE_PORT` 未设则 4096；`DOPPLER_TOKEN`/`NEON_API_KEY` 未设则跳过对应 CLI 配置（登录后可手动补）。
- **Railway 自动注入的变量无需你设置**：`PORT`（公开端口）、`RAILWAY_TCP_*`（代理端口）、`RAILWAY_ENVIRONMENT`、`RAILWAY_SERVICE_NAME` 等由平台自动提供。

### 端口

Railway 一个 service 默认只暴露一个公开端口（`$PORT`）。本项目：

- **SSH（主入口）** 监听 `$PORT`（或 `SSH_PORT`）—— 直接使用 Railway 默认公开端口即可。客户端 `~/.ssh/config` 的 `Port` 必须填 Railway 的**公开端口**，若它不是 `22` 请相应修改。
- **OpenChamber** 监听 `OPENCHAMBER_PORT`（默认 `3001`）—— 需在 `Settings → Networking` 额外添加一个公开端口（TCP proxy）映射到 `3001`，访问 Web UI。
- **opencode** 由 OpenChamber 托管启动，监听 `OPENCODE_PORT`（默认 `4096`），绑定 `127.0.0.1`，经 OpenChamber 内部代理访问，无需单独暴露公网端口。
- **ttyd（可选）** 监听 `$TTYD_PORT` —— 若需要网页终端，同样额外添加公开端口。

### 连接 VS Code

1. 生成/获取本地 SSH 公钥：`cat ~/.ssh/id_ed25519.pub`，填到 `SSH_PUBLIC_KEY`。
2. 在本地 `~/.ssh/config` 添加（`HostName` 换成你的 Railway 域名）：

```sshconfig
Host debian-dev
    HostName <your-railway-domain>.up.railway.app
    Port 22
    User root
    IdentityFile ~/.ssh/id_ed25519
    StrictHostKeyChecking no
    UserKnownHostsFile /dev/null
```

3. VS Code 安装 `Remote - SSH` 扩展 → `Connect to Host: debian-dev`。

> 注意：Railway 公开域名走 TCP 代理，SSH 可直连；但容器每次部署/重启文件系统是临时的，代码和包请挂 **Railway Volume** 持久化，或使用 git。

## Railway CLI 登录与部署

> 容器 root 文件系统每次重启会被清空，因此 **railway CLI 和登录会话都不持久**，每次需重新安装并登录。

### 1. 安装 CLI

```bash
npm i -g --allow-scripts=@railway/cli @railway/cli
```

> `@railway/cli` 有 postinstall 脚本，需加 `--allow-scripts=@railway/cli`。

### 2. 登录

容器内没有浏览器，用 device-code 流程：

```bash
railway login --browserless
```

它会打印一个 URL 和 8 位配对码，在任意设备浏览器打开并输入即可。**注意**：CLI 会阻塞等待授权回调，必须放到后台跑，否则易被误杀：

```bash
nohup railway login --browserless > /tmp/railway-login.log 2>&1 &
# 查看 /tmp/railway-login.log 里的 URL + 配对码，授权完成后日志出现 "Signed in as ..."
```

验证：`railway whoami` / `railway status`（项目须已链接；`status` 显示项目、环境、service、volume）。

### 2b. Token 登录（免浏览器，适合自动/CI）

CLI 通过环境变量读取 token，**注意区分变量名**（接错会报 `Unauthorized` / `Invalid RAILWAY_TOKEN`）：

| 变量                | 类型                             | 适用                            |
| ------------------- | -------------------------------- | ------------------------------- |
| `RAILWAY_API_TOKEN` | 账户级（账户设置 > Tokens 生成） | `whoami`、`up`、多项目管理      |
| `RAILWAY_TOKEN`     | 项目级（Dashboard 按项目生成）   | 单项目内 `up`/`redeploy`/`logs` |

```bash
RAILWAY_API_TOKEN="$RW_TOKEN" railway whoami     # 验证 token 有效（返回 Logged in as ...）
RAILWAY_API_TOKEN="$RW_TOKEN" railway up -d      # 部署
RAILWAY_TOKEN=<project-token> railway up -d      # 项目级 token
```

> 容器环境里已有的 `RW_TOKEN` 是账户级 token：直接用 `RAILWAY_API_TOKEN="$RW_TOKEN"` 即可，无需交互登录。CLI 不会读取名为 `RW_TOKEN` 的变量本身。

### 3. 部署

```bash
railway up -d      # -d 分离模式：上传后即返回，不阻塞构建
railway deployment list     # 查看构建/部署状态（BUILDING → DEPLOYING → SUCCESS）
railway logs --deployment   # 跟踪当前部署日志
```

> 项目 token 方式（`RAILWAY_TOKEN=xxx railway up`）是 CI 用的替代路径；交互式开发时 `login --browserless` 更可靠。

## 本地构建/测试

```bash
docker build -t debian-dev .
docker run --rm -p 22:22 -p 3001:3001 -p 4096:4096 \
  -v /tmp/ws:/workspace \
  -e SSH_PUBLIC_KEY="$(cat ~/.ssh/id_ed25519.pub)" \
  -e PORT=22 \
  debian-dev
```

> `-v /tmp/ws:/workspace` 模拟 Railway 挂载卷，使 opencode 状态在容器重启间持久化。
