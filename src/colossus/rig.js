// 巨像的骨架與表面。每根骨頭帶一份自己座標裡的距離場；畫面網格、攀爬、碰撞都從同一份距離場來，誤差才會小。
// 不依賴瀏覽器，Node 測試直接用。座標：x 右、y 上、z 後（-z 朝前），單位公尺。
import * as THREE from 'three';
import { clamp, sat, lerp, smooth, gnoise } from '../core/noise.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAGS = { grass: 0, rock: 1, armor: 2, metal: 3, bar: 4, glow: 5, vine: 6, bark: 7 };
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c); // Math.hypot 在 V8 裡慢好幾倍，距離場每格要算上萬次
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// ---- 基本形狀 ----
export const cap = (a, b, ra, rb = ra) => { const ax = a.x, ay = a.y, az = a.z, dx = b.x - ax, dy = b.y - ay, dz = b.z - az, L = dx * dx + dy * dy + dz * dz || 1e-9; return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az, t = sat((px * dx + py * dy + pz * dz) / L), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t; return Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t); }; };
// 橢球：用梯度修正，表面附近接近真距離（單純縮放在扁的方向會差很多，攀爬會吸不住）
export const ell = (c, r) => (x, y, z) => { const a = (x - c.x) / r.x, b = (y - c.y) / r.y, d = (z - c.z) / r.z, k0 = Math.sqrt(a * a + b * b + d * d); if (k0 < 1e-4) return -Math.min(r.x, r.y, r.z); const k1 = hyp(a / r.x, b / r.y, d / r.z); return k0 * (k0 - 1) / k1; };
export const box = (c, h, r, q) => { const iq = q ? q.clone().invert() : null, v = V(); return (x, y, z) => { x -= c.x; y -= c.y; z -= c.z; if (iq) { v.set(x, y, z).applyQuaternion(iq); x = v.x; y = v.y; z = v.z; } const a = Math.abs(x) - h.x + r, b = Math.abs(y) - h.y + r, d = Math.abs(z) - h.z + r; return hyp(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; }; };
// 圓環：n 是環面的法線；sq 是截面沿法線方向的拉長倍率
export const tor = (c, n, R, r, sq = 1) => { const N = n.clone().normalize(), A = V(0, 1, 0); if (Math.abs(N.y) > .9) A.set(0, 0, -1); const e1 = A.addScaledVector(N, -A.dot(N)).normalize(), e2 = N.clone().cross(e1), g = (x, y, z) => { const px = x - c.x, py = y - c.y, pz = z - c.z, h = px * N.x + py * N.y + pz * N.z, e = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h)) - R; return (hyp(e, h / sq) - r) * Math.min(1, sq); }; g.u = (x, y, z) => { x -= c.x; y -= c.y; z -= c.z; return Math.atan2(x * e2.x + y * e2.y + z * e2.z, x * e1.x + y * e1.y + z * e1.z) * R; }; /* 沿桿子的弧長（接縫在底下），材質纏布條用 */ return g; };
// 圓柱（可收圓角）
export const cyl = (a, b, r, rd = .1) => { const D = b.clone().sub(a), L = D.length(), N = D.clone().normalize(); return (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, h = px * N.x + py * N.y + pz * N.z, e = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h)) - r + rd, f = Math.abs(h - L / 2) - L / 2 + rd; return hyp(Math.max(e, 0), Math.max(f, 0)) + Math.min(Math.max(e, f), 0) - rd; }; };
// 截頭圓錐：a 端半徑 ra、b 端半徑 rb
export const frus = (a, b, ra, rb, rd = .1) => { const D = b.clone().sub(a), L = D.length(), N = D.clone().normalize(), k = (rb - ra) / L, cs = 1 / hyp(1, k); return (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, h = px * N.x + py * N.y + pz * N.z, e = (Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h)) - ra - k * h) * cs + rd, f = Math.abs(h - L / 2) - L / 2 + rd; return hyp(Math.max(e, 0), Math.max(f, 0)) + Math.min(Math.max(e, f), 0) - rd; }; };
// 一截圓弧的梁：環心在 c，環面是 xy 平面；截面徑向半寬 a、厚度半寬 b；角度從 t0 到 t1（弧度）
export const arc = (c, R, a, b, t0, t1, rd = .1) => { const m = (t0 + t1) / 2, h = (t1 - t0) / 2; const g = (x, y, z) => { x -= c.x; y -= c.y; z -= c.z; let w = Math.atan2(y, x) - m; w = Math.atan2(Math.sin(w), Math.cos(w)); const r = hyp(x, y); let e, u = 0; if (Math.abs(w) < h) e = r - R; else { const k = m + (w < 0 ? -h : h), cs = Math.cos(k), sn = Math.sin(k); e = x * cs + y * sn - R; u = Math.abs(-x * sn + y * cs); } const p = Math.abs(e) - a + rd, q = Math.abs(z) - b + rd, v = u > 0 ? u + rd : -1; return hyp(Math.max(p, 0), Math.max(q, 0), Math.max(v, 0)) + Math.min(Math.max(p, q, v), 0) - rd; }; g.u = (x, y) => { const w = Math.atan2(y - c.y, x - c.x) - m; return Math.atan2(Math.sin(w), Math.cos(w)) * R; }; return g; };
export class Bone {
  constructor(name, parent, x = 0, y = 0, z = 0) { this.name = name; this.parent = parent; this.p = V(x, y, z); this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.pm = new THREE.Matrix4(); this.prims = this.act = []; this.c = V(); this.R = 0; this.free = false; /* free：世界座標由 IK 直接給 */ }
  add(f, tag, o = {}) { this.prims.push({ f, tag: TAGS[tag], k: o.k ?? .8, sub: !!o.sub, grip: o.grip ?? (tag === 'grass' || tag === 'bar' || tag === 'vine' || tag === 'bark' ? 1 : 0), pr: o.pr || 0 }); return this; }
  bounds(lo, hi) { this.lo = lo; this.hi = hi; this.c = lo.clone().add(hi).multiplyScalar(.5); this.R = hi.distanceTo(lo) / 2; return this; }
  // 以 (x,y,z) 為中心、半徑 r 之內會影響結果的零件。建網格時一小格算一次，設成 act；算完要設回 prims
  near(x, y, z, r) { let m = 1e9, k = 0; const E = this.prims.map(p => { const e = p.f(x, y, z); if (!p.sub) m = Math.min(m, e); k = Math.max(k, p.k); return e; }), lim = m + 2.1 * r + k + .6; return this.prims.filter((p, i) => p.sub || E[i] < lim); }
  sdf(x, y, z) { let d = 1e9; for (const p of this.act) { const e = p.f(x, y, z); d = p.sub ? -smin(-d, e, p.k) : d > 1e8 ? e : smin(d, e, p.k); } return d; }
  // 最靠近的那塊是什麼材料
  prim(x, y, z) { let b = null, m = 1e9; for (const p of this.act) { if (p.sub) continue; const e = p.f(x, y, z) - p.pr; if (e < m) { m = e; b = p; } } return b; }
}
const K = .4; // 骨頭之間的接縫圓滑量；最多讓表面往外鼓 10 公分
export class Rig {
  constructor() { this.bones = []; this.by = {}; this.o2 = {}; }
  bone(name, parent, x, y, z) { const b = new Bone(name, parent ? this.by[parent] : null, x, y, z); b.i = this.bones.length; this.bones.push(b); this.by[name] = b; return b; }
  // 由上而下算世界矩陣
  // 每次更新的最前面叫一次：記住上一格的矩陣，算表面速度用。IK 會先改 m，所以不能在 solve 裡記
  keep() { for (const b of this.bones) b.pm.copy(b.m); }
  solve() { for (const b of this.bones) { if (!b.free) { b.m.compose(b.p, b.q, ONE); if (b.parent) b.m.premultiply(b.parent.m); } b.inv.copy(b.m).invert(); } }
  // 世界座標到表面的距離；o.b 是最近的骨頭
  dist(x, y, z, o = null) {
    let d = 1e9, m = 1e9, w = null; for (const b of this.bones) {
      if (!b.prims.length || b.off) continue; const e = b.inv.elements, lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14];
      const out = hyp(lx - b.c.x, ly - b.c.y, lz - b.c.z) - b.R; if (out > m + K) continue; const f = out > 5 ? out : b.sdf(lx, ly, lz); if (f < m) { m = f; w = b; } d = d > 1e8 ? f : smin(d, f, K);
    } if (o) { o.b = w; o.d = d; } return d;
  }
  // 往外的單位法線（世界座標）
  normal(x, y, z, out = V(), e = .14) { out.set(this.dist(x + e, y, z) - this.dist(x - e, y, z), this.dist(x, y + e, z) - this.dist(x, y - e, z), this.dist(x, y, z + e) - this.dist(x, y, z - e)); const l = out.length(); return l > 1e-6 ? out.multiplyScalar(1 / l) : out.set(0, 1, 0); }
  // 把點拉到表面上；回傳剩下的誤差
  project(p, it = 4, n = V()) { let d = 0; for (let i = 0; i < it; i++) { d = this.dist(p.x, p.y, p.z); if (Math.abs(d) < .004) break; this.normal(p.x, p.y, p.z, n, .10); p.addScaledVector(n, -clamp(d, -1.2, 1.2)); } return Math.abs(this.dist(p.x, p.y, p.z)); }
  // 抓不抓得住：0..1。骨頭自己的 gripAt 可以再修（草的斑塊、裂縫）
  grip(p, o = this.o2) { this.dist(p.x, p.y, p.z, o); const b = o.b; if (!b) return 0; const l = p.clone().applyMatrix4(b.inv); return this.gripL(b, l.x, l.y, l.z); }
  gripL(b, x, y, z) { const q = b.prim(x, y, z); if (!q) return 0; const o = b._t ??= { tag: 0, grip: 0 }; o.tag = b.tagAt ? b.tagAt(x, y, z, q) : q.tag; o.grip = o.tag === q.tag ? q.grip : o.tag === TAGS.grass || o.tag === TAGS.vine ? 1 : o.tag === TAGS.rock ? .6 : 0; return b.gripAt ? b.gripAt(x, y, z, o) : o.grip; }
}
const ONE = V(1, 1, 1);
// 雙骨 IK：a 起點、c 終點、pole 膝蓋朝向；寫出上下兩段的世界矩陣（骨頭的 -y 朝下一節）
const _d = V(), _k = V(), _m = V(), _x = V(), _y = V(), _z = V();
export function leg2(a, c, l1, l2, pole, B1, B2) {
  _d.copy(c).sub(a); const L = clamp(_d.length(), Math.abs(l1 - l2) + .2, (l1 + l2) * .998); _d.normalize(); const cs = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); _k.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); _m.copy(a).addScaledVector(_d, l1 * cs).addScaledVector(_k, l1 * Math.sqrt(1 - cs * cs));
  const set = (B, o, e) => { _y.copy(o).sub(e).normalize(); _z.copy(_k).negate(); _x.crossVectors(_y, _z).normalize(); _z.crossVectors(_x, _y); B.m.makeBasis(_x, _y, _z).setPosition(o); }; set(B1, a, _m); set(B2, _m, c); return _m.clone();
}
// 斑塊雜訊（骨頭座標，三個平面平均），約 0..1
export const blot = (x, y, z, s, seed = 5) => .5 + .5 * clamp((gnoise(x / s + 3.1, y / s, seed) + gnoise(y / s, z / s + 7.7, seed + 1) + gnoise(z / s, x / s + 1.3, seed + 2)) * .85, -1, 1);
// 粗糙的石頭：表面附近加上不規則起伏與水平層理；離表面遠時不算，省時間
export const rough = (f, amp, s, seed = 3, led = 0) => (x, y, z) => { const d = f(x, y, z); if (d > 1.6 || d < -1.6) return d; const b = blot(x, y, z, s, seed) - .5; return (d - 2 * amp * b - led * Math.sin(y * 4.6 + b * 9)) * .88; };
export { clamp, sat, lerp, smooth, smin };
// 弱點挨一下就把閥合起來（shut），1.1 秒後又打開：牠痛的時候還有約 1.6 秒可以貪一下，或先抓穩等牠反擊。甩的時候停住不開，甩完那一刻剛好打開，不用再乾等
export const valves = (c, dt) => { const busy = c.shT > .8; for (const w of c.weak) if (w.shut > 0) { if (!busy) w.shut -= dt; if (w.shut <= 0) { w.shut = 0; w.opened = c.t; if (w.hp > 0) c.ev.push({ type: 'valve', k: 1 }); } } };
// 二階彈簧：狀態放在 o[k]，速度放在 o[k + 'v']；w 快慢、z 阻尼（小於 1 會晃過頭）
export const spr = (o, k, tgt, w, z, dt) => { const v = k + 'v', n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let i = 0; i < n; i++) { o[v] = (o[v] || 0) + ((tgt - o[k]) * w * w - 2 * z * w * (o[v] || 0)) * h; o[k] += o[v] * h; } return o[k]; };
