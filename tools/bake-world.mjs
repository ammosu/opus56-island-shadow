// 離線烘焙世界：高度（含水力侵蝕）、覆蓋圖、樹石位置。node tools/bake-world.mjs → public/world/
import fs from 'node:fs'; import zlib from 'node:zlib'; import { promisify } from 'node:util'; const gz = promisify(zlib.gzip), jobs = [], put = (f, b) => jobs.push(gz(b, { level: 7 }).then(z => fs.writeFileSync('public/world/' + f, z)));
import { rng, fbm, gnoise, ridged, smooth, lerp, sat, clamp, hash2 } from '../src/core/noise.js';
import { SIZE, N, CELL, FAR_SIZE, FAR_N, FAR_CELL, PLACES, LAKE, CREEK, PATHS, START, spline } from '../src/world/layout.js';
import { sampleBS } from '../src/world/terrain-data.js';
const t0 = Date.now(), log = m => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', m);
const place = Object.fromEntries(PLACES.map(p => [p.id, p]));
// ---- 遠景 ----
function farFn(x, z) {
  const d = Math.hypot(x, z); let h = 52 + fbm(x / 2600, z / 2600, 5, 3) * 70 + fbm(x / 700, z / 700, 4, 9) * 16;
  const m = smooth(5200, 15000, d); const north = .55 + .45 * smooth(-.4, .8, -z / (d + 1));
  h += m * (Math.pow(ridged(x / 5200, z / 5200, 6, 41), 1.5) * 1500 * north + 90);
  const valley = smooth(2600, 7000, d) * (1 - smooth(9000, 14000, d)); h -= valley * 45; // 讓中距離往下沉，看得到遠方
  return h;
}
const far = new Float32Array(FAR_N * FAR_N);
for (let j = 0; j < FAR_N; j++) for (let i = 0; i < FAR_N; i++) far[j * FAR_N + i] = farFn((i + .5) * FAR_CELL - FAR_SIZE / 2, (j + .5) * FAR_CELL - FAR_SIZE / 2);
log('far');
// ---- 主地圖：1024² 粗網格 + 侵蝕 ----
const M = 1024, MC = SIZE / M; let H = new Float32Array(M * M);
const gauss = (x, z, cx, cz, rx, rz = rx, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dz = z - cz, u = (dx * c + dz * s) / rx, v = (-dx * s + dz * c) / rz; return Math.exp(-(u * u + v * v)); };
function macro(x, z) {
  const wx = x + fbm(x / 500, z / 500, 3, 70) * 120, wz = z + fbm(x / 500, z / 500, 3, 71) * 120;
  let h = 46 + fbm(wx / 1050, wz / 1050, 4, 5, .45) * 52 + fbm(wx / 330, wz / 330, 4, 6) * 15;
  h += gauss(x, z, 60, 1010, 900, 190, -.12) * 72;                 // 起點稜線（東西向）
  h += gauss(x, z, 1420, 380, 210, 760, -.18) * 92;                // 風口稜線（南北向）
  h += gauss(x, z, place.tree.x, place.tree.z, 135) * 34;         // 孤樹丘
  h -= gauss(x, z, place.flowers.x, place.flowers.z, 330, 260) * 26; // 花海盆地
  h += gauss(x, z, 720, -1330, 360, 250, .3) * 38;                 // 巨石原台地
  h -= gauss(x, z, LAKE.x, LAKE.z, 520) * 38;
  const flat = gauss(x, z, place.pasture.x, place.pasture.z, 300); h = lerp(h, 58 + fbm(x / 400, z / 400, 3, 8) * 6, flat * .8);
  h -= gauss(x, z, 100, -1500, 900, 420) * 30;                     // 北側往下沉，讓開視線給島
  return h;
}
const farAt = (x, z) => sampleBS(far, FAR_N, (x + FAR_SIZE / 2) / FAR_CELL - .5, (z + FAR_SIZE / 2) / FAR_CELL - .5);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = (i + .5) * MC - SIZE / 2, z = (j + .5) * MC - SIZE / 2; H[j * M + i] = macro(x, z); }
log('macro');
{ // 水滴侵蝕
  const R = rng(77), brush = []; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d < 3) brush.push([x, y, 3 - d]); } const bs = brush.reduce((s, b) => s + b[2], 0); brush.forEach(b => b[2] /= bs);
  const S = 1 / MC;
  for (let n = 0; n < 260000; n++) {
    let px = 4 + R() * (M - 9), pz = 4 + R() * (M - 9), dx = 0, dz = 0, sp = 1, w = 1, sed = 0;
    for (let k = 0; k < 48; k++) {
      const i = px | 0, j = pz | 0, u = px - i, v = pz - j, o = j * M + i, a = H[o], b = H[o + 1], c = H[o + M], d = H[o + M + 1];
      const gx = ((b - a) * (1 - v) + (d - c) * v) * S, gz = ((c - a) * (1 - u) + (d - b) * u) * S, h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
      dx = dx * .1 - gx * .9; dz = dz * .1 - gz * .9; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; px += dx; pz += dz;
      if (px < 4 || pz < 4 || px > M - 5 || pz > M - 5) break;
      const i2 = px | 0, j2 = pz | 0, u2 = px - i2, v2 = pz - j2, o2 = j2 * M + i2, h2 = H[o2] * (1 - u2) * (1 - v2) + H[o2 + 1] * u2 * (1 - v2) + H[o2 + M] * (1 - u2) * v2 + H[o2 + M + 1] * u2 * v2;
      const dh = (h2 - h) * S, cap = Math.max(-dh * sp * w * 4, .01);
      if (sed > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * .3; sed -= dep; const q = dep * MC; H[o] += q * (1 - u) * (1 - v); H[o + 1] += q * u * (1 - v); H[o + M] += q * (1 - u) * v; H[o + M + 1] += q * u * v; }
      else { const e = Math.min((cap - sed) * .3, -dh); for (const [bx, by, bw] of brush) H[o + by * M + bx] -= e * bw * MC; sed += e; }
      sp = Math.sqrt(Math.max(0, sp * sp - dh * 4)); w *= .985;
    }
  }
  log('erosion');
}
{ // 侵蝕後輕微平滑：天然草坡是圓的
  const T = new Float32Array(M * M); for (let p = 0; p < 2; p++) { for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let s = 0, n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a >= 0 && b >= 0 && a < M && b < M) { const w = (x ? 1 : 2) * (y ? 1 : 2); s += H[b * M + a] * w; n += w; } } T[j * M + i] = s / n; } H.set(T); } }
