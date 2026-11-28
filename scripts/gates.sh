#!/usr/bin/env bash
# Roda os gates do projeto dentro de container: typecheck + migrations + testes automatizados.
# Só exige Docker na máquina (o runtime Node vive no container).
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> Garantindo o banco no ar para os testes..."
docker compose up -d db

echo "==> Aguardando o banco ficar saudável..."
for i in $(seq 1 40); do
  status="$(docker compose ps db --format '{{.Health}}' 2>/dev/null || true)"
  if [ "$status" = "healthy" ]; then break; fi
  sleep 1
done

echo "==> Rodando gates no container (typecheck + migrate + test)..."
docker compose run --rm --no-deps app npm run gates
