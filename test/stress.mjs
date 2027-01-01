// `listen` under load while the web page, `list` and `replay` use the same database.
// Also reports the client's idle CPU time and memory. HOOKVEIN=<binary> node test/stress.mjs
import { spawn, execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startApp } from "./app.mjs";

const BIN = path.resolve(process.env.HOOKVEIN ?? "client/hookvein");
const RELAY = "http://127.0.0.1:8806", APP = 8807, UI = 8808;
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "hookvein-stress-"));
const env = { ...process.env, HOOKVEIN_HOME: HOME, HOOKVEIN_RELAY: RELAY };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (args) => new Promise((done) => execFile(BIN, args, { env, maxBuffer: 64e6 }, (e, stdout, stderr) => done({ ok: !e, stdout, stderr })));
const ps = (pid, field) => execFileSync("ps", ["-o", `${field}=`, "-p", String(pid)], { encoding: "utf8" }).trim();
// CPU seconds: /proc on Linux, where ps only shows whole seconds.
const cpuSeconds = (pid) => {
  if (process.platform === "linux") {
    const f = fs.readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1].split(" ");
    return (Number(f[11]) + Number(f[12])) / 100;
  }
  return ps(pid, "time").split(":").reduce((total, part) => total * 60 + Number(part), 0);
};
const memory = (pid) => `${ps(pid, "rss")} kB`;

const relay = spawn("npx", ["wrangler", "dev", "--ip", "127.0.0.1", "--port", "8806", "--inspector-port", "8906"],
  { cwd: new URL("../relay", import.meta.url).pathname, stdio: "ignore", detached: true });
for (let i = 0; i < 120; i++, await sleep(250)) try { await fetch(RELAY); break; } catch {}
const app = await startApp(APP);
let client, ui, failed = 0;
try {
  // Several processes making the database at once.
  const first = await Promise.all(Array.from({ length: 6 }, () => run(["list"])));
  console.log("first start, 6 at once: failures", first.filter((r) => !r.ok).length);
  const url = (await run(["url"])).stdout.trim();
  client = spawn(BIN, ["listen", String(APP)], { env });
  let log = "";
  client.stderr.on("data", (d) => (log += d));
  ui = spawn(BIN, ["ui", "--port", String(UI)], { env });
  let uiLog = "";
  ui.stderr.on("data", (d) => (uiLog += d));
  await sleep(2000);

  const before = cpuSeconds(client.pid);
  await sleep(10000);
  console.log(`idle: ${((cpuSeconds(client.pid) - before) / 10 * 100).toFixed(1)}% of one CPU,`,
    memory(client.pid));

  const key = uiLog.match(/#([0-9a-f]{32})/)[1];
  let stop = false, pollErrors = 0, polls = 0, replays = 0, replayErrors = 0;
  const poller = (async () => { while (!stop) { const r = await fetch(`http://127.0.0.1:${UI}/api/hooks?q=x`, { headers: { "x-hookvein-key": key } }); await r.arrayBuffer(); polls++; if (!r.ok) pollErrors++; } })();
  const replayer = (async () => { while (!stop) { const r = await run(["replay", "1"]); if (replays + replayErrors > 0 || r.ok) r.ok ? replays++ : replayErrors++; await sleep(20); } })();

  const statuses = {};
  const body = "x".repeat(200_000);
  for (let round = 0; round < 20; round++) {
    await Promise.all(Array.from({ length: 25 }, async () => {
      const r = await fetch(url, { method: "POST", body });
      await r.arrayBuffer();
      statuses[r.status] = (statuses[r.status] ?? 0) + 1;
    }));
  }
  stop = true;
  await Promise.all([poller, replayer]);
  const saved = (await run(["list", "--limit", "1000"])).stdout.split("\n").filter((l) => l && !l.includes("replay of")).length;
  console.log("500 webhooks:", JSON.stringify(statuses), "| saved", saved);
  console.log(`web page polls ${polls}, errors ${pollErrors} | replays ${replays}, errors ${replayErrors}`);
  console.log("client alive:", client.exitCode === null, "| could not save:", (log.match(/could not save/g) ?? []).length);
  console.log("memory after load:", memory(client.pid));
  failed = client.exitCode !== null || statuses[201] !== 500 || pollErrors || replayErrors;
} finally {
  client?.kill();
  ui?.kill();
  try { process.kill(-relay.pid, "SIGKILL"); } catch {}
  app.closeAllConnections();
  app.close();
  fs.rmSync(HOME, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
