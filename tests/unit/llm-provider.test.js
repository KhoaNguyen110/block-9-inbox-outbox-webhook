import test from 'node:test';
import assert from 'node:assert/strict';
import { createSummarizer, llmCapabilities } from '../../shared/llm.js';
import { classify } from '../../shared/errors.js';

const configured = { mockLlmUrl: 'http://mock.test', llmTimeoutMs: 1000, realLlmProvider: 'gemini',
  realLlmBaseUrl: 'https://provider.test/v1beta', realLlmModel: 'configured-model', realLlmApiKey: 'fake-test-key', realLlmTimeoutMs: 2000 };
const input = { job_id: 1, video_id: 'V1', version: 1, text: '', source_url: 'https://youtu.be/dQw4w9WgXcQ', options: { mode: 'real' } };
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('default mock jobs keep using the existing mock endpoint even when real credentials exist', async () => {
  const calls = [];
  const summarize = createSummarizer(configured, async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) }); return jsonResponse({ summary: 'mock result' });
  });
  assert.equal(await summarize({ ...input, options: {} }), 'mock result');
  assert.equal(calls[0].url, 'http://mock.test/v1/summarize');
  assert.equal(calls[0].body.job_id, 1);
});
test('Gemini real mode passes only canonical public YouTube input and excludes thought steps from stored summary', async () => {
  let sent;
  const summarize = createSummarizer(configured, async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return jsonResponse({ status: 'completed', steps: [
      { type: 'thought', content: [{ type: 'text', text: 'internal reasoning' }] },
      { type: 'model_output', content: [{ type: 'text', text: 'Kết quả từ video.' }] },
    ] });
  });
  assert.equal(await summarize(input), 'Kết quả từ video.');
  assert.equal(sent.url, 'https://provider.test/v1beta/interactions');
  assert.equal(sent.options.headers['x-goog-api-key'], 'fake-test-key');
  assert.equal(sent.options.redirect, 'error');
  assert.equal(sent.body.store, false);
  assert.deepEqual(sent.body.input.find((v) => v.type === 'video'), { type: 'video', uri: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
});
test('unconfigured real mode fails without making any network call or falling back to mock', async () => {
  let calls = 0;
  const settings = { ...configured, realLlmApiKey: '' };
  const summarize = createSummarizer(settings, async () => { calls++; throw new Error('must not call'); });
  assert.equal(llmCapabilities(settings).real_configured, false);
  assert.ok(!JSON.stringify(llmCapabilities(configured)).includes('fake-test-key'));
  await assert.rejects(summarize(input), (error) => error.code === 'REAL_LLM_NOT_CONFIGURED');
  assert.equal(calls, 0);
});
test('OpenAI-compatible mode requires actual transcript and sends server-side credentials only to its configured endpoint', async () => {
  let sent;
  const settings = { ...configured, realLlmProvider: 'openai', realLlmBaseUrl: 'https://provider.test/v1' };
  const summarize = createSummarizer(settings, async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) }; return jsonResponse({ choices: [{ message: { content: 'Bản tóm tắt thật.' } }] });
  });
  await assert.rejects(summarize(input), (error) => error.code === 'TRANSCRIPT_REQUIRED');
  assert.equal(await summarize({ ...input, text: 'Nội dung bản chép lời.' }), 'Bản tóm tắt thật.');
  assert.equal(sent.url, 'https://provider.test/v1/chat/completions');
  assert.equal(sent.body.messages[1].content, 'Nội dung bản chép lời.');
});
test('real HTTP failure retains retry policy while credentials errors remain permanent', async () => {
  for (const [status, kind] of [[401, 'PERMANENT'], [403, 'PERMANENT'], [429, 'TRANSIENT'], [503, 'TRANSIENT']]) {
    const summarize = createSummarizer(configured, async () => jsonResponse({ error: { message: 'not logged' } }, status));
    await assert.rejects(summarize(input), (error) => classify(error).kind === kind && classify(error).code === `LLM_${status}`);
  }
});
test('real incomplete or empty provider responses are never stored as successful summaries', async () => {
  for (const body of [{ status: 'incomplete', steps: [] }, { status: 'completed', steps: [] }, { status: 'completed', steps: [{ type: 'thought', content: [{ type: 'text', text: 'hidden' }] }] }]) {
    const summarize = createSummarizer(configured, async () => jsonResponse(body));
    await assert.rejects(summarize(input), (error) => ['LLM_INCOMPLETE', 'LLM_INVALID_RESPONSE'].includes(error.code));
  }
});
