export const config = {
  senderPort: Number(process.env.WEBHOOK_SENDER_PORT || 3100),
  receiverPort: Number(process.env.WEBHOOK_RECEIVER_PORT || 3200),
  senderDb: process.env.WEBHOOK_SENDER_DATABASE_URL || 'postgres://webhook_sender:local-lab-sender@127.0.0.1:55433/webhook_sender',
  receiverDb: process.env.WEBHOOK_RECEIVER_DATABASE_URL || 'postgres://webhook_receiver:local-lab-receiver@127.0.0.1:55433/webhook_receiver',
  source: process.env.WEBHOOK_SOURCE || 'summary-sender',
  secret: process.env.WEBHOOK_SECRET,
  timeoutMs: 2000,
  maxAttempts: 4,
  retryMs: [1000, 3000, 9000],
  toleranceSeconds: 300,
};
export const receiverUrl = `http://127.0.0.1:${config.receiverPort}`;
export function requireSecret() {
  if (!config.secret || Buffer.byteLength(config.secret) < 32) throw new Error('WEBHOOK_SECRET must contain at least 32 bytes. Use npm run webhook:up.');
  return config.secret;
}
