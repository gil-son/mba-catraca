# PRD — Catraca

> Product Requirements Document. Transforma o brief (arquivo [`info`](../info), regras **R01–R13**)
> em features que se conectam, com grafo de dependências, waves e critérios de aceite —
> incluindo critérios **cross-feature** que provam que o que uma feature provê chega e funciona
> na que consome.

## Visão

A Catraca vende ingressos para eventos pequenos. Visitantes veem a vitrine; participantes criam
conta e compram; organizadores (vindos da seed) criam e operam eventos; parceiros compram pela API.
O pagamento passa por um **gateway simulado** e a compra é respondida **sem esperar** o gateway.

## Papéis

- **Visitante** — sem login, vê a vitrine.
- **Participante** — cria conta (nome, e-mail, senha), compra e vê os próprios ingressos.
- **Organizador** — vem da seed; cria e opera os próprios eventos.
- **Parceiro** — sistema externo, compra pela API, autenticado por `X-Api-Key`.

## Status do ingresso (rótulo / valor na API)

`pendente`/`pending`, `confirmado`/`confirmed`, `recusado`/`declined`, `cancelado`/`cancelled`,
`estornado`/`refunded`. `checkedIn` é informação à parte (não é status).

---

## Features

### F01 — Fundação & Infra
Infra do projeto e harness.
- **Provê:** schema do banco + migrations; seed idempotente (2 organizadores, 1 participante, chave de parceiro); **gateway de pagamento simulado** (comportamento pelo final do cartão, resposta assíncrona); configuração; Docker Compose; scripts `up`/`down`/`gates`; `AGENTS.md`.
- **Consome:** —

### F02 — Contas & Sessão
Identidade e acesso.
- **Provê:** cadastro/login/logout de participante; login de organizador (seed); sessão por cookie; middleware de autorização (visitante / participante / organizador).
- **Consome:** F01 (tabela `users` + seed).

### F03 — Eventos, Compra-core & Cancelamento
Núcleo de domínio.
- **Provê:** ciclo de vida do evento (rascunho→publicado→cancelado) com validações (R01, R02, R03); página de gestão com URL própria (R04); **serviço de compra/ingresso** com ocupação atômica de vaga (R05, R06, R07, R08) e código único (R09); cancelamento irreversível com reconciliação assíncrona (R11); isolamento por organizador (R13).
- **Consome:** F01 (schema, gateway), F02 (identidade do organizador).

### F04 — Vitrine & Compra (participante)
Experiência do participante na web.
- **Provê:** vitrine de eventos publicados; fluxo de compra pela web; "Meus ingressos"; mensagem "Ingressos esgotados".
- **Consome:** F01 (gateway), F02 (sessão do participante), F03 (eventos + serviço de compra).

### F05 — API de Parceiros
Contrato HTTP fixo para parceiros.
- **Provê:** `GET /api/partner/events`, `POST /api/partner/events/{id}/purchases`, `GET /api/partner/tickets/{id}`; auth `X-Api-Key`; erros 401/404/409/422 na ordem fixa.
- **Consome:** F01 (gateway, chave de parceiro), F03 (eventos + serviço de compra).

### F06 — Check-in & Painel
Operação do evento pelo organizador.
- **Provê:** check-in por código com mensagens exatas e ordem (R10); painel do evento (R12).
- **Consome:** F03 (estados de evento/ingresso), F04 (ingressos da vitrine), F05 (ingressos da API).

---

## Grafo de dependências

```
                 ┌──────────────────────────────┐
                 │             F01               │
                 │       Fundação & Infra        │
                 └───┬───────────┬───────────┬───┘
                     │           │           │
                     ▼           │           │
                 ┌───────┐       │           │
                 │  F02  │       │           │
                 │ Contas│       │           │
                 └───┬───┘       │           │
                     ▼           ▼           │
                 ┌───────────────────┐       │
                 │        F03        │◄──────┘
                 │ Eventos/Compra/   │
                 │   Cancelamento    │
                 └───┬───────────┬───┘
            ┌────────┘           └────────┐
            ▼                             ▼
      ┌───────────┐                 ┌───────────┐
      │    F04    │                 │    F05    │   ◄── WAVE PARALELA
      │  Vitrine  │                 │ API Parc. │
      └─────┬─────┘                 └─────┬─────┘
            └────────────┬────────────────┘
                         ▼
                   ┌───────────┐
                   │    F06    │
                   │ Check-in  │
                   │ & Painel  │
                   └───────────┘
```

Arestas (consumidor → provedor): F02→F01, F03→F01, F03→F02, F04→F01, F04→F02, F04→F03,
F05→F01, F05→F03, F06→F03, F06→F04, F06→F05.

## Waves

