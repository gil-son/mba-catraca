# F06 — Check-in & Painel · Contrato

## Pré-requisitos
- Produto no ar (`make up`), seed carregada. `$WEB = http://localhost:3000`.
- Um evento publicado do organizador logado, com ao menos um ingresso confirmado.

## Itens verificáveis

| # | Item | Como verificar | Esperado |
|---|---|---|---|
| I1 (R10) | Entrada liberada | check-in de um código confirmado | "Entrada liberada"; painel Check-ins +1. |
| I2 (R10) | Já utilizado | repetir o mesmo código | "Ingresso já utilizado". |
| I3 (R10) | Não confirmado | check-in de um código pendente | "Ingresso não confirmado". |
| I4 (R10) | Inválido para este evento | código inexistente, ou de outro evento | "Ingresso inválido para este evento". |
| I5 (R10) | Evento cancelado | check-in em evento cancelado | "Evento cancelado". |
| I6 (R12) | Painel | contagens e receita conferidas com o estado | Confirmados/Pendentes/Check-ins/Vagas/Receita/Estornados corretos. |
| I7 (R12/R11, CF-09) | Cancelamento no painel | após cancelar: Receita 0, Estornados = confirmados anteriores, Vagas 0 | Conforme. |
| I8 (R13) | Check-in só pelo dono | POST checkin em evento de outro organizador | 404. |
| I9 | Gates | `make gates` | tests/checkin.test.ts passa (# fail 0). |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F06-1 (R10) | I1, I2, I3, I4, I5 |
| AC-F06-2 (R12) | I6, I7 |
| CF-09 (F06→F03) | I7 |
| CF-10 (F06→F04) | I1 (ingresso da vitrine) |
| CF-11 (F06→F05) | I1/I4 (ingresso da API; código de outro evento) |
