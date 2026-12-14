#!/usr/bin/env bash
# Builds the game into ./dist — a folder of static files that can be served
# from anywhere (or installed to a home screen for offline play).
#
#   ./build.sh          build
#   ./build.sh serve    build, then serve on http://localhost:8080 (or the
#                       next free port; PORT=9000 ./build.sh serve to choose)
#   ./build.sh pages    build, then copy into ../docs/little-navigator, which
#                       is what GitHub Pages serves: commit and push to publish
#
# There is nothing to compile: the game is plain JavaScript drawing on a
# canvas, so the build only joins the source files and stamps the cache.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf dist
mkdir -p dist/icons
cp web/index.html web/style.css web/manifest.webmanifest dist/
cp web/icons/*.png dist/icons/

# The source files are plain scripts that share one global, LN. Their names
# start with a number so that joining them in name order is the right order.
for f in src/*.js; do
  cat "$f"
  echo
done > dist/game.js

# Stamp the service worker with a hash of everything it caches, so tablets
# pick up a new build instead of sitting on the old cache.
BUILD_ID=$(cat dist/index.html dist/style.css dist/game.js dist/manifest.webmanifest dist/icons/*.png | sha256sum | cut -c1-12)
sed "s/__BUILD_ID__/$BUILD_ID/" web/sw.js > dist/sw.js

echo "built dist/ ($(du -sh dist | cut -f1), build $BUILD_ID)"

if [[ "${1:-}" == "pages" ]]; then
  rm -rf ../docs/little-navigator
  mkdir -p ../docs
  cp -r dist ../docs/little-navigator
  touch ../docs/.nojekyll
  echo "copied to ../docs/little-navigator: commit and push to publish it"
fi

if [[ "${1:-}" == "serve" ]]; then
  # Another project's dev server may already hold the port, so take the next
  # free one rather than die with "Address already in use".
  PORT=$(python3 - "${PORT:-8080}" <<'PY'
import socket, sys
first = int(sys.argv[1])
for port in range(first, first + 50):
    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        s.bind(("0.0.0.0", port))
    except OSError:
        continue
    finally:
        s.close()
    print(port)
    break
else:
    sys.exit(f"no free port between {first} and {first + 49}")
PY
  )
  echo
  echo "  this computer:  http://localhost:$PORT"
  for ip in $(hostname -I 2>/dev/null); do
    case "$ip" in 192.168.*|10.*) echo "  on the wifi:    http://$ip:$PORT   (plays, but only https/localhost can install for offline)";; esac
  done
  echo
  exec python3 -m http.server "$PORT" --directory dist --bind 0.0.0.0
fi
