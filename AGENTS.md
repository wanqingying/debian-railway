# AGENTS.md

> 全局提示词（编码规范）是 `opencode-config/opencode/AGENTS.md`，启动时同步到卷上 `$XDG_CONFIG_HOME/opencode/AGENTS.md`；本文件是项目提示词。两者同名：改全局规范要动前者，**别在仓库根目录 `cp AGENTS.md /workspace/.opencode/config/opencode/AGENTS.md`** —— 那会把项目提示词覆盖进全局位置（2026-11-14 00:58 实际发生过：改动来自 `ses_e28b18cf` 那个 a6api 会话，它改的是仓库根 `AGENTS.md`，随后沿用「同步到卷上」的旧习惯把这个同名文件推进了全局位置——编码规范整段失效至 03:54，共 2 小时 56 分，期间 6 个会话 235 轮的系统提示词里装的是 60 KB 项目文档）。

**Work directly on `main` by default.** This is a personal project with no other collaborators. Use a separate branch or worktree only when the user explicitly asks for one.

## Project

Debian Bookworm Slim container deployed on Railway as a **remote dev container**. Access:
- **SSH** (primary, for VS Code Remote-SSH) on `$PORT`
- **OpenChamber** web UI (auto-manages an embedded **opencode** server) on `OPENCHAMBER_PORT` (`3001` by default)
- **opencode** headless server (HTTP, basic auth) on `OPENCODE_PORT` (`4096`), managed by OpenChamber, bound to `127.0.0.1`
- **ttyd** web-terminal (optional) on `$TTYD_PORT`

No build/test/lint toolchain — the Dockerfile + entrypoint script are the whole app.

## Commands

- Deploy to Railway: `railway up` (after `railway login` / linking). No local build or test step.
- Local build/test (from README):
  ```bash
  docker build -t debian-dev .
  docker run --rm -p 22:22 -p 4096:4096 \
    -v /tmp/ws:/workspace \
    -e SSH_PUBLIC_KEY="$(cat ~/.ssh/id_ed25519.pub)" \
    -e PORT=22 debian-dev
  ```
  (`-v /tmp/ws:/workspace` simulates the Railway volume so opencode state persists.)
- Railway CLI reference: `docs/railway-cli.md` (linked from README). Consult it before running CLI commands instead of guessing flags.

## Architecture

`entrypoint.sh` is the container's `CMD`, run under `tini -s` (PID 1 must reap — see Dockerfile gotchas). It bootstraps the volume, then starts in order: `sshd` → ttyd → `scripts/install-tools.sh` (verify/repair the baked toolchain) → OpenChamber `serve` in **daemon** mode, which spawns its own embedded `opencode serve` (opencode is never started separately) → the headless browser → the Feishu bridge supervisor, and ends with `exec tail -f /dev/null`.

Invariants to know before touching anything:

