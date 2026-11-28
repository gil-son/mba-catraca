# F02 — Contas & Sessão · Contrato

## Pré-requisitos
- Produto no ar (`make up`), seed carregada.
- `$WEB = http://localhost:3000`.

## Itens verificáveis

| # | Item | Como verificar | Esperado |
|---|---|---|---|
| I1 | Cadastro de participante | `GET /signup`; `POST /signup` (name, email novo, password ≥6) | Redireciona (302) e seta cookie `sid`. |
| I2 | Login/logout | `POST /login` com a conta criada; depois `POST /logout` | 302 com cookie; logout limpa a sessão. |
| I3 | Sessão identifica o usuário | `GET /login` com o cookie | A página mostra o nome do usuário logado. |
| I4 | Senha errada | `POST /login` com senha incorreta | 401. |
| I5 | E-mail inválido no cadastro | `POST /signup` com `email=nao-eh-email` | 400. |
| I6 | Login do organizador da seed (CF-01) | `POST /login` com `organizador-a@catraca.local` / `senha-org-a` | 302 → `/organizer`, cookie setado. |
| I7 | Guard de organizador (R13 parcial) | acesso de participante/visitante à área de organizador (verificado em conjunto com F03: rota `/organizer`) | Participante → 403; visitante → redirect `/login`. |
| I8 | Testes automatizados | `npm run test` (via `make gates`) | `tests/auth.test.ts` passa. |

## Mapeamento critério → item

| Critério (PRD) | Item(ns) |
|---|---|
| AC-F02-1 | I1, I2, I3, I4, I5, I8 |
| AC-F02-2 | I6 |
| AC-F02-3 (R13) | I7 |
| CF-01 (F02→F01) | I6 |

> Observação: I7 (guard efetivo em `/organizer`) depende da existência das rotas de organizador,
> entregues em F03; o contrato de F03 cobre o isolamento completo (AC-F03-11).
