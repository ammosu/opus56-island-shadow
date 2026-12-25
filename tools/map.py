# 烘焙結果的俯視檢查圖：node tools/node-terrain.mjs dump && python3 tools/map.py
import numpy as np, json
from PIL import Image, ImageDraw
n=1024; h=np.fromfile('out/h.f32',np.float32).reshape(n,n); c=np.fromfile('out/c.rgba',np.uint8).reshape(n,n,4)/255.
gy,gx=np.gradient(h,4); l=np.clip((1+gx*1.2+gy*1.2)/np.sqrt(1+gx**2+gy**2)/1.6,0,1)
col=np.stack([.35+.3*c[...,3]+.15*(1-c[...,2]),.45+.15*c[...,2],.25+.2*c[...,1]],-1); p=c[...,0:1]*12; col=np.where(p<2.5,[.75,.65,.45],col)
w=json.load(open('public/world/world.json')); col=np.where((h<w['lake']['level'])[...,None],[.2,.35,.55],col)
im=Image.fromarray((np.clip(col*l[...,None]*1.5,0,1)*255).astype(np.uint8)); d=ImageDraw.Draw(im)
for a in w['creek']: x,z=(a[0]+2048)/4,(a[1]+2048)/4; d.point((x,z),(80,140,255))
for t in w['trees']: x,z=(t[0]+2048)/4,(t[1]+2048)/4; d.ellipse((x-1,z-1,x+1,z+1),fill=(20,60,20))
for t in w['rocks']: x,z=(t[0]+2048)/4,(t[1]+2048)/4; d.point((x,z),(230,230,230))
im.save('shots/map.jpg',quality=88); sl=np.hypot(gx,gy); print('slope pct 50/90/99',np.percentile(sl[100:-100,100:-100],[50,90,99]))