- **Persistence** is the mounted `/workspace`. `XDG_DATA_HOME`, `XDG_CONFIG_HOME` and `OPENCHAMBER_DATA_DIR` all sit under `/workspace/.opencode/`, and `~/.config/openchamber` and `~/.railway` are symlinked there so writers that hardcode a default path (OpenChamber's managed-process registry, the Railway CLI's OAuth login) persist too. `/root` is ephemeral.
- **Config bootstrap**: `/opt/opencode-config/` is baked into the image and copied over `$XDG_CONFIG_HOME` at start, overwriting any file whose content differs — the image is the source of truth, so a volume edit is lost on redeploy. Layout must mirror the target: `opencode/` subdir for opencode (it reads its global config from the XDG *app* subdir, not the XDG root), `cortexkit/` at the XDG root for magic-context.
- **magic-context owns the window**: `compaction.auto: false` (`opencode.jsonc`) plus `compaction.enabled: true` (`magic-context.jsonc`), both pinned so no upstream default hands the window back to native compaction. The plugin spec is **exact** (`0.49.132`) because opencode caches a resolved spec forever, so an `@latest` entry can serve a stale build. `fail_closed_blocking: true` makes a broken MC block the turn loudly instead of degrading silently.
- **Worktrees live on the volume** (`$WORKTREE_ROOT`, default `/workspace/worktrees`); `wt` refuses any root outside `/workspace`, because a worktree stranded on the root filesystem is deleted by the next redeploy and kills the session that points at it. Runbook: `docs/worktrees.md`.
- **Headless browser**: Chrome for Testing, `--headless=new`, CDP on `127.0.0.1:9222`, profile on the volume; there is no X server, window manager or VNC, so a browser that needs a display is a regression. Drive it with `pw <cmd>`, never `playwright cli open` (it navigates the user's live tab away). Runbook `docs/interactive-browser.md`, self-check `docs/browser-self-check.md`.
- **Feishu bridge**: `scripts/start-feishu-bridge.sh` is only a supervisor; the bridge itself runs from the joops repo on the volume and must hold the single long connection to the app (a second one does not error, it silently steals events).
- **Version pins** live in BD-008: `@openchamber/web@2.9.1`, `@opencode/cli@2.5.1`, magic-context `0.49.132`, codegraph `1.6.7`. OpenChamber needs OpenCode ≥2.2.4; never install the v1 `opencode-ai` package. Diagrams are Mermaid-first: source in `docs/architecture/<system>.mmd`.

OpenCode 2 traps that bite most often:

- **Every model reference must name an enabled provider.** `disabled_providers` is honoured at runtime and OpenChamber writes it from its settings UI, so a top-level `model` or `agents.title`/`agents.summary` on a disabled provider fails with `Model unavailable`. Enabled here: `opencode-go`, `a6api`, `gptge`.
- **No retired v1 keys in `opencode.jsonc`** — each emits a diagnostic on every config/provider/model resolution; a batch of them once made the idle server log ~750 lines/s.
- **`CLAUDE.md` is ignored**; project instructions are `AGENTS.md` only.
- **A v1 session db breaks magic-context** silently (the UI only says "OpenCode interrupted this reply"); `entrypoint.sh` renames it to `opencode.db.v1-backup-<timestamp>`.
- **Discovery paths**: `$XDG_CONFIG_HOME/opencode/{skills,plugins,agents,commands}/` are read, `tools/` is not — a custom tool must be a plugin.

Provider notes (`a6api`, `gptge`, prices, channel quirks), the full upgrade history, and every file's long description: `docs/internals.md`.

## Runtime env vars

`PORT` (SSH), `SSH_PORT`, `SSH_PUBLIC_KEY`, `PASSWORD`, `USERNAME` (ttyd), `TTYD_PORT`, `OPENCHAMBER_PORT` (default 3001), `OPENCHAMBER_UI_PASSWORD` (default `$OPENCODE_SERVER_PASSWORD`), `OPENCHAMBER_DATA_DIR` (baked to `/workspace/.opencode/config/openchamber`; OpenChamber's data/config root on the volume), `OPENCODE_PORT` (default 4096), `OPENCODE_SERVER_USERNAME` (default `opencode`), `OPENCODE_SERVER_PASSWORD` (default `qingying`), `OPENCHAMBER_VERSION`/`OPENCODE_VERSION` (npm-fallback pins, default `2.9.1`/`2.5.1`), `OPENCODE_BINARY` (optional explicit path; defaults to the image-installed CLI), `BROWSER_ENABLE` (default on; `0` disables the interactive browser), `BROWSER_CDP_PORT` (`9222`), `BROWSER_PROFILE_DIR` (`/workspace/.opencode/config/chrome-profile`), `BROWSER_URL`, `BROWSER_LOCALE` (`zh-CN`), `BROWSER_WINDOW_SIZE` (`1600,900`), `PLAYWRIGHT_BROWSERS_PATH` (`/opt/ms-playwright`; where the baked Chrome for Testing lives), `CODEGRAPH_UPGRADE` (default `0`: codegraph is **pinned** at `1.6.7` in the image per BD-008, and the boot keeps that version; set `1` only to deliberately track upstream, which then runs `codegraph upgrade` on every start and falls back to `npm i -g @colbymchenry/codegraph@latest`), `CODEGRAPH_VERSION` (default `1.6.7`; the repair-path pin used when the baked copy is missing), `WORKTREE_ROOT` (default `/workspace/worktrees`; parent directory for every worktree — `wt` refuses any value outside `/workspace`, since the root filesystem is rebuilt on each redeploy and a stranded worktree kills the session that points at it), and the Feishu bridge's own knobs: `FEISHU_APP_SECRET` (the only required secret; the app id is baked into `feishu-bot/src/feishu.ts` — without the secret the supervisor exits quietly), `FEISHU_CHAT_IDS` (optional, comma-separated: narrows which whitelisted chats the bridge answers in; the whitelist itself lives in `feishu-bot/src/whitelist.ts` and no environment variable can widen it), `FEISHU_CHAT_NAME` (send-time guard, must match the target chat exactly), `FEISHU_THREAD_RETENTION_DAYS` (default 7; older report topics answer "expired"), `FEISHU_BRIDGE_ROOT` (default `/workspace/joops/feishu-bot`), `FEISHU_BRIDGE_ENABLE` (`0` disables the bridge entirely), `FEISHU_STATE_DIR` (optional: the tool's shared state — ledger, dedupe, heartbeat, outbox, lock. Default `$XDG_DATA_HOME/feishu-bot/state`, which is **outside any checkout** on purpose: a report sent from `/workspace/joops` and a bridge started from a worktree must read the same ledger; `pnpm where` prints it). Also injected at start: `GIT_USER_NAME`/`GIT_USER_EMAIL` (git identity), `GITHUB_TOKEN`/`GITHUB_HOST` (git credential store), `DOPPLER_TOKEN` (doppler auto-auth), `NEON_API_KEY` (neon CLI), `EMBEDDING_API_KEY` (magic-context embeddings), `COMMANDCODE_API_KEY` (opencode commandcode provider), `A6API_API_KEY` (optional key for the `a6api` reseller provider; normally stored in `auth.json` instead), `A6API_ACCESS_TOKEN` + `A6API_USER_ID` (the a6api **dashboard** system access token and the numeric user id; `scripts/a6api-logs.mjs` needs both — the sk- key only reaches the aggregate `/v1/dashboard/billing/usage`, while per-request rows require `Authorization: Bearer <token>` plus a `New-Api-User: <id>` header that must match, so a missing id answers `dashboard_auth_user_id_missing` and a wrong one `..._does_not_match`), `GPTGE_API_KEY` (the `gpt.ge`/V-API `sk-` inference token for the `gptge` provider), `GPTGE_ACCESS_TOKEN` + `GPTGE_USER_ID` (`20535`) (the same pair for the gpt.ge dashboard — that fork wants the header named **`X-Api-User`**, not `New-Api-User`), `GPTGE_BASE_URL` (`https://api.gpt.ge/v1`; informational). Edits must keep these names consistent.

## Dockerfile gotchas

- `ttyd` is pinned to `ttyd.x86_64` (Dockerfile:26) — x86_64 only. Fails on ARM builds; make arch-aware if ARM is ever needed.
- `EXPOSE $PORT` (Dockerfile:90) resolves at build time; set `PORT` as a build arg/env or Railway's default. openchamber port `3001`, opencode port `4096` and the interactive-browser port `8444` are also EXPOSEd.
- `SSH_PUBLIC_KEY` is injected by `entrypoint.sh` each start (so a key survives restarts without a volume). Without it, only password login works (needs `PASSWORD`).
- **SSH host key is persisted**: `entrypoint.sh` keeps one ed25519 **host** key on the volume (`$XDG_CONFIG_HOME/ssh`, generate-once) and points `sshd_config` at it (dropping the image's per-build keys), so the server fingerprint is stable across redeploys and clients (VS Code Remote-SSH, autossh) stop hitting `REMOTE HOST IDENTIFICATION HAS CHANGED`; a fresh volume still mints one new key.
- `entrypoint.sh` must stay executable (`chmod +x`) and keep `set -e`.
- **PID 1 must reap**: the image runs `entrypoint.sh` under `tini -s` (`ENTRYPOINT ["/usr/bin/tini","-s","--"]`, Dockerfile:103). Without it, the keep-alive `tail -f /dev/null` the entrypoint `exec`s into *is* PID 1 and never `wait()`s, so every orphaned descendant that exits (esbuild's service child, codegraph's watchdog, short-lived bash/grep) is re-parented to PID 1 and stays a **permanent zombie**. Zombies count against the cgroup `pids.max` (1000 here) and are never released, so in ~2 days every `fork()` fails with `EAGAIN` and even `git` cannot start — the container looks "stuck" until it is restarted (which is the only thing that clears them). Verified live in the container: an orphaned probe process left a zombie under a `tail` PID 1 and was reaped under `tini -s`. Keep tini as PID 1; do not drop the `ENTRYPOINT`.
- **Secrets are NOT in the image or repo**: `auth.json`/`account.json`/`opencode.db` (API keys, session history) are excluded from `opencode-config/`. Credentials must be provided at runtime via env vars or `opencode auth login`.

## Files

Full description of every file lives in `docs/internals.md`. One line each here, then the docs map.

- `Dockerfile` — image definition. `entrypoint.sh` — runtime entrypoint. `scripts/install-tools.sh` — verify/repair the baked toolchain.
- `scripts/start-browser.sh` / `scripts/pw` / `scripts/xdg-open` — start the headless Chrome for Testing, attach Playwright to it, route a CLI's "open browser" into it.
- `scripts/start-feishu-bridge.sh` — supervisor for the Feishu topic router.
- `scripts/worktree.sh` — the `wt` wrapper over `$WORKTREE_ROOT`.
- `scripts/mcmod/*.mjs` + `data/mcmod.db`/`data/mcmod.json` — the mcmod dataset (`scrape`/`rank`/`export`/`import-json`; schema in `scripts/mcmod/db.mjs`).
- `scripts/go-allowance.mjs` — OpenCode Go allowance meter.
- `scripts/sync-agent-docs.sh` — mirrors the machine-level docs into `opencode-config/opencode/docs/` (edit `docs/`, then re-run).
- `opencode-config/` — baked opencode + magic-context config; keep `.railwayignore` negations in sync. A bare `assets` / `*.md` pattern matches at **every** depth and strips nested skill assets — anchor the root one (`/assets`), and note git cannot re-include a file under an excluded directory, so a negation for the child does not work.
- `opencode-config/opencode/plugins/` + `lib/` — the custom tools: `session_search`, `sysinfo`, `image_generate` (each `index.ts` registers, `lib/*.ts` holds the logic and also runs as a CLI).
- `opencode-config/opencode/skills/` — vendored skills (`playwright-cli`, `deep-research`).
- `versions/` — the version-lock registry: `README.md` (policy), `BD-INDEX.md` (what runs now), `bd/BD-*.md` (matrices). An L0 bump updates all three plus the version tables in `README.md`/`AGENTS.md` in one commit.
- `package.json` — its only dependency is `playwright-core`. `.railwayignore` — upload exclusions. `assets/` — README images.

**Docs map** — read these instead of re-deriving:

| 文档 | 什么时候读 |
|---|---|
| `docs/internals.md` | 本文件搬出的架构与文件全文 |
| `docs/a6api.md`, `docs/gptge.md` | 两个 reseller 网关的接口、价格、坑 |
| `docs/go-allowance.md` | Go 额度计量、fork 副本导致的重计 |
| `docs/prompt-skill-tool-design.md` | 写/改 AGENTS.md、skill、工具描述前 |
| `docs/interactive-browser.md`, `docs/browser-self-check.md` | 浏览器起不来、怀疑被 headless 接管 |
| `docs/worktrees.md` | worktree 为什么必须在 `/workspace` |
| `docs/image-baking.md` | 动 Dockerfile 安装层前 |
| `docs/container-browser-gui.md` | 为什么放弃 KasmVNC、改用无头 Chrome |
| `docs/agent-web-access.md`, `docs/reddit-data-access.md` | 读网页 / 登录态站点 / Reddit |
| `docs/mcmod-stats.md`, `docs/mcmod-db.md` | mcmod 抓取统计与库表 |
| `docs/railway-cli.md` | 跑 railway 命令前 |
| `docs/modeltrace/` | 模型指纹识别 |

## Railway networking

One service exposes one public port (`$PORT`, used by SSH). To reach the OpenChamber web UI (3001), add a **second public port** in Railway → Service → Settings → Networking → TCP proxy, mapped to container port `3001`. Then OpenChamber is at `https://<second-domain>.up.railway.app` (UI password from `OPENCHAMBER_UI_PASSWORD`, default `qingying`). The embedded opencode server (4096) stays on `127.0.0.1` and is proxied through OpenChamber — do not expose it directly.
