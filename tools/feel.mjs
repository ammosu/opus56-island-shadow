// 手感量測：node tools/feel.mjs <標籤> [段,段] [strip]。用真的按鍵集合逐格驅動整個遊戲（不畫圖），記錄車、輪、鏡頭與畫面上的車手位置
// 輸出 out/feel_<標籤>.json 與數字表；加 strip 另存遊戲鏡頭連續格 shots/<標籤>_feel_<段>.jpg；曲線用 python3 tools/feel.py <標籤> [對照標籤]。各段平均分到四個分頁同時跑，約 10 秒
import { open } from './lib.mjs'; import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [tag = 'cur', only = '', strip = ''] = process.argv.slice(2); mkdirSync('out', { recursive: true });
// keys：[[起, 迄, 鍵], …]；at：[x, z, yaw, 初速]；fps 可給陣列，模擬不穩的影格
const S = {
  accel: { at: [-1200, 560, 0, 0], T: 9, keys: [[.5, 9, 'KeyW']] },
  sprint: { at: [-1200, 560, 0, 0], T: 9, keys: [[.5, 9, 'KeyW'], [.5, 9, 'ShiftLeft']] },
  steer: { see: [.8, 3.6], at: [-1200, 560, 0, 7], T: 6, keys: [[0, 6, 'KeyW'], [1, 2.5, 'KeyD'], [3.5, 5, 'KeyA']] },
  tap: { at: [-1200, 560, 0, 7], T: 4, keys: [[0, 4, 'KeyW'], [1, 1.12, 'KeyD'], [2, 2.12, 'KeyA']] },
  slalom: { at: [-1200, 560, 0, 9], T: 6, keys: [[0, 6, 'KeyW'], [.5, 1.2, 'KeyD'], [1.2, 1.9, 'KeyA'], [1.9, 2.6, 'KeyD'], [2.6, 3.3, 'KeyA']] },
  slow: { at: [-1200, 560, 0, 0], T: 8, keys: [[.5, 2, 'KeyW'], [2, 7, 'KeyD'], [3, 3.6, 'KeyW'], [5, 5.5, 'KeyW']] },
  brake: { see: [.8, 2.6], at: [-1200, 560, 0, 9], T: 5, keys: [[0, 1, 'KeyW'], [1, 5, 'KeyS']] },
  skid: { see: [1, 2.8], at: [-1200, 560, 0, 9], T: 5, keys: [[0, 1, 'KeyW'], [1, 2.4, 'KeyX'], [1, 2.4, 'KeyD'], [2.4, 5, 'KeyW']] },
  hopTap: { at: [-1200, 560, 0, 7], T: 4, keys: [[0, 4, 'KeyW'], [1, 1.08, 'Space']] },
  hop: { see: [.9, 2.9], at: [-1200, 560, 0, 7], T: 4, keys: [[0, 4, 'KeyW'], [1, 1.4, 'Space']] },
  hopTurn: { see: [.7, 3.2], at: [-1200, 560, 0, 8], T: 5, keys: [[0, 5, 'KeyW'], [1, 1.4, 'Space'], [.8, 2.6, 'KeyD']] },
  rough: { see: [15, 19], at: [0, 880, 0, 6], T: 24, keys: [[0, 24, 'KeyW'], [0, 24, 'ShiftLeft']] },
  down: { see: [13, 15.4], at: [-60, 800, 0, 4], T: 20, keys: [[0, 20, 'KeyW']] },
  reverse: { see: [1.2, 5], at: [-1200, 560, 0, 3], T: 5, keys: [[0, 1, 'KeyS'], [1.6, 5, 'KeyS'], [2.6, 5, 'KeyD']] },
  tree: { see: [.4, 4], at: [396 + 3.4, 201 + 26, 0, 8], T: 4, keys: [[0, 4, 'KeyW']] },
  jitter: { at: [-1200, 560, 0, 8], T: 6, fps: [60, 60, 40, 60, 30, 60, 60, 50], keys: [[0, 6, 'KeyW'], [1, 2, 'KeyD'], [3, 4, 'KeyA']] },
  hz144: { at: [-1200, 560, 0, 8], T: 6, fps: [144], keys: [[0, 6, 'KeyW'], [1, 2, 'KeyD'], [3, 4, 'KeyA']] },
  crash: { see: [2.3, 3.4], at: [396, 201 + 22, 0, 9], T: 6, keys: [[0, 2.4, 'KeyW'], [4.4, 6, 'KeyW']] },
  getup: { see: [4.15, 5.25], at: [396, 201 + 22, 0, 9], T: 6, keys: [[0, 2.4, 'KeyW'], [4.4, 6, 'KeyW']] },
  crash1: { see: [2.3, 3.4], at: [396, 201 + 22, 0, 9], T: 6, cam: 'first', keys: [[0, 2.4, 'KeyW'], [4.4, 6, 'KeyW']] },
  creek: { see: [2.8, 3.9], at: [273.9, -458.7, .703, 7], T: 6, keys: [[0, 6, 'KeyW']] },
  beacon: { see: [2.7, 3.9], at: [390, 210 + 26, 0, 8], T: 4, keys: [[0, 4, 'KeyW']] },
  spin: { see: [.9, 2.6], at: [-60, 800, 0, 13], T: 4, keys: [[0, 4, 'KeyW'], [.4, .9, 'Space'], [.98, 1.8, 'Space'], [.98, 1.8, 'KeyD']] },
  spinFlat: { see: [1.3, 2.5], at: [-1200, 560, 0, 8], T: 4, keys: [[0, 4, 'KeyW'], [1, 1.4, 'Space'], [1.48, 2.4, 'Space'], [1.48, 2.4, 'KeyA']] },
  first: { at: [0, 880, 0, 6], T: 14, cam: 'first', keys: [[0, 14, 'KeyW'], [5, 6, 'KeyD']] },
};
const names = only ? only.split(',') : Object.keys(S), out = {}; const N = Math.min(4, names.length); let bad = 0;
await Promise.all([...Array(N)].map(async (_, w) => { const { b, p, errs } = await open('?manual=1', 960, 540); try { for (const n of names.filter((_, i) => i % N === w)) { await p.evaluate(s => {
  const G = __game.game, P = G.phys, C = G.camera, V3 = C.position.constructor, R = G.rig, D = G.data, rows = [], v = new V3(), WR = .37; G.begin(); G.state = 'ride'; G.blend = null; G.finaleAt = 0; G.input.k.clear(); P.ev.length = 0; P.reset(...s.at); G.acc = 0; G.setCam(s.cam || 'chase'); G.cam.ox = 0; G.cam.oy = .1; G.cam.fov = 58; G.lastW = null;
  for (let i = 0; i < 30; i++) R.update(P, 1 / 60); // 姿勢先收斂
  const ev = [], old = G.sound.event; G.sound.event = function (e, q) { ev.push([+t.toFixed(3), e.type, +(e.imp || e.v || e.j || 0).toFixed(2)]); return old.call(this, e, q); }; let t = 0, i = 0; const F = s.fps || [60];
  window.__feel = { end: () => { G.sound.event = old; return { rows, ev }; }, to: T1 => { while (t < T1) { const dt = 1 / F[i++ % F.length]; G.input.k.clear(); for (const [a, b, k] of s.keys) if (t >= a && t < b) G.input.k.add(k); G.update(dt); t += dt; R.root.updateMatrixWorld(true); C.updateMatrixWorld(); C.updateProjectionMatrix(); C.matrixWorldInverse.copy(C.matrixWorld).invert();
    const wheel = m => { const ax = m.matrixWorld.elements[1] / Math.hypot(...m.matrixWorld.elements.slice(0, 3)); /* 輪軸的垂直分量：含甩尾與搖車的真正傾角 */ v.setFromMatrixPosition(m.matrixWorld); let g = 9; const up = Math.sqrt(1 - ax * ax), hx = Math.sin(P.yaw), hz = -Math.cos(P.yaw); /* 沿輪緣取點：斜坡上輪子貼的是坡面，不是輪軸正下方 */ for (let s = -.24; s < .25; s += .06) g = Math.min(g, v.y - Math.sqrt(WR * WR - s * s) * up - D.height(v.x + hx * s, v.z + hz * s)); return [g, v.x, v.y, v.z]; }; const wf = wheel(R.wF), wr = wheel(R.wR); const q = G.pv; v.set(q.x, q.y, q.z).project(C); const e = C.matrixWorld.elements;
    rows.push({ t, dt, x: q.x, y: q.y, z: q.z, v: P.speed * 3.6, vl: P.vl, yaw: P.yaw, yawV: P.yawV, lean: P.lean, pitch: P.pitch, steer: P.steer, cF: P.cF, cR: P.cR, on: (P.onF ? 1 : 0) + (P.onR ? 1 : 0), acc: P.acc, stand: P.stand, foot: P.foot, cad: P.cad, gf: wf[0], gr: wr[0], sx: v.x, sy: v.y, cx: C.position.x, cy: C.position.y, cz: C.position.z, cyaw: Math.atan2(-e[8], e[10]) , cpitch: Math.asin(Math.max(-1, Math.min(1, -e[9]))), croll: Math.atan2(e[1], e[5]), fov: C.fov, clr: C.position.y - D.height(C.position.x, C.position.z), dist: Math.hypot(C.position.x - q.x, C.position.y - q.y, C.position.z - q.z) }); } } };
  }, S[n]); if (strip) { const fs = [], [a, b] = S[n].see || [0, S[n].T]; for (let k = 0; k < 8; k++) { await p.evaluate(t => { __feel.to(t); __game.game.draw(1 / 60); }, a + (b - a) * (k + .5) / 8); const f = `out/feel_${n}${k}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 90 }); fs.push(f); } execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\ns=Image.new('RGB',(2400,676))\nfor i,f in enumerate(sys.argv[2:]): s.paste(Image.open(f).resize((600,338),1),(i%4*600,i//4*338))\ns.save(sys.argv[1],quality=88)`, `shots/${tag}_feel_${n}.jpg`, ...fs]); }
  await p.evaluate(t => __feel.to(t), S[n].T); out[n] = await p.evaluate(() => __feel.end()); } bad += errs.length; } finally { await b.close(); } }));
