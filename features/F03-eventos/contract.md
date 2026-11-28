# F03 — Eventos, Compra-core & Cancelamento · Contrato

## Pré-requisitos
- Produto no ar (`make up`), seed carregada. `$WEB = http://localhost:3000`.
- Login de organizador da seed (A e B) disponível (F02).
- Para os itens de concorrência/gateway por comando, usar a API (F05) ou os testes automatizados.

## Itens verificáveis

| # | Item | Como verificar | Esperado |
|---|---|---|---|
| I1 (R01) | Data no passado rejeitada | `npm run test` (events.test) e via UI: criar evento com data de ontem | Rejeitado (ValidationError / 400). |
| I2 (R01) | Campos obrigatórios/limites | events.test: lotação 0, preço 0 | Rejeitado. |
| I3 (R02) | Rascunho fora / publicado aparece | events.test `listPublishedEvents` | Rascunho ausente; publicado presente. |
| I4 (R03) | Lotação ≥ ocupadas; aumento aceito | events.test (reduz abaixo do ocupado → ConflictError; aumenta → ok) | Conforme. |
| I5 (R03) | Preço vigente por compra | events.test (preço muda; compra antiga mantém, nova usa novo) | Conforme. |
| I6 (R04) | Página de gestão com URL própria | GET `/organizer/eventos/:id` como dono | 200 com dados do evento. |
| I7 (R05) | Vagas ocupadas/disponíveis | events.test (pendente+confirmado contam) | occupied e availableSeats corretos. |
| I8 (R06) | Compra nasce pendente e ocupa vaga | purchase.test | status `pending`, occupied +1. |
| I9 (R07) | Concorrência | purchase.test: 30 simultâneas em lotação 5, 2 rodadas | exatamente 5 ok e 25 sold_out; occupied=5. |
| I10 (R08) | Aprovação/recusa | purchase.test (0001→confirmed; 0002→declined libera vaga) | Conforme. |
| I11 (R09) | Código único | purchase.test / inspeção (unique constraint + retry) | Cada ingresso tem código único. |
| I12 (R11) | Cancelamento + reconciliação + gateway tardio | purchase.test (confirmed→refunded, pending→cancelled; 0003 tardio ignorado) | Conforme; status não muda depois. |
| I13 (R13) | Isolamento entre organizadores | smoke: org B abre a URL de gestão de A | 404 sem dados; `getOwnedEvent(B)` → ForbiddenError. |
| I14 | Gates | `make gates` | typecheck + testes passam (# fail 0). |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F03-1 (R01) | I1, I2 |
| AC-F03-2 (R02) | I3 |
| AC-F03-3 (R03) | I4, I5 |
| AC-F03-4 (R04) | I6 |
| AC-F03-5 (R05) | I7 |
| AC-F03-6 (R06) | I8 |
| AC-F03-7 (R07) | I9 |
| AC-F03-8 (R08) | I10 |
| AC-F03-9 (R09) | I11 |
| AC-F03-10 (R11) | I12 |
| AC-F03-11 (R13) | I13 |
| CF-02 (F03→F01) | I8, I10 (compra usa o gateway de F01) |
| CF-03 (F03→F02) | I6, I13 (identidade do organizador de F02) |

> Os critérios cross-feature CF-06/CF-08 (vaga via vitrine/API) são cobertos nos contratos de F04 e F05.
