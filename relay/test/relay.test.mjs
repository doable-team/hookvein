import { readFileSync } from "node:fs";
// Relay behaviour against a local workerd, with a small stand-in client written here.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import http from "node:http";

const dir = new URL("..", import.meta.url).pathname;
const servers = [];

async function start(port, vars) {
  const args = ["wrangler", "dev", "--ip", "127.0.0.1", "--port", String(port), "--inspector-port", String(port + 100),
    ...Object.entries(vars).flatMap(([k, v]) => ["--var", `${k}:${v}`])];
  const child = spawn("npx", args, { cwd: dir, stdio: "ignore", detached: true });
  servers.push(child);
  for (let i = 0; i < 120; i++) {
    try { await fetch(`http://127.0.0.1:${port}/`); return; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  throw new Error("relay did not start");
}

const newInbox = () => {
  const secret = crypto.randomBytes(32).toString("hex");
  return { secret, id: crypto.createHash("sha256").update(secret).digest("hex").slice(0, 32) };
};

function connect(port, secret, answer, protocol = "1") {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/_connect`, {
      headers: { "x-hookvein-secret": secret, "x-hookvein-protocol": protocol },
    });
    ws.onopen = () => resolve(ws);
    ws.onerror = () => reject(new Error("could not connect"));
    ws.onmessage = async (e) => {
      const msg = JSON.parse(e.data);
      const out = await answer(msg);
      if (out) ws.send(JSON.stringify({ v: 1, type: "response", id: msg.id, status: 200, headers: [], body: "", error: "", ...out }));
    };
  });
}
const b64 = (s) => Buffer.from(s).toString("base64");

const send = (port, path, { method = "POST", headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(`http://127.0.0.1:${port}${path}`, { method, headers }, async (res) => {
      const chunks = [];
      for await (const c of res) chunks.push(c);
      resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString() });
    });
    req.on("error", reject);
    req.end(body);
  });

const OWN = 8801, HOSTED = 8802;
const BLOCKED = newInbox();
before(async () => {
  await start(OWN, { REPLY_TIMEOUT_MS: "1500", BLOCKED_INBOXES: BLOCKED.id });
  await start(HOSTED, { HOSTED: "1", ABUSE_CONTACT: "abuse@example.com" });
}, { timeout: 60000 });
after(() => { for (const s of servers) try { process.kill(-s.pid); } catch {} });

test("front page says what is not stored, and the abuse contact when set", async () => {
  assert.match((await send(HOSTED, "/", { method: "GET" })).text, /we don't store your webhooks[\s\S]*abuse@example.com/i);
});

test("unknown paths and offline inboxes", async () => {
  assert.equal((await send(OWN, "/favicon.ico")).status, 404);
  assert.equal((await send(OWN, `/${newInbox().id}/x`)).status, 503);
});

test("connecting needs a long secret and the right protocol", async () => {
  await assert.rejects(connect(OWN, "short", () => null));
  await assert.rejects(connect(OWN, newInbox().secret, () => null, "2"));
  await assert.rejects(connect(OWN, BLOCKED.secret, () => null));
  assert.equal((await send(OWN, `/${BLOCKED.id}/x`)).status, 403);
});

test("request reaches the client with internal headers removed, and errors map to statuses", async () => {
  const inbox = newInbox();
  let seen;
  const ws = await connect(OWN, inbox.secret, (m) => {
    seen = m;
    if (m.path === "/slow") return null;
    return { error: m.path.startsWith("/ok") ? "" : m.path.slice(1) };
  });
  const path = await send(OWN, `/${inbox.id}/ok?q=1`, { headers: { "x-hookvein-secret": "nope", "x-a": "1" }, body: "hi" });
  assert.equal(path.status, 200);
  assert.equal(seen.path, "/ok?q=1");
  assert.equal(Buffer.from(seen.body, "base64").toString(), "hi");
  assert.ok(!seen.headers.some(([k]) => k === "x-hookvein-secret" || k === "host" || k.startsWith("cf-")));
  assert.equal((await send(OWN, `/${inbox.id}/unreachable`)).status, 502);
  assert.match((await send(OWN, `/${inbox.id}/too_large`)).text, /too large/);
  assert.equal((await send(OWN, `/${inbox.id}/timeout`)).status, 504);
  assert.equal((await send(OWN, `/${inbox.id}/slow`)).status, 504);
  ws.close();
});

test("a bad reply from the client does not break the relay", async () => {
  const inbox = newInbox();
  const ws = await connect(OWN, inbox.secret, (m) => (m.path === "/status" ? { status: 7 } : { body: "!!!" }));
  assert.equal((await send(OWN, `/${inbox.id}/status`)).status, 502);
  assert.equal((await send(OWN, `/${inbox.id}/body`)).status, 502);
  ws.close();
});

test("a body over the limit is refused, also without a content length", async () => {
  const inbox = newInbox();
  let calls = 0;
  const ws = await connect(OWN, inbox.secret, () => { calls++; return {}; });
  const big = Buffer.alloc(5 * 1024 * 1024 + 1);
  assert.equal((await send(OWN, `/${inbox.id}/x`, { body: big })).status, 413);
  assert.equal((await send(OWN, `/${inbox.id}/x`, { headers: { "transfer-encoding": "chunked" }, body: big })).status, 413);
  assert.equal(calls, 0);
  ws.close();
});

test("only 32 senders wait at once", async () => {
  const inbox = newInbox();
  const ws = await connect(OWN, inbox.secret, () => null);
  const all = await Promise.all(Array.from({ length: 40 }, () => send(OWN, `/${inbox.id}/x`)));
  assert.equal(all.filter((r) => r.status === 429).length, 8);
  assert.equal(all.filter((r) => r.status === 504).length, 32);
  ws.close();
});

test("losing the client fails the waiting sender", async () => {
  const inbox = newInbox();
  let ws;
  ws = await connect(OWN, inbox.secret, () => { ws.close(); return null; });
  assert.equal((await send(OWN, `/${inbox.id}/x`)).status, 502);
});

const page = { headers: [["content-type", "text/html"], ["set-cookie", "a=1; Domain=example.com"]], body: b64("<h1>login</h1>") };

test("a relay of your own passes pages and cookies, without a parent domain", async () => {
  const inbox = newInbox();
  const ws = await connect(OWN, inbox.secret, () => page);
  const r = await send(OWN, `/${inbox.id}/`, { method: "GET", headers: { "sec-fetch-mode": "navigate" } });
  assert.equal(r.text, "<h1>login</h1>");
  assert.deepEqual(r.headers["set-cookie"], ["a=1"]);
  ws.close();
});

test("the shared relay refuses pages, cookies and browser page loads", async () => {
  const inbox = newInbox();
  const types = {
    "/html": "text/html", "/svg": "image/svg+xml", "/xhtml": "Application/XHTML+XML; charset=utf-8",
    "/two": "text/plain, text/html", "/json": "application/json",
  };
  const ws = await connect(HOSTED, inbox.secret, (m) => (m.path === "/none"
    ? { headers: [], body: b64("<script>1</script>") }
    : { headers: [["content-type", types[m.path]], ["set-cookie", "a=1"], ["refresh", "0;url=//x"]], body: b64("{}") }));
  for (const path of ["/html", "/svg", "/xhtml", "/two"]) {
    const r = await send(HOSTED, `/${inbox.id}${path}`);
    assert.equal(r.status, 502, path);
    assert.match(r.text, /web page/);
  }
  const ok = await send(HOSTED, `/${inbox.id}/json`);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers["set-cookie"], undefined);
  assert.equal(ok.headers.refresh, undefined);
  assert.match(ok.headers["content-security-policy"], /sandbox/);
  assert.equal(ok.headers["x-content-type-options"], "nosniff");
  assert.equal((await send(HOSTED, `/${inbox.id}/none`)).headers["content-type"], "application/octet-stream");
  assert.equal((await send(HOSTED, `/${inbox.id}/json`, { method: "GET", headers: { "sec-fetch-mode": "navigate" } })).status, 403);
  assert.equal((await send(HOSTED, `/${inbox.id}/json`, { headers: { "sec-fetch-dest": "iframe" } })).status, 403);
  ws.close();
});

