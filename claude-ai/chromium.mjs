// Imprime o caminho do Chromium que vem dentro do pacote npm @sparticuz/chromium (descompacta em /tmp na 1ª vez).
// Plano B pra onde o download do navegador do Playwright é bloqueado, como na máquina do claude.ai.
import chromium from '@sparticuz/chromium';
console.log(await chromium.executablePath());
