import { config } from './config.js';
import { LlmHttpError, PermanentError } from './errors.js';
import { youtubeVideoId } from './video-url.js';

function providerUrl(configuration, path) {
  const base = new URL(configuration.realLlmBaseUrl);
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error('Invalid REAL_LLM_BASE_URL');
  return base.href.replace(/\/$/, '') + path;
}

export function llmCapabilities(configuration = config) {
  const provider = configuration.realLlmProvider || 'gemini';
  let configured = Boolean(configuration.realLlmApiKey && configuration.realLlmModel && ['gemini', 'openai'].includes(provider));
  try { providerUrl(configuration, '/'); } catch { configured = false; }
  return { default_mode: 'mock', mock: true, real_configured: configured, provider,
    model: configuration.realLlmModel || null, supports_youtube_url: provider === 'gemini',
    requires_transcript: provider !== 'gemini', modes: ['mock', 'real'] };
}

const PROMPT = 'Tóm tắt nội dung bằng tiếng Việt. Nêu nội dung chính, các ý quan trọng và kết luận. Chỉ dựa trên nội dung video hoặc bản chép lời được cung cấp; nếu không truy cập được nội dung, hãy nói rõ thay vì suy đoán.';

export function createSummarizer(configuration = config, request = fetch) {
  return async function summarizeInput({ job_id, video_id, version, text, source_url, options }) {
    const mode = options?.mode || 'mock';
    if (!['mock', 'real'].includes(mode)) throw new PermanentError('INVALID_LLM_MODE', 'Chế độ tóm tắt không hợp lệ.');
    if (mode === 'mock') {
      const response = await request(`${configuration.mockLlmUrl}/v1/summarize`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ job_id, video_id, version, text, options }),
        signal: AbortSignal.timeout(configuration.llmTimeoutMs),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new LlmHttpError(response.status, body);
      return body.summary;
    }
    const capability = llmCapabilities(configuration);
    if (!capability.real_configured) throw new PermanentError('REAL_LLM_NOT_CONFIGURED', 'LLM thật chưa được cấu hình trên server.');
    const transcript = typeof text === 'string' ? text.trim() : '';
    const youtube = source_url && youtubeVideoId(source_url);
    if (!transcript && !(capability.supports_youtube_url && youtube)) throw new PermanentError('TRANSCRIPT_REQUIRED', 'Cần bản chép lời cho nguồn video này.');
    let url, headers, input;
    if (capability.provider === 'gemini') {
      url = providerUrl(configuration, '/interactions');
      headers = { 'content-type': 'application/json', 'x-goog-api-key': configuration.realLlmApiKey };
      const content = [{ type: 'text', text: PROMPT }];
      if (youtube) content.push({ type: 'video', uri: `https://www.youtube.com/watch?v=${youtube}` });
      if (transcript) content.push({ type: 'text', text: `Bản chép lời:\n${transcript}` });
      input = { model: configuration.realLlmModel, input: content, store: false,
        generation_config: { max_output_tokens: 1400 } };
    } else {
      url = providerUrl(configuration, '/chat/completions');
      headers = { 'content-type': 'application/json', authorization: `Bearer ${configuration.realLlmApiKey}` };
      input = { model: configuration.realLlmModel, messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: transcript }] };
    }
    const timeout = Number.isFinite(configuration.realLlmTimeoutMs) && configuration.realLlmTimeoutMs > 0 ? configuration.realLlmTimeoutMs : 120000;
    const response = await request(url, { method: 'POST', headers, body: JSON.stringify(input), redirect: 'error', signal: AbortSignal.timeout(timeout) });
    const body = await response.json().catch(() => ({}));
    // Provider error bodies can contain request data. Do not put them in logs/evidence.
    if (!response.ok) throw new LlmHttpError(response.status, { error: 'provider_error' }, capability.provider);
    let summary;
    if (capability.provider === 'gemini') {
      if (body.status && body.status !== 'completed') throw new PermanentError('LLM_INCOMPLETE', 'LLM chưa trả một kết quả hoàn chỉnh.');
      summary = typeof body.output_text === 'string' ? body.output_text : (body.steps || [])
        .filter((step) => step.type === 'model_output').flatMap((step) => step.content || [])
        .filter((content) => content.type === 'text' && typeof content.text === 'string').map((content) => content.text).join('\n');
    } else summary = body.choices?.[0]?.message?.content;
    if (typeof summary !== 'string' || !summary.trim()) throw new PermanentError('LLM_INVALID_RESPONSE', 'LLM không trả nội dung tóm tắt hợp lệ.');
    return summary.trim();
  };
}

export const summarize = createSummarizer();
