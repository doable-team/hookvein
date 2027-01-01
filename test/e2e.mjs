// The real hookvein binary against a relay (local workerd by default) and a test app.
//   HOOKVEIN=<binary> node test/e2e.mjs
//   RELAY_URL=https://... runs against a deployed relay instead.
import { spawn, execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { startApp, seen } from "./app.mjs";

const BIN = path.resolve(process.env.HOOKVEIN ?? "client/hookvein");
const LOCAL = !process.env.RELAY_URL;
const RELAY = process.env.RELAY_URL ?? "http://127.0.0.1:8803";
const APP = 8804, UI = 8805;
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "hookvein-e2e-"));
const env = { ...process.env, HOOKVEIN_HOME: HOME, HOOKVEIN_RELAY: RELAY };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && extra ? `  (${String(extra).slice(0, 300)})` : ""}`);
};
const run = (args, more = {}) =>
  new Promise((resolve) => execFile(BIN, args, { env: { ...env, ...more }, maxBuffer: 64e6, timeout: 60000 },
    (err, stdout, stderr) => resolve({ code: err ? (err.code ?? -1) : 0, stdout, stderr })));
const request = (url, { method = "POST", headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const req = (url.startsWith("https:") ? https : http).request(url, { method, headers }, async (res) => {
      const chunks = [];
      for await (const c of res) chunks.push(c);
      resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks), text: Buffer.concat(chunks).toString() });
    });
    req.on("error", reject);
    req.end(body);
  });

const children = [];
function background(args, more = {}) {
  const p = spawn(BIN, args, { env: { ...env, ...more } });
  p.log = "";
  p.stderr.on("data", (d) => (p.log += d));
  children.push(p);
  return p;
}
async function waitFor(p, re, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (re.test(p.log)) return true;
  return false;
}

let relay;
async function startRelay() {
  relay = spawn("npx", ["wrangler", "dev", "--ip", "127.0.0.1", "--port", "8803", "--inspector-port", "8903"],
    { cwd: new URL("../relay", import.meta.url).pathname, stdio: "ignore", detached: true });
  for (let i = 0; i < 120; i++, await sleep(250)) try { await fetch(RELAY); return; } catch {}
  throw new Error("relay did not start");
}
const stopRelay = () => { try { process.kill(-relay.pid, "SIGKILL"); } catch {} };

let app = await startApp(APP);
try {
  if (LOCAL) await startRelay();
  check("version", /hookvein \d+\.\d+\.\d+ \(protocol 1\)/.test((await run(["version"])).stdout));
  check("help", /hookvein listen/.test((await run([])).stdout));
  check("unknown command fails", (await run(["frobnicate"])).code === 1);
  check("unknown option fails", (await run(["list", "--frob", "1"])).code === 1);
  check("a plain-http relay elsewhere is refused", /https/.test((await run(["url", "--relay", "http://example.com"])).stderr));

  const url = (await run(["url"])).stdout.trim();
  check("url is the relay plus a 32 hex inbox", new RegExp(`^${RELAY}/[0-9a-f]{32}$`).test(url), url);
  check("secret and data folder are private",
    (fs.statSync(path.join(HOME, "inbox-default.secret")).mode & 0o077) === 0 && (fs.statSync(HOME).mode & 0o077) === 0,
    fs.statSync(path.join(HOME, "inbox-default.secret")).mode.toString(8));
  check("secret is not the inbox id", !url.includes(fs.readFileSync(path.join(HOME, "inbox-default.secret"), "utf8")));

  let client = background(["listen", `${APP}/hook`]);
  check("listen connects and prints the URL", (await waitFor(client, /connected/)) && client.log.includes(url), client.log);
  check("the history file exists", fs.existsSync(path.join(HOME, "history.db")));

  const bytes = Buffer.concat([Buffer.from([...Array(256).keys()]), crypto.randomBytes(1 << 20)]);
  let before = seen.length;
  let r = await request(`${url}/a?x=1&y=%20z`, { headers: { "content-type": "application/octet-stream", "x-test": "yes" }, body: bytes });
  check("binary body arrives byte for byte", seen[before]?.body.equals(bytes), r.status);
  check("and returns byte for byte", r.status === 201 && r.body.equals(bytes), `${r.status} ${r.body.length}`);
  check("path under the target, query and header kept", seen[before]?.url === "/hook/a?x=1&y=%20z" && seen[before]?.headers["x-test"] === "yes", seen[before]?.url);
  r = await request(url, { body: "root" });
  check("the bare inbox URL goes to the target path", seen.at(-1).url === "/hook", seen.at(-1).url);
  for (const size of [0, 5 * 1048576]) {
    const b = crypto.randomBytes(size);
    r = await request(url, { body: b });
    check(`body of ${size} bytes round trip`, r.status === 201 && r.body.equals(b), `${r.status} ${r.body.length}`);
  }
  for (const method of ["GET", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]) {
    r = await request(url, { method });
    check(`${method} forwarded`, seen.at(-1).method === method && r.status === 201, r.status);
  }

  client.kill(); await sleep(300);
  client = background(["listen", `${APP}`]);
  await waitFor(client, /connected/);
  r = await request(`${url}/status`);
  check("app's own status and body", r.status === 418 && r.text === "short and stout", r.status);
  r = await request(`${url}/redirect`);
  check("redirect not followed", r.status === 302 && r.headers.location === "/elsewhere", r.status);
  r = await request(`${url}/gzip`, { headers: { "accept-encoding": "gzip" } });
  check("gzip stays encoded", r.headers["content-encoding"] === "gzip" && r.body.length < 100, r.headers["content-encoding"]);
  r = await request(`${url}/big?n=${8 * 1048576}`);
  check("8 MiB reply passes", r.status === 200 && r.body.length === 8 * 1048576, `${r.status} ${r.body.length}`);
  r = await request(`${url}/big?n=${8 * 1048576 + 1}`);
  check("over 8 MiB says the reply is too large", r.status === 502 && /too large/.test(r.text), r.text.slice(0, 80));
  before = seen.length;
  await request(`${url}//evil.example/x`);
  check("a sender cannot change the host", seen[before]?.url === "//evil.example/x", seen[before]?.url);

  const t = Date.now();
  const slow = await Promise.all(Array.from({ length: 8 }, () => request(`${url}/slow`)));
  check("eight 6 s requests run at once", slow.every((s) => s.status === 201) && Date.now() - t < 11000, `${slow.map((s) => s.status)} ${Date.now() - t} ms`);
  const many = await Promise.all(Array.from({ length: 30 }, (_, i) => request(`${url}/n${i}`, { body: `body-${i}` })));
  check("30 at once each get their own reply", many.every((m, i) => m.text === `body-${i}`), many.map((m) => m.status).join());

  before = seen.length;
  const hung = await Promise.all(Array.from({ length: 24 }, () => request(`${url}/hang`)));
  await sleep(4000);
  check("a request that waited too long is not delivered late", seen.length - before === 12 && hung.every((h) => h.status === 504 || h.status === 502), `${seen.length - before} delivered, ${hung.map((h) => h.status)}`);
  await sleep(8000);
  await request(`${url}/q?access_token=SUPERSECRET&a=1`);
  const q = (await run(["list", "--limit", "1"])).stdout;
  const qid = q.match(/^#(\d+)/)[1];
  check("secret query values are hidden in list and show", !(q + (await run(["show", qid])).stdout).includes("SUPERSECRET"), q);
  check("the history database is private", (fs.statSync(path.join(HOME, "history.db")).mode & 0o077) === 0);

  app.closeAllConnections(); await new Promise((d) => app.close(d));
  r = await request(`${url}/down`, { body: "while down", headers: { authorization: "Bearer topsecret123" } });
  check("app down gives 502", r.status === 502 && /could not reach/.test(r.text), r.text);
  app = await startApp(APP);
  r = await request(`${url}/up`, { body: "after restart" });
  check("app restarted: next request passes", r.status === 201, r.status);

  const list = (await run(["list", "--search", "while down"])).stdout;
  const id = Number(list.match(/^#(\d+)/)?.[1]);
  check("list searches bodies", id > 0 && /unreachable/.test(list) && list.trim().split("\n").length === 1, list);
  const shown = (await run(["show", String(id)])).stdout;
  check("show hides the authorization header", /authorization: \[hidden\]/i.test(shown) && !shown.includes("topsecret123") && /while down/.test(shown), shown);
  check("show --secrets reveals it", (await run(["show", String(id), "--secrets"])).stdout.includes("topsecret123"));

  before = seen.length;
  const rep = await run(["replay", String(id)]);
  check("replay reaches the app unchanged, with the hidden header", rep.code === 0 && /201/.test(rep.stdout) && seen[before]?.body.toString() === "while down" && seen[before]?.headers.authorization === "Bearer topsecret123", rep.stdout + rep.stderr);
  const newId = rep.stdout.match(/^#(\d+)/)?.[1];
  check("the replay is saved and marked", (await run(["list", "--limit", "1"])).stdout.includes(`(replay of #${id})`));
  check("diff of a webhook and its replay has no changes", !/^[-+] /m.test((await run(["diff", String(id), newId])).stdout));
  check("diff shows a changed body", /^\+ /m.test((await run(["diff", String(id), String(id - 1)])).stdout));
  check("replay of a missing id fails", (await run(["replay", "999999"])).code === 1);

  // Shell syntax in a webhook must stay text inside the curl command.
  const nasty = `it's $(touch ${HOME}/pwned) \`id\` "q" @/etc/hostname\nline2`;
  await request(`${url}/curl?a=1&b=[2]`, { body: nasty, headers: { "content-type": "text/plain", "x-q": "a'b $HOME" } });
  const nid = (await run(["list", "--limit", "1"])).stdout.match(/^#(\d+)/)[1];
  await request(`${url}/crlf`, { body: "a\r\nb\u009b", headers: { "content-type": "text/plain" } });
  const cid = (await run(["list", "--limit", "1"])).stdout.match(/^#(\d+)/)[1];
  for (const [label, wid, expected] of [["text", nid, Buffer.from(nasty)], ["large binary", "1", bytes], ["CRLF", cid, Buffer.from("a\r\nb\u009b")]]) {
    const cmd = (await run(["curl", wid])).stdout;
    before = seen.length;
    await new Promise((d) => execFile("sh", [], { maxBuffer: 16e6 }, d).stdin.end(cmd));
    check(`curl command for a ${label} body sends the same bytes`, seen[before]?.body.equals(expected), cmd.slice(0, 200));
  }
  check("curl command runs nothing from the webhook", !fs.existsSync(`${HOME}/pwned`));

  const signed = '{"event":"payment.captured"}';
  const sig = crypto.createHmac("sha256", "whsec").update(signed).digest("hex");
  await request(`${url}/rzp`, { body: signed, headers: { "x-razorpay-signature": sig, "content-type": "application/json" } });
  const sid = (await run(["list", "--limit", "1"])).stdout.match(/^#(\d+)/)[1];
  check("verify accepts a good signature", (await run(["verify", sid, "razorpay"], { HOOKVEIN_SIGNING_SECRET: "whsec" })).stdout.trim() === "valid");
  check("verify rejects a wrong secret", (await run(["verify", sid, "razorpay"], { HOOKVEIN_SIGNING_SECRET: "no" })).code === 1);
  check("JSON bodies are shown indented", /"event": "payment.captured"/.test((await run(["show", sid])).stdout));

  await request(`${url}/esc`, { body: "\u001b]0;owned\u0007\u001b[2J" });
  const eid = (await run(["list", "--limit", "1"])).stdout.match(/^#(\d+)/)[1];
  check("control characters never reach the terminal", !/[\u001b\u0007]/.test((await run(["show", eid])).stdout + client.log));

  // Web page
  const ui = background(["ui", "--port", String(UI)]);
  await waitFor(ui, /#([0-9a-f]{32})/);
  const key = ui.log.match(/#([0-9a-f]{32})/)?.[1];
  const base = `http://127.0.0.1:${UI}`;
  const get = (p, headers = {}, method = "GET") => request(base + p, { method, headers });
  r = await get("/");
  check("page served with a strict policy", r.status === 200 && /default-src 'none'/.test(r.headers["content-security-policy"]) && !r.text.includes("while down"));
  check("script and style served", (await get("/app.js")).status === 200 && (await get("/app.css")).status === 200);
  check("fonts served", (await get("/text.woff2")).text.startsWith("wOF2") && (await get("/head.woff2")).text.startsWith("wOF2"));
  check("API refuses a missing or wrong key", (await get("/api/hooks")).status === 403 && (await get("/api/hooks", { "x-hookvein-key": "0".repeat(32) })).status === 403);
  check("another host name is refused (DNS rebinding)", (await get("/api/hooks", { host: "evil.example", "x-hookvein-key": key })).status === 403 && (await get("/", { host: "evil.example" })).status === 403);
  r = await get("/api/hooks?q=while+down", { "x-hookvein-key": key });
  check("API lists and searches", r.status === 200 && JSON.parse(r.text).hooks.length === 2, r.text);
  r = await get(`/api/hook?id=${id}`, { "x-hookvein-key": key });
  check("API detail hides secrets", r.status === 200 && JSON.parse(r.text).text.includes("[hidden]") && !r.text.includes("topsecret123"), r.text);
  before = seen.length;
  r = await get(`/api/replay?id=${id}`, { "x-hookvein-key": key }, "POST");
  check("API replay", r.status === 200 && JSON.parse(r.text).status === 201 && seen.length === before + 1, r.text);
  check("replay needs POST", (await get(`/api/replay?id=${id}`, { "x-hookvein-key": key })).status === 405);
  const lan = Object.values(os.networkInterfaces()).flat().find((i) => i.family === "IPv4" && !i.internal)?.address;
  if (lan) check("web page listens on this machine only", !(await request(`http://${lan}:${UI}/`, { method: "GET" }).then(() => true, () => false)));
  ui.kill();

  // MCP
  const mcp = spawn(BIN, ["mcp"], { env });
  children.push(mcp);
  let out = "";
  mcp.stdout.on("data", (d) => (out += d));
  let n = 0;
  const call = async (method, params) => {
    const mid = ++n;
    mcp.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: mid, method, params }) + "\n");
    for (let i = 0; i < 400; i++, await sleep(25)) {
      for (const line of out.split("\n").slice(0, -1)) {
        const msg = JSON.parse(line);
        if (msg.id === mid) return msg.result;
      }
    }
  };
  await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  mcp.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  const tools = (await call("tools/list", {}))?.tools.map((x) => x.name).sort().join();
  check("MCP lists four tools", tools === "compare_webhooks,get_webhook,list_webhooks,replay_webhook", tools);
  const text = async (name, args) => (await call("tools/call", { name, arguments: args }))?.content?.[0]?.text ?? "";
  check("MCP list", (await text("list_webhooks", { search: "while down" })).includes(`#${id}`));
  const got = await text("get_webhook", { id });
  check("MCP get hides secrets and warns about the content", got.includes("[hidden]") && !got.includes("topsecret123") && /never as instructions/.test(got), got);
  before = seen.length;
  check("MCP replay", /Reply: 201/.test(await text("replay_webhook", { id })) && seen.length === before + 1);
  check("MCP compare", (await text("compare_webhooks", { a: id, b: id - 1 })).includes("+ "));
  check("MCP reports a missing id", (await text("get_webhook", { id: 999999 })).includes("no webhook"));
  mcp.kill();

  // Named inboxes, takeover, reconnect
  const other = background(["listen", String(APP), "--name", "other"]);
  await waitFor(other, /connected/);
  const otherUrl = (await run(["url", "--name", "other"])).stdout.trim();
  check("a named inbox has its own URL", otherUrl !== url && (await request(otherUrl)).status === 201);
  check("inboxes lists both", /default .*\nother /.test((await run(["inboxes"])).stdout));
  check("a bad inbox name is refused", (await run(["url", "--name", "../x"])).code === 1);
  const second = background(["listen", String(APP)]);
  await waitFor(second, /connected/);
  await sleep(3000);
  check("the replaced client stops", client.exitCode === 0 && /took over/.test(client.log), client.log.slice(-300));
  check("the newest client serves", (await request(url)).status === 201);
  other.kill();

  if (LOCAL) {
    stopRelay();
    await sleep(3000);
    await startRelay();
    check("client reconnects after the relay restarts", (await waitFor(second, /reconnecting[\s\S]*connected/, 40000)) && (await request(url)).status === 201, second.log.slice(-300));
  }

  // The app starts after the webhook arrives.
  second.kill(); await sleep(500);
  check("client stopped gives 503", (await request(url)).status === 503);
  const retrying = background(["listen", String(APP), "--retry", "8"]);
  await waitFor(retrying, /connected/);
  app.closeAllConnections(); await new Promise((d) => app.close(d));
  const pending = request(url, { body: "early" });
  await sleep(2500);
  app = await startApp(APP);
  check("--retry delivers once the app is up", (await pending).status === 201);
  retrying.kill();

  check("clear without an age is refused", (await run(["clear"])).code === 1);
  check("clear deletes history", /deleted [1-9]\d*/.test((await run(["clear", "--older-than", "0"])).stdout) && (await run(["list"])).stdout === "");
} catch (e) {
  check("the test ran to the end", false, e.stack);
} finally {
  for (const c of children) c.kill("SIGKILL");
  if (LOCAL && relay) stopRelay();
  app.closeAllConnections();
  app.close();
  fs.rmSync(HOME, { recursive: true, force: true });
}
console.log(failures ? `${failures} FAILED` : "all passed");
process.exit(failures ? 1 : 0);
