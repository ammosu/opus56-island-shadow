# 拼總表：python3 tools/sheet.py 輸出.jpg 圖...（500 KB 以內）；環境變數 CELL=寬x高、COLS=欄數（手機用，不查死黑）
import sys, os, io
from PIL import Image, ImageDraw
out,*fs=sys.argv[1:]; W,H=map(int,os.environ.get('CELL','480x270').split('x')); C=int(os.environ.get('COLS','4')); R=(len(fs)+C-1)//C; s=Image.new('RGB',(W*C,H*R),(16,18,20)); d=ImageDraw.Draw(s)
bad=[]
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); px=im.resize((320,180),0).tobytes(); k=sum(max(px[j:j+3])<=14 for j in range(0,len(px),3))/576
    # 白天的鏡位不該有成片純黑（NaN 會被合成階段洗成黑色；色調曲線把純黑抬到 8～13）
    # 島的特寫幾乎沒有黑色物件，門檻放嚴，小塊黑雲也抓得到
    if k>(.25 if os.path.basename(f).rsplit('.',1)[0].endswith('C') else 1.5) and not any(n in f for n in ("night","dusk","blue")): bad.append(f'{os.path.basename(f)} {k:.1f}%')
    im.thumbnail((W-4,H-4)); x,y=i%C*W+(W-im.width)//2,i//C*H+(H-im.height)//2; s.paste(im,(x,y)); d.text((i%C*W+8,i//C*H+6),os.path.basename(f).rsplit('.',1)[0].split('_',1)[-1],fill=(255,255,255))
q=88
while True:
    b=io.BytesIO(); s.save(b,'JPEG',quality=q)
    if b.tell()<490000 or q<40: break
    q-=6
open(out,'wb').write(b.getvalue())
if bad and not os.environ.get('CELL'): print('⚠ 成片死黑（可能是 NaN）：', '、'.join(bad)); sys.exit(2)