writeFileSync(`out/feel_${tag}.json`, JSON.stringify(out)); const rd = (x, k = 2) => +x.toFixed(k), first = (r, f) => r.find(f)?.t ?? NaN, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
for (const n of names) { const { rows: r, ev } = out[n], m = {}; const dd = k => { let s = 0, mx = 0, c = 0; for (let i = 2; i < r.length; i++) { const a = (r[i][k] - r[i - 1][k]) / r[i].dt, b = (r[i - 1][k] - r[i - 2][k]) / r[i - 1].dt, j = Math.abs(a - b); s += j * j; c++; mx = Math.max(mx, j); } return [Math.sqrt(s / c), mx]; };
  m.最高速 = rd(Math.max(...r.map(q => q.v)), 1); m['0→10'] = rd(first(r, q => q.v > 10) - .5); m['0→20'] = rd(first(r, q => q.v > 20) - .5); m.最大傾角 = rd(Math.max(...r.map(q => Math.abs(q.lean))) * 57.3, 0); m.最大側滑 = rd(Math.max(...r.map(q => Math.abs(q.vl)))); const g = r.filter(q => q.on === 2); m.輪陷地cm = rd(-Math.min(0, ...g.map(q => Math.min(q.gf, q.gr))) * 100, 1); m.輪浮空cm = rd(Math.max(0, ...g.map(q => Math.max(q.gf, q.gr))) * 100, 1);
  m.鏡頭離地 = rd(Math.min(...r.map(q => q.clr))); m.鏡頭距離 = `${rd(Math.min(...r.map(q => q.dist)), 1)}–${rd(Math.max(...r.map(q => q.dist)), 1)}`; m.畫面橫移 = `${rd(Math.min(...r.map(q => q.sx)))}…${rd(Math.max(...r.map(q => q.sx)))}`; m.畫面縱移 = `${rd(Math.min(...r.map(q => q.sy)))}…${rd(Math.max(...r.map(q => q.sy)))}`; const jx = dd('sx'), jy = dd('sy'), jp = dd('cpitch'); m.車身畫面抖 = `x ${rd(jx[0], 3)}/${rd(jx[1], 2)} y ${rd(jy[0], 3)}/${rd(jy[1], 2)}`; { const w = dd('yawV'); m.車頭轉速突變 = rd(w[1] * 57.3 / 60, 1) + '°/s／格'; } m.鏡頭俯仰抖 = `${rd(jp[0] * 57.3, 2)}/${rd(jp[1] * 57.3, 1)}°/s`; console.log(`【${n}】`, Object.entries(m).filter(([k, v]) => !(typeof v === 'number' && isNaN(v))).map(([k, v]) => k + ' ' + v).join('　'), '\n   事件', ev.filter(e => !['shift'].includes(e[1])).slice(0, 12).map(e => e.join(':')).join(' ')); }
if (bad) { console.log('console 錯誤', bad); process.exit(1); }
