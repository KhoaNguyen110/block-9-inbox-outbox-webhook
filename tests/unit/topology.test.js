// Topology RabbitMQ (QĐ-15) và cấu hình mặc định. Không cần Docker: dùng channel giả ghi lại lời gọi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertTopology, allQueues, retryQueueName, MAIN_QUEUE, DLQ } from '../../shared/topology.js';
import { config } from '../../shared/config.js';
import { MARKERS } from '../../services/worker/markers.js';

test('Cấu hình mặc định đúng policy của đề: prefetch 1, retry 1/3/9 s, tối đa 4 lần, confirm 5 s', () => {
  assert.equal(config.prefetch, 1);
  assert.deepEqual(config.retryDelaysMs, [1000, 3000, 9000]);
  assert.equal(config.maxAttempts, 4);
  assert.equal(config.confirmTimeoutMs, 5000);
});

test('Năm queue, tất cả durable; ba queue retry có TTL cố định và dead-letter về queue chính', async () => {
  const declared = [];
  const fakeChannel = { assertQueue: async (name, opts) => { declared.push({ name, ...opts }); } };
  await assertTopology(fakeChannel, [1000, 3000, 9000]);

  assert.deepEqual(declared.map((q) => q.name), allQueues([1000, 3000, 9000]));
  assert.deepEqual(declared.map((q) => q.name), [MAIN_QUEUE, 'summaries.retry.1s', 'summaries.retry.3s', 'summaries.retry.9s', DLQ]);
  assert.ok(declared.every((q) => q.durable === true), 'mọi queue phải durable');
  for (const [i, delay] of [1000, 3000, 9000].entries()) {
    const q = declared[i + 1];
    assert.equal(q.name, retryQueueName(delay));
    assert.deepEqual(q.arguments, { 'x-message-ttl': delay, 'x-dead-letter-exchange': '', 'x-dead-letter-routing-key': MAIN_QUEUE });
  }
  assert.equal(declared[0].arguments, undefined, 'queue chính không có TTL');
  assert.equal(declared[4].arguments, undefined, 'DLQ không có TTL: message nằm đó chờ người vận hành');
});

test('Ba marker để tắt worker đúng như đề', () => {
  assert.deepEqual(MARKERS, ['before_llm_call', 'after_llm_before_commit', 'after_commit_before_ack']);
});
