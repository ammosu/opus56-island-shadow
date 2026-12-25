// 自動遊玩：只透過和玩家相同的輸入（騎車、下車、方向、抓、蓄力）。看人現在在哪根骨頭上決定下一步，掉下來會自己重來
import { V, clamp } from '../colossus/rig.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class AutoPlay {
  constructor(q) { this.q = q; this.t = 0; this.log = []; this.stuck = 0; this.lp = V(); this.wob = 0; this.falls = 0; }
  note(s) { if (this.last !== s) { this.last = s; this.log.push([+this.q.t.toFixed(1), s]); } }
  // 像人手一樣不完美（只給檢查工具用，Q.hum = 1）：方向慢慢偏、偶爾停一下、按得早或晚。沒有這個，換亂數種子等於同一場重打
  human(o, dt, bike) {
    const k = this.q.hum; if (!k) return o; const h = this.hm ??= { a: 0, to: 0, t: 0, wait: Math.random() * 2.5, next: 3 }, R = Math.random;
    if ((h.t -= dt) < 0) { h.t = .5 + R() * 1.6; h.to = (R() + R() + R() - 1.5) * (bike ? .16 : .42) * k; } h.a += (h.to - h.a) * Math.min(1, dt * 3);
    if (h.wait > 0) h.wait -= dt; else if ((h.next -= dt) < 0) { h.next = 3 + R() * 9; h.wait = (.15 + R() * .75) * k; }
    if (bike) { o.steer = clamp(o.steer + h.a, -1, 1); if (h.wait > 0) { o.pedal = 0; o.sprint = false; } return o; }
    if (h.wait > 0) { o.dx = o.dz = o.y = 0; o.dir = null; o.jump = false; return o; }
    const s = Math.sin(h.a), c = Math.cos(h.a), x = o.dx, z = o.dz; o.dx = x * c - z * s; o.dz = x * s + z * c; if (o.dir) o.dir.applyAxisAngle(this.q.man.mode === 'climb' ? this.q.man.n : V(0, 1, 0), this.q.man.mode === 'climb' ? h.a : -h.a); return o;
  }
  // 騎車指令
  ride(o) {
    const Q = this.q, g = Q.g, p = g.phys, c = Q.col; Object.assign(o, { pedal: 1, brake: 0, steer: 0, sprint: false, hop: false }); if (Q.phase === 'end' || Q.phase === 'after' || !c) { o.pedal = 0; return o; } const tg = c.autoTarget ? c.autoTarget(p) : { x: c.x, z: c.z }, d = Math.hypot(tg.x - p.x, tg.z - p.z); let a = Math.atan2(tg.x - p.x, -(tg.z - p.z)); const look = 5 + p.speed * 1.6; g.data.obstacles(p.x + Math.sin(p.yaw) * look * .6, p.z - Math.cos(p.yaw) * look * .6, look * .6, b => { const dx = b.x - p.x, dz = b.z - p.z, f = dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw), s = dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw); if (f > 0 && Math.abs(s) < b.r + 1.3) a += (s > 0 ? -1 : 1) * 1.1; });
    o.steer = clamp(wrap(a - p.yaw) * 2.2, -1, 1); o.sprint = d > 120 || c.autoReady && Q.phase === 'fight' && d > 5; this.note('騎車 ' + Q.phase); if (this.q.t > (this.bt || 0)) { this.bt = Q.t + 45; Q.bell(); } if (c.autoReady && Q.phase === 'fight' && !p.crash && p.speed > 4 && c.dist(p.x, p.y + .9, p.z) < 3.2 && this.q.t > (this.lt || 0)) { this.lt = this.q.t + 3; this.note('並排撲上'); Q.act(); return o; } if (d < (c.autoReady ? 14 : 26) && Q.phase === 'fight' && (!c.autoReady || c.autoReady())) { o.pedal = 0; o.brake = 1; if (p.speed < 2.4 && !p.crash) Q.act(); } return o;
  }
  // 下車之後的指令
  walk(dt) {
    const Q = this.q, m = Q.man, c = Q.col, me = m.mid(V()), out = { x: 0, y: 0, dx: 0, dz: 0, grab: false, jump: false, act: false }; if (!c || c.dead) { if (c?.dead) { out.grab = m.on && c.dieT < 13; if (c.settled && Q.phase !== 'fall') this.home(out, me); else this.note('放倒'); } return out; }
    const go = (q, up = 0) => { const dx = q.x - me.x, dy = q.y - me.y, dz = q.z - me.z, l = Math.hypot(dx, dz) || 1; out.dx = dx / l; out.dz = dz / l; out.y = 1; out.dir = V(dx, dy, dz).normalize(); if (up) out.dir.lerp(V(0, 1, 0), up).normalize(); return l; }, at = (b, p) => p.clone().applyMatrix4(c.by[b].m);
    if (!m.on) { // 在地上：找一隻踩穩的前腳
      if (m.mode === 'air' || m.mode === 'roll') { out.grab = true; this.note('騰空'); return out; } if (c.autoReady && !c.autoReady() && c.autoGround(me).distanceTo(me) > 9) { this.home(out, me); return out; } this.note('跑向腳邊'); const S = c.stomp, F = c.autoGround ? c.autoGround(me) : null; let L = null, bd = 1e9; if (!F) for (const q of c.legs) { if (S?.L === q && S.t < 3.6 || q.sw >= 0) continue; const d = Math.hypot(q.pos.x - me.x, q.pos.z - me.z) + (q.i > 1 ? 8 : 0); if (d < bd) { bd = d; L = q; } } const tgt = F || L?.pos; if (!tgt) return out; const d = go(tgt); if (S && S.t < 3.6) { const e = Math.hypot(S.L.to.x - me.x, S.L.to.z - me.z); if (e < 11) { out.dx = (me.x - S.L.to.x) / e; out.dz = (me.z - S.L.to.z) / e; } } out.grab = d < 8 && m.stam > .6; return out; }
    const b = m.mode === 'climb' ? m.b : m.sup?.b; if (!b) return out; const n = b.name; out.grab = m.mode === 'climb' || c.warn > .1 || c.shake > .05; const calm = !(c.shake > .12 || c.warn > .5 && m.mode === 'climb'); if (m.mode === 'foot' && m.stam < .9 && c.restAt?.(b) !== false && calm) { this.note('休息 ' + n); return out; } if (!calm) { this.note('撐住'); return out; }
    const step = c.autoStep(n, b, m, me.clone().applyMatrix4(b.inv), me.clone().applyMatrix4((c.by.body || c.bones[0]).inv)); if (!step) return out; this.note(step.say || n); if (step.w?.shut > 0 && me.distanceTo(at(step.b, step.p)) < 2.6) { this.note('等閥打開'); return out; } if (m.wk && m.wk === step.w) { out.act = m.charge < .99 && m.strike <= 0; out.grab = m.mode === 'climb'; return out; } go(at(step.b, step.p), step.up || 0); if (step.grab) out.grab = true; else if (step.grab === false && c.warn <= .1 && c.shake <= .05) out.grab = false; /* 腳下就是平的，放手站著 */
    // 卡住就左右繞一下
    this.t += dt; if (this.t > 1.2) { this.stuck = me.distanceTo(this.lp) < .4 + (c.spd || 0) * 1.2 && m.tMode > 1 ? this.stuck + 1 : 0; this.lp.copy(me); this.t = 0; if (this.stuck > 2) { this.wob = 1.4 * (Math.random() < .5 ? -1 : 1); this.wt = 1.6; this.stuck = 0; if (m.mode === 'foot') out.jump = true; } } if ((this.wt = (this.wt || 0) - dt) > 0) { const s = Math.sin(this.wob), k = Math.cos(this.wob), x = out.dx, z = out.dz; out.dx = x * k - z * s; out.dz = x * s + z * k; if (out.dir) { out.dir.applyAxisAngle(m.mode === 'climb' ? m.n : V(0, 1, 0), this.wob); } } return out;
  }
  // 倒下之後：走下來、回到車上
  home(o, me) { const Q = this.q, m = Q.man, p = Q.g.phys, d = Math.hypot(p.x - me.x, p.z - me.z); this.note('回到車上'); if (m.on && d < 2.55 && m.mode === 'foot') Q.act(); else if (m.on || d > 6) { if (Q.calling <= 0) Q.calling = 12; const ex = p.x - me.x, ez = p.z - me.z; o.dx = ex / d; o.dz = ez / d; o.y = 1; o.dir = V(ex, m.on ? -8 : 0, ez).normalize(); o.grab = m.mode === 'climb'; } else if (d > 2.2) { o.dx = (p.x - me.x) / d; o.dz = (p.z - me.z) / d; o.y = 1; } else Q.act();
    // 被腿或身體擋住：換個方向繞，順便跳一下
    this.ht = (this.ht || 0) + 1 / 60; if (this.ht > 1.5) { if (me.distanceTo(this.lp) < .7 && d > 2.4) { this.hw = (Math.random() < .5 ? -1 : 1) * (1 + Math.random()); this.hn = 2.5; o.jump = true; } this.lp.copy(me); this.ht = 0; } if ((this.hn = (this.hn || 0) - 1 / 60) > 0) { const s = Math.sin(this.hw), k = Math.cos(this.hw), x = o.dx, z = o.dz; o.dx = x * k - z * s; o.dz = x * s + z * k; o.dir?.applyAxisAngle(V(0, 1, 0), -this.hw); } }
}
