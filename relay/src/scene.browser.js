// Download buttons: bring the one for this computer to the front. Nothing is sent anywhere.
(async () => {
  const get = document.getElementById("get");
  if (!get) return;
  const ua = navigator.userAgent, card = (os) => get.querySelector(`[data-os=${os}]`), hint = document.getElementById("hint");
  // iPads call themselves Macs, and Android calls itself Linux
  if (/Android|iPhone|iPad|iPod|Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) { hint.textContent = "hookvein runs on a computer: open this page there to download it."; return; }
  const os = /Windows/.test(ua) ? "windows" : /Macintosh/.test(ua) ? "mac" : /Linux|X11/.test(ua) && !/CrOS/.test(ua) ? "linux" : "";
  if (!os) return;
  const mine = card(os === "windows" ? "linux" : os);
  mine.classList.add("mine");
  mine.querySelector("b").textContent = os === "windows" ? "Download for WSL" : os === "mac" ? "Download for Mac" : "Download for Linux";
  if (os === "windows") hint.textContent = "on Windows? our .exe is coming soon. today, the Linux version works inside WSL.";
  let arm = /aarch64|arm64/i.test(ua);
  try { arm = arm || (await navigator.userAgentData.getHighEntropyValues(["architecture"])).architecture === "arm"; } catch { /* not in every browser */ }
  if (arm && os !== "mac") { mine.href = mine.dataset.arm; mine.querySelector(".arch").textContent = "ARM64"; }
})();

