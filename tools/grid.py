# 拼圖：python3 tools/grid.py 輸出 欄數 寬 檔=標籤 …
import sys; from PIL import Image, ImageDraw, ImageFont
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); it = [a.split('=', 1) for a in sys.argv[4:]]; f = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 17)
im = [Image.open(p).convert('RGB') for p, _ in it]; H = round(W * im[0].height / im[0].width); S = Image.new('RGB', (cols * W, -(-len(im) // cols) * H)); d = ImageDraw.Draw(S)
for i, (a, (_, t)) in enumerate(zip(im, it)): x, y = i % cols * W, i // cols * H; S.paste(a.resize((W, H), Image.LANCZOS), (x, y)); d.text((x + 7, y + 3), t, fill='white', font=f, stroke_width=3, stroke_fill='black')
S.save(out, quality=86)
