# F02 — Contas & Sessão · Plano

1. `src/auth/users.ts` — acesso a `users`: `authenticate`, `createParticipant`, `findUserById`, validação de e-mail.
2. `src/auth/session.ts` — cookie de sessão assinado, `preHandler` que popula `req.currentUser`, guards `requireOrganizer`/`requireParticipant`.
3. `src/web/html.ts` — `esc`, `money` e `layout` (navegação por papel).
4. `src/web/auth-routes.ts` — `GET/POST /login`, `GET/POST /signup`, `POST /logout`.
5. Registrar sessão e rotas em `src/app.ts`.
6. `tests/auth.test.ts` — signup/login/logout, senha errada (401), e-mail inválido (400), login do organizador da seed (CF-01).
