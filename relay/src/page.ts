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
const REPO = "https://github.com/doable-team/hookvein";
const ICON = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 36">${MARK}</svg>`);

const CSS = `
@font-face { font-family: "OpenMono Kinky"; src: url("/_font/text.woff2") format("woff2"); font-display: swap; }
@font-face { font-family: "OpenMono Cond"; src: url("/_font/head.woff2") format("woff2"); font-weight: 500; font-display: swap; }
:root { color-scheme: dark; --red: #dc1f3a; --hot: #ff4258; --dim: #a2a2a2; }
* { box-sizing: border-box; }
body { margin: 0; background: #090909; color: #e6e6e6; font: 16px/1.65 "OpenMono Kinky", "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace; overflow-x: hidden; }
.defs { position: absolute; width: 0; height: 0; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 28px 24px 48px; }
nav { display: flex; justify-content: space-between; align-items: center; gap: 24px; }
.logo { display: flex; align-items: center; gap: 10px; margin: 0; font: 500 26px/1 "OpenMono Cond", ui-monospace, monospace; letter-spacing: .03em; text-transform: uppercase; color: #fff; }
.logo svg { width: 24px; height: 27px; }
a { color: var(--hot); text-underline-offset: .3em; }
a:focus-visible, label:focus-visible, input:focus-visible + label { outline: 2px solid #fff; outline-offset: 3px; }
nav a { color: #e6e6e6; padding: 10px 0; }
h1 { margin: 72px 0 24px; max-width: 17ch; font: 500 clamp(38px, 7.4vw, 84px)/1.08 "OpenMono Cond", ui-monospace, monospace; letter-spacing: -.01em; text-transform: uppercase; color: #fff; }
.lead { line-height: 2; text-wrap: pretty; max-width: 62ch; margin: 0 0 28px; }

/* Ink stamp: the block behind the word is roughened by an SVG noise filter. */
.ink { font-weight: 700; position: relative; z-index: 0; display: inline-block; padding: 0 .4em; margin: 0 .1em; color: #090909; white-space: nowrap; }
.ink::before { content: ""; position: absolute; z-index: -1; inset: .12em 0; background: var(--red); border-radius: 2px; filter: url(#ink-a); }
.ink.b::before { filter: url(#ink-b); }
h1 .ink { font-weight: 500; margin: .06em 0 0; padding: 0 .2em; transform: rotate(-1.2deg); }
h1 .ink::before { inset: .02em -.02em .05em; filter: url(#ink-big); }
.get { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 32px; margin: 0 0 20px; }
.get a { padding: 10px 0; }
.get .ink { margin: 0; padding: 11px 22px; text-decoration: none; text-transform: uppercase; }
.get .ink::before { inset: 0; }
.get .ink:hover::before { background: var(--hot); }
.warn { text-wrap: pretty; max-width: 70ch; margin: 0; color: var(--dim); }
.warn b { color: var(--hot); font-weight: 400; }

/* The vein: one webhook's trip, out and back. */
.vein { margin: 64px 0 56px; }
.vein svg { display: block; width: 100%; height: auto; overflow: visible; }
.vein text { fill: #fff; font: 15px "OpenMono Kinky", ui-monospace, monospace; }
.vein .sub { fill: #c4c4c4; font-size: 14px; }
.vein .tube { fill: none; stroke: #7d1526; stroke-width: 8; stroke-linecap: round; }
.vein .gap { fill: none; stroke: #090909; stroke-width: 16; }
.vein circle { fill: var(--red); }
.vein .flow { fill: none; stroke: var(--red); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 40 1000; animation: flow 5s linear infinite; }
.vein .back { stroke: #fff; animation-delay: 2.5s; }
@keyframes flow { from { stroke-dashoffset: 40; opacity: 1; } 48% { opacity: 1; } 50%, to { stroke-dashoffset: -1000; opacity: 0; } }
.vein.tall { display: none; }

/* Terminal window. Tabs are radio buttons, so the page needs no script. */
.term { background: #101010; border: 1px solid #333; border-radius: 10px; overflow: hidden; box-shadow: 0 28px 60px -24px #000; }
.bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; height: 38px; padding: 0 14px; background: #1c1c1c; color: var(--dim); font-size: 13px; }
.dots { display: flex; gap: 8px; }
.dots i { width: 12px; height: 12px; border-radius: 50%; background: #484848; }
.dots i:first-child { background: var(--red); }
.term input { position: absolute; opacity: 0; pointer-events: none; }
.tabs { display: grid; grid-template-columns: repeat(4, 1fr); background: #161616; border-bottom: 1px solid #333; }
.tabs label { min-height: 44px; padding: 9px 18px; color: var(--dim); border-right: 1px solid #2a2a2a; cursor: pointer; white-space: nowrap; text-align: center; }
.tabs label:last-child { border-right: 0; }
.tabs label:hover { color: #fff; }
.screen { display: none; min-height: 410px; margin: 0; padding: 22px 24px 26px; font: inherit; font-size: 15px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; color: #c8c8c8; }
#t1:checked ~ .s1, #t2:checked ~ .s2, #t3:checked ~ .s3, #t4:checked ~ .s4 { display: block; }
#t1:checked ~ .tabs [for=t1], #t2:checked ~ .tabs [for=t2], #t3:checked ~ .tabs [for=t3], #t4:checked ~ .tabs [for=t4] { background: #101010; color: #fff; box-shadow: inset 0 2px var(--red); }
#t1:focus-visible ~ .tabs [for=t1], #t2:focus-visible ~ .tabs [for=t2], #t3:focus-visible ~ .tabs [for=t3], #t4:focus-visible ~ .tabs [for=t4] { outline: 2px solid #fff; outline-offset: -3px; }
.ps { color: #7f7f7f; } .ps b { color: var(--hot); font-weight: 400; }
.cmd { display: inline-block; vertical-align: bottom; max-width: 100%; color: #fff; }
.say { color: #a8a8a8; } .hi { color: #fff; }
.st, .code { width: 5ch; margin: 0; padding: 0; text-align: center; }
.code { display: inline-block; background: #2c2c2c; color: #fff; }
.caret { display: inline-block; width: 1ch; height: 1.15em; vertical-align: text-bottom; background: var(--red); animation: blink 1.1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: no-preference) {
  .cmd { overflow: hidden; white-space: nowrap; animation: type .9s steps(26) .25s both; }
  .o { animation: show .01s linear both; animation-delay: calc(1.25s + var(--n, 0) * .45s); }
  @keyframes type { from { max-width: 0; } to { max-width: 44ch; } }
  @keyframes show { from { opacity: 0; } to { opacity: 1; } }
}
@media (prefers-reduced-motion: reduce) { .caret { animation: none; } .vein .flow { animation: none; stroke-dasharray: none; stroke-width: 2; } }

section { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px 48px; margin-top: 80px; }
h2 { margin: 0; font: 500 24px/1.25 "OpenMono Cond", ui-monospace, monospace; letter-spacing: .03em; text-transform: uppercase; color: #fff; }
section p { max-width: 66ch; margin: 0 0 12px; }
dl { margin: 0; } dt { color: #fff; } dd { margin: 0 0 20px; color: var(--dim); overflow-wrap: anywhere; }
footer { margin-top: 88px; color: #8f8f8f; }
@media (max-width: 760px) {
  .w { display: none; }
  .wrap { padding-top: 18px; } h1 { margin-top: 44px; }
  section { grid-template-columns: minmax(0, 1fr); margin-top: 60px; }
  .vein.wide { display: none; } .vein.tall { display: block; max-width: 340px; margin-top: 40px; }
  .screen { padding: 18px 14px; font-size: 13px; min-height: 470px; } .tabs label { padding: 10px 2px; font-size: 13.5px; }
}
`;

