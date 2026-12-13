import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
export const hash = (body) => createHash('sha256').update(body).digest('hex');
export function sign(secret, timestamp, body) {
  return createHmac('sha256', secret).update(`${timestamp}.`, 'utf8').update(body).digest('hex');
}
export function verify(secret, timestamp, signature, body, nowSeconds = Math.floor(Date.now() / 1000), tolerance = 300) {
  if (typeof timestamp !== 'string' || !/^(0|[1-9]\d{0,15})$/.test(timestamp)) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(nowSeconds - seconds) > tolerance) return false;
  if (typeof signature !== 'string' || !/^[a-fA-F0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(secret, timestamp, body), 'hex'));
}
const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const id = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
export function validPayload(p) {
  return record(p) && id(p.event_id) && p.type === 'summary.completed' && p.schema_version === 1
    && typeof p.occurred_at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(p.occurred_at)
    && Number.isFinite(Date.parse(p.occurred_at)) && new Date(p.occurred_at).toISOString().slice(0, 19) === p.occurred_at.slice(0, 19)
    && record(p.data) && id(p.data.job_id) && id(p.data.video_id)
    && Number.isSafeInteger(p.data.version) && p.data.version > 0
    && typeof p.data.summary === 'string' && p.data.summary.trim().length > 0;
}
