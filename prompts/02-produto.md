# L2 · Vídeo de produto (marca real)

Base: Tony Dinh (TypingMind, "US$ 1.000 numa agência, 30 min aqui") e a versão 2 que ele achou bem melhor.
O que faz a diferença: URL real + assets reais + música + "quebre os prints em componentes".

## Prompt original dele (v2, 30 s)
> Make a dynamic 30-second motion graphics video that shows what an incredible motion designer you are, like it's
> your showreel for a résumé. go all out. Make it a video to introduce http://typingmind.com. Use actual product
> screenshot/logo/assets. Must have music and motion must match the music. Do it like a real professional
> production video, not like a demo or prototype. Add more animation and motion design; avoid using screenshots
> as raw; instead, break them down into components/icons so we can animate those too. Make the motions more
> juicy. Use the best motion design techniques you can.

## Versão do estúdio
```
Filme de [DURAÇÃO] s para [PRODUTO] ([URL]), com energia de showreel de motion designer, mas legível:
quem nunca viu o produto tem que entender o que ele faz.

Material
- node tools/capture.mjs [URL] films/[nome] --pages [páginas]. Liste o que achou antes de animar.
- Nunca redesenhe a UI de cabeça. Recorte os prints reais e quebre em componentes pra animar as peças.

História (uma ideia por batida, 2 a 4 s cada)
1. Gancho: a dor em 5 palavras de tipo cinético grande.
2. O produto aparece; a UI se monta peça por peça.
3. Três recursos, cada um como um momento de UI com o cursor fazendo uma ação real.
4. Um número que prova que funciona: [MÉTRICA].
5. Logo + [CHAMADA].

Som: trilha original sintetizada em sound.mjs, [BPM] BPM; cliques e whooshes na batida.
Formatos: 9:16 primeiro, depois 1:1 e 16:9 da mesma linha do tempo.
Antes do render completo, me mostre a folha com um quadro por batida.
```
Narração e mascote (achxvi, Pocketsflow): voz explicando o produto + personagem. Aqui: `audio/voice.txt` + voice.py.
