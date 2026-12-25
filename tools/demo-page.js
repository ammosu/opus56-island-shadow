// 精華片的分鏡（在頁面裡跑，由 tools/demo.mjs 載入）。畫面都是遊戲自己跑出來的：固定亂數種子讓自動遊玩打到 find 說的那一刻，記下是第幾格，再重打一次，停在前 lead 秒開始錄。
// 每段：sec 秒數、two 第二戰、hour 出發的時刻、find 要等的那一刻、lead 提早幾秒、tick 每格另外做的事、cam 自訂鏡位（不給就用遊戲的鏡頭）
import { U } from '../src/render/glsl.js';
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const seed = () => { let k = 7919; Math.random = () => { k = k + 0x6D2B79F5 | 0; let t = Math.imul(k ^ k >>> 15, 1 | k); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const fresh = (g, S) => { seed(); g.simInput = null; g.quest.sim = null; g.auto = false; g.state = 'ride'; g.finaleDone = false; g.finSide = g.finGo = null; g.finGo2 = g.finaleAt = g._said = g._bell = 0; g.blend = g.pul = null; g.fade = 1; g.fx.flare = 0; U.uPulse.value.w = 0; g.ui.toast?.classList.remove('show'); g.hideUI = false; g.time = 100; g.reset(S.hour || 5.3); g.quest.ai = null; if (S.two) { const Q = g.quest; Q.load(1); Q.ch = 1; Q.phase = 'travel'; Q.sinkT = 1; Q.sink = 460; g.phys.reset(-560, -560, -2.2, 6); g.cam.snap(); } if (S.title) g.state = 'title'; else g.auto = true; };
const aim = (g, e, t, fov) => { const c = g.camera; c.position.set(e.x, Math.max(e.y, g.data.height(e.x, e.z) + .3), e.z); c.up.set(0, 1, 0); c.lookAt(t.x, t.y, t.z); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
const on = g => g.quest.off && g.quest.man.on, hp = (g, i) => g.quest.col.weak[i].hp, die = (g, t) => g.quest.col.dead && g.quest.col.dieT >= t;
export const SHOTS = {
  開場: { sec: 3.4, title: 1, find: (g, n) => n >= 60 * 5, lead: 0, tick(g, t) { if (t >= 1.5 && g.state === 'title') { g.auto = true; g.begin(); } } },
  趕路: { sec: 3.2, find: g => g.quest.t > 40 && g.quest.phase === 'travel' && g.quest.light > .9, lead: 1.7 },
  負丘登場: { sec: 4, find: g => g.quest.phase === 'intro' && g.quest.pt > .1, lead: 0 },
  腳邊仰望: { sec: 2.8, find: g => g.quest.off && g.quest.offT > .7, lead: 0, cam(g, t) { const Q = g.quest, m = Q.man, c = Q.col, q = m.mid(m.p.clone()), h = (x, z) => g.data.height(x, z); /* 跟在人後面、貼著草，視線從人慢慢抬到肚子；人一直留在畫面下緣當比例尺 */ const L = c.legs.reduce((a, b) => b.pos.distanceTo(q) < a.pos.distanceTo(q) ? b : a).pos, dx = L.x - q.x, dz = L.z - q.z, l = Math.hypot(dx, dz) || 1; const D = this.d ??= { x: dx / l, z: dz / l }, k = sm(.1, 2.5, t), e = { x: q.x - D.x * 4.2 + D.z * .9, z: q.z - D.z * 4.2 - D.x * .9 }; e.y = Math.max(h(e.x, e.z) + 1.0, q.y - .5); const f = Math.hypot(q.x - e.x, q.z - e.z), p = mix(.12, .46, k); aim(g, e, { x: q.x, y: e.y + Math.tan(p) * f, z: q.z }, 66); }, end() { this.d = null; } },
  攀爬與甩動: { sec: 4, find: g => on(g) && g.quest.man.mode === 'climb' && /thigh/.test(g.quest.man.b?.name) && g.quest.man.tMode > 1.6, lead: 0, tick(g, t) { if (t >= .2 && !this.done) { this.done = 1; g.quest.col.startShake(4.6); } }, end() { this.done = 0; } },
  拔出弱點: { sec: 3.8, find: g => hp(g, 0) <= 0 && hp(g, 1) < .3 && g.quest.man.charge > .3, lead: 0, end(g) { if (hp(g, 1) > 0) throw new Error('這一下沒有打開閥'); } },
  負丘倒下: { sec: 3.4, find: g => die(g, 7.6), lead: 0 },
  光離開: { sec: 2.2, find: g => die(g, 13.6), lead: 0 },
  長渠登場: { sec: 3.2, two: 1, hour: 14.6, find: g => g.quest.phase === 'intro' && g.quest.pt > .1, lead: 0 },
  並追與飛撲: { sec: 4.6, two: 1, hour: 14.6, find: on, lead: 3 },
  塔頂: { sec: 2.6, two: 1, hour: 14.6, find: g => hp(g, 0) <= 0 && g.quest.man.wk === g.quest.col.weak[1] && g.quest.man.charge > .3, lead: 0 },
  長渠倒下: { sec: 2.8, two: 1, hour: 14.6, find: g => die(g, 6.4), lead: 0 },
  結局: { sec: 4.6, two: 1, hour: 14.6, find: g => g.finT > 25, lead: 0 },
};
const WARM = 60; let S, g, t, log, frozen = 0;
// 假的聲音模組：把每一格餵進去的狀態記下來，之後離線重算成音軌，畫面與聲音才會對齊
const flat = o => { const r = {}; for (const k in o) if (['number', 'string', 'boolean'].includes(typeof o[k])) r[k] = o[k]; return r; };
const rec = L => ({ ctx: {}, on: true, music: true, prep() { }, start() { }, sleep() { }, event(e) { L.at(-1)?.ev.push(flat(e)); }, update(dt, p, v) { L.push({ ev: [], p: { speed: p.speed, ground: p.ground, surf: p.surf, grass: p.grass, bush: p.bush, cad: p.cad, crank: p.crank, skid: p.skid }, v: { ...flat(v), t: undefined, sheep: v.sheep ? { ...v.sheep } : null } }); } });
const still = async n => { if (n % 4000 === 3999) await new Promise(r => setTimeout(r)); };
export async function begin(name) {
  g = window.__game.game; g.manual = true; S = SHOTS[name]; g.sound = rec([]); let n = 0; fresh(g, S);
  for (; !S.find(g, n); n++) { if (n > 60 * 700) throw new Error(name + '：等不到那一刻，停在 ' + g.quest.phase); g.update(1 / 60); await still(n); }
  const stop = Math.max(0, n - Math.round(S.lead * 60)); if (stop !== n || S.title) { fresh(g, S); for (let i = 0; i < stop - WARM; i++) { g.update(1 / 60); await still(i); } } t = -1e3; for (let i = 0; i < 30; i++) g.draw(0);
  if (stop !== n || S.title) for (let i = Math.max(0, stop - WARM); i < stop; i++) { g.update(1 / 60); if (i > stop - 40) g.draw(1 / 60); } else for (let i = 0; i < 20; i++) g.draw(i ? 0 : 1 / 60);
  g.sound = rec(log = []); g.sound.update(0, g.phys, {}); log.length = 0; t = 0; for (const a of document.getAnimations()) a.finish?.(); frozen = 0; return Math.round(S.sec * 60);
}
export function frame(draw = true) { S.tick?.(g, t); g.update(1 / 60); S.cam?.call(S, g, t); if (draw) g.draw(1 / 60); t += 1 / 60; /* 介面的淡入淡出也照影格走，不照真實時間 */ for (const a of document.getAnimations()) { a.pause(); const e = a.effect.getComputedTiming().endTime, c = (+a.currentTime || 0) + 1000 / 60; if (c >= e) a.finish(); else a.currentTime = c; } const p = g.phys, Q = g.quest; return { kmh: Math.round(p.speed * 3.6), lean: Q.phase + (Q.off ? Q.man.mode : ''), air: false, crash: !!p.crash && !Q.off }; }
export function finish() { S.end?.(g); return log; }
