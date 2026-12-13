// Fault hooks live here, never in business rules. The harness kills the real PID externally.
export async function marker(name, context = {}) {
  if (process.env.WEBHOOK_PAUSE_AT !== name) return;
  console.log(
    JSON.stringify({
      event: "marker",
      name,
      pid: process.pid,
      at: new Date().toISOString(),
    }),
  );
  if (process.env.WEBHOOK_MARKER_ACTION === "disconnect" && context.response) {
    context.response.destroy();
    return;
  }
  await new Promise(() => {});
}
