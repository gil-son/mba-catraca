// Configuração central do produto, lida do ambiente.
export interface Config {
  port: number;
  databaseUrl: string;
  sessionSecret: string;
  partnerApiKey: string;
  gatewayFast: boolean;
}

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return v;
}

export const config: Config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL', 'postgres://catraca:catraca@localhost:5432/catraca'),
  sessionSecret: required('SESSION_SECRET', 'dev-session-secret-change-me-please-32chars'),
  partnerApiKey: required('PARTNER_API_KEY', 'partner-key-catraca-dev'),
  gatewayFast: process.env.CATRACA_GATEWAY_FAST === '1',
};