test("the shared relay does not give browser cookies to the inbox owner", async () => {
  for (const [port, expected] of [[HOSTED, false], [OWN, true]]) {
    const inbox = newInbox();
    let seen;
    const ws = await connect(port, inbox.secret, (m) => { seen = m; return {}; });
    await send(port, `/${inbox.id}/x`, { headers: { cookie: "session=1" } });
    assert.equal(seen.headers.some(([k]) => k === "cookie"), expected);
    ws.close();
  }
});

test("a slow upload is dropped, and frees its place", async () => {
  const inbox = newInbox();
  const ws = await connect(OWN, inbox.secret, () => ({}));
  const slow = http.request(`http://127.0.0.1:${OWN}/${inbox.id}/x`, { method: "POST", headers: { "content-length": "1000" } });
  const status = new Promise((resolve) => slow.on("response", (r) => resolve(r.statusCode)));
  slow.on("error", () => {});
  slow.write("a");
  assert.equal(await status, 408);
  assert.equal((await send(OWN, `/${inbox.id}/x`)).status, 200);
  slow.destroy();
  ws.close();
});

test("senders together cannot fill the object's memory", async () => {
  const inbox = newInbox();
  const ws = await connect(OWN, inbox.secret, () => ({}));
  const held = [];
  for (let i = 0; i < 6; i++) {
    const req = http.request(`http://127.0.0.1:${OWN}/${inbox.id}/x`, { method: "POST", headers: { "content-length": String(5 * 1048576) } });
    held.push(req);
    req.on("error", () => {});
    req.write(Buffer.alloc(5 * 1048576 - 1));
  }
  const first = await Promise.race(held.map((r) => new Promise((resolve) => r.on("response", (res) => resolve(res.statusCode)))));
  assert.equal(first, 429);
  for (const r of held) r.destroy();
  ws.close();
});

test("browsers get a front page, its fonts and its one script", async () => {
  const r = await send(HOSTED, "/", { method: "GET", headers: { accept: "text/html", "sec-fetch-mode": "navigate" } });
  assert.match(r.headers["content-type"], /text\/html/);
  assert.match(r.headers["content-security-policy"], /default-src 'none'/);
  assert.match(r.text, /we don't store your webhooks[\s\S]*abuse@example\.com/);
  assert.match(r.headers["cache-control"], /no-transform/);
  assert.deepEqual(r.text.match(/<script[^>]*>[^<]*/gi), ['<script src="/_page/scene.js" defer>']);
  const js = await send(HOSTED, "/_page/scene.js", { method: "GET" });
  assert.match(js.headers["content-type"], /^text\/javascript/);
  assert.match(js.text, /getElementById\("stage"\)/);
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const file of [`hookvein_${version}_amd64.deb`, `hookvein_${version}_arm64.deb`, `hookvein-${version}-macos.dmg`])
    assert.ok(r.text.includes(`/releases/download/v${version}/${file}"`), file);
  for (const f of r.text.match(/\/_font\/\w+\.woff2/g)) {
    const got = await send(HOSTED, f, { method: "GET" });
    assert.equal(got.status, 200);
    assert.match(got.text, /^wOF2/);
  }
});
