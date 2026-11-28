# F02 — Contas & Sessão · Spec

## Objetivo
Identidade e acesso: participante cria conta e entra; organizador entra com credenciais da seed;
visitante navega sem login. Base de autorização para R13.

## Decisões técnicas
- **Sessão:** cookie `sid` assinado (`@fastify/cookie` com `SESSION_SECRET`), `httpOnly`, `sameSite=lax`.
  Guarda apenas o `id` do usuário; o usuário é recarregado do banco a cada requisição.
- **preHandler global** popula `req.currentUser` (ou `null`) a partir do cookie.
- **Senhas:** scrypt (reaproveita `src/security/password.ts` de F01).
- **Cadastro:** só participante (organizador vem da seed — cadastro de organizador é fora de escopo).
  Valida nome (≥2), e-mail (formato) e senha (≥6). E-mail duplicado → 409.
- **Guards:** `requireOrganizer` e `requireParticipant` — visitante é redirecionado a `/login`;
  papel errado recebe 403. (O isolamento por dono do evento, R13, é aplicado em F03 usando `currentUser`.)
- **UI:** HTML server-rendered simples (`src/web/html.ts`), sem framework de template.

## Rotas
- `GET /login`, `POST /login`, `GET /signup`, `POST /signup`, `POST /logout`.
- Após login: organizador → `/organizer`; participante → `/`.

## Provê para outras features
`req.currentUser`, `setSession`/`clearSession`, `requireOrganizer`, `requireParticipant`.
