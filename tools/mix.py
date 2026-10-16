"""mix.py — junta música + efeitos + narração em audio/mix.wav, com ducking e loudness de rede social.

    .venv/bin/python -I tools/mix.py films/x

Entradas (em films/x/audio/, todas opcionais menos uma fonte de música):
  track.wav|mp3|m4a  faixa pronta (tem prioridade sobre music.wav)
  music.wav          música sintetizada pelo sound.mjs
  sfx.wav            efeitos sintetizados pelo sound.mjs
  voice.wav          narração (a música abaixa sozinha quando ela fala)
  mix.json           níveis em dB: {"music": 0, "sfx": -1, "voice": 2, "lufs": -14}
Saída: audio/mix.wav (48 kHz, estéreo, -14 LUFS, pico -1 dBTP), cortado na duração do filme.
"""
import sys, json, subprocess
from pathlib import Path

film = Path(sys.argv[1]).resolve()
A = film / "audio"
cfg = {"music": 0, "sfx": 0, "voice": 2, "lufs": -14, "fadeOut": 0.08, "tp": -1}   # fadeOut (s) e tp (dBTP) opcionais no mix.json
if (A / "mix.json").exists():
    cfg.update(json.loads((A / "mix.json").read_text()))

music = next((A / f for f in ("track.wav", "track.mp3", "track.m4a", "music.wav") if (A / f).exists()), None)
sfx = A / "sfx.wav" if (A / "sfx.wav").exists() else None
voice = A / "voice.wav" if (A / "voice.wav").exists() else None
if not (music or sfx or voice):
    sys.exit("nada pra mixar em " + str(A))

dur = None
meta = film / "out" / "meta.json"
if meta.exists():
    dur = json.loads(meta.read_text())["dur"]

ins, fc, mixin = [], [], []
def add(p):
    ins.extend(["-i", str(p)]); return len(ins) // 2 - 1

if music:
    m = add(music)
    fc.append(f"[{m}:a]aresample=48000,aformat=channel_layouts=stereo,volume={cfg['music']}dB[mus]")
if voice:
    v = add(voice)
    # apad: sem ele o sidechaincompress acaba junto com a voz e corta a música no fim do filme
    pad = f",apad=whole_dur={dur}" if dur else ""
    fc.append(f"[{v}:a]aresample=48000,aformat=channel_layouts=stereo,volume={cfg['voice']}dB{pad},asplit=2[vk][vo]")
    if music:
        fc.append("[mus][vk]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=400:makeup=1[mus2]")
        mixin.append("[mus2]")
    mixin.append("[vo]")
elif music:
    mixin.append("[mus]")
if sfx:
    s = add(sfx)
    fc.append(f"[{s}:a]aresample=48000,aformat=channel_layouts=stereo,volume={cfg['sfx']}dB[fx]")
    mixin.append("[fx]")

pre = f"{''.join(mixin)}amix=inputs={len(mixin)}:normalize=0:dropout_transition=0" + (f",atrim=0:{dur}" if dur else "")
fo = cfg["fadeOut"]
tail = f",aresample=48000" + (f",afade=t=out:st={max(0, dur - fo)}:d={fo}" if dur else "")
target = f"I={cfg['lufs']}:TP={cfg['tp']}:LRA=20"
# passada 1: mede
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *ins, "-filter_complex", ";".join(fc + [pre + f",loudnorm={target}:print_format=json[out]"]),
                    "-map", "[out]", "-f", "null", "-"], capture_output=True, text=True, check=True)
js = r.stderr[r.stderr.rindex("{"): r.stderr.rindex("}") + 1]
m = json.loads(js)
# passada 2: aplica de forma linear (sem bombear), com os valores medidos
ln = (f"loudnorm={target}:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
      f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
out = A / "mix.wav"
cmd = ["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex", ";".join(fc + [pre + "," + ln + tail + "[out]"]),
       "-map", "[out]", "-ac", "2", "-ar", "48000", str(out)]
subprocess.run(cmd, check=True)
fontes = ", ".join(p.name for p in (music, sfx, voice) if p)
print(f"  ✓ {out.relative_to(film.parent.parent)} ({fontes} → {cfg['lufs']} LUFS)")