| Wave | Features | Paralela? |
|---|---|---|
| 1 | F01 | não |
| 2 | F02 | não |
| 3 | F03 | não |
| **4** | **F04, F05** | **sim** (branches separadas + PRs) |
| 5 | F06 | não |

A Wave 4 satisfaz a exigência de ao menos uma wave com duas ou mais features em paralelo:
F04 e F05 só dependem de features de waves anteriores (F01–F03) e **não dependem uma da outra**.

---

## Critérios de aceite por feature

Cada critério cita a(s) regra(s) que verifica e, quando aplicável, o passo do *Fluxo do avaliador*.

### F01 — Fundação & Infra
- **AC-F01-1** — Em clone limpo, o comando de subida deixa o produto acessível em `$WEB` com a seed carregada, sem nenhum passo extra. _(Fluxo 1)_
- **AC-F01-2** — Depois de derrubar, subir de novo funciona sem erro, inclusive a seed (idempotente); o derrubar encerra tudo (nenhuma porta responde, nenhum container do projeto roda). _(Fluxo 17)_
- **AC-F01-3** — O comando de gates passa na `main` e roda testes automatizados. _(Fluxo 17)_
- **AC-F01-4** — O produto sobe e vende no modo simulado, sem nenhuma chave de pagamento real. _(Fluxo 1, 5)_
- **AC-F01-5** — O `AGENTS.md` da raiz tem os comandos de subir/derrubar/gates e o mapa dos artefatos; o `CLAUDE.md` aponta para ele. _(Fluxo 18)_
- **AC-F01-6** — O gateway simulado responde conforme o final do cartão (0001/0002/0003/0004/outros), de forma assíncrona. _(base de R06/R08)_

### F02 — Contas & Sessão
- **AC-F02-1** — Um participante cria a própria conta (nome, e-mail, senha), entra e sai. _(Fluxo 5)_
- **AC-F02-2** — Organizador entra com as credenciais da seed; não existe cadastro de organizador pelo produto.
- **AC-F02-3 (R13)** — Visitante e participante não acessam a área de organizador. _(Fluxo 11)_

### F03 — Eventos, Compra-core & Cancelamento
- **AC-F03-1 (R01)** — Evento exige nome, data/hora de início **no futuro**, local, lotação (inteiro ≥ 1) e preço (> 0); data no passado é rejeitada ao criar **e** ao editar. _(Fluxo 3)_
- **AC-F03-2 (R02)** — Evento nasce rascunho; só publicado e não cancelado aparece na vitrine/API e aceita compras. _(Fluxo 2, 4)_
- **AC-F03-3 (R03)** — Reduzir a lotação abaixo das vagas ocupadas é rejeitado; aumentar é aceito; mudança de preço vale só para compras posteriores. _(Fluxo 9)_
- **AC-F03-4 (R04)** — Cada evento tem página de gestão com URL própria (editar, publicar, cancelar, check-in, painel). _(Fluxo 10)_
- **AC-F03-5 (R05)** — Vagas ocupadas = pendentes + confirmados; disponíveis = lotação − ocupadas; em evento cancelado, disponíveis = 0. _(Fluxo 6, 8, 9)_
- **AC-F03-6 (R06)** — A compra é de um ingresso, nasce pendente, já ocupa vaga e é respondida sem esperar o gateway. _(Fluxo 5, 6)_
- **AC-F03-7 (R07)** — Sem vaga, a compra é recusada; as vagas ocupadas nunca passam da lotação, mesmo com compras simultâneas. _(Fluxo 7, 15)_
- **AC-F03-8 (R08)** — Gateway aprova → confirmado; recusa → recusado e a vaga é liberada. _(Fluxo 5, 8)_
- **AC-F03-9 (R09)** — Cada ingresso tem um código único usado no check-in. _(Fluxo 5)_
- **AC-F03-10 (R11)** — Cancelar um evento publicado é irreversível (sai da vitrine/API, não vende mais, não edita); em ≤10s confirmados→estornados e pendentes→cancelados; resposta do gateway que chegue depois não muda o status. _(Fluxo 12, 13, 14)_
- **AC-F03-11 (R13)** — Cada organizador só vê/opera os próprios eventos, inclusive via URL direta da página de gestão de outro. _(Fluxo 11)_

### F04 — Vitrine & Compra
- **AC-F04-1 (R02)** — A vitrine mostra apenas eventos publicados e não cancelados. _(Fluxo 2, 4)_
- **AC-F04-2 (R06, R08)** — A compra pela vitrine nasce pendente e fica confirmada em ≤5s com o cartão final 0001. _(Fluxo 5)_
- **AC-F04-3 (R07)** — Sem vaga, a vitrine exibe "Ingressos esgotados". _(Fluxo 7)_
- **AC-F04-4 (R09)** — "Meus ingressos" mostra, para cada ingresso comprado, o evento, o status e o código. _(Fluxo 5)_

