// Topology RabbitMQ (QĐ-15): queue chính, ba queue retry TTL cố định, DLQ. Tất cả durable.
// Mọi message đi qua exchange mặc định (""), routing key = tên queue.
export const MAIN_QUEUE = 'summaries';
export const DLQ = 'summaries.dlq';
export const retryQueueName = (delayMs) => `summaries.retry.${delayMs / 1000}s`;

export function allQueues(delays) {
  return [MAIN_QUEUE, ...delays.map(retryQueueName), DLQ];
}

export async function assertTopology(ch, delays) {
  await ch.assertQueue(MAIN_QUEUE, { durable: true });
  for (const delay of delays) {
    // Không worker nào đọc queue retry. Message nằm đó đến hết TTL thì broker dead-letter về queue chính.
    // TTL cố định theo queue (không theo từng message) để tránh message chờ 9 s chặn message chờ 1 s phía sau.
    await ch.assertQueue(retryQueueName(delay), {
      durable: true,
      arguments: {
        'x-message-ttl': delay,
        'x-dead-letter-exchange': '',
        'x-dead-letter-routing-key': MAIN_QUEUE,
      },
    });
  }
  await ch.assertQueue(DLQ, { durable: true });
}
