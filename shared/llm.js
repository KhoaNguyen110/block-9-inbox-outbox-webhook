import { config } from './config.js';
import { LlmHttpError } from './errors.js';

// Gọi mock-llm. Mọi lỗi đều được ném ra để worker phân loại (shared/errors.js).
export async function summarize({ job_id, video_id, version, text, options }) {
  const res = await fetch(`${config.mockLlmUrl}/v1/summarize`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ job_id, video_id, version, text, options }),
    signal: AbortSignal.timeout(config.llmTimeoutMs),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new LlmHttpError(res.status, body);
  return body.summary;
}
