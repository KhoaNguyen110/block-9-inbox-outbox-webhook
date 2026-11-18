// Phân loại lỗi theo MÃ lỗi, không theo nội dung thông báo (V2, quy tắc 4 và 6). Không cần Docker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, LlmHttpError, PermanentError, TransientError } from '../../shared/errors.js';

const kind = (err) => classify(err).kind;
const code = (err) => classify(err).code;

test('Lỗi tạm thời từ LLM: 429, 502, 503, 504 → TRANSIENT, giữ mã HTTP', () => {
  for (const s of [429, 502, 503, 504]) {
    assert.equal(kind(new LlmHttpError(s)), 'TRANSIENT');
    assert.equal(code(new LlmHttpError(s)), `LLM_${s}`);
  }
});

test('Lỗi vĩnh viễn từ LLM: 400, 422 → PERMANENT', () => {
  assert.equal(kind(new LlmHttpError(400)), 'PERMANENT');
  assert.equal(kind(new LlmHttpError(422)), 'PERMANENT');
});

test('Timeout khi gọi LLM (AbortSignal.timeout) → TRANSIENT LLM_TIMEOUT', () => {
  const err = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  assert.deepEqual([kind(err), code(err)], ['TRANSIENT', 'LLM_TIMEOUT']);
});

test('Lỗi mạng (fetch failed, cause ECONNREFUSED) → TRANSIENT', () => {
  const err = new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } });
  assert.deepEqual([kind(err), code(err)], ['TRANSIENT', 'NETWORK_ECONNREFUSED']);
});

test('Postgres deadlock 40P01, serialization 40001 → TRANSIENT', () => {
  assert.equal(code(Object.assign(new Error('deadlock detected'), { code: '40P01' })), 'DB_DEADLOCK');
  assert.equal(code(Object.assign(new Error('could not serialize'), { code: '40001' })), 'DB_SERIALIZATION');
  assert.equal(kind(Object.assign(new Error('x'), { code: '40P01' })), 'TRANSIENT');
});

test('Lỗi nghiệp vụ do worker ném: NO_AUDIO, INVALID_MESSAGE → PERMANENT; TransientError → TRANSIENT', () => {
  assert.deepEqual(classify(new PermanentError('NO_AUDIO', 'Video V9 không có âm thanh')).kind, 'PERMANENT');
  assert.deepEqual(classify(new PermanentError('INVALID_MESSAGE')).code, 'INVALID_MESSAGE');
  assert.deepEqual(classify(new TransientError('SOMETHING')).kind, 'TRANSIENT');
});

test('Phân loại theo mã, KHÔNG theo nội dung thông báo', () => {
  // Cùng một câu thông báo nhưng khác mã → khác loại.
  const msg = 'service unavailable, please retry later';
  assert.equal(kind(new LlmHttpError(400, { message: msg })), 'PERMANENT');
  assert.equal(kind(new LlmHttpError(503, { message: msg })), 'TRANSIENT');
  // Thông báo có chữ "permanent" nhưng là lỗi mạng → vẫn TRANSIENT.
  assert.equal(kind(Object.assign(new Error('permanent failure'), { code: 'ECONNRESET' })), 'TRANSIENT');
});

test('Lỗi không nhận ra → TRANSIENT UNKNOWN (có trần 4 lần nên cuối cùng vẫn vào DLQ)', () => {
  assert.deepEqual([kind(new Error('lạ')), code(new Error('lạ'))], ['TRANSIENT', 'UNKNOWN']);
});