const hM = (x, z) => sampleBS(H, M, (x + SIZE / 2) / MC - .5, (z + SIZE / 2) / MC - .5);
// ---- 溪與湖 ----
const softFloor = (h, f, s = 5) => { const t = (h - f) / s; return f + s * (t > 20 ? t : Math.log1p(Math.exp(t))); };
const creek = spline(spline(CREEK, 5).filter((_, i) => i % 4 === 0).map(([x, z], i, a) => { const k = Math.min(1, i / 8, (a.length - 1 - i) / 8); return [x + (fbm(x / 95, z / 95, 3, 31) * 30 + gnoise(x / 33, z / 33, 34) * 7) * k, z + (fbm(x / 95, z / 95, 3, 32) * 30 + gnoise(x / 33, z / 33, 35) * 7) * k]; }), 4), lakeLevel = hM(LAKE.x, LAKE.z) + 9, hL = (x, z) => softFloor(hM(x, z), lakeLevel + 1.6);
let lv = []; { let m = 1e9; for (const [x, z] of creek) { m = Math.min(m, hL(x, z) - 1.5); lv.push(m); } for (let i = 0; i < lv.length; i++) lv[i] = Math.max(lv[i], lakeLevel);
  for (let p = 0; p < 30; p++) for (let i = 1; i < lv.length - 1; i++) lv[i] = (lv[i - 1] + lv[i] + lv[i + 1]) / 3; for (let i = 1; i < lv.length; i++) lv[i] = Math.min(lv[i], lv[i - 1]); }
const cw = creek.map((_, i) => 1.35 + 1.3 * (i / creek.length) + 1.0 * gnoise(i * .11, 3.3, 5) + .5 * gnoise(i * .37, 7.1, 6)); // 半寬
// 桶化的線段最近距離
function field(lines, reach) { const B = 32, G = SIZE / B, g = new Map(); lines.forEach((ln, li) => ln.forEach((p, i) => { if (i === ln.length - 1) return; const q = ln[i + 1]; const x0 = Math.floor((Math.min(p[0], q[0]) - reach + SIZE / 2) / B), x1 = Math.floor((Math.max(p[0], q[0]) + reach + SIZE / 2) / B), z0 = Math.floor((Math.min(p[1], q[1]) - reach + SIZE / 2) / B), z1 = Math.floor((Math.max(p[1], q[1]) + reach + SIZE / 2) / B); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const k = z * G + x; if (!g.has(k)) g.set(k, []); g.get(k).push([li, i]); } }));
  return (x, z) => { const l = g.get(Math.floor((z + SIZE / 2) / B) * G + Math.floor((x + SIZE / 2) / B)); if (!l) return null; let best = 1e9, r = null; for (const [li, i] of l) { const a = lines[li][i], b = lines[li][i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (d < best) { best = d; r = [d, li, i + t]; } } return best < reach ? r : null; }; }