// Rough edges for every stamp; the speckle is for the headline only, as it makes small text hard to read.
const ink = (id: string, seed: number, scale: number, freq: string, grain = "") =>
  `<filter id="${id}" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="shape"/>${grain}</filter>`;
const GRAIN = `<feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="26"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.9" result="speck"/><feComposite in="shape" in2="speck" operator="in"/>`;
const DEFS = `<svg class="defs" aria-hidden="true"><defs>${ink("ink-a", 11, 6, ".05 .11")}${ink("ink-b", 58, 6, ".06 .1")}${ink("ink-big", 23, 11, ".022 .05", GRAIN)}</defs></svg>`;

const OUT = "M34 60 C120 -4 220 -4 292 60 S470 124 550 124 S736 124 808 60 S980 -4 1066 60";
const BACK = "M1066 60 C980 124 880 124 808 60 S630 -4 550 -4 S364 -4 292 60 S120 124 34 60";
const VEIN = `<div class="vein wide"><svg viewBox="0 -16 1100 212" role="img" aria-label="A webhook goes from the sender through the relay to your machine, and your app's reply goes back the same way.">
<path class="tube" d="${BACK}"/><path class="gap" d="${OUT}"/><path class="tube" d="${OUT}"/><path class="flow" pathLength="500" d="${OUT}"/><path class="flow back" pathLength="500" d="${BACK}"/>
<circle cx="34" cy="60" r="11"/><circle cx="1066" cy="60" r="11"/><text class="sub" x="163" y="66" text-anchor="middle">webhook &#8594;</text><text class="sub" x="937" y="66" text-anchor="middle">&#8592; real reply</text>
<text x="550" y="56" text-anchor="middle">relay</text><text class="sub" x="550" y="76" text-anchor="middle">passes it on, stores nothing</text>
<text x="20" y="166">sender</text><text class="sub" x="20" y="186">Razorpay, Stripe, GitHub</text>
<text x="1080" y="166" text-anchor="end">your machine</text><text class="sub" x="1080" y="186" text-anchor="end">saves it, answers it</text></svg></div>
<div class="vein tall" aria-hidden="true"><svg viewBox="0 0 320 300">
<path class="tube" d="M22 20 C2 90 46 120 22 160 S4 240 22 280"/><path class="tube" d="M50 280 C70 220 28 190 50 150 S70 70 50 20"/>
<path class="flow" pathLength="500" d="M22 20 C2 90 46 120 22 160 S4 240 22 280"/><path class="flow back" pathLength="500" d="M50 280 C70 220 28 190 50 150 S70 70 50 20"/>
<text x="92" y="28">sender</text><text class="sub" x="92" y="48">Razorpay, Stripe, GitHub</text><text x="92" y="146">relay</text><text class="sub" x="84" y="166">passes it on, stores nothing</text><text x="92" y="262">your machine</text><text class="sub" x="92" y="282">saves it, answers it</text></svg></div>`;

