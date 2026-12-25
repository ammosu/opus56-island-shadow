// 高度與覆蓋資料：物理、草、樹、地形網格都從這裡取。瀏覽器與 Node 共用，不依賴 three。
import { SIZE, N, CELL, FAR_SIZE, FAR_N, FAR_CELL, DRIFTS, PLACES, TRIALS, START } from './layout.js';
import { gnoise } from '../core/noise.js';
// 均勻三次 B-spline 取樣（C2 連續，車輪不會感到格子邊界）；GLSL 端是同一個公式
export function sampleBS(a, n, u, v) {
  let i = Math.floor(u), j = Math.floor(v); const x = u - i, y = v - j, x2 = x * x, x3 = x2 * x, y2 = y * y, y3 = y2 * y;
  const w0 = (1 - 3 * x + 3 * x2 - x3) / 6, w1 = (4 - 6 * x2 + 3 * x3) / 6, w2 = (1 + 3 * x + 3 * x2 - 3 * x3) / 6, w3 = x3 / 6;
  const v0 = (1 - 3 * y + 3 * y2 - y3) / 6, v1 = (4 - 6 * y2 + 3 * y3) / 6, v2 = (1 + 3 * y + 3 * y2 - 3 * y3) / 6, v3 = y3 / 6;
  const m = n - 1, c = k => k < 0 ? 0 : k > m ? m : k, i0 = c(i - 1), i1 = c(i), i2 = c(i + 1), i3 = c(i + 2);
  const row = k => { const o = c(k) * n; return a[o + i0] * w0 + a[o + i1] * w1 + a[o + i2] * w2 + a[o + i3] * w3; };
  return row(j - 1) * v0 + row(j) * v1 + row(j + 1) * v2 + row(j + 2) * v3;
}
export const DET_N = 256, DET_SIZE = 32; // 微地形：0.125 m 一格、32 m 循環，振幅幾公分
export function makeDetail() {
  const d = new Float32Array(DET_N * DET_N); const per = (x, y, f, s) => { // 可無縫循環的雜訊：四角混合
    const u = x / DET_N, v = y / DET_N, g = (a, b) => gnoise(a * f, b * f, s); return g(u, v) * (1 - u) * (1 - v) + g(u - 1, v) * u * (1 - v) + g(u, v - 1) * (1 - u) * v + g(u - 1, v - 1) * u * v; };
  for (let j = 0; j < DET_N; j++) for (let i = 0; i < DET_N; i++) d[j * DET_N + i] = per(i, j, 9, 1) * .030 + per(i, j, 23, 2) * .014 + per(i, j, 51, 3) * .005;
  return d;
}
function decode(b, n, lo, hi) { const L = n * n, q = new Uint16Array(L), a = new Float32Array(L), s = (hi - lo) / 65535; for (let k = 0; k < L; k++) { const i = k % n, d = b[k] | b[L + k] << 8, l = i ? q[k - 1] : 0, u = k >= n ? q[k - n] : 0, ul = i && k >= n ? q[k - n - 1] : 0; q[k] = d + l + u - ul; a[k] = lo + q[k] * s; } return a; }
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class TerrainData {
  // buffers: 已解壓的 Uint8Array
  constructor({ height, far, cover, shore, world }) {
    this.world = world; this.h = decode(height, N, world.lo, world.hi); this.f = decode(far, FAR_N, world.flo, world.fhi); this.detail = makeDetail();
    const M = this.coverN = world.coverN, L = M * M, c = this.cover = new Uint8Array(L * 4); for (let ch = 0; ch < 4; ch++) for (let k = 0; k < L; k++) c[k * 4 + ch] = (cover[ch * L + k] + (k % M ? c[(k - 1) * 4 + ch] : 0)) & 255;
    const yl = this.yellow = new Uint8Array(L); /* 黃花的範圍另存一張：用濃度的等高線判斷，花海外圍會多一圈黃邊 */
    // 野花帶：邊緣用幾個波長的起伏咬碎，草也矮一點，花才冒得出頭
    const cw = SIZE / M; for (const [X, Z, A, B, r, k] of DRIFTS) { const R = Math.max(A, B) * 1.5, ca = Math.cos(r), sa = Math.sin(r), i0 = Math.max(0, Math.floor((X - R + SIZE / 2) / cw)), i1 = Math.min(M - 1, Math.ceil((X + R + SIZE / 2) / cw)), j0 = Math.max(0, Math.floor((Z - R + SIZE / 2) / cw)), j1 = Math.min(M - 1, Math.ceil((Z + R + SIZE / 2) / cw));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * cw - SIZE / 2, z = (j + .5) * cw - SIZE / 2, u = ((x - X) * sa - (z - Z) * ca) / A, v = ((x - X) * ca + (z - Z) * sa) / B + .30 * Math.sin(u * 2.6 + X); const e = Math.hypot(u, v) + .20 * Math.sin(x * .071 + Z) * Math.cos(z * .063 + X) + .13 * Math.sin(x * .19 + z * .13 + X), w = Math.min(1, Math.max(0, (1.02 - e) / .42)), o = (j * M + i) * 4; if (w <= 0) continue;
        c[o + 3] = Math.max(c[o + 3], Math.round(255 * k * Math.min(1, w * 1.7))); c[o + 2] = Math.round(c[o + 2] + (Math.min(c[o + 2], k < .45 ? 78 : 96) - c[o + 2]) * .85 * w); if (k < .45) yl[j * M + i] = Math.max(yl[j * M + i], Math.round(255 * Math.min(1, w * 1.7))); } }
    const sh = this.shore = new Uint8Array(L); for (let k = 0; k < L; k++) sh[k] = (shore[k] + (k % M ? sh[k - 1] : 0)) & 255;
    this.lake = world.lake; this.creekGrid = new Map(); const g = this.creekGrid, cr = world.creek;
    for (let i = 0; i < cr.length - 1; i++) { const [x, z] = cr[i]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(x / 16) + a) + ',' + (Math.floor(z / 16) + b); if (!g.has(k)) g.set(k, []); g.get(k).push(i); } }
    this.obst = new Map(); const add = (x, z, r, h, kind) => { const k = Math.floor(x / 16) + ',' + Math.floor(z / 16); if (!this.obst.has(k)) this.obst.set(k, []); this.obst.get(k).push({ x, z, r, h, kind }); };
    for (const t of world.trees) add(t[0], t[1], .26 * t[2] + .05, 5, 'tree'); for (const r of world.rocks) if (r[2] > .42) add(r[0], r[1], r[2] * .8, r[2] * 1.1, 'rock');
    this.shrubs = this.makeShrubs(); for (const s of this.shrubs) add(s[0], s[1], .95 * s[2], 1.9 * s[2], 'bush');
  }
  // 灌叢：比草大、比樹小，遠看才有尺度。三五成群，避開水、小徑、花、地點中心、起點與計時直線。[x, z, 大小, 轉角, 品種]
  makeShrubs() {
    let sd = 4711; const R = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, out = [], c = {};
    const solid = [...this.world.trees.map(t => [t[0], t[1], 5.5]), ...this.world.rocks.filter(r => r[2] > .8).map(r => [r[0], r[1], r[2] + 3])]; const line = (x, z) => TRIALS.some(({ from: [a, b], to: [e, f] }) => { const ex = e - a, ez = f - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - a - ex * t, z - b - ez * t) < 8; });
    const ok = (x, z, m) => { if (Math.abs(x) > 1960 || Math.abs(z) > 1960 || this.water(x, z) > this.height(x, z) - .35) return false; this.coverAt(x, z, c); if (c.pathDist < m || c.flower > .45) return false; const n = this.normal(x, z); return n.y > .93 && !line(x, z) && !solid.some(q => Math.abs(q[0] - x) < q[2] && Math.hypot(q[0] - x, q[1] - z) < q[2]) && Math.hypot(x - START.x, z - START.z) > 90 && !PLACES.some(p => Math.hypot(x - p.x, z - p.z) < (p.id === 'creek' ? 30 : p.r * .5)); };
    /* 一半隨處長，一半長在地點之間 160 公尺內，騎的時候才遇得到 */ const LEG = [START, START, ...[0, 4, 5, 2, 6, 3, 1].map(i => PLACES[i])];
    for (let k = 0; k < 60000 && out.length < 2400; k++) { let x = (R() - .5) * 3900, z = (R() - .5) * 3900; if (k & 1) { const i = R() * 8 | 0, u = R(), s = (R() - .5) * (i < 2 ? 700 : 320), A = LEG[i], B = LEG[Math.max(2, i + 1)], l = Math.hypot(B.x - A.x, B.z - A.z); x = A.x + (B.x - A.x) * u - (B.z - A.z) / l * s; z = A.z + (B.z - A.z) * u + (B.x - A.x) / l * s; } const g = gnoise(x / 170, z / 170, 91) * .65 + gnoise(x / 60, z / 60, 92) * .35; if (R() > (g + .20) * 1.1 || !ok(x, z, 7)) continue;
      const n = 1 + Math.floor(R() * R() * 8), kd = R(); for (let i = 0; i < n; i++) { const a = R() * 6.283, d = i ? 1.6 + 2.2 * Math.sqrt(i) * (.6 + R()) : 0, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (i && (!ok(X, Z, 5) || out.some(s => Math.hypot(s[0] - X, s[1] - Z) < 1.5 * s[2]))) continue; out.push([X, Z, (i ? .78 : .95) + .60 * R() * R(), R() * 6.283, kd]); } }
    return out;
  }
  // 腳印：和著色器的 dentH() 同一條算式
  dent(x, z) { const B = this.dentB; if (!B || Math.hypot(x - B.x, z - B.y) > B.z) return 0; let s = 0; for (let i = 0; i < this.dents.length; i++) { const D = this.dents[i]; if (D.w <= 0) continue; const X = x - D.x, Z = z - D.y; let r = Math.hypot(X, Z) / D.z; if (r <= 1.75 && r >= .4) { let R = 1 + .035 * Math.sin(x * 1.3 + z * .9) + .030 * Math.sin(z * 1.9 - x * 1.1); const A = this.dentA[i]; if (A > -8) { const s = Math.sin(A), c = Math.cos(A), t = Math.atan2(X * c + Z * s, X * s - Z * c); R += st(1.25, .75, Math.abs(t)) * (.05 + .15 * Math.cos(t * 9.24)); } r /= R; } if (r < 1.6) s += D.w * (.34 * st(.84, 1.02, r) * st(1.6, 1.06, r) - st(1.04, .62, r)); } return s; }
  macro(x, z) { return this.macro0(x, z) + this.dent(x, z); }
  macro0(x, z) { const u = (x + SIZE / 2) / CELL - .5, v = (z + SIZE / 2) / CELL - .5; if (u > 2 && v > 2 && u < N - 3 && v < N - 3) return sampleBS(this.h, N, u, v); return sampleBS(this.f, FAR_N, (x + FAR_SIZE / 2) / FAR_CELL - .5, (z + FAR_SIZE / 2) / FAR_CELL - .5); }
  det(x, z) { const n = DET_N, u = x / DET_SIZE * n - .5, v = z / DET_SIZE * n - .5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, m = n - 1, d = this.detail; const a = d[(j & m) * n + (i & m)], b = d[(j & m) * n + (i + 1 & m)], c = d[(j + 1 & m) * n + (i & m)], e = d[(j + 1 & m) * n + (i + 1 & m)]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy; }
  height(x, z) { return this.macro(x, z) + this.det(x, z); }
  normal(x, z, o = { x: 0, y: 1, z: 0 }, e = .5) { const a = (this.macro(x - e, z) - this.macro(x + e, z)) / (2 * e), b = (this.macro(x, z - e) - this.macro(x, z + e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); o.x = a * l; o.y = l; o.z = b * l; return o; }
  // {path 0..1, moist, grass, flower}
  coverAt(x, z, o = {}) { const M = this.coverN, u = (x + SIZE / 2) / SIZE * M - .5, v = (z + SIZE / 2) / SIZE * M - .5, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j, c = k => k < 0 ? 0 : k >= M ? M - 1 : k, C = this.cover; const g = ch => { const a = C[(c(j) * M + c(i)) * 4 + ch], b = C[(c(j) * M + c(i + 1)) * 4 + ch], d = C[(c(j + 1) * M + c(i)) * 4 + ch], e = C[(c(j + 1) * M + c(i + 1)) * 4 + ch]; return (a + (b - a) * fx + (d - a) * fy + (a - b - d + e) * fx * fy) / 255; }; o.pathDist = g(0) * 12; o.moist = g(1); o.grass = g(2); o.flower = g(3); return o; }
  // 水面高度，沒有水時回傳 -Infinity
  water(x, z) { const L = this.lake; let w = -Infinity; if (Math.hypot(x - L.x, z - L.z) < L.r + 150) w = L.level; const l = this.creekGrid.get(Math.floor(x / 16) + ',' + Math.floor(z / 16)); if (l) { const cr = this.world.creek; let bd = 1e9; for (const i of l) { const a = cr[i], b = cr[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t), hw = a[3] * 1.35; if (d < bd && d < hw) { bd = d; w = Math.max(w, a[2] + (b[2] - a[2]) * t); } } } return w; }
  obstacles(x, z, r, cb) { const a = Math.floor(x / 16), b = Math.floor(z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.obst.get((a + i) + ',' + (b + j)); if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.r + r) cb(o); } }
}
export async function loadTerrain(base = './world/') {
  const gz = async f => { const r = await fetch(base + f); let b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); return b; };
  const [height, far, cover, shore, world] = await Promise.all([gz('height.bin'), gz('far.bin'), gz('cover.bin'), gz('shore.bin'), fetch(base + 'world.json').then(r => r.json())]);
  return new TerrainData({ height, far, cover, shore, world });
}
