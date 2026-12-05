# Windows 10：重启后启动本地 agent 栈

适用场景：电脑重启 / 注销后 `http://127.0.0.1:3000` 打不开，或 `openchamber status` 显示
`stopped`。本机是 **原生 Windows 进程**（fnm 管理的 Node + npm 全局包），**不经过 Docker**；
仓库里的 `Dockerfile` 只用于 Railway 部署，本地不要用它启动。

本文只覆盖「把已经在用的服务重新拉起来」。首次安装、版本升级、配置同步见
[`win10-setup.md`](./win10-setup.md) 和 [`platform/win10/setup.ps1`](../platform/win10/setup.ps1)。

## 最短路径

新开一个 PowerShell 终端（5.1 / 7 均可；必须是新终端：`fnm` 的 PATH 和 `.env` 里的 key 由
profile 注入，旧终端不会自动刷新）。

```powershell
cd E:\code\github\debian-railway
powershell -ExecutionPolicy Bypass -File platform\win10\start.ps1
```

`start.ps1` 一次做完：把 `.env` 载入当前进程 → 起 OpenChamber（3000，内含托管的 opencode）→
按需起 9222 的调试 Chrome → 等 `/health` 通过并逐项报告。幂等，重复跑只会报告"已在运行"。

不想用脚本时的手动等价三步：

```powershell
openchamber status      # 先确认是 stopped
openchamber serve       # 默认 daemon 模式，监听 127.0.0.1:3000
openchamber status      # 应显示 port 3000 + 1 running runtime(s)
```

然后浏览器打开 <http://127.0.0.1:3000/>。

`serve` 会自己拉起一个托管的 `opencode`（`opencode serve --stdio`，端口是动态分配的，
不要写死）。首次启动后 `status` 里出现 `mode: daemon; password: no` 是正常的——本机没有给
Web UI 设密码。

## 验证

```powershell
(Invoke-WebRequest http://127.0.0.1:3000/health -UseBasicParsing).Content |
    ConvertFrom-Json |
    Select-Object status, openCodeRunning, isOpenCodeReady, openCodePort
```

期望：

```
status            ok
openCodeRunning   True
isOpenCodeReady   True
openCodePort      <动态端口，如 60500>
```

`status` 为 `ok` 且两个布尔值都是 `True` 才算启动完成；只看 `openchamber status` 显示 running
不够，`opencode` 可能还没连上。

也可以查看日志确认没有报错：

```powershell
openchamber logs -p 3000
```

正常日志里会有 `OpenChamber server listening on 127.0.0.1:3000`、
`Detected OpenCode port <port>` 和 `[PushWatcher] connected`。

## 常用命令

| 目的 | 命令 |
|---|---|
| 看状态 / 端口 / PID | `openchamber status` |
| 启动（daemon，默认 3000） | `openchamber serve` |
| 重启（改完 `.env` 或配置后） | `openchamber restart` |
| 停止 | `openchamber stop` |
| 跟随日志 | `openchamber logs -p 3000` |
| 换端口启动 | `openchamber serve -p 3001` |
| 列出项目 / 当前项目 | `openchamber projects` |
| 检查版本 | `opencode --version`、`openchamber --version` |

当前版本固定：`@opencode/cli` 2.4.3、`@openchamber/web` 2.8.0、Node v24.22.2（fnm），见
`versions/BD-INDEX.md` 的 BD-007。不要用 `npm i -g` 随手升级，版本由
`platform/win10/setup.ps1` 的 BD pin 决定。

## 启动前检查（可选）

只有在怀疑安装被破坏、或刚升级过 Node 时才需要：

```powershell
cd E:\code\github\debian-railway
powershell -ExecutionPolicy Bypass -File platform\win10\verify.ps1
```

正常输出里除项目级的 `godot-ai mcp entry`（未安装时为 FAIL，与本栈启动无关）外，其余应为
`PASS`；退出码非 0 时按具体 `FAIL` 行处理。若在**没有加载 profile 的 shell** 里跑，会误报
`node` / `opencode` / `openchamber` 找不到——那是 PATH 没注入，不是没装，换普通终端再跑。

## 分支

服务本身与分支无关，`win10-compat` 上直接启动即可。只有要改仓库代码时才需要确认：

