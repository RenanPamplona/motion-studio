"""place_voice.py — encaixa uma narração gravada fora (ElevenLabs, locutor…) na grade do filme.

  .venv/bin/python -I tools/place_voice.py films/x audio/eleven/place.json

place.json: {"dur": 62.4, "fix": {"TEL": "Theo"}, "lines": [{"src": "audio/eleven/raw.mp3", "a": 0.0, "b": 3.6, "at": 3.92}, ...]}
  a/b = trecho da frase no arquivo de origem (s); at = onde a frase começa no filme (s).
Gera audio/voice.wav (48 kHz mono, com fade de 12 ms em cada corte), audio/voice_lines.json e audio/words.json
(tempos por palavra do faster-whisper rodado em cada fonte, deslocados pro filme; grafia corrigida por "fix").
O voice.wav antigo vira voice_prev.wav.
"""
import sys, json, subprocess, shutil
from pathlib import Path
import numpy as np

film = Path(sys.argv[1]); spec = json.loads((film / sys.argv[2]).read_text(encoding="utf-8"))
SR = 48000
fix = spec.get("fix", {})
out = np.zeros(int(spec["dur"] * SR) + SR, dtype=np.float32)

def load(src):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(film / src), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)

from faster_whisper import WhisperModel
model = WhisperModel("small", device="cpu", compute_type="int8")
cache, heard = {}, {}
for ln in spec["lines"]:
    if ln["src"] not in cache:
        cache[ln["src"]] = load(ln["src"])
        tmp = film / "audio" / "_whisper.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(film / ln["src"]), "-ac", "1", "-ar", "16000", str(tmp)], check=True)
        segs, _ = model.transcribe(str(tmp), language="pt", word_timestamps=True, condition_on_previous_text=False)
        heard[ln["src"]] = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
        tmp.unlink()

lines, words = [], []
fade = int(0.012 * SR)
for ln in spec["lines"]:
    x = cache[ln["src"]]; a, b = int(ln["a"] * SR), int(ln["b"] * SR)
    seg = x[a:b].copy()
    if len(seg) > 2 * fade:
        seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
    i = int(ln["at"] * SR); out[i:i + len(seg)] += seg
    off = ln["at"] - ln["a"]
    ws = [(w, s, e) for (w, s, e) in heard[ln["src"]] if s >= ln["a"] - 0.05 and s < ln["b"] - 0.05]
    for w, s, e in ws:
        core = w.strip(".,:;?!")
        if core in fix: w = w.replace(core, fix[core])
        words.append({"w": w, "t": round(s + off, 2), "e": round(min(e, ln["b"]) + off, 2)})
    lines.append({"text": " ".join(w for w, _, _ in ws), "start": round(ln["at"], 3), "end": round(ln["at"] + (b - a) / SR, 3)})

A = film / "audio"
if (A / "voice.wav").exists() and not (A / "voice_prev.wav").exists(): shutil.copy(A / "voice.wav", A / "voice_prev.wav")
pcm = (np.clip(out, -1, 1) * 32767).astype("<i2").tobytes()
import wave
with wave.open(str(A / "voice.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)
(A / "voice_lines.json").write_text(json.dumps(lines, ensure_ascii=False, indent=1))
(A / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=0))
for l in lines: print(f"  {l['start']:6.2f}–{l['end']:6.2f}  {l['text']}")
print(f"  ✓ audio/voice.wav + voice_lines.json + words.json ({len(words)} palavras)")
