"""sync.py — imagem pra "ver" o som: onda + batidas + cortes de cena + efeitos.

    .venv/bin/python -I tools/sync.py films/x  →  films/x/out/review/sync.png

Use pra conferir se cada troca de cena cai num tempo forte e se os efeitos batem com o que acontece.
Linhas: laranja = início de cena, cinza = batida (escura = tempo forte), azul = efeito sonoro (cues.json).
"""
import sys, json
from pathlib import Path
import numpy as np
import soundfile as sf
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

film = Path(sys.argv[1]).resolve()
A, O = film / "audio", film / "out"
src = next((A / f for f in ("mix.wav", "track.wav", "music.wav") if (A / f).exists()), None)
if not src:
    sys.exit("sem áudio pra desenhar")
y, sr = sf.read(str(src), always_2d=True)
y = y.mean(axis=1)
meta = json.loads((O / "meta.json").read_text()) if (O / "meta.json").exists() else {}
dur = meta.get("dur", len(y) / sr)

beats, downs = [], []
if (A / "beats.json").exists():
    bj = json.loads((A / "beats.json").read_text()); beats, downs = bj["beats"], bj.get("downbeats", [])
elif meta.get("bpm"):
    spb = 60 / meta["bpm"]; beats = list(np.arange(0, dur, spb)); downs = beats[::4]
cues = json.loads((A / "cues.json").read_text()) if (A / "cues.json").exists() else []

rows = max(1, int(np.ceil(dur / 8)))  # 8 s por linha, pra dar pra ler
fig, axs = plt.subplots(rows, 1, figsize=(22, 2.6 * rows), squeeze=False)
env_win = int(sr * 0.01)
env = np.sqrt(np.convolve(y ** 2, np.ones(env_win) / env_win, mode="same"))
t = np.arange(len(y)) / sr
for r in range(rows):
    ax = axs[r][0]; a, b = r * 8, min(dur, (r + 1) * 8)
    m = (t >= a) & (t < b)
    ax.fill_between(t[m][::20], -env[m][::20], env[m][::20], color="#444", lw=0)
    for bt in beats:
        if a <= bt < b: ax.axvline(bt, color="#999" if bt not in downs else "#333", lw=0.6 if bt not in downs else 1.2, alpha=0.6)
    for s in meta.get("scenes", []):
        if a <= s["from"] < b:
            ax.axvline(s["from"], color="#ff6a3d", lw=2)
            ax.text(s["from"] + 0.03, 0.92, s["name"], color="#ff6a3d", fontsize=9, transform=ax.get_xaxis_transform(), va="top")
    for c in cues:
        if a <= c["t"] < b:
            ax.axvline(c["t"], color="#2f6bff", lw=1, ls="--")
            ax.text(c["t"] + 0.02, 0.05, c["type"], color="#2f6bff", fontsize=8, transform=ax.get_xaxis_transform(), rotation=90, va="bottom")
    ax.set_xlim(a, a + 8); ax.set_yticks([]); ax.set_xticks(np.arange(a, a + 8.01, 0.5)); ax.tick_params(labelsize=8)
    ax.grid(axis="x", alpha=0.15)
fig.suptitle(f"{film.name} — {src.name} · laranja=cena  cinza=batida (escura=tempo forte)  azul=efeito", fontsize=11, x=0.01, ha="left")
fig.tight_layout()
(O / "review").mkdir(parents=True, exist_ok=True)
fig.savefig(O / "review" / "sync.png", dpi=80)
print("  ✓ out/review/sync.png")
