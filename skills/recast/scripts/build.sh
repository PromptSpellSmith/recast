#!/usr/bin/env bash
# build.sh <claude|codex> <prompt.txt> <out folder> [picture]
#   One fresh agent, one prompt, no second message. It works alone in a folder
#   nobody can list, so it can't see the reference, your notes or another try.
#   Leaves <out>/index.html, <out>/log.jsonl and one line in <out>/run.txt.
# Run bench-setup.sh once first: it makes the user the agents work as.
set -uo pipefail
umask 000
who="$1"; prompt="$(realpath "$2")"; mkdir -p "$3"; out="$(realpath "$3")"; pic="${4:-}"
bench=/srv/bench
id bench >/dev/null 2>&1 && [ -x "$bench/as-bench.sh" ] || { echo "run bench-setup.sh first"; exit 1; }
key="$(head -c6 /dev/urandom | od -An -tx1 | tr -d ' \n')"; dir="$bench/$key/site"
mkdir -p "$dir"; chmod 711 "$bench"
echo "To look at your page, use the headless browser that is installed: node, with require('playwright') and chromium." | tee "$dir/AGENTS.md" > "$dir/CLAUDE.md"
[ -n "$pic" ] && cp "$pic" "$dir/reference.png"
cd "$dir"; t0=$(date +%s)
if [ "$who" = claude ]; then
  env -i HOME="$HOME" PATH="$PATH" LANG=C.UTF-8 TERM=dumb HTTPS_PROXY="${HTTPS_PROXY:-}" NODE_EXTRA_CA_CERTS="${NODE_EXTRA_CA_CERTS:-}" \
    CLAUDE_CODE_SHELL_PREFIX="$bench/as-bench.sh" CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 \
    timeout 2400 claude -p --model "${CLAUDE_MODEL:-claude-opus-5-6}" --setting-sources project --strict-mcp-config \
    --no-session-persistence --permission-mode dontAsk --tools "Read,Write,Edit,Glob,Grep,Bash" \
    --allowedTools "Read(./**)" "Read(//tmp/**)" "Read(/$bench/$key/**)" "Write(./**)" "Edit(./**)" "Write(/$bench/$key/**)" "Edit(/$bench/$key/**)" "Glob" "Grep" "Bash" \
    --disallowedTools "Read(//Users/**)" "Read(//home/**)" --output-format stream-json --verbose \
    < "$prompt" > "$out/log.jsonl" 2> "$out/err.txt"
else
  args=(--skip-git-repo-check --ephemeral --effort "${CODEX_EFFORT:-high}" --json); [ -n "$pic" ] && args+=(-i "$dir/reference.png")
  sudo -n -u bench -H env -i HOME=/home/bench LANG=C.UTF-8 TERM=dumb PATH=/usr/local/bin:/usr/bin:/bin \
    PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/ms-playwright}" HTTPS_PROXY="${HTTPS_PROXY:-}" \
    /bin/bash -c 'umask 000; exec timeout 2400 /opt/codex/bin/codex exec "$@"' _ "${args[@]}" -C "$dir" - \
    < "$prompt" > "$out/log.jsonl" 2> "$out/err.txt"
fi
code=$?
cp "$dir"/index.html "$out/" 2>/dev/null
echo "$who exit=$code seconds=$(( $(date +%s) - t0 )) bytes=$(cat "$out/index.html" 2>/dev/null | wc -c)" | tee "$out/run.txt"
