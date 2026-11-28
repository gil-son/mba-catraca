# F04 — Vitrine & Compra · Contrato

## Pré-requisitos
- Produto no ar (`make up`), seed carregada. `$WEB = http://localhost:3000`.
- Um evento publicado existente (criar como organizador, ou via helper nos testes).

## Itens verificáveis

| # | Item | Como verificar | Esperado |
|---|---|---|---|
| I1 (R02) | Vitrine lista publicados | `GET /` com um evento publicado | 200, nome do evento presente; rascunho ausente. |
| I2 (R06/R08, CF-04/CF-05) | Compra web pendente→confirmada | tests/vitrine.test.ts; e via UI: participante compra com 0001 | 302 → /meus-ingressos; em ≤5s status Confirmado em "Meus ingressos". |
| I3 (R07, CF-06) | Esgotado | ocupar todas as vagas; `GET /eventos/:id` e `GET /` | Mostra "Ingressos esgotados". |
| I4 (R09) | Meus ingressos | `GET /meus-ingressos` logado | Lista evento, status e código. |
| I5 | Compra sem login | `POST /eventos/:id/comprar` deslogado | 302 → /login. |
| I6 | Gates | `make gates` | tests/vitrine.test.ts passa (# fail 0). |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F04-1 (R02) | I1 |
| AC-F04-2 (R06/R08) | I2 |
| AC-F04-3 (R07) | I3 |
| AC-F04-4 (R09) | I4 |
| CF-04 (F04→F01) | I2 |
| CF-05 (F04→F02) | I2, I4 |
| CF-06 (F04→F03) | I3 |
