// 第一座：背著一座山丘慢慢走的巨像。四條柱腿、船肋般的龍骨、胸前伸出一圈承環當頭，環心懸著一顆感光核。
// 沒惹牠時只是沿著老路巡行；被打擾才抬腳踩、被攀上才抖。
import * as THREE from 'three';
import { Rig, V, cap, ell, box, tor, cyl, frus, arc, leg2, blot, rough, clamp, sat, lerp, smooth, TAGS, spr, valves } from './rig.js';
import { damp, rng } from '../core/noise.js';
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const L1 = 11.2, L2 = 11.8, ANK = 2.6, H0 = 23.5; // 大腿、小腿、腳踝高、站立時軀幹高
const HIPS = [[-10.5, -1, -10], [10.5, -1, -10], [-10.5, -1, 12], [10.5, -1, 12]]; // 左前 右前 左後 右後
const HOME = [[-12.5, -11.5], [12.5, -11.5], [-12.5, 13.5], [12.5, 13.5]], ORDER = [3, 1, 2, 0], PH = [.75, .25, .5, 0], SWING = .20, LEAD = .85; // LEAD：抬腳前幾秒開始把重心移開
// 二階彈簧：o[k] 往 tgt 走，w 是快慢、z 是阻尼（<1 會過頭再回來）。重的東西不能用一階的 damp，起步會太突然
// 草的斑塊：抓得住的地方。g 是疏密
const patch = (x, y, z, s, lo, seed) => smooth(lo, lo + .10, blot(x, y, z, s, seed));
// 山坡上露出岩層的地方：真的往外鼓、有層理，不只是換顏色
const TOES = [-.68, 0, .68];
const CRAG = (x, y, z) => y > 5 ? smooth(.655, .76, blot(x, y, z, 4.2, 31)) * smooth(5, 6.6, y) : 0, crag = f => (x, y, z) => { const d = f(x, y, z); if (d > 1.8 || d < -1.8) return d; const k = CRAG(x, y, z); return k > 0 ? (d - k * (.62 + .30 * (blot(x, y, z, 1.7, 33) - .5) * 2 + .10 * Math.sin(y * 5.2 + x * .7))) * .9 : d; };
export const FAN = [[0, -3.1, -11.7, 1], [0, -3.1, 13.7, -1]]; // 腹部前後的進氣扇：中心與朝向（1 朝前）
export const RUMP = { x: 1.6, y: 12.3, z: 16.5 }; // 後臀的閥
export const HALO = { x: .8, y: 7.6, z: 2.4, R: 19, yaw: .66 }; // 背上斷掉的環架
export class Hill extends Rig {
  constructor(data) {
    super(); this.data = data; this.kind = 'hill'; this.build(); this.ev = []; this.R = 1; this.t = 0; this.reset(0, 0, 0);
  }
  build() {
    // ---- 軀幹：上半是山丘，下半是龍骨 ----
    const B = this.bone('body', null).bounds(V(-19, -13.6, -25), V(19, 21, 26));
    B.add(crag(rough(ell(V(0, 4, 1), V(13.5, 9.5, 18)), .55, 5.5, 11)), 'grass', { k: 2 }).add(crag(rough(ell(V(2.5, 10, 6), V(8.5, 8.2, 9)), .35, 4.5, 21)), 'grass', { k: 5 }).add(ell(V(-3, 8, -6), V(7, 6, 7)), 'grass', { k: 4 });
    // 露出來的岩盤：打破圓滑的輪廓
    for (const [x, y, z, a, b, c, ry, rz] of [[-7.6, 11.2, -4.6, 3.4, 1.5, 2.6, .5, .22], [9.6, 9.2, -5.4, 2.8, 1.9, 3.2, -.4, -.3], [8.6, 12.8, 12.4, 2.6, 1.6, 2.2, .9, -.2], [-9.4, 7.6, 13.6, 3.0, 2.0, 2.6, .2, .3], [1.0, 9.6, -13.6, 3.4, 1.5, 2.2, .1, .1], [-3.2, 15.6, 10.4, 1.9, 1.5, 1.7, .7, .3]]) B.add(rough(box(V(x, y, z), V(a, b, c), .5, new THREE.Quaternion().setFromEuler(new THREE.Euler(.12, ry, rz))), .28, 2.1, 5, .07), 'rock', { k: .9 });
    B.add(ell(V(0, 2.2, 1), V(16.6, 1.9, 20.5)), 'grass', { k: 1.6 }); // 山腳一圈平台，可以走、可以休息
    B.add(ell(V(0, -3, 1), V(10, 7.5, 16.5)), 'metal', { k: 1.2 });
    for (const z of [-11, -4.5, 2, 8.5, 14.5]) { const w = Math.sqrt(1 - ((z - 1) / 19) ** 2); B.add(tor(V(0, -2, z), V(0, 0, 1), 10.4 * w, .75, 1.5), 'armor', { k: .3, pr: .35 }); }
    B.add(cyl(V(0, -9.7, -12.2), V(0, -9.3, 14.6), .95, .25), 'metal', { k: .4 }); for (const z of [-12, -7.6, -1.2, 5.2, 11.6]) B.add(tor(V(0, -9.5, z), V(0, 0, 1), 1.0, .22, 1.8), 'metal', { k: .15 });
    // 船殼的前後兩端切平、挖深，裡面是慢慢轉的進氣扇
    for (const [x, y, z, s] of FAN) { B.add(cyl(V(x, y, z), V(x, y, z - s * 9), 5.9, .2), 'metal', { sub: 1, k: .25 }).add(cyl(V(x, y, z + s * 2.6), V(x, y, z - s * 3), 4.15, .2), 'metal', { sub: 1, k: .2 }).add(tor(V(x, y, z - s * .15), V(0, 0, 1), 4.62, .46, 1.3), 'armor', { k: .15, pr: .1 }).add(tor(V(x, y, z - s * .05), V(0, 0, 1), 5.55, .30, 1.2), 'metal', { k: .2 }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .52, d = V(Math.cos(a), Math.sin(a), 0); B.add(cap(V(x, y, z + s * 1.75).addScaledVector(d, .4), V(x, y, z + s * 1.75).addScaledVector(d, 4.5), .26, .34), 'metal', { k: .3 }); } }
    B.add(cyl(V(2.5, 17.4, 6), V(2.5, 18.7, 6), 1.5, .2), 'metal', { k: .3, pr: .3 }); // 山頂的閥座：弱點一
    B.add(cyl(V(RUMP.x, RUMP.y - 3.4, RUMP.z), V(RUMP.x, RUMP.y, RUMP.z), 1.7, .2), 'metal', { k: .3, pr: .3 }); // 後臀的閥座：弱點二，從山頂往尾巴走下去
    for (const [x, y, z] of HIPS) B.add(ell(V(x * .92, y + .2, z), V(3.9, 4.2, 4.2)), 'armor', { k: .8 });
    // 髖關節外側垂下的藤：從大腿通到平台
    for (const [x, , z] of HIPS) { const s = Math.sign(x), f = z < 0 ? -1 : 1; B.add(rough(ell(V(s * 11.9, -1.4, z + f * 1.2), V(3.3, 4.9, 4.1)), .24, 3.6, 81 + (s > 0) + (f > 0) * 2), 'vine', { k: .7, pr: .3 }); }
    B.tagAt = (x, y, z, p) => p.tag === TAGS.grass && CRAG(x, y, z) > .30 && blot(x, y, z, 1.1, 34) < .70 ? TAGS.rock : p.tag;
    B.gripAt = (x, y, z, p) => { if (p.tag === TAGS.vine) return 1; if (p.tag === TAGS.rock) return .6; if (p.tag !== TAGS.grass) return 0; return y < 1 ? .2 : 1; };
    for (const [i, [x, y, z, q]] of FAN.entries()) { const f = this.bone('fan' + i, 'body', x, y, z + q * .9).bounds(V(-4, -4, -1.2), V(4, 4, 1.2)); f.add(cyl(V(0, 0, -.55), V(0, 0, .55), 1.15, .2), 'metal', { k: .1 }).add(ell(V(0, 0, -q * .55), V(.9, .9, .5)), 'armor', { k: .15 }); f.gripAt = () => 0; }
    // ---- 背上斷掉的環架：和天上那些島同一種環，掉下來時斷在牠背上，山是後來長出來的 ----
    const A = this.bone('halo', 'body', HALO.x, HALO.y, HALO.z).bounds(V(-21, -9.5, -1.8), V(21, 21, 1.8)), hc = V(0, 0, 0), HR = HALO.R; A.q.setFromAxisAngle(V(0, 1, 0), HALO.yaw);
    A.add(arc(hc, HR, .42, .55, 1.02, 3.42, .12), 'metal', { k: .1 }).add(arc(hc, HR, .42, .55, -.42, .44, .12), 'metal', { k: .1 }); for (const [t0, t1] of [[2.62, 3.42], [1.86, 2.50], [1.30, 1.74], [-.42, .10]]) A.add(arc(hc, HR, .98, 1.30, t0, t1, .22), 'armor', { k: .06 });
    for (const t of [2.56, 1.80, 1.24]) A.add(arc(hc, HR, 1.14, 1.48, t - .018, t + .018, .1), 'metal', { k: .06 }); A.add(arc(hc, HR + 1.08, .20, .32, 1.24, 3.42, .1), 'bar', { k: .1, pr: .05 });
    A.tagAt = (x, y, z, p) => { const r = Math.hypot(x, y); return p.tag === TAGS.armor && (r > HR + .5 && blot(x, y, z, 2.6, 71) > .50 || y < 6 && blot(x, y, z, 2.2, 72) > .52) ? TAGS.grass : p.tag; }; A.gripAt = (x, y, z, p) => p.tag === TAGS.grass || p.tag === TAGS.bar || p.tag === TAGS.vine ? 1 : 0;
    // ---- 頸與承環 ----
    // 頸往上拱起，承環像提燈一樣垂在頸尖下面
    const N = this.bone('neck', 'body', 0, 3.5, -16).bounds(V(-3.6, -4, -14), V(3.6, 9.6, 6));
    N.add(rough(box(V(0, 5.35, -.2), V(2.2, .9, 3.6), .7, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -.56)), .22, 2.4, 9), 'grass', { k: 1.2 }); // 頸根的草坡：從山丘前緣走下來的路
    const a = V(0, 0, 4), b = V(0, 4.2, -4.5), c = V(0, 4.6, -11.5); N.add(cap(a, b, 2.7, 2.1), 'grass', { k: .5, pr: .1 }).add(cap(b, c, 2.1, 1.6), 'grass', { k: .9, pr: .1 }).add(cap(V(0, -1.5, 4), V(0, 2.8, -4.4), 2.0, 1.6), 'armor', { k: .3 }).add(cap(V(0, 2.8, -4.4), V(0, 3.4, -11.6), 1.6, 1.2), 'armor', { k: .3 });
    for (let i = 0; i < 6; i++) { const t = i / 5.5, q = t < .5 ? a.clone().lerp(b, t * 2) : b.clone().lerp(c, t * 2 - 1), d = t < .5 ? b.clone().sub(a) : c.clone().sub(b); N.add(tor(q, d, lerp(2.72, 1.72, t), .24, 1.5), 'bar', { k: .15 }); }
    const H = this.bone('ring', 'neck', 0, 4.4, -12.2).bounds(V(-7.4, -14, -3.4), V(7.4, 2.6, 3.4)), c0 = V(0, -6.4, 0), nz = V(0, 0, 1);
    H.add(tor(c0, nz, 5.6, 1.05, 1.5), 'armor', { k: .3 }).add(tor(c0, nz, 6.55, .32, 2.4), 'bar', { k: .2, pr: .05 }).add(tor(c0, nz, 4.6, .28, 1.2), 'metal', { k: .2 }).add(ell(V(0, .1, 0), V(2.4, 1.5, 2.2)), 'grass', { k: .6, pr: .3 }).add(cyl(V(0, .9, 0), V(0, 1.62, 0), 1.15, .15), 'metal', { k: .3, pr: .3 }); // 頸尖的草丘：弱點二在這裡
    H.add(cap(V(0, -11.4, .6), V(0, -8.4, 1.0), .3), 'metal', { k: .2 }).add(cap(V(-4.6, -6.4, .6), V(-1.4, -6.4, 1.0), .3), 'metal', { k: .2 }).add(cap(V(4.6, -6.4, .6), V(1.4, -6.4, 1.0), .3), 'metal', { k: .2 });
    const E = this.bone('eye', 'ring', 0, -6.4, .6).bounds(V(-2, -2, -2.4), V(2, 2, 2)); E.add(ell(V(0, 0, .1), V(1.75, 1.75, 1.3)), 'metal', { k: .2 }).add(tor(V(0, 0, -.95), V(0, 0, 1), 1.52, .2, 1.6), 'armor', { k: .1 }).add(ell(V(0, 0, -.75), V(1.36, 1.36, .62)), 'glow', { k: .05, pr: .06 });
    // ---- 腿 ----
    this.legs = HIPS.map((h, i) => {
      const s = Math.sign(h[0]), n = 'abcd'[i], T = this.bone('thigh' + n, 'body').bounds(V(-4.2, -15, -4.2), V(4.2, 3.5, 4.4)); T.free = true;
      T.add(cap(V(0, 0, 0), V(0, -L1, 0), 2.9, 2.2), 'armor', { k: .5 }).add(cap(V(s * 1.0, -1.2, -1.0), V(s * .7, -L1 + .4, -.75), 2.35, 1.75), 'vine', { k: .5, pr: .45 }); for (const y of [-3.4, -7.0]) T.add(tor(V(0, y, 0), V(0, 1, 0), 2.75, .3, 1.8), 'metal', { k: .2 });
      T.gripAt = (x, y, z, p) => p.tag === TAGS.vine ? 1 : 0;
      const S = this.bone('shin' + n, 'body').bounds(V(-3.6, -L2 - 1.8, -3.6), V(3.6, 2.4, 3.6)); S.free = true;
      S.add(cap(V(0, 0, 0), V(0, -L2, 0), 1.9, 1.9), 'metal', { k: .4 }).add(rough(frus(V(0, -L2 - .6, 0), V(0, -2.2, 0), 2.75, 2.15, .5), .34, 2.3, 7 + i, .10), 'rock', { k: .5, pr: .2 });
      for (let j = 0; j < 4; j++) { const a = j * 1.9 + i * 1.3, y = -3.6 - j * 2.1; S.add(rough(box(V(Math.cos(a) * 1.9, y, Math.sin(a) * 1.9), V(.95, .8, .95), .3, new THREE.Quaternion().setFromEuler(new THREE.Euler(.2 * j, a, .25))), .18, 1.4, 9 + j, .05), 'rock', { k: .5, pr: .2 }); }
      S.tagAt = (x, y, z, p) => p.tag === TAGS.rock && blot(x, y * .55, z, 2.6, 40 + i) > .43 ? TAGS.grass : p.tag;
      S.gripAt = (x, y, z, p) => p.tag === TAGS.grass ? 1 : p.tag === TAGS.rock ? .6 : 0;
      // 膝：獨立保持水平的圓盤，是第一個休息處；底下一圈往外張的根鬚，從哪一面爬上來都會到盤緣
      const N2 = this.bone('knee' + n, 'body').bounds(V(-4.8, -5.8, -4.8), V(4.8, 2.6, 4.8)); N2.free = true;
      N2.add(ell(V(0, 0, 0), V(2.6, 2.4, 2.6)), 'metal', { k: .3 }).add(rough(frus(V(0, -5.6, 0), V(0, -.35, 0), 2.35, 4.45, .3), .24, 3.6, 61 + i), 'vine', { k: .6 }).add(cyl(V(0, -.8, 0), V(0, -.1, 0), 4.2, .25), 'armor', { k: .2 }).add(cyl(V(0, -.5, 0), V(0, .0, 0), 3.75, .2), 'grass', { k: .3 }).add(tor(V(0, -.42, 0), V(0, 1, 0), 4.35, .2, 1.4), 'bar', { k: .15, pr: .1 });
      N2.gripAt = (x, y, z, p) => p.tag === TAGS.bar || p.tag === TAGS.vine || p.tag === TAGS.grass ? 1 : 0;
      const F = this.bone('foot' + n, 'body').bounds(V(-5.6, -.2 - ANK, -7), V(5.4, 2, 5.4)); F.free = true;
      F.add(rough(cyl(V(0, -ANK, 0), V(0, -.5, 0), 4.1, .7), .22, 2.2, 13 + i, .06), 'rock', { k: .8 }).add(rough(ell(V(0, -.7, 0), V(3.5, 1.5, 3.5)), .2, 2, 17 + i), 'rock', { k: .8, pr: .1 });
      F.tagAt = (x, y, z, p) => p.tag === TAGS.rock && y > -1.3 && blot(x, y, z, 2.2, 50 + i) > .46 || p.tag === TAGS.armor && y > -ANK + 1.86 && Math.hypot(x, z) > 4.3 && blot(x, y, z, 1.3, 58 + i) > .34 ? TAGS.grass : p.tag; /* 三根往前伸的腳趾：瓷甲包頭、金屬指節，趾背積了土長草 */for (const a of TOES) { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -a), P = (r, y) => V(Math.sin(a) * r, -ANK + y, -Math.cos(a) * r); F.add(box(P(4.75, .98), V(1.18, 1.02, 1.75), .62, q), 'armor', { k: .18, pr: .06 }).add(box(P(4.15, 1.05), V(1.30, 1.14, .24), .2, q), 'metal', { k: .12, pr: .1 }).add(box(P(5.35, 1.0), V(1.24, 1.07, .13), .12, q), 'metal', { k: .08, pr: .1 }); /* 一條粗根翻過趾尖垂到地上：從正前方跑過來就抓這裡 */const o = a + (a > .1 ? -.05 : .06), W = (r, y) => V(Math.sin(o) * r, -ANK + y, -Math.cos(o) * r); F.add(cap(W(3.9, 1.95), W(5.82, 1.80), .47, .42), 'vine', { k: .22, pr: .2 }).add(cap(W(5.82, 1.80), W(6.42, .5), .42, .33), 'vine', { k: .2, pr: .2 }); }
      // 垂到地面的根鬚：趾縫、兩側、腳跟都有，從哪邊跑過來都有得抓
      for (const a of [-.34, .34, -1.45, 1.45, 2.4, -2.4, Math.PI]) { const d = V(Math.sin(a), 0, -Math.cos(a)), r = Math.abs(a) < .5 ? 4.75 : 4.3; F.add(cap(d.clone().multiplyScalar(3.2).setY(-.5), d.clone().multiplyScalar(r).setY(-2.3), .75, .55), 'vine', { k: .5, pr: .35 }); }
      F.gripAt = (x, y, z, p) => p.tag === TAGS.grass || p.tag === TAGS.vine ? 1 : p.tag === TAGS.rock ? .8 : 0; // 腳踝周圍都抓得到，從哪邊跑過來都行
      return { T, S, F, N: N2, s, i, hip: V(...h), pos: V(), q: new THREE.Quaternion(), from: V(), to: V(), fq: new THREE.Quaternion(), tq: new THREE.Quaternion(), sw: -1, dur: 2, lift: 5, kn: V() };
    });
    // 弱點：骨頭座標的位置、法線；done 後熄滅
    this.weak = [{ b: this.by.body, p: V(2.5, 18.7, 6), n: V(0, 1, 0), hp: 1, r: 1.5 }, { b: this.by.body, p: V(RUMP.x, RUMP.y, RUMP.z), n: V(0, 1, 0), hp: 1, r: 1.5 }, { b: this.by.ring, p: V(0, 1.6, 0), n: V(0, 1, 0), hp: 1, r: 1.2 }];
  }
  // 身上的東西。骨頭座標；K 是硬件盒，hit 找表面
  deco(Kit, hit) {
    const B = this.by.body, trees = [], T = (x, z, s, v, r = 0) => { const h = hit(B, V(x, 24, z), V(0, -1, 0)); if (h) trees.push({ p: h.p.addScaledVector(h.n, -.25), n: h.n, s, v, r }); };
    T(-4.6, 9.0, 1.05, 0, 1); T(6.8, 1.6, .74, 1, 2); T(-6.4, -8.2, .80, 2, 4); T(-9.4, 3.6, .55, 1, .6); T(5.2, 13.6, .62, 2, 3); T(9.8, -8.6, .52, 0, 5); T(2.4, -9.6, .5, 1, 1.5);
    for (const [x, z, s] of [[-13.4, -4, 1.1], [13.6, 6, 1.2], [-12.8, 11, .95], [12.9, -11, 1.0], [8, 7.2, 1.1], [-6.8, 13.6, 1.2], [-1.6, -8.4, .9], [4.8, -5, 1.0], [-8.2, -1.4, .8]]) T(x, z, s, 10 + (trees.length & 1), x);
    const k = new Kit(), out = (z, a) => { const d = V(Math.cos(a), Math.sin(a), 0); return hit(B, d.clone().multiplyScalar(17).add(V(0, -3, z)), d.clone().negate()); };
    // 船殼兩側的舷窗與螺栓
    for (const s of [0, 1]) for (let i = 0; i < 24; i++) { const z = -12.4 + i * 1.13; for (const [a, w, h] of [[-.42, .20, .30], [-.60, .16, .16]]) { if (((i * 7 + (a < -.5 ? 3 : 0)) % 5) < 2) continue; const o = out(z, s ? Math.PI - a : a); if (o && B.prim(o.p.x, o.p.y, o.p.z)?.tag === TAGS.metal) k.win(o.p, o.n, w, h, (i * 13 + s * 5) % 7 < 4); } }
    for (const z of [-11, -4.5, 2, 8.5, 14.5]) for (let i = 0; i < 26; i++) { const a = -Math.PI * (.06 + .88 * i / 25), o = out(z, a); if (o && B.prim(o.p.x, o.p.y, o.p.z)?.tag === TAGS.armor) for (const e of [-.55, .55]) { const q = out(z + e, a); if (q) k.bolt(q.p, q.n, .10, 'armor'); } }
    // 沿腹部的管線、吊鏈與下降艙口
    for (const [x, r] of [[-3.4, .16], [-2.9, .09], [3.2, .2]]) { const P = []; for (let z = -12; z <= 14; z += 1.3) { const h = hit(B, V(x, -16, z), V(0, 1, 0)); if (h) P.push(h.p.addScaledVector(h.n, r + .1)); } if (P.length > 3) k.tube(P, r); }
    for (const a of [-.62, -1.02, -2.12, -2.52]) { let P = []; const end = () => { if (P.length > 2) k.tube(P, .17, 'metal', 6); P = []; }; for (let z = -13; z <= 15.4; z += .55) { const o = out(z, a), t = o && B.prim(o.p.x, o.p.y, o.p.z)?.tag; if (t === TAGS.metal) P.push(o.p.addScaledVector(o.n, .05)); else end(); } end(); } // 縱樑：一段段接在肋與肋之間
    for (const [z, a, w, h] of [[-7.8, -1.92, .95, .72], [-1.2, -1.22, 1.2, .85], [5.3, -1.9, .85, .85], [5.2, -1.18, .7, .5], [11.6, -1.3, .9, .7]]) { const o = out(z, a); if (!o) continue; const X = V(0, 0, 1).addScaledVector(o.n, -o.n.z).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, o.n.clone().cross(X), o.n)), at = (x, y, d) => V(x, y, d).applyQuaternion(q).add(o.p); k.box(at(0, 0, .02), V(w, h, .07), q, 'metal'); for (const [x, y, u, v] of [[0, h, w + .09, .09], [0, -h, w + .09, .09], [w, 0, .09, h], [-w, 0, .09, h]]) k.box(at(x, y, .06), V(u, v, .11), q, 'armor'); for (const x of [-1, 1]) for (const y of [-1, 0, 1]) k.bolt(at(x * (w - .17), y * (h - .17), .09), o.n, .06); k.tube([at(-.26, -.1, .1), at(-.26, -.1, .24), at(.26, -.1, .24), at(.26, -.1, .1)], .035, 'metal', 6); }
    for (const [x, z, l] of [[-5.5, -7.6, 5.5], [5.2, -1.4, 7.5], [-4.6, 5.4, 4.2], [4.4, 11.4, 6.4], [0, -13, 3.2]]) { const h = hit(B, V(x, -16, z), V(0, 1, 0)); if (h) { k.tube([h.p, h.p.clone().add(V(0, -l, 0))], .045, 'metal', 5); k.lamp(h.p.clone().add(V(0, -l, 0)), .30); } }
    { const a = out(-1.2, -.30), b = out(-1.2, -1.15); if (a && b) k.ladder(b.p.clone().addScaledVector(b.n, .3), a.p.clone().addScaledVector(a.n, .3), a.n); }
    // 山上露出來的舊天線與欄杆
    { const h = hit(B, V(-5.8, 24, 5.6), V(0, -1, 0)); if (h) { const p = h.p; k.tube([p.clone().add(V(0, -.6, 0)), p.clone().add(V(.25, 4.2, .1))], .07, 'metal', 6); for (const y of [2.2, 3, 3.7]) k.tube([p.clone().add(V(-.7, y, 0)), p.clone().add(V(1.0, y + .05, 0))], .03, 'metal', 5); } }
    // 進氣扇：葉片、艙內一圈燈、外框的螺栓
    const fans = FAN.map(([x, y, z, q], fi) => { const f = new Kit(), N = 11; for (let i = 0; i < N; i++) { const a = i / N * TAU, d = V(Math.cos(a), Math.sin(a), 0), t = V(-d.y, d.x, 0), m = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, t, V(0, 0, 1))).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .62 * q)); if (i === 4 + fi * 3) { f.box(d.clone().multiplyScalar(1.7), V(.75, .40, .05), m, 'metal'); continue; } /* 有一片斷了 */ f.blade(d, 1.0, 3.98, (1.05) * q, .42 * q, i % 3 !== 1 ? 'armor' : 'metal'); f.disc(d.clone().multiplyScalar(1.12).add(V(0, 0, 0)), Qd(d), .24, .22, 10, 'metal'); }
      for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; f.bolt(V(Math.cos(a) * 1.0, Math.sin(a) * 1.0, -q * .55), V(0, 0, -q), .075); } f.disc(V(0, 0, -q * 1.02), Qd(V(0, 0, -q)), .30, .10, 12, 'metal');
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = V(Math.cos(a), Math.sin(a), 0), c = V(x, y, z); k.bolt(c.clone().addScaledVector(d, 5.0).add(V(0, 0, -q * .52)), V(0, 0, -q), .10); if (i % 3 === 0 && i % 5 !== 0) k.win(c.clone().addScaledVector(d, 3.1).add(V(0, 0, q * 2.52)), V(0, 0, -q), .16, .26, i % 2 === 0); if (i % 4 === 0) k.box(c.clone().addScaledVector(d, 5.1).add(V(0, 0, -q * .35)), V(.34, .34, .32), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a), 'metal'); }
      return f; });
    // 環架：夾箍、窗、露出來的格子梁、斷口垂下的纜線
    const hl = new Kit(), HP = (t, r = 0, z = 0) => V(Math.cos(t) * (HALO.R + r), Math.sin(t) * (HALO.R + r), z), HQ = t => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), t); for (let t = 1.06; t < 3.3; t += .062) { const j = Math.round(t / .062), bare = t > 1.74 && t < 1.86 || t > 2.50 && t < 2.62 || t < 1.30; if (bare) { for (const z of [-1, 1]) hl.tube([HP(t, -.80, z * .86), HP(t + .062, .80, z * .86)], .06, 'metal', 5), hl.tube([HP(t, .80, z * .86), HP(t + .062, .80, z * .86)], .07, 'metal', 5), hl.tube([HP(t, -.80, z * .86), HP(t + .062, -.80, z * .86)], .07, 'metal', 5); } else { for (const z of [-1, 1]) { if (j % 3 === 0) hl.win(HP(t, .05, z * 1.31), V(0, 0, z), .13, .24, (j * 7 + (z > 0 ? 2 : 0)) % 5 < 2); for (const e of [-.62, .62]) hl.bolt(HP(t, e, z * 1.31), V(0, 0, z), .075); } if (j % 7 === 0) hl.box(HP(t), V(1.14, .16, 1.46), HQ(t), 'metal'); } }
    for (let t = .10; t < .36; t += .058) for (const z of [-1, 1]) { hl.tube([HP(t, -.86, z * .95), HP(t + .058, .86, z * .95)], .06, 'metal', 5); hl.tube([HP(t, .86, z * .95), HP(t + .058, .86, z * .95)], .08, 'metal', 5); if (t < .28 || z > 0) hl.tube([HP(t, -.86, z * .95), HP(t + .058, -.86 - (t > .28 ? .5 : 0), z * .95)], .08, 'metal', 5); }
    for (const z of [-.6, .5]) hl.tube([HP(.42, .2, z), HP(.47, .5, z * 1.6), HP(.50, 1.2, z * 2.4)], .06, 'metal', 5); hl.win(HP(.02, .05, -1.31), V(0, 0, -1), .13, .24, true); hl.win(HP(-.06, .05, -1.31), V(0, 0, -1), .13, .24, false);
    for (const [t, l, z] of [[1.03, 5.2, -.3], [1.05, 3.1, .3], [1.12, 7.4, .1], [1.80, 4.4, .7], [2.55, 3.0, -.7], [.23, 2.2, .2]]) { const p = HP(t, -.4, z); hl.tube([p, p.clone().add(V(.10, -l * .5, .05)), p.clone().add(V(0, -l, 0))], .05, 'metal', 5); if (l > 4) hl.lamp(p.clone().add(V(0, -l, 0)), .26); }
    // 承環：外緣一段段的夾箍、螺栓、小窗
    k.valve(V(2.5, 18.7, 6), 1.28); k.valve(V(RUMP.x, RUMP.y, RUMP.z), 1.38);
    const r = new Kit(), c = V(0, -6.4, 0); r.valve(V(0, 1.6, 0), .98); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + .13, d = V(Math.cos(a), Math.sin(a), 0), t = V(-d.y, d.x, 0), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, d, V(0, 0, 1).multiplyScalar(t.clone().cross(d).z > 0 ? 1 : -1))); if (i % 3 === 0) { for (const s of [-1, 1]) r.box(c.clone().addScaledVector(d, 5.6).add(V(0, 0, s * 1.50)), V(.42, .95, .16), q, 'metal'); r.box(c.clone().addScaledVector(d, 4.55), V(.36, .14, 1.0), q, 'metal'); } else { const p = c.clone().addScaledVector(d, 5.6).add(V(0, 0, -1.56)); r.win(p, V(0, 0, -1), .13, .22, i % 4 !== 1); } for (const s of [-1, 1]) for (const e of [4.95, 6.2]) r.bolt(c.clone().addScaledVector(d, e).add(V(0, 0, s * 1.28)), V(0, 0, s), .085, 'armor'); }
    r.chain(V(-3.4, -2.2, .9), V(3.4, -2.2, .9), 1.7, .05); r.chain(V(-4.9, -9.0, .8), V(-.6, -8.2, 1.0), 1.0, .045); r.chain(V(4.6, -9.6, .8), V(.6, -8.2, 1.0), 1.3, .045); for (const x of [-2.4, .9, 3.2]) { r.tube([V(x, -11.7 + Math.abs(x) * .4, .2), V(x, -13.6 - x * .2, .2)], .035, 'metal', 5); r.lamp(V(x, -13.6 - x * .2, .2), .20); }
    // 大腿：兩側的油壓桿、箍上的螺栓、一扇檢修門
    const kits = { body: k, ring: r, halo: hl, fan0: fans[0], fan1: fans[1] }; for (const L of this.legs) { const n = 'abcd'[L.i], t = new Kit(); for (const z of [-1, 1]) { t.tube([V(-L.s * 2.75, -.6, z * 1.5), V(-L.s * 2.5, -5.6, z * 1.35)], .30, 'metal', 10); t.tube([V(-L.s * 2.52, -5.4, z * 1.36), V(-L.s * 2.25, -10.4, z * 1.2)], .17, 'bar', 9); } for (const y of [-3.4, -7.0]) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, d = V(Math.cos(a), 0, Math.sin(a)); t.bolt(d.clone().multiplyScalar(3.03).setY(y), d, .10); } const dr = V(-L.s * .3, 0, 1).normalize(), h = hit(this.by['thigh' + n], dr.clone().multiplyScalar(6).setY(-5.2), dr.clone().negate()); if (h) { t.box(h.p.clone().addScaledVector(h.n, .02), V(.42, .85, .07), Qd(h.n), 'metal'); t.win(h.p.clone().addScaledVector(h.n, .08).add(V(0, .35, 0)), h.n, .14, .14, L.i % 2 === 0); } kits['thigh' + n] = t;
      // 膝盤底下與腳背：一條條看得出粗細的藤根，超過下緣就垂著，邊緣參差
      const R = rng(910 + L.i), kn = new Kit(), kb = this.by['knee' + n]; for (let i = 0; i < 34; i++) kn.root(kb, (i + R() * .8) / 34 * TAU, -.9 - R() * R() * 3, -5.5, .3 + 2.3 * R() * R(), .045 + .075 * R() * R(), R); for (let i = 0; i < 44; i++) kn.root(kb, (i + R()) / 44 * TAU, -4.4 - R() * .5, -5.5, .25 + 1.5 * R() * R(), .018 + .035 * R(), R); kits['knee' + n] = kn;
      for (let i = 0; i < 26; i++) t.root(this.by['thigh' + n], (i + R() * .8) / 26 * TAU, -1.6 - R() * 3, -11, .2 + 1.2 * R() * R(), .04 + .07 * R() * R(), R);
      { const [hx, , hz] = HIPS[L.i], c = V(Math.sign(hx) * 11.9, 0, hz + (hz < 0 ? -1.2 : 1.2)); for (let i = 0; i < 34; i++) k.root(B, (i + R() * .8) / 34 * TAU, 1.4 - R() * 2.2, -6, .4 + 2.2 * R() * R(), .05 + .09 * R() * R(), R, .5, c); } // 髖外側那團藤：根鬚往下垂到大腿
      const ft = new Kit(), fb = this.by['foot' + n]; for (let i = 0; i < 40; i++) ft.root(fb, (i + R() * .8) / 40 * TAU, -.7 - R() * .5, -2.9, 0, .05 + .08 * R() * R(), R, .8); kits['foot' + n] = ft;
      // 小腿：岩面上露出來的舊管線、管夾與一段給人爬的梯子（看得出大小，也說明這條腿原本是機器）
      const sh = new Kit(), sb = this.by['shin' + n], bare = j => { let c = 0; for (let y = -4; y > -11; y -= .8) { const d = V(Math.cos(j), 0, Math.sin(j)), h = hit(sb, d.clone().multiplyScalar(7).setY(y), d.clone().negate()); if (h && sb.tagAt(h.p.x, h.p.y, h.p.z, sb.prim(h.p.x, h.p.y, h.p.z)) === TAGS.rock) c++; } return c; }, az = Array.from({ length: 20 }, (_, j) => j / 20 * TAU).sort((a, b) => bare(b) - bare(a)), a0 = az[0], a1 = az.find(a => Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) > .8) ?? a0 + 2;
      for (const [da, r, y0, y1] of [[-.10, .12, -2.4, -11.6], [.02, .085, -2.4, -9.4], [.11, .06, -3.4, -11.9]]) { const P = sh.run(sb, a0 + da, y0, y1, -r * .35); if (P.length > 3) sh.tube(P.map(q => q.p), r, 'metal', 8); if (da < 0) for (let i = 3; i < P.length; i += 5) sh.box(P[i].p.clone().addScaledVector(V(-Math.sin(a0), 0, Math.cos(a0)), .20), V(.44, .06, .115), Qd(V(Math.cos(a0), 0, Math.sin(a0))), 'metal'); }
      { const P = sh.run(sb, a1, -4.6 - L.i * .5, -9.6, .03, .32), t = V(-Math.sin(a1), 0, Math.cos(a1)), S = k => P.map(q => q.p.clone().addScaledVector(t, k * .23)); if (P.length > 5) { for (const k of [-1, 1]) sh.tube(S(k), .032, 'metal', 6); P.forEach((q, i) => { if (i % 7 !== 4) sh.tube([q.p.clone().addScaledVector(t, -.23), q.p.clone().addScaledVector(t, .23)], .022, 'metal', 5); }); } } kits['shin' + n] = sh; }
    return { trees, kits };
  }
  reset(x, z, yaw) {
    Object.assign(this, { x, z, yaw, home: { x, z, r: 46, a: 0 }, phase: 0, st: 'patrol', stT: 0, spd: 0, turn: 0, by_: null, dy: 0, dyv: 0, rx: 0, rxv: 0, rz: 0, rzv: 0, sx: 0, sz: 0, look: 0, lookP: 0, eye: { r: .75, g: .92, b: 1, k: 1 }, shake: 0, shT: 0, shN: 0, warn: 0, tired: 0, anger: 0, due: 0, shNext: 5, cool: 3, breath: 0, stomp: null, dead: 0, dieT: 0, grabT: 0, hurtT: 0, knee: 0, settle: 0, sxv: 0, szv: 0, kneev: 0, ow: 9, owS: 1, ptr: 0, ptrv: 0, rear: 0, rearv: 0, slam: 0, slamv: 0, bob: 0, bobv: 0, fat: 0, curio: 0, curiov: 0 });
    this.fallS = this.dieY = this.off = undefined; for (const w of this.weak) { w.hp = 1; w.shut = 0; } this.legs.forEach((L, i) => { L.d0 = null; const h = this.homeOf(i); this.plant(L, h.x, h.z); L.pos.copy(L.to); L.q.copy(L.tq); L.sw = -1; L.w = 1; L.fresh = 9; }); this.ev.length = 0; this.base = this.legs.reduce((a, L) => a + L.pos.y, 0) / 4; this.pose(0); this.pose(0);
  }
  homeOf(i, lead = 0) { const [a, b] = HOME[i], c = Math.cos(this.yaw + this.turn * lead), s = Math.sin(this.yaw + this.turn * lead), fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw); return { x: this.x + a * c - b * s + fx * this.spd * lead, z: this.z + a * s + b * c + fz * this.spd * lead }; }
  // 腳踏在地形上：取腳掌範圍的平面，陷進土裡一點
  plant(L, x, z, yaw = this.yaw) { const h = (a, b) => this.data.height(x + a, z + b), e = 3.2, c = h(0, 0), n = V(h(-e, 0) - h(e, 0), 2 * e, h(0, -e) - h(0, e)).normalize(), m = (h(e, 0) + h(-e, 0) + h(0, e) + h(0, -e) + c) / 5; L.to.set(x, m - .28 + ANK, z); L.tq.setFromUnitVectors(V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -yaw)); }
  // o：玩家 { x, y, z, on（在牠身上）, near }
  update(dt, o) {
    this.keep(); this.t += dt; valves(this, dt); this.stT += dt; if (this.dead) return this.die(dt); const A = o || { x: this.x + 300, z: this.z, y: 0, on: false }; const dx = A.x - this.x, dz = A.z - this.z, dist = Math.hypot(dx, dz), to = wrap(Math.atan2(dx, -dz) - this.yaw);
    this.cool -= dt; this.hurtT = Math.max(0, this.hurtT - dt); this.think(dt, A, dist, to); this.steer(dt); this.gait(dt, A); this.shakeUpd(dt, A); this.pose(dt, A, dist, to); this.memo(dt);
  }
  go(st) { this.st = st; this.stT = 0; }
  // 給自動遊玩與卡關提示用的攻略：人在哪根骨頭上，下一步往哪裡
  restAt(b) { return /knee|body/.test(b.name); }
  autoStep(n, b, m, l, lb) {
    const k = n.slice(-1), i = 'abcd'.indexOf(k), s = i & 1 ? 1 : -1, W = this.weak; if (/^(foot|shin)/.test(n)) return { b: 'knee' + k, p: V(0, -1, 0), up: .85, grab: true, say: '爬小腿' }; if (/^knee/.test(n) && m.mode === 'foot') { const a = Math.atan2(l.z, l.x), d = wrap(Math.atan2(-2.2, s * 2.6) - a); if (Math.abs(d) > .95) { const q = a + clamp(d, -.8, .8); return { b: n, p: V(Math.cos(q) * 3.35, .4, Math.sin(q) * 3.35), say: '繞到有藤的那面' }; } }
    if (/^knee/.test(n)) return { b: 'thigh' + k, p: V(s * .7, m.mode === 'foot' ? -L1 + 2.2 : -L1 + 4, -.9), up: m.mode === 'foot' ? 0 : .7, grab: true, say: '上大腿' }; if (/^thigh/.test(n) && (l.z > .9 || l.x * s < -.9)) return { b: n, p: V(s * 2.6, l.y + 1.2, -2.6), up: .25, grab: true, say: '繞到有藤的那面' }; if (/^thigh/.test(n)) return { b: 'body', p: V(s * 11, 3, HIPS[i][2]), up: .85, grab: true, say: '爬大腿' };
    const steep = m.mode === 'climb' || m.wall > .08 || m.want > 0 && m.spd < 1.2; const T = W[0].hp > 0 ? W[0] : W[1]; if (T.hp > 0) { if (lb.y < .5 && Math.abs(lb.x) > 8) return { b: 'body', p: V(s * 17, 3, lb.z), up: .55, grab: true, say: '從髖外側翻上去' }; if (lb.y < 3 && Math.abs(lb.x) > 10) return { b: 'body', p: V(s * 10, 6, lb.z), up: .7, grab: true, say: '翻上平台' }; const sd = Math.sign(lb.x) || 1, gz = sd < 0 ? 9 : 4; /* 走在肋骨之間 */ if (lb.y < 9 && Math.abs(lb.z - gz) > 2.5) return { b: 'body', p: V(sd * 14, 4, gz), say: '沿平台走', grab: steep }; return { b: 'body', p: T.p, w: T, say: T === W[0] ? '山頂弱點' : '後臀弱點', grab: steep }; }
    if (n === 'body') { if (lb.z > -13 && lb.y > 5) return { b: 'body', p: V(clamp(lb.x, -1, 1), 5, -18), say: '往頸走', grab: m.mode === 'climb' }; return { b: 'neck', p: V(0, 5, -2), say: '往頸走', grab: steep }; } return { b: 'ring', p: W[2].p, w: W[2], say: '環頂弱點', grab: steep };
  }
  think(dt, A, dist, to) {
    let v = 0, w = 0; const H = this.home;
    if (A.on) { this.grabT += dt; if (this.st !== 'carry' && this.st !== 'hurt' && !this.stomp) this.go('carry'); } else this.grabT = Math.max(0, this.grabT - dt * 2);
    switch (this.st) {
      case 'patrol': { const a = Math.atan2(this.z - H.z, this.x - H.x) + .45, tx = H.x + Math.cos(a) * H.r, tz = H.z + Math.sin(a) * H.r, e = wrap(Math.atan2(tx - this.x, -(tz - this.z)) - this.yaw); v = 1.7 * (1 - .5 * sat(Math.abs(e))); w = clamp(e * .12, -.07, .07); if (dist < 58) this.go('notice'); break; }
      case 'notice': if (this.stT > 4.5) this.go('wary'); if (dist > 95) this.go('patrol'); break; // 停下來，轉頭看你
      case 'wary': w = clamp(to * .22, -.085, .085); v = dist > 34 && Math.abs(to) < .8 ? 1.3 : 0; if (dist > 110) this.go('patrol'); if (this.cool < 0 && !this.stomp && !A.on) { const f = this.pickFoot(A); if (f) this.startStomp(f, A); } break;
      case 'carry': v = .9; w = .03 * Math.sin(this.t * .13); if (!A.on && this.stT > 2.5) { this.cool = 2.5; this.go('wary'); } else if (A.on) this.stT = Math.min(this.stT, 2); break;
      case 'hurt': if (this.stT > (A.on ? 2.7 : 5.5)) { this.go(A.on ? 'carry' : 'wary'); if (A.on && this.due && this.shT <= 0) this.startShake(4.2); this.due = 0; } break;
    }
    this.spd = damp(this.spd, this.stomp ? 0 : v, .7, dt); this.turn = damp(this.turn, this.stomp ? 0 : w, .8, dt);
  }
  // 玩家在哪隻前腳的範圍內（往前伸得到的地方）
  pickFoot(A) { let b = null, m = 21; for (const L of this.legs) { if (L.sw >= 0) return null; const h = this.homeOf(L.i), d = Math.hypot(A.x - h.x, A.z - h.z) + (L.i > 1 ? 6 : 0); if (d < m) { m = d; b = L; } } return b; }
  startStomp(L, A) { this.stomp = { L, t: 0, x: A.x, z: A.z, hit: 0 }; L.from.copy(L.pos); L.fq.copy(L.q); this.ev.push({ type: 'brace', x: L.pos.x, z: L.pos.z }); }
  // 每踏一步往前送一次，兩步之間幾乎停住
  steer(dt) { this.yaw += this.turn * dt; const v = this.spd * (1 + .55 * Math.sin(TAU * (this.phase * 4 + .02))); this.x += Math.sin(this.yaw) * v * dt; this.z -= Math.cos(this.yaw) * v * dt; }
  gait(dt, A) {
    const T = lerp(11, 9, sat(this.spd / 1.7)) * (1 + .22 * this.fat); const st = this.stomp;
    if (this.trip && this.st === 'hurt' && this.ow > .42) { const L = this.legs[this.owS > 0 ? 0 : 1]; this.nudge(L, 3.0, 1.8, .95, 1.7, 1.45); this.trip = 0; } // 前膝一軟，外側的前腳搶一步出去撐住
    if (this.st === 'notice' && this.stT > 1.0 && !this.brc) { this.brc = 1; this.nudge(this.legs[this.look > 0 ? 0 : 1], 1.6, -2.6, 1.7, 1.5, .8); } if (this.st === 'patrol') this.brc = 0; // 發現人：退半步站穩
    if (st) this.stompUpd(dt, A); else this.phase = (this.phase + dt / T) % 1;
    for (const L of this.legs) {
      if (st && st.L === L) continue;
      if (L.sw < 0) { if (st || this.st === 'hurt' || this.legs.some(q => q.sw >= 0)) continue; const p = (this.phase + 1 - PH[L.i]) % 1; if (p > .06) continue; const h = this.homeOf(L.i, T * .58), d = Math.hypot(h.x - L.pos.x, h.z - L.pos.z); if (d < 1.6) continue; L.from.copy(L.pos); L.fq.copy(L.q); this.plant(L, h.x, h.z, this.yaw + this.turn * T * .5); L.sw = 0; L.dur = T * SWING; L.lift = (2.3 + d * .10) * (1 - .38 * this.fat); this.ev.push({ type: 'lift', x: L.pos.x, y: L.pos.y - ANK, z: L.pos.z }); }
      L.sw += dt / L.dur; const s = Math.min(1, L.sw), was = L.sw - dt / L.dur; this.swing(L, s); if (s > .20 && was <= .20) this.ev.push({ type: 'peel', x: L.from.x, y: L.from.y - ANK, z: L.from.z, L });
      if (s >= 1) { L.pos.copy(L.to); L.q.copy(L.tq); L.sw = -1; this.impact(L, L.imp || 1); L.imp = 0; }
    }
  }
  // 一步：腳跟先剝起來（繞著趾尖轉，趾尖不動）→ 趾尖拖離 → 腳掌垂著往前送 → 趾尖微翹、整片落下。x 是趾尖的路徑
  swing(L, s) {
    const go = this.spd > .2 ? 1 : .55, a = go * (-.40 * smooth(0, .30, s) * (1 - smooth(.50, .84, s)) + .11 * smooth(.62, .86, s) * (1 - smooth(.90, 1, s))), k = smooth(.17, .93, s), u = sat((s - .15) / .85), up = u < .50 ? Math.sin(u * Math.PI) : 1 - ((u - .5) / .5) ** 2.3;
    const A = _v.copy(TOE).applyQuaternion(L.fq).add(L.from), Z = _w.copy(TOE).applyQuaternion(L.tq).add(L.to); A.lerp(Z, k); A.y += L.lift * up; L.q.copy(L.fq).slerp(L.tq, smooth(.3, .9, s)).multiply(_q.setFromAxisAngle(X1, a)); L.pos.copy(A).sub(_z.copy(TOE).applyQuaternion(L.q));
  }
  impact(L, k) { L.fresh = 0; const c = Math.min(k, 1.7); this.dyv -= 1.9 * c; this.rxv += (L.i < 2 ? -.034 : .030) * c; this.rzv += (L.s > 0 ? -.022 : .022) * c; this.bobv = (this.bobv || 0) - .16 * c; this.ev.push({ type: 'step', x: L.pos.x, y: L.pos.y - ANK, z: L.pos.z, k, L }); }
  // 步態以外的一步：痛得踉蹌、看到人時站穩。side 往外、fwd 往前幾公尺，k 是落地的力道
  nudge(L, side, fwd, dur, lift, k) { if (this.stomp || this.dead || this.legs.some(q => q.sw >= 0)) return false; const h = this.homeOf(L.i), c = Math.cos(this.yaw), s = Math.sin(this.yaw), a = side * L.s; L.from.copy(L.pos); L.fq.copy(L.q); this.plant(L, h.x + a * c + fwd * s, h.z + a * s - fwd * c); L.sw = 0; L.dur = dur; L.lift = lift; L.imp = k; this.ev.push({ type: 'lift', x: L.pos.x, y: L.pos.y - ANK, z: L.pos.z }); return true; }
  // 踩：抬腳（預備）→ 懸在頭上慢慢跟 → 砸下 → 陷在土裡一陣子，這時最好爬
  stompUpd(dt, A) {
    const S = this.stomp, L = S.L, t = S.t += dt, pre = .75, up = 2.5, hold = .85, drop = .36, rest = 7.5, top = 9.5, h = this.homeOf(L.i); const lim = (x, z) => { const ex = x - h.x, ez = z - h.z, d = Math.hypot(ex, ez), m = 10.5; return d > m ? [h.x + ex / d * m, h.z + ez / d * m] : [x, z]; };
    if (t < up + hold) { const f = 1 - Math.exp(-dt * 1.5); S.x += (A.x - S.x) * f; S.z += (A.z - S.z) * f; const [x, z] = lim(S.x, S.z); this.plant(L, x, z); const k = smooth(pre, up, t), pl = smooth(pre * .75, pre + .55, t), a = -.42 * pl + .24 * k + .07 * Math.sin(t * 2.7) * k + .20 * smooth(up + hold - .50, up + hold, t); L.q.copy(L.fq).slerp(L.tq, k).multiply(_q.setFromAxisAngle(X1, a)); const P = _v.copy(TOE).applyQuaternion(L.fq).add(L.from), Z = _w.copy(TOE).applyQuaternion(L.tq).add(L.to); P.lerp(Z, smooth(.25, 1, k)); const wu = smooth(up + hold - .50, up + hold - .04, t), hv = k * (1 - wu); P.y += top * k + (.34 * Math.sin(t * 3.1) + .10 * Math.sin(t * 7.3)) * hv + 1.7 * wu; P.x += .45 * Math.sin(t * 2.3 + 1) * hv; P.z += .45 * Math.cos(t * 1.9) * hv; L.pos.copy(P).sub(_z.copy(TOE).applyQuaternion(L.q)); if (t > pre + .25 && t - dt <= pre + .25) this.ev.push({ type: 'peel', x: L.from.x, y: L.from.y - ANK, z: L.from.z, L }); for (const q of [1.55, 1.95, 2.35, 2.75, 3.1]) if (t >= q && t - dt < q) this.ev.push({ type: 'drip', x: L.pos.x, y: L.pos.y, z: L.pos.z, L }); L.last = L.pos.y - L.to.y; }
    else if (t < up + hold + drop) { const k = (t - up - hold) / drop; L.pos.copy(L.to); L.pos.y += lerp(L.last ?? top, -.35, k ** 2.2); L.q.copy(L.tq).multiply(_q.setFromAxisAngle(X1, .44 * (1 - k) ** 1.5)); }
    else { L.pos.copy(L.to); L.pos.y -= .35; L.q.copy(L.tq); if (!S.hit) { S.hit = 1; this.impact(L, 2.6); this.ev.push({ type: 'stomp', x: L.pos.x, y: L.pos.y - ANK, z: L.pos.z }); } if (t > up + hold + drop + rest || A.on && t > up + hold + drop + 3.5) { this.stomp = null; this.cool = 4 + 2 * Math.sin(this.t); } }
  }
  // 碎土從哪裡掉：平台外緣、膝盤外緣、腹部
  crumb(R, o) { const k = R(), t = R() * TAU; if (k < .55) return o.set(16.4 * Math.cos(t), 1.6, 1 + 20.3 * Math.sin(t)).applyMatrix4(this.by.body.m); if (k < .85) { const L = this.legs[R() * 4 | 0]; return o.set(Math.cos(t) * 3.7, -.6, Math.sin(t) * 3.7).applyMatrix4(this.by['knee' + 'abcd'[L.i]].m); } return o.set((R() - .5) * 14, -9, 1 + (R() - .5) * 26).applyMatrix4(this.by.body.m); }
  y0() { return this.base; }
  // 卡關時光點出現的地方：在地上→最近一隻踩穩的腳；在身上→下一個弱點
  hintAt(on, A, R, o) { const t = R() * TAU; if (on) { const w = this.weak.find(q => q.hp > 0), q = (this._hq ??= V()).copy(A).applyMatrix4(this.by.body.inv); if (w && q.y < -1.5) { let b = null, m = 1e9; for (const L of this.legs) { const d = L.T.m.elements, e = Math.hypot(d[12] - A.x, d[14] - A.z); if (e < m) { m = e; b = L; } } const l = q.copy(A).applyMatrix4(b.T.inv), a = clamp(Math.atan2(l.z, l.x * b.s), -1.4, .2) + (R() - .5) * .9, h = -L1 + 1.6 + R() ** 2.4 * (L1 - 2), at = r => V(b.s * r * Math.cos(a), h, r * Math.sin(a)); this.project(o.copy(at(3.6)).applyMatrix4(b.T.m), 6); const w2 = at(1).setY(0).transformDirection(b.T.m); return o.addScaledVector(w2, .55); } /* 還在腿上：從人這一側的大腿藤蔓往上飄 */ return w && o.set(w.p.x + Math.cos(t) * 1.2, w.p.y + .3, w.p.z + Math.sin(t) * 1.2).applyMatrix4(w.b.m); } let b = null, m = 1e9; for (const L of this.legs) if (L.sw < 0) { const d = Math.hypot(L.pos.x - A.x, L.pos.z - A.z) + (L.i > 1 ? 8 : 0); if (d < m) { m = d; b = L; } } if (!b) return null; const r = 3.4 - R() * .6; return o.set(b.pos.x + Math.cos(t) * r, b.pos.y - 1.5 + R() * 9, b.pos.z + Math.sin(t) * r); }
  // 抖：先吸氣（1.3 秒預兆），再左右甩；越累抖得越短、間隔越長
  shakeUpd(dt, A) {
    if (this.shT > 0) { this.shT -= dt; const T = this.shDur, u = T - this.shT; this.warn = smooth(0, .3, u) * (1 - smooth(1.25, 1.6, u)); this.shake = smooth(1.2, 1.9, u) * (1 - smooth(T - .9, T, u)); if (u > 1.3 && !this.shOn) { this.shOn = 1; this.ev.push({ type: 'shake' }); } if (this.shT <= 0) { this.shake = this.warn = 0; this.shNext = (6.5 + 4 * Math.abs(Math.sin(this.t * 1.7)) + this.tired * 3) * (this.anger ? .8 : 1); this.tired = Math.min(1, this.tired + .15); } }
    else if (A.on && this.st === 'carry' && this.grabT > 9) { this.shNext = (this.shNext ?? 5) - dt; if (this.shNext < 0) this.startShake(); }
  }
  startShake(d = 5.4) { this.shK = this.anger ? this.shN % 2 ^ 1 : this.shN % 3 === 2 ? 1 : 0; this.shDur = this.shT = d - this.tired * 1.2; this.shOn = 0; this.shN++; this.due = 0; this.ev.push({ type: 'inhale' }); }
  hit(w, power) { w.hp = Math.max(0, w.hp - power); w.shut = 1.1; this.hurtT = 2.5; if (this.ow > 1.2) { this.ow = 0; this.owS = -this.owS; this.trip = 1; } if (!this.due) { this.go('hurt'); this.due = 1; } /* 連打不會重新計時：吃痛三秒後一定反抗 */ this.dyv += 1.5; this.rxv += .34; this.rzv += .22 * this.owS; this.ev.push({ type: 'hurt', k: power, done: w.hp <= 0 }); this.shNext = .5; this.grabT = Math.max(this.grabT, 10); if (w.hp <= 0) { this.anger = 1; this.tired = 0; this.shNext = 3; } if (this.weak.every(q => q.hp <= 0)) { this.dead = 1; this.dieT = 0; this.stomp = null; this.shake = this.warn = 0; this.shT = 0; this.ev.push({ type: 'fall' }); } }
  pose(dt, A, dist = 300, to = 0) {
    // 重心：往撐著的腳靠；落腳時下沉再回來
    const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx, st = this.stomp, sT = st ? st.t : 0, TT = lerp(11, 9, sat(this.spd / 1.7)) * (1 + .22 * this.fat); let n = 0, cx = 0, cz = 0, cy = 0, sagX = 0, sagZ = 0, sagY = 0;
    this.fat = damp(this.fat, sat(this.tired * .45 + .55 * (1 - this.weak.reduce((a, w) => a + w.hp, 0) / this.weak.length)), .4, dt);
    // 每隻腳扛多少：快要抬的那隻先卸力（重心往對角移、身體往上撐一點），抬著時那一側的髖垂下去，剛落地的那隻多扛一陣
    for (const L of this.legs) { L.fresh += dt; const slow0 = 1 - sat(this.spd / 1.7), mine = st?.L === L, air = L.sw >= 0 || mine && sT < 3.71, wait = (1 - (this.phase + 1 - PH[L.i]) % 1) * TT, soon = !st && !air && this.st !== 'hurt' && this.spd > .25 && wait < LEAD + .6 * slow0; const tg = air ? 0 : soon ? .12 : 1 + .55 * Math.exp(-L.fresh * .9) + (mine ? 1.2 * (1 - smooth(5, 8.5, sT)) : 0); L.w = dt ? damp(L.w, tg, 4.2, dt) : tg; n += L.w; cx += L.pos.x * L.w; cz += L.pos.z * L.w; cy += air ? L.to.y : L.pos.y; const pre = soon ? 1 : 0, sw = L.sw >= 0 ? 1 : 0, fr = L.i < 2 ? 1 : -1; sagZ += L.s * (.018 * pre - .034 * sw); sagX += fr * (.010 * pre - .018 * sw); sagY += .30 * pre - .45 * sw; } if (this.knee > .01) { sagX += .30 * (this.heave || 0) - .035 * this.knee; sagZ += .055 * (this.owS || 1) * this.knee * (1 - 1.6 * (this.heave || 0)); } // 跪著：重心歪在撐著的那條腿上，使勁時前身先抬起來
    cx = cx / n - this.x; cz = cz / n - this.z; cy = cy / 4 - ANK; this.base = damp(this.base, cy, 1.2, dt);
    const slow = 1 - sat(this.spd / 1.7), tx = (cx * rx + cz * rz) * (.36 + .2 * slow), tz = (cx * fx + cz * fz) * (.40 + .2 * slow); if (dt) { spr(this, 'sx', tx, 2.3, .82, dt); spr(this, 'sz', tz + 1.3 * (this.curio || 0), 2.0, .85, dt); spr(this, 'dy', sagY, 3, .5, dt); spr(this, 'rx', sagX, 2.65, .46, dt); spr(this, 'rz', sagZ, 2.65, .46, dt); } else { this.sx = tx; this.sz = tz; }
    this.breath += dt * lerp(.9 + .7 * this.fat, 2.2, Math.max(this.warn, this.hurtT / 2.5)); this.ow += dt; const fat = this.fat, br = Math.sin(this.breath) * (.22 + .50 * fat), sway = fat * .034 * Math.sin(this.t * .62), S = this.shake, W = this.warn, sl = st ? st.L.s : this.slS || 0, sf = st ? (st.L.i < 2 ? 1 : -1) : this.slF || 1; if (st) { this.slS = sl; this.slF = sf; }
    // 踩：先蹲一下 → 前半身跟著腿抬起來 → 整個人壓下去，頓住，慢慢站直
    if (dt) { spr(this, 'rear', st && sT > .55 && sT < 3.42 ? 1 : 0, sT > 3.4 && sT < 5 ? 5.5 : 1.9, .85, dt); spr(this, 'slam', st && sT > 3.5 && sT < 6.2 ? 1 : 0, sT < 4.6 ? 5.2 : 1.1, sT < 4.6 ? .5 : 1, dt); spr(this, 'bob', 0, 2.1, .32, dt); } const crouch = st ? Math.sin(Math.PI * sat(sT / 1.0)) : 0, RE = this.rear, SL = this.slam;
    this.shP = (this.shP || 0) + dt * S; const q = this.shP * 3.0, nod = this.shK === 1 ? 1 : 0, roll = S * (nod ? .05 : .145) * Math.sin(q), yawS = S * (nod ? .03 : .10) * Math.sin(q * .5 + .6), pit = S * (nod ? .125 * Math.sin(q * .8) : .045 * Math.sin(q * 1.31)); /* 兩種：左右擰、前後點 */ const hop = S * .55 * Math.sin(q * 2);
    const grd = this.ground = (this.legs[0].pos.y + this.legs[1].pos.y - this.legs[2].pos.y - this.legs[3].pos.y) / 2 / 25; this.gp = damp(this.gp ?? 0, clamp(this.legs.some(L => L.sw >= 0) || st ? this.gp ?? 0 : grd, -.12, .12), 1, dt); { const dn = this.st === 'hurt' && this.ow > .55; const o = this.ow, hv = .34 * smooth(1.5, 2.1, o) * (1 - smooth(2.25, 2.75, o)) + .26 * smooth(3.3, 3.9, o) * (1 - smooth(4.1, 4.6, o)); this.heave = dn ? hv : 0; if (dt) spr(this, 'knee', dn ? 1 - hv : 0, dn ? 3.4 : 1.25, dn ? .52 : 1, dt); } /* 痛：先往後仰一下，前膝才軟掉，撐很久才站起來 */ const kn = this.knee, tremb = (kn + .5 * RE) * (.0040 * Math.sin(this.t * 15) + .0026 * Math.sin(this.t * 23.7)), hb = kn * .42 * Math.sin(this.t * 3.4);
    const B = this.by.body; B.p.set(this.x + rx * this.sx + fx * this.sz, this.base + H0 + this.dy + br + hb + hop - W * 1.6 - kn * 3.9 - crouch * .9 + RE * .55 - SL * 1.5 - fat * .45 - .3 * sat(this.spd / 1.7), this.z + rz * this.sx + fz * this.sz); B.q.setFromEuler(_e.set(this.gp + this.rx + pit - .030 * fat + .016 * fat * Math.sin(this.breath - .7) - kn * .15 + sf * (.095 * RE - .075 * SL), -this.yaw - yawS + sl * .05 * (RE - SL), this.rz + roll + sway + tremb + sl * (.060 * RE - .050 * SL) + this.owS * .055 * kn, 'YXZ')); this.reach();
    // 頭：承環轉向玩家；吸氣時收、受傷時抬
    const near = dist < 90 && A && !A.on ? 1 : 0, up = A ? Math.atan2(A.y - (this.base + H0), Math.max(8, dist)) : 0; this.look = damp(this.look, near ? clamp(to, -.75, .75) : .18 * Math.sin(this.t * .21), .9, dt); this.lookP = damp(this.lookP, (near ? clamp(up, -.55, .2) : -.10 + .08 * Math.sin(this.t * .33)) - .34 * fat, .9, dt); if (dt) spr(this, 'curio', this.st === 'notice' ? Math.sin(sat(this.stT / 4.5) * Math.PI) : 0, 2.2, .6, dt); const hk = this.hurtT / 2.5, whip = smooth(0, .62, this.ow) * (1 - smooth(.75, 2.0, this.ow)), hang = kn * smooth(.8, 1.8, this.ow), lag = this.bob - .10 * this.dyv - .55 * this.rxv; // 頭慢半拍：身體往下，頭先留在上面再跟下去
    this.by.neck.q.setFromEuler(_e.set(this.lookP * .5 + .10 * W + .05 * fat * Math.sin(this.breath - 1.1) + .42 * whip - .20 * hang + .5 * lag - sf * .10 * RE - .12 * SL - .15 * this.curio + .055 * hang * Math.sin(this.t * 3.4 - .5) + S * (nod ? .26 * Math.sin(q * .8 - .9) : .10 * Math.sin(q + 1)), -this.look * .5 + S * (nod ? .05 : .17) * Math.sin(q - .8) + .22 * this.owS * whip + .20 * this.owS * hang * Math.sin(this.ow * 2.1), -.6 * this.rz + .13 * this.curio + .05 * hang * Math.sin(this.t * 3.4 - .8), 'YXZ')); this.by.ring.q.setFromEuler(_e.set(this.lookP * .5 + .26 * whip - .14 * hang + .05 * this.curio + .8 * lag, -this.look * .6 + S * .20 * Math.sin(q - 1.4), S * .12 * Math.sin(q - 1.8) - .5 * this.rzv + .20 * this.curio + .18 * this.owS * whip, 'YXZ')); this.by.eye.q.setFromEuler(_e.set(clamp(this.lookP * .4, -.3, .3), -clamp(this.look * .4, -.4, .4), 0, 'YXZ'));
    this.spin(dt, .42 + .5 * W + .9 * hk);
    // 感光核的顏色：平靜藍白、警戒偏黃、痛時轉紅
    const an = Math.max(this.st === 'wary' || st ? .6 : 0, this.st === 'carry' ? .5 : 0, W, S), c = this.eye; c.r = damp(c.r, lerp(.62, 1.5, Math.max(an * .7, hk)), 2, dt); c.g = damp(c.g, lerp(.9, .55, hk) * lerp(1, .85, an), 2, dt); c.b = damp(c.b, lerp(1.1, .25, Math.max(an, hk)), 2, dt);
    this.ik();
  }
  // 腿不夠長時身體自己壓低，不讓小腿和腳脫開
  reach() { const B = this.by.body, M = L1 + L2 - .35; for (let k = 0; k < 2; k++) { B.m.compose(B.p, B.q, ONE); let dn = 0; for (const L of this.legs) { const h = _v.copy(L.hip).applyMatrix4(B.m), a = _w.set(0, -.2, 0).applyQuaternion(L.q).add(L.pos), hz = Math.hypot(h.x - a.x, h.z - a.z), y = Math.sqrt(Math.max(1, M * M - hz * hz)); dn = Math.max(dn, h.y - a.y - y); } if (dn <= 0) break; B.p.y -= dn; } }
  // 進氣扇：平常慢慢轉，吸氣與受傷時加快，倒下後慢慢停住
  spin(dt, v) { this.fw = damp(this.fw ?? .42, v, .7, dt); this.fa = (this.fa || 0) + this.fw * dt; this.by.fan0.q.setFromAxisAngle(V(0, 0, 1), this.fa); this.by.fan1.q.setFromAxisAngle(V(0, 0, 1), -this.fa * .83 + 1); }
  ik() {
    // 先放軀幹，再由髖到腳踝做雙骨 IK；膝蓋往外、前腿朝前後腿朝後
    const B = this.by.body; B.m.compose(B.p, B.q, ONE); for (const L of this.legs) { const hip = L.hip.clone().applyMatrix4(B.m), pole = V(L.s * .55, .1, L.i < 2 ? -1 : 1).applyQuaternion(B.q); L.F.m.compose(L.pos, L.q, ONE); const ank = V(0, -.2, 0).applyMatrix4(L.F.m); L.kn.copy(leg2(hip, ank, L1, L2, pole, L.T, L.S)); /* 膝盤：朝上的方向取大腿與小腿中間，再往正上方帶 */ const a = L.T.m.elements, b = L.S.m.elements, y = _v.set(a[4] + b[4], a[5] + b[5] + 1.5, a[6] + b[6]).normalize(), x = _w.set(a[0], a[1], a[2]).addScaledVector(y, -(a[0] * y.x + a[1] * y.y + a[2] * y.z)).normalize(), z = _z.crossVectors(x, y); L.N.m.makeBasis(x, y, z).setPosition(L.kn); } this.solve();
  }
  // 接手：活著的姿勢和倒下的姿勢是兩套算式。記住最後兩格，把死亡那一格的差距與速度當成偏移，再慢慢收掉
  parts() { return this.pt ??= [[this.by.body.p, this.by.body.q, 1.9], [null, this.by.neck.q, 2.2], [null, this.by.ring.q, 2.2], ...this.legs.map(L => [L.pos, L.q, 3.4])].map(([p, q, w]) => ({ p, q, w, p0: V(), p1: V(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion() })); }
  memo(dt) { if (dt > 0) { this.mdt = dt; for (const o of this.parts()) { if (o.p) { o.p1.copy(o.p0); o.p0.copy(o.p); } o.q1.copy(o.q0); o.q0.copy(o.q); } } }
  blend(t, dt) { const first = !this.off, P = this.parts(); if (first) this.off = P.map(o => { const h = this.mdt || 1 / 60, q = o.q0.clone().multiply(_q.copy(o.q).invert()); return { p: o.p ? o.p0.clone().sub(o.p) : null, v: o.p ? o.p0.clone().sub(o.p1).divideScalar(h).clampLength(0, 14) : null, r: rvec(q), u: rvec(o.q0.clone().multiply(_q.copy(o.q1).invert())).divideScalar(h).clampLength(0, 1.6) }; });
    P.forEach((o, i) => { const F = this.off[i], e = Math.exp(-o.w * t), a = (1 + o.w * t) * e, b = t * e; if (o.p) o.p.addScaledVector(F.p, a).addScaledVector(F.v, b); const r = _v.copy(F.r).multiplyScalar(a).addScaledVector(F.u, b), n = r.length(); if (n > 1e-6) o.q.premultiply(_q.setFromAxisAngle(r.divideScalar(n), n)); }); }
  // 倒下：一震 → 前膝跪下 → 停住、吃力地抬頭望向島 → 側身倒下、彈一下 → 頸與環慢慢放平、光熄掉。約 15 秒
  die(dt) {
    this.spin(dt, .42 * (1 - smooth(6, 11, this.dieT))); const t = this.dieT += dt, k1 = smooth(.5, 3.3, t) ** 1.4, q2 = sat((t - 6.3) / 3.0), k2 = q2 * q2 * (1.6 - .6 * q2), k3 = smooth(9.6, 13.6, t), rise = smooth(3.7, 5.2, t) * (1 - smooth(6.0, 7.6, t)), fl = Math.exp(-t * 2.2) * Math.sin(t * 9); this.spd = 0;
    if (t < 16) for (const [a, ty, k] of [[2.9, 'knee', 1], [3.2, 'knee', .8], [9.2, 'thud', 1.6], [12.9, 'settle', 1]]) if (t >= a && t - dt < a) this.ev.push({ type: ty, x: this.x + (ty === 'knee' ? Math.sin(this.yaw) * 11 : 0), z: this.z - (ty === 'knee' ? Math.cos(this.yaw) * 11 : 0), k, r: ty === 'thud' ? 13 : 0 });
    const B = this.by.body, sd = this.fallS ??= this.rz >= 0 ? 1 : -1, fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx, bn = t > 9.2 ? .55 * Math.exp(-(t - 9.2) * 2.6) * Math.abs(Math.sin((t - 9.2) * 4.6)) : 0, br = .10 * Math.sin(t * 2.4) * (1 - k3); const g = this.data.macro0 ? this.data.macro0(this.x, this.z) : this.base, y0 = this.dieY ??= B.p.y, drop = 6.2 * k1 - .7 * rise, yEnd = g + 9.3;
    B.p.set(this.x + this.sx * rx * (1 - k1) + fx * 2.2 * k1 + rx * sd * 3.4 * k2, lerp(y0 - drop, yEnd, k2) + bn + br + fl * .4, this.z + this.sx * rz * (1 - k1) + fz * 2.2 * k1 + rz * sd * 3.4 * k2);
    B.q.setFromEuler(_e.set(-.23 * k1 * (1 - k2) + .05 * rise - .03 * k2 + fl * .03, -this.yaw, -sd * (.05 * k1 + .34 * k2 - bn * .05) + fl * .02, 'YXZ'));
    this.by.neck.q.setFromEuler(_e.set(.30 * Math.exp(-t * 1.2) - .24 * k1 * (1 - rise) + .52 * rise - .26 * k3, -.12 * sd * k3, 0, 'YXZ')); this.by.ring.q.setFromEuler(_e.set(-.10 * k1 + .30 * rise - .30 * k3 + .06 * Math.sin(t * 2.1) * (1 - k3), .25 * sd * k3, sd * (.30 * k2 + .10 * k3), 'YXZ'));
    const f = this.eye; f.k = (1 - smooth(8.5, 13.2, t)) * (t > 6.6 && t < 9 ? .75 + .25 * Math.sin(t * 23) : 1); f.r = damp(f.r, .8, 1, dt); f.g = damp(f.g, .9, 1, dt); f.b = damp(f.b, 1, 1, dt);
    // 腳：前腳跪下時往後滑，側倒時外側的腿被帶著伸出去
    for (const L of this.legs) { if (L.sw >= 0) { L.sw = Math.min(1, L.sw + dt / L.dur); L.pos.lerp(L.to, 1 - Math.exp(-dt * 5)); } const o = L.d0 ??= L.pos.clone(), fr = L.i < 2 ? 1 : 0, far = L.s === sd ? 0 : 1, bk = -4.5 * fr * k1 - 1.5 * k2, sdw = L.s * (2.2 * k1 * fr + (far ? 3.2 : 5.6) * k2); const x = o.x + fx * bk + rx * sdw, z = o.z + fz * bk + rz * sdw; L.pos.set(x, this.data.height(x, z) - .28 + ANK + 1.1 * far * k2 * smooth(6.8, 9, t), z); L.q.copy(L.tq).multiply(_q.setFromAxisAngle(X1, -.35 * fr * k1 * (1 - k2 * .5))).multiply(_q.setFromAxisAngle(Z1, -L.s * (far ? .45 : .2) * k2)); }
    this.blend(t, dt); if (t < 6) this.reach(); for (let i = 0; i < 4; i++) if (this.off[i + 3].p.y > 1.2 && t >= .95 && t - dt < .95) { const L = this.legs[i]; this.ev.push({ type: 'step', x: L.pos.x, y: L.pos.y - ANK, z: L.pos.z, k: 1 + this.off[i + 3].p.y * .08, L }); } /* 還舉在半空的腳，這時候掉回地上 */
    this.ik();
  }
}
const Qd = n => { const x = V(0, 1, 0).cross(n).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n.clone().cross(x), n)); };
const rvec = q => { const s = Math.hypot(q.x, q.y, q.z), k = s < 1e-7 ? 2 : 2 * Math.atan2(s, q.w) / s, m = s * k > Math.PI ? 1 - TAU / (s * k) : 1; return V(q.x, q.y, q.z).multiplyScalar(k * m); };
const _v = V(), _w = V(), _z = V(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), X1 = V(1, 0, 0), Z1 = V(0, 0, 1), ONE = V(1, 1, 1), TOE = V(0, -ANK, -4.6);