const at = (arr, f) => { const i = Math.min(arr.length - 2, f | 0); return lerp(arr[i], arr[i + 1], f - i); };
const creekF = field([creek], 170), paths = PATHS.map(p => spline(p, 6).map(([x, z]) => [x + fbm(x / 60, z / 60, 2, 21) * 9, z + fbm(x / 60, z / 60, 2, 22) * 9])), pathF = field(paths, 13);
// ---- 土坡（天然隆起，可起跳）----
const bumps = []; { const R = rng(5); for (const ln of paths) for (let i = 18; i < ln.length - 12; i += 16 + (R() * 22 | 0)) { const a = ln[i], b = ln[i + 1]; const dir = Math.atan2(b[1] - a[1], b[0] - a[0]) + (hM(a[0], a[1]) < hM(b[0], b[1]) ? Math.PI : 0); const off = (R() - .5) * 9; bumps.push([a[0] - Math.sin(dir) * off, a[1] + Math.cos(dir) * off, dir, 6 + R() * 3, .8 + R() * .7]); } }
const bumpAt = (x, z) => { let h = 0; for (const [bx, bz, d, L, A] of bumps) { const dx = x - bx, dz = z - bz; if (dx * dx + dz * dz > 900) continue; const u = (dx * Math.cos(d) + dz * Math.sin(d)) / L, v = (-dx * Math.sin(d) + dz * Math.cos(d)) / (L * .8); h += A * Math.pow(smooth(-1.15, .05, u), 1.25) * (1 - smooth(.05, .62, u)) * Math.exp(-v * v * 1.3); } return h; };
// ---- 2048² 定稿 ----
const out = new Float32Array(N * N), cover = new Uint8Array(M * M * 4), shore = new Uint8Array(M * M);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = (i + .5) * CELL - SIZE / 2, z = (j + .5) * CELL - SIZE / 2; let h = hL(x, z);
  h += fbm(x / 95, z / 95, 3, 90) * 2.1 + fbm(x / 26, z / 26, 2, 91) * .42;
  const c = creekF(x, z); if (c) { const w = at(cw, c[2]), l = at(lv, c[2]), d = c[0]; const v = 1 - smooth(w, 150, d); h = lerp(h, Math.min(h, l + 1.0 + Math.pow(Math.max(0, d - w) / 11, 1.45) * 2.2), v); const bed = l - .42 + Math.pow(d / w, 2) * .42; const m = smooth(w * 2.6, w * .75, d); h = lerp(h, Math.min(bed, l + 1.0), m); }
  { const d = Math.hypot(x - LAKE.x, z - LAKE.z) + fbm(x / 190, z / 190, 3, 95) * 95, e = (d - LAKE.r) / 160; const shore = lakeLevel + (e < 0 ? Math.max(-7, e * 13) : Math.pow(e, 1.3) * 16); h = lerp(shore, h, smooth(-.05, 1.5, e)); if (e < 0) h = shore; }
  h += bumpAt(x, z);
  const ed = Math.max(Math.abs(x), Math.abs(z)); h = lerp(h, farAt(x, z), smooth(1640, 2040, ed));
  out[j * N + i] = h;
}
log('height');
const hO = (x, z) => sampleBS(out, N, (x + SIZE / 2) / CELL - .5, (z + SIZE / 2) / CELL - .5);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const x = (i + .5) * MC - SIZE / 2, z = (j + .5) * MC - SIZE / 2, o = (j * M + i) * 4, h = hO(x, z);
  const p = pathF(x, z), c = creekF(x, z), sl = Math.hypot(hO(x + 3, z) - hO(x - 3, z), hO(x, z + 3) - hO(x, z - 3)) / 6;
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, curv = (hO(x + 12, z) + hO(x - 12, z) + hO(x, z + 12) + hO(x, z - 12)) / 4 - h;
  let moist = .42 + fbm(x / 260, z / 260, 4, 60) * .35 + clamp(curv * .22, -.3, .3) + (c ? .4 * (1 - smooth(3, 45, c[0])) : 0) + .35 * (1 - smooth(0, 90, lake)) - smooth(100, 160, h) * .25;
  const pas = gauss(x, z, place.pasture.x, place.pasture.z, 230), wnd = gauss(x, z, 1420, 380, 170, 640, -.18);
  let gh = .62 + fbm(x / 120, z / 120, 4, 61) * .5 + (moist - .5) * .35; gh = lerp(gh, .16, sat(pas * 1.3)); gh = lerp(gh, .42, wnd * .8); gh *= 1 - smooth(.55, .95, sl) * .7;
  const fl = gauss(x, z, place.flowers.x, place.flowers.z, 210, 165, .3); let f = sat(fl * 1.25 + fbm(x / 70, z / 70, 3, 62) * .3 * (fl > .1 ? 1 : 0)) + sat(fbm(x / 150, z / 150, 4, 63) * 1.4 - .35) * .42; gh = lerp(gh, .42, sat(fl * 1.2));
  { let w = c ? c[0] - at(cw, c[2]) * 1.15 : 12; if (lake < 220) { const lh = h - lakeLevel; w = Math.min(w, lh < 0 ? Math.max(-4, lh * 4) : lh / Math.max(sl, .06)); } shore[j * M + i] = clamp((w + 4) / 16 * 255, 0, 255); }
  cover[o] = p ? clamp(p[0] / 12 * 255, 0, 255) : 255; cover[o + 1] = sat(moist) * 255; cover[o + 2] = sat(gh) * 255; cover[o + 3] = sat(f) * 255;
}
log('cover');
// ---- 樹與石 ----
const R = rng(2026), trees = [], rocks = [];
const wl = (x, z) => { const c = creekF(x, z); if (c && c[0] < at(cw, c[2]) * 1.6) return true; return hO(x, z) < lakeLevel + .5; };
trees.push([place.tree.x + 6, place.tree.z - 9, 2.35, 0, 0.4]);
for (let k = 0; k < 9000 && trees.length < 420; k++) { const x = (R() - .5) * 3900, z = (R() - .5) * 3900, h = hO(x, z); if (wl(x, z)) continue; const d = fbm(x / 230, z / 230, 3, 120), c = creekF(x, z), nr = c ? 1 - smooth(8, 60, c[0]) : 0, lk = Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, out2 = smooth(1350, 1900, Math.max(Math.abs(x), Math.abs(z)));
  let p = sat((d - .28) * 2.2) * .55 + nr * .38 + (lk < 90 && lk > 10 ? .12 : 0) + out2 * .14 + .008; for (const q of PLACES) if (Math.hypot(x - q.x, z - q.z) < q.r * .75) p *= q.id === 'creek' || q.id === 'lake' ? .7 : .02; if (Math.hypot(x - START.x, z - START.z + 250) < 420) p *= .03; const pt = pathF(x, z); if (pt && pt[0] < 5) p = 0; if (R() > p) continue; if (trees.some(t => Math.hypot(t[0] - x, t[1] - z) < 5.5)) continue; trees.push([x, z, .7 + R() * .75, R() < .35 ? 1 : 0, R()]); }
