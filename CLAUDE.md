# Motion Studio — regras da casa

Vídeos de motion design renderizados a partir de código. Valem pra todo filme em `films/`.
O processo completo (perguntas, etapas, aprovações) está na skill `/motion`. Conhecimento de fundo:
`docs/conhecimento.md`. Modelos de prompt: `prompts/`.

## Contrato de render
- Todo filme é função pura do tempo: `film({...})` de `engine/runtime.js`, cenas `draw(g, lt, ctx, t)`.
- Proibido em cena: `Math.random`, `Date.now`, `performance.now`, `setTimeout`, `requestAnimationFrame`,
  transição/animação CSS, estado guardado entre quadros. Aleatório só com `rng(seed)`/`hash()`/`noise1()`.
- Movimento com molas de `engine/motion.js` (`sp`, `track`, `trackN`, `indicator`, `swapAlpha`).
  Easing só pra coisa mecânica (contador, barra de progresso). Valor com vários alvos = `track()`.
- Medidas em `L.u` (1% do lado menor) e decisões de composição com `L.pick({portrait, landscape, square})`.
  Nunca pixel fixo: o mesmo filme sai em 9:16, 1:1 e 16:9 (reenquadra, nunca corta um 16:9 pra vertical).
- Tempo de tudo (BPM, cenas, momentos, efeitos) vem de `timing.js`, que imagem e som importam.
- Fonte usada no canvas tem que estar em `fonts:` do filme (senão o primeiro quadro sai com fonte errada).
  Fontes disponíveis em `engine/fonts.css`. Imagens em `images:`, json em `json:` (pré-carregados).

## Visual
- Proibidos (as marcas do vídeo de IA genérico): título centralizado em gradiente; tudo entrando em fade;
  rótulos de canto, moldura, HUD e "timecode" decorativo; glow em UI; explosão de partículas genérica;
  easing elástico/bouncy; gradiente em UI; ícones com traço desigual; tempo morto.
- Uma fonte de display + uma de UI. Um acento só (a não ser que a marca diga outra coisa).
- Algo novo a cada 2–4 s, mas **legível**: cada mensagem fica na tela pelo menos ~0,4 s por palavra.
  A crítica mais comum aos vídeos virais foi "rápido demais, não entendi nada, dá dor de cabeça".
  Em vídeo de produto, clareza vence energia: segure os quadros que carregam a mensagem.
- Texto que troca dentro de um container que se transforma: entra depois do morph começar e sai antes
  do próximo (`swapAlpha`). Sai antes do corte, nunca no corte.
- UI de produto: capture o app real (`tools/capture.mjs`) como **referência** e remonte os componentes em vetor
  no canvas, fiéis (mesma copy, cores, ícones, estrutura), pra poderem se transformar e fluir. Print colado na
  tela fica estático (crítica real). Nunca inventar tela ou função que o produto não tem.
- Vídeo de feature: o roteiro explica o conceito antes do caso (dor → "quando X, faça Y" → exemplo simples
  rodando → amplitude → atalho → CTA). Se alguém que nunca viu não entende a feature, o roteiro está errado.
- Gancho nos 2 primeiros segundos: a imagem mais forte do filme vem primeiro.

## Retornos de crítica (de filmes de produto reais): checar em todo filme
Vieram de quem pediu os filmes, assistindo os rascunhos. Retorno novo de quem pede um filme entra aqui.

**Ritmo**
- Passo com formulário, menu ou confirmação fica **≥ 4 s** na tela, e cada estado de um morph fica legível por **≥ 2 s**.
  Passos de ~2,6 s "passaram muito muito rápido". Uma mediana de movimento de 3,8 (a referência é 3,0) já pareceu
  corrida. Se não couber, aumente o filme (um foi de 48 pra 62 s e ficou melhor).
- Reel de Instagram: 34 s a 112 BPM com ~4 s parado depois de cada resposta foi "meio lento demais". Bom ficou
  126 BPM e 1,5–2,5 s de respiro depois da resposta. O que deixa lento é o tempo parado, não a velocidade da animação.
