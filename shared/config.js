// Cấu hình đọc từ biến môi trường. Giá trị mặc định dùng khi chạy trên máy (ngoài Docker), trỏ vào các cổng loopback.
const env = process.env;
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const realProvider = env.REAL_LLM_PROVIDER || 'gemini';

export const config = {
  databaseUrl: env.DATABASE_URL ?? 'postgres://app:app@127.0.0.1:55432/app',
  amqpUrl: env.AMQP_URL ?? 'amqp://app:app@127.0.0.1:5672',
  mockLlmUrl: env.MOCK_LLM_URL ?? 'http://127.0.0.1:4000',
  port: num(env.PORT, 3000),

  confirmTimeoutMs: num(env.CONFIRM_TIMEOUT_MS, 5000), // QĐ-06: chờ publisher confirm tối đa 5 s rồi trả 503
  llmTimeoutMs: num(env.LLM_TIMEOUT_MS, 10000),        // quá thời gian thì coi là lỗi tạm thời
  realLlmProvider: realProvider,
  realLlmApiKey: env.REAL_LLM_API_KEY || '',
  realLlmModel: env.REAL_LLM_MODEL || (realProvider === 'gemini' ? 'gemini-4-hydrogen' : ''),
  realLlmBaseUrl: env.REAL_LLM_BASE_URL || (realProvider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta' : 'https://api.openai.com/v1'),
  realLlmTimeoutMs: num(env.REAL_LLM_TIMEOUT_MS, 120000),
  prefetch: num(env.PREFETCH, 1),                      // QĐ-11
  maxAttempts: num(env.MAX_ATTEMPTS, 4),               // quy tắc 5, tính từ lần replay gần nhất (QĐ-18)
  retryDelaysMs: (env.RETRY_DELAYS_MS || '1000,3000,9000').split(',').map(Number), // quy tắc 4

  workerId: env.WORKER_ID ?? 'W1',
  pauseAt: env.PAUSE_AT || null,                       // QĐ-23: marker dừng chờ để bị kill từ ngoài
  heartbeatMs: 5000,
  workerDeadMs: 15000,
};
