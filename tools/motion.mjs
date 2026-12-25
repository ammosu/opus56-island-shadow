// 移動中的畫面（每格都更新並重畫，看拖影與模糊）：node tools/motion.mjs <標籤> [額外網址參數] → shots/<標籤>_motion.jpg；單格 out/mo_<標籤>_<段>.jpg
import { open } from './lib.mjs'; import { execFileSync } from 'node:child_process';
const [tag = 'cur', extra = ''] = process.argv.slice(2), S = [['fast', { pedal: 1, sprint: true }, [-20, 800, 0, 14], 'chase', 10], ['turn', { pedal: 1, steer: 1 }, [-20, 800, 0, 9], 'chase', 10], ['first', { pedal: 1, steer: -.5 }, [-40, 700, -.1, 10], 'first', 8], ['hop', { pedal: 1, hop: true }, [-20, 800, .3, 11], 'chase', 16], ['dusk', { pedal: 1, steer: -.6 }, [-120, 560, -.75, 9], 'chase', 19.1], ['night', { pedal: 1, steer: .6 }, [-120, 640, 0, 9], 'chase', 23.2]], fs = [];
await Promise.all([0, 1, 2].map(async k => { const { b, p, errs } = await open('?manual=1' + extra, 1600, 900); try { for (let i = k; i < S.length; i += 3) { const [n, inp, at, mode, hour] = S[i]; await p.evaluate(([inp, at, mode, hour]) => { const g = __game.game; __game.view('noonS', { hour, at, mode, input: { pedal: 1 }, sim: .3 }); g.simInput = { ...g.simInput, ...inp, hop: false }; for (let f = 0; f < 48; f++) { g.simInput.hop = !!inp.hop && f === 26; g.update(1 / 60); g.draw(1 / 60); } }, [inp, at, mode, hour]); fs[i] = `out/mo_${tag}_${n}.jpg`; await p.screenshot({ path: fs[i], type: 'jpeg', quality: 92 }); } if (errs.length) console.log('console 錯誤', errs.length, errs[0]); } finally { await b.close(); } }));
execFileSync('python3', ['-c', `import sys
from PIL import Image
fs=sys.argv[2:];s=Image.new('RGB',(1920,360*((len(fs)+2)//3)))
for i,f in enumerate(fs): s.paste(Image.open(f).convert('RGB').resize((640,360),1),(i%3*640,i//3*360))
s.save(sys.argv[1],quality=88)`, `shots/${tag}_motion.jpg`, ...fs]);
