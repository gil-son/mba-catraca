# F04 — Vitrine & Compra · Plano

1. `src/web/ticket-status.ts` — rótulos pt-BR dos status do ingresso.
2. `src/web/vitrine-routes.ts` — `GET /`, `GET /eventos/:id`, `POST /eventos/:id/comprar`, `GET /meus-ingressos`.
3. Registrar as rotas em `src/app.ts`.
4. `tests/vitrine.test.ts` — vitrine lista publicados (R02); compra web pendente→confirmada (R06/R08, CF-04); esgotado exibe mensagem (R07, CF-06); compra sem login → /login.
5. Validar com gates + smoke E2E (participante compra, vê em "Meus ingressos").
