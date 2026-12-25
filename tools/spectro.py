# 把 out/audio/ 的 WAV 畫成頻譜圖，用眼睛找循環紋路、爆音與空洞：python3 tools/spectro.py 輸出.jpg [名稱 名稱…]（先跑 node tools/audio.mjs）
import sys, os, wave, glob, numpy as np
from PIL import Image, ImageDraw, ImageFont
out, *pick = sys.argv[1:]; fs = sorted(glob.glob('out/audio/*.wav')); fs = [f for f in fs if not pick or any(p in os.path.basename(f) for p in pick)]
font = next((ImageFont.truetype(p, 15) for p in glob.glob('/usr/share/fonts/**/*CJK*', recursive=True)), None); W, H = (480, 210) if len(fs) > 6 else (940, 300); C = 4 if len(fs) > 6 else 2
sheet = Image.new('RGB', (C * (W + 6), -(-len(fs) // C) * (H + 6)), (10, 12, 14)); d = ImageDraw.Draw(sheet); fr = np.geomspace(40, 18000, H)[::-1]
for i, f in enumerate(fs):
    w = wave.open(f); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32).reshape(-1, w.getnchannels()).mean(1) / 32768
    N = 2048; hop = max(1, (len(x) - N) // W); S = np.abs(np.fft.rfft(np.stack([x[k * hop:k * hop + N] for k in range(W) if k * hop + N <= len(x)]) * np.hanning(N), axis=1)); db = 20 * np.log10(S * fr.size ** 0 + 1e-6)
    im = np.stack([np.interp(fr, np.fft.rfftfreq(N, 1 / sr), r) for r in db], 1); im = np.clip((im + 45) / 75, 0, 1); rgb = np.stack([im ** .8 * 255, im ** 1.7 * 235, np.clip(.25 * im + im ** 4, 0, 1) * 255], 2).astype(np.uint8)
    X, Y = i % C * (W + 6), i // C * (H + 6); sheet.paste(Image.fromarray(rgb), (X, Y)); d.text((X + 5, Y + 3), f"{os.path.basename(f)[:-4]}  {len(x) / sr:.0f} s", font=font, fill=(255, 255, 255))
    for hz in (100, 1000, 10000): y = Y + int(np.argmin(abs(fr - hz))); d.line((X, y, X + 9, y), fill=(255, 255, 255)); 
sheet.save(out, quality=86)
