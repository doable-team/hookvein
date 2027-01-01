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
const VERSION = "0.1.4"; // the release the download buttons point to: publish it before deploying
const FILES = `${REPO}/releases/download/v${VERSION}`;
const DEB = `hookvein_${VERSION}_amd64.deb`, DEB_ARM = `hookvein_${VERSION}_arm64.deb`, DMG = `hookvein-${VERSION}-macos.dmg`;
// Platform marks from Simple Icons (CC0).
const mark = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const LINUX = mark("M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587-.003 1.23-.269 2.26-.334.699-.058 1.574.267 2.577.2.025.134.063.198.114.333l.003.003c.391.778 1.113 1.132 1.884 1.071.771-.06 1.592-.536 2.257-1.306.631-.765 1.683-1.084 2.378-1.503.348-.199.629-.469.649-.853.023-.4-.2-.811-.714-1.376v-.097l-.003-.003c-.17-.2-.25-.535-.338-.926-.085-.401-.182-.786-.492-1.046h-.003c-.059-.054-.123-.067-.188-.135a.357.357 0 00-.19-.064c.431-1.278.264-2.55-.173-3.694-.533-1.41-1.465-2.638-2.175-3.483-.796-1.005-1.576-1.957-1.56-3.368.026-2.152.236-6.133-3.544-6.139zm.529 3.405h.013c.213 0 .396.062.584.198.19.135.33.332.438.533.105.259.158.459.166.724 0-.02.006-.04.006-.06v.105a.086.086 0 01-.004-.021l-.004-.024a1.807 1.807 0 01-.15.706.953.953 0 01-.213.335.71.71 0 00-.088-.042c-.104-.045-.198-.064-.284-.133a1.312 1.312 0 00-.22-.066c.05-.06.146-.133.183-.198.053-.128.082-.264.088-.402v-.02a1.21 1.21 0 00-.061-.4c-.045-.134-.101-.2-.183-.333-.084-.066-.167-.132-.267-.132h-.016c-.093 0-.176.03-.262.132a.8.8 0 00-.205.334 1.18 1.18 0 00-.09.4v.019c.002.089.008.179.02.267-.193-.067-.438-.135-.607-.202a1.635 1.635 0 01-.018-.2v-.02a1.772 1.772 0 01.15-.768c.082-.22.232-.406.43-.533a.985.985 0 01.594-.2zm-2.962.059h.036c.142 0 .27.048.399.135.146.129.264.288.344.465.09.199.14.4.153.667v.004c.007.134.006.2-.002.266v.08c-.03.007-.056.018-.083.024-.152.055-.274.135-.393.2.012-.09.013-.18.003-.267v-.015c-.012-.133-.04-.2-.082-.333a.613.613 0 00-.166-.267.248.248 0 00-.183-.064h-.021c-.071.006-.13.04-.186.132a.552.552 0 00-.12.27.944.944 0 00-.023.33v.015c.012.135.037.2.08.334.046.134.098.2.166.268.01.009.02.018.034.024-.07.057-.117.07-.176.136a.304.304 0 01-.131.068 2.62 2.62 0 01-.275-.402 1.772 1.772 0 01-.155-.667 1.759 1.759 0 01.08-.668 1.43 1.43 0 01.283-.535c.128-.133.26-.2.418-.2zm1.37 1.706c.332 0 .733.065 1.216.399.293.2.523.269 1.052.468h.003c.255.136.405.266.478.399v-.131a.571.571 0 01.016.47c-.123.31-.516.643-1.063.842v.002c-.268.135-.501.333-.775.465-.276.135-.588.292-1.012.267a1.139 1.139 0 01-.448-.067 3.566 3.566 0 01-.322-.198c-.195-.135-.363-.332-.612-.465v-.005h-.005c-.4-.246-.616-.512-.686-.71-.07-.268-.005-.47.193-.6.224-.135.38-.271.483-.336.104-.074.143-.102.176-.131h.002v-.003c.169-.202.436-.47.839-.601.139-.036.294-.065.466-.065zm2.8 2.142c.358 1.417 1.196 3.475 1.735 4.473.286.534.855 1.659 1.102 3.024.156-.005.33.018.513.064.646-1.671-.546-3.467-1.089-3.966-.22-.2-.232-.335-.123-.335.59.534 1.365 1.572 1.646 2.757.13.535.16 1.104.021 1.67.067.028.135.06.205.067 1.032.534 1.413.938 1.23 1.537v-.043c-.06-.003-.12 0-.18 0h-.016c.151-.467-.182-.825-1.065-1.224-.915-.4-1.646-.336-1.77.465-.008.043-.013.066-.018.135-.068.023-.139.053-.209.064-.43.268-.662.669-.793 1.187-.13.533-.17 1.156-.205 1.869v.003c-.02.334-.17.838-.319 1.35-1.5 1.072-3.58 1.538-5.348.334a2.645 2.645 0 00-.402-.533 1.45 1.45 0 00-.275-.333c.182 0 .338-.03.465-.067a.615.615 0 00.314-.334c.108-.267 0-.697-.345-1.163-.345-.467-.931-.995-1.788-1.521-.63-.4-.986-.87-1.15-1.396-.165-.534-.143-1.085-.015-1.645.245-1.07.873-2.11 1.274-2.763.107-.065.037.135-.408.974-.396.751-1.14 2.497-.122 3.854a8.123 8.123 0 01.647-2.876c.564-1.278 1.743-3.504 1.836-5.268.048.036.217.135.289.202.218.133.38.333.59.465.21.201.477.335.876.335.039.003.075.006.11.006.412 0 .73-.134.997-.268.29-.134.52-.334.74-.4h.005c.467-.135.835-.402 1.044-.7zm2.185 8.958c.037.6.343 1.245.882 1.377.588.134 1.434-.333 1.791-.765l.211-.01c.315-.007.577.01.847.268l.003.003c.208.199.305.53.391.876.085.4.154.78.409 1.066.486.527.645.906.636 1.14l.003-.007v.018l-.003-.012c-.015.262-.185.396-.498.595-.63.401-1.746.712-2.457 1.57-.618.737-1.37 1.14-2.036 1.191-.664.053-1.237-.2-1.574-.898l-.005-.003c-.21-.4-.12-1.025.056-1.69.176-.668.428-1.344.463-1.897.037-.714.076-1.335.195-1.814.12-.465.308-.797.641-.984l.045-.022zm-10.814.049h.01c.053 0 .105.005.157.014.376.055.706.333 1.023.752l.91 1.664.003.003c.243.533.754 1.064 1.189 1.637.434.598.77 1.131.729 1.57v.006c-.057.744-.48 1.148-1.125 1.294-.645.135-1.52.002-2.395-.464-.968-.536-2.118-.469-2.857-.602-.369-.066-.61-.2-.723-.4-.11-.2-.113-.602.123-1.23v-.004l.002-.003c.117-.334.03-.752-.027-1.118-.055-.401-.083-.71.043-.94.16-.334.396-.4.69-.533.294-.135.64-.202.915-.47h.002v-.002c.256-.268.445-.601.668-.838.19-.201.38-.336.663-.336zm7.159-9.074c-.435.201-.945.535-1.488.535-.542 0-.97-.267-1.28-.466-.154-.134-.28-.268-.373-.335-.164-.134-.144-.333-.074-.333.109.016.129.134.199.2.096.066.215.2.36.333.292.2.68.467 1.167.467.485 0 1.053-.267 1.398-.466.195-.135.445-.334.648-.467.156-.136.149-.267.279-.267.128.016.034.134-.147.332a8.097 8.097 0 01-.69.468zm-1.082-1.583V5.64c-.006-.02.013-.042.029-.05.074-.043.18-.027.26.004.063 0 .16.067.15.135-.006.049-.085.066-.135.066-.055 0-.092-.043-.141-.068-.052-.018-.146-.008-.163-.065zm-.551 0c-.02.058-.113.049-.166.066-.047.025-.086.068-.14.068-.05 0-.13-.02-.136-.068-.01-.066.088-.133.15-.133.08-.031.184-.047.259-.005.019.009.036.03.03.05v.02h.003z");
const APPLE = mark("M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701");
const WINDOWS = mark("M0,0H11.377V11.372H0ZM12.623,0H24V11.372H12.623ZM0,12.623H11.377V24H0Zm12.623,0H24V24H12.623");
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
.get { display: flex; flex-wrap: wrap; gap: 14px; margin: 0 0 14px; }
.dl { position: relative; z-index: 0; display: flex; align-items: center; gap: 14px; min-width: 232px; min-height: 68px; padding: 10px 20px; border: 1px solid #444; border-radius: 4px; color: #e6e6e6; text-decoration: none; }
.dl:hover { border-color: #e6e6e6; }
.dl svg { flex: none; width: 30px; height: 30px; fill: currentColor; }
.dl b, .dl small { display: block; line-height: 1.35; } .dl b { color: #fff; } .dl small { color: var(--dim); font-size: 14px; }
.dl.soon { border-style: dashed; }
.dl.mine { order: -1; border-color: transparent; color: #090909; } .dl.mine b, .dl.mine small { color: #090909; } .dl.mine small { font-weight: 700; }
.dl.mine::before { content: ""; position: absolute; z-index: -1; inset: -1px; background: var(--red); border-radius: 2px; filter: url(#ink-b); }
.dl.mine:hover::before { background: var(--hot); }
#hint { margin: 20px 0 6px; } #hint:empty { display: none; }
.also { margin: 0 0 20px; color: var(--dim); } .also a { display: inline-block; padding: 8px 0; margin-right: 14px; }
.sh { display: block; margin: 8px 0; padding: 10px 14px; background: #141414; border: 1px solid #2b2b2b; border-radius: 5px; color: #e6e6e6; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 14px; }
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
  .wrap { padding-top: 18px; } .dl { flex: 1 1 100%; } .sh { font-size: 12.5px; } h1 { margin-top: 44px; }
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
<div class="get" id="get">
<a class="dl" data-os="linux" href="${FILES}/${DEB}" data-arm="${FILES}/${DEB_ARM}">${LINUX}<span><b>Linux</b><small>.deb, <span class="arch">x64</span></small></span></a>
<a class="dl" data-os="mac" href="${FILES}/${DMG}">${APPLE}<span><b>Mac</b><small>.dmg, Apple Silicon and Intel</small></span></a>
<a class="dl soon" data-os="windows" href="#windows">${WINDOWS}<span><b>Windows</b><small>.exe coming soon, use WSL</small></span></a>
</div>
<p id="hint" role="status"></p>
<p class="also"><a href="${FILES}/${DEB_ARM}">Linux ARM64 .deb</a> <a href="${REPO}/releases/latest">all files</a> <a href="${REPO}">source</a> version ${VERSION}, MIT</p>
<p class="warn"><b>in development.</b> written in a pre&#8209;alpha language, with unaudited TLS. for development and testing only: do not put it in the path of live payments.</p>
${SHOW}
<section><h2>get it</h2><dl>
<dt>Linux: Ubuntu, Debian</dt><dd><code class="sh">sudo apt install ./${DEB}</code></dd>
<dt>Mac: macOS 15 or newer</dt><dd>open the .dmg, then in Terminal:<code class="sh">sudo mkdir -p /usr/local/bin
sudo cp "/Volumes/hookvein "*/hookvein /usr/local/bin/
sudo xattr -d com.apple.quarantine /usr/local/bin/hookvein</code>the last line is needed because Apple has not notarized this build.</dd>
<dt id="windows">Windows: coming soon</dt><dd>until then, use the Linux version inside WSL with Ubuntu:<code class="sh">curl -LO ${FILES}/${DEB}
sudo apt install ./${DEB}</code>run your app inside WSL too, so that both share the same localhost.</dd>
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
      // no-transform stops Cloudflare from adding its analytics script to the page
      "cache-control": "public, max-age=0, must-revalidate, no-transform",
      "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "vary": "accept",
    },
  });
}
