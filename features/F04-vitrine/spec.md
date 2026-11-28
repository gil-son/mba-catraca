# F04 — Vitrine & Compra (participante) · Spec

## Objetivo
Experiência do participante na web: ver a vitrine de eventos publicados, comprar um ingresso e
acompanhar "Meus ingressos". Consome o serviço de compra de F03, a sessão de F02 e o gateway de F01.

## Decisões técnicas
- **Vitrine `GET /`** (R02): lista só `listPublishedEvents()` (publicados e não cancelados), com
  vagas disponíveis (R05). Quando `availableSeats <= 0`, mostra **"Ingressos esgotados"** no lugar da compra.
- **Detalhe `GET /eventos/:id`**: mostra o evento; se esgotado, "Ingressos esgotados"; se o visitante não
  estiver logado como participante, convida a entrar.
- **Compra `POST /eventos/:id/comprar`** (R06): exige participante logado (`requireParticipant`, de F02);
  valida o cartão (16 dígitos); chama `createPurchase(channel='web', buyerUserId, buyerEmail, cardNumber)`.
  Em `sold_out` mostra "Ingressos esgotados". Redireciona para `/meus-ingressos`. A resposta não espera o gateway.
- **"Meus ingressos" `GET /meus-ingressos`** (R09): lista os ingressos do participante com evento, status
  (rótulo pt-BR) e código. Recarregar a página reflete a confirmação (sem tempo real).

## Cross-feature
- CF-04 (→F01): a compra usa o gateway simulado; com 0001 confirma em ≤5s.
- CF-05 (→F02): a compra exige participante logado e aparece em "Meus ingressos" **daquela** conta.
- CF-06 (→F03): a vaga ocupada pela compra reduz as vagas disponíveis; em 0, aparece "Ingressos esgotados".
