import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { runtime, roles } from './runtime.js';

export function createJournal(getCurrent) {
  const file = process.env.WEBHOOK_DEMO_RUN_FILE;
  const seenLogs = new Set(), seenRows = new Set();
  let pending = Promise.resolve(), writeError, scanning = false;
  const persist = () => {
    const value = getCurrent();
    if (!file || !value) return;
    const data = JSON.stringify(value, null, 2) + '\n';
    pending = pending.then(async () => {
      await mkdir(path.dirname(file), { recursive: true });
      // writeFile avoids Windows EPERM on repeated atomic renames of the live run file.
      await writeFile(file, data);
    }).catch((error) => { writeError = error; });
  };
  const event = (component, action, status = 'RUNNING', data = {}, at = new Date().toISOString()) => {
    const current = getCurrent();
    if (!current) return;
    current.timeline ||= [];
    current.timeline.push({ sequence: current.timeline.length + 1, at, component, action, status, outcome: status, ...data });
    current.updated_at = new Date().toISOString();
    if (status === 'RUNNING') current.phase = action;
    persist();
  };
  async function scanLogs() {
    if (scanning) return;
    scanning = true;
    try {
      for (const role of roles) {
        let content;
        try { content = await readFile(path.join(runtime, `${role}.log`), 'utf8'); }
        catch (error) { if (error.code === 'ENOENT') continue; throw error; }
        for (const line of content.split('\n')) {
          if (!line.trim() || seenLogs.has(`${role}:${line}`)) continue;
          let row;
          try { row = JSON.parse(line); } catch { continue; }
          seenLogs.add(`${role}:${line}`);
          if (row.event === 'inbox_committed') event('receiver-api', row.duplicate ? 'Nhận bản sao; giữ nguyên dòng Inbox đã lưu' : 'Receiver đã commit Inbox', row.duplicate ? 'WARN' : 'SUCCESS',
            { type: 'inbox_committed', event_id: row.event_id, duplicate: row.duplicate, source: 'process_log' }, row.at);
          if (row.event === 'webhook_response') event('relay', `Relay nhận HTTP ${row.status}`, row.status < 300 ? 'SUCCESS' : row.status === 429 ? 'WARN' : 'ERROR',
            { type: 'webhook_response', event_id: row.event_id, attempt_id: row.attempt_id, http_status: row.status, replay_round: row.replay_round, attempt_no: row.attempt_no, source: 'process_log' }, row.at);
          if (row.event === 'webhook_error') event('relay', 'Relay chưa nhận được phản hồi HTTP', 'ERROR',
            { type: 'webhook_error', event_id: row.event_id, attempt_id: row.attempt_id, detail: row.detail, source: 'process_log' }, row.at);
          if (row.event === 'marker') {
            getCurrent().processes[role] = { role, pid: row.pid, running: true, status: 'PAUSED', marker: row.name };
            event(role, `Process chạm marker ${row.name}`, 'WARN',
              { type: 'marker', marker: row.name, pid: row.pid, source: 'process_log' }, row.at);
          }
        }
      }
    } finally { scanning = false; }
  }
  function observeRows(snapshot) {
    for (const attempt of snapshot.sender.attempts) {
      const key = `attempt:${attempt.attempt_id}:${attempt.outcome}`;
      if (seenRows.has(key)) continue;
      seenRows.add(key);
      const label = attempt.outcome === 'STARTED' ? `Bắt đầu gửi lần ${attempt.attempt_no}, vòng ${attempt.replay_round}`
        : attempt.outcome === 'UNKNOWN' ? 'Attempt dang dở được ghi nhận UNKNOWN sau restart'
          : `Attempt ${attempt.attempt_no}, vòng ${attempt.replay_round}: ${attempt.outcome}`;
      const status = attempt.outcome === 'STARTED' ? 'RUNNING' : attempt.outcome === 'ACKNOWLEDGED' ? 'SUCCESS'
        : attempt.outcome === 'UNKNOWN' ? 'WARN' : 'ERROR';
      event('relay', label, status, { type: 'attempt', attempt_id: attempt.attempt_id, event_id: attempt.event_id,
        replay_round: attempt.replay_round, attempt_no: attempt.attempt_no, http_status: attempt.http_status, outcome: attempt.outcome, source: 'database' },
      new Date(attempt.finished_at || attempt.started_at).toISOString());
    }
    for (const inbox of snapshot.receiver.inbox) {
      if (inbox.status !== 'PROCESSED' || seenRows.has(`processed:${inbox.event_id}`)) continue;
      seenRows.add(`processed:${inbox.event_id}`);
      const projection = snapshot.receiver.video_summaries.find((p) => p.video_id === inbox.payload.data.video_id);
      const old = projection && projection.version > inbox.payload.data.version;
      event('receiver-worker', old ? 'Đã xử lý sự kiện cũ; giữ version mới hơn' : 'Worker đã commit projection và PROCESSED', old ? 'WARN' : 'SUCCESS',
        { type: 'processed', event_id: inbox.event_id, version: projection?.version, applied_count: projection?.applied_count, source: 'database' });
    }
    persist();
  }
  return { event, persist, scanLogs, observeRows, flush: async () => { await pending; if (writeError) throw writeError; } };
}
