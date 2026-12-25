# 手感曲線：python3 tools/feel.py <標籤> [對照標籤] [段,段] → out/feel_<標籤>.png。橘＝本次，灰＝對照
import json, sys, math
from PIL import Image, ImageDraw, ImageFont
tag = sys.argv[1]; ref = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '-' else None
A = json.load(open(f'out/feel_{tag}.json')); B = json.load(open(f'out/feel_{ref}.json')) if ref else {}
names = sys.argv[3].split(',') if len(sys.argv) > 3 else [n for n in A]
D = 57.2958; wr = lambda a: math.atan2(math.sin(a), math.cos(a))
P = [('時速', lambda r, q: r['v'], 5), ('傾角°', lambda r, q: r['lean'] * D, 5), ('車頭轉速°/s', lambda r, q: r['yawV'] * D, 10), ('俯仰°', lambda r, q: r['pitch'] * D, 3), ('避震 前/後 cm', lambda r, q: (r['cF'] * 100, r['cR'] * 100), 3),
     ('輪底離地 cm', lambda r, q: (max(-15, min(60, r['gf'] * 100)), max(-15, min(60, r['gr'] * 100))), 3), ('鏡頭落後°', lambda r, q: wr(r['yaw'] - r['cyaw']) * D, 3), ('畫面橫移', lambda r, q: r['sx'], .1), ('畫面縱移', lambda r, q: r['sy'], .1), ('鏡頭俯仰°', lambda r, q: r['cpitch'] * D, 2), ('鏡頭離地 m', lambda r, q: r['clr'], .5), ('視角°', lambda r, q: r['fov'], 4)]
W, H = 300, 118; img = Image.new('RGB', (W * len(P) // 2 + 60, H * 2 * len(names)), (18, 20, 22)); d = ImageDraw.Draw(img)
try: F = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 12)
except Exception: F = ImageFont.load_default()
for j, n in enumerate(names):
    y1 = j * 2 * H; d.text((4, y1 + 6), n, font=F, fill=(255, 220, 120)); ra = A[n]['rows']; rb = B.get(n, {}).get('rows'); T = max(r['t'] for r in ra)
    for i, (nm, f, mn) in enumerate(P):
        x0 = 60 + i % 6 * W; y0 = y1 + i // 6 * H; sets = []
        for rs, cols in ((rb, [(110, 116, 122), (80, 96, 110)]), (ra, [(255, 150, 60), (90, 190, 255)])):
            if not rs: continue
            v = [f(r, None) for r in rs]; v = [x if isinstance(x, tuple) else (x,) for x in v]
            for c in range(len(v[0])): sets.append(([(r['t'], x[c]) for r, x in zip(rs, v)], cols[c]))
        lo = min(p[1] for s, _ in sets for p in s); hi = max(p[1] for s, _ in sets for p in s)
        if hi - lo < mn: m = (hi + lo) / 2; lo, hi = m - mn / 2, m + mn / 2
        X = lambda t: x0 + 4 + t / T * (W - 12); Y = lambda v: y0 + H - 8 - (v - lo) / (hi - lo) * (H - 30)
        d.rectangle([x0 + 2, y0 + 2, x0 + W - 4, y0 + H - 4], outline=(46, 50, 54))
        for s in range(1, int(T) + 1): d.line([X(s), y0 + 18, X(s), y0 + H - 5], fill=(34, 37, 40))
        if lo < 0 < hi: d.line([X(0), Y(0), X(T), Y(0)], fill=(60, 64, 68))
        for e in A[n]['ev']:
            if e[1] in ('hop', 'land', 'crash'): d.line([X(e[0]), y0 + 18, X(e[0]), y0 + H - 5], fill={'hop': (50, 110, 60), 'land': (120, 50, 50)}.get(e[1], (160, 40, 160)))
        for s, c in sets: d.line([(X(t), Y(v)) for t, v in s], fill=c, width=1)
        d.text((x0 + 6, y0 + 3), f'{nm}  {lo:.2f}…{hi:.2f}', font=F, fill=(200, 204, 208))
img.save(f'out/feel_{tag}.png'); print(img.size)