- Fluidez não é câmera derivando sobre a mesma informação. Precisa de **contraste de escala** a cada 3–5 s
  (tipo gigante → ícone grande → UI → campo de cor). Meça o tempo sem informação nova, não só o % parado.

**A UI tem que ser a do produto**
- O retorno mais forte foi "essa não é a nossa UI" (comunicado, fatura, dialog, indicadores redesenhados de cabeça).
  Antes de desenhar cada tela, abra a referência real (prints, design system, código do front) e copie estrutura, copy,
  cores, ícones e raios. Print com dado real: copie só o visual.
- Faltou referência de algum componente? Rode o app local e tire print (dev/local, nunca produção).
  Não é pra colar o print: é pra reconstruir fiel em vetor.
- Nada "indefinido": tabela com colunas e linhas completas, sem esqueleto cinza no lugar do conteúdo.
  Ícone em tile tem o mesmo raio e o mesmo traço do design system ("cantinhos quebrados" foi defeito apontado).

**Layout que quebra**
- Botão, chip, aba e item de menu **medem o próprio texto** (`g.measureText` com a fonte já setada).
  Largura fixa cortou rótulo de botão e fez texto de menu lateral encostar na divisória. Título longo reduz a fonte pra caber.
- Menu suspenso e dialog cabem na janela nos dois formatos (no 9:16 um menu passou da borda).
- Zoom de câmera ancorado no canto cortou a borda no 16:9: prefira morph da altura/largura da janela.

**Fluidez e composição**
- Ação repetida (3 logins, 3 trocas) não "reseta" a tela: as instâncias ficam lado a lado e a câmera desliza de uma
  pra outra. Reset + repetir pareceu "corrido e longo ao mesmo tempo".
- Transição que é a ideia do plano (3 telas virando 1) fica visível ≥ 1 s: afasta, mostra o grupo, junta devagar.
- Cartão que "vira" outro lugar: só o dado-chave viaja (num chip), o container sai opaco pra fora. Texto encolhendo
  junto com o cartão pareceu bug.
- Legenda que aparece e some logo antes de um corte pareceu bug: quando o tipo gigante já escreve a frase, a legenda
  some ANTES da varredura/corte, não depois. A legenda de uma frase começa ~0,06 s antes da primeira palavra: confira
  se ela não nasce na tela anterior.
- Dado que vira resposta de um assistente sai DA UI (célula/linha acende, chip viaja), nunca de um número gigante solto.
- 16:9 vazio: preencher com o contexto real daquela tela do app, mesmo que o 9:16 fique diferente.
- Trecho que mostra o resultado (gráfico subindo, saldo) precisa de tempo pra ser visto: chips pousando + gráfico +
  cartão + ida pra próxima aba em 4 s foi "muito corrido". Dê 2–3 s ao resultado e ~1,5 s à câmera indo pra próxima tela.
- Elemento que é a ação do plano (o arquivo caindo no botão) não pode ser tímido: grande, mais tempo no ar, o alvo reage.
  Confira se ele não está sendo cortado pelo recorte do conteúdo.
- O que recebe destaque (pulso num status) tem que estar no quadro: enquadre antes do destaque.
- Clique tem que cair DENTRO do alvo no estado em que o alvo está naquele instante (uma barra que abria depois
  empurrava as caixas e o cursor mirava a posição errada). E o alvo não pode estar fora da tela.
- Traço/sublinhado que liga dois elementos termina com folga antes da caixa, não encosta na borda.
- Número dentro de cartão: a fonte se ajusta pra caber.
- Narração com frase cortada no meio: a segunda parte tem que se ligar sozinha ("E outro pra confirmar" não ligava;
  virou "E mais um clique pra confirmar").
- Roteiro também passa por crítico (um agente só): a versão que nasceu de um crítico de roteiro (dor → conceito →
  exemplo → amplitude → resposta) ficou bem melhor que a que só teve crítica visual.

**UI: clean vence completo**
- Tabela: só as colunas que servem à mensagem; coluna de ações sempre presente, mas enxuta (3 ícones; 5 ficou "muita coisa").
- Formulário/modal: fiel no componente, enxuto no conteúdo. "Opções avançadas / Adicionar item / Total" que o crítico
  pediu por fidelidade foram rejeitados. Crítico pede completude; quem pede o filme costuma preferir clean.

