/* Turns the frames tools/scenes_main.lua films into GIFs.
 *
 *   node tools/gif.mjs <folder of .raw films> <folder to write the .gif in>
 *
 * A film is "w h n fps\n", then n frames of RGBA. One palette for the whole film, chosen from
 * its own colours; after the first frame only what changed is stored.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { Worker, isMainThread, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";

const bin = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

// Median cut over 32768 bins, 255 colours; index 255 means "as it was".
function palette(px) {
  const count = new Uint32Array(32768), sum = new Float64Array(32768 * 3);
  for (let i = 0; i < px.length; i += 4) {
    const k = bin(px[i], px[i + 1], px[i + 2]);
    count[k]++; sum[k * 3] += px[i]; sum[k * 3 + 1] += px[i + 1]; sum[k * 3 + 2] += px[i + 2];
  }
  const cols = [];
  for (let k = 0; k < 32768; k++) if (count[k]) cols.push({ k, n: Math.sqrt(count[k]), c: [0, 1, 2].map((q) => sum[k * 3 + q] / count[k]) });
  let boxes = [cols];
  while (boxes.length < 255) {
    let best = -1, axis = 0, score = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      const n = b.reduce((a, q) => a + q.n, 0);
      for (let q = 0; q < 3; q++) {
        let lo = 255, hi = 0;
        for (const e of b) { lo = Math.min(lo, e.c[q]); hi = Math.max(hi, e.c[q]); }
        const s = (hi - lo) * Math.pow(n, 0.35);
        if (s > score) { score = s; best = i; axis = q; }
      }
    });
    if (best < 0) break;
    const b = boxes[best].sort((x, y) => x.c[axis] - y.c[axis]);
    const half = b.reduce((a, q) => a + q.n, 0) / 2;
    let acc = 0, cut = 0;
    while (cut < b.length - 1 && acc < half) acc += b[cut++].n;
    cut = Math.max(1, Math.min(b.length - 1, cut));
    boxes.splice(best, 1, b.slice(0, cut), b.slice(cut));
  }
  const pal = new Uint8Array(768), lut = new Uint8Array(32768);
  boxes.forEach((b, i) => {
    const n = b.reduce((a, q) => a + q.n, 0);
    for (let q = 0; q < 3; q++) pal[i * 3 + q] = Math.round(b.reduce((a, e) => a + e.c[q] * e.n, 0) / n);
    for (const e of b) lut[e.k] = i;
  });
  return { pal, lut };
}

function lzw(idx) {
  const out = []; let cur = 0, bits = 0, size = 9, next = 258, dict = new Map();
  const put = (c) => { cur |= c << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
  put(256);
  let p = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const key = (p << 8) | idx[i], hit = dict.get(key);
    if (hit !== undefined) { p = hit; continue; }
    put(p);
    if (next < 4096) { dict.set(key, next++); if (next - 1 === 1 << size && size < 12) size++; }
    else { put(256); dict = new Map(); next = 258; size = 9; }
    p = idx[i];
  }
  put(p); put(257); if (bits) out.push(cur & 255);
  return out;
}

function encode(raw) {
  const nl = raw.indexOf(10), [w, h, n, fps] = raw.subarray(0, nl).toString().split(" ").map(Number);
  const px = raw.subarray(nl + 1), size = w * h;
  const { pal, lut } = palette(px);
  const out = [];
  const word = (v) => out.push(v & 255, v >> 8);
  out.push(...Buffer.from("GIF89a")); word(w); word(h); out.push(0xf7, 0, 0, ...pal);
  out.push(0x21, 0xff, 11, ...Buffer.from("NETSCAPE2.0"), 3, 1, 0, 0, 0);
  let was = null;
  for (let f = 0; f < n; f++) {
    const now = new Uint8Array(size);
    for (let i = 0, o = f * size * 4; i < size; i++, o += 4) now[i] = lut[bin(px[o], px[o + 1], px[o + 2])];
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    if (was) {
      x0 = w; y0 = h; x1 = 0; y1 = 0;
      for (let i = 0; i < size; i++) if (now[i] !== was[i]) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < x0) { x0 = y0 = x1 = y1 = 0; }
    }
    const W = x1 - x0 + 1, H = y1 - y0 + 1, idx = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y + y0) * w + x + x0; idx[y * W + x] = was && now[i] === was[i] ? 255 : now[i]; }
    out.push(0x21, 0xf9, 4, was ? 5 : 4); word(Math.round(100 / fps)); out.push(255, 0);
    out.push(0x2c); word(x0); word(y0); word(W); word(H); out.push(0, 8);
    const d = lzw(idx);
    for (let i = 0; i < d.length; i += 255) { const part = d.slice(i, i + 255); out.push(part.length); for (const b of part) out.push(b); }
    out.push(0);
    was = now;
  }
  out.push(0x3b);
  return Buffer.from(out);
}

if (isMainThread) {
  const [from, to] = process.argv.slice(2);
  const films = readdirSync(from).filter((f) => f.endsWith(".raw"));
  mkdirSync(to, { recursive: true });
  let at = 0, bad = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (at < films.length) {
      const f = films[at++];
      await new Promise((done) => new Worker(fileURLToPath(import.meta.url), { workerData: { from: join(from, f), to: join(to, f.replace(".raw", ".gif")) } })
        .on("error", (e) => { console.error("ERROR " + f + ": " + e); bad = 1; }).on("exit", done));
    }
  }));
  console.log(films.length + " films");
  process.exit(bad);
} else writeFileSync(workerData.to, encode(readFileSync(workerData.from)));
