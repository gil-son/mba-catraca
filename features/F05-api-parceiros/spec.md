# F05 — API de Parceiros · Spec

## Objetivo
Contrato HTTP fixo para parceiros venderem ingressos, exercitado pelo avaliador via linha de comando.
Consome o serviço de compra de F03 (mesma lógica de vaga) e o gateway/chave de F01.

## Decisões técnicas
- Rotas sob o prefixo **`/api/partner`** (plugin Fastify isolado).
- **Autenticação:** `preHandler` em todas as rotas valida o cabeçalho `X-Api-Key` contra a tabela
  `partner_keys` (seed). Ausente/ inválida → **401 `{"error":"unauthorized"}`**.
- **`GET /events`** (R02/R05): `listPublishedEvents()` mapeado para `{id, name, startsAt(ISO), priceCents, availableSeats}`.
- **`POST /events/:eventId/purchases`** (R06/R07): ordem de erros **422 → 404 → 409**:
  - corpo inválido (campo faltando, e-mail mal formado, cartão ≠ 16 dígitos) → 422 `invalid_request`;
  - evento inexistente/rascunho/cancelado → 404 `event_not_available`;
  - sem vaga → 409 `sold_out`;
  - sucesso → **202** `{ticketId, code, status:"pending"}`.
- **`GET /tickets/:ticketId`**: `{ticketId, code, eventId, status, checkedIn}`; inexistente → 404 `ticket_not_found`.
- Compras pela API **não** ficam vinculadas a conta de participante (`buyer_user_id` nulo), mas contam
  para lotação, painel, check-in e cancelamento exatamente como as da vitrine (mesmo `createPurchase`).

## Cross-feature
- CF-07 (→F01): usa o gateway; 0004 recusa em 30–40s e libera a vaga.
- CF-08 (→F03): ocupa a mesma vaga de R05; sob concorrência, 5×202 e 25×409 em lotação 5.