for (let k = 0; k < 30000 && rocks.length < 1500; k++) { const x = (R() - .5) * 3900, z = (R() - .5) * 3900; const s = Math.hypot(x - place.stones.x, z - place.stones.z), c = creekF(x, z), n = fbm(x / 90, z / 90, 3, 130); const st = 1 - smooth(60, 330, s); let p = st * .5 + sat(n - .35) * .5 + (c ? (1 - smooth(2, 9, c[0])) * .8 : 0) + .006; const pt = pathF(x, z); if (pt && pt[0] < 2.5) p = 0; if (R() > p) continue; let sz = Math.pow(R(), 3.2) * 1.1 + .16; if (st > .1 && R() < st * .22) sz = 1.2 + Math.pow(R(), 2) * 3.6; if (c && c[0] < 9) sz = Math.min(sz, .55); rocks.push([x, z, sz, R(), R()]); }
creek.forEach(([x, z], i) => { if (R() < .72) { const n = 1 + (R() * 3 | 0); for (let k = 0; k < n; k++) { const a = R() * 6.28, d = cw[i] * (.2 + R() * 1.35); rocks.push([x + Math.cos(a) * d, z + Math.sin(a) * d, .12 + Math.pow(R(), 2.6) * .55, R(), R()]); } } });
// ---- 地點的大石：巨石原的岩堆、風口稜線的露頭、溪谷的大石。獨立亂數，不影響前面的位置 ----
{ const B = rng(808), S = place.stones, W = place.wind, C = place.creek; const clear = (x, z, r) => { const p = pathF(x, z); return !(p && p[0] < r * .8 + 2.6) && PLACES.every(q => Math.hypot(x - q.x, z - q.z) > r * .8 + 9) && !wl(x, z); }; const put1 = (x, z, r) => { if (clear(x, z, r)) { rocks.push([x, z, r, B(), B()]); return true; } return false; };
  const tor = (x, z, r, n) => { if (!put1(x, z, r)) return; for (let k = 0; k < n; k++) { const a = B() * 6.28, q = r * (.28 + .42 * B()); put1(x + Math.cos(a) * (r * .72 + q * .35), z + Math.sin(a) * (r * .72 + q * .35), q); } for (let k = 0; k < n * 2; k++) { const a = B() * 6.28, d = r * (1.1 + 1.3 * B()); put1(x + Math.cos(a) * d, z + Math.sin(a) * d, .25 + B() * B() * 1.0); } };
  for (let k = 0; k < 34; k++) { const a = k * 2.4 + (B() - .5) * .5, d = 19 + 125 * Math.pow((k + .5) / 34, .8); tor(S.x + Math.cos(a) * d, S.z + Math.sin(a) * d, 2.6 + 4.6 * B(), 3 + (B() * 4 | 0)); }
  for (let k = 0; k < 260; k++) { const a = B() * 6.28, d = 14 + 215 * Math.sqrt(B()); put1(S.x + Math.cos(a) * d, S.z + Math.sin(a) * d, .7 + Math.pow(B(), 2.2) * 3.1); }
  for (let z = W.z - 330; z < W.z + 300; z += 34 + B() * 26) { let bx = 0, bh = -1e9; for (let x = 1200; x < 1560; x += 6) { const h = hO(x, z); if (h > bh) { bh = h; bx = x; } } tor(bx + (B() - .5) * 26, z, 1.7 + 2.3 * B(), 3 + (B() * 3 | 0)); }
  for (let k = 0; k < 26; k++) { const a = B() * 6.28, d = 8 + 62 * B(); tor(W.x + Math.cos(a) * d, W.z + Math.sin(a) * d, .8 + B() * 1.7, 1); }
  creek.forEach(([x, z], i) => { if (Math.hypot(x - C.x, z - C.z) > 150 || B() > .34) return; const a = B() * 6.28, r = .7 + 1.3 * B() * B(), d = cw[i] * 1.5 + r * .7; const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, p = pathF(px, pz); if (!(p && p[0] < r + 2)) rocks.push([px, pz, r, B(), B()]); }); }
