import express from "express";
import { config, requireSecret } from "./shared/config.js";
import { database, tx } from "./shared/db.js";
import { hash, verify, validPayload } from "./shared/security.js";
import { app, errors, listen } from "./shared/http.js";
import { marker } from "./markers.js";

const secret = requireSecret();
const db = database(config.receiverDb);
const server = app();
server.get("/health", async (req, res) => {
  await db.query("SELECT 1");
  res.json({ status: "ok", role: "receiver-api" });
});
server.post(
  "/webhooks/summaries",
  express.raw({ type: "application/json", limit: "256kb", inflate: false }),
  async (req, res) => {
    const body = req.body;
    if (!Buffer.isBuffer(body))
      return res.status(400).json({ error: "JSON_BODY_REQUIRED" });
    if (
      !verify(
        secret,
        req.get("X-Webhook-Timestamp"),
        req.get("X-Webhook-Signature"),
        body,
        undefined,
        config.toleranceSeconds,
      )
    ) {
      return res.status(401).json({ error: "INVALID_SIGNATURE_OR_TIMESTAMP" });
    }
    let payload;
    try {
      payload = JSON.parse(body.toString("utf8"));
    } catch {
      return res.status(400).json({ error: "INVALID_JSON" });
    }
    if (!validPayload(payload))
      return res.status(400).json({ error: "INVALID_SCHEMA" });
    const digest = hash(body);
    const accepted = await tx(db, async (client) => {
      const inserted = await client.query(
        "INSERT INTO inbox(source,event_id,raw_body,body_sha256,payload) VALUES($1,$2,$3,$4,$5) ON CONFLICT(source,event_id) DO NOTHING RETURNING event_id,received_at",
        [config.source, payload.event_id, body, digest, payload],
      );
      if (inserted.rowCount) return { accepted: true, duplicate: false };
      const previous = (
        await client.query(
          "SELECT raw_body,body_sha256 FROM inbox WHERE source=$1 AND event_id=$2",
          [config.source, payload.event_id],
        )
      ).rows[0];
      return { accepted: previous.body_sha256 === digest && previous.raw_body.equals(body), duplicate: true };
    });
    if (!accepted.accepted)
      return res
        .status(409)
        .json({ error: "EVENT_PAYLOAD_CONFLICT", event_id: payload.event_id });
    // Normal observation after COMMIT; duplicate is derived from the persisted row.
    console.log(JSON.stringify({ event: 'inbox_committed', source: config.source, event_id: payload.event_id,
      duplicate: accepted.duplicate, body_sha256: digest, at: new Date().toISOString() }));
    // This point is strictly AFTER COMMIT, including duplicate delivery.
    await marker("after_inbox_commit_before_response", { response: res });
    res.status(202).json({ event_id: payload.event_id, status: "ACCEPTED" });
  },
);
server.get("/inbox/:event_id", async (req, res) => {
  const row = (
    await db.query(
      "SELECT source,event_id,status,received_at,processed_at,body_sha256 FROM inbox WHERE source=$1 AND event_id=$2",
      [config.source, req.params.event_id],
    )
  ).rows[0];
  res.status(row ? 200 : 404).json(row || { error: "EVENT_NOT_FOUND" });
});
server.get("/videos/:video_id/summary", async (req, res) => {
  const row = (
    await db.query("SELECT * FROM video_summaries WHERE video_id=$1", [
      req.params.video_id,
    ])
  ).rows[0];
  res.status(row ? 200 : 404).json(row || { error: "SUMMARY_NOT_FOUND" });
});
server.get("/admin/snapshot", async (req, res) => {
  const snapshot = await tx(db, async (c) => {
    await c.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const inbox = (
      await c.query(
        "SELECT source,event_id,status,received_at,processed_at,body_sha256,payload FROM inbox ORDER BY event_id",
      )
    ).rows;
    const video_summaries = (
      await c.query("SELECT * FROM video_summaries ORDER BY video_id")
    ).rows;
    return { inbox, video_summaries };
  });
  res.json(snapshot);
});
errors(server);
listen(server, config.receiverPort, "receiver-api");
