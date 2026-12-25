// 一天各時刻對照：node tools/hours.mjs <標籤> [時刻,時刻] [yaw] [寬]　→ shots/<標籤>_hours.jpg，並印出畫面亮度（中位、最暗 5%、最亮 5%）
import { open } from './lib.mjs'; import { execFileSync } from 'node:child_process';
const [tag = 'cur', list = '3.6,4.4,5.1,6.5,9,12.5,16.5,18.4,19.2,19.7,20.2,20.8,21.6,23.5', yaw = '0', W = '960'] = process.argv.slice(2), hs = list.split(',').map(Number), out = [], w = +W, h = Math.round(w * 9 / 16);
await Promise.all([0, 1].map(async k => { const { b, p, errs } = await open('?manual=1', w, h); try { for (let i = k; i < hs.length; i += 2) { await p.evaluate(([H, y]) => __game.view('noonS', { hour: H, at: [-20, 800, y, 6] }), [hs[i], +yaw]); const f = `out/hr_${tag}_${i}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 92 }); out[i] = f; } if (errs.length) console.log('console 錯誤', errs.length, errs[0]); } finally { await b.close(); } }));
console.log(execFileSync('python3', ['-c', `import sys
from PIL import Image,ImageDraw
hs=sys.argv[2].split(',');fs=sys.argv[3:];C=3;w,h=640,360;s=Image.new('RGB',(w*C,h*((len(fs)+C-1)//C)));d=ImageDraw.Draw(s)
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB');g=lambda b:(lambda v:'%3d/%3d/%3d'%(v[len(v)//2],v[len(v)//20],v[len(v)*19//20]))(sorted(b.convert('L').resize((96,54)).tobytes()));print(hs[i].rjust(5),'天',g(im.crop((0,0,im.width,im.height*2//5))),' 地',g(im.crop((0,im.height*3//5,im.width,im.height))))
    s.paste(im.resize((w,h),1),(i%C*w,i//C*h));d.text((i%C*w+8,i//C*h+6),hs[i],fill=(255,255,255))
s.save(sys.argv[1],quality=88)`, `shots/${tag}_hours.jpg`, list, ...out]).toString());
