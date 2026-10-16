#!/usr/bin/env bash
# still.sh <video> — fluidez: diferença entre quadros a 10 fps; YAVG < 0,15 = parado
ffmpeg -v error -i "$1" -vf "fps=10,scale=270:-2,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - \
 | grep -o "YAVG=[0-9.]*" | cut -d= -f2 | python3 -c "
import sys,statistics as st
v=[float(x) for x in sys.stdin]; n=len(v); still=[i for i,x in enumerate(v) if x<0.15]
print(f'quadros {n} · parado {len(still)/n*100:.1f}% · mediana {st.median(v):.2f}')
runs=[];s=None
for i in range(n):
  if v[i]<0.15 and s is None: s=i
  if (v[i]>=0.15 or i==n-1) and s is not None:
    if i-s>=3: runs.append((s/10,i/10))
    s=None
print('trechos parados ≥0,3 s:', [(round(a,1),round(b,1)) for a,b in runs])"
