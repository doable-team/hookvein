// hookvein relay: holds the sender's request while the client answers over a WebSocket.
// It writes nothing to storage and logs nothing about requests.
import { DurableObject } from "cloudflare:workers";
import { font, page } from "./page";

interface Limiter { limit(options: { key: string }): Promise<{ success: boolean }> }

export interface Env {
  INBOX: DurableObjectNamespace<Inbox>;
  /** "1" for a relay shared by strangers: no HTML, cookies or browser page loads. */
  HOSTED?: string;
  /** Comma separated inbox IDs to refuse. */
  BLOCKED_INBOXES?: string;
  /** Shown on the front page. */
  ABUSE_CONTACT?: string;
  REPLY_TIMEOUT_MS?: string;
  RATE_INBOX?: Limiter;
  RATE_IP?: Limiter;
}

type Pairs = [string, string][];
interface Reply { v: number; type: string; id: string; status: number; headers: Pairs; body: string; error: string }

const PROTOCOL = 1;
const MAX_REQUEST = 5 * 1024 * 1024;
const MAX_REPLY = 8 * 1024 * 1024;
const MAX_WAITING = 32;
const DEFAULT_TIMEOUT = 25_000;
// Request bodies one inbox may have in memory at once. An object has 128 MB, shared with others.
const MAX_BUFFERED = 24 * 1024 * 1024;
// A sender must finish its upload in this time, or it would hold a waiting place for ever.
const UPLOAD_TIMEOUT = 10_000;

const HOP = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer",
  "content-length", "host", "expect", "proxy-connection", "proxy-authorization", "proxy-authenticate"]);
// Headers a shared relay must not let one user set on a domain everyone shares.
const HOSTED_DROP = new Set(["set-cookie", "set-cookie2", "strict-transport-security", "clear-site-data",
  "service-worker-allowed", "refresh", "link", "content-security-policy", "content-security-policy-report-only",
  "report-to", "reporting-endpoints", "nel", "alt-svc", "access-control-allow-credentials", "www-authenticate"]);
// Content a browser would render as a page or run.
const ACTIVE = /^\s*(text\/html|text\/xml|text\/xsl|application\/(xhtml\+xml|xml)|image\/svg\+xml|multipart\/x-mixed-replace|[^;]*\+xml)/i;

