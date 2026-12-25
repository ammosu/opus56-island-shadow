// 第一次做某件事會不會卡：node tools/hitch.mjs [寬 高 畫質] [只跑這幾項,逗號分開] [fresh＝沒有舊紀錄的新玩家]　實時跑，每件事記前後 2.2 秒內最長的一格（毫秒）；要獨佔顯示卡
import { open } from './lib.mjs'; const [w = 1920, h = 1080, q = 'high', only = '', fresh = ''] = process.argv.slice(2); const { b, p, errs } = await open('?q=' + q, +w, +h); let bad = 0;
/* 帶著舊紀錄重新載入，才量得到「有幽靈車的玩家」的情況 */ if (!fresh) { await p.evaluate(() => { const g = __game.game, rec = []; for (let i = 0; i < 300; i++) rec.push([1.5, 60, 880 - i * .6, 0, 0, 0, i * .8, 6]); localStorage.setItem('isle.t1', JSON.stringify({ time: 30, rec })); }); await p.reload(); await p.waitForFunction(() => window.__game?.ready); } await p.evaluate(() => { window.__gap = []; let l = performance.now(); const f = t => { const n = performance.now(); __gap.push([n, n - l]); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const act = async (name, fn, wait = 2200) => { if (only && !only.split(',').includes(name)) return; const t = await p.evaluate(() => performance.now()); await p.evaluate(fn); await p.waitForTimeout(wait); const g = await p.evaluate(t => __gap.filter(a => a[0] > t).map(a => a[1]).sort((a, b) => b - a), t); const m = g[0]; if (m > 50) bad++; console.log((m > 50 ? '卡頓' : '順暢').padEnd(4), name.padEnd(14, '　'), '最長', m.toFixed(0).padStart(4), 'ms　次長', g[1].toFixed(0).padStart(4), 'ms　格數', g.length); };
try {
  await p.waitForTimeout(1500); await act('開始騎', () => { __game.game.begin(); __game.game.input.k.add('KeyW'); }); await act('一般騎', () => { });
  await act('點亮信標', () => { const g = __game.game, a = g.fx.beacons[0].P; g.phys.reset(a.x, a.z + 16, 0, 7); g.cam.snap(); });
  await act('進溪水', () => { const g = __game.game, c = g.data.world.creek[300]; g.phys.reset(c[0], c[1] + 9, 0, 6); g.cam.snap(); });
  await act('羊群', () => { const g = __game.game, s = g.life.sheep[0]; g.phys.reset(s.x, s.z + 14, 0, 7); g.cam.snap(); });
  await act('湖面倒影', () => { const g = __game.game, l = g.data.lake; g.phys.reset(l.x - 30, l.z + l.r + 26, 0, 3); g.cam.snap(); });
  await act('第一人稱', () => __game.game.setCam('first')); await act('環繞', () => __game.game.setCam('orbit')); await act('回跟隨', () => __game.game.setCam('chase'));
  await act('開選單', () => __game.game.toggleMenu(true), 900); await act('關選單', () => __game.game.toggleMenu(false), 900);
  await act('相片模式', () => __game.game.togglePhoto()); await act('相片開景深', () => { const g = __game.game; g.photoSet('dof'); g.photoSet('dof'); }); await act('離開相片', () => __game.game.togglePhoto());
  await act('切星夜', () => __game.game.setHour(23.4), 3400); await act('切黃昏', () => __game.game.setHour(19), 2600);
  await act('計時＋幽靈車', () => { const g = __game.game; g.setMode('t1'); const T = g.trial.T, [a, b] = T.from, rec = []; for (let i = 0; i < 300; i++) rec.push([a + 1.5, g.phys.y, b - i * .6, 0, 0, 0, i * .8, 6]); localStorage.setItem('isle.t1', JSON.stringify({ time: 30, rec })); g.setMode('t1'); }, 5200);
  await act('摔車', () => { const g = __game.game; g.phys.reset(-60, 700, 0, 12); g.phys.crashNow?.(); });
  await act('回漫遊', () => __game.game.setMode('roam')); await act('結局', () => { const g = __game.game; g.fx.beacons.forEach((b, i) => { if (i < 6) b.done = true; }); g.stage = 6; g.islands.anim.fill(1, 0, 6); const a = g.fx.beacons[6].P; g.phys.reset(a.x, a.z + 14, 0, 6); g.cam.snap(); }, 18000);
  console.log(bad ? `${bad} 處超過 50 ms` : '全部順暢', '　console 錯誤', errs.length);
} finally { await b.close(); } process.exit(errs.length ? 1 : 0);
