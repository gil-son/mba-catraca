#!/usr/bin/env bash
# Sobe o produto completo (banco + app) a partir de um clone limpo, com a seed carregada.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Subindo containers (build + up)..."
docker compose up -d --build

echo "==> Aguardando o produto responder em http://localhost:${PORT:-3000} ..."
PORT="${PORT:-3000}"
for i in $(seq 1 90); do
  if curl -fsS "http://localhost:${PORT}/health" >/dev/null 2>&1; then
    echo "==> Produto no ar."
    echo "    WEB: http://localhost:${PORT}"
    echo "    API: http://localhost:${PORT}/api/partner"
    exit 0
  fi
  sleep 1
done

echo "!! O produto não respondeu a tempo. Veja os logs:" >&2
docker compose logs --tail=50 app >&2
exit 1