async function inboxId(secret: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
// A plain loop: Uint8Array.from with a callback costs many times the size of the body in memory.
function fromBase64(s: string): Uint8Array {
  const text = atob(s);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

const plain = (status: number, text: string) =>
  new Response(`hookvein: ${text}\n`, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff", "x-hookvein-error": "1" },
  });

type Refusal = "large" | "slow" | "busy";

/**
 * The body, or why it was refused, without buffering the rest. `take` is asked before each chunk
 * is kept, so the caller can bound what all senders hold together.
 */
async function readBounded(request: Request, limit: number, take: (bytes: number) => boolean): Promise<Uint8Array | Refusal> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) return "large";
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let late = false;
  const timer = setTimeout(() => { late = true; reader.cancel().catch(() => {}); }, UPLOAD_TIMEOUT);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (late) return "slow";
      if (done) break;
      size += value.length;
      const refusal = size > limit ? "large" : take(value.length) ? null : "busy";
      if (refusal) { await reader.cancel(); return refusal; }
      chunks.push(value);
    }
  } catch {
    return "slow";
  } finally {
    clearTimeout(timer);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

const allowed = async (limiter: Limiter | undefined, key: string) => !limiter || (await limiter.limit({ key })).success;
const isBrowserPageLoad = (r: Request) =>
  r.headers.get("sec-fetch-mode") === "navigate" ||
  ["document", "iframe", "frame", "object", "embed"].includes(r.headers.get("sec-fetch-dest") ?? "");

function about(env: Env): Response {
  const lines = [
    "hookvein relay. It passes webhooks to the hookvein client on a developer's own machine.",
    "",
    "Privacy: we don't store your webhooks. They pass through this relay in memory, unencrypted to",
    "it, and are saved only on the receiving developer's device. Request bodies and headers are not",
    "logged. Cloudflare runs the relay and keeps its own traffic statistics.",
    "",
    "For development and testing only. Do not put it in the path of live payments.",
  ];
  if (env.ABUSE_CONTACT) lines.push("", `Report abuse: ${env.ABUSE_CONTACT}`);
  return new Response(lines.join("\n") + "\n", {
    headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    if (url.pathname === "/") {
      // A page for browsers, plain text for curl.
      return /text\/html/.test(request.headers.get("accept") ?? "") ? page(env.ABUSE_CONTACT) : about(env);
    }
    const asset = font(url.pathname);
    if (asset) return asset;
    if (!(await allowed(env.RATE_IP, ip))) return plain(429, "too many requests from your address");

    if (url.pathname === "/_connect") {
      const secret = request.headers.get("x-hookvein-secret") ?? "";
      if (secret.length < 32 || secret.length > 200) return plain(401, "secret missing or wrong length");
      if (request.headers.get("x-hookvein-protocol") !== String(PROTOCOL)) {
        return plain(426, `this relay speaks protocol ${PROTOCOL}; update the client or the relay`);
      }
      const id = await inboxId(secret);
      if (blocked(env, id)) return plain(403, "this inbox is blocked");
      return env.INBOX.get(env.INBOX.idFromName(id)).fetch(request);
    }

    const id = url.pathname.split("/")[1] ?? "";
    if (!/^[0-9a-f]{32}$/.test(id)) return plain(404, "no such inbox");
    if (blocked(env, id)) return plain(403, "this inbox is blocked");
    if (env.HOSTED === "1" && isBrowserPageLoad(request)) {
      return plain(403, "this shared relay does not serve pages to browsers; run your own relay for that");
    }
    if (!(await allowed(env.RATE_INBOX, id))) return plain(429, "too many requests for this inbox");
    if (Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST) return plain(413, "body too large");
    return env.INBOX.get(env.INBOX.idFromName(id)).fetch(request);
  },
};

const blocked = (env: Env, id: string) => (env.BLOCKED_INBOXES ?? "").split(",").some((b) => b.trim() === id);

export class Inbox extends DurableObject<Env> {
  // Lives only while senders are waiting; a pending request keeps the object awake.
  private waiting = new Map<string, { socket: WebSocket; done: (r: Reply | string) => void }>();
  private arriving = 0;
  private buffered = 0;

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/_connect") {
      if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return plain(426, "websocket only");
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced by a newer client");
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (!this.socket()) return plain(503, "client offline");
    if (this.waiting.size + this.arriving >= MAX_WAITING) return plain(429, "too many requests waiting");
    // Browsers attach the parent domain's cookies to a shared relay; an inbox owner must not get them.
    const hosted = this.env.HOSTED === "1";
    const headers = [...request.headers].filter(([k]) =>
      !HOP.has(k) && !k.startsWith("cf-") && !k.startsWith("x-hookvein-") && !(hosted && k === "cookie"));
    const id = crypto.randomUUID();
    const path = url.pathname.slice(33) || "/";
    const sent = await this.pass(request, id, path + url.search, headers);
    if (sent instanceof Response) return sent;
    const timeout = Number(this.env.REPLY_TIMEOUT_MS) || DEFAULT_TIMEOUT;
    const timer = setTimeout(() => this.waiting.get(id)?.done("timeout"), timeout);
    try {
      return this.respond(request, await sent.answer);
    } finally {
      clearTimeout(timer);
      this.waiting.delete(id);
    }
  }

  // Reads the body and sends it on. A method of its own, so the body is not kept while waiting.
  private async pass(request: Request, id: string, path: string, headers: string[][]): Promise<Response | { answer: Promise<Reply | string> }> {
    let held = 0;
    const take = (bytes: number) => {
      if (this.buffered + bytes > MAX_BUFFERED) return false;
      this.buffered += bytes;
      held += bytes;
      return true;
    };
    this.arriving++;
    try {
      const body = await readBounded(request, MAX_REQUEST, take);
      if (body === "large") return plain(413, "body too large");
      if (body === "slow") return plain(408, "the body took too long to arrive");
      if (body === "busy") return plain(429, "too much data waiting for this inbox");
      // The client may have changed while the body was arriving.
      const socket = this.socket();
      if (!socket) return plain(503, "client offline");
      const answer = new Promise<Reply | string>((done) => this.waiting.set(id, { socket, done }));
      try {
        socket.send(JSON.stringify({ v: PROTOCOL, type: "request", id, method: request.method, path, headers, body: toBase64(body) }));
      } catch {
        this.waiting.get(id)?.done("disconnected");
      }
      return { answer };
    } finally {
      this.arriving--;
      this.buffered -= held;
    }
  }

  private socket(): WebSocket | undefined {
    return this.ctx.getWebSockets().filter((s) => s.readyState === WebSocket.OPEN).at(-1);
  }

  private respond(request: Request, reply: Reply | string): Response {
    const error = typeof reply === "string" ? reply : reply.error;
    if (error === "timeout") return plain(504, "no reply in time");
    if (error === "unreachable") return plain(502, "could not reach the local app");
    if (error === "too_large") return plain(502, "the app's reply is too large");
    if (error === "disconnected") return plain(502, "client disconnected");
    if (error || typeof reply === "string") return plain(502, "the client could not forward the request");

    try {
      const hosted = this.env.HOSTED === "1";
      const body = fromBase64(reply.body);
      if (body.length > MAX_REPLY) return plain(502, "the app's reply is too large");
      const out = new Headers();
      let type = "";
      for (const [k, v] of reply.headers) {
        const name = k.toLowerCase();
        if (HOP.has(name) || name.startsWith("x-hookvein-")) continue;
        if (hosted && HOSTED_DROP.has(name)) continue;
        if (name === "content-type") type += type ? `, ${v}` : v;
        // A Domain attribute could set cookies for the relay's parent domain.
        out.append(k, name === "set-cookie" ? v.replace(/;\s*domain\s*=[^;]*/gi, "") : v);
      }
      if (hosted) {
        if (type.split(",").some((t) => ACTIVE.test(t))) {
          return plain(502, `the app replied with ${reply.status} and a web page, which this shared relay does not pass on`);
        }
        if (!type) out.set("content-type", "application/octet-stream");
        out.set("x-content-type-options", "nosniff");
        out.set("content-security-policy", "sandbox; default-src 'none'");
      }
      const empty = request.method === "HEAD" || [101, 204, 205, 304].includes(reply.status);
      // "manual": the body is already encoded as the app sent it.
      return new Response(empty ? null : body, { status: reply.status, headers: out, encodeBody: "manual" });
    } catch {
      return plain(502, "the app's reply could not be passed on");
    }
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== "string") return;
    let reply: Reply;
    try { reply = JSON.parse(message) as Reply; } catch { return; }
    if (reply?.v !== PROTOCOL || reply.type !== "response" || !Array.isArray(reply.headers)) return;
    const entry = this.waiting.get(reply.id);
    if (entry && entry.socket === ws) entry.done(reply);
  }

  webSocketClose(ws: WebSocket, code: number): void {
    this.drop(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye"); } catch { /* already closed */ }
  }

  webSocketError(ws: WebSocket): void {
    this.drop(ws);
  }

  private drop(ws: WebSocket): void {
    for (const entry of this.waiting.values()) if (entry.socket === ws) entry.done("disconnected");
  }
}
