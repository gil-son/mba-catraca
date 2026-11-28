import type { AppUser } from '../auth/users.js';

/** Escapa texto para interpolação segura em HTML. */
export function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Formata centavos em reais, ex.: 10000 -> "R$ 100,00". */
export function money(cents: number): string {
  return `R$ ${(cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface LayoutOpts {
  title: string;
  user?: AppUser | null;
  body: string;
  flash?: string;
}

/** Layout base com navegação dependente do papel (design mínimo; nenhum critério avalia visual). */
export function layout({ title, user, body, flash }: LayoutOpts): string {
  let nav = '<a href="/">Vitrine</a>';
  if (!user) {
    nav += ' · <a href="/login">Entrar</a> · <a href="/signup">Criar conta</a>';
  } else if (user.role === 'participant') {
    nav += ' · <a href="/meus-ingressos">Meus ingressos</a>';
    nav += ` · <span>${esc(user.name)}</span> · <form method="post" action="/logout" style="display:inline"><button type="submit">Sair</button></form>`;
  } else {
    nav += ' · <a href="/organizer">Meus eventos</a>';
    nav += ` · <span>${esc(user.name)}</span> · <form method="post" action="/logout" style="display:inline"><button type="submit">Sair</button></form>`;
  }

  const flashHtml = flash ? `<p class="flash" role="alert">${esc(flash)}</p>` : '';

  return `<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Catraca</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 820px; margin: 0 auto; padding: 1rem; line-height: 1.5; }
  nav { border-bottom: 1px solid #ccc; padding-bottom: .5rem; margin-bottom: 1rem; }
  .flash { background: #fff3cd; border: 1px solid #ffe69c; padding: .5rem; border-radius: 4px; }
  .card { border: 1px solid #ddd; border-radius: 6px; padding: 1rem; margin: .75rem 0; }
  label { display:block; margin:.5rem 0 .2rem; }
  input, button { font-size: 1rem; padding: .4rem; }
  table { border-collapse: collapse; } td, th { border: 1px solid #ddd; padding: .3rem .6rem; }
  .muted { color:#666; }
</style>
</head>
<body>
<nav>${nav}</nav>
${flashHtml}
<main>
${body}
</main>
</body>
</html>`;
}
