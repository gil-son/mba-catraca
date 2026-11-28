# F06 — Check-in & Painel · Plano

1. `src/domain/checkin.ts` — `checkIn` (R10, ordem de precedência + marcação atômica) e `eventPanel` (R12).
2. `src/web/checkin-panel.ts` — injeta painel + campo de check-in via `managementSections`; rota POST `/organizer/eventos/:id/checkin` (dono, R13) que mostra a mensagem e o painel atualizado.
3. Registrar em `src/app.ts`.
4. `tests/checkin.test.ts` — mensagens/ordem de R10 (inclusive outro evento e cancelado) e painel R12 (contagens, receita, estorno após cancelamento — CF-09/10/11).
5. Validar gates + smoke E2E (check-in na UI).
