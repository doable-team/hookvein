// The relay's front page. Static: no scripts, and nothing from a request is put in it.
import text from "../../assets/fonts/openmono-kinky-400.woff2";
import head from "../../assets/fonts/openmono-cond-500.woff2";

const FONTS: Record<string, ArrayBuffer> = { "/_font/text.woff2": text, "/_font/head.woff2": head };

export function font(path: string): Response | null {
  const data = FONTS[path];
  return data ? new Response(data, {
    headers: { "content-type": "font/woff2", "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" },
  }) : null;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const MARK = `<path fill="#dc1f3a" d="M16 1 27 19a11.5 11.5 0 1 1-22 0Z"/><path fill="none" stroke="#090909" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M19 14.6v8.4a4.4 4.4 0 0 1-8.8 0v-3.6l3 2.6"/><circle cx="19" cy="12.4" r="2.2" fill="none" stroke="#090909" stroke-width="1.8"/>`;
const ICON = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 36">${MARK}</svg>`);

const CSS = `
@font-face { font-family: "OpenMono Kinky"; src: url("/_font/text.woff2") format("woff2"); font-display: swap; }
@font-face { font-family: "OpenMono Cond"; src: url("/_font/head.woff2") format("woff2"); font-weight: 500; font-display: swap; }
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #090909; color: #e6e6e6; font: 16px/1.65 "OpenMono Kinky", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace; }
.wrap { max-width: 1040px; margin: 0 auto; padding: 72px 24px 48px; }
.logo { display: flex; align-items: center; gap: 12px; margin: 0 0 24px; font: 500 44px/1 "OpenMono Cond", ui-monospace, monospace; letter-spacing: .02em; text-transform: uppercase; color: #fff; }
.logo svg { width: 36px; height: 41px; }
p { margin: 0 0 12px; }
mark { background: #dc1f3a; color: #090909; padding: 0 .45ch; text-transform: uppercase; white-space: nowrap; }
.warn { color: #a2a2a2; margin-top: 20px; }
.warn b, .no { color: #ff4258; font-weight: 400; }
section { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 24px 48px; margin-top: 72px; }
h2 { margin: 0 0 8px; font: 500 21px/1.25 "OpenMono Cond", ui-monospace, monospace; letter-spacing: .04em; text-transform: uppercase; color: #f2f2f2; }
section > div:first-child p { color: #a2a2a2; }
pre { margin: 0 0 4px; padding: 12px 16px; background: #141414; color: #fff; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
pre i { font-style: normal; color: #ff4258; }
.out { background: none; color: #a2a2a2; margin-bottom: 20px; }
.step { color: #a2a2a2; margin: 0 0 6px; }
.out b { color: #fff; font-weight: 400; }
a { color: #ff4258; text-underline-offset: .3em; }
footer { margin-top: 88px; color: #8a8a8a; }
@media (max-width: 760px) { .wrap { padding-top: 40px; } section { grid-template-columns: minmax(0, 1fr); margin-top: 52px; } }
`;

export function page(contact: string | undefined): Response {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>hookvein: webhooks on localhost</title>
<meta name="description" content="Get a public URL, receive webhooks on localhost, and replay them. History stays on your machine.">
<link rel="icon" href="${ICON}"><style>${CSS}</style></head>
<body><div class="wrap">
<header>
<h1 class="logo"><svg viewBox="0 0 32 36" aria-hidden="true">${MARK}</svg>hookvein</h1>
<p>receive <mark>webhooks</mark> on localhost.</p>
<p>your app's <mark>real reply</mark> goes back to the sender.</p>
<p>every request is kept on <mark>your machine</mark>, ready to replay.</p>
<p class="warn"><b>in development.</b> written in a pre-alpha language, with unaudited TLS. for development and testing only: do not put it in the path of live payments.</p>
</header>
<main>
<section><div><h2>how it works</h2><p>run one command, and give the URL it prints to the service that sends webhooks.</p></div>
<div>
<p class="step">start it:</p>
<pre><i>$</i> hookvein listen 3000/webhook</pre>
<pre class="out">URL:  https://&lt;relay&gt;/&lt;inbox&gt;
to:   http://127.0.0.1:3000/webhook
connected
#1  POST /  -&gt;  <span class="no">500</span>  4 ms</pre>
<p class="step">your app failed. fix it, then send the same webhook again:</p>
<pre><i>$</i> hookvein replay 1</pre>
<pre class="out">#2  <b>200</b>  3 ms</pre>
</div></section>
<section><div><h2>privacy</h2></div>
<div><p>we don't store your webhooks. they pass through this relay in memory, unencrypted to it, and are saved only on the receiving developer's device.</p>
<p>request bodies and headers are not logged. Cloudflare runs the relay and keeps its own traffic statistics.</p></div></section>
${contact ? `<section><div><h2>abuse</h2></div><div><p>report it to <a href="mailto:${escape(contact)}">${escape(contact)}</a>.</p></div></section>` : ""}
</main>
<footer>written in <a href="https://blood-lang.org/">Blood</a>. an independent project, not made by the Blood team.</footer>
</div></body></html>
`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "vary": "accept",
    },
  });
}
