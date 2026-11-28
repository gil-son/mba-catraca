# Catraca

Venda de ingressos para eventos pequenos (shows em bar, workshops, meetups). MVP construído em **modo agente**, com especificações que se conectam e cada feature avaliada por um agente separado do implementador.

> Brief completo (regras R01–R13) em [`info`](./info). Plano de ação em [`STEP-BY-STEP.md`](./STEP-BY-STEP.md).

## Como rodar

**Pré-requisitos:** Docker + Docker Compose. (Make é opcional; há os scripts equivalentes em `scripts/`.) O runtime Node roda em container.

```bash
make up      # sobe tudo (banco + app), aplica migrations e carrega a seed
make gates   # roda os gates (typecheck + testes) em container
make down    # derruba tudo que a subida iniciou
```

Sem Make:

```bash
./scripts/up.sh      # subir
./scripts/gates.sh   # gates
./scripts/down.sh    # derrubar
```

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

> Participantes também podem criar a própria conta pela interface.

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| PRD (features, provê/consome, grafo, waves, critérios R01–R13, fora de escopo) | [`docs/PRD.md`](./docs/PRD.md) |
| Feature F01 — Fundação & Infra | [`features/F01-fundacao/`](./features/F01-fundacao/) |
| Feature F02 — Contas & Sessão | [`features/F02-contas/`](./features/F02-contas/) |
| Feature F03 — Eventos, Compra-core & Cancelamento | [`features/F03-eventos/`](./features/F03-eventos/) |
| Feature F04 — Vitrine & Compra | [`features/F04-vitrine/`](./features/F04-vitrine/) |
| Feature F05 — API de Parceiros | [`features/F05-api-parceiros/`](./features/F05-api-parceiros/) |
| Feature F06 — Check-in & Painel | [`features/F06-checkin-painel/`](./features/F06-checkin-painel/) |
| Arquivo de estado | [`project-state.json`](./project-state.json) |
| Porta de entrada dos agentes | [`AGENTS.md`](./AGENTS.md) |

Cada pasta de feature tem `spec.md`, `plan.md`, `contract.md` e `reports/`.

## PRs da wave paralela

_(preenchido quando a Wave 4 — F04 ‖ F05 — for integrada)_

## Decisões

- **Stack:** Node.js LTS + TypeScript, Fastify (web + API), PostgreSQL, SSR com Eta. Tudo em Docker. _(detalhado ao final do projeto)_
- **R07 sob concorrência:** _(a documentar)_
- **Resposta assíncrona do gateway:** _(a documentar)_
- **Isolamento da avaliação:** _(a documentar)_

## Regras de entrega

- Um projeto por repositório.
- Os PRs da wave paralela continuam visíveis no GitHub (as branches podem ser apagadas após o merge).
