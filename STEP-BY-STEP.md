# STEP-BY-STEP — Catraca (desafio "do brief ao produto em modo agente")

> Plano de ação para construir o MVP da Catraca com agentes de código, specs que se
> conectam e avaliação independente. Baseado no brief do arquivo `info` (regras R01–R13,
> requisitos 1–6, critérios de aceite e Fluxo do avaliador).
>
> **Status deste documento:** plano inicial. Itens marcados com _(a confirmar)_ dependem
> de decisão do Gilson antes de virarem código.

---

## 0. Decisões de stack _(proposta, a confirmar)_

| Camada | Escolha proposta | Por quê |
|---|---|---|
| Runtime | **Node.js LTS + TypeScript** | É o único runtime garantido na máquina do avaliador; o resto vai em container. |
| HTTP/API | **Fastify** (ou Express) | Leve, tipado, bom para o contrato fixo da API de parceiros. |
| UI (vitrine, área do organizador) | **SSR simples** (templates do servidor, ex. `eta`/`ejs`) ou **Next.js** | Sem critério de design; o foco é comportamento. SSR reduz complexidade. _(a confirmar)_ |
| Banco | **PostgreSQL em container** | Precisamos de transações e travamento de linha para garantir R07 sob concorrência. |
| Acesso a dados | SQL direto ou query builder (ex. `kysely`/`drizzle`) | Controle fino sobre a transação crítica de ocupação de vaga. |
| Orquestração | **Docker Compose** | `up` sobe app + banco + seed com um comando; `down` derruba tudo. |
| Testes/gates | `node --test` ou `vitest` + `eslint` + script de carga para R07 | Gates rodam na `main`. |

**Pontos técnicos críticos a resolver desde já:**

1. **R07 sob concorrência (a parte mais difícil).** Garantir que 30 compras simultâneas
   num evento de lotação 5 gerem exatamente 5×`202` e 25×`409`. Abordagem proposta:
   ocupação de vaga em **uma transação atômica** que insere o ingresso apenas se
   `vagas_ocupadas < lotacao`, usando `INSERT ... SELECT ... WHERE (count) < lotacao` com
   travamento (`SELECT ... FOR UPDATE` no evento, ou constraint + contador). A prova é o
   script de carga do passo 15 rodado **várias vezes** em eventos novos.
2. **Resposta assíncrona do gateway.** A compra responde imediatamente (`pending`) e um
   worker/callback atualiza o status 2–5s ou 30–40s depois, conforme o final do cartão.
   O atraso é **configurável** no ambiente de testes, mas o modo padrão segue a tabela do
   brief. Resposta do gateway que chega **depois** de cancelamento é ignorada (R11).
3. **Reconciliação de cancelamento (R11).** Ao cancelar, em ≤10s: confirmados→estornados,
   pendentes→cancelados. Implementado por job/processo que também "sela" o ingresso contra
   respostas tardias do gateway.

---

## 1. Modelagem das features (requisito 1 do brief)

Seis features, cada uma com ID, provê/consome declarados:

| ID | Feature | Provê | Consome |
|---|---|---|---|
| **F01** | Fundação & Infra | Schema+migrations, seed (2 orgs + 1 participante + chave de parceiro), gateway simulado, Docker Compose, scripts `up`/`down`/`gates`, `AGENTS.md` | — |
| **F02** | Contas & Sessão | Cadastro/login/logout do participante, login do organizador (seed), middleware de acesso (visitante/participante/organizador) | F01 |
| **F03** | Eventos, Compra-core & Cancelamento | Ciclo de vida do evento (rascunho/publicado/cancelado), validações R01/R02/R03, página de gestão (URL própria), isolamento R13, **serviço de compra/ingresso** com ocupação atômica de vaga (R05/R06/R07/R08) e cancelamento assíncrono (R11) | F01, F02 |
| **F04** | Vitrine & Compra (participante) | Vitrine de publicados, fluxo de compra pela web, "Meus ingressos", "Ingressos esgotados" | F01, F02, F03 |
| **F05** | API de Parceiros | 3 rotas com contrato fixo, auth `X-Api-Key`, erros 401/404/409/422 | F01, F03 |
| **F06** | Check-in & Painel | Check-in com mensagens exatas (R10), painel com contagens e receita (R12) | F03, F04, F05 |

### Grafo de dependências
```
F01
 ├── F02 ── F03 ──┬── F04 ──┐
 │        └───────┴── F05 ──┤
 └────────────────────────── F06  (consome F03, F04, F05)
```

### Waves
| Wave | Features | Observação |
|---|---|---|
| 1 | F01 | Fundação, solo. |
| 2 | F02 | Contas, solo. |
| 3 | F03 | Eventos + serviço de compra + cancelamento, solo (é o núcleo). |
| **4 (PARALELA)** | **F04 ‖ F05** | Vitrine e API de parceiros, **em branches separadas ao mesmo tempo**, integradas por PRs. Ambas consomem F03 e são independentes entre si → wave paralela legítima. Conflito de merge esperado no *wiring* da aplicação. |
| 5 | F06 | Check-in e painel, consome o que veio antes. |

> A wave 4 é a exigência "pelo menos uma wave de duas ou mais features em paralelo".
> Prova: o primeiro commit de cada PR é anterior ao último commit do outro.

---

## 2. Artefatos por feature (requisito 2)

Para **cada** feature, na pasta `features/F0X-nome/`:
- `spec.md` — decisões técnicas
- `plan.md` — plano em etapas
- `contract.md` — pré-requisitos de ambiente, itens verificáveis por comando/efeito, e
  o **mapeamento** de cada critério de aceite da feature (do PRD) para ≥1 item verificável