### F05 — API de Parceiros
- **AC-F05-1** — Sem o cabeçalho `X-Api-Key` ou com chave inválida, as três rotas respondem 401 `{"error":"unauthorized"}`. _(Fluxo 16)_
- **AC-F05-2 (R02, R05)** — `GET /events` lista só publicados não cancelados, com `availableSeats` = vagas disponíveis de R05. _(Fluxo 2, 4, 6, 8)_
- **AC-F05-3 (R06, R07)** — `POST purchases` nasce `pending` (202); a ordem de erros é 422 `invalid_request` → 404 `event_not_available` → 409 `sold_out`. _(Fluxo 6, 7, 13, 16)_
- **AC-F05-4** — `GET /tickets/{id}` segue o contrato; ticket inexistente responde 404 `ticket_not_found`. _(Fluxo 8, 16)_
- **AC-F05-5** — Compras pela API contam na lotação, no painel, no check-in e no cancelamento como as da vitrine. _(Fluxo 9, 10, 13)_

### F06 — Check-in & Painel
- **AC-F06-1 (R10)** — O check-in exibe a mensagem exata de cada situação, na ordem: inválido para este evento → evento cancelado → não confirmado → já utilizado → Entrada liberada. _(Fluxo 10, 11, 14)_
- **AC-F06-2 (R12)** — O painel conta Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita (preço vigente em cada compra) e Estornados, batendo com o estado dos ingressos. _(Fluxo 9, 14)_

---

## Critérios cross-feature (por aresta do grafo)

Cada aresta tem ao menos um critério que prova que o que o provedor oferece chega e funciona no consumidor.

- **CF-01 (F02→F01)** — O login do organizador da seed (criado no schema/seed de F01) funciona na sessão de F02. _(Fluxo 2)_
- **CF-02 (F03→F01)** — Um evento criado em F03 persiste no schema de F01 e suas compras usam o gateway simulado de F01. _(Fluxo 4, 5)_
- **CF-03 (F03→F02)** — Só um organizador autenticado por F02 cria/opera eventos em F03, e a identidade de F02 define o dono para o isolamento R13. _(Fluxo 2, 11)_
- **CF-04 (F04→F01)** — A compra pela vitrine (F04) usa o gateway de F01 e passa de pendente a confirmada em ≤5s com o cartão 0001. _(Fluxo 5)_
- **CF-05 (F04→F02)** — A compra pela vitrine exige participante logado (F02) e o ingresso aparece em "Meus ingressos" **daquela** conta. _(Fluxo 5)_
- **CF-06 (F04→F03)** — Uma vaga ocupada por compra na vitrine (F04) reduz as vagas disponíveis calculadas por F03; quando chegam a 0, a vitrine mostra "Ingressos esgotados". _(Fluxo 5, 7)_
- **CF-07 (F05→F01)** — A compra pela API (F05) usa o gateway de F01: cartão 0004 recusa em 30–40s e a vaga volta a ficar disponível. _(Fluxo 6, 8)_
- **CF-08 (F05→F03)** — A compra pela API (F05) ocupa vaga no **mesmo** contador de F03: `availableSeats` da API == R05, e 30 compras simultâneas em lotação 5 dão exatamente 5×202 e 25×409. _(Fluxo 6, 7, 15)_
- **CF-09 (F06→F03)** — O painel (F06) lê os estados definidos por F03: após cancelamento, Estornados reflete os confirmados estornados e a Receita cai conforme R12. _(Fluxo 14)_
- **CF-10 (F06→F04)** — Um ingresso confirmado via vitrine (F04) resulta em "Entrada liberada" no check-in (F06) e soma em Check-ins no painel. _(Fluxo 10)_
- **CF-11 (F06→F05)** — Um ingresso comprado via API (F05) é válido no check-in (F06) e conta no painel; um código de outro evento dá "Ingresso inválido para este evento". _(Fluxo 11)_

> Cobertura das regras: R01 (AC-F03-1), R02 (AC-F03-2, AC-F04-1, AC-F05-2), R03 (AC-F03-3),
> R04 (AC-F03-4), R05 (AC-F03-5, AC-F05-2, CF-08), R06 (AC-F03-6, AC-F04-2, AC-F05-3),
> R07 (AC-F03-7, AC-F04-3, AC-F05-3, CF-08), R08 (AC-F03-8, AC-F04-2, CF-07), R09 (AC-F03-9, AC-F04-4),
> R10 (AC-F06-1), R11 (AC-F03-10), R12 (AC-F06-2, CF-09), R13 (AC-F02-3, AC-F03-11, CF-03).

---

## Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual (nenhum critério avalia design).
- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra, mapa de assentos, cancelamento/transferência de ingresso pelo participante.
- Atualização em tempo real (recarregar a página basta).
- Fuso horário específico (o fluxo usa datas com pelo menos um dia de folga).