const ask = (command: string) => `<span class="ps">~/shop <b>$</b> </span><span class="cmd">${command}</span>\n`;
const o = (n: number, text: string) => `<span class="o" style="--n:${n}">${text}</span>\n`;
const END = `<span class="o" style="--n:5"><span class="ps">~/shop <b>$</b> </span><span class="caret"></span></span>`;
const no = `<span class="ink st">500</span>`, yes = `<span class="code">200</span>`;
const SCREENS = [
  ask("hookvein listen 3000/webhook") +
    o(0, `URL:  <span class="hi">https://hookvein.doable.team/&lt;inbox&gt;</span>\nto:   http://127.0.0.1:3000/webhook`) + o(1, "connected") +
    o(3, `\n<span class="say"># a payment webhook arrives. your app has a bug.</span>`) + o(4, `#1  POST /  -&gt;  ${no}  5 ms`) +
    `<span class="o" style="--n:5"><span class="caret"></span></span>`,
  ask("hookvein show 1") +
    o(0, `#1  2027-01-01T05:35:04Z<span class="w">  inbox default</span>\nPOST /  to http://127.0.0.1:3000/webhook`) +
    o(1, `\nRequest body (43 bytes):\n<span class="hi">{\n  "event": "payment.captured",\n  "amount": 49900\n}</span>`) +
    o(2, `\nReply: ${no}  5 ms`) + o(3, `\n<span class="say"># the field is "amount". the code reads "amout". fix it.</span>`) + END,
  ask("hookvein replay 1") + o(0, `#2  ${yes}  4 ms`) +
    o(1, `\n<span class="say"># same webhook, fixed code. no second test payment.</span>\n`) +
    `<span class="o" style="--n:2"><span class="ps">~/shop <b>$</b> </span><span class="hi">hookvein list</span></span>\n` +
    o(3, `#2  <span class="w">default  </span>POST /  -&gt;  ${yes}  4 ms<span class="w">  43 B  (replay of #1)</span>\n#1  <span class="w">default  </span>POST /  -&gt;  ${no}  5 ms<span class="w">  43 B</span>`) + END,
  ask("cat .mcp.json") +
    o(0, `<span class="hi">{\n  "mcpServers": {\n    "hookvein": {\n      "command": "hookvein",\n      "args": ["mcp"]\n    }\n  }\n}</span>`) +
    o(2, `\n<span class="say"># your coding agent can now read and replay webhooks.\n# sensitive headers stay hidden.</span>`) + END,
];
const TABS = ["1 listen", "2 look", "3 replay", "4 agent"];
const TERM = `<div class="term"><div class="bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>hookvein</span><span></span></div>
${TABS.map((t, i) => `<input type="radio" name="t" id="t${i + 1}" aria-label="${t}"${i ? "" : " checked"}>`).join("")}<div class="tabs">${TABS.map((t, i) => `<label for="t${i + 1}">${t}</label>`).join("")}</div>
${SCREENS.map((s, i) => `<pre class="screen s${i + 1}">${s}</pre>`).join("\n")}</div>`;

