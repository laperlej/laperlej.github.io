#!/usr/bin/env bash
#
# Builds every theme in src/styles/themes/ and serves each one on its own
# port, so five tabs show five themes of the same site.
#
#   bash scripts/preview-themes.sh              every theme
#   bash scripts/preview-themes.sh current slab  those two, in that order
#
# Port 4320 serves an index listing the themes; 4321 upward serve the
# builds, one theme per port. One port per theme on purpose: each build is
# served at / with the same absolute URLs production uses, so nothing in
# the page is rewritten for the preview and what you compare is what would
# ship. Output goes to .preview/ (git-ignored), never to dist/.
#
# Ctrl-C stops every server.
set -euo pipefail

cd "$(dirname "$0")/.."

THEMES_DIR="src/styles/themes"
OUT=".preview"
INDEX_PORT=4320
FIRST_PORT=4321

# A theme missing a token renders with browser defaults instead of failing,
# so the contract is checked before anything is built.
node scripts/check-themes.mjs

if [ "$#" -gt 0 ]; then
  themes=("$@")
else
  themes=()
  for f in "$THEMES_DIR"/*.css; do
    themes+=("$(basename "$f" .css)")
  done
fi

for t in "${themes[@]}"; do
  if [ ! -f "$THEMES_DIR/$t.css" ]; then
    echo "no $THEMES_DIR/$t.css" >&2
    exit 1
  fi
done

# src/components/projects.ts fetches star counts at build time. Without a
# token the request to api.github.com waits about 17 minutes before falling
# back to fallbackStars; with one the build takes about 2 seconds.
if [ -z "${GITHUB_TOKEN:-}" ] && command -v gh >/dev/null 2>&1; then
  GITHUB_TOKEN="$(gh auth token 2>/dev/null || true)"
  export GITHUB_TOKEN
fi
if [ -z "${GITHUB_TOKEN:-}" ]; then
  echo "warning: no GITHUB_TOKEN, each build may stall on api.github.com" >&2
fi

port_busy() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1
}

for i in $(seq 0 "${#themes[@]}"); do
  p=$((INDEX_PORT + i))
  if port_busy "$p"; then
    echo "port $p is in use; stop what is on it and run again" >&2
    exit 1
  fi
done

pids=()
cleanup() {
  trap - INT TERM EXIT
  for pid in ${pids[@]+"${pids[@]}"}; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

serve() { # dir port
  python3 -m http.server "$2" --bind 127.0.0.1 --directory "$1" \
    >"$OUT/server-$2.log" 2>&1 &
  pids+=("$!")
}

rm -rf "$OUT"
mkdir -p "$OUT/index"

rows=""
urls=""
port=$FIRST_PORT
for t in "${themes[@]}"; do
  printf 'building %s ' "$t"
  if ! THEME="$t" npm run build -- --outDir "$OUT/$t" >"$OUT/$t.build.log" 2>&1; then
    echo "failed:"
    tail -20 "$OUT/$t.build.log" >&2
    exit 1
  fi
  pages=$(find "$OUT/$t" -name '*.html' | wc -l | tr -d ' ')
  desc=$(sed -n 's/^[[:space:]]*\*[[:space:]]*Description:[[:space:]]*//p' \
    "$THEMES_DIR/$t.css" | head -1)
  echo "-> $OUT/$t ($pages html pages), port $port"
  serve "$OUT/$t" "$port"
  rows="$rows<tr><td><a href=\"http://127.0.0.1:$port/\">$t</a></td>"
  rows="$rows<td>$desc</td><td>$port</td></tr>"
  urls="$urls  http://127.0.0.1:$port/	$t
"
  port=$((port + 1))
done

# The index is written into .preview/, which no build reads, so it cannot
# reach dist/. It carries no script and no external request.
cat >"$OUT/index/index.html" <<HTML
<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>theme preview</title>
<style>
  :root { color-scheme: light dark }
  body { margin: 3rem auto; width: min(100% - 2rem, 44rem);
         font: 14px/1.6 ui-monospace, Menlo, monospace }
  h1 { font-size: 1rem; font-weight: 600; margin: 0 0 1.5rem }
  table { border-collapse: collapse; width: 100% }
  th, td { text-align: left; padding: 0.5rem 1rem 0.5rem 0;
           border-bottom: 1px solid currentColor; vertical-align: top }
  th { font-size: 0.6875rem; letter-spacing: 0.12em;
       text-transform: uppercase; opacity: 0.6 }
  p { opacity: 0.6 }
</style></head>
<body>
<h1>jonathanlaperle.com, one build per theme</h1>
<table><tr><th>theme</th><th>description</th><th>port</th></tr>
$rows</table>
<p>Each port serves the bytes that theme would ship. This page is local to
scripts/preview-themes.sh and is not part of any build.</p>
</body></html>
HTML

serve "$OUT/index" "$INDEX_PORT"

echo
echo "index   http://127.0.0.1:$INDEX_PORT/"
printf '%s' "$urls"
echo "Ctrl-C stops them."
wait
