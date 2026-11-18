// QĐ-23: marker để tắt worker THẬT đúng tại một điểm.
// Khi PAUSE_AT trùng tên marker và đây là lần xử lý đầu tiên của message, worker in MARKER_REACHED rồi đứng chờ mãi.
// Script demo đọc log thấy dòng này thì chạy `docker compose kill worker1` (SIGKILL): process chết ngay,
// không chạy catch/finally nào, giống hệt mất điện. Ném exception thì không giống process bị tắt.
// Chỉ dừng ở lần xử lý đầu tiên, nên bật lại với cùng cấu hình thì lần giao lại chạy thẳng qua.
export const MARKERS = ['before_llm_call', 'after_llm_before_commit', 'after_commit_before_ack'];

export function createMarkers({ pauseAt, log }) {
  if (pauseAt && !MARKERS.includes(pauseAt)) throw new Error(`PAUSE_AT không hợp lệ: ${pauseAt}`);
  return async function marker(name, ctx) {
    if (pauseAt !== name || ctx.attemptNo !== 1) return;
    log('MARKER_REACHED', { marker: name, job_id: ctx.jobId, message_id: ctx.messageId, correlation_id: ctx.correlationId, attempt_no: ctx.attemptNo });
    await new Promise(() => {}); // đứng chờ cho đến khi bị kill từ bên ngoài
  };
}
