# F01 — Fundação & Infra · Spec

## Objetivo
Dar a agentes, avaliador e corretor um ambiente que sobe com um comando, independe de qualquer
instalação além de Docker, e oferece o schema, a seed e o gateway simulado sobre os quais as
demais features são construídas.

## Decisões técnicas
- **Stack:** Node.js LTS + TypeScript, executado com `tsx` (sem passo de build). HTTP com Fastify.
- **Banco:** PostgreSQL 16 em container. Escolhido por oferecer transações e `SELECT ... FOR UPDATE`,
  base para a garantia de concorrência de R07 (feita em F03).
- **Orquestração:** Docker Compose com dois serviços — `db` (com healthcheck `pg_isready`) e `app`.
  O `app` depende do `db` saudável e, ao subir, roda `migrate` → `seed` → `start`.
- **Migrations:** arquivos `.sql` numerados aplicados em ordem, registrados em `schema_migrations`
  (idempotente). Sem ORM — SQL direto dá controle sobre a transação crítica de compra.
- **Seed:** idempotente via `ON CONFLICT`; cria 2 organizadores, 1 participante e a chave de parceiro.
- **Gateway simulado:** módulo em processo que agenda o resultado via `setTimeout`, conforme o final
  do cartão. Atraso configurável por `CATRACA_GATEWAY_FAST` (apenas testes); o modo padrão segue o brief.
- **Senhas:** scrypt do `node:crypto` (sem dependência nativa).
- **Config:** lida do ambiente (`PORT`, `DATABASE_URL`, `SESSION_SECRET`, `PARTNER_API_KEY`, `CATRACA_GATEWAY_FAST`).

## Harness
- `scripts/up.sh` — `docker compose up -d --build` + espera o `/health`.
- `scripts/down.sh` — `docker compose down --remove-orphans` (volume preservado; `CATRACA_WIPE=1` apaga).
- `scripts/gates.sh` — sobe o `db` e roda `npm run gates` dentro do container (`typecheck` + `migrate` + `test`).
- `Makefile` expõe `up`/`down`/`gates`/`seed`/`load-test`.

## Esquema de dados (resumo)
`users`, `partner_keys`, `events`, `tickets` — ver `src/db/migrations/001_init.sql`.
`tickets.price_cents` guarda o preço vigente na compra (base de R03/R12); `tickets.status` cobre os
cinco estados; `checked_in` é campo à parte.
