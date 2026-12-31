// Target app for the spike: reports exactly what it received and returns awkward replies.
import http from "node:http";
import zlib from "node:zlib";
import crypto from "node:crypto";

export const seen = [];
export function startApp(port) {
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    seen.push({ method: req.method, url: req.url, headers: req.headers, body });
    const path = req.url.split("?")[0];
    if (path === "/hang") await new Promise((r) => setTimeout(r, 30000));
    if (path === "/slow") await new Promise((r) => setTimeout(r, 6000));
    if (path === "/redirect") return res.writeHead(302, { location: "/elsewhere" }).end("moved");
    if (path === "/gzip") {
      return res.writeHead(200, { "content-encoding": "gzip", "content-type": "text/plain" }).end(zlib.gzipSync("zipped ".repeat(100)));
    }
    if (path === "/big") return res.writeHead(200).end(Buffer.alloc(Number(new URL(req.url, "http://x").searchParams.get("n")), 7));
    if (path === "/empty") return res.writeHead(204).end();
    if (path === "/status") return res.writeHead(418, { "x-app": "teapot" }).end("short and stout");
    res.writeHead(201, [
      "content-type", "application/octet-stream",
      "set-cookie", "a=1; Domain=example.com; Path=/",
      "set-cookie", "b=2",
      "x-body-sha256", crypto.createHash("sha256").update(body).digest("hex"),
    ]);
    res.end(body);
  });
  return new Promise((r) => server.listen(port, "127.0.0.1", () => r(server)));
}
