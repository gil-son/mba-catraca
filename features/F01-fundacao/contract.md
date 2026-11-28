# F01 — Fundação & Infra · Contrato

Contrato que o avaliador exercita. Pré-requisitos, itens verificáveis e mapeamento dos critérios.

## Pré-requisitos de ambiente
- Docker + Docker Compose instalados.
- Repositório clonado em pasta vazia.
- Portas: `3000` livre no host.

## Itens verificáveis

| # | Item | Como verificar | Resultado esperado |
|---|---|---|---|
| I1 | Subida em clone limpo | `make up` (ou `./scripts/up.sh`) | Containers sobem; `curl -s http://localhost:3000/health` → `{"status":"ok"}`. |
| I2 | Seed carregada | logs do `up` / `docker compose logs app` | Linhas `seed: usuário ...` para 2 orgs + 1 participante e `seed: chave de parceiro ...`. |
| I3 | Derrubar encerra tudo | `make down` depois `docker compose ps` e `curl http://localhost:3000/health` | Nenhum container do projeto; porta 3000 não responde. |
| I4 | Subir de novo + seed idempotente | `make up` novamente | Sobe sem erro; seed roda de novo sem erro (`ON CONFLICT`). |
| I5 | Gates passam com testes | `make gates` | Typecheck ok; testes `# pass N`, `# fail 0`. |
| I6 | Modo simulado sem chave real | inspeção de `docker-compose.yml`/`.env.example` | Nenhuma chave de pagamento real; `CATRACA_GATEWAY_FAST` default 0 (tabela do brief). |
| I7 | AGENTS.md e CLAUDE.md | abrir `AGENTS.md` e `CLAUDE.md` | AGENTS tem comandos up/down/gates + mapa de artefatos; CLAUDE aponta para AGENTS. |
| I8 | Gateway por final do cartão | revisão de `src/gateway/gateway.ts` + teste de validação de cartão | 0001/0003 aprovam, 0002/0004/outros recusam; cartão fora de 16 dígitos é inválido. |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F01-1 | I1, I2 |
| AC-F01-2 | I3, I4 |
| AC-F01-3 | I5 |
| AC-F01-4 | I6 |
| AC-F01-5 | I7 |
| AC-F01-6 | I8 |
