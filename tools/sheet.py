"""sheet.py — monta uma folha de quadros (contact sheet) com rótulo em cada quadro.

    python tools/sheet.py lista.tsv saida.png [--width 2000] [--cols N]

lista.tsv: uma linha por quadro, "caminho<TAB>rótulo". Usado pelo render --stills e pelo review.sh.
"""
import sys, math, argparse
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument("lista"); ap.add_argument("saida")
ap.add_argument("--width", type=int, default=2000)
ap.add_argument("--cols", type=int, default=0)
a = ap.parse_args()

rows = [l.rstrip("\n").split("\t", 1) for l in open(a.lista, encoding="utf-8") if l.strip()]
ims = [Image.open(p).convert("RGB") for p, *_ in rows]
labels = [r[1] if len(r) > 1 else "" for r in rows]
if not ims:
    sys.exit("nenhum quadro")
w0, h0 = ims[0].size
cols = a.cols or (6 if h0 > w0 * 1.2 else 4 if w0 > h0 * 1.2 else 5)
cols = min(cols, len(ims))
pad, lab = 6, 26
tw = (a.width - pad * (cols + 1)) // cols
th = round(h0 * tw / w0)
nrows = math.ceil(len(ims) / cols)
sheet = Image.new("RGB", (a.width, nrows * (th + lab + pad) + pad), (18, 18, 20))
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype("DejaVuSansMono.ttf", 16)
except OSError:
    font = ImageFont.load_default()
for i, (im, txt) in enumerate(zip(ims, labels)):
    r, c = divmod(i, cols)
    x, y = pad + c * (tw + pad), pad + r * (th + lab + pad)
    d.text((x + 2, y + 4), txt, fill=(255, 210, 80), font=font)
    sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y + lab))
sheet.save(a.saida)
