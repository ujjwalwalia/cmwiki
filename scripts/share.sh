#!/usr/bin/env bash
# Share the site with a friend through a temporary Cloudflare tunnel.
# Builds the site, serves it on this Mac, and prints a public https://….trycloudflare.com link.
# The link works only while this script is running. Press Ctrl+C to stop sharing.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-4322}"

command -v cloudflared >/dev/null || { echo "Installing cloudflared…"; brew install cloudflared; }

if [ ! -d node_modules ]; then
  echo "Installing project dependencies (first run)…"
  npm install
fi

echo "Building the site…"
BUILD_LOG="$(mktemp -t share-build)"
if ! npx astro build >"$BUILD_LOG" 2>&1; then
  echo "The site failed to build:"
  tail -30 "$BUILD_LOG"
  rm -f "$BUILD_LOG"
  exit 1
fi
rm -f "$BUILD_LOG"

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is already in use (maybe an earlier share is still running)."
  echo "Stop that first, or pick another port:  PORT=4400 npm run share"
  exit 1
fi

python3 -m http.server "$PORT" --bind 127.0.0.1 -d dist >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null; echo; echo "Stopped sharing."' EXIT

# Make sure our server is the one answering before we open the tunnel.
for _ in $(seq 1 20); do
  curl -fs -o /dev/null "http://127.0.0.1:$PORT/" && break
  kill -0 "$SERVER_PID" 2>/dev/null || { echo "The local file server failed to start on port $PORT."; exit 1; }
  sleep 0.25
done
curl -fs -o /dev/null "http://127.0.0.1:$PORT/" || { echo "The local file server isn't answering on port $PORT."; exit 1; }

echo "Starting tunnel. Look for the https://….trycloudflare.com link below and send it to your friend."
echo "(A new link can take up to a minute to start working. If it says it can't be found, wait and try again.)"
cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" 2>&1 \
  | grep --line-buffered -E 'https://[a-z0-9-]+\.trycloudflare\.com|ERR' \
  | sed -u 's/.*\(https:\/\/[a-z0-9-]*\.trycloudflare\.com\).*/\n  >>> Share this link: \1\n/'