- `reports/` — relatórios de avaliação (um por rodada; imutáveis após o commit)

Cada critério **cross-feature** do PRD precisa aparecer no mapeamento de ≥1 contrato.

---

## 3. Harness mínimo (requisito 3)

- `make up` (ou `./scripts/up.sh`) — sobe tudo de um clone limpo, com seed, sem passo extra
- `make down` — derruba tudo que a subida iniciou (nenhuma porta responde, nenhum container do projeto rodando)
- `make gates` — lint + testes automatizados + checagens; **passa na main**
- `seed` — 2 organizadores + 1 participante, idempotente (roda de novo sem erro)
- Modo padrão = gateway simulado, sem chave real
- `AGENTS.md` na raiz: comandos, regras do projeto, mapa dos artefatos
- `CLAUDE.md` (se existir) aponta para `AGENTS.md`

---

## 4. Fluxo de trabalho com agentes (requisitos 4 e 5)

**Regra de ouro:** quem implementa **não** avalia.

Por feature:
1. **Implementador** (uma sessão/agente): lê spec+plan+contract, implementa na branch da feature.
2. Abre PR para `main`.
3. **Avaliador** (sessão/subagente de contexto vazio): roda o contrato, gera relatório novo
   em `reports/` com: data, commit avaliado, ferramenta, modelo, veredito por item + evidência
   (saída de comando, resposta HTTP, screenshot). Relatório **não é alterado** depois de commitado.
4. Item reprovado → correção → novo relatório, até o relatório mais recente aprovar tudo.
5. Merge do PR.

**Wave paralela (F04 ‖ F05):** duas worktrees/branches ao mesmo tempo, dois PRs, resolver
conflito de merge, dois relatórios independentes.

**Ao final:** rodar o **Fluxo do avaliador inteiro na `main`**, a partir de um clone limpo,
para pegar regressões (quando as features se encontram).

---

## 5. Estado do projeto (requisito 6)

`project-state.json` (formato livre): para cada feature, `status` e caminho do relatório de
avaliação **mais recente**. É a memória entre sessões e precisa bater com a realidade na entrega.

---

## 6. Ordem de execução (checklist macro)

- [ ] **Passo 0** — Segurança: rotacionar o token exposto; limpar a URL do remote.
- [ ] **Passo 1** — Confirmar stack e divisão de features com o Gilson.
- [ ] **Passo 2** — Esqueleto do repo: estrutura de pastas, `.gitignore`, `README` inicial, `AGENTS.md` placeholder, primeiro commit + push.
- [ ] **Passo 3** — **PRD** completo (`docs/PRD.md`): 6 features, provê/consome, grafo, waves, critérios de aceite por feature + **cross-feature** por dependência, citação de R01–R13, seção fora de escopo.
- [ ] **Passo 4** — Specs/plans/contracts das features (ao menos das waves iniciais).
- [ ] **Passo 5** — Wave 1: F01 (infra, Docker, seed, gateway, harness). Implementar → avaliar → merge.
- [ ] **Passo 6** — Wave 2: F02 (contas). Implementar → avaliar → merge.
- [ ] **Passo 7** — Wave 3: F03 (eventos + compra-core + cancelamento, **com a garantia de R07**). Implementar → avaliar → merge.
- [ ] **Passo 8** — **Wave 4 PARALELA**: F04 ‖ F05 em branches/worktrees simultâneas → 2 PRs → resolver conflitos → avaliar cada uma → merge.
- [ ] **Passo 9** — Wave 5: F06 (check-in + painel). Implementar → avaliar → merge.
- [ ] **Passo 10** — `project-state.json` atualizado; todos os relatórios mais recentes verdes.
- [ ] **Passo 11** — Rodar o **Fluxo do avaliador (passos 1–17) na main**, clone limpo; corrigir regressões.
- [ ] **Passo 12** — README final (Como rodar, Endereços, Credenciais, Mapa dos artefatos, Decisões, Regras de entrega) + links dos PRs da wave paralela.
- [ ] **Passo 13** — Rodar a rajada de concorrência (passo 15) **várias vezes** em eventos novos para confiar em R07.

---

## 7. Mapa de regras → onde são cobertas (resumo)

| Regra | Feature principal | Critério no Fluxo do avaliador |
|---|---|---|
| R01 (campos/data futura) | F03 | passos 2, 3 |
| R02 (rascunho/publicado na vitrine e API) | F03/F04/F05 | passos 2, 4, 13 |
| R03 (lotação ≥ ocupadas; preço vigente) | F03 | passo 9 |
| R04 (página de gestão com URL própria) | F03 | passos 10, 11 |
| R05 (vagas ocupadas/disponíveis) | F03 | passos 6, 8, 9 |
| R06 (compra nasce pendente, ocupa vaga) | F03/F04/F05 | passos 5, 6 |
| R07 (sem vaga = recusa; concorrência) | F03/F04/F05 | passos 7, 15 |
| R08 (aprovado→confirmado; recusado→libera) | F03 | passos 5, 8 |
| R09 (código único; "Meus ingressos") | F04 | passo 5 |
| R10 (check-in: mensagens e ordem) | F06 | passos 10, 11, 14 |
| R11 (cancelamento irreversível + reconciliação ≤10s) | F03 | passos 12, 13, 14 |
| R12 (painel: contagens e receita) | F06 | passos 9, 14 |
| R13 (isolamento entre organizadores) | F03/F02 | passo 11 |

---

_Próximo passo sugerido:_ confirmar stack (seção 0) e divisão de features (seção 1); em
seguida criar o esqueleto do repo (Passo 2) e o PRD (Passo 3).
