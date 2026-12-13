export function outcome(status) {
  if (status >= 200 && status < 300) return 'ACKNOWLEDGED';
  if (status === null || status === 429 || status >= 500) return 'RETRYABLE';
  return 'REJECTED';
}
export function retryAfterMs(header, now = Date.now()) {
  if (typeof header !== 'string') return 0;
  if (/^\d+$/.test(header)) {
    const value = Number(header) * 1000;
    return Number.isSafeInteger(value) ? value : 0;
  }
  // HTTP-date, not arbitrary strings that Date.parse accepts (e.g. "1.5").
  if (!/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(header)) return 0;
  const at = Date.parse(header);
  return Number.isFinite(at) ? Math.max(0, at - now) : 0;
}
