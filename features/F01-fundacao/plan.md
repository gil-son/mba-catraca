# F01 — Fundação & Infra · Plano

1. `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`.
2. `Dockerfile` (node:22-alpine + tsx) e `docker-compose.yml` (db + app, healthcheck, depends_on).
3. `src/config.ts` — configuração a partir do ambiente.
4. `src/db/pool.ts` — pool pg + helper `withTransaction`.
5. `src/db/migrations/001_init.sql` — schema (users, partner_keys, events, tickets).
6. `src/db/migrate.ts` — runner idempotente de migrations.
7. `src/security/password.ts` — hash/verify scrypt.
8. `src/util/id.ts` — geração de IDs e códigos de ingresso.
9. `src/gateway/gateway.ts` — gateway simulado (assíncrono, por final do cartão).
10. `src/app.ts` + `src/server.ts` — Fastify com `/health` (rotas das features vêm depois).
11. `scripts/seed.ts` — seed idempotente (2 orgs, 1 participante, chave de parceiro).
12. `scripts/up.sh`, `down.sh`, `gates.sh`, `load-test.sh` e `Makefile`.
13. `AGENTS.md`, `CLAUDE.md`, `README.md`, `project-state.json`.
14. `tests/smoke.test.ts` — health, validação de cartão, hash de senha.
15. Validar o ciclo: `up` → `gates` → `down` → `up` de novo.
