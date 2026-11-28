# F05 — API de Parceiros · Contrato

## Pré-requisitos
- Produto no ar (`make up`), seed carregada. `$API = http://localhost:3000`, `$KEY = partner-key-catraca-dev`.

## Itens verificáveis

| # | Item | Como verificar | Esperado |
|---|---|---|---|
| I1 (AC-F05-1) | Auth | as 3 rotas sem `X-Api-Key` e com chave errada | 401 `{"error":"unauthorized"}`. |
| I2 (R02/R05) | GET /events | `curl -H "X-Api-Key: $KEY" $API/api/partner/events` | 200; publicados com `availableSeats` = R05 e `priceCents`. |
| I3 (R06/R07) | POST purchases ordem/sucesso | cartão `123` → 422; evento inexistente → 404; válido → 202 `pending`; lotado → 409 | Conforme a ordem 422→404→409. |
| I4 (AC-F05-4) | GET /tickets/:id | consulta de ticket válido e de inexistente | 200 com contrato; inexistente 404 `ticket_not_found`. |
| I5 (CF-08) | Vaga compartilhada | comprar pela API reduz `availableSeats`; `scripts/load-test.sh` em lotação 5 | availableSeats cai; burst → 5×202 e 25×409. |
| I6 (CF-07) | Recusa libera vaga | cartão 0004 (recusa lenta) → pendente ocupa; após recusar, vaga volta | Conforme R08 (tests/purchase.test cobre o domínio). |
| I7 | Gates | `make gates` | tests/partner-api.test.ts passa (# fail 0). |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F05-1 | I1 |
| AC-F05-2 (R02/R05) | I2 |
| AC-F05-3 (R06/R07) | I3, I5 |
| AC-F05-4 | I4 |
| AC-F05-5 | I5 (lotação/painel/check-in/cancelamento com as mesmas compras) |
| CF-07 (F05→F01) | I6 |
| CF-08 (F05→F03) | I5 |