log(`trees ${trees.length} rocks ${rocks.length}`);
// ---- 輸出 ----
fs.mkdirSync('public/world', { recursive: true });
let lo = 1e9, hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
const enc = (a, n, lo, hi) => { const b = Buffer.alloc(n * n * 2), L = n * n; let prev = 0; for (let k = 0; k < L; k++) { const j = k / n | 0, i = k % n, q = Math.round((a[k] - lo) / (hi - lo) * 65535); const left = i ? Math.round((a[k - 1] - lo) / (hi - lo) * 65535) : 0, up = j ? Math.round((a[k - n] - lo) / (hi - lo) * 65535) : 0, ul = i && j ? Math.round((a[k - n - 1] - lo) / (hi - lo) * 65535) : 0; const d = (q - (left + up - ul)) & 65535; b[k] = d & 255; b[L + k] = d >> 8; } return b; };
let flo = 1e9, fhi = -1e9; for (const v of far) { flo = Math.min(flo, v); fhi = Math.max(fhi, v); }
const cv = Buffer.alloc(cover.length); for (let c = 0; c < 4; c++) for (let k = 0; k < M * M; k++) cv[c * M * M + k] = (cover[k * 4 + c] - (k % M ? cover[(k - 1) * 4 + c] : 0)) & 255;
put('height.bin', enc(out, N, lo, hi)); put('far.bin', enc(far, FAR_N, flo, fhi)); put('cover.bin', cv); { const b = Buffer.alloc(M * M); for (let k = 0; k < M * M; k++) b[k] = (shore[k] - (k % M ? shore[k - 1] : 0)) & 255; put('shore.bin', b); }
const r2 = a => a.map(v => Math.round(v * 100) / 100);
fs.writeFileSync('public/world/world.json', JSON.stringify({ lo, hi, flo, fhi, coverN: M, lake: { ...LAKE, level: lakeLevel }, creek: creek.map(([x, z], i) => r2([x, z, lv[i], cw[i]])), trees: trees.map(r2), rocks: rocks.map(r2), bumps: bumps.map(r2) }));
await Promise.all(jobs); for (const f of fs.readdirSync('public/world')) console.log(f, (fs.statSync('public/world/' + f).size / 1e6).toFixed(2) + 'MB');
console.log('height range', lo.toFixed(1), hi.toFixed(1), 'lake', lakeLevel.toFixed(1), 'start', hO(START.x, START.z).toFixed(1)); for (const p of PLACES) console.log(p.name, hO(p.x, p.z).toFixed(1)); log('done');
