// 結局分鏡（不必騎完全程）：node tools/finale.mjs <標籤> [x,z] → shots/<標籤>_fin8/13/18/24.jpg；第二個參數寫 all＝在七道光的位置各拍一張第 18 秒 → shots/<標籤>_finall.jpg；第三個參數 寬x高
import { open } from './lib.mjs'; import { execFileSync } from 'node:child_process';
const [tag = 'cur', at = '560,-1040', size = '1600x900'] = process.argv.slice(2), [W, H] = size.split('x').map(Number); const { b, p, errs } = await open('?manual=1', W, H);
const go = (x, z) => p.evaluate(([x, z]) => { const g = __game.game; g.begin?.(); g.finSide = null; g._said = 0; g.phys.reset(x, z, .3); g.setStage(7, true); g.hour = 9; g.state = 'ride'; __game.step(1); g.state = 'finale'; g.finT = .001; g.finH = g.hour; }, [x, z]);
const to = async (t, s) => { while (t < s) { const d = Math.min(2, s - t); await p.evaluate(d => __game.step(d), d); t += d; } return t; };
try {
  if (at === 'all') { const P = await p.evaluate(() => __game.game.fx.beacons.map(b => [b.P.id, b.P.x, b.P.z])), L = []; for (const [id, x, z] of P) { await go(x + 2, z + 3); await to(0, 18); const f = `out/fin_${tag}_${id}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); L.push(f); } execFileSync('python3', ['tools/sheet.py', `shots/${tag}_finall.jpg`, ...L], { env: { ...process.env, CELL: W > H ? '480x270' : '270x585' } }); console.log(L.length + ' 個地點，console 錯誤', errs.length); }
  else { await go(...at.split(',').map(Number)); let t = 0; for (const s of [8, 13, 18, 24]) { t = await to(t, s); await p.screenshot({ path: `shots/${tag}_fin${s}.jpg`, type: 'jpeg', quality: 90 }); } console.log('4 張，console 錯誤', errs.length); }
} finally { await b.close(); } process.exit(errs.length ? 1 : 0);
