# Headless browser in the debian-dev container (CDP only)

> Supersedes the KasmVNC setup. The decision record behind dropping X/VNC is
> `docs/container-browser-gui.md`; this file is the runbook.

One Chrome for Testing build runs headless, on loopback, with a persistent profile on the
volume. Everything an agent does goes through the **DevTools Protocol** (`pw <cmd>`,
`connectOverCDP`); there is no X server, window manager or VNC client.

| Piece | What | Port |
| --- | --- | --- |
| Chrome for Testing | `$PLAYWRIGHT_BROWSERS_PATH/chromium-*/chrome-linux64/chrome` (`/opt/ms-playwright`), baked into the image | — |
| CDP | `--remote-debugging-port`, bound `127.0.0.1` only | `9222` (`BROWSER_CDP_PORT`) |
| Profile (cookies, sign-ins) | `$BROWSER_PROFILE_DIR` on the volume | — |
| `pw` | `scripts/pw` → `/usr/local/bin/pw`: idempotent `attach --cdp` + subcommand | — |

## 1. Start / stop

`entrypoint.sh` runs `scripts/start-browser.sh` once per boot (unless `BROWSER_ENABLE=0`).
The script is idempotent: it no-ops when CDP already answers.

```bash
bash scripts/start-browser.sh      # start (or no-op)
curl -s 127.0.0.1:9222/json/version # {"Browser": "Chrome/…"}
pkill -f "user-data-dir=$BROWSER_PROFILE_DIR"   # stop
```

Log: `/tmp/chromium.log`.

## 2. What it looks like on the command line

```bash
bash scripts/start-browser.sh
# [browser] starting headless Chrome (Google Chrome 156.x) on 127.0.0.1:9222
# [browser] CDP responding on 127.0.0.1:9222 — Chrome/156.0.8078.108
# [browser] playwright cli default endpoint -> http://127.0.0.1:9222
```

The browser is a normal page tree: `pw tab-list`, `pw goto <url>`, `pw snapshot`,
`pw click e15`, `pw eval "document.title"`, `pw screenshot --filename=<file>`.

## 3. Human steps (QR code, CAPTCHA, 2FA, device pairing)

There is no live view any more. Two ways to hand a step to a person, in order of cost:

### 3.1 Screenshot into chat (works for most)

```bash
pw goto https://example.com/login
pw screenshot --filename=/tmp/login.png
```

Attach the image to the conversation; the person scans/reads it and answers in chat. The
profile keeps the resulting cookies, so this happens once, not per session.

### 3.2 Live DevTools frontend over the SSH tunnel (needs clicking/typing)

```bash
# on the laptop
ssh -N -L 9222:127.0.0.1:9222 -p <PORT> root@<host>
```

Then open, in the **laptop's own Chrome**, the frontend bundled with that Chrome:

```
devtools://devtools/bundled/inspector.html?ws=127.0.0.1:9222/devtools/page/<PAGE_ID>
```

`<PAGE_ID>` comes from `curl -s 127.0.0.1:9222/json/list` (`id` of the `page` target). The
frontend renders a screencast of the real page and forwards clicks and keystrokes. Close the
tab when done; the page stays alive in the container.

> The CDP port has no authentication: anyone who reaches `9222` can read cookies and drive
> pages. It is bound to `127.0.0.1` on purpose — reach it through SSH, never by publishing it.

## 4. Why this replaced KasmVNC

- **One layer fewer.** Chrome headless needs no X server, no window manager, and no VNC
  front end, so the whole failure class (display locks, unmapped windows, VNC passwords,
  `SingletonLock` fights between the view and the agent) is gone.
- **Smaller.** Debian's chromium + `chromium-l10n` + `chromium-common` + KasmVNC + fluxbox
  was ~480 MB installed; Chrome for Testing is a ~210 MB download.
- **Idle cost.** A windowed Chromium under Xvnc measured ~1.2 GB RSS in this container for a
  single blank page; headless is a fraction of that.

What it gives up: a human cannot *watch* the browser in real time. That capability is
replaced, not lost — §3 above covers the two cases that actually needed it.

## 5. Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `BROWSER_ENABLE` | on | `0` skips the browser entirely at boot |
| `BROWSER_CDP_PORT` | `9222` | DevTools port, loopback only |
| `BROWSER_PROFILE_DIR` | `/workspace/.opencode/config/chrome-profile` | persistent profile |
| `BROWSER_URL` | `about:blank` | start page |
| `BROWSER_LOCALE` | `zh-CN` | `--lang` / `--accept-lang` |
| `BROWSER_WINDOW_SIZE` | `1600,900` | headless viewport |
| `BROWSER_BLOCK_HOSTS` | ad/tracker list | resolved to `0.0.0.0` |
| `PLAYWRIGHT_BROWSERS_PATH` | `/opt/ms-playwright` | where the baked browser lives |

`dev`'s ad/tracker blocking is kept on purpose: on ad-heavy pages (mcmod.cn) an ad iframe
navigates the top frame to googleads, which aborts our own navigation and spawns dozens of
processes.

## 6. Installing the browser (image build and repair)

The image bakes it:

```dockerfile
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN apt-get update -o Acquire::Languages=none \
 && playwright install --with-deps --no-shell chromium \
 && apt-get clean && rm -rf /var/lib/apt/lists/*
```

`--no-shell` skips the deprecated headless-shell build (we run `--headless=new`); `--with-deps`
installs the system libraries, which no longer arrive through Debian's chromium package.
`scripts/install-tools.sh` repeats the install only when the baked copy is missing.

## 7. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `no Chrome for Testing under …` | browser not baked / wrong path | `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright playwright install --no-shell chromium` |
| `CDP not responding` after start | Chrome exited at launch | `tail -20 /tmp/chromium.log`; a "profile is already in use" line means a stale `SingletonLock` — `start-browser.sh` removes it, but check for a second instance |
| `another computer … is using this profile` | singleton lock from a previous container | `rm -f $BROWSER_PROFILE_DIR/Singleton*` and restart |
| CDP answers but pages are blank | fonts missing | `fc-list \| grep -ci cjk` — `fonts-noto-cjk` must be installed |
| Text renders as boxes | same as above | install `fonts-noto-cjk` |
| `pw` cannot attach | browser down or `PW_CDP` wrong | `curl -s $PW_CDP/json/version` |

## 8. Verification checklist

- [ ] `curl -s 127.0.0.1:9222/json/version` returns a `Browser` string
- [ ] `pgrep -af "$BROWSER_PROFILE_DIR"` shows `--headless`, **not** an X client
- [ ] `pw tab-list` works after attaching
- [ ] `pw screenshot --filename=/tmp/t.png` produces a non-empty PNG
- [ ] the profile contains `Default/Cookies` (sign-ins persist)
- [ ] after a redeploy: the same cookie database is still there
- [ ] `BROWSER_ENABLE=0` leaves `9222` closed
