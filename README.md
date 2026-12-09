# Motion Studio

**Vídeo de produto feito em código, dirigido por você e escrito pelo [Claude Code](https://claude.com/claude-code).**

https://github.com/user-attachments/assets/70c5887a-883a-40f3-97dd-88bd6ed8ecbe

<p align="center">
  <sub>Filme-demo gerado por este estúdio (ligue o som); o mesmo filme também sai em 9:16 e 1:1. O "Farol" é um SaaS inventado pra demonstração;
  o código do filme está em <a href="examples/demo-farol"><code>examples/demo-farol</code></a>.</sub>
</p>

O modelo não gera vídeo. Ele escreve um programa que desenha o quadro exato de qualquer instante (`seek(t)`), um
Chromium sem tela fotografa quadro a quadro e o ffmpeg monta o MP4. Por isso dá pra dirigir como num estúdio de
verdade: mudar algo é editar uma linha e renderizar de novo só aqueles segundos.

- **Um filme, três formatos.** Cada cena é escrita contra uma função de layout e sai em 16:9, 9:16 e 1:1, reenquadrada e não cortada.
- **Movimento com molas**, em forma fechada: o quadro 812 sai sem simular os 811 anteriores, e nada fica com cara de easing de template.
- **Som na grade.** Trilha e efeitos são sintetizados em código no mesmo BPM do filme: o corte cai no tempo forte, o clique tem som.
- **Narração em português.** Rascunho com voz local (Kokoro); pra versão final, o texto sai pronto com tags de tom pra ElevenLabs e o take é encaixado na grade.
- **Legenda palavra por palavra**, porque a maioria assiste sem som.
- **O Claude olha o próprio trabalho.** Folhas de quadros, nota de 1 a 10 por critério, os 3 piores problemas corrigidos a cada rodada, e dois críticos por agente (roteiro e visual) antes de te mostrar.

## Como um filme é feito

```mermaid
flowchart LR
  A["/motion + ideia"] --> B[brief]
  B --> C["3 storyboards<br/>(você escolhe)"]
  C --> D["quadros parados<br/>(você aprova)"]
  D --> E["som + rascunho<br/>(você assiste)"]
  E --> F["críticos de<br/>roteiro e visual"]
  F --> G["polimento com<br/>autocrítica"]
  G --> H["MP4 60 fps<br/>16:9 · 9:16 · 1:1"]
```

<p align="center"><img src="docs/media/quadros.png" alt="Seis quadros do filme-demo: o número gigante, o cartão, o painel, a pergunta digitada, a resposta no gráfico e o celular" width="720"></p>

O filme-demo acima saiu assim: 3 storyboards ("Um número só" ganhou: um elemento que nunca corta e vai de número a
cartão, painel, celular e marca), 3 direções visuais (campo de cor), quadros parados, rascunho com som e rodadas
de autocrítica pegando defeito de transição quadro a quadro. São ~670 linhas de JavaScript em
[`examples/demo-farol/film.js`](examples/demo-farol/film.js), com o tempo de tudo em
[`timing.js`](examples/demo-farol/timing.js) e a trilha em [`sound.mjs`](examples/demo-farol/sound.mjs).

## Instalar

Precisa de Node 20+, ffmpeg e Python 3.10–3.13 (Linux ou macOS; no Windows, WSL). Não precisa de placa de vídeo.

```bash
git clone https://github.com/RenanPamplona/motion-studio.git && cd motion-studio
./setup.sh          # Node, Playwright/Chromium, Python (.venv), skill /motion em ~/.claude/skills e render de teste
./setup.sh --voz    # idem + Kokoro (narração PT-BR de rascunho) e faster-whisper (legenda palavra por palavra), ~1 GB
```

O `setup.sh` instala a skill a partir de `skill/motion/SKILL.md`, apontando pra esta pasta. Mudou a skill?
Rode `./setup.sh` de novo.

## Usar pelo claude.ai (no navegador, sem instalar nada)

O estúdio também roda dentro do claude.ai, no computador do próprio Claude. É o caminho pra quem não usa terminal.

1. Baixe o [`motion-studio-plugin.zip`](https://github.com/RenanPamplona/motion-studio/releases/latest/download/motion-studio-plugin.zip) (não descompacte).
2. No claude.ai, abra **Plugins** no menu da esquerda → **Adicionar** → **Fazer upload de plugin**.
3. Escolha o arquivo e clique em **Fazer upload**. Aparece a página do *Motion studio* com o selo **Adicionado**.
4. Numa conversa nova, escreva: `Use a skill motion e rode o teste do ambiente.` Em alguns minutos volta um vídeo de 12 segundos.
5. Pronto: é só pedir o vídeo, de preferência com os prints das telas e o logo anexados.

Precisa de um plano pago do claude.ai; não tem configuração pra ligar. Quem administra a conta da empresa pode clicar em
**Publicar para organização** na página do plugin, e o time inteiro recebe instalado. No navegador os vídeos ficam em até
~30 s por vez e a narração não é gerada lá (a voz da ElevenLabs entra como áudio anexado). O zip sai de
`claude-ai/montar-plugin.sh`.

## Como usar

Abra o Claude Code (de preferência com esforço xhigh) em qualquer pasta e peça:

    /motion vídeo de 25 s pro Instagram apresentando <produto>, <URL>

A skill conduz as etapas do diagrama e para nas três aprovações (storyboard, quadros e rascunho). Versão sem
paradas: `/motion rápido: <ideia>`.

Narração: o rascunho sai com Kokoro, local. Pra versão final, a skill escreve o texto com tags de tom pra
ElevenLabs, você gera o take no site, salva em `films/<filme>/audio/eleven/` e `tools/place_voice.py` encaixa na grade.
Capturando um app com login: só ambiente local/dev, nunca produção, e nada de dado real de cliente na tela.

### Rodar o filme-demo

```bash
node tools/preview.mjs examples/demo-farol              # player no navegador (espaço, ←/→, [ ], F formato, M som)
tools/sound.sh examples/demo-farol                      # trilha + efeitos (a narração precisa do ./setup.sh --voz)
node tools/render.mjs examples/demo-farol --fmt all     # final 60 fps com motion blur, 16:9 e 9:16
```

## Comandos à mão

```bash
tools/new.sh "Meu Filme"                                # cria films/meu-filme a partir do filme-modelo
node tools/preview.mjs films/meu-filme                  # player
tools/voice.sh films/meu-filme --voice pf_dora          # narração de rascunho + tempo de cada frase
tools/sound.sh films/meu-filme                          # som completo, mix em -14 LUFS e gráfico de sincronia
node tools/render.mjs films/meu-filme --stills scenes   # folha de quadros pra crítica
node tools/render.mjs films/meu-filme --draft           # rascunho rápido (30 fps, meia resolução)
node tools/render.mjs films/meu-filme --fmt all         # final 60 fps com motion blur, todos os formatos
node tools/render.mjs films/meu-filme --from 4 --to 7   # refaz só esses segundos
tools/review.sh films/meu-filme --at 4.2                # folhas de contato, celular, tira de quadros, loop
tools/player.sh films/meu-filme "Título"                # página pra assistir na TV ou no celular, na rede
```

Velocidade de referência (notebook com RTX 3050): 12 s em 1080×1920 a 60 fps com motion blur ≈ 35 s de render.

## O que tem aqui

```
engine/     motion.js (molas em forma fechada, track, ruído, layout por formato, grade de batidas)
            runtime.js (contrato seek(t), prefetch de quadros sob demanda, player de preview, helpers de texto/imagem/grão)
            fonts.css (Geist, Inter, Plus Jakarta Sans, Schibsted Grotesk, Instrument Serif, Fraunces, Space Grotesk,
            Anton, JetBrains Mono)
tools/      render.mjs  vídeo/quadros (um Chromium por worker, motion blur, pedaços com cache)
            preview.mjs player no navegador
            capture.mjs prints, recortes, paleta, fontes e logo de um site (com login, se precisar)
            sound.sh    batidas → síntese → mix -14 LUFS → gráfico de sincronia
            audio/synth.mjs  bateria, baixo, pluck, piano elétrico, pad, piano, efeitos de UI
            voice.sh    narração PT-BR local (Kokoro) com tempo de cada frase
            place_voice.py / words.py  encaixa um take gravado fora e gera legenda por palavra
            review.sh   folhas de contato / celular / tira de quadros / loop
            player.sh   página pra assistir (16:9/9:16, tela cheia) servida na rede
templates/film/   o filme-modelo (12 s) que todo filme novo copia
examples/   filmes de exemplo com o código inteiro (demo-farol: o vídeo do topo deste README)
prompts/    modelos de prompt: teste, produto, referência, UI morph, roteiro de diretor, crítica, notas,
            críticos por agente (visual e roteiro)
docs/conhecimento.md   o que funciona, o que foi criticado, números reais
CLAUDE.md   as regras da casa e os retornos de crítica de filmes reais (vale pra todo filme)
skill/      a skill /motion (o setup.sh instala no ~/.claude)
films/      seus filmes (fora do git; films/_teste = o modelo, criado pelo setup.sh)
```

## O que não entra no git

Os filmes (`films/`) ficam na sua máquina: renders, som gerado, prints de referência e takes de voz. Se quiser
versionar um filme seu, mova pra `examples/` ou tire a linha `films/` do `.gitignore`, e confira antes o que vai
junto (prints de app costumam ter dado real).

## Créditos

A ideia e a estrutura vêm do artigo "How to build motion design studio with Opus 5.5", do
[@0xMovez](https://x.com/0xMovez) ([Substack](https://movez.substack.com)), e dos autores que ele cita
(twoclipping, Tony Dinh, Rexan Wong, Donald, PDoom e outros; lista em `docs/conhecimento.md`). Os prompts em
`prompts/` são adaptações minhas, em português, das ideias desses posts. Depois o estúdio foi afinado fazendo vídeos
de feature de produto de verdade; as lições estão no `CLAUDE.md` ("Retornos de crítica").

## Licença

[MIT](LICENSE)
