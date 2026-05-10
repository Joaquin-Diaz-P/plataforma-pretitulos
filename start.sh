#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1; then
  node ./server.mjs
else
  echo "Node no esta disponible; abro servidor estatico sin respaldo en archivo."
  echo "Abre http://127.0.0.1:8765/plataforma-pretitulos/"
  python3 -m http.server 8765
fi
