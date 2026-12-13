import test from "node:test";
import assert from "node:assert/strict";
import { sign, verify, validPayload } from "../../webhook/shared/security.js";
import { outcome, retryAfterMs } from "../../webhook/shared/delivery.js";

test("HMAC matches independent SHA256 known answer, including non-ASCII raw bytes", () => {
  // Python hmac and hashlib produce this value; pin byte-level serialization.
  const raw = Buffer.from('{"summary":"Việt Nam"}');
  const signature = sign("secret", "1794988800", raw);
  assert.equal(
    signature,
    "3d047c3c0eb8b6462f94b3e6a7ed3548e6f9059afb023624194dcd517fb75513",
  );
  assert.equal(
    verify("secret", "1794988800", signature, raw, 1794988800),
    true,
  );
  assert.equal(
    verify(
      "secret",
      "1794988800",
      signature,
      Buffer.from('{ "summary":"Việt Nam"}'),
      1794988800,
    ),
    false,
  );
});
test("HMAC rejects malformed, future and expired timestamps and signatures", () => {
  const raw = Buffer.from("{}"),
    stamp = "1794988800",
    signature = sign("secret", stamp, raw);
  for (const bad of [undefined, "", "00", "g".repeat(64), "f".repeat(64)])
    assert.equal(verify("secret", stamp, bad, raw, Number(stamp)), false);
  for (const offset of [-301, 301])
    assert.equal(
      verify("secret", stamp, signature, raw, Number(stamp) + offset),
      false,
    );
  assert.equal(
    verify("secret", stamp, signature, raw, Number(stamp) + 300),
    true,
  );
  assert.equal(
    verify("secret", "01794988800", signature, raw, Number(stamp)),
    false,
  );
});
test("payload requires typed fields, positive safe version and real calendar date", () => {
  const p = {
    event_id: "E42",
    type: "summary.completed",
    schema_version: 1,
    occurred_at: "2026-11-18T08:00:00Z",
    data: { job_id: "J42", video_id: "V7", version: 1, summary: "Nội dung" },
  };
  assert.equal(validPayload(p), true);
  for (const version of [0, -1, 1.1, "1", Number.MAX_SAFE_INTEGER + 1])
    assert.equal(validPayload({ ...p, data: { ...p.data, version } }), false);
  assert.equal(
    validPayload({ ...p, occurred_at: "2026-02-30T00:00:00Z" }),
    false,
  );
  for (const bad of [
    null,
    [],
    {},
    { ...p, schema_version: "1" },
    { ...p, type: "other" },
  ])
    assert.equal(validPayload(bad), false);
});
test("relay retries exactly transport errors, 429 and 5xx; redirects are terminal", () => {
  for (const status of [200, 202, 204, 299])
    assert.equal(outcome(status), "ACKNOWLEDGED");
  for (const status of [null, 429, 500, 502, 503, 504])
    assert.equal(outcome(status), "RETRYABLE");
  for (const status of [300, 301, 302, 307, 308, 400, 401, 404, 409, 422])
    assert.equal(outcome(status), "REJECTED");
});
test("Retry-After accepts seconds and HTTP-date and rejects lenient Date.parse inputs", () => {
  const now = Date.parse("2026-11-18T08:00:00Z");
  assert.equal(retryAfterMs("3", now), 3000);
  assert.equal(retryAfterMs("Wed, 18 Nov 2026 08:00:05 GMT", now), 5000);
  assert.equal(retryAfterMs("Wed, 18 Nov 2026 07:00:00 GMT", now), 0);
  for (const bad of [
    null,
    "nonsense",
    "-1",
    "1.5",
    "",
    "999999999999999999999",
  ])
    assert.equal(retryAfterMs(bad, now), 0);
});
