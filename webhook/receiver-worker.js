import { config } from "./shared/config.js";
import { database, tx, sleep } from "./shared/db.js";
import { marker } from "./markers.js";

const db = database(config.receiverDb);
console.log(
  JSON.stringify({ event: "ready", role: "receiver-worker", pid: process.pid }),
);
async function processOne() {
  return tx(db, async (client) => {
    const event = (
      await client.query(
        "SELECT * FROM inbox WHERE status='RECEIVED' ORDER BY received_at,event_id FOR UPDATE SKIP LOCKED LIMIT 1",
      )
    ).rows[0];
    if (!event) return false;
    const d = event.payload.data;
    await client.query(
      `INSERT INTO video_summaries(video_id,version,summary,source,event_id) VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(video_id) DO UPDATE SET version=EXCLUDED.version,summary=EXCLUDED.summary,source=EXCLUDED.source,
      event_id=EXCLUDED.event_id,applied_count=video_summaries.applied_count+1,updated_at=clock_timestamp()
      WHERE EXCLUDED.version>video_summaries.version`,
      [d.video_id, d.version, d.summary, event.source, event.event_id],
    );
    await marker("after_projection_write_before_commit");
    await client.query(
      "UPDATE inbox SET status='PROCESSED',processed_at=clock_timestamp() WHERE source=$1 AND event_id=$2",
      [event.source, event.event_id],
    );
    return true;
  });
}
for (;;) {
  const processed = await processOne();
  if (!processed) await sleep(100);
}
