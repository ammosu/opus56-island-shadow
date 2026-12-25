// 島的變化：同一機位，第 0／1／2 座倒下後各拍一張：node tools/isle.mjs 標籤　→ shots/<標籤>_isle.jpg（約 10 秒）
import { open } from './lib.mjs'; import { execFileSync } from 'node:child_process'; const lab = process.argv[2] || 'x', { b, p, errs } = await open('?manual=1&flow=0', 1280, 720);
try { for (const n of [0, 1, 2]) { await p.evaluate(n => { const g = __game.game, Q = g.quest; g.state = 'ride'; g.hideUI = true; g.hour = g.hourT = g.hourSel = 9; g.phys.reset(60, -120, 0, 0); g.setStage([6, 4, 2][n], true); g.simInput = { pedal: 0, brake: 1, rear: 0, steer: 0, sprint: false, hop: false, pitch: 0 }; Q.col.reset(3000, 3000, 0); Q.sinkT = n; Q.sink = n * 460; for (let i = 0; i < 90; i++) g.update(1 / 60); const k = g.camera, c = g.islands.corePos(k.position.clone()); k.position.set(60, g.data.height(60, -120) + 3, -120); k.lookAt(c.x, c.y * .62, c.z); k.fov = 38; k.updateProjectionMatrix(); k.updateMatrixWorld(); for (let j = 0; j < 6; j++) g.draw(j ? 0 : 1 / 60); }, n); await p.screenshot({ path: `out/isle_${lab}_${n}.jpg`, type: 'jpeg', quality: 90 }); } console.log('錯誤', errs.length); } finally { await b.close(); }
execFileSync('python3', ['-c', `
from PIL import Image
W=Image.new('RGB',(1920,360))
for i in range(3): W.paste(Image.open('out/isle_${lab}_%d.jpg'%i).resize((640,360),Image.LANCZOS),(i*640,0))
W.save('shots/${lab}_isle.jpg',quality=90)`]);
