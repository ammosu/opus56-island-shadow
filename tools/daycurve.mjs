// 掃過一整天（每 0.05 小時），量光色、方向、曝光有沒有跳一格：node tools/daycurve.mjs
import { open } from './lib.mjs';
const { b, p, errs } = await open('?manual=1&view=ride', 320, 180);
const rows = await p.evaluate(async () => {
  const s = __game.game.P.sky, U = s.mA.uniforms /* 遊戲實際在用的那一份 */, wx = { cloud: .5, mist: 0, haze: 0 }, out = [];
  for (let h = 0; h <= 24.001; h += .05) { s.update(h % 24, wx, 0); const c = U.uSunCol.value, d = U.uSunDir.value, e = U.uExposure.value; out.push([h, (c.x * .3 + c.y * .6 + c.z * .1) * e, d.x, d.y, d.z, e, U.uAmbK.value, U.uFarK.value, U.uMoonDir.value.y, s.uS.uE.value]); }
  return out;
});
const N = ['直射×曝光', 'dx', 'dy', 'dz', '曝光', 'uAmbK', 'uFarK', '月高', '天空E']; const lim = [.55, .25, .12, .25, .6, .9, .25, .06, 25];
let bad = 0; if (new Set(rows.map(r => r[5].toFixed(2))).size < 5) { console.log('讀到的是沒在用的 uniform，量測無效'); await b.close(); process.exit(2); }
for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[0].length; k++) { const j = Math.abs(rows[i][k] - rows[i - 1][k]); const pre = i > 1 ? Math.abs(rows[i - 1][k] - rows[i - 2][k]) : 0, nxt = i + 1 < rows.length ? Math.abs(rows[i + 1][k] - rows[i][k]) : 0; /* 漸變時前後格的變化量相近；只有單獨一格暴衝才算跳 */ if (j > lim[k - 1] && j > 2.2 * Math.max(pre, nxt)) { /* 換日月時光本來就近乎零，方向跳動看不到 */ if (k >= 2 && k <= 4 && rows[i][1] < .12 && rows[i - 1][1] < .12) continue; bad++; console.log(`跳動 ${rows[i][0].toFixed(2)} 時 ${N[k - 1]} ${rows[i - 1][k].toFixed(3)} → ${rows[i][k].toFixed(3)}`); } }
for (const h of [0, 1.5, 3, 3.5, 4, 4.3, 4.6, 5, 6, 9, 12, 16, 18, 19, 19.3, 19.6, 20, 20.3, 20.6, 21, 22]) { const r = rows[Math.round(h / .05)]; console.log(r.map((v, i) => i ? v.toFixed(2) : v.toFixed(1).padStart(4)).join('  ')); }
console.log(bad ? `有 ${bad} 處跳動` : '整天連續', '· console 錯誤', errs.length); await b.close(); process.exit(bad ? 1 : 0);