**Dados sensíveis**
- Número de cartão, CVV e validade nunca aparecem, nem fictícios. Checkout em vídeo: campos e cartão só com pontinhos.
- Celular com página web: desenhe a barra de status e a de endereço; conteúdo atrás da ilha da câmera pareceu bug.
- Celular e aviso têm que ser fiéis ao iPhone/iOS: proporção 15 Pro (0,48), borda fina com aro e botões laterais,
  Dynamic Island, lanterna/câmera/barra na tela de bloqueio, aviso do iOS 17 (material claro, ícone, título em negrito +
  "agora", sem nome do app em caixa alta) chegando por baixo. Medir em pontos (tela/393); o aviso pode ser 1,2× o real,
  e no 16:9 a câmera chega nele pra ler. Pronto em examples/demo-farol (phoneScreen/notification).

**Colagem de filmagem** (clipes de vídeo recortados, corte na batida)
- Palavra solta em tipo gigante com filmagem dentro "não deu pra entender": só funciona quando a palavra é o próprio
  produto. O fecho tipográfico repete a frase inteira, com o grifo do começo.
- Faixa lenta (hip-hop a 96 BPM) ficou "muito chill" pra corte na batida. Funcionou melhor a trilha sintetizada a 115 BPM
  (bateria quebrada + 808 + riff, parada antes da palavra-chave, corte seco no fecho).
- Clipes como sequência de JPG: carregue sob demanda com `prefetch(ts, ctx)` no `film()` (o runtime chama antes de cada
  quadro no render e adianta 0,25 s no player), em vez de carregar tudo na abertura.

**Fim**
- Todo filme fecha com CTA (o mesmo em todos os vídeos da marca), até vídeo pensado pra cliente atual.
- Texto de apoio do fim (ex.: o caminho do menu até a feature) some ANTES do logo começar; não fica junto com o logo.
- Logo final = a animação oficial da marca, se existir (.mov com alpha → quadros PNG em `assets/logo/`). Reuse entre filmes.

**Processo**
- Crítica por subagente numa **cópia separada** do filme (films/x-v2) e rascunho só do 16:9 pra comparar com a v1
  funcionou bem. O crítico olha quadros com ffmpeg; recuse o que contraria um retorno registrado e diga o porquê.
- Pra assistir na TV: out/index.html (player tela cheia, 16:9/9:16) + servidor com Range em 0.0.0.0
  (http.server puro não serve Range e player de TV costuma pedir).

**Voz**
- Tom de **anúncio de Instagram**, com energia. Calmo demais foi criticado. A qualidade boa veio da ElevenLabs:
  a pessoa gera o take no site e `tools/place_voice.py` encaixa na grade (formato do `place.json` no topo do script).
- A fala tem que cobrir o filme: 36–42 s de fala num filme de 62 s deixou buracos.
- Texto pra ElevenLabs: o roteiro com **tags de tom em inglês entre colchetes** no começo de cada frase
  (`[energetic, confident announcer]`, `[excited]`, `[emphasis] só`…), sem reticências; estabilidade ~30% (Criativo).
  Imprima no chat pronto pra copiar, sempre nesse formato.
- Encaixe do take: transcreva com palavras (faster-whisper), corte cada frase em silêncio real medido no RMS
  (o Whisper cola frases e erra o início de palavra suave), monte `audio/eleven/place.json`, rode `place_voice.py`,
  troque os textos de `voice_lines.json` pelo roteiro e rode `words.py` (legenda com o texto do roteiro, tempos do
  áudio). Depois ajuste os tempos de clique/logo/CTA às palavras da voz nova.
- Trocou o take? Confira se **toda** linha do `voice.txt` tem áudio no mix novo (já aconteceu de a fala de abertura
  ficar muda).

## Som
- Música e efeitos sintetizados em `sound.mjs` (biblioteca `tools/audio/synth.mjs`), a não ser que exista
  `audio/track.wav`. Corte de cena em tempo forte, troca de estado na batida, efeito no pico medido.
