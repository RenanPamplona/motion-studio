---
name: motion
description: Produz vídeos de motion design de qualidade de agência renderizados a partir de código, no estúdio local ~/motion-studio (motor seek(t), molas, motion blur, música e efeitos sintetizados, narração PT-BR local, autocrítica por folhas de quadros). Use quando alguém pedir um vídeo animado, vídeo de produto/lançamento, showreel, anúncio em vídeo, explicador animado, reels/TikTok animado, motion graphics, ou disser /motion. Invocado via /motion [ideia ou "rápido: <ideia>"].
---

# /motion — estúdio de motion design

O estúdio fica em `~/motion-studio`. **Antes de tudo leia `~/motion-studio/CLAUDE.md`** (regras de render, visual,
som, ferramentas) e, na primeira vez na conversa, `~/motion-studio/docs/conhecimento.md` (o que separa vídeo
bom de vídeo "meio mid"). Modelos de prompt em `~/motion-studio/prompts/`. O filme-modelo
(`templates/film/`) mostra como uma cena, o `timing.js` e o `sound.mjs` se encaixam: leia antes de escrever cenas.

A tese: o prompt é 10% do vídeo. Os outros 90% são material real, referência, som na grade e olhar os próprios
quadros até tudo dar 8+. Não pule as etapas porque "dá pra fazer de uma vez": os vídeos de uma tacada só
ficam parecidos entre si e foram criticados por serem rápidos demais e com cara de template.

Esforço: filme novo pede xhigh ou max. Se a sessão estiver em esforço menor, avise em uma linha e siga.

## Modos
- **Completo (padrão):** as 8 etapas abaixo, com as 3 aprovações (★).
- **Rápido** (`/motion rápido: …` ou a pessoa pede "de uma vez"): brief mínimo, sem as aprovações ★, mas o laço
  de crítica (etapa 7) continua obrigatório antes de entregar.

## 1. Brief
Preencha `docs/brief.md` com o que já veio no pedido. Pergunte só o que falta e muda o filme, com
AskUserQuestion (até 4 perguntas por vez, cada uma com opção recomendada):
pra quê/onde roda (define formato e se toca com som) · duração · material (URL pública, app local, prints) ·
referência visual · som (sintetizar com clima X / faixa da pessoa) e narração (sim/não; rascunho com Kokoro `pf_dora`/`pm_alex`,
final com take da ElevenLabs que a pessoa gera, em tom de anúncio de Instagram) · CTA final.
Antes do storyboard, releia a seção "Retornos de crítica" do `~/motion-studio/CLAUDE.md`: ela vale em todo filme. Padrões se a pessoa não souber: 9:16 primeiro, 20–30 s, música sintetizada,
sem narração, legendas grandes (a maioria assiste sem som).

## 2. Filme e material
- `cd ~/motion-studio && tools/new.sh "<nome>"`
- Material real: `node tools/capture.mjs <url> films/<nome> --pages /,/x`. App com login: peça pra pessoa rodar
  `! cd ~/motion-studio && node tools/capture.mjs <url> films/<nome> --login` (abre a janela, a pessoa entra e fecha),
  depois capture com `--auth --pages ...`.
  **App da empresa: só ambiente local/dev, nunca produção, e nunca dado real de cliente na tela.** Use conta
  demo ou dados fictícios plausíveis.
- Abra `assets/site/manifest.json` e alguns recortes. Liste pra pessoa o que achou (cores, fontes, logo, telas boas
  pra animar) antes de animar. Os prints são **referência**: remonte os componentes em vetor no canvas, fiéis à
  copy, cores, ícones e estrutura, pra poderem se transformar. Print colado na tela fica estático.

