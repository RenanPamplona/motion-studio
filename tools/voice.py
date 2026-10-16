"""voice.py — narração local em português (Kokoro), com o tempo exato de cada frase.

Rode pelo tools/voice.sh (acha o Python com Kokoro):
    tools/voice.sh films/x [--voice pf_dora|pm_alex|pm_santa] [--speed 1.0]

Lê films/x/audio/voice.txt, uma frase por linha:
    Seu produto, em movimento.               → frases em sequência (pausa padrão 0.25 s entre elas)
    [pausa 0.6]                              → silêncio extra
    @4.5 Cobrança automática.                → força a frase a começar em 4.5 s (pra casar com a animação)
Saída:
    audio/voice.wav          narração (48 kHz)
    audio/voice_lines.json   [{text, start, end}] — o filme importa isso pra sincronizar cenas/legendas
"""
import sys, re, json, argparse, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import numpy as np
import soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("film")
ap.add_argument("--voice", default="pf_dora")
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--gap", type=float, default=0.25)
a = ap.parse_args()

film = Path(a.film).resolve()
src = film / "audio" / "voice.txt"
if not src.exists():
    sys.exit(f"crie {src} (uma frase por linha)")

from kokoro import KPipeline
pipe = KPipeline(lang_code="p", repo_id="hexgrad/Kokoro-82M")
SR_K, SR = 24000, 48000

pieces, lines, t = [], [], 0.0
for raw in src.read_text(encoding="utf-8").splitlines():
    s = raw.strip()
    if not s or s.startswith("#"):
        continue
    m = re.match(r"^\[pausa\s+([\d.]+)\]$", s)
    if m:
        t += float(m.group(1)); continue
    at = re.match(r"^@([\d.]+)\s+(.*)$", s)
    if at:
        start, text = float(at.group(1)), at.group(2)
        if start < t - 0.01:
            print(f"  ! '{text[:30]}…' pedia {start}s mas a frase anterior só acaba em {t:.2f}s — empurrei")
        t = max(t, start)
    else:
        text = s
    audio = np.concatenate([x.numpy() if hasattr(x, "numpy") else x for _, _, x in pipe(text, voice=a.voice, speed=a.speed)])
    # corta silêncio nas pontas pra o tempo marcado ser o da fala de verdade
    nz = np.where(np.abs(audio) > 0.01)[0]
    if len(nz):
        audio = audio[max(0, nz[0] - 240): nz[-1] + 1200]
    d = len(audio) / SR_K
    pieces.append((t, audio))
    lines.append({"text": text, "start": round(t, 3), "end": round(t + d, 3)})
    print(f"  {t:6.2f}–{t + d:6.2f}s  {text}")
    t += d + a.gap

total = int((t + 0.5) * SR_K)
buf = np.zeros(total, dtype=np.float32)
for st, au in pieces:
    i = int(st * SR_K); buf[i:i + len(au)] += au[: max(0, total - i)]
# 24k → 48k (interpolação linear basta pra voz)
x48 = np.interp(np.arange(total * 2) / 2, np.arange(total), buf).astype(np.float32)
peak = np.abs(x48).max() or 1
sf.write(film / "audio" / "voice.wav", x48 / peak * 0.89, SR)
(film / "audio" / "voice_lines.json").write_text(json.dumps(lines, ensure_ascii=False, indent=1))
print(f"  ✓ audio/voice.wav ({t:.1f}s) + audio/voice_lines.json · voz {a.voice}")
