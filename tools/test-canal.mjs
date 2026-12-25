// 渡槽的數值檢查：落腳滑動、腿搆不搆得到、離地
import { nodeTerrain } from './node-terrain.mjs'; import { Canal, N } from '../src/colossus/canal.js'; import { V } from '../src/colossus/rig.js';
const C = new Canal(nodeTerrain()); C.reset(100, -300, 1); C.think = () => { C.spd += (8 - C.spd) * .02; C.turn = .06 * Math.sin(C.t * .3); }; let slip = 0, over = 0, gap = 0; const pr = C.legs.map(L => L.pos.clone());
const t0 = performance.now(); for (let i = 0; i < 60 * 30; i++) { C.update(1 / 60, null); C.legs.forEach((L, j) => { if (L.sw < 0 && L.was) slip = Math.max(slip, pr[j].distanceTo(L.pos)); L.was = L.sw < 0; pr[j].copy(L.pos); const f = V(0, -L.l2, 0).applyMatrix4(L.S.m).distanceTo(L.pos); over = Math.max(over, f); }); }
console.log('滑動', slip.toFixed(3), '腳構不到最多', over.toFixed(2), 'ms/格', ((performance.now() - t0) / 1800).toFixed(3), '骨頭', C.bones.length, '頭', C.hx.toFixed(0), C.hz.toFixed(0)); C.ev.length = 0;
let s = ''; for (const k of [0, 3, 6]) { const B = C.segs[k], q = V(0, 4, 2).applyMatrix4(B.m); for (let i = 0; i < 80; i++) q.y -= Math.max(.01, C.dist(q.x, q.y, q.z) * .8); s += ` 節${k} 槽面離地 ${(q.y - C.data.height(q.x, q.z)).toFixed(1)} 抓力 ${C.grip(q)}`; } console.log(s);
