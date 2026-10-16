# Motion Studio

Estúdio de motion design renderizado a partir de código, operado pelo Claude Code com a skill `/motion`.
O modelo não gera vídeo: ele escreve um programa que desenha o quadro exato de qualquer instante (`seek(t)`),
um Chromium sem tela fotografa quadro a quadro e o ffmpeg monta o mp4. Mudar algo é editar uma linha e
re-renderizar só aqueles segundos.

Montado a partir do artigo "How to build motion design studio with Opus 5.5", do
[@0xMovez](https://x.com/0xMovez) ([Substack](https://movez.substack.com)), e dos posts que ele cita. Depois foi
afinado fazendo vídeos de feature de produto de verdade: as lições estão em `CLAUDE.md` ("Retornos de crítica")
e em `docs/conhecimento.md`. Este repo não traz vídeos nem filmes prontos, só o estúdio e o filme-modelo.

## Instalar
Precisa de Node 20+, ffmpeg e Python 3.10–3.13 (Linux ou macOS; no Windows, WSL).
```bash
git clone https://github.com/RenanPamplona/motion-studio.git && cd motion-studio
./setup.sh          # Node, Playwright/Chromium, Python (.venv), skill /motion em ~/.claude/skills e render de teste
./setup.sh --voz    # idem + Kokoro (narração PT-BR de rascunho) e faster-whisper (legenda palavra por palavra), ~1 GB
```
O `setup.sh` instala a skill a partir de `skill/motion/SKILL.md`, apontando pra esta pasta. Mudou a skill?
Rode `./setup.sh` de novo.

## Como usar
Abra o Claude Code (de preferência com esforço xhigh) em qualquer pasta e peça:

    /motion vídeo de 25 s pro Instagram apresentando <produto>, <URL>

A skill conduz: brief → material real → visual → 3 storyboards (você escolhe) → quadros parados (você aprova)
→ som + rascunho (você assiste e ouve) → críticos de roteiro e visual → polimento com autocrítica → render final
nos formatos pedidos (9:16, 1:1, 16:9 a partir do mesmo filme). Versão sem paradas: `/motion rápido: <ideia>`.

Narração: o rascunho sai com Kokoro, local. Pra versão final, a skill escreve o texto com tags de tom pra
ElevenLabs, você gera o take no site, salva em `films/<filme>/audio/eleven/` e `tools/place_voice.py` encaixa na grade.
Capturando um app com login: só ambiente local/dev, nunca produção, e nada de dado real de cliente na tela.

## O que tem aqui
```
engine/     motion.js (molas em forma fechada, track, ruído, layout por formato, grade de batidas)
            runtime.js (contrato seek(t), player de preview, helpers de texto/imagem/grão)
            fonts.css (Geist, Inter, Plus Jakarta Sans, Instrument Serif, Fraunces, Space Grotesk, Anton, JetBrains Mono)
tools/      render.mjs  vídeo/quadros (um Chromium por worker, motion blur, pedaços de 0,5 s com cache)
            preview.mjs player no navegador
            capture.mjs prints, recortes, paleta, fontes e logo de um site (com login, se precisar)
            sound.sh    batidas → síntese → mix -14 LUFS → gráfico de sincronia
            audio/synth.mjs  bateria, baixo, pluck, piano elétrico, pad, piano, efeitos de UI
            voice.sh    narração PT-BR local (Kokoro) com tempo de cada frase
            place_voice.py / words.py  encaixa um take gravado fora e gera legenda por palavra
            review.sh   folhas de contato / celular / tira de quadros / loop
            player.sh   página pra assistir (16:9/9:16, tela cheia) servida na rede, pra ver na TV ou no celular
templates/film/   o filme-modelo (12 s de demo) que todo filme novo copia
prompts/    modelos de prompt: teste, produto, referência, UI morph, roteiro de diretor, crítica, notas,
            críticos por agente (visual e roteiro)
docs/conhecimento.md   o que funciona, o que foi criticado, números reais
skill/      a skill /motion (o setup.sh instala no ~/.claude)
films/      seus filmes (fora do git; films/_teste = o modelo, criado pelo setup.sh)
```

## Comandos à mão
```bash
tools/new.sh "Meu Filme"                         # cria films/meu-filme
node tools/preview.mjs films/meu-filme           # player (espaço, ←/→, [ ], F formato, M som)
tools/sound.sh films/meu-filme                   # som completo
node tools/render.mjs films/meu-filme --stills scenes   # folha de quadros
node tools/render.mjs films/meu-filme --draft    # rascunho rápido
node tools/render.mjs films/meu-filme --fmt all  # final 60 fps com motion blur, todos os formatos
tools/review.sh films/meu-filme --at 4.2         # material de revisão
```
Velocidade de referência (notebook com RTX 3050): 12 s em 1080×1920 a 60 fps com motion blur ≈ 35 s de render.

## O que não entra no git
Os filmes (`films/`) ficam na sua máquina: renders, som gerado, prints de referência e takes de voz. O repo
é só o estúdio. Se quiser versionar um filme seu, tire a linha `films/` do `.gitignore` e confira antes o que
vai junto (prints de app costumam ter dado real).

## Créditos
A ideia e a estrutura vêm do artigo do [@0xMovez](https://x.com/0xMovez) e dos autores que ele cita
(twoclipping, Tony Dinh, Rexan Wong, Donald, PDoom e outros; lista em `docs/conhecimento.md`). Os prompts
em `prompts/` são adaptações minhas, em português, das ideias desses posts.

## Licença
[MIT](LICENSE)
