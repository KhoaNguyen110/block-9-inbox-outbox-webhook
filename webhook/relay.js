import { randomUUID } from 'node:crypto';
import { config, receiverUrl, requireSecret } from './shared/config.js';
import { database, tx, sleep } from './shared/db.js';
import { sign, hash } from './shared/security.js';
import { outcome, retryAfterMs } from './shared/delivery.js';
import { marker } from './markers.js';

const secret = requireSecret();
const db = database(config.senderDb);
// Hold a session advisory lock for the lifetime of the single relay.
const lock = await db.connect();
lock.on('error', () => process.exit(1));
if (!(await lock.query('SELECT pg_try_advisory_lock(842042) AS locked')).rows[0].locked) throw new Error('A relay is already running');
await db.query("UPDATE delivery_attempts SET outcome='UNKNOWN', finished_at=clock_timestamp(), detail='relay restarted before result commit' WHERE outcome='STARTED'");
console.log(JSON.stringify({ event: 'ready', role: 'relay', pid: process.pid }));
async function deliver() {
  const work = await tx(db, async (client) => {
    const event = (await client.query("SELECT * FROM outbox WHERE status='PENDING' AND next_attempt_at<=clock_timestamp() ORDER BY next_attempt_at,event_id FOR UPDATE SKIP LOCKED LIMIT 1")).rows[0];
    if (!event) return null;
    const count = Number((await client.query('SELECT count(*) AS n FROM delivery_attempts WHERE event_id=$1 AND replay_round=$2', [event.event_id, event.replay_round])).rows[0].n);
    if (count >= config.maxAttempts) {
      await client.query("UPDATE outbox SET status='DEAD' WHERE event_id=$1", [event.event_id]);
      return null;
    }
    const attempt = { id: randomUUID(), no: count + 1, timestamp: String(Math.floor(Date.now() / 1000)) };
    await client.query("INSERT INTO delivery_attempts(attempt_id,event_id,replay_round,attempt_no,request_timestamp,body_sha256,outcome) VALUES($1,$2,$3,$4,$5,$6,'STARTED')",
      [attempt.id, event.event_id, event.replay_round, attempt.no, attempt.timestamp, hash(event.raw_body)]);
    return { event, attempt };
  });
  if (!work) { await sleep(100); return; }
  const { event, attempt } = work;
  let status = null, retryAfter = 0, detail = null;
  try {
    const response = await fetch(`${receiverUrl}/webhooks/summaries`, { method: 'POST', body: event.raw_body,
      redirect: 'manual', signal: AbortSignal.timeout(config.timeoutMs), headers: {
        'Content-Type': 'application/json', 'X-Webhook-Timestamp': attempt.timestamp,
        'X-Webhook-Signature': sign(secret, attempt.timestamp, event.raw_body), 'X-Delivery-Attempt': attempt.id,
      } });
    status = response.status;
    console.log(JSON.stringify({ event: 'webhook_response', event_id: event.event_id, attempt_id: attempt.id,
      status, replay_round: event.replay_round, attempt_no: attempt.no, at: new Date().toISOString() }));
    if (status === 429) retryAfter = retryAfterMs(response.headers.get('Retry-After'));
    await response.body?.cancel();
  } catch (error) {
    detail = error.name + ': ' + error.message;
    console.log(JSON.stringify({ event: 'webhook_error', event_id: event.event_id, attempt_id: attempt.id,
      detail, at: new Date().toISOString() }));
  }
  const result = outcome(status);
  if (result === 'ACKNOWLEDGED') await marker('after_http_2xx_before_delivery_commit');
  await tx(db, async (client) => {
    await client.query('UPDATE delivery_attempts SET outcome=$2,http_status=$3,detail=$4,finished_at=clock_timestamp() WHERE attempt_id=$1', [attempt.id, result, status, detail]);
    if (result === 'ACKNOWLEDGED') {
      await client.query("UPDATE outbox SET status='DELIVERED',delivered_at=clock_timestamp() WHERE event_id=$1", [event.event_id]);
    } else if (result === 'REJECTED' || attempt.no >= config.maxAttempts) {
      await client.query("UPDATE outbox SET status='DEAD' WHERE event_id=$1", [event.event_id]);
    } else {
      const delay = Math.max(config.retryMs[attempt.no - 1], retryAfter);
      await client.query("UPDATE outbox SET next_attempt_at=clock_timestamp()+($2 * interval '1 millisecond') WHERE event_id=$1", [event.event_id, delay]);
    }
  });
}
for (;;) { await deliver(); }
