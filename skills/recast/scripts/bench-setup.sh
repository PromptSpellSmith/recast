#!/usr/bin/env bash
# bench-setup.sh: once per container. Makes the user "bench", who can't read your
# home folder or your projects, and gives it a browser and its own Codex.
# Needs: sudo, claude and codex installed and signed in. Prints no secret.
#
# It is meant for a container you can throw away. It closes /Users and your home folder to
# other users, installs what is missing, and gives "bench" a copy of your Codex sign-in, which
# the agents that work as "bench" can read. On a real machine it stops, unless you add --here.
set -euo pipefail
from="$PWD"
if [ ! -e /.dockerenv ] && [ ! -e /run/.containerenv ] && [ "${1:-}" != --here ]; then
  echo "This changes who can read your home folder, so it wants a container. Read the top of"
  echo "$0 and add --here if you mean it."; exit 1
fi
g="$(id -gn)"
skill="$(cd "$(dirname "$0")/.." && pwd -P)"
id bench >/dev/null 2>&1 || sudo useradd -m -s /bin/bash bench
sudo mkdir -p /srv/bench /opt/codex /home/bench/.codex; sudo chown "$(id -un)" /srv/bench
for d in /Users "$HOME"; do [ -d "$d" ] && sudo chgrp "$g" "$d" && sudo chmod 750 "$d"; done
cat > /srv/bench/as-bench.sh <<'S'
#!/bin/sh
# Every shell command of a run goes through here: no secrets in the environment.
umask 000
exec sudo -n -u bench -H env -i HOME=/home/bench LANG=C.UTF-8 TERM=dumb \
  PATH=/usr/local/bin:/usr/bin:/bin PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright \
  /bin/bash -c "umask 000; $1"
S
chmod 755 /srv/bench/as-bench.sh
cd /srv/bench
[ -d node_modules/playwright ] || npm i playwright > /dev/null
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-/opt/ms-playwright}"
opens() { node -e "require('playwright').chromium.launch().then((b) => b.close())" > /dev/null 2>&1; }
# Many containers come with a browser. Install one only if it doesn't open.
opens || { sudo mkdir -p "$PLAYWRIGHT_BROWSERS_PATH"; sudo chown "$(id -un)" "$PLAYWRIGHT_BROWSERS_PATH"; npx playwright install --with-deps chromium || true; opens || { echo "no browser opens, see above"; exit 1; }; }
# So that record.mjs and check.mjs find the browser wherever this skill is installed.
mkdir -p "$skill/node_modules"
for m in playwright playwright-core; do ln -sfn "/srv/bench/node_modules/$m" "$skill/node_modules/$m"; done
command -v ffmpeg >/dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq ffmpeg >/dev/null; }
if command -v codex >/dev/null; then
  v="$(dirname "$(dirname "$(find "$(npm root -g)/@openai/codex" -type f -path '*/bin/codex' -size +5M | head -1)")")"
  sudo cp -r "$v/." /opt/codex/; sudo chmod -R a+rX /opt/codex
  # The whole folder: codex needs the helpers beside it. Settings: only the model and who serves it.
  sudo cp ~/.codex/auth.json /home/bench/.codex/auth.json
  { grep -E '^(model|model_provider) *=' ~/.codex/config.toml 2>/dev/null || true
    printf 'disable_response_storage = true\nsandbox_mode = "danger-full-access"\napproval_policy = "never"\n'
    p="$(sed -nE 's/^model_provider *= *"(.*)"/\1/p' ~/.codex/config.toml 2>/dev/null || true)"
    if [ -n "$p" ]; then awk -v h="[model_providers.$p]" '$0==h{on=1;print;next} /^\[/{on=0} on&&/^(name|base_url|wire_api|requires_openai_auth) *=/' ~/.codex/config.toml; fi
  } | sudo tee /home/bench/.codex/config.toml >/dev/null
  sudo chown -R bench:bench /home/bench/.codex; sudo chmod 700 /home/bench/.codex; sudo chmod 600 /home/bench/.codex/auth.json
fi
# The agents must not be able to look at the original, your notes or each other's tries.
for d in "$HOME" "$from"; do
  if sudo -n -u bench ls "$d" >/dev/null 2>&1; then
    echo "bench can still read $d. Close it to other users (chmod o-rx), then run this again."; exit 1
  fi
done
echo "bench is ready"
