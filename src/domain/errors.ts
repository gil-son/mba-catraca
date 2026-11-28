// Erros de domínio compartilhados por web e API.

export type PurchaseErrorCode = 'invalid_request' | 'event_not_available' | 'sold_out';

/** Erro de compra com código estável, usado pela API de parceiros e pela vitrine. */
export class PurchaseError extends Error {
  constructor(public readonly code: PurchaseErrorCode) {
    super(code);
    this.name = 'PurchaseError';
  }
}

/** Falhas de validação de formulário (R01), com mensagens legíveis. */
export class ValidationError extends Error {
  constructor(public readonly messages: string[]) {
    super(messages.join(' '));
    this.name = 'ValidationError';
  }
}

/** Operação sobre recurso de outro organizador ou inexistente para o ator (R13). */
export class ForbiddenError extends Error {
  constructor(message = 'forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends Error {
  constructor(message = 'not_found') {
    super(message);
    this.name = 'NotFoundError';
  }
}

/** Regra de negócio violada (ex.: editar evento cancelado, reduzir lotação abaixo do ocupado). */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}
