# F03 — Eventos, Compra-core & Cancelamento · Spec

## Objetivo
Núcleo de domínio: ciclo de vida do evento, serviço de compra/ingresso com ocupação atômica de
vaga (R07) e cancelamento irreversível com reconciliação assíncrona (R11). É consumido por F04
(vitrine), F05 (API) e F06 (check-in/painel).

## Decisões técnicas

### Eventos (R01–R04, R13)
- `events` com `status` draft→published→cancelled. Nasce rascunho (R02).
- Validação (R01): nome, `starts_at` **no futuro** (criação e edição), local, lotação inteiro ≥ 1, preço > 0.
- R03: edição não deixa a lotação ficar abaixo das vagas ocupadas; preço é snapshotado por ingresso
  (`tickets.price_cents`), então mudança de preço só vale para compras posteriores.
- R04: página de gestão com URL própria `/organizer/eventos/:id`.
- R13: toda leitura/operação passa por `getOwnedEvent`, que compara `organizer_id` com o usuário logado;
  acesso de outro organizador (ou via URL direta) responde 404 sem vazar dados.

### Compra e vaga (R05–R09) — a garantia de R07
- **Ocupação atômica:** `createPurchase` abre uma transação, faz `SELECT ... FOR UPDATE` na linha do
  **evento** (serializando compras concorrentes do mesmo evento), conta as vagas ocupadas
  (pendentes + confirmados) e só insere o ingresso se `ocupadas < lotação`. Isso garante que as vagas
  ocupadas nunca passam da lotação, mesmo sob 30 compras simultâneas (R07).
- A compra nasce **pendente**, já ocupando vaga (R05/R06), com o preço vigente (R03) e um **código único**
  (R09, com `SAVEPOINT` + retry em caso de colisão).
- **Resposta assíncrona:** o gateway (F01) é agendado **após o commit**; a compra é respondida sem esperar.
- `resolveGateway` só transiciona ingressos ainda `pending` → `confirmed`/`declined` (R08). Recusa libera a vaga
  (porque `declined` não conta como ocupada).

### Cancelamento (R11)
- `cancelEvent` (irreversível): em transação, trava o evento e **todos os ingressos ativos**
  (`FOR UPDATE`), marca o evento `cancelled`, então confirmados→`refunded` e pendentes→`cancelled`.
- Travar os ingressos antes fecha a corrida com o gateway: qualquer `resolveGateway` tardio encontra
  status ≠ `pending` e é ignorado — o status não muda depois (R11).

### Recuperação
- `recoverPendingTickets` reagenda o gateway para ingressos `pending` após um restart (os timers em
  memória se perdem), evitando ingressos presos.

## Prova de R07
- Teste automatizado `tests/purchase.test.ts`: 30 `createPurchase` concorrentes (Promise.allSettled) em
  evento de lotação 5, em duas rodadas → exatamente 5 aceitos e 25 `sold_out`.
- Verificação de ponta a ponta pela API: `scripts/load-test.sh` (passo 15 do Fluxo do avaliador).
