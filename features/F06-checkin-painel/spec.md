# F06 — Check-in & Painel · Spec

## Objetivo
Operação do evento pelo organizador: check-in por código (R10) e painel com contagens e receita (R12).
Consome os estados de F03 e as compras de F04 (vitrine) e F05 (API).

## Decisões técnicas
- **Check-in (R10):** `checkIn(eventId, code)` segue a ordem de precedência exata:
  1. código inexistente ou de outro evento → `invalid_event` ("Ingresso inválido para este evento");
  2. evento cancelado → `event_cancelled` ("Evento cancelado");
  3. ingresso não confirmado → `not_confirmed` ("Ingresso não confirmado");
  4. já utilizado → `already_used` ("Ingresso já utilizado");
  5. caso contrário → `granted` ("Entrada liberada"), marcando `checked_in` em transação com `FOR UPDATE`
     (evita dupla entrada sob concorrência).
- **Painel (R12):** `eventPanel(eventId)` com uma query agregada (`FILTER`): Confirmados, Pendentes,
  Check-ins (confirmados com check-in), Vagas disponíveis (R05), Receita (soma de `price_cents` dos
  confirmados — preço vigente de cada compra), Estornados.
- **Integração sem acoplar F03:** usa o ponto de extensão `managementSections` (de F03) para injetar o
  painel e o campo de check-in na página de gestão. Em evento cancelado, mostra "Evento cancelado" no
  lugar do campo (R10). O POST `/organizer/eventos/:id/checkin` exige o dono (R13) e mostra a mensagem
  do resultado + o painel atualizado.

## Cross-feature
- CF-09 (→F03): o painel lê os estados definidos por F03 (após cancelamento, Estornados reflete e Receita cai).
- CF-10 (→F04): ingresso confirmado via vitrine → "Entrada liberada" e soma em Check-ins.
- CF-11 (→F05): ingresso comprado via API é válido no check-in e conta no painel; código de outro evento → inválido.
