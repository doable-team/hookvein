// Smoke test for a shared relay (HOSTED=1), within its rate limits.
//   RELAY_URL=https://... HOOKVEIN=<binary> node test/hosted.mjs
import { spawn, execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";

const BIN = path.resolve(process.env.HOOKVEIN ?? "client/hookvein");
const RELAY = process.env.RELAY_URL;
const APP = 8809;
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "hookvein-hosted-"));
const env = { ...process.env, HOOKVEIN_HOME: HOME, HOOKVEIN_RELAY: RELAY };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && extra ? `  (${String(extra).slice(0, 300)})` : ""}`);
};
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

const app = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (req.url === "/big") return res.writeHead(200, { "content-type": "application/octet-stream" }).end(Buffer.alloc(8 * 1048576, 7));
  if (req.url === "/cookie") return res.writeHead(200, { "content-type": "text/plain" }).end(req.headers.cookie ?? "none");
  if (req.url === "/page") return res.writeHead(200, { "content-type": "text/html" }).end("<h1>sign in</h1>");
  res.writeHead(201, { "content-type": "application/octet-stream", "set-cookie": "a=1" }).end(Buffer.concat(chunks));
});
await new Promise((r) => app.listen(APP, "127.0.0.1", r));
let client;
try {
  const url = await new Promise((r) => execFile(BIN, ["url"], { env }, (_, out) => r(out.trim())));
  check("front page explains itself", /don't store your webhooks/.test((await request(`${RELAY}/`, { method: "GET" })).text));
  check("offline inbox gives 503", (await request(url)).status === 503);
  client = spawn(BIN, ["listen", String(APP)], { env });
  let log = "";
  client.stderr.on("data", (d) => (log += d));
  for (let i = 0; i < 200 && !log.includes("connected"); i++) await sleep(100);
  check("client connects over TLS", log.includes("connected"), log);
  for (const size of [1024, 5 * 1048576]) {
    const b = crypto.randomBytes(size);
    const r = await request(url, { body: b });
    check(`${size} bytes round trip`, r.status === 201 && r.body.equals(b), `${r.status} ${r.body.length}`);
    check("no cookie is passed on", r.headers["set-cookie"] === undefined);
    check("reply is sandboxed", /sandbox/.test(r.headers["content-security-policy"] ?? "") && r.headers["x-content-type-options"] === "nosniff");
  }
  for (let i = 0; i < 3; i++) {
    const big = await request(`${url}/big`);
    check("8 MiB reply passes", big.status === 200 && big.body.length === 8 * 1048576, `${big.status} ${big.body.length}`);
  }
  check("a sender's cookie does not reach the app", (await request(`${url}/cookie`, { headers: { cookie: "session=1" } })).text === "none");
  const page = await request(`${url}/page`);
  check("a web page is not passed on", page.status === 502 && !page.text.includes("sign in"), page.text);
  const nav = await request(url, { method: "GET", headers: { "sec-fetch-mode": "navigate" } });
  check("a browser page load is refused", nav.status === 403, nav.status);
  check("over 5 MiB is refused", (await request(url, { body: Buffer.alloc(5 * 1048576 + 1) })).status === 413);
} catch (e) {
  check("the test ran to the end", false, e.stack);
} finally {
  client?.kill("SIGKILL");
  app.closeAllConnections();
  app.close();
  fs.rmSync(HOME, { recursive: true, force: true });
}
console.log(failures ? `${failures} FAILED` : "all passed");
process.exit(failures ? 1 : 0);
