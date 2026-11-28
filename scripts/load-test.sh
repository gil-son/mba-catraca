#!/usr/bin/env bash
# Rajada de concorrência do passo 15 do Fluxo do avaliador.
# 30 compras simultâneas pela API de parceiros em um evento de lotação 5.
# Espera exatamente 5x 202 e 25x 409.
# Uso: ./scripts/load-test.sh <eventId> [N] [concurrency]
set -euo pipefail

API="${API:-http://localhost:3000}"
KEY="${KEY:-partner-key-catraca-dev}"
EVENT_ID="${1:?informe o eventId: ./scripts/load-test.sh <eventId>}"
N="${2:-30}"
P="${3:-30}"

echo "==> ${N} compras simultâneas (concorrência ${P}) no evento ${EVENT_ID}"
seq "$N" | xargs -P "$P" -I{} curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST "$API/api/partner/events/$EVENT_ID/purchases" \
  -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"carga{}@example.com","cardNumber":"4000000000000001"}' \
  | sort | uniq -c
