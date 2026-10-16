# O que sabemos sobre motion design feito pelo Claude

Destilado do artigo "How to build motion design studio with Opus 5.5" (@0xMovez, 27/09/2026), dos 21 posts
que ele cita, das respostas a esses posts e das folhas de quadros dos vídeos. Fontes: o artigo e os posts
originais (links no README).

## A ideia central
O modelo não gera vídeo: ele escreve um programa que desenha o quadro exato de qualquer instante (`seek(t)`),
e um navegador sem tela fotografa quadro a quadro. Isso é determinístico: mudar algo é editar uma linha e
re-renderizar. **O prompt é 10% do vídeo; os outros 90% são a estrutura em volta** (motor, referência,
som na grade, e o modelo olhando os próprios quadros).

## Quatro níveis de esforço (tamanho do prompt × tempo de execução)
| nível | prompt | tempo | o que testa | exemplos |
|---|---|---|---|---|
| L1 frase única | ~150 caracteres | 15–50 min | o motor, não a ideia | showreel "for a résumé" |
| L2 vídeo de marca | ~350 caracteres | 30–45 min | URL + "use os assets reais" + "tem que ter música" | Tony Dinh (TypingMind), achxvi |
| L3 especificação | 1,5k–3k | 1–2 h | lista de estados na grade de batidas | twoclipping (UI morph), verbove (MakerMap) |
| L4 roteiro de diretor | 9,5k–19k | 6–12 h autônomo | "contrata uma equipe": referências, chaves, etapas, crítica | Donald (Claude Pop), Pleometric, Pradeep |

Números reais declarados: curta em aquarela de 45 s (Mable Joseph) = 62,7M tokens (96% cache), 163 chamadas,
~US$ 34 de API, 6¾ h no total e 1½ h de mão na massa. Steve Jobs de 2 min (oozn) = Remotion + SVG,
~8,7 mil linhas, boneco articulado com caminhada procedural, 23 transições, 3.570 quadros em < 5 min de render.

## Quatro caminhos até o MP4
| caminho | melhor pra | força | fraqueza |
|---|---|---|---|
| A · desenhado em código (canvas/SVG + headless) | showreel, UI motion, loops, pixel art | zero dependência, tudo editável; é o que o Opus escolhe sozinho | personagem e fotorrealismo pedem muita especificação |
| B · framework (Remotion / HyperFrames) | explicadores, vídeo de produto, séries | preview com linha do tempo, componentes reutilizáveis | Remotion exige licença paga pra empresa com mais de 3 pessoas |
| C · misto (modelos de imagem/vídeo + Opus compondo) | clipe, história com personagem | física e rosto vindos do modelo de vídeo | custo de API, sincronia, menos determinismo |
| D · filmagem real editada | talking head, reels | seu rosto e sua voz | precisa de material bruto e áudio limpo |

**Este estúdio é o caminho A**, com som sintetizado e voz local. O C (gerar e redesenhar por cima) é extensão
possível: gerar base com modelo de vídeo e redesenhar em JS por cima, mostrando só a camada desenhada.

## O que separa os virais dos "ficou meio mid"
1. **Referência.** Sem referência o modelo cai no padrão: texto centralizado, gradiente, tudo em fade.
   Nomear um estilo funciona melhor que descrever. Um quadro de referência já basta: diga o que levar
   (paleta, tipo, grão) e o que não levar (o assunto). De um vídeo: extrair quadros a cada 0,5 s e escrever
   `style_guide.md` antes de qualquer código. A gramática da referência, nunca o conteúdo.
2. **Material real.** Prints, logo, cores e fontes do produto de verdade. A segunda versão do Tony Dinh ficou muito
   melhor com uma frase: "não use os prints crus; quebre em componentes/ícones pra animar as peças".
3. **Lista de estados, não vibe.** O prompt mais salvo da semana (twoclipping, 907k views, 21k bookmarks) era
   uma especificação: um elemento só que nunca corta, mudando tamanho, raio e cor de estado em estado, um cursor
   dirigindo cada mudança, 120 BPM com algo acontecendo em toda batida, último quadro igual ao primeiro.
4. **Som na grade.** Ninguém adicionou som depois: foi sintetizado em código, cortes travados em 120 BPM.
   Com faixa pronta: medir batidas (librosa) e colocar troca de estado na batida, efeito no pico medido.
5. **O modelo olha os próprios quadros.** Folha de contato, tira de quadros seguidos, teste no tamanho do celular,
   nota de 1 a 10, corrigir os 3 piores, repetir até 8+. "Iteração é o método, não uma falha."
6. **Storyboard antes de animar** (Rexan Wong): pedir 3 variantes de storyboard, escolher uma, pedir um quadro
   parado por cena antes de qualquer movimento. Consertar storyboard é muito mais barato que consertar render.
7. **Notas de diretor com vocabulário de câmera**: "desacelera todo zoom pra 0,7×", "corte seco aqui",
   "empurra a câmera no botão". "Melhora isso" gera mudança aleatória.
8. **Esforço**: os virais rodaram em xhigh ou max. Médio pra ajustes e re-render.

## O que as respostas criticaram (o artigo não fala disso)
- "Rápido demais, não entendi o produto", "slam cuts dão whiplash", "dor de cabeça com a música".
  Um autor passou a pedir pra o modelo "chill out a bit".
- "Já vi 5 desses, virou template", "cara de IA que a gente odeia". O prompt de uma linha gera vídeos que
  rimam entre si (o dataset athemeroy chama de "brief contagion"): use só pra testar o motor.
- Conclusão: pra vídeo de produto, ritmo legível e identidade própria valem mais que densidade de efeito.

## Técnicas que valem ouro
- **Mola em forma fechada** em vez de easing: acelera, passa um fio, assenta. Presets: snappy k320 d30 (UI, borda
  que lidera), default k170 d26 (cards, câmera), heavy k90 d20 (tipo grande, logo), playful k220 d14 (mascote).
- **Uma mola por mudança de alvo** (`track`): movimento contínuo e o quadro 812 sai sem simular 0..811.
- **Indicador que estica**: bordas em molas diferentes.
- **Motion blur**: média de subquadros (aqui: 4 subquadros num obturador de 180°).
- **Gerar e redesenhar por cima** (Donald): modelo de vídeo dá movimento/física, o JS redesenha tudo e só a camada
  desenhada aparece. Visual consistente e próprio.
- **Subagentes por capítulo** (repo PDoom): escrever `ANIMATION_GUIDE.md` antes pra todos codarem no mesmo estilo,
  `STORYBOARD.md` depois da primeira geração, um arquivo por capítulo.
- **Um filme, três formatos**: cenas escritas contra uma função de layout, render 9:16, 1:1 e 16:9.

## Repositórios citados
PDoomVideo (clipe, subagentes) · ClaudeAnimationBase (starter) · buildwithhanif/claude-animation-skill (rigs em
Node canvas) · heygen-com/hyperframes · remotion.dev/docs/ai/skills · WinterArc21/Battle-of-Austerlitz-Film
(longa) · guanmo-ai/awesome-ai-motion (prompts) · athemeroy/awesome-opus-5-5-videos (dataset).