export function page(contact: string | undefined): Response {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>hookvein: webhooks on localhost</title>
<meta name="description" content="Get a public URL, receive webhooks on localhost, and replay them. History stays on your machine.">
<link rel="icon" href="${ICON}"><style>${CSS}</style></head>
<body>${DEFS}<div class="wrap">
<nav><p class="logo"><svg viewBox="0 0 32 36" aria-hidden="true">${MARK}</svg>hookvein</p><a href="${REPO}">GitHub</a></nav>
<main>
<h1>webhooks, straight to <span class="ink">localhost</span></h1>
<p class="lead">your app's <span class="ink">real reply</span> goes back to the sender. every request is kept on <span class="ink b">your machine</span> ready to replay.</p>
<p class="get"><a class="ink" href="${REPO}/releases">download</a> <a href="${REPO}">read the source</a> <span>Linux and Mac. MIT.</span></p>
<p class="warn"><b>in development.</b> written in a pre&#8209;alpha language, with unaudited TLS. for development and testing only: do not put it in the path of live payments.</p>
${VEIN}
${TERM}
<section><h2>get it</h2><dl>
<dt>Ubuntu, Debian</dt><dd>sudo apt install ./hookvein_*_amd64.deb</dd>
<dt>Mac, macOS 15 or newer</dt><dd>open the .dmg, then follow the <a href="${REPO}#install">three commands in the README</a></dd>
<dt>your own relay</dt><dd>the same Worker runs on your Cloudflare account: <a href="${REPO}/blob/main/SELF-HOSTING.md">self-hosting</a></dd>
</dl></section>
<section><h2>privacy</h2><div><p>we don't store your webhooks. they pass through this relay in memory, unencrypted to it, and are saved only on the receiving developer's device.</p>
<p>request bodies and headers are not logged. Cloudflare runs the relay and keeps its own traffic statistics.</p></div></section>
${contact ? `<section><h2>abuse</h2><p>report it to <a href="mailto:${escape(contact)}">${escape(contact)}</a>.</p></section>` : ""}
</main>
<footer>client written in <a href="https://blood-lang.org/">Blood</a>. an independent project, not made by the Blood team.</footer>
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