// The front page's animation. Everything is drawn here, pixel by pixel, and dithered to a few inks.
// Each frame depends only on the story and the time, so any step can be jumped to.
(() => {
  const stage = document.getElementById("stage");
  if (!stage) return;
  document.querySelector(".show").classList.add("live");
  const $ = (id) => document.getElementById(id);
  const canvas = $("art"), inner = $("inner"), g = canvas.getContext("2d");
  const W = 536, H = 196, N = W * H;
  canvas.width = W; canvas.height = H;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- ink: white and red light per pixel, turned into dots by an ordered 8x8 pattern
  let L = new Float32Array(N), R = new Float32Array(N);
  const L0 = new Float32Array(N), R0 = new Float32Array(N);
  const bayer = new Float32Array(64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    let v = 0;
    for (let b = 0; b < 3; b++) v |= ((((x ^ y) >> b) & 1) << (5 - 2 * b)) | (((y >> b) & 1) << (4 - 2 * b));
    bayer[y * 8 + x] = (v + 0.5) / 64;
  }
  const image = g.createImageData(W, H), px = new Uint32Array(image.data.buffer);
  const rgb = (r, gr, b) => (255 << 24) | (b << 16) | (gr << 8) | r;
  const PAPER = rgb(240, 235, 228), GREY = rgb(112, 107, 104), RED = rgb(226, 32, 60), DARK = rgb(92, 13, 29), BLACK = rgb(9, 9, 9);
  function print() {
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const th = bayer[(y & 7) * 8 + (x & 7)], l = L[i], r = R[i];
      px[i] = l > th ? PAPER : r > th ? RED : l * 1.9 > th ? GREY : r * 2.1 > th ? DARK : BLACK;
    }
    g.putImageData(image, 0, 0);
  }

  // --- drawing
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const dot = (x, y, l, r = 0) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) { L[y * W + x] = l; R[y * W + x] = r; } };
  const light = (x, y, l, r = 0) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) { const i = y * W + x; L[i] = Math.min(1, L[i] + l); R[i] = Math.min(1, R[i] + r); } };
  const box = (x, y, w, h, l, r = 0) => { for (let j = Math.round(y); j < Math.round(y + h); j++) for (let i = Math.round(x); i < Math.round(x + w); i++) dot(i, j, l, r); };
  const frame = (x, y, w, h, l, r = 0) => { box(x, y, w, 1, l, r); box(x, y + h - 1, w, 1, l, r); box(x, y, 1, h, l, r); box(x + w - 1, y, 1, h, l, r); };
  function slab(x, y, w, h, c, shade) { // a box with cut corners; shade(u, v) gives the light
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cut = Math.min(i, w - 1 - i) + Math.min(j, h - 1 - j);
      if (cut < c) continue;
      const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1 || cut === c;
      dot(x + i, y + j, edge ? 0.95 : shade(i / w, j / h));
    }
  }
  function ball(cx, cy, rx, ry, lo, hi, red = 0) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x - cx) / rx, v = (y - cy) / ry, d = u * u + v * v;
      if (d > 1) continue;
      const s = mix(lo, hi, clamp(-0.5 * u - 0.6 * v + 0.62 * Math.sqrt(1 - d)));
      dot(x, y, red ? s * (1 - red) : s, red ? s * red : 0);
    }
  }
  function limb(x1, y1, x2, y2, w, lo, hi) {
    const dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y1, y2) - w); y <= Math.max(y1, y2) + w; y++) for (let x = Math.floor(Math.min(x1, x2) - w); x <= Math.max(x1, x2) + w; x++) {
      const k = clamp(((x - x1) * dx + (y - y1) * dy) / q), ex = x - x1 - k * dx, ey = y - y1 - k * dy, d = Math.hypot(ex, ey);
      if (d <= w) dot(x, y, mix(lo, hi, clamp(0.55 - (ex * 0.5 + ey * 0.7) / w)));
    }
  }
  const FONT = { "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111", "5": "111100111001111", "#": "101111101111101", A: "010101111101101", D: "110101101101110", I: "111010010010111", P: "110101110100100", Z: "111001010100111", X: "101101010101101" };
  function text(s, x, y, l, r = 0, k = 1) {
    for (const c of s) { const f = FONT[c]; if (f) for (let i = 0; i < 15; i++) if (f[i] === "1") box(x + (i % 3) * k, y + ((i / 3) | 0) * k, k, k, l, r); x += 4 * k; }
  }

  // --- veins: every pixel knows how far along the vein it is, and how far from the middle
  function curve(points) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p = [points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1]];
      for (let s = 0; s < 40; s++) {
        const t = s / 40, f = (k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t * t);
        out.push([f(0), f(1)]);
      }
    }
    out.push(points[points.length - 1]);
    let len = 0;
    const at = out.map((p, i) => (len += i ? Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) : 0));
    return { p: out, at, len, pos(k) { const d = clamp(k) * len; let i = 1; while (i < at.length - 1 && at[i] < d) i++; const u = clamp((d - at[i - 1]) / (at[i] - at[i - 1] || 1)); return [mix(out[i - 1][0], out[i][0], u), mix(out[i - 1][1], out[i][1], u)]; } };
  }
  const WALL = 11;
  function vein(points) {
    const c = curve(points), cells = new Map();
    c.p.forEach(([x, y], n) => {
      const a = c.p[Math.max(0, n - 1)], b = c.p[Math.min(c.p.length - 1, n + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / h, ty = (b[1] - a[1]) / h;
      for (let j = Math.floor(y - WALL); j <= y + WALL; j++) for (let i = Math.floor(x - WALL); i <= x + WALL; i++) {
        const ex = i - x, ey = j - y, d = Math.hypot(ex, ey);
        if (d > WALL || i < 0 || j < 0 || i >= W || j >= H) continue;
        const k = j * W + i, old = cells.get(k);
        if (!old || d < old[0]) cells.set(k, [d, c.at[n] + ex * tx + ey * ty, (ex * -ty + ey * tx) / WALL, ey / WALL]);
      }
    });
    c.cells = [...cells].map(([i, v]) => [i, v[1], v[2], v[3]]);
    return c;
  }
  const IN1 = vein([[88, 92], [114, 86], [142, 62], [174, 60], [222, 84]]), IN2 = vein([[246, 74], [290, 44], [322, 48], [346, 70], [378, 72]]);
  const BACK1 = vein([[378, 128], [348, 130], [324, 146], [294, 134], [234, 100]]), BACK2 = vein([[228, 124], [178, 150], [144, 152], [114, 136], [88, 138]]);
  IN2.clamp = 308; BACK1.clamp = 328;
  // filled: [from, to] share of the vein that has blood in it
  function drawVein(v, time, from, to, dir, push, squeeze) {
    for (const [i, s, across, up] of v.cells) {
      const near = squeeze ? clamp(1 - Math.abs((i % W) - v.clamp) / 24) : 0, a = Math.abs(across) / (1 - 0.72 * ease(near)), k = s / v.len;
      if (a > 0.97) { L[i] = R[i] = 0; continue; }
      const round = Math.sqrt(1 - a * a), lit = clamp(round * 0.55 - up * 0.6);
      let l = 0, r = 0.1 + 0.3 * lit; // an empty vein is a dark tube
      if ((k >= from && k <= to) || i % W < v.clamp) {
        r = 0.2 + 0.62 * lit;
        // blood: a slow swell of light and dark, and now and then a pale cell
        const flow = s * dir - time * 30 - push * 26;
        r += 0.16 * Math.sin(flow / 9 + across * 1.5) + 0.1 * Math.sin(flow / 3.7 - across * 3);
        const n = Math.floor(flow / 21), y = (hash(n * 5.3) - 0.5) * 0.9, d = ((flow / 21 - n - 0.5) * 21) ** 2 / 14 + ((across - y) * WALL) ** 2 / 6;
        if (hash(n * 3.7) > 0.45 && d < 1) { l = d < 0.35 ? 0.62 : 0.3; r = 1; }
      }
      if (up < -0.42 && up > -0.6 && hash((s / 17) | 0) > 0.25) l = 0.55;
      r = mix(r, Math.max(r, 0.85), ease(near)); // squeezed, but still whole
      const top = v.blend ? v.blend(s) : 1; // how much of the vein covers what is under it
      L[i] = mix(L[i], l, top); R[i] = mix(R[i], r, top);
    }
  }

  // --- the heart: a relief built from a few rounded shapes, lit from the upper left
  const HX = 234, HY = 102, HW = 120, HH = 132;
  const heart = { l: new Float32Array(HW * HH), r: new Float32Array(HW * HH), on: new Uint8Array(HW * HH) };
  {
    const z = new Float32Array(HW * HH).fill(-99), blobs = [[8, 16, 29, 40, 0.42, 27], [-14, 8, 27, 34, 0.3, 24], [24, -20, 17, 15, 0.2, 16], [-27, -19, 17, 18, -0.2, 17]];
    const pipes = [[[2, -14], [-1, -38], [8, -50], [22, -50], [31, -38], [33, -24]], [[-4, -12], [-12, -34], [-24, -43], [-38, -44]], [[-30, -24], [-34, -42], [-32, -58]]], width = [9, 7.5, 6];
    const lines = pipes.map((p) => curve(p).p);
    for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
      const x = i - HW / 2, y = j - HH / 2;
      let sum = 0;
      for (const [cx, cy, rx, ry, a, hgt] of blobs) {
        const u = ((x - cx) * Math.cos(a) + (y - cy) * Math.sin(a)) / rx, v = (-(x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)) / ry, d = u * u + v * v;
        if (d < 1) sum += Math.exp((Math.sqrt(1 - d) * hgt) / 3.2);
      }
      let top = sum ? 3.2 * Math.log(sum) : -99;
      lines.forEach((line, n) => { let d = 99; for (const q of line) d = Math.min(d, Math.hypot(x - q[0], y - q[1])); if (d < width[n]) top = Math.max(top, Math.sqrt(width[n] ** 2 - d * d) + 9 - n * 2); });
      z[j * HW + i] = top;
    }
    const grooves = [[[-2, -12], [2, 8], [-4, 26], [2, 46]], [[2, 8], [14, 18], [18, 34]], [[-3, 22], [-16, 26], [-22, 20]], [[-8, -6], [-24, 2], [-34, 12]], [[14, 18], [26, 14], [32, 20]]].map((p) => curve(p).p);
    for (let j = 1; j < HH - 1; j++) for (let i = 1; i < HW - 1; i++) {
      const k = j * HW + i;
      if (z[k] < -50) continue;
      const fix = (q) => (z[q] < -50 ? z[k] - 7 : z[q]), nx = fix(k - 1) - fix(k + 1), ny = fix(k - HW) - fix(k + HW), m = Math.hypot(nx, ny, 2);
      const lit = clamp((-0.52 * nx - 0.62 * ny + 0.6 * 2) / m), shine = clamp((-0.36 * nx - 0.46 * ny + 0.81 * 2) / m) ** 22;
      heart.on[k] = 1; heart.r[k] = 0.1 + 0.92 * lit; heart.l[k] = shine * 0.9;
      let d = 99;
      const x = i - HW / 2, y = j - HH / 2;
      for (const line of grooves) for (const q of line) d = Math.min(d, Math.hypot(x - q[0], y - q[1]));
      if (d < 1.1) { heart.r[k] *= 0.25; heart.l[k] = 0; } else if (d < 2.2) heart.l[k] += 0.16 * lit;
    }
  }
  const halo = []; // light around the heart
  for (let y = 0; y < 170; y++) for (let x = HX - 130; x < HX + 130; x++) { const d = Math.hypot((x - HX) / 1.15, y - HY); if (d < 112) halo.push([y * W + x, (1 - d / 112) ** 2]); }
  const rim = new Uint8Array(HW * HH); // a dark line around the heart keeps its shape clear of the glow
  for (let y = 2; y < HH - 2; y++) for (let x = 2; x < HW - 2; x++) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (heart.on[(y + b) * HW + x + a]) rim[y * HW + x] = 1;
  // the last bit of each right-hand vein melts into the surface of the heart
  const ends = [IN2, BACK1].map((v) => {
    const on = ([x, y]) => heart.on[Math.round(y - HY + HH / 2) * HW + Math.round(x - HX + HW / 2)] === 1, out = v === IN2;
    let n = out ? 0 : v.p.length - 1;
    while (on(v.p[n])) n += out ? 1 : -1;
    const edge = v.at[n], inside = (s) => (out ? edge - s : s - edge);
    return { ...v, cells: v.cells.filter(([, s]) => inside(s) > -6 && inside(s) < 20), blend: (s) => ease(clamp(1 - inside(s) / 20)) };
  });
  const joint = new Uint8Array(N);
  for (const v of [IN1, IN2, BACK1, BACK2]) for (const [i, , across] of v.cells) if (Math.abs(across) < 0.85) joint[i] = 1;
  function drawHeart(pulse, grey) {
    const s = 1 + 0.075 * pulse;
    for (let y = -HH / 2 - 6; y < HH / 2 + 6; y++) for (let x = -HW / 2 - 6; x < HW / 2 + 6; x++) {
      const i = Math.round(x / s + HW / 2), j = Math.round(y / (1 + 0.05 * pulse) + HH / 2);
      if (i < 0 || j < 0 || i >= HW || j >= HH) continue;
      const k = j * HW + i;
      if (rim[k] && !heart.on[k] && !joint[Math.round(HY + y) * W + Math.round(HX + x)]) dot(HX + x, HY + y, 0);
      if (heart.on[k]) dot(HX + x, HY + y, heart.l[k] + (grey ? heart.r[k] * 0.16 : 0), heart.r[k] * (grey ? 0.5 : 0.86 + 0.2 * pulse));
    }
  }

  // --- things that never move
  {
    [L, R] = [L0, R0];
    for (let n = 0; n < 62; n++) { const x = hash(n + 1) * W, y = hash(n + 300) * 150; dot(x, y, hash(n + 700) > 0.75 ? 1 : 0.45); }
    for (let y = 170; y < H; y++) for (let x = 0; x < W; x++) { const d = (y - 170) / 26; dot(x, y, y === 170 ? 0.9 : 0.4 * (1 - d) ** 2); }
    // the sender: a card machine the size of a building
    slab(26, 54, 58, 116, 5, (u, v) => 0.1 + 0.42 * (1 - u) ** 2 + 0.12 * (1 - v));
    box(32, 62, 46, 24, 0.02); frame(31, 61, 48, 26, 0.8);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { box(34 + i * 15, 96 + j * 13, 11, 8, 0.72 - j * 0.1); box(34 + i * 15, 103 + j * 13, 11, 1, 0.12); }
    box(34, 135, 11, 8, 0, 0.9); box(28, 152, 54, 1, 0.7);
    for (const y of [79, 125]) { box(82, y, 9, 27, 0.25); frame(82, y, 9, 27, 0.95); box(88, y - 2, 4, 31, 0.9); }
    // your machine: a room with its front wall cut away
    for (let y = 22; y < 170; y++) for (let x = 370; x < 530; x++) {
      const edge = x < 376 || x >= 524 || y < 28;
      if (edge) dot(x, y, x === 370 || x === 529 || y === 22 || x === 375 || x === 524 || y === 27 ? 0.95 : 0.3 + (((x + y) >> 2) & 1) * 0.16);
      else dot(x, y, 0);
    }
    for (const y of [59, 115]) { box(366, y, 12, 27, 0.25); frame(366, y, 12, 27, 0.95); box(364, y - 2, 4, 31, 0.9); } box(376, 168, 148, 2, 0.7);
    box(380, 33, 140, 2, 0.75); for (let x = 384; x < 520; x += 12) box(x, 28, 1, 5, 0.5);
    box(460, 74, 62, 3, 0.9);
    box(388, 138, 86, 4, 0.9); box(388, 142, 86, 1, 0.25); box(394, 143, 4, 25, 0.5); box(464, 143, 4, 25, 0.5);
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) dot(383 + i, 36 + j, i === 0 || j === 0 || i === 19 || j === 19 || i === 10 || j === 10 ? 0.7 : 0.02); // window
    dot(388, 41, 1); dot(397, 50, 1); dot(399, 40, 0.8);
    [L, R] = [new Float32Array(N), new Float32Array(N)];
  }

  // --- moving things
  function letter(x, y, glow = 1) {
    x = Math.round(x); y = Math.round(y);
    for (let j = -15; j <= 15; j++) for (let i = -20; i <= 20; i++) { const d = Math.hypot(i / 20, j / 15); if (d < 1) light(x + i, y + j, 0.3 * glow * (1 - d)); }
    box(x - 12, y - 8, 24, 16, 0); box(x - 11, y - 7, 22, 14, 1);
    for (let i = 0; i < 11; i++) { dot(x - 11 + i, y - 7 + i * 0.7, 0); dot(x + 10 - i, y - 7 + i * 0.7, 0); }
    for (let i = 0; i < 6; i++) { dot(x - 11 + i, y + 6 - i * 0.7, 0.3); dot(x + 10 - i, y + 6 - i * 0.7, 0.3); }
    ball(x - 0.5, y + 1, 2.6, 2.6, 1, 1, 1);
  }
  function reply(code, x, y) {
    x = Math.round(x); y = Math.round(y);
    const bad = code !== "200";
    box(x - 15, y - 9, 30, 18, 0); box(x - 14, y - 8, 28, 16, bad ? 0 : 1, bad ? 1 : 0); text(code, x - 11, y - 5, bad ? 1 : 0, 0, 2);
  }
  function jar(x, y, n, full) {
    x = Math.round(x); y = Math.round(y);
    box(x - 8, y - 20, 17, 20, 0);
    for (let j = 0; j < 17; j++) { const w = j < 3 ? 5 + j : 8; dot(x - w, y - 17 + j, 0.95); dot(x + w, y - 17 + j, 0.95); }
    box(x - 7, y - 1, 15, 1, 0.95); box(x - 6, y - 21, 13, 4, 0.95); box(x - 6, y - 19, 13, 1, 0.2); box(x - 6, y - 12, 1, 8, 0.8);
    if (full) { box(x - 4, y - 11, 11, 8, 1); for (let i = 0; i < 6; i++) { dot(x - 4 + i, y - 11 + i * 0.7, 0); dot(x + 6 - i, y - 11 + i * 0.7, 0); } box(x + 1, y - 7, 1, 2, 0, 1); }
    if (n) text(n, x - 2, y + 5, 1, 0, 2);
  }
  function hook(x, y, load) {
    x = Math.round(x); y = Math.round(y);
    box(x - 9, 30, 19, 7, 0); box(x - 8, 31, 17, 5, 0.95); box(x - 6, 36, 3, 3, 0.7); box(x + 4, 36, 3, 3, 0.7);
    for (let j = 36; j < y; j++) { dot(x, j, 0.9); dot(x + 1, j, j % 3 ? 0.3 : 0.9); }
    box(x - 4, y - 1, 10, 6, 0); box(x - 3, y, 8, 4, 0.95);
    const J = [".....##", ".....##", ".....##", ".....##", "#....##", "##...##", "###.###", ".#####.", "..###.."];
    J.forEach((row, j) => [...row].forEach((c, i) => c === "#" && dot(x - 5 + i, y + 4 + j, 0, 1)));
    if (load) jar(x, y + 34, "", load === 2);
  }
  const MX = 394, MY = 98; // the computer that runs your app
  function computer(mood, t, shake) {
    const x = MX + Math.round(shake), y = MY;
    slab(x, y, 50, 36, 3, (u, v) => 0.5 - 0.3 * u - 0.12 * v); box(x + 17, y + 36, 16, 3, 0.5); box(x + 11, y + 38, 28, 2, 0.8); box(x + 19, y - 2, 12, 2, 0.9);
    const sx = x + 5, sy = y + 4, w = 40, h = 25;
    box(sx, sy, w, h, mood === "off" ? 0.01 : 0.07, mood === "bad" ? 0.62 : 0); frame(sx - 1, sy - 1, w + 2, h + 2, 0.1);
    box(x + 41, y + 31, 4, 2, mood === "off" ? 0.1 : mood === "bad" ? 0 : 0.95, mood === "bad" ? 1 : 0);
    if (mood === "off") return;
    const cx = sx + 20, cy = sy + 12;
    if (mood === "code" || mood === "fixed") {
      [14, 22, 9, 26].forEach((n, i) => box(sx + 4 + (i % 2) * 3, sy + 4 + i * 5, n, 2, 0.5));
      box(sx + 20, sy + 9, 12, 3, mood === "fixed" ? 1 : 0, mood === "fixed" ? 0 : 1);
      if ((t * 3) & 1) box(sx + 34, sy + 9, 2, 4, 1);
    } else if (mood === "bad") { text("X", cx - 11, cy - 5, 1, 0, 2); text("X", cx + 5, cy - 5, 1, 0, 2); for (let i = 0; i < 13; i++) box(cx - 6 + i, cy + 9 - Math.round(Math.sin((i / 12) * Math.PI) * 3), 1, 2, 1); }
    else {
      const wink = (t * 0.37) % 1 < 0.04, big = mood === "eat";
      box(cx - 10, cy - 4 + (wink ? 2 : 0), 4, wink ? 1 : 5, 1); box(cx + 6, cy - 4 + (wink ? 2 : 0), 4, wink ? 1 : 5, 1);
      if (big) ball(cx - 0.5, cy + 6, 5, 4, 1, 1); else for (let i = 0; i < 15; i++) box(cx - 7 + i, cy + 4 + Math.round(Math.sin((i / 14) * Math.PI) * (mood === "glad" ? 5 : 3)), 1, 2, 1);
    }
  }
  function smoke(t, amount) {
    for (let n = 0; n < 16; n++) {
      const a = (t * 0.5 + n / 16) % 1, x = MX + 25 + (hash(n) - 0.5) * 26 + Math.sin(t * 2 + n) * 6 * a, y = MY - 2 - a * 54, r = 2.5 + 8 * a, k = amount * (1 - a) * 0.62;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = (i * i + j * j) / (r * r); if (d < 1) light(x + i, y + j, d > 0.72 ? k * 0.35 : k); }
      if (n < 9) { const b = (t * 1.5 + n / 9) % 1; dot(MX + 10 + hash(n + 40) * 30 + Math.sin(n + t * 5) * 3, MY - b * 26, b < 0.3 ? 1 : 0, 1); }
    }
  }
  const Lp = new Float32Array(N), Rp = new Float32Array(N);
  function part(f) { // draw a shape with a dark line around it, so that it stands clear of what is behind
    const l = L, r = R; L = Lp.fill(-1, 28 * W, 171 * W); R = Rp; f();
    for (let y = 30; y < 169; y++) for (let x = 440; x < 523; x++) {
      const i = y * W + x;
      if (L[i] >= 0) { l[i] = L[i]; r[i] = R[i]; } else if (L[i - 1] >= 0 || L[i + 1] >= 0 || L[i - W] >= 0 || L[i + W] >= 0) l[i] = r[i] = 0;
    }
    L = l; R = r;
  }
  function person(mood, t) {
    const nap = mood === "sleep", up = mood === "shock" ? 3 : 0, x = 504, y = 168, by = y - 39 - up + Math.sin(t * 2) * 0.6;
    part(() => { box(x - 9, y - 23, 19, 3, 0.95); box(x, y - 20, 2, 17, 0.6); box(x - 7, y - 3, 16, 2, 0.8); });
    part(() => { limb(x, y - 27, x - 15, y - 26, 4, 0.25, 0.6); limb(x - 15, y - 26, x - 15, y - 7, 3.4, 0.25, 0.6); box(x - 22, y - 6, 11, 5, 1); });
    const hx = nap ? x - 12 : x - 3, hy = nap ? by - 15 : by - 25;
    part(() => { for (let k = 0; k <= 10; k++) ball(x + 1 - (nap ? k * 0.5 : 0), by + 10 - k * 2, 10 - k * 0.25, 7, 0.2, 0.95, 1); });
    part(() => {
      ball(hx, hy, 8.5, 9.5, 0.85, 1.2); box(hx - 10, hy, 2, 3, 1);
      for (let j = -12; j < 8; j++) for (let i = -9; i < 12; i++) if (Math.hypot(i / 10, (j + 1) / 11) < 1 && (j < -4 || (i > 3 && j < 3 + i * 0.3))) dot(hx + i, hy + j, j < -9 || (i + j * 2) % 7 === 0 ? 0.55 : 0.07);
    });
    if (nap) box(hx - 7, hy + 1, 5, 1, 0);
    else if (mood === "shock") { box(hx - 7, hy - 3, 3, 5, 0); box(hx - 7, hy + 4, 3, 4, 0); }
    else { box(hx - 6, hy - 2, 2, (t * 0.31) % 1 < 0.03 ? 1 : 4, 0); box(hx - 7, hy + 5, 5, 1, 0); if (mood === "glad") { dot(hx - 2, hy + 4, 0); dot(hx - 8, hy + 4, 0); } }
    const sx = x - 1, sy = by - 8, arm = (a, b, c, d) => { part(() => limb(sx, sy, a, b, 3.6, 0.3, 0.55)); part(() => { limb(a, b, c, d, 2.8, 0.75, 1.1); ball(c, d, 3.2, 3.2, 1, 1.2); }); };
    if (mood === "glad") arm(x - 14, sy - 4, x - 17, sy - 22 + Math.sin(t * 9) * 2);
    else if (mood === "shock") arm(x - 15, sy + 3, x - 15, sy - 9);
    else if (nap) arm(x - 11, sy + 12, x - 20, sy + 15);
    else arm(x - 12, sy + 11, x - 30 + (mood === "type" ? Math.round(Math.sin(t * 22)) * 2 : 0), sy + 12 + (mood === "type" ? Math.round(Math.cos(t * 17)) : 0));
    box(460, 136, 14, 2, 1);
    if (nap) for (let n = 0; n < 3; n++) { const a = (t * 0.3 + n / 3) % 1; text("Z", hx + 12 + a * 7 + Math.sin(a * 8), hy - 12 - a * 18, 1, 0, a > 0.5 ? 2 : 1); }
    if (mood === "shock") for (let n = 0; n < 3; n++) box(hx - 15 - (n === 1 ? 2 : 0), hy - 11 + n * 5, 4, 1, 1);
  }
  function robot(x, y, t, busy) {
    y = Math.round(y + Math.sin(t * 3) * 1.5); x = Math.round(x);
    const spin = Math.round(Math.abs(Math.sin(t * 24)) * 8 + 2), look = busy ? -1 : 0, h = busy ? Math.round(Math.sin(t * 24)) * 2 : 0;
    box(x - 12, y - 17, 24, 2, 0); box(x - spin, y - 16, spin * 2, 1, 1); box(x - 1, y - 15, 2, 6, 0.8);
    ball(x, y, 11.5, 10.5, 0, 0); ball(x, y, 10, 9, 0.4, 1.2); box(x - 8, y - 4, 14, 8, 0);
    box(x - 6 + look, y - 2, 3, 4, 1); box(x + 1 + look, y - 2, 3, 4, 1); // friendly eyes
    for (const [a, k] of [[-5, h], [3, -h]]) { limb(x + a, y + 9, x + a - 9, y + 15 + k, 2, 0, 0); limb(x + a, y + 9, x + a - 9, y + 15 + k, 1, 1, 1); box(x + a - 11, y + 14 + k, 3, 3, 1); }
  }

  // --- the stories
  const URL_ = "https://hookvein.doable.team/<inbox>";
  const LISTEN = [["cmd", "hookvein listen 3000/webhook", "running"], ["", "URL:  " + URL_], ["", "to:   http://127.0.0.1:3000/webhook"], ["", "connected"]];
  const stories = [
    { name: "bug", end: 26.5, steps: [
      [0, "listen", "one command opens a vein from your laptop to the relay.", LISTEN],
      [3.4, "webhook", "a payment webhook comes in. the relay pumps it on and keeps nothing.", []],
      [7.8, "saved", "your machine bottles a copy first, before your app sees it.", []],
      [10.4, "500", "your app has a bug. the sender gets your app's real reply.", [["", "#1  POST /  ->  ", "500", "  5 ms"]]],
      [15.4, "fix", "the field is \"amount\". the code says \"amout\".", [["cmd", "hookvein show 1", "terminal 2"], ["", "  \"event\": \"payment.captured\","], ["", "  \"amount\": 49900"], ["", "Reply: ", "500", "  5 ms"]]],
      [19.4, "replay", "the hook takes the same webhook off the shelf. no second test payment.", [["cmd", "hookvein replay 1", "terminal 2"], ["wait", 4.1], ["", "#2  ", "200", "  4 ms"]]],
    ] },
    { name: "agent fix", end: 26.5, steps: [
      [0, "listen", "you start it once, then get some sleep.", LISTEN],
      [3.4, "webhook", "a payment webhook comes in at night.", []],
      [7.8, "saved", "a copy is bottled on your machine.", []],
      [10.4, "500", "your app fails. nobody is awake to see it.", [["", "#1  POST /  ->  ", "500", "  5 ms"]]],
      [15.4, "agent", "your coding agent reads the webhook over MCP and fixes the code.", [["tool", "get_webhook 1", "hookvein mcp"], ["", "  \"amount\": 49900"], ["say", "sensitive headers stay hidden"], ["tool", "edit app", "your agent"], ["del", "- event.amout"], ["add", "+ event.amount"]]],
      [19.4, "replay", "it replays the same webhook and checks the reply itself.", [["tool", "replay_webhook 1", "hookvein mcp"], ["wait", 4.1], ["", "#2  ", "200", "  4 ms"]]],
    ] },
    { name: "laptop closed", end: 22.5, steps: [
      [0, "offline", "hookvein isn't running. the relay has nowhere to pump.", [["say", "# hookvein is not running"]]],
      [3, "503", "the sender is told at once. nothing is saved, not even on the relay.", [["say", "# the sender gets 503"]]],
      [9.4, "listen", "you open the laptop and start it again.", LISTEN],
      [13.2, "retry", "this sender tries again, and gets through. not every sender does.", [["wait", 5.6], ["", "#1  POST /  ->  ", "200", "  4 ms"]]],
    ] },
  ];
  let focus = 0; // where the action is, for narrow screens
  const fly = (a, b, k, lift = 0) => [mix(a[0], b[0], ease(k)), mix(a[1], b[1], ease(k)) - Math.sin(k * Math.PI) * lift];
  const SLOT = [[472, 74], [492, 74], [512, 74]], MOUTH = [MX + 25, MY - 6], INLET = [386, 72];
  function through(a, b, k) { // along two veins with the heart between them
    if (k < 0.42) return a.pos(k / 0.42);
    if (k > 0.58) return b.pos((k - 0.58) / 0.42);
    return null;
  }
  const beats = (t, fast) => { const p = (t * (fast ? 1.9 : 1.05)) % 1; return Math.exp(-(((p - 0.1) / 0.06) ** 2)) + 0.6 * Math.exp(-(((p - 0.32) / 0.07) ** 2)); };

  function draw(which, t, now) {
    L.set(L0); R.set(R0);
    const offline = which === 2, S = stories[which].steps.map((s) => s[0]);
    const open = offline ? seg(t, S[2] + 1.2, S[2] + 2.8) : seg(t, 0.9, 3), joined = open > 0;
    // what is moving, and how the heart feels about it
    const sendAt = offline ? [S[1] + 0.3, S[3] + 0.5] : [S[1] + 0.3];
    let kick = 0;
    for (const a of sendAt) kick += Math.exp(-(((t - a - (offline && a === sendAt[0] ? 1.9 : 2)) / 0.3) ** 2));
    const pulse = beats(now, joined) * (joined ? 1 : 0.5) + kick * 1.3;
    for (const [i, f] of halo) R[i] = Math.min(1, R[i] + f * (joined ? 0.2 + 0.17 * pulse : 0.09 + 0.05 * pulse));
    // veins: the sender's side is always filled, yours fills when you connect
    drawVein(IN1, now, 0, 1, 1, kick); drawVein(BACK2, now, 0, 1, 1, kick);
    drawVein(IN2, now, 1 - open, 1, 1, kick, !joined); drawVein(BACK1, now, 0, open, 1, kick, !joined);

    let mood = offline && t < S[2] + 0.6 ? "off" : "ok", human = offline && t < S[2] ? "sleep" : which === 1 ? "sleep" : "ok", fumes = 0, shake = 0, screen = "PAID", hk = [508, 37, 0];
    const jars = [0, 0, 0], late = [];
    focus = 90;
    if (!offline) {
      if (t < S[1]) focus = mix(440, 300, seg(t, 1, 3));
      const a = seg(t, sendAt[0], S[2] - 0.2);
      if (a > 0 && a < 1) { const p = through(IN1, IN2, a); if (p) late.push(() => letter(...p)); focus = p ? p[0] : HX; }
      if (t >= S[2] - 0.2) focus = 450;
      if (t >= S[2] - 0.2 && t < S[3]) {
        const k = seg(t, S[2], S[2] + 1.3), copy = fly(INLET, [SLOT[0][0], 58], k, 14);
        if (k < 1) late.push(() => letter(copy[0], copy[1]));
        late.push(() => letter(INLET[0] + 2, INLET[1] + Math.sin(now * 5)));
      }
      if (t > S[2] + 1.3) jars[0] = 1;
      const eat = seg(t, S[3], S[3] + 0.8);
      if (eat > 0 && eat < 1) { const p = fly(INLET, MOUTH, eat, 8); late.push(() => letter(...p)); mood = "eat"; }
      if (t > S[3] + 0.8 && t < S[4] + 0.5) { mood = "bad"; if (which === 0) human = "shock"; fumes = 1; shake = t < S[3] + 1.7 ? Math.sin(t * 60) * 2 : 0; }
      const r = seg(t, S[3] + 1.3, S[4] - 0.3);
      if (r > 0 && r < 1) { const p = r < 0.1 ? fly([MX, 116], [376, 128], r * 10) : through(BACK1, BACK2, (r - 0.1) / 0.9); if (p) late.push(() => reply("500", ...p)); if (r > 0.25) focus = p ? p[0] : HX; }
      if (t > S[4] - 0.3) screen = "500";
      if (t >= S[4] + 0.5 && t < S[5] + 1.9) { mood = t < S[4] + 2.6 ? "code" : "fixed"; fumes = clamp(1 - (t - S[4] - 0.5)) * 0.6; if (which === 0 && t < S[5] - 0.3) human = "type"; }
      // the hook: down to the jar, over to the computer, tip it in, and put it back
      const h = (a, b) => ease(seg(t, S[5] + a, S[5] + b));
      if (t > S[5] - 0.6) {
        const x = mix(mix(508, SLOT[0][0], h(-0.6, 0.3)), MOUTH[0], h(1.2, 2.1)) + (SLOT[0][0] - MOUTH[0]) * h(3.3, 4.2);
        const y = 37 + 3 * (h(0.3, 0.7) - h(0.7, 1.2)) + 12 * (h(2.1, 2.5) - h(2.9, 3.3)) + 3 * (h(4.2, 4.6) - h(4.6, 5));
        const has = t > S[5] + 0.7 && t < S[5] + 4.6;
        hk = [x, y, has ? 2 : 0]; if (has) jars[0] = 0;
      }
      const d = seg(t, S[5] + 2.5, S[5] + 3);
      if (d > 0 && d < 1) { late.push(() => letter(MOUTH[0], mix(80, MOUTH[1] + 6, d))); }
      if (t > S[5] + 1.9) mood = t < S[5] + 3.1 ? "eat" : "glad";
      if (t > S[5] + 3.4) { jars[1] = 1; if (which === 0) human = "glad"; }
      if (t > S[5] + 3.2) for (let n = 0; n < 10; n++) { const a = (now * 0.7 + n / 10) % 1, q = n * 2.4; box(MX + 25 + Math.cos(q) * (26 + 16 * a), MY + 16 + Math.sin(q) * (20 + 14 * a), 2, 1, 1 - a); }
    } else {
      const a = seg(t, sendAt[0], sendAt[0] + 1.9);
      if (a > 0 && a < 1) { const p = IN1.pos(a * 0.94); late.push(() => letter(...p)); focus = p[0]; }
      const b = seg(t, sendAt[0] + 2.3, S[2] - 0.9);
      if (b > 0 && b < 1) { const p = BACK2.pos(b); late.push(() => reply("503", ...p)); focus = p[0]; } else if (a >= 1 && b === 0) focus = HX - 40;
      if (t > S[2] - 0.9) screen = "503";
      if (t > S[2] - 0.5) focus = 450;
      const c = seg(t, sendAt[1], sendAt[1] + 4);
      if (c > 0) screen = "PAID";
      if (c > 0 && c < 1) { const p = through(IN1, IN2, c); if (p) late.push(() => letter(...p)); focus = p ? p[0] : HX; }
      const e = seg(t, sendAt[1] + 4, sendAt[1] + 5);
      if (e > 0 && e < 1) { const p = fly(INLET, MOUTH, e, 8), q = fly(INLET, [SLOT[0][0], 58], clamp(e * 1.3), 14); late.push(() => letter(...p)); if (e < 0.75) late.push(() => letter(...q)); mood = "eat"; }
      if (e > 0.75) jars[0] = 1;
      if (e >= 1) { mood = "glad"; human = "glad"; }
      const r = seg(t, sendAt[1] + 5.2, sendAt[1] + 8.2);
      if (r > 0 && r < 1) { const p = through(BACK1, BACK2, r); if (p) late.push(() => reply("200", ...p)); focus = p ? p[0] : HX; }
      if (r >= 1) screen = "200";
    }

    drawHeart(pulse, !joined);
    drawVein(ends[0], now, 1 - open, 1, 1, kick); drawVein(ends[1], now, 0, open, 1, kick);
    if (!joined) { // a clamp on the vein: nobody is listening
      for (const [cx, cy] of [IN2, BACK1].map((v) => v.p.reduce((a, b) => (Math.abs(b[0] - v.clamp) < Math.abs(a[0] - v.clamp) ? b : a)).map(Math.round))) {
        for (const d of [-1, 1]) { box(cx - 10, cy + d * 7 - 3, 21, 7, 0); box(cx - 9, cy + d * 7 - 2, 19, 5, 0.95); box(cx - 6, cy + d * 7, 13, 1, 0.2); }
        box(cx - 2, cy - 22, 5, 14, 0); box(cx - 1, cy - 22, 3, 13, 0.7); box(cx - 7, cy - 25, 15, 4, 0.95); // the screw
      }
    }
    // card machine: screen, receipt, lamp
    const wide = screen === "PAID";
    text(screen, wide ? 39 : 43, 69, screen === "PAID" || screen === "200" ? 1 : 0, screen === "PAID" || screen === "200" ? 0 : 1, 2);
    const paper = Math.round(6 + 20 * clamp(Math.max(...sendAt.map((a) => seg(t, a - 0.3, a + 0.5)))));
    box(38, 54 - paper, 34, paper, 0.96); for (let j = 4; j < paper - 2; j += 4) box(42, 54 - paper + j, 12 + hash(j) * 14, 1, 0.1); for (let i = 0; i < 34; i += 4) box(38 + i, 53 - paper, 2, 1, 0.96); box(36, 53, 38, 2, 0.2);
    // room
    if (joined || (offline && t > S[2])) for (let y = 86; y < 168; y++) for (let x = 378; x < 522; x++) { const d = Math.hypot((x - MX - 25) / 1.5, y - 116); if (d < 62) light(x, y, 0.13 * (1 - d / 62), 0); }
    for (let n = 0; n < 3; n++) if (jars[n]) jar(SLOT[n][0], SLOT[n][1], String(n + 1), true);
    hook(...hk);
    person(human, now);
    computer(mood, now, shake);
    if (fumes) smoke(now, fumes);
    if (which === 1 && t > S[4] - 0.4) { const k = ease(seg(t, S[4] - 0.4, S[4] + 0.6)); robot(mix(545, 461, k), mix(60, 116, k), now, t > S[4] + 0.6 && t < S[5] - 0.2); }
    for (const f of late) f();
    print();
  }

  // --- the page around it: steps, caption, terminal, camera
  const term = $("out"), caption = $("say"), stamp = $("stamp"), rail = $("steps"), bar = $("go"), play = $("play"), tags = [...inner.querySelectorAll(".tag")], tabs = [...document.querySelectorAll("#stories button")];
  let which = 0, t = 0, clock = 0, running = false, seen = false, shown = "", cam = 0, last = 0, held = false;
  const story = () => stories[which];
  const stepAt = (x) => { let n = 0; story().steps.forEach((s, i) => { if (x >= s[0]) n = i; }); return n; };
  const span = (c, s) => { const e = document.createElement("span"); if (c) e.className = c; e.textContent = s; return e; };
  const INK = /(https?:\/\/\S+)|(#\d+)|\b(GET|POST|PUT|DELETE)\b|("[^"]*")(?=:)|("[^"]*")|\b(50\d)\b|(->)|(\b\d+ ms\b)|(\bconnected\b)|(^(?:URL|to|Reply):)|(\b\d+\b)/g;
  const NAMES = ["link", "id", "verb", "key", "str", "err", "dim", "dim", "good", "dim", "num"];
  function paint(row, s) { // colour the parts of a line
    let at = 0;
    for (const m of s.matchAll(INK)) {
      if (m.index > at) row.append(s.slice(at, m.index));
      row.append(span(NAMES[m.slice(1).findIndex((x) => x !== undefined)], m[0])); at = m.index + m[0].length;
    }
    row.append(s.slice(at));
  }
  function write() { // the terminal says what hookvein prints at this moment, one block for each command
    const lines = [];
    let key = which + ":";
    story().steps.forEach((s) => {
      let at = s[0] + 0.3;
      for (const line of s[3]) {
        if (line[0] === "wait") { at = s[0] + line[1]; continue; }
        if (t < at) return;
        const typed = line[0] === "cmd" || line[0] === "tool", n = typed ? Math.min(line[1].length, Math.floor((t - at) * 32)) : 999;
        lines.push([line, n]); key += lines.length + "." + Math.min(n, 99) + ",";
        at += typed ? line[1].length / 32 + 0.25 : 0.28;
      }
    });
    if (key === shown) return;
    shown = key;
    const all = [];
    let block = null, result = null;
    for (const [[kind, s, a, b], n] of lines) {
      if (kind === "cmd" || kind === "tool") {
        block = span("block " + kind, ""); result = null; all.push(block);
        const head = span("ask", ""), words = s.slice(0, n).split(" ");
        head.append(span("ps", kind === "cmd" ? "$ " : "> "));
        const line = span("line", "");
        words.forEach((w, i) => line.append(i ? " " : "", span(["prog", "verb2", "arg"][Math.min(i + (kind === "tool" ? 1 : 0), 2)], w)));
        if (n < s.length) line.append(span("caret", ""));
        head.append(line, span("where" + (a === "running" ? " live" : ""), a)); block.append(head);
        continue;
      }
      if (!block) { block = span("block note", ""); all.push(block); }
      if (!result) { result = span("result", ""); block.append(result); }
      const row = span("row " + kind, "");
      paint(row, s);
      if (a) { row.append(span(a === "200" ? "code" : "ink st", a)); paint(row, b); block.classList.add(a === "200" ? "won" : "lost"); }
      result.append(row);
    }
    if (!all.length || lines[lines.length - 1][1] >= 999) { const end = span("idle", ""); end.append(span("caret", "")); all.push(end); }
    term.replaceChildren(...all);
    const over = term.scrollHeight - term.clientHeight;
    if (over > 0) { // stop at the top of a block, with room below to make that possible
      const top = term.getBoundingClientRect().top + parseFloat(getComputedStyle(term).paddingTop) - term.scrollTop, stop = all.map((b) => b.getBoundingClientRect().top - top).find((y) => y >= over);
      if (stop) { const room = span("room", ""); room.style.height = stop - over + "px"; term.append(room); }
      term.scrollTop = stop || over;
    }
  }
  let step = -1;
  function show() {
    draw(which, t, still ? t : clock);
    const n = stepAt(t), s = story().steps;
    if (n !== step) {
      step = n; stamp.textContent = s[n][1]; caption.textContent = s[n][2];
      [...rail.querySelectorAll("button")].forEach((b, i) => { b.toggleAttribute("data-past", i <= n); if (i === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    }
    const from = s[n][0], to = n + 1 < s.length ? s[n + 1][0] : story().end;
    bar.style.transform = `scaleX(${Math.min(1, (n + (n + 1 < s.length ? seg(t, from, to) : 0)) / (s.length - 1))})`;
    play.textContent = still ? "next step" : running ? "pause" : t >= story().end ? "replay" : "play";
    write();
    const room = inner.offsetWidth - stage.clientWidth, want = room <= 0 ? room / 2 : clamp((focus / W) * inner.offsetWidth - stage.clientWidth / 2, 0, room);
    cam = room <= 0 || still || Math.abs(cam - want) > 2000 ? want : cam + (want - cam) * 0.07;
    inner.style.transform = `translate3d(${-Math.round(cam)}px,0,0)`;
    for (const tag of tags) { const x = tag.offsetLeft - cam, half = tag.offsetWidth / 2; tag.style.opacity = x - half < 0 || x + half > stage.clientWidth ? 0 : 1; } // no half-cut names
  }
  function build() {
    rail.querySelectorAll("button").forEach((b) => b.remove());
    story().steps.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", `step ${i + 1}: ${s[1]}`);
      b.onclick = () => { t = still ? rest(i) : s[0]; running = !still; held = false; show(); };
      rail.append(b);
    });
    tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === which)));
    step = -1; shown = "";
  }
  // with reduced motion there is no playback: each step shows its clearest moment
  const rest = (i) => { const s = story().steps; return i + 1 < s.length ? mix(s[i][0], s[i + 1][0], 0.55) : story().end; };
  tabs.forEach((b, i) => { b.onclick = () => { which = i; build(); t = still ? rest(0) : 0; running = !still; held = false; show(); }; });
  play.onclick = () => {
    if (still) { const n = (stepAt(t) + 1) % story().steps.length; t = rest(n); show(); return; }
    if (t >= story().end) { t = 0; running = true; } else running = !running;
    held = !running; show();
  };
  function fit() { // whole device pixels per drawn pixel, or the dots turn to mush
    const dpr = devicePixelRatio || 1, want = Math.max(stage.clientWidth / W, 1);
    let k = Math.max(1, Math.floor(want * dpr + 0.001));
    if ((k / dpr) * W < stage.clientWidth * 0.97) k++;
    inner.style.width = (k * W) / dpr + "px"; inner.style.height = (k * H) / dpr + "px"; stage.style.height = (k * H) / dpr + 30 + "px";
  }
  function tick(now) {
    if (seen && !document.hidden) {
      const dt = Math.min(0.1, (now - last) / 1000);
      if (dt >= 0.03) {
        last = now;
        if (!held) clock += dt;
        if (running) { t += dt; if (t >= story().end) { t = story().end; running = false; } }
        if (!held) show();
      }
    } else last = now;
    requestAnimationFrame(tick);
  }
  build(); fit(); cam = 1e4;
  new ResizeObserver(() => { fit(); cam = 1e4; show(); }).observe(stage);
  if (still) { t = rest(0); show(); }
  else {
    show();
    new IntersectionObserver((e) => { const was = seen; seen = e[0].isIntersecting; if (seen && !was && t === 0 && !held) running = true; }, { threshold: 0.25 }).observe(stage);
    requestAnimationFrame(tick);
  }
  stage.seek = (story_, time) => { which = story_; build(); t = time; clock = time; running = false; held = true; cam = 1e4; show(); }; // used by the page's own checks
})();
