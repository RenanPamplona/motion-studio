---
name: motion
description: Faz vídeos animados de produto (lançamento, novidade, anúncio, reels) escritos em código e renderizados em MP4 no computador do Claude, nos formatos 16:9 e 9:16, com trilha e efeitos sintetizados e legenda. Use quando a pessoa pedir um vídeo animado, vídeo de produto ou de lançamento, motion graphics, reels animado, ou disser /motion. Também roda o teste do ambiente quando a pessoa pedir "teste do ambiente".
---

# Motion Studio no claude.ai

Esta skill traz o estúdio inteiro (motor, ferramentas, filme-modelo, guias). Você trabalha no computador do Claude,
não no da pessoa: ela não vê arquivos nem terminal, só o chat, as imagens que você mostra e os arquivos que você entrega.
Quem pede costuma ser de marketing: fale sem jargão técnico, não mostre comandos nem código, mostre quadros e vídeos.

## Antes de tudo: montar o estúdio
1. Copie a pasta desta skill (onde está este SKILL.md) pra uma pasta gravável: `cp -r <pasta-da-skill> ~/motion-studio`.
   Trabalhe sempre em `~/motion-studio`.
2. Se a pessoa pediu **teste do ambiente**: rode `bash ~/motion-studio/claude-ai/testar.sh`, mostre o relatório
   inteiro (as linhas ✓/✗), entregue o vídeo de teste e a folha de quadros se saíram, e pare aí.
3. Senão, instale uma vez por conversa: `npm ci`, `npx playwright install chromium`, e o Python
   (`python3 -m venv .venv && .venv/bin/pip install -q numpy librosa soundfile matplotlib`).
   Se o download do Chromium for bloqueado (é o normal no claude.ai), use o que vem dentro do npm:
   `npm i --no-save @sparticuz/chromium && node claude-ai/chromium.mjs > .motion-chrome`. O render lê o
   `.motion-chrome` sozinho; se o caminho dentro dele sumir (pasta temporária limpa), rode o `chromium.mjs` de novo.
   Se algo falhar (rede bloqueada, tempo esgotado), diga à pessoa em uma frase o que travou e como liberar
   (normalmente: em Configurações, ligar a execução de código e o acesso à internet), sem despejar o log.
4. Leia `~/motion-studio/CLAUDE.md` (regras de render, visual, som) e `docs/conhecimento.md`. O filme-modelo
   `templates/film/` mostra como `film.js`, `timing.js` e `sound.mjs` se encaixam: leia antes de escrever cenas.

## Diferenças do navegador (valem acima do CLAUDE.md)
- **Sem prévia ao vivo e sem página local**: tudo que a pessoa vê são imagens e MP4 que você entrega.
  Entregue arquivos copiando pra `/mnt/user-data/outputs/` (se essa pasta existir; senão, onde o ambiente indicar).
- **Material**: prints que a pessoa anexa na conversa, o logo e as cores da marca. Copie os anexos pra
  `films/<nome>/assets/`. Nunca peça login de sistema. Nunca deixe dado real de cliente aparecer: se o print tiver
  nome, e-mail ou valor de cliente de verdade, troque por fictício ao remontar a tela.
- **Sem narração local** (o Kokoro é pesado demais aqui). Padrão: sem narração, legendas grandes. Se a pessoa quiser
  voz, escreva o texto da locução pronto pra ela gerar na ElevenLabs e anexar o MP3; aí encaixe com `tools/place_voice.py`.
- **Sem subagentes**: as críticas (roteiro e visual) você faz em sequência, olhando as folhas de quadros.
- **Tempo**: comandos longos podem estourar o limite. Filmes de até 30 s; `--workers 2`; o final em pedaços
  (`--from 0 --to 10`, depois `--from 10 --to 20`…) se um render inteiro passar de uns 5 minutos.
- Os caminhos `~/projetos/motion-studio` do CLAUDE.md e dos guias são `~/motion-studio` aqui.

## O caminho de um filme (3 paradas pra pessoa decidir)
1. **Brief**: pergunte só o que falta e muda o filme, numa mensagem curta com sugestões: onde vai passar (formato),
   duração (padrão 20–30 s), o que mostrar, CTA final, clima da música. Peça os prints e o logo.
2. **Roteiro ★**: 3 roteiros curtos (uma linha de ideia + 5 a 8 cenas, com o gancho dos 2 primeiros segundos).
   A pessoa escolhe ou mistura. Espere a resposta.
3. **Quadros ★**: `tools/new.sh "<nome>"`, escreva `timing.js` e `film.js` remontando as telas em vetor (print colado
   fica parado), rode `node tools/render.mjs films/<nome> --stills scenes --workers 2`, olhe a folha, corrija o que
   estiver ruim e mostre a folha à pessoa. Espere o ok.
4. **Rascunho ★**: `sound.mjs` com trilha e efeitos, `bash tools/sound.sh films/<nome>`,
   `node tools/render.mjs films/<nome> --draft --workers 2`. Entregue o `out/draft_<fmt>.mp4` e peça retorno de
   ritmo e música (você não ouve: a opinião dela é a fonte).
5. **Crítica**: antes de cada entrega, siga `prompts/06-critica.md`: folha de quadros, nota de 1 a 10 por critério,
   os 3 piores problemas com o segundo exato, corrija. Repita até tudo 8 ou mais.
6. **Final**: `node tools/render.mjs films/<nome> --fmt all --workers 2` (só os formatos pedidos), confira a folha
   do final e entregue os MP4 com uma frase do que você melhoraria numa próxima versão.

## Nunca
- Inventar tela ou função que o produto não tem. Mostrar dado real de cliente. Usar `Math.random` ou timers em cena.
- Entregar sem ter olhado a folha de quadros do render final. Dizer que o som está bom sem a pessoa ter ouvido.
