#!/usr/bin/env bash
# Derruba tudo que a subida iniciou. Nenhuma porta do produto responde e
# nenhum container do projeto continua rodando. O volume do banco é preservado
# (a seed é idempotente), salvo se CATRACA_WIPE=1.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${CATRACA_WIPE:-0}" = "1" ]; then
  echo "==> Derrubando containers e apagando o volume do banco..."
  docker compose down --remove-orphans --volumes
else
  echo "==> Derrubando containers (volume do banco preservado)..."
  docker compose down --remove-orphans
fi

echo "==> Pronto. Containers do projeto parados."
