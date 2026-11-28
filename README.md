# Catraca

Venda de ingressos para eventos pequenos (shows em bar, workshops, meetups). MVP construído em **modo agente**, com especificações que se conectam e cada feature avaliada por um agente separado do implementador.

> Brief completo (regras R01–R13) em [`info`](./info). Plano de ação em [`STEP-BY-STEP.md`](./STEP-BY-STEP.md). PRD em [`docs/PRD.md`](./docs/PRD.md).

## Como rodar

**Pré-requisitos:** Docker + Docker Compose. (Make é opcional; há scripts equivalentes em `scripts/`.) O runtime Node roda em container — a máquina só precisa de Docker e Git.

```bash
make up      # sobe tudo (Postgres + app), aplica migrations e carrega a seed
make gates   # roda os gates (typecheck + seed + testes automatizados) em container
make down    # derruba tudo que a subida iniciou
```

Sem Make: `./scripts/up.sh`, `./scripts/gates.sh`, `./scripts/down.sh`.
Para apagar também o volume do banco: `CATRACA_WIPE=1 ./scripts/down.sh`.

## Endereços

- **Produto (WEB):** `http://localhost:3000`
- **API de parceiros (API):** `http://localhost:3000/api/partner`

## Credenciais (da seed)

| Papel | E-mail | Senha |
|---|---|---|
| Organizador A | `organizador-a@catraca.local` | `senha-org-a` |
| Organizador B | `organizador-b@catraca.local` | `senha-org-b` |
| Participante (seed) | `participante@catraca.local` | `senha-participante` |

**Chave de parceiro (`X-Api-Key`):** `partner-key-catraca-dev`

> Participantes também criam a própria conta pela interface (`/signup`).

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| PRD (features, provê/consome, grafo, waves, critérios R01–R13, cross-feature, fora de escopo) | [`docs/PRD.md`](./docs/PRD.md) |
| F01 — Fundação & Infra | [`features/F01-fundacao/`](./features/F01-fundacao/) |
| F02 — Contas & Sessão | [`features/F02-contas/`](./features/F02-contas/) |
| F03 — Eventos, Compra-core & Cancelamento | [`features/F03-eventos/`](./features/F03-eventos/) |
| F04 — Vitrine & Compra | [`features/F04-vitrine/`](./features/F04-vitrine/) |
| F05 — API de Parceiros | [`features/F05-api-parceiros/`](./features/F05-api-parceiros/) |
| F06 — Check-in & Painel | [`features/F06-checkin-painel/`](./features/F06-checkin-painel/) |
| Arquivo de estado | [`project-state.json`](./project-state.json) |
| Porta de entrada dos agentes | [`AGENTS.md`](./AGENTS.md) |

Cada pasta de feature tem `spec.md`, `plan.md`, `contract.md` e `reports/` (relatórios de avaliação).

## PRs da wave paralela (Wave 4 — F04 ‖ F05)

- **PR #1 — F04 Vitrine & Compra:** https://github.com/gil-son/mba-catraca/pull/1
- **PR #2 — F05 API de Parceiros:** https://github.com/gil-son/mba-catraca/pull/2

As duas features foram implementadas em branches separadas (`feature/f04-vitrine` e
`feature/f05-partner-api`), ao mesmo tempo, com **commits intercalados** (o primeiro commit de cada PR
é anterior ao último commit do outro), integradas à `main` por PRs — o conflito de merge em `src/app.ts`
foi resolvido mantendo o registro das duas features.

## Decisões

- **Stack:** Node.js LTS + TypeScript (executado com `tsx`, sem passo de build), **Fastify** (web + API),
  **PostgreSQL 16**, HTML server-rendered (sem framework de template), tudo em **Docker Compose**.
  *Por quê:* Node é o único runtime garantido na máquina do avaliador (o resto vai em container);
  Postgres oferece transações e `SELECT ... FOR UPDATE`, base da garantia de R07; como nenhum critério
  avalia design, HTML simples reduz atrito.
- **R07 sob concorrência:** cada compra roda em uma transação que faz `SELECT ... FOR UPDATE` na linha do
  **evento**, conta as vagas ocupadas (pendentes + confirmados) e só insere o ingresso se `ocupadas < lotação`.
  A trava de linha serializa as compras concorrentes do mesmo evento no banco, então as vagas nunca passam
  da lotação. *Prova:* teste automatizado com 30 compras concorrentes em lotação 5, em duas rodadas
  (`tests/purchase.test.ts`), e a rajada real pela API `scripts/load-test.sh` (passo 15), rodada várias vezes
  → sempre 5×202 e 25×409.
- **Resposta assíncrona do gateway:** a compra é respondida imediatamente como `pending`; o pagamento é
  **agendado após o commit** (gateway simulado em processo, via `setTimeout`, com atraso conforme o final do
  cartão). `resolveGateway` só transiciona ingressos ainda `pending` → `confirmed`/`declined`, então qualquer
  resposta tardia (inclusive após cancelamento, R11) é ignorada. O atraso é configurável por
  `CATRACA_GATEWAY_FAST` **apenas para testes locais**; o modo padrão (do avaliador) segue a tabela do brief.
  `recoverPendingTickets` reagenda o gateway para pendentes após um restart do processo.
- **Isolamento da avaliação:** cada feature foi avaliada por um **subagente de contexto vazio** (Agent tool do
  Claude Code), que **não** implementou a feature. Cada avaliador rodou o contrato da feature (`make up`,
  `make gates`, `curl`) e gravou um relatório com data, commit avaliado, ferramenta, modelo e veredito por
  item com evidência. Os relatórios ficam em `features/F0x-*/reports/` e são commitados à parte, sem alteração posterior.

## Regras de entrega

- Um projeto por repositório.
- Os PRs da wave paralela continuam visíveis no GitHub (as branches podem ser apagadas após o merge).
