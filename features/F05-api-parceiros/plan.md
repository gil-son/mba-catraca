# F05 — API de Parceiros · Plano

1. `src/web/partner-api.ts` — plugin com prefixo `/api/partner`, auth por `X-Api-Key` e as 3 rotas.
2. Registrar em `src/app.ts`.
3. `tests/partner-api.test.ts` — 401 sem/má chave; GET /events com availableSeats; ordem 422→404→409 e 202; GET /tickets + 404; CF-08 (vaga ocupada pela API).
4. Validar com gates; e, após o merge, rodar `scripts/load-test.sh` (passo 15) várias vezes.
