# AGENTS.md — Catraca

Porta de entrada para agentes (implementadores, avaliadores e corretores) e para o avaliador do desafio.

## Comandos essenciais

| Ação | Comando | O que faz |
|---|---|---|
| Subir | `make up` | Sobe banco + app via Docker Compose, aplica migrations e carrega a seed. Produto em `http://localhost:3000`. |
| Derrubar | `make down` | Para e remove os containers do projeto. (`CATRACA_WIPE=1 make down` apaga também o volume do banco.) |
| Gates | `make gates` | Typecheck + migrations + testes automatizados, **dentro de container** (só exige Docker). Passa na `main`. |
| Seed | `make seed` | Recarrega a seed (idempotente). |
| Carga R07 | `make load-test E=<eventId>` | Rajada de 30 compras simultâneas pela API. |

Só é necessário ter **Docker, Git e (opcionalmente) Make** na máquina. O runtime Node vive no container.

## Endereços e credenciais

- **WEB** e **API**: `http://localhost:3000` (a API de parceiros fica sob `http://localhost:3000/api/partner`).
- Credenciais da seed e chave de parceiro: ver o [README](./README.md) → seção *Credenciais*.

## Regras do projeto (resumo)

- O comportamento esperado está no arquivo [`info`](./info) (regras **R01–R13**). Ele é a fonte da verdade.
- Status do ingresso (valor na API): `pending`, `confirmed`, `declined`, `cancelled`, `refunded`; `checkedIn` é campo à parte.
- A compra nasce **pendente**, já ocupa vaga e é respondida **sem esperar** o gateway (resposta assíncrona).
- Ocupação de vaga sob concorrência (R07) é garantida por transação com trava de linha no evento (`SELECT ... FOR UPDATE`).
- Gateway é **simulado** (sem chave real); comportamento pelo final do cartão.
- Quem implementa uma feature **não** a avalia (avaliação por agente de contexto separado).

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| Brief original | [`info`](./info) |
| Plano de ação | [`STEP-BY-STEP.md`](./STEP-BY-STEP.md) |
| PRD (features, grafo, waves, critérios) | [`docs/PRD.md`](./docs/PRD.md) |
| Features (spec, plano, contrato, relatórios) | [`features/F01..F06/`](./features/) |
| Estado do projeto | [`project-state.json`](./project-state.json) |
| Harness | [`Makefile`](./Makefile), [`scripts/`](./scripts/), [`docker-compose.yml`](./docker-compose.yml) |

## Ferramenta específica

Este repositório usa `AGENTS.md` como porta única. Se a sua ferramenta lê `CLAUDE.md`, ele apenas aponta para este arquivo.