## 3. Visual
Com referência: siga `prompts/03-referencia.md` → `docs/style_guide.md`.
Sem referência: não caia no padrão. Proponha 2–3 direções visuais em uma linha cada (ex.: "editorial claro com
serif e um acento", "UI morph em fundo quente tipo Dribbble", "colagem de papel com grão"), com a marca dela
como base. Lembre: "mais ousado" aqui = identidade (o ativo de marca desperdiçado), não fonte maior.

## 4. Storyboard ★
Escreva **3 variantes** curtas (logline + 5–8 planos de uma linha cada, com o gancho dos 2 primeiros segundos).
A pessoa escolhe ou mistura. Depois, `docs/shotlist.md` na grade de batidas (BPM, compassos, o que acontece em cada
batida, texto na tela, efeito sonoro). **Espere o OK** antes de codar.

## 5. Quadros parados ★
- `timing.js`: BPM, `T` (início/fim de cada plano, em tempo forte), paleta, momentos internos, `CUES`.
- `film.js`: implemente cada plano. Comece desenhando o estado-chave de cada um (composição, tipo, cor),
  depois o movimento. Reaproveite padrões do filme-modelo (máscara de texto, morph com `track`, cursor, contador).
- `node tools/render.mjs films/<nome> --stills scenes` → abra a folha, critique (etapa 7, uma rodada), corrija.
- Mostre a folha pra pessoa (caminho do PNG). **Espere o OK** na composição antes do polimento de movimento.

## 6. Som e rascunho ★
- `sound.mjs` (trilha + efeitos nos `CUES`) ou `audio/track.wav`. Narração: escreva `audio/voice.txt`
  (frases curtas; `@t` pra prender uma frase num tempo) e rode
  `tools/voice.sh films/<nome> --voice pf_dora`. Ajuste `T` pelos tempos de
  `audio/voice_lines.json` (o filme pode importar esse json).
- `tools/sound.sh films/<nome>` → confira `out/review/sync.png` (cortes nos tempos fortes, efeitos no lugar).
- `node tools/render.mjs films/<nome> --draft` → a pessoa assiste `out/draft_<fmt>.mp4` com som
  (ou `node tools/preview.mjs films/<nome>` pro player). Você não ouve: **a opinião de quem pediu sobre som e ritmo é a fonte**.
  **Espere o retorno** (ritmo, legibilidade, música).

## 6b. Críticos por agente (depois do primeiro rascunho)
Dois agentes, **opus**, **um de cada vez**,
cada um sem sub-agentes, sem web e **sem editar código**: entregam um relatório e você aplica. Cada rodada aplicada vira uma
cópia nova do filme (`rsync -a --exclude out films/<nome>/ films/<nome>-v2/`, depois `-v3`…), pra pessoa comparar com a anterior.
- **Crítico de roteiro** (`prompts/09-critico-roteiro.md` → `docs/roteiro_vN.md`): estrutura (dor → conceito → exemplo →
  amplitude → CTA), gancho, fio, payoff, copy frase a frase, ritmo; propõe roteiro plano a plano e a narração pronta pra
  ElevenLabs. Tem liberdade pra mudar bastante. Rode antes do take da ElevenLabs. Se a direção mudar muito, mostre à pessoa
  em tabela curta e espere o OK antes de codar.
- **Crítico visual** (`prompts/08-critico-visual.md` → `docs/critica_vN.md`): quadro a quadro com ffmpeg nos dois formatos,
  checklist "Retornos de crítica", cliques dentro do alvo no instante do clique, colisões, fidelidade lado a lado com a UI real.
Num filme real a ordem foi visual (v2) e depois roteiro (v3), e o roteiro mudou mais. Em filme novo, prefira **roteiro primeiro** (muda mais coisa) e
o visual depois, sobre o rascunho do roteiro novo. Recuse e diga o porquê de qualquer sugestão que contrarie um retorno registrado
(ex.: completude no lugar de clean). Os críticos não pegam tudo (abas erradas numa tela de detalhe passaram pelos
dois): compare você mesmo cada tela com o código.

## 7. Polimento + laço de crítica (mínimo 3 rodadas)
Use `prompts/06-critica.md`. Cada rodada: folha de quadros (`--stills beats` ou `every:0.5`), notas de 1 a 10
nos 8 critérios (inclusive **clareza**), os 3 piores problemas com tempo, correção, registro em
`docs/review_log.md`. Em toda rodada, passe também o checklist "Retornos de crítica" do CLAUDE.md: tela de ação ≥ 4 s,
cada tela comparada lado a lado com a referência real, texto cortado ou encostando, menu fora da janela, fala cobrindo
o filme e toda linha com áudio. Até tudo 8+. Depois do render final: `tools/review.sh films/<nome> --at <t do trecho mais rápido>`
e mais uma rodada olhando a tira de quadros (pulos, sobreposição, texto piscando) e a folha do celular.
Re-render parcial: `--from s --to s`. Mudou só o som: `tools/sound.sh` + `render.mjs --mux`.

## 8. Entrega
- `node tools/render.mjs films/<nome> --fmt all` (só os formatos do brief).
- Pôster: `node tools/render.mjs films/<nome> --stills <t do melhor quadro>` e copie pra `out/poster.png`.
- **Página pra assistir** (sempre, sem precisar pedir): `tools/player.sh films/<nome> "<Título curto>"` em segundo plano
  (Bash com run_in_background). Ela grava `out/index.html` (▶ Assistir, botões 16:9 / 9:16, tela cheia, esconde a barra
  parada) e serve `out/` com Range em 0.0.0.0 numa porta livre de 8780–8799.
  Passe os dois links: `http://127.0.0.1:<porta>/` e o da rede (`http://<IP>:<porta>/`, pra TV/celular). Pode subir
  logo que o primeiro `final_*.mp4` existir e avisar quando o outro formato entrar.
- Entregue: os links da página, caminhos de `out/final_<fmt>.mp4`, a folha de contato, as notas finais e **o que você
  melhoraria na próxima versão**.
- Retorno novo sobre vídeo vai pra seção "Retornos de crítica" do `~/motion-studio/CLAUDE.md` (vale de qualquer pasta).

## Filmes longos (> ~45 s)
Escreva `docs/ANIMATION_GUIDE.md` (paleta, tipo, molas, como cenas entram/saem, helpers comuns em `lib.js`)
e divida em capítulos (`chapters/ch01.js`…), cada um exportando suas cenas. Um subagente por capítulo
(modelo opus), todos lendo o guia e o CLAUDE.md; proíba subagente de chamar subagente e limite buscas na web.
Você integra, revisa a folha de cada capítulo e garante as transições entre eles.

## Nunca
- Inventar tela ou função que o produto não tem. Colar print parado no lugar de UI animada. Mostrar dado real de cliente. Usar `Math.random`/timers em cena.
- Entregar sem ter olhado a folha de quadros do render final.
- Dizer que o som está bom sem a pessoa ter ouvido.
