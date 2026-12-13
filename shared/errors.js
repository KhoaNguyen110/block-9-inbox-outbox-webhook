// Phân loại lỗi theo MÃ lỗi, không theo nội dung thông báo (QĐ-14).

export class AppError extends Error {
  constructor(kind, code, message) {
    super(message ?? code);
    this.kind = kind; // 'TRANSIENT' | 'PERMANENT'
    this.code = code;
  }
}
export class TransientError extends AppError {
  constructor(code, message) { super('TRANSIENT', code, message); }
}
export class PermanentError extends AppError {
  constructor(code, message) { super('PERMANENT', code, message); }
}

// Lỗi HTTP khi gọi mock-llm.
export class LlmHttpError extends Error {
  constructor(status, body, provider = 'mock-llm') {
    super(`${provider} trả HTTP ${status}`);
    this.name = 'LlmHttpError';
    this.status = status;
    this.body = body;
  }
}

// Tín hiệu nội bộ: job đã xong từ trước (message bị giao lại). Không phải lỗi.
export class AlreadyDone extends Error {
  constructor(reason) { super(reason); this.name = 'AlreadyDone'; }
}

const NETWORK_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'EPIPE', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT']);
const PG_TRANSIENT = new Map([
  ['40P01', 'DB_DEADLOCK'],
  ['40001', 'DB_SERIALIZATION'],
  ['57P01', 'DB_ADMIN_SHUTDOWN'],
  ['53300', 'DB_TOO_MANY_CONNECTIONS'],
]);

/** @returns {{kind: 'TRANSIENT'|'PERMANENT', code: string, detail: string}} */
export function classify(err) {
  const detail = String(err?.message ?? err).slice(0, 500);

  if (err instanceof AppError) return { kind: err.kind, code: err.code, detail };

  if (err instanceof LlmHttpError) {
    const s = err.status;
    if (s === 429 || s === 502 || s === 503 || s === 504) return { kind: 'TRANSIENT', code: `LLM_${s}`, detail };
    if (s >= 500) return { kind: 'TRANSIENT', code: `LLM_${s}`, detail };
    return { kind: 'PERMANENT', code: `LLM_${s}`, detail }; // 400, 422…: gửi lại y hệt vẫn sai
  }

  // AbortSignal.timeout() ném DOMException tên TimeoutError.
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return { kind: 'TRANSIENT', code: 'LLM_TIMEOUT', detail };

  const netCode = err?.code ?? err?.cause?.code;
  if (NETWORK_CODES.has(netCode)) return { kind: 'TRANSIENT', code: `NETWORK_${netCode}`, detail };

  if (typeof err?.code === 'string' && PG_TRANSIENT.has(err.code)) return { kind: 'TRANSIENT', code: PG_TRANSIENT.get(err.code), detail };
  if (typeof err?.code === 'string' && err.code.startsWith('08')) return { kind: 'TRANSIENT', code: 'DB_CONNECTION', detail };

  // Lỗi không nhận ra: coi là tạm thời. Đã có trần 4 lần nên cùng lắm cũng vào DLQ, sửa bug xong thì replay.
  return { kind: 'TRANSIENT', code: 'UNKNOWN', detail };
}
