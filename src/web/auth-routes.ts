import type { FastifyInstance } from 'fastify';
import { authenticate, createParticipant, EmailInUseError, isValidEmail } from '../auth/users.js';
import { clearSession, setSession } from '../auth/session.js';
import { esc, layout } from './html.js';

interface AuthBody {
  name?: string;
  email?: string;
  password?: string;
}

export function registerAuthRoutes(app: FastifyInstance): void {
  app.get('/login', async (req, reply) => {
    reply.type('text/html').send(
      layout({
        title: 'Entrar',
        user: req.currentUser,
        body: `
<h1>Entrar</h1>
<form method="post" action="/login">
  <label>E-mail <input type="email" name="email" required></label>
  <label>Senha <input type="password" name="password" required></label>
  <button type="submit">Entrar</button>
</form>
<p class="muted">Não tem conta? <a href="/signup">Criar conta</a></p>`,
      }),
    );
  });

  app.post<{ Body: AuthBody }>('/login', async (req, reply) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return reply.code(400).type('text/html').send(
        layout({ title: 'Entrar', user: null, flash: 'Informe e-mail e senha.', body: '<p><a href="/login">Voltar</a></p>' }),
      );
    }
    const user = await authenticate(email, password);
    if (!user) {
      return reply.code(401).type('text/html').send(
        layout({ title: 'Entrar', user: null, flash: 'Credenciais inválidas.', body: '<p><a href="/login">Voltar</a></p>' }),
      );
    }
    setSession(reply, user.id);
    reply.redirect(user.role === 'organizer' ? '/organizer' : '/');
  });

  app.get('/signup', async (req, reply) => {
    reply.type('text/html').send(
      layout({
        title: 'Criar conta',
        user: req.currentUser,
        body: `
<h1>Criar conta de participante</h1>
<form method="post" action="/signup">
  <label>Nome <input type="text" name="name" required></label>
  <label>E-mail <input type="email" name="email" required></label>
  <label>Senha <input type="password" name="password" required minlength="6"></label>
  <button type="submit">Criar conta</button>
</form>`,
      }),
    );
  });

  app.post<{ Body: AuthBody }>('/signup', async (req, reply) => {
    const { name, email, password } = req.body ?? {};
    const errors: string[] = [];
    if (!name || name.trim().length < 2) errors.push('Nome inválido.');
    if (!isValidEmail(email)) errors.push('E-mail inválido.');
    if (!password || password.length < 6) errors.push('Senha precisa de ao menos 6 caracteres.');
    if (errors.length > 0) {
      return reply.code(400).type('text/html').send(
        layout({ title: 'Criar conta', user: null, flash: errors.join(' '), body: '<p><a href="/signup">Voltar</a></p>' }),
      );
    }
    try {
      const user = await createParticipant(name!.trim(), email!, password!);
      setSession(reply, user.id);
      reply.redirect('/');
    } catch (err) {
      if (err instanceof EmailInUseError) {
        return reply.code(409).type('text/html').send(
          layout({ title: 'Criar conta', user: null, flash: 'E-mail já cadastrado.', body: `<p>${esc(email)} já tem conta. <a href="/login">Entrar</a></p>` }),
        );
      }
      throw err;
    }
  });

  app.post('/logout', async (_req, reply) => {
    clearSession(reply);
    reply.redirect('/');
  });
}
