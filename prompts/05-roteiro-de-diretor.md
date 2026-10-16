# L4 · Roteiro de diretor (produção longa, várias sessões)

Os vídeos de 2 min com milhões de views não tinham "um prompt": tinham um roteiro de 9.500 a 19.000 caracteres
que contrata uma equipe. O do Donald (Claude Pop) foi ditado em 5 min e rodou 12 h sozinho; está na íntegra no post dele, citado no artigo do @0xMovez (link no README). Esqueleto que todos compartilham:

```
Você é diretor, animador, sound designer e engenheiro de render de um filme de [DURAÇÃO] feito em código,
no estúdio motion-studio (siga o CLAUDE.md). É uma produção de várias sessões. Não corra pro render final.

## O filme numa linha
[LOGLINE. O que quem assiste tem que sentir no fim.]

## Referências e material
- films/[nome]/refs/: [vídeo / quadros / biblioteca de imagens]. Leve a gramática, nunca o conteúdo.
- films/[nome]/assets/site/: prints e componentes reais do produto (tools/capture.mjs).
- Música: [audio/track.wav, inalterada — meça as batidas] ou [sintetize em sound.mjs, [BPM] BPM, clima: ...].
- Narração: [audio/voice.txt, voz pf_dora|pm_alex] ou nenhuma.

## Visual
[3 a 5 linhas: paleta, tipo, textura, linguagem de câmera. Visuais proibidos.]

## Roteiro por batida
0:00–0:02  gancho: [a imagem mais forte]
0:02–0:10  [ato 1]
...        uma recompensa visual nova a cada 3–5 s, cada mensagem legível
[FIM]      [chamada / logo] (se for loop: o último quadro prepara o primeiro)

## Texto na tela
Quando o texto fica enorme e quando fica como legenda. A composição deixa espaço pra ele.

## Etapas (não pule nenhuma)
1. docs/style_guide.md e docs/shotlist.md (cada plano: quadros, câmera, texto, efeito sonoro). Me mostre.
2. Um quadro parado por plano (--stills scenes). Folha de contato. Crítica.
3. Animatic em rascunho (--draft) com som provisório. Acertar ritmo antes de polir.
4. Animação completa, passada de polimento, passada de som, render final.
5. Filme acima de ~45 s: escreva docs/ANIMATION_GUIDE.md primeiro e divida em capítulos (um arquivo por
   capítulo em chapters/), um subagente por capítulo, todos seguindo o guia.

## Laço de crítica (todo plano, no mínimo 3 rodadas)
Folhas de quadros, nota de 1 a 10 em: gancho, leitura a 360 px, movimento, composição, profundidade, sincronia
com o som, acabamento. Registre notas + os 3 maiores problemas em docs/review_log.md. Corrija. Repita até tudo 8+.

## Entregas
out/final_<fmt>.mp4 (todos os formatos) · out/review/contact_<fmt>.png · out/poster.png · docs/ atualizados
```
