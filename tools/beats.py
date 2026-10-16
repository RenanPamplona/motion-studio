"""beats.py — mede a grade de batidas de uma faixa pronta.

    .venv/bin/python -I tools/beats.py films/x/audio/track.wav > films/x/audio/beats.json

Saída: bpm, beats (troca de estado aqui), downbeats (momentos grandes aqui), hits (picos de ataque:
efeitos sonoros e cortes secos aqui), sections (mudanças de energia: viradas de ato) e duration.
"""
import sys, json
import numpy as np
import librosa

path = sys.argv[1]
y, sr = librosa.load(path, sr=None, mono=True)
dur = librosa.get_duration(y=y, sr=sr)
tempo, frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
beats = librosa.frames_to_time(frames, sr=sr)

# compasso: o tempo forte é a batida (fase 0..3) com mais energia grave somada
onset = librosa.onset.onset_strength(y=y, sr=sr)
low = librosa.onset.onset_strength(y=y, sr=sr, fmax=200)
phase = 0
if len(frames) >= 8:
    score = [low[frames[p::4]].sum() for p in range(4)]
    phase = int(np.argmax(score))
downbeats = beats[phase::4]

peaks = librosa.util.peak_pick(onset, pre_max=3, post_max=3, pre_avg=3, post_avg=5, delta=0.5, wait=10)
hits = librosa.frames_to_time(peaks, sr=sr)

# seções: mudanças grandes de energia (RMS suavizada por compasso)
rms = librosa.feature.rms(y=y)[0]
rt = librosa.frames_to_time(np.arange(len(rms)), sr=sr)
sections = []
if len(downbeats) > 2:
    e = np.array([rms[(rt >= a) & (rt < b)].mean() if ((rt >= a) & (rt < b)).any() else 0 for a, b in zip(downbeats[:-1], downbeats[1:])])
    d = np.abs(np.diff(e))
    if len(d):
        thr = d.mean() + 1.2 * d.std()
        sections = [round(float(downbeats[i + 1]), 3) for i in np.where(d > thr)[0]]

r = lambda a: [round(float(x), 3) for x in a]
json.dump({
    "bpm": round(float(np.atleast_1d(tempo)[0]), 2),
    "duration": round(float(dur), 3),
    "beats": r(beats),
    "downbeats": r(downbeats),
    "hits": r(hits),
    "sections": sections,
}, sys.stdout, indent=1)
