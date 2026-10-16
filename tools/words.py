"""words.py — tempos palavra por palavra da narração (audio/words.json), pra legenda e sincronia de cenas.

  .venv/bin/python -I tools/words.py films/x [--show Téo=Theo,uótsap=WhatsApp]

Lê audio/voice_lines.json (texto + início/fim de cada frase, do voice.py) e audio/voice.wav. Roda o
faster-whisper com tempos por palavra e casa com as palavras do roteiro frase a frase: o texto vem
sempre do roteiro (nunca da transcrição); da transcrição só vêm os tempos. Se a contagem não bater numa
frase, distribui os tempos pelo comprimento das palavras. --show troca grafias fonéticas na legenda.
"""
import sys, json, argparse
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("film")
ap.add_argument("--show", default="")
ap.add_argument("--model", default="small")
a = ap.parse_args()
film = Path(a.film)
lines = json.loads((film / "audio/voice_lines.json").read_text(encoding="utf-8"))
show = dict(p.split("=", 1) for p in a.show.split(",") if "=" in p)

from faster_whisper import WhisperModel
model = WhisperModel(a.model, device="cpu", compute_type="int8")
segs, _ = model.transcribe(str(film / "audio/voice.wav"), language="pt", word_timestamps=True, vad_filter=False)
heard = [(w.start, w.end) for s in segs for w in s.words]

out = []
for ln in lines:
    toks = ln["text"].split()
    win = [h for h in heard if h[0] >= ln["start"] - 0.15 and h[0] < ln["end"] + 0.05]
    if len(win) == len(toks):
        times = win
    else:  # distribui pelo tamanho das palavras dentro da frase
        tot = sum(len(t) + 1 for t in toks); acc = 0; times = []
        dur = ln["end"] - ln["start"]
        for t in toks:
            s = ln["start"] + dur * acc / tot; acc += len(t) + 1
            times.append((s, ln["start"] + dur * acc / tot))
        print(f"  ~ '{ln['text'][:40]}…': ouvi {len(win)} palavras, roteiro tem {len(toks)} — distribuí")
    for tok, (s, e) in zip(toks, times):
        core = tok.strip(".,:;?!")
        if core in show: tok = tok.replace(core, show[core])
        out.append({"w": tok, "t": round(s, 2), "e": round(e, 2)})

(film / "audio/words.json").write_text(json.dumps(out, ensure_ascii=False, indent=0))
print(f"  ✓ audio/words.json ({len(out)} palavras)")