```powershell
git -C E:\code\github\debian-railway status -sb
git -C E:\code\github\debian-railway checkout win10-compat
```

`main` 是 Linux/Railway 容器版本；Windows 本地运行请保持在 `win10-compat`。

## 开机自启（当前关闭）

```powershell
openchamber startup status   # 目前为 startup disabled
```

要免掉每次重启手动执行，在**普通终端**（profile 已加载、`.env` 已注入）里执行：

```powershell
openchamber startup enable
openchamber startup status
```

`startup enable` 默认会保存**当前环境快照**（`--no-env-snapshot` 可关闭），所以务必在新终端里
执行，否则快照里可能缺少 `EMBEDDING_API_KEY` / `A6API_API_KEY`。之后如果改了
`%USERPROFILE%\.config\opencode\.env`，要么重新执行一次 `openchamber startup enable`，要么从
新终端 `openchamber restart`，否则旧进程拿不到新值。

## 没有 profile 的 shell

Copilot 工具、计划任务、`powershell -NoProfile` 这类环境不会执行 profile，`openchamber`
不在 PATH 且 `.env` 未加载。用下面这段自包含启动（`aliases\default` 是 fnm 的 junction，
指向当前默认 Node，不需要写死版本号）：

```powershell
$inst = "$env:APPDATA\fnm\aliases\default"
$env:PATH = "$inst;$env:PATH"
Get-Content "$env:USERPROFILE\.config\opencode\.env" | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim(), 'Process')
    }
}
Set-Location E:\code\github\debian-railway
& "$inst\openchamber.cmd" serve
```

## 关键路径

| 内容 | 路径 |
|---|---|
| Web UI | <http://127.0.0.1:3000/> |
| 健康检查 | <http://127.0.0.1:3000/health> |
| OpenChamber 配置 / 数据 | `%USERPROFILE%\.config\openchamber\` |
| OpenChamber 日志 | `%USERPROFILE%\.config\openchamber\logs\openchamber-3000.log` |
| opencode 配置 | `%USERPROFILE%\.config\opencode\opencode.jsonc` |
| 密钥（进程环境） | `%USERPROFILE%\.config\opencode\.env` |
| opencode 数据 | `%USERPROFILE%\.local\share\opencode\` |
| 全局 CLI | `%APPDATA%\fnm\aliases\default\` |

## 排障

| 现象 | 原因 | 处理 |
|---|---|---|
| `openchamber` 不是命令 | 当前 shell 没加载 fnm profile | 开新终端；或用上面「没有 profile 的 shell」那段 |
| `status` 显示 `stopped`，浏览器打不开 | 重启后没有自启 | `openchamber serve`；想省事就 `startup enable` |
| `status` running 但 UI 一直转 / 会话不回复 | 托管 `opencode` 没起来 | 看 `/health` 的 `isOpenCodeReady`；`openchamber restart`，再不行看日志 |
| `HTTP 200` 但 `isOpenCodeReady: false` | opencode 启动失败 / 版本不匹配 | `verify.ps1`；按 BD pin 重装 `@opencode/cli@2.4.3` |
| 端口 3000 被占用 | 旧实例残留或其他程序 | `openchamber stop`；或 `openchamber serve -p 3001` |
| 改了 `.env` 但服务看不到新 key | 进程是改之前从旧 shell 启动的 | 新终端里 `openchamber restart` |
| `OPENCHAMBER_UI_PASSWORD is not set` 告警 | 本机没给 UI 设密码 | 正常；需要时 `openchamber serve --ui-password` |
| 升级 Node 后命令全部消失 | npm 全局包装在 Node 版本目录里 | 重跑 `platform\win10\setup.ps1`，`aliases\default` 会跟随默认版本 |
| `verify.ps1` 报密钥缺失 | 当前 shell 是改 `.env` 之前开的 | 开新终端再验；profile 只对新会话生效 |

**不要**用 `docker compose up` / 启动 Docker Desktop 来恢复这个服务；本地栈与容器是两套环境。
托管 `opencode` 也不要手动 kill，统一用 `openchamber stop` / `restart`，否则 OpenChamber 会认为
实例仍在运行。
