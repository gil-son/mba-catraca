import { config } from '../config.js';
import { randBetween } from '../util/id.js';

// Gateway de pagamento SIMULADO. O comportamento depende do final do número do cartão:
//   0001 -> aprovado, 2-5s      0002 -> recusado, 2-5s
//   0003 -> aprovado, 30-40s    0004 -> recusado, 30-40s
//   qualquer outro -> recusado, 2-5s
// CATRACA_GATEWAY_FAST=1 encurta os atrasos (apenas para testes locais); o modo padrão
// (usado pelo avaliador) segue a tabela acima.

export function isValidCardNumber(card: unknown): card is string {
  return typeof card === 'string' && /^[0-9]{16}$/.test(card);
}

interface Decision {
  approved: boolean;
  delayMs: number;
}

function decide(card: string): Decision {
  const last4 = card.slice(-4);
  let approved: boolean;
  let slow: boolean;
  switch (last4) {
    case '0001':
      approved = true;
      slow = false;
      break;
    case '0002':
      approved = false;
      slow = false;
      break;
    case '0003':
      approved = true;
      slow = true;
      break;
    case '0004':
      approved = false;
      slow = true;
      break;
    default:
      approved = false;
      slow = false;
      break;
  }

  let delayMs: number;
  if (config.gatewayFast) {
    delayMs = slow ? randBetween(2000, 3000) : randBetween(150, 400);
  } else {
    delayMs = slow ? randBetween(30000, 40000) : randBetween(2000, 5000);
  }
  return { approved, delayMs };
}

/**
 * Processa um pagamento. Responde de forma assíncrona: agenda o callback `onResult`
 * para depois do atraso correspondente ao cartão. Quem chama NÃO espera o resultado.
 */
export function charge(card: string, onResult: (approved: boolean) => void): void {
  const { approved, delayMs } = decide(card);
  setTimeout(() => {
    Promise.resolve(onResult(approved)).catch((err) => {
      console.error('gateway: erro ao aplicar resultado', err);
    });
  }, delayMs);
}
