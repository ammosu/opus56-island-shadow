// 第二座：會跑的渡槽。七節拱形的槽身排成一長條，兩側短腳像波浪一樣接力；頭很低，三顆感光核排成一列。
// 牠不攻擊，只是逃。跑累了會停下來喘，尾巴拖得最低。
import * as THREE from 'three';
import { Rig, V, ell, box, tor, arc, cyl, frus, cap, leg2, blot, rough, clamp, sat, lerp, smooth, spr, valves, TAGS } from './rig.js';
import { damp } from '../core/noise.js';
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), X1 = V(1, 0, 0), _e = new THREE.Euler(), _q = new THREE.Quaternion();
const pant = a => Math.sin(a + .55 * Math.sin(a)); // 喘：吸得快、吐得慢
export const N = 7, GAP = 12.4, FRONT = 9.5, DECK = [8.2, 9.7, 10.2, 9.1, 7.7, 6.2, 5.0], TAIL = N - 1, W = [3.4, 4.1, 4.2, 3.7, 3.3, 2.9, 2.6], DP = [2.8, 3.5, 3.7, 3.1, 2.7, 2.2, 1.9]; // 節數、節距、頭到第一節；各節槽面離地高、半寬、厚：肩在第 1、2 節，往尾巴收
const SLOPE = DECK.map((_, k) => { const a = Math.max(0, k - 1), b = Math.min(TAIL, k + 1); return Math.atan2(DECK[a] - DECK[b], (b - a) * GAP); }); // 槽面順著高低傾斜，節與節之間接得起來，走過去不會踩空
export class Canal extends Rig {
  constructor(data) { super(); this.data = data; this.kind = 'canal'; this.build(); this.ev = []; this.t = 0; this.footR = 1.6; this.topH = 6; this.reset(0, 0, 0); }
  build() {
    this.segs = []; this.legs = [];
    for (let k = 0; k < N; k++) {
      const w = W[k], dp = DP[k], B = this.bone('seg' + k, null).bounds(V(-w - 2.2, -dp - 2.6, -7.4), V(w + 2.2, k === 2 ? 9.6 : 3.8, 7.4)); B.free = true; this.segs.push(B);
      // 槽身：石造的長方體，底下挖成半個拱，接起來就是一座連拱橋
      B.add(rough(box(V(0, -dp / 2 + .5, 0), V(w, dp / 2 + .5, 6.25), .35), .16, 2.6, 20 + k, .05), 'rock', { k: .5 });
      for (const s of [-1, 1]) B.add(cyl(V(-w - 2, -dp - 1.2, s * 6.4), V(w + 2, -dp - 1.2, s * 6.4), 3.5, .1), 'rock', { sub: 1, k: .5 });
      // 槽底長滿草，兩邊是可以抓的矮牆
      B.add(box(V(0, 1.1, 0), V(w - .85, 1.05, 8), .3), 'grass', { sub: 1, k: .3 }).add(rough(box(V(0, -.25, 0), V(w - .7, .42, 6.15), .2), .12, 2, 30 + k), 'grass', { k: .3 });
      for (const s of k % 2 ? [-1, 1] : [-1]) B.add(tor(V(0, Math.max(-.3, 3.05 - w * .92), s * 6.1) /* 頂端至少留 2.6 公尺，人走得過去 */, V(0, 0, 1), w * .92, .34, 1.5), 'bar', { k: .2, pr: .05 }); // 節與節之間的伸縮環
      if (k === 2) { // 背上的水閘門樓：從底下的拱門穿過去；半邊塌了，剩一座小塔
        B.add(rough(box(V(0, 2.5, 0), V(w - .15, 2.7, 1.75), .18), .14, 1.7, 51, .07), 'rock', { k: .35 }).add(rough(box(V(-1.9, 6.3, .1), V(1.65, 1.7, 1.45), .14), .14, 1.5, 52, .07), 'rock', { k: .2 }).add(box(V(-1.9, 7.98, .1), V(1.78, .2, 1.58), .08), 'rock', { k: .12 }).add(rough(box(V(2.9, 5.5, -.2), V(1.0, .7, 1.3), .2, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -.35)), .2, 1.2, 53), 'rock', { k: .3 });
        B.add(box(V(0, 1.45, 0), V(1.65, 1.5, 4), .1), 'rock', { sub: 1, k: .1 }).add(cyl(V(0, 2.9, -4), V(0, 2.9, 4), 1.65, .1), 'rock', { sub: 1, k: .1 }).add(cyl(V(-1.9, 6.5, -4), V(-1.9, 6.5, 4), .62, .08), 'rock', { sub: 1, k: .06 });
        for (const e of [-1, 1]) B.add(arc(V(0, 2.9, e * 1.78), 1.92, .24, .16, 0, Math.PI, .05), 'rock', { k: .06 }); B.add(rough(ell(V(1.2, 5.25, 0), V(2.4, .45, 1.6)), .14, 1.4, 54), 'grass', { k: .3, pr: .1 }).add(ell(V(2.75, 2.5, 1.72), V(.85, 2.9, .34)), 'vine', { k: .2, pr: .1 }).add(ell(V(2.75, 2.5, -1.72), V(.85, 2.9, .34)), 'vine', { k: .2, pr: .1 }).add(ell(V(-.28, 6.4, .1), V(.3, 1.7, .95)), 'vine', { k: .15, pr: .1 }); /* 往塔頂的路：垂藤 */ }
      if (k === 1) B.add(box(V(0, -.6, 0), V(.92, 3.6, 3.25), .15), 'metal', { sub: 1, k: .1 }); // 水車坑
      // 兩側垂下的藤：越往尾巴垂得越低，騎車跳起來就搆得到
      for (const s of [-1, 1]) for (const [z, l, r] of k > 3 ? [[-1.4 * s, 2.2, 1.5], [3.6 * s, 1.6, .9]] : [[(k % 2 ? 1.5 : -1.6) * s, 2.3, 1.15]]) B.add(ell(V(s * (w + .02), -l * .55, z), V(.6, l + .3, r)), 'vine', { k: .4, pr: .2 });
      // 拱圈與橋面的出簷：石造的線條要看得見
      for (const s of [-1, 1]) { B.add(box(V(s * (w + .12), .28, 0), V(.26, .2, 6.2), .08), 'rock', { k: .12 }); }
      B.tagAt = (x, y, z, p) => p.tag === TAGS.rock && (y > .1 && Math.abs(x) < w - .2 && blot(x, y, z, 2.4, 60 + k) > .42 || blot(x, y, z, 1.9, 90 + k) > .74) ? TAGS.grass : p.tag; B.gripAt = (x, y, z, p) => y < -.15 && Math.abs(x) < w - .4 ? 0 /* 拱底光滑抓不住：爬進去只會吊在天花板上沒路可走 */ : p.tag === TAGS.rock ? .6 : p.tag === TAGS.armor || p.tag === TAGS.metal ? 0 : 1;
      const hy = -dp + .5, H = DECK[k] + hy, l1 = H * .66 + .5, l2 = H * .62 + .5;
      for (const s of [-1, 1]) {
        const n = k + (s < 0 ? 'l' : 'r'), U = this.bone('hip' + n, null).bounds(V(-1.6, -l1 - 1, -1.6), V(1.6, 1.4, 1.6)), S = this.bone('pier' + n, null).bounds(V(-1.7, -l2 - .7, -1.8), V(1.7, 1.3, 1.8)); U.free = S.free = true;
        U.add(cap(V(0, 0, 0), V(0, -l1, 0), 1.05, .75), 'armor', { k: .3 }).add(tor(V(0, -l1 * .5, 0), V(0, 1, 0), 1.0, .16, 1.6), 'metal', { k: .15 }); S.add(ell(V(0, 0, 0), V(.95, .95, .95)), 'metal', { k: .2 }).add(rough(frus(V(0, -l2, 0), V(0, -.5, 0), 1.15, .72, .25), .10, 1.4, 40 + k), 'rock', { k: .3, pr: .1 }).add(cyl(V(0, -l2 - .3, 0), V(0, -l2 + .25, 0), 1.45, .2), 'metal', { k: .25 });
        S.tagAt = (x, y, z, p) => p.tag === TAGS.rock && blot(x, y, z, 1.6, 80 + k) > .5 ? TAGS.grass : p.tag; this.legs.push({ i: this.legs.length, k, s, U, S, l1, l2, hip: V(s * (w - .3), hy, 0), out: w + 1.7, pos: V(), from: V(), to: V(), sw: -1, dur: .4, ph: (k * .17 + (s > 0 ? .5 : 0)) % 1 });
      }
    }
    // 水車：立在第 1 節中間，跟著跑的速度轉；輪緣抓得住
    { const Q = this.bone('wheel', 'seg1', 0, 1.15, 0).bounds(V(-1.1, -3.6, -3.6), V(1.1, 3.6, 3.6)); this.wheel = Q; for (const s of [-1, 1]) Q.add(tor(V(s * .56, 0, 0), X1, 2.95, .17, 1.3), 'bar', { k: .08 }); Q.add(cyl(V(-.95, 0, 0), V(.95, 0, 0), .42, .08), 'metal', { k: .1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), z = Math.sin(a); Q.add(box(V(0, c * 2.95, z * 2.95), V(.62, .34, .06), .03, new THREE.Quaternion().setFromAxisAngle(X1, a)), 'metal', { k: .05 }); if (i % 2) for (const s of [-1, 1]) Q.add(cap(V(s * .5, 0, 0), V(s * .56, c * 2.8, z * 2.8), .12, .09), 'metal', { k: .08 }); } }
    // 尾巴：拖著一截斷掉的管
    const T = this.segs[TAIL]; T.bounds(V(-4.6, -5, -7.4), V(4.6, 3.4, 14)); T.add(cap(V(0, -.9, 6), V(0, -2.6, 12), 1.5, .8), 'metal', { k: .8 }).add(cap(V(0, -.3, 6), V(0, -2.0, 12.6), 1.3, .7), 'vine', { k: .6, pr: .3 });
    // 頭：往前伸的取水口，扁而寬，低低地貼著地
    const F = this.bone('head', null).bounds(V(-5, -3.4, -8.6), V(5, 3, 5.6)); F.free = true;
    // 一個石拱當嘴：外圈白瓷、裡面是黑的，下唇往前伸成溢流口；三顆感光核藏在拱洞深處，中間大兩邊小
    F.add(cap(V(0, .2, 5), V(0, -.5, -1.5), 2.0, 2.2), 'metal', { k: .8 }).add(rough(cyl(V(0, -.85, -5.3), V(0, -.35, 1.6), 3.0, .5), .14, 2.4, 71, .05), 'rock', { k: .9 }).add(box(V(0, -4.9, -2), V(4.4, 1.95, 7), .2), 'rock', { sub: 1, k: .3 }).add(rough(ell(V(0, 1.9, -1.0), V(2.3, .78, 5.0)), .15, 2, 72), 'grass', { k: .6, pr: .1 });
    F.add(cyl(V(0, -.95, -8), V(0, -.95, -3.3), 2.22, .25), 'metal', { sub: 1, k: .2 }).add(arc(V(0, -.95, -5.35), 2.72, .46, .52, -.12, Math.PI + .12, .12), 'armor', { k: .10 }).add(arc(V(0, -.95, -4.75), 2.22, .14, .3, -.2, Math.PI + .2, .05), 'metal', { k: .05 });
    F.add(box(V(0, -2.62, -5.9), V(3.0, .26, 2.0), .18, new THREE.Quaternion().setFromAxisAngle(X1, .13)), 'armor', { k: .18 }).add(rough(box(V(0, -2.5, -2.6), V(2.7, .55, 2.6), .3), .12, 1.8, 73), 'rock', { k: .4 }); for (const x of [-1, 1]) F.add(box(V(x * 2.95, -1.75, -5.7), V(.24, .85, 1.35), .1, new THREE.Quaternion().setFromAxisAngle(X1, .13)), 'armor', { k: .12 }).add(rough(box(V(x * 3.0, .1, -1.6), V(.42, 1.35, 1.5), .2, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -x * .22)), .12, 1.6, 74), 'rock', { k: .3 });
    F.add(rough(box(V(0, 2.1, -5.3), V(.42, .5, .66), .12), .06, 1.2, 75), 'rock', { k: .12 }); for (const [x, l] of [[-1.75, .8], [-1.05, .5], [.75, .62], [1.55, 1.0]]) F.add(ell(V(x, Math.sqrt(Math.max(0, 7.4 - x * x)) - 1.0 - l * .5, -5.95), V(.34, l, .2)), 'vine', { k: .15, pr: .1 });
    F.gripAt = (x, y, z, p) => p.tag === TAGS.grass || p.tag === TAGS.bar || p.tag === TAGS.vine ? 1 : 0;
    [['eyea', 0, -.42, .60], ['eyeb', -1.36, -1.12, .33], ['eyec', 1.36, -1.12, .33]].forEach(([n, x, y, l]) => { const E = this.bone(n, 'head', x, y, -3.75).bounds(V(-1.5 * l - .3, -1.5 * l - .3, -1.4 * l), V(1.5 * l + .3, 1.5 * l + .3, 1)); E.lens = l; E.add(cyl(V(0, 0, .7), V(0, 0, -.5 * l), 1.62 * l, .1), 'metal', { k: .1 }).add(tor(V(0, 0, -.62 * l), V(0, 0, 1), 1.5 * l, .19 * l, 1.6), 'armor', { k: .04 }).add(ell(V(0, 0, -.5 * l), V(1.34 * l, 1.34 * l, .55 * l)), 'glow', { k: .02, pr: .04 }); });
    // 出水口：節與節的接縫、下唇、尾管。牠一直在漏水
    this.spouts = []; for (let k = 0; k < TAIL; k++) for (const s of [-1, 1]) this.spouts.push({ b: this.segs[k], p: V(s * (W[k] - .25), -.75, 6.75), o: V(s, .15, 0), v: 1.1, w: [1.5, .8, 1.9, 1.1, 1.6, .7][(k + (s > 0 ? 2 : 0)) % 6], k: [1, .55, 1, .7, .9, .5][(k * 2 + (s > 0 ? 1 : 0)) % 6] });
    this.spouts.push({ b: T, p: V(0, -2.5, 12.3), o: V(0, -.1, 1), v: 1.8, w: 2.2, k: 1.1 }, { b: F, p: V(-1.5, -2.5, -7.9), o: V(0, 0, -1), v: .8, w: 1.5, k: .75 }, { b: F, p: V(1.2, -2.5, -7.9), o: V(0, 0, -1), v: .8, w: 2.0, k: .95 });
    this.weak = [{ b: this.segs[5], p: V(0, .72, 0), n: V(0, 1, 0), hp: 1, r: 1.3 }, { b: this.segs[2], p: V(-1.9, 8.5, .1), n: V(0, 1, 0), hp: 1, r: 1.3 }, { b: F, p: V(0, 2.85, -2.3), n: V(0, 1, 0), hp: 1, r: 1.3 }]; // 槽面、門樓塔頂、頭頂：一處比一處難到
    for (const w of this.weak) w.b.add(cyl(V(w.p.x, w.p.y - .92, w.p.z), V(w.p.x, w.p.y - .06, w.p.z), 1.25, .15), 'metal', { k: .25, pr: .3 });
  }
  deco(Kit) {
    const kits = {}, trees = [], hd = kits.head = new Kit(); for (let i = 0; i < 13; i++) { const a = .02 + i / 12 * 3.1; hd.bolt(V(Math.cos(a) * 2.75, Math.sin(a) * 2.75 - .95, -5.88), V(0, 0, -1), .08); } for (const [x, t] of [[-1.98, 1], [-1.62, .62], [1.72, 1], [2.02, .4]]) { const y = Math.sqrt(4.7 - x * x) - .95; hd.tube([V(x, lerp(y, -2.4, 1 - t), -5.0), V(x, -2.4, -5.0)], .06, 'metal', 6); } for (const s of [-1, 1]) hd.tube([V(s * 2.2, 1.55, -4.6), V(s * 2.65, 1.9, -2), V(s * 2.3, 1.7, 1.5)], .13, 'metal', 8); // 取水口的直柵與管線
    for (let k = 0; k < N; k++) { const t = kits['seg' + k] = new Kit(), w = W[k], dp = DP[k]; if (k === 2) { for (const e of [-1, 1]) { t.win(V(-1.0, 6.0, .1 + e * 1.5), V(0, 0, e), .15, .3, true).win(V(-2.85, 6.0, .1 + e * 1.5), V(0, 0, e), .15, .3, e > 0); } t.win(V(-3.6, 6.2, .1), V(-1, 0, 0), .2, .34, true); t.tube([V(-3.3, 8.1, .1), V(-3.2, 9.4, .1), V(-3.35, 10.0, .1), V(-3.6, 10.25, .1), V(-3.9, 10.05, .1)], .07, 'metal', 6).lamp(V(-3.9, 10.0, .1), .42).lamp(V(0, 4.45, -1.9), .3).lamp(V(0, 4.45, 1.95), .3); } if (k === 1) for (const s of [-1, 1]) t.box(V(s * 1.12, .75, 0), V(.12, .62, .34), null, 'metal').box(V(s * 1.12, 1.25, 0), V(.2, .2, .42), null, 'metal'); for (const q of this.weak) if (q.b === (k ? this.segs[k] : this.by.head)) (k ? t : hd).valve(q.p, 1.05);
      for (const s of [-1, 1]) { for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const a = .26 + i * .25, r = 3.86, z = e * (6.4 - Math.cos(a) * r), y = -dp - 1.2 + Math.sin(a) * r; if (y > -dp + .1) t.box(V(s * (w + .02), y, z), V(.13, .30, .44), new THREE.Quaternion().setFromAxisAngle(X1, -e * (Math.PI / 2 - a)), 'rock'); } for (let i = 0; i < 4; i++) { const z = -2.1 + i * 1.4; if ((i + k) % 3) t.win(V(s * (w + .08), -dp * .52, z), V(s, 0, 0), .16, .26, (i * 5 + k) % 4 < 2); } t.tube([V(s * (w + .28), .05, -6), V(s * (w + .3), -.12, 0), V(s * (w + .28), .05, 6)], .13, 'metal', 7); for (const z of [-5.2, -1.8, 1.8, 5.2]) t.bolt(V(s * (w + .06), .55, z), V(s, 0, 0), .1); }
      if (k === 2) trees.push({ p: V(2.3, 5.4, .3), n: V(.35, 1, 0), s: .5, v: 1, r: 2, on: 'seg2' }); if (k === 3 || k === 5) trees.push({ p: V((k === 5 ? 1 : -1) * (w - 1.2), .15, k === 5 ? 4 : 3.4), n: V(0, 1, 0), s: k === 3 ? .55 : .4, v: k % 3, r: k * 2.1, on: 'seg' + k }); trees.push({ p: V((k % 2 ? -1 : 1) * (w - 1.1), .1, -4.2), n: V(0, 1, 0), s: .75, v: 10 + (k & 1), r: k, on: 'seg' + k }); }
    return { kits, trees };
  }
  reset(x, z, yaw) {
    Object.assign(this, { yaw, home: { x, z, r: 120 }, st: 'patrol', stT: 0, spd: 0, turn: 0, phase: 0, shake: 0, shT: 0, shN: 0, shP: 0, warn: 0, tired: 0, breath: 0, stomp: null, dead: 0, dieT: 0, hurtT: 0, due: 0, wind: 0, grabT: 0, shNext: 7, hd: 0, nod: 0, look: 0, fk: Array(N).fill(0), eye: { r: .75, g: .92, b: 1, k: 1 }, low: 0, up_: 0, up_v: 0, bank: 0, bankv: 0, ow: 9, owK: 3 }); this.sg = this.segs.map(() => ({ y: 0, yv: 0, r: 0, rv: 0 })); for (const w of this.weak) { w.hp = 1; w.shut = 0; } this.hx = x; this.hz = z;
    const fx = Math.sin(yaw), fz = -Math.cos(yaw); this.trail = []; for (let i = 0; i <= 220; i++) this.trail.push([x - fx * i * .5, z - fz * i * .5]); this.acc = 0; this.ev.length = 0; this.place(0); for (const L of this.legs) { this.homeOf(L, 0); L.pos.copy(L.to); L.sw = -1; } this.place(0); this.ik(); this.solve();
  }
  // 沿著頭走過的路往回量 s 公尺
  along(s) { const t = this.trail, u = clamp((s - this.acc) / .5, 0, t.length - 2), i = Math.floor(u), f = u - i; if (s < this.acc) { const k = s / Math.max(this.acc, 1e-4); return [lerp(this.hx, t[0][0], k), lerp(this.hz, t[0][1], k)]; } return [lerp(t[i][0], t[i + 1][0], f), lerp(t[i][1], t[i + 1][1], f)]; }
  advance(dt) { const d = this.spd * dt; this.hx += Math.sin(this.yaw) * d; this.hz -= Math.cos(this.yaw) * d; this.acc += d; while (this.acc >= .5) { this.acc -= .5; const k = this.acc / Math.max(d, 1e-5); this.trail.unshift([this.hx - Math.sin(this.yaw) * this.acc, this.hz + Math.cos(this.yaw) * this.acc]); if (this.trail.length > 230) this.trail.pop(); } }
  // 每一節的位置：跟著路徑、浮在地形上，跑起來有一道波浪從頭傳到尾
  place(dt) {
    const D = this.data, run = sat(this.spd / 8), H = (x, z) => (D.height(x - 2.5, z) + D.height(x + 2.5, z) + D.height(x, z - 2.5) + D.height(x, z + 2.5)) / 4, S = this.shake, q = this.shP * 3.4; this.sy ??= [];
    if (dt) this.segs.forEach((B, k) => { const g = this.sg[k], o = Math.abs(k - this.owK), u = this.ow - o * .13, hit = u > 0 && u < 1.5 ? Math.exp(-o * .30) * Math.sin(Math.min(1, u / 1.5) * Math.PI) : 0, amp = this.dead ? 0 : 1; spr(g, 'y', amp * (-.34 * DECK[k] * hit * (o ? .55 : 1) - .10 * DECK[k] * this.warn), hit ? 7 : 4.2, .42, dt); spr(g, 'r', this.bank * .8 + amp * .15 * hit * (this.owS || 1) * (k & 1 ? 1 : -.7), 4.6, .40, dt); if (amp && o < 3 && u >= .62 && u - dt < .62) for (const L of this.legs) if (L.k === k) this.ev.push({ type: 'dip', x: L.pos.x, y: L.pos.y - .28, z: L.pos.z, k: 1 - .28 * o }); });
    this.segs.forEach((B, k) => { const g = this.sg[k], s = FRONT + k * GAP, a = this.along(s - 5), b = this.along(s + 5), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, yaw = Math.atan2(a[0] - b[0], -(a[1] - b[1])), wv = this.phase * TAU - k * 1.07, ya = H(...a), yb = H(...b), fk = this.fk[k], hy = (ya + yb) / 2 + lerp(DECK[k] - this.low * DECK[k] * .32, DP[k] - .45, fk) + (.16 + .20 * run) * Math.sin(wv * 2) * run + (.07 + .80 * this.low * this.low) * pant(this.breath - k * .62); this.sy[k] = dt ? damp(this.sy[k], hy, 7, dt) : hy; const lat = S * 1.5 * Math.sin(q - k * .95), rl = S * .24 * Math.sin(q - k * .95 + .9) + .02 * Math.sin(wv) * run + fk * .13 * Math.sin(k * 2.3 + 1) + g.r * (1 - fk), pt = Math.atan2(ya - yb, 10) + SLOPE[k] * (1 - fk) * (1 - .32 * this.low) + .025 * Math.cos(wv * 2) * run; B.p.set(x + Math.cos(yaw) * lat, this.sy[k] + g.y * (1 - fk), z + Math.sin(yaw) * lat); B.q.setFromEuler(_e.set(pt, -yaw - S * .13 * Math.cos(q - k * .95), rl, 'YXZ')); B.m.compose(B.p, B.q, V(1, 1, 1)); B.yaw = yaw; });
    const F = this.by.head, g = H(this.hx, this.hz), y = g + 5.6 - this.low * 1.5 + (this.hd || 0) + .3 * Math.sin(this.phase * TAU * 2) * run + (.12 + .75 * this.low * this.low) * pant(this.breath + .6) + this.up_ * 2.6 - this.warn * 1.3; this.hy = dt ? damp(this.hy, y, 6, dt) : y; F.p.set(this.hx, this.hy, this.hz); F.q.setFromEuler(_e.set(-.10 + .05 * Math.sin(this.breath * .7) + (this.nod || 0) + .30 * this.up_ + (.06 + .16 * this.low) * this.low * pant(this.breath + .1), -this.yaw - (this.look || 0), .08 * (this.turn || 0) * 4 + S * .2 * Math.sin(q + 1), 'YXZ')); F.m.compose(F.p, F.q, V(1, 1, 1)); this.x = this.segs[3].p.x; this.z = this.segs[3].p.z;
  }
  homeOf(L, lead) { const B = this.segs[L.k], c = Math.cos(B.yaw), s = Math.sin(B.yaw), v = this.spd * lead, x = B.p.x + L.s * L.out * c + s * v, z = B.p.z + L.s * L.out * s - c * v; L.to.set(x, this.data.height(x, z) + .28, z); return L.to; }
  gait(dt) {
    const f = this.spd < .25 ? 0 : lerp(.42, 1.12, sat(this.spd / 8.5)); this.phase = (this.phase + dt * f) % 1; const duty = .60; // 著地比例
    for (const L of this.legs) { if (L.sw < 0) { const p = (this.phase + 1 - L.ph) % 1, B = this.segs[L.k], far = Math.hypot(L.pos.x - B.p.x, L.pos.z - B.p.z) > L.out + 3.4; if (!(p > duty && p < duty + .16 && f) && !far) continue; if (f === 0 && !far) continue; L.from.copy(L.pos); L.sw = 0; L.dur = f ? (1 - duty) / f : .5; }
      L.sw += dt / L.dur; const s = Math.min(1, L.sw), left = (1 - s) * L.dur; this.homeOf(L, left + (f ? duty / f / 2 : 0)); L.pos.lerpVectors(L.from, L.to, smooth(0, 1, s)); L.pos.y += (.7 + .16 * this.spd) * Math.sin(Math.PI * s); if (s >= 1) { L.pos.copy(L.to); L.sw = -1; const g = this.sg[L.k], w = .5 + .5 * sat(this.spd / 7); g.yv -= .95 * w; g.rv -= L.s * .16 * w; this.ev.push({ type: 'patter', x: L.pos.x, y: L.pos.y - .28, z: L.pos.z, k: .25 * DECK[L.k] / 8 }); } }
  }
  ik() { const a = V(), p = V(), c = V(); for (const L of this.legs) { const B = this.segs[L.k]; a.copy(L.hip).applyMatrix4(B.m); p.set(L.s, .55, -.12).transformDirection(B.m); c.copy(L.pos); leg2(a, c, L.l1, L.l2, p, L.U, L.S); } }
  solve() { for (const b of this.bones) { if (!b.free) { b.m.compose(b.p, b.q, V(1, 1, 1)); if (b.parent) b.m.premultiply(b.parent.m); } b.inv.copy(b.m).invert(); } }
  // ---- 行為 ----
  go(st) { this.st = st; this.stT = 0; }
  get open() { return this.weak.reduce((a, w) => a + (w.hp <= 0 ? 1 : 0), 0); }
  near(A) { let m = 1e9; for (const B of this.segs) m = Math.min(m, Math.hypot(B.p.x - A.x, B.p.z - A.z)); return m; }
  think(dt, A) {
    const H = this.home, a = Math.atan2(this.hz - H.z, this.hx - H.x) + .5, e = wrap(Math.atan2(H.x + Math.cos(a) * H.r - this.hx, -(H.z + Math.sin(a) * H.r - this.hz)) - this.yaw), d = A ? this.near(A) : 1e9, slow = 1 - .2 * this.open; let v = 0, w = clamp(e * .4, -.17, .17), low = 0;
    if (A?.on) { this.grabT += dt; if (this.st !== 'carry' && this.st !== 'hurt') this.go('carry'); } else this.grabT = 0;
    switch (this.st) {
      case 'notice': v = .6; w = 0; if (this.stT > 2.1 || d < 16) this.go('flee'); break; // 先停住、抬頭看清楚，才拔腿跑
      case 'flee': v = 8.3 * slow; this.wind += dt; if (this.wind > 24 - 5 * this.open) this.go('rest'); if (d > 150) this.go('patrol'); break;
      case 'rest': low = smooth(.5, 3, this.stT); w = 0; if (this.stT > 13) { this.wind = 0; this.go(d < 70 ? 'flee' : 'patrol'); } break; // 喘：整條伏低，尾巴幾乎貼地
      case 'carry': v = 6.2 * slow; if (!A?.on && this.stT > 1) this.go('flee'); break;
      case 'hurt': v = 1.5; low = .35; if (this.stT > 2.7) { this.go(A?.on ? 'carry' : 'flee'); if (A?.on && this.due && this.shT <= 0) this.startShake(4.1); this.due = 0; } break;
      default: v = 4; this.wind = Math.max(0, this.wind - dt); if (d < 62) { this.go('notice'); this.ev.push({ type: 'notice' }); }
    }
    this.spd = damp(this.spd, v, .8, dt); this.turn = damp(this.turn, w * sat(this.spd / 3), 1.4, dt); this.low = damp(this.low, low, 1.6, dt);
    if (this.shT > 0) { this.shT -= dt; const T = this.shDur, u = T - this.shT; this.warn = smooth(0, .3, u) * (1 - smooth(1.2, 1.5, u)); this.shake = smooth(1.15, 1.8, u) * (1 - smooth(T - .9, T, u)); if (u > 1.2 && !this.shOn) { this.shOn = 1; this.ev.push({ type: 'shake' }); } if (this.shT <= 0) { this.shake = this.warn = 0; this.shNext = 8 + 4 * Math.abs(Math.sin(this.t * 1.7)); } }
    else if (this.st === 'carry' && this.grabT > 7) { this.shNext -= dt; if (this.shNext < 0) this.startShake(); }
    this.hurtT = Math.max(0, this.hurtT - dt); const hk = this.hurtT / 2.5, an = Math.max(hk, this.warn, this.shake, this.st === 'flee' ? .5 : 0), E = this.eye; E.r = damp(E.r, lerp(.62, 1.5, Math.max(an * .7, hk)), 2, dt); E.g = damp(E.g, lerp(.9, .55, hk), 2, dt); E.b = damp(E.b, lerp(1.1, .25, Math.max(an * .8, hk)), 2, dt); this.nod = damp(this.nod, .22 * this.low - .2 * this.warn, 3, dt); this.ow += dt; const wh = smooth(0, .3, this.ow) * (1 - smooth(.5, 1.7, this.ow)); spr(this, 'up_', Math.max(this.st === 'notice' ? 1 : 0, wh * 1.2), this.st === 'hurt' ? 6 : 2.6, .7, dt); spr(this, 'bank', clamp(this.turn * this.spd * .13, -.16, .16), 2.4, .8, dt);
    this.look = damp(this.look, (this.st === 'rest' || this.st === 'notice') && A ? clamp(wrap(Math.atan2(A.x - this.hx, -(A.z - this.hz)) - this.yaw), -.7, .7) : 0, this.st === 'notice' ? 2.6 : 1.2, dt);
  }
  startShake(d = 5.2) { this.shDur = this.shT = d; this.shOn = 0; this.shN++; this.due = 0; this.ev.push({ type: 'inhale' }); }
  hit(w, power) { w.hp = Math.max(0, w.hp - power); w.shut = 1.1; this.hurtT = 2.5; if (this.ow > .9) { this.ow = 0; this.owS = -(this.owS || 1); this.owK = Math.max(0, this.segs.indexOf(w.b)); } if (!this.due) { this.go('hurt'); this.due = 1; } this.ev.push({ type: 'hurt', k: power, done: w.hp <= 0 }); if (this.weak.every(q => q.hp <= 0)) { this.dead = 1; this.dieT = 0; this.shake = this.warn = this.shT = 0; this.ev.push({ type: 'fall' }); } }
  // 倒下：慢下來，從尾到頭一節節跪下去；頭最後一個，抬起來望一眼，再放下
  die(dt) {
    const t = this.dieT += dt; this.ow += dt; spr(this, 'up_', 0, 2, 1, dt); spr(this, 'bank', 0, 2, 1, dt); this.spd = damp(this.spd, 0, .9, dt); if (t > 5) this.spd = 0; this.turn = damp(this.turn, 0, 2, dt); this.low = damp(this.low, 0, 2, dt); this.look = damp(this.look, 0, 1, dt);
    for (let k = 0; k < N; k++) { const t0 = 2.4 + (TAIL - k) * .95, u = sat((t - t0) / 1.15); this.fk[k] = u * u * (1.4 - .4 * u); if (t >= t0 + 1.1 && t - dt < t0 + 1.1) this.ev.push({ type: 'knee', x: this.segs[k].p.x, z: this.segs[k].p.z, k: .8 }); }
    const up = smooth(8.2, 9.8, t) * (1 - smooth(10.6, 12.6, t)), dn = smooth(10.8, 12.9, t); this.hd = 1.8 * up - 3.4 * dn; this.nod = .42 * up - .06 * dn; if (t >= 12.8 && t - dt < 12.8) this.ev.push({ type: 'settle', x: this.hx, z: this.hz, k: 1 }, { type: 'knee', x: this.hx, z: this.hz, k: 1 }); const f = this.eye; f.k = (1 - smooth(9.5, 13.2, t)) * (t > 7 && t < 9.4 ? .75 + .25 * Math.sin(t * 23) : 1); f.r = damp(f.r, .8, 1, dt); f.g = damp(f.g, .9, 1, dt); f.b = damp(f.b, 1, 1, dt);
  }
  update(dt, o) {
    this.keep(); this.t += dt; valves(this, dt); this.stT += dt; { const o = this.breath; this.breath += dt * (1.1 + 1.6 * this.low); if (this.low > .45 && !this.dead && Math.floor((this.breath - .9) / TAU) > Math.floor((o - .9) / TAU)) { const m = V(0, -.4, -6.4).applyMatrix4(this.by.head.m); this.ev.push({ type: 'pant', x: m.x, y: m.y, z: m.z, k: this.low, yaw: this.yaw + (this.look || 0) }); } } // 每吐一口氣，嘴裡噴出一團水霧
    if (this.dead) this.die(dt); else this.think(dt, o); this.wa = ((this.wa || 0) - dt * this.spd / 3.1) % TAU; this.wheel.q.setFromAxisAngle(X1, this.wa); this.yaw += this.turn * dt; this.shP += dt * this.shake; this.advance(dt); this.place(dt); this.gait(dt); this.ik(); this.solve();
  }
  // ---- 給提示、碎土、自動遊玩用 ----
  crumb(R, o) { const B = this.segs[R() * N | 0], s = R() < .5 ? -1 : 1; return o.set(s * 3, .6, (R() - .5) * 12).applyMatrix4(B.m); }
  jets(R, o) { const L = this.weak.filter(w => w.hp <= 0); if (!L.length) return null; const w = L[R() * L.length | 0]; return o.copy(w.p).applyMatrix4(w.b.m); }
  hintAt(on, A, R, o) { if (on) { const w = this.weak.find(q => q.hp > 0), t = R() * TAU; return w && o.set(w.p.x + Math.cos(t) * 1.1, w.p.y + .2, w.p.z + Math.sin(t) * 1.1).applyMatrix4(w.b.m); } const s = R() < .5 ? -1 : 1; return o.set(s * 3.2, -1.6 + R() * 2, (R() - .5) * 9).applyMatrix4(this.segs[TAIL].m); }
  restAt(b) { return /seg|head/.test(b.name); }
  autoTarget(p) { const B = this.segs[TAIL], l = V(p.x, B.p.y, p.z).applyMatrix4(B.inv), s = l.x < 0 ? -1 : 1, q = V(s * (l.z > 7 ? 6.5 : 4.6), 0, -3 - this.spd * 1.2).applyMatrix4(B.m); return { x: q.x, z: q.z }; }
  autoReady() { return this.st === 'rest' && this.stT < 9; }
  autoGround(me) { const B = this.segs[TAIL], l = me.clone().applyMatrix4(B.inv), s = l.x < 0 ? -1 : 1; return V(s * 2.4, -1, clamp(l.z, -4, 4)).applyMatrix4(B.m); }
  autoStep(n, b, m, l) {
    const w = this.weak.find(q => q.hp > 0); if (!w) return null; const wk = this.segs.indexOf(w.b); if (n === 'head' || /^eye/.test(n)) return w.b === this.by.head ? { b: 'head', p: w.p, w, say: '頭頂', grab: m.mode === 'climb' || m.wall > .08 } : { b: 'head', p: V(0, 2.6, 9), say: '從頭上回來' }; if (n === 'wheel') return { b: 'seg1', p: V((l.x < 0 ? -1 : 1) * 2.4, .4, wk < 1 ? -6 : 6), say: '離開水車', grab: false }; if (!/^seg/.test(n)) { const k = +(n.match(/\d/) || [0])[0]; return { b: 'seg' + k, p: V(0, 2, 0), up: .8, grab: true, say: '往上爬' }; }
    const k = +n.slice(3), hw = W[k], deck = l.y > .9 && Math.abs(l.x) < hw - .3, steep = m.mode === 'climb' ? !(deck && l.y < 3) : !deck && m.wall > .08; /* 在塔壁上不能放 */ /* 已經在槽面上就放手站著走，不要抓著環不放 */
    if (k === 2 && wk === 2) { /* 爬門樓：從右邊的垂藤上到平台，再往左爬上塔頂 */ if (l.y > 8) return { b: n, p: w.p, w, say: '塔頂', grab: m.mode === 'climb' }; if (l.y > 5.3 && l.x > -.4 && Math.abs(l.z) < (m.mode === 'climb' && l.x > 1.1 ? 1.2 : 2)) { const far = l.x > 1.1; return { b: n, p: V(-.9, far ? 6.6 : 9.4, .1), up: !far && m.mode === 'climb' ? .8 : 0, grab: !far, say: '爬塔' }; } const e = l.z < 0 ? -1 : 1; if (m.mode === 'climb' && l.y > 1.0 && Math.abs(l.z) < 3) return { b: n, p: V(l.y > 4.6 ? 1.6 : 2.7, 7, e * .8), up: .8, grab: true, say: '爬門樓' }; return { b: n, p: V(2.7, 1.6, e * (Math.abs(l.x - 2.7) > 1 ? 3 : 1.7)), grab: Math.abs(l.x - 2.7) < 1, say: '走到垂藤下' }; } if (m.mode === 'climb' && (l.y < .5 && Math.abs(l.x) > hw - .8 || Math.abs(l.x) > hw)) return { b: n, p: V(0, 2.2, clamp(l.z, -4, 4)), up: .75, grab: true, say: '翻上槽面' }; if (k === wk) return { b: n, p: w.p, w, say: '弱點 ' + k, grab: steep }; const dir = wk < k ? -1 : 1; return { b: n, p: k === 1 && l.z * -dir > -3.6 ? V((l.x < 0 ? -1 : 1) * 2.05, .3, Math.abs(l.x) > 1.6 ? dir * 9 : l.z + dir * .6) /* 從水車旁邊繞過去 */ : V(clamp(l.x, -1, 1) * .5, .3, dir * 9), say: '沿槽走 ' + k, grab: steep };
  }
  y0() { return this.segs[3].p.y - DECK[3]; }
}
