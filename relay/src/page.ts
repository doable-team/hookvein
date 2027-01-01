// The relay's front page. Static: nothing from a request is put in it. Its one script draws the scene.
import text from "../../assets/fonts/openmono-kinky-400.woff2";
import head from "../../assets/fonts/openmono-cond-500.woff2";
import scene from "./scene.browser.js";

const FONTS: Record<string, ArrayBuffer> = { "/_font/text.woff2": text, "/_font/head.woff2": head };

export function asset(path: string): Response | null {
  if (path === "/_page/scene.js") return new Response(scene, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" },
  });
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

/* The scene, its stories and its steps. */
.show { margin-top: 64px; }
.show:not(.live) :is(.top, #stage, #steps, .tell) { display: none; } /* without the script, only the terminal */
.show:not(.live) #out { height: auto; }
.top { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px 32px; flex-wrap: wrap; margin-bottom: 18px; }
#stories { display: flex; flex-wrap: wrap; gap: 4px 30px; }
button { padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
#stories button { position: relative; min-height: 44px; color: var(--dim); }
#stories button::after { content: ""; position: absolute; left: 0; right: 0; bottom: 4px; height: 4px; border-radius: 2px; background: #2e2e2e; }
#stories button:hover { color: #fff; }
#stories [aria-pressed=true] { color: #fff; } #stories [aria-pressed=true]::after { background: var(--red); filter: url(#ink-b); }
#play { min-width: 9ch; min-height: 44px; color: var(--hot); text-align: right; text-decoration: underline; text-underline-offset: .3em; }
#stage { position: relative; overflow: hidden; }
#inner { position: relative; will-change: transform; }
#art { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
.tag { position: absolute; top: calc(100% - 2px); transform: translateX(-50%); color: #e6e6e6; font-size: 15px; line-height: 1.3; white-space: nowrap; }
#steps { position: relative; display: flex; justify-content: space-between; margin: 20px 0 14px; }
#steps::before, #go { content: ""; position: absolute; left: 8px; right: 8px; top: 21px; height: 2px; background: #3a3a3a; }
#go { background: var(--red); transform: scaleX(0); transform-origin: 0 0; }
#steps button { position: relative; width: 44px; height: 44px; margin: 0 -14px; }
#steps button::after { content: ""; position: absolute; inset: 15px; border-radius: 50%; background: #090909; border: 2px solid #6a6a6a; }
#steps [data-past]::after { background: var(--red); border-color: var(--red); }
#steps [aria-current]::after { inset: 12px; }
.tell { display: flex; gap: 6px 18px; align-items: baseline; align-content: flex-start; flex-wrap: wrap; min-height: 2.2lh; margin: 0 0 26px; font-size: 17px; }
#stamp { text-transform: uppercase; margin: 0; }

.term { background: #101010; border: 1px solid #333; border-radius: 10px; overflow: hidden; }
.bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; height: 36px; padding: 0 14px; background: #1c1c1c; color: var(--dim); font-size: 13px; }
.dots { display: flex; gap: 8px; }
.dots i { width: 12px; height: 12px; border-radius: 50%; background: #484848; }
.dots i:first-child { background: var(--red); }
.term { container-type: inline-size; }
#out { height: 454px; overflow-y: auto; margin: 0; padding: 10px 14px; font: inherit; font-size: clamp(10.5px, 3.2cqw, 15px); line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; color: #c8c8c8; scrollbar-width: none; }
.block { display: block; margin: 0 0 13px; border: 1px solid #2b2b2b; border-left: 3px solid #5a5a5a; border-radius: 5px; overflow: hidden; }
.block.won { border-left-color: #6fd08c; } .block.lost { border-left-color: var(--red); } .block.note { border-style: dashed; border-left-style: solid; }
.ask { display: flex; align-items: baseline; padding: .4em .9em; background: #212121; color: #fff; }
.line { flex: 1; min-width: 0; }
.ps { color: var(--hot); font-weight: 700; } .tool .ps { color: #c3a5ff; }
.prog { color: #fff; font-weight: 700; } .verb2 { color: #ff8c9b; } .tool .verb2 { color: #c3a5ff; } .arg { color: #f0d58c; }
.where { margin-left: 1ch; color: #a2a2a2; font-size: .85em; white-space: nowrap; }
.where.live { color: #6fd08c; } .where.live::before { content: ""; display: inline-block; width: .55em; height: .55em; margin-right: .6ch; border-radius: 50%; background: currentColor; }
.result { display: block; padding: .45em .9em .55em; background: #0d0d0d; }
.row { display: block; padding-left: 2ch; text-indent: -2ch; }
.row > * { text-indent: 0; }
.link { color: #78c4ff; text-decoration: underline; text-underline-offset: .2em; }
.id { color: #c3a5ff; } .verb { color: #fff; font-weight: 700; } .key { color: #9fd3e8; } .str { color: #f0d58c; } .num { color: #ffb27a; }
.good { color: #6fd08c; } .err { color: var(--hot); font-weight: 700; } .dim { color: #969696; }
.say { color: #a8a8a8; } .del { color: #ff7f8f; } .add { color: #6fd08c; }
.st, .code { width: 5ch; margin: 0; padding: 0; text-align: center; }
.code { display: inline-block; border-radius: 2px; background: #6fd08c; color: #090909; font-weight: 700; }
.idle { display: block; padding-left: calc(.9em + 3px); }
.room { display: block; }
.caret { display: inline-block; width: 1ch; height: 1.15em; vertical-align: text-bottom; background: var(--red); animation: blink 1.1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .caret { animation: none; } }

section { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px 48px; margin-top: 80px; }
h2 { margin: 0; font: 500 24px/1.25 "OpenMono Cond", ui-monospace, monospace; letter-spacing: .03em; text-transform: uppercase; color: #fff; }
section p { max-width: 66ch; margin: 0 0 12px; }
dl { margin: 0; } dt { color: #fff; } dd { margin: 0 0 20px; color: var(--dim); overflow-wrap: anywhere; }
footer { margin-top: 88px; color: #8f8f8f; }
@media (max-width: 760px) {
  .wrap { padding-top: 18px; } h1 { margin-top: 44px; }
  section { grid-template-columns: minmax(0, 1fr); margin-top: 60px; }
  .show { margin-top: 44px; } #stage { margin: 0 -24px; } .tag { font-size: 13px; }
  .top { align-items: center; gap: 0 16px; } #stories { gap: 0 18px; } .top button { font-size: 14px; } #play { margin-left: auto; }
  .tell { min-height: 4.4lh; font-size: 16px; } .term { margin: 0 -14px; } #out { padding: 9px; height: 384px; } .ask, .result { padding-left: .7em; padding-right: .7em; }
}
`;

// Rough edges for every stamp; the speckle is for the headline only, as it makes small text hard to read.
const ink = (id: string, seed: number, scale: number, freq: string, grain = "") =>
  `<filter id="${id}" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="shape"/>${grain}</filter>`;
const GRAIN = `<feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="26"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -9 6.9" result="speck"/><feComposite in="shape" in2="speck" operator="in"/>`;
const DEFS = `<svg class="defs" aria-hidden="true"><defs>${ink("ink-a", 11, 6, ".05 .11")}${ink("ink-b", 58, 6, ".06 .1")}${ink("ink-big", 23, 11, ".022 .05", GRAIN)}</defs></svg>`;

const SHOW = `<div class="show">
<div class="top"><div id="stories" role="group" aria-label="Stories"><button type="button" aria-pressed="true">bug</button><button type="button" aria-pressed="false">agent fix</button><button type="button" aria-pressed="false">laptop closed</button></div><button type="button" id="play">play</button></div>
<div id="stage" role="img" aria-label="A card machine sends a webhook through a vein to a beating heart, the relay. The heart pumps it to your machine, where a copy is kept in a jar and your app answers. The reply flows back."><div id="inner"><canvas id="art" width="536" height="196"></canvas>
<span class="tag" style="left:10.4%">the sender</span><span class="tag" style="left:43.6%">the relay</span><span class="tag" style="left:84%">your machine</span></div></div>
<div id="steps" role="group" aria-label="Steps"><span id="go" aria-hidden="true"></span></div>
<p class="tell"><span class="ink" id="stamp">listen</span> <span id="say">one command opens a vein from your laptop to the relay.</span></p>
<div class="term"><div class="bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>your machine</span><span></span></div>
<pre id="out" aria-label="What hookvein prints"><span class="block"><span class="ask"><span class="ps">$ </span><span class="line"><span class="prog">hookvein</span> <span class="verb2">listen</span> <span class="arg">3000/webhook</span></span></span><span class="result"><span class="row"><span class="dim">URL:</span>  <span class="link">https://hookvein.doable.team/&lt;inbox&gt;</span></span><span class="row"><span class="dim">to:</span>   <span class="link">http://127.0.0.1:3000/webhook</span></span><span class="row good">connected</span></span></span></pre></div>
</div>`;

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
${SHOW}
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
</div><script src="/_page/scene.js" defer></script></body></html>
`;
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "vary": "accept",
    },
  });
}
