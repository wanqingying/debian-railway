#!/usr/bin/env bash
#
# scripts/start-browser.sh — headless Chrome for Testing, driven over CDP only.
#
# WHAT IT DOES
#   Starts the Chrome for Testing build that playwright installed at PLAYWRIGHT_BROWSERS_PATH,
#   in headless mode, with the DevTools Protocol on loopback and a persistent profile on the
#   volume (so sign-ins survive a redeploy). There is no X server, no window manager and no VNC:
#   an agent drives this browser with `pw <cmd>` / connectOverCDP, and a step only a human can
#   complete (QR-code scan, CAPTCHA, 2FA) is handled by screenshotting the page into chat, or by
#   pointing a local Chrome DevTools frontend at the tunnelled CDP endpoint.
#
#   Runbook: docs/interactive-browser.md    Self-check: docs/browser-self-check.md
#
# IDEMPOTENT   — a no-op when CDP already answers; safe to re-run.
# NON-FATAL    — the caller (entrypoint.sh) guards with `|| ...`; a failure here must never
#                stop the container.
#
# ENV (all optional):
#   BROWSER_CDP_PORT     9222                                        DevTools port (loopback only)
#   BROWSER_PROFILE_DIR  /workspace/.opencode/config/chrome-profile  persistent profile (on the volume)
#   BROWSER_URL          about:blank                                 start page
#   BROWSER_LOCALE       zh-CN                                       --lang / --accept-lang
#   BROWSER_WINDOW_SIZE  1600,900                                    headless viewport
#   BROWSER_BLOCK_HOSTS  ad/tracker hosts resolved to 0.0.0.0        (list; see below)
set -euo pipefail

log() { printf '[browser] %s\n' "$*"; }

BROWSER_CDP_PORT="${BROWSER_CDP_PORT:-9222}"
BROWSER_PROFILE_DIR="${BROWSER_PROFILE_DIR:-/workspace/.opencode/config/chrome-profile}"
BROWSER_URL="${BROWSER_URL:-about:blank}"
BROWSER_LOCALE="${BROWSER_LOCALE:-zh-CN}"
BROWSER_WINDOW_SIZE="${BROWSER_WINDOW_SIZE:-1600,900}"
PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/ms-playwright}"
LANG_SHORT="${BROWSER_LOCALE%%-*}"

cdp_alive() {
    curl -fsS --max-time 2 "http://127.0.0.1:${BROWSER_CDP_PORT}/json/version" >/dev/null 2>&1
}

if cdp_alive; then
    log "CDP already answering on 127.0.0.1:${BROWSER_CDP_PORT} — no-op"
    exit 0
fi

# The layout playwright ships is <browsers>/chromium-<build>/chrome-linux64/chrome (older builds:
# chrome-linux/chrome); match both rather than hard-coding a build number.
CHROME="$(ls -d "${PLAYWRIGHT_BROWSERS_PATH}"/chromium-*/chrome-linux*/chrome 2>/dev/null | head -1 || true)"
if [ -z "$CHROME" ] || [ ! -x "$CHROME" ]; then
    log "no Chrome for Testing under ${PLAYWRIGHT_BROWSERS_PATH} — skipping"
    log "  repair: PLAYWRIGHT_BROWSERS_PATH=${PLAYWRIGHT_BROWSERS_PATH} playwright install --no-shell chromium"
    exit 0
fi

mkdir -p "$BROWSER_PROFILE_DIR"
# A persisted --user-data-dir carries Chromium's process-singleton lock, which records the
# container's HOSTNAME and PID; both change across a redeploy, and Chrome then refuses the
# profile ("another computer ... is using this profile") and never opens its DevTools server.
# CDP is not answering here, so any lock present is stale.
rm -f "$BROWSER_PROFILE_DIR/SingletonLock" "$BROWSER_PROFILE_DIR/SingletonSocket" \
      "$BROWSER_PROFILE_DIR/SingletonCookie" "$BROWSER_PROFILE_DIR/DevToolsActivePort"

# Ad/tracker hosts to resolve to 0.0.0.0. On ad-heavy pages (mcmod.cn) an ad iframe navigates the
# TOP frame to googleads, which aborts our own navigation ("Navigation ... is interrupted by another
# navigation to ...") and spawns dozens of processes. Blocking them keeps automation reliable.
BROWSER_BLOCK_HOSTS="${BROWSER_BLOCK_HOSTS:-*.doubleclick.net *.googlesyndication.com *.googleadservices.com *.google-analytics.com *.googletagmanager.com *.clinch.co *.doubleverify.com *.adnxs.com *.criteo.com}"
HOST_RULES=""
for h in $BROWSER_BLOCK_HOSTS; do
    [ -n "$HOST_RULES" ] && HOST_RULES="${HOST_RULES},"
    HOST_RULES="${HOST_RULES}MAP ${h} 0.0.0.0"
done

# --headless=new            : the full browser in headless mode; no X server is needed.
# --no-sandbox              : required because the container runs as root.
# --disable-dev-shm-usage    : /dev/shm is tiny here, or tabs crash.
# --user-data-dir            : on the volume, so sign-ins survive a redeploy.
# --remote-debugging-*       : loopback only (an open CDP port can read cookies / drive pages).
# --remote-allow-origins='*' : lets a local DevTools frontend attach through the SSH tunnel.
log "starting headless Chrome ($("$CHROME" --version 2>/dev/null | head -1 || echo unknown)) on 127.0.0.1:${BROWSER_CDP_PORT}"
LANG="${BROWSER_LOCALE//-/_}.UTF-8" LANGUAGE="${BROWSER_LOCALE//-/_}" setsid "$CHROME" \
    --headless=new \
    --no-sandbox --disable-dev-shm-usage --disable-gpu \
    --no-first-run --no-default-browser-check \
    --user-data-dir="$BROWSER_PROFILE_DIR" \
    --remote-debugging-address=127.0.0.1 --remote-debugging-port="$BROWSER_CDP_PORT" \
    --remote-allow-origins='*' \
    --host-resolver-rules="$HOST_RULES" \
    --lang="$BROWSER_LOCALE" --accept-lang="${BROWSER_LOCALE},${LANG_SHORT}" \
    --window-size="$BROWSER_WINDOW_SIZE" \
    "$BROWSER_URL" >/tmp/chromium.log 2>&1 </dev/null &

for _ in $(seq 1 30); do
    cdp_alive && break
    sleep 1
done

if ! cdp_alive; then
    log "warning: CDP not responding on 127.0.0.1:${BROWSER_CDP_PORT} — see /tmp/chromium.log"
    tail -3 /tmp/chromium.log 2>/dev/null || true
    exit 1
fi
log "CDP responding on 127.0.0.1:${BROWSER_CDP_PORT} — $(curl -fsS "http://127.0.0.1:${BROWSER_CDP_PORT}/json/version" | sed -n 's/.*"Browser": *"\([^"]*\)".*/\1/p')"

# Point the Playwright CLI's global default at this browser, so tools that follow the upstream
# docs land here instead of launching a second browser. `pw` passes --cdp explicitly and does
# not depend on this file. See docs/interactive-browser.md and the playwright-cli skill.
if command -v playwright >/dev/null 2>&1; then
    mkdir -p "$HOME/.playwright"
    cat > "$HOME/.playwright/cli.config.json" <<JSON
{
  "browser": {
    "cdpEndpoint": "http://127.0.0.1:${BROWSER_CDP_PORT}",
    "cdpTimeout": 30000
  }
}
JSON
    log "playwright cli default endpoint -> http://127.0.0.1:${BROWSER_CDP_PORT}"
fi
