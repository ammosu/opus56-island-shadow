# 前後對照：python3 tools/ab.py 輸出.jpg 前標籤 後標籤 鏡位[:x,y,w,h 裁切(0..1)] ...
import sys
from PIL import Image
out,a,b,*vs=sys.argv[1:]; W=900; rows=[]
for v in vs:
    n,_,c=v.partition(':'); r=[]
    for t in (a,b):
        im=Image.open(f'shots/{t}_{n}.jpg').convert('RGB')
        if c: x,y,w,h=map(float,c.split(',')); im=im.crop((int(x*im.width),int(y*im.height),int((x+w)*im.width),int((y+h)*im.height)))
        r.append(im.resize((W,W*im.height//im.width),3))
    rows.append(r)
s=Image.new('RGB',(W*2+6,sum(r[0].height+6 for r in rows))); y=0
for r in rows: s.paste(r[0],(0,y)); s.paste(r[1],(W+6,y)); y+=r[0].height+6
s.save(out,quality=88)
