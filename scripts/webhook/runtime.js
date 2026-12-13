import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, writeFile, open } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { config } from "../../webhook/shared/config.js";
import { sleep } from "../../webhook/shared/db.js";

export const root = fileURLToPath(new URL("../../", import.meta.url));
export const runtime = path.resolve(process.env.WEBHOOK_RUNTIME_DIR || path.join(root, ".runtime", "webhook"));
export const roles = ["sender-api", "relay", "receiver-api", "receiver-worker"];
const exec = promisify(execFile);
export async function compose(args) {
  const result = await exec(
    "docker",
    ["compose", "-f", "docker-compose.webhook.yml", ...args],
    { cwd: root, windowsHide: true, maxBuffer: 20e6 },
  );
  return result.stdout + result.stderr;
}
export async function secret() {
  if (process.env.WEBHOOK_SECRET) return process.env.WEBHOOK_SECRET;
  await mkdir(runtime, { recursive: true });
  const file = path.join(runtime, "secret");
  try {
    return (await readFile(file, "utf8")).trim();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const value = randomBytes(32).toString("hex");
  await writeFile(file, value, { mode: 0o600 });
  return value;
}
export async function state(role) {
  try {
    return JSON.parse(
      await readFile(path.join(runtime, `${role}.json`), "utf8"),
    );
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
export function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
export async function stop(role) {
  if (!roles.includes(role)) throw new Error(`Unknown role ${role}`);
  const current = await state(role);
  if (current && alive(current.pid)) {
    process.kill(current.pid, "SIGKILL");
    for (let n = 0; n < 100 && alive(current.pid); n++) await sleep(50);
    if (alive(current.pid))
      throw new Error(`Could not stop ${role} PID ${current.pid}`);
  }
  return current;
}
export async function start(role, env = {}) {
  if (!roles.includes(role)) throw new Error(`Unknown role ${role}`);
  await stop(role);
  await mkdir(runtime, { recursive: true });
  const logFile = path.join(runtime, `${role}.log`);
  const log = await open(logFile, "w");
  const child = spawn(
    process.execPath,
    [path.join(root, "webhook", `${role}.js`)],
    {
      cwd: root,
      detached: true,
      windowsHide: true,
      stdio: ["ignore", log.fd, log.fd],
      env: {
        ...process.env,
        WEBHOOK_SECRET: await secret(),
        WEBHOOK_PAUSE_AT: "",
        WEBHOOK_MARKER_ACTION: "",
        ...env,
      },
    },
  );
  await new Promise((resolve, reject) => {
    child.once("spawn", resolve);
    child.once("error", reject);
  });
  child.unref();
  await log.close();
  const current = {
    role,
    pid: child.pid,
    started_at: new Date().toISOString(),
    log: logFile,
  };
  await writeFile(
    path.join(runtime, `${role}.json`),
    JSON.stringify(current, null, 2),
  );
  await wait(async () => {
    if (!alive(child.pid))
      throw new Error(`${role} exited: ${await readFile(logFile, "utf8")}`);
    if (role.endsWith("-api")) {
      const port =
        role === "sender-api" ? config.senderPort : config.receiverPort;
      try {
        return (
          await fetch(`http://127.0.0.1:${port}/health`, {
            signal: AbortSignal.timeout(500),
          })
        ).ok;
      } catch {
        return false;
      }
    }
    return (await readFile(logFile, "utf8")).includes('"event":"ready"');
  }, `${role} ready`);
  return current;
}
export async function wait(fn, description = "condition", timeout = 30000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const result = await fn();
    if (result) return result;
    if (Date.now() > deadline)
      throw new Error(`Timed out waiting for ${description}`);
    await sleep(100);
  }
}
export async function waitMarker(role, name) {
  return wait(async () => {
    const log = await readFile(path.join(runtime, `${role}.log`), "utf8");
    return log
      .split("\n")
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .find((row) => row?.event === "marker" && row.name === name);
  }, `${role} marker ${name}`);
}
