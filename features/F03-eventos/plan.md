# F03 — Eventos, Compra-core & Cancelamento · Plano

1. `src/domain/errors.ts` — PurchaseError (invalid_request/event_not_available/sold_out), ValidationError, ForbiddenError, NotFoundError, ConflictError.
2. `src/domain/events.ts` — create/get/list/publish/update, cálculo de vagas (R05), validação R01/R03, posse R13.
3. `src/domain/purchases.ts` — `createPurchase` (transação + FOR UPDATE no evento, R05/R06/R07), `resolveGateway` (R08), `cancelEvent` (R11), consultas de ingresso, `recoverPendingTickets`.
4. `src/web/event-form.ts` — parsing/validação do formulário de evento (preço em reais → centavos).
5. `src/web/management.ts` — ponto de extensão da página de gestão (F06 injeta painel/check-in).
6. `src/web/organizer-routes.ts` — lista, criar, editar, publicar, cancelar e página de gestão (R04, R13).
7. Registrar rotas em `src/app.ts`; `recoverPendingTickets` no `src/server.ts`.
8. Testes: `tests/purchase.test.ts` (R07 concorrência, R08, R11), `tests/events.test.ts` (R01, R02, R03, R05, R13), `tests/helpers.ts`.
9. Validar gates + smoke E2E do organizador (login → criar → publicar → R13).