- Narração local: `audio/voice.txt` → `tools/voice.sh` (Kokoro PT-BR). Cenas sincronizam com `audio/voice_lines.json`.
- Loudness final: -14 LUFS, pico -1 dBTP (o `tools/mix.py` faz isso).

## Laço antes de mostrar qualquer coisa
1. `node tools/render.mjs films/x --stills scenes` (ou `beats`) e OLHE a folha.
2. Nota de 1 a 10 em: gancho nos 2 s · leitura no celular · qualidade do movimento · variedade ·
   composição · fidelidade à marca · sincronia com o som (veja `out/review/sync.png`).
3. Corrija os 3 piores problemas. Repita até tudo dar 8+. Registre em `docs/review_log.md`.
4. Só então o render completo. Depois do render: `tools/review.sh films/x --at <t>` e mais uma rodada.

## Ferramentas
| comando | faz |
|---|---|
| `tools/new.sh <nome>` | cria `films/<nome>` a partir de `templates/film` |
| `node tools/preview.mjs films/x` | player no navegador (espaço, ←/→, [ ], F formato, M som) |
| `node tools/capture.mjs <url> films/x [--pages /a,/b] [--login\|--auth]` | prints, recortes, paleta, fontes, logo |
| `tools/sound.sh films/x` | batidas da faixa, síntese, mix -14 LUFS, `out/review/sync.png` |
| `tools/voice.sh films/x --voice pf_dora` | narração + tempos por frase |
| `node tools/render.mjs films/x --stills scenes\|beats\|every:0.5\|1,2.5` | folha de quadros pra crítica |
| `node tools/render.mjs films/x --draft` | rascunho rápido (30 fps, sem blur, meia resolução) |
| `node tools/render.mjs films/x [--fmt all] [--from 4 --to 7]` | final 60 fps com motion blur; faixa = só refaz aqueles segundos |
| `node tools/render.mjs films/x --mux` | só troca o som (depois de mexer em sound.mjs/voz), sem re-renderizar imagem |
| `tools/review.sh films/x [fmt] --at 4.2` | folhas contato / celular / tira de 12 quadros / loop |
| `tools/player.sh films/x "Título" [porta]` | página pra assistir (out/index.html, 16:9/9:16, tela cheia) + servidor com Range em 0.0.0.0 |

## Armadilhas conhecidas
- Voz: Kokoro + faster-whisper ficam no `.venv` do estúdio (`bash setup.sh --voz`;
  faster-whisper 1.2 precisa de `av==18.1.0`, o 19 quebra com `metadata_errors`). `words.py` roda com `.venv/bin/python -I`.
- O Chromium do Playwright some do cache de vez em quando (`Executable doesn't exist`): `npx playwright install chromium`
  na pasta do estúdio e repita. Aconteceu 14/10 e 15/10.
- `will-change` ou escala de câmera em elemento DOM deixa texto borrado: prefira canvas.
- Último quadro tem que ser igual ao primeiro (cursor incluso) se o vídeo for em loop.
- `shadowBlur` grande é caro no render; use com parcimônia.
- Áudio: o Claude não ouve. Confira sincronia pela `sync.png` e peça pra quem pediu ouvir o rascunho.
- RAM: o render abre um Chromium por worker (~300 MB cada). Com pouca memória livre, `--workers 3`.
- `g.filter = 'blur(...)'` por elemento (ou com a grade de pontos desenhada por baixo) custa SEGUNDOS por quadro
  (medido: 22–61 s). Desfoque/profundidade de campo é em camada: desenha o que está fora de foco num canvas à parte
  e borra uma vez por quadro (um `filter` só e `drawImage` de volta). Quadro normal: 15–50 ms.
- Folha de quadros demorando mais que uns 20 s = algum quadro caro. Meça antes de seguir:
  `node tools/_dev/prof.mjs films/x <fmt> 1 2 3…` (ms por quadro), `tools/_dev/sheets.sh` (folhas com o tempo escrito),
  `tools/_dev/still.sh <mp4>` (% de tempo parado; métrica burlável por deriva de câmera, olhe as folhas também).
