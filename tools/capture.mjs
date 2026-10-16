#!/usr/bin/env node
// capture.mjs — coleta o material real de um produto pra animar (nunca redesenhar UI de cabeça).
//
//   node tools/capture.mjs https://site.com films/x                    # site público
//   node tools/capture.mjs https://site.com films/x --pages /,/precos  # várias páginas
//   node tools/capture.mjs http://localhost:3010 films/x --login       # abre janela: você faz login e navega;
//                                                                       # ao fechar a janela a sessão fica salva
//   node tools/capture.mjs http://localhost:3000 films/x --auth --pages /clientes,/faturas
//        --el ".card-resumo"  recorta também esse seletor   --dark  força prefers-color-scheme dark
//        --wait 1500          espera extra após carregar     --width 1440  largura desktop
//
// Saída em films/x/assets/site/<página>/: desktop.png, desktop_full.png, mobile.png, mobile_full.png,
// sections/*.png, components/*.png (botões, cards, inputs, nav), e assets/site/manifest.json
// com títulos, textos de botão, paleta, fontes e logo.

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const [url, filmArg] = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1]?.startsWith('--') && opt(argv[i - 1].slice(2)) === a));
if (!url || !filmArg) { console.error('uso: node tools/capture.mjs <url> films/<nome> [--pages /,/x] [--login|--auth] [--el seletor]'); process.exit(1); }
const FILM = resolve(filmArg);
const OUT = join(FILM, 'assets', 'site');
const AUTH = join(FILM, 'assets', 'auth.json'); // sessão de login (não compartilhe esse arquivo)
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- modo login: janela visível
if (flag('login')) {
  const b = await chromium.launch({ headless: false });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, storageState: existsSync(AUTH) ? AUTH : undefined });
  const p = await ctx.newPage();
  await p.goto(url);
  console.log('▸ Faça login e navegue à vontade. Feche a janela quando terminar: a sessão fica salva em', AUTH);
  const save = async () => { try { writeFileSync(AUTH, JSON.stringify(await ctx.storageState())); } catch {} };
  const iv = setInterval(save, 2000);
  await new Promise((ok) => { p.on('close', ok); b.on('disconnected', ok); });
  clearInterval(iv); await save().catch(() => {});
  await b.close().catch(() => {});
  console.log('  ✓ sessão salva. Agora rode de novo com --auth (e --pages) pra capturar.');
  process.exit(0);
}

const pages = (opt('pages', '/')).split(',').map((s) => s.trim()).filter(Boolean);
const WAIT = Number(opt('wait', 1200));
const DW = Number(opt('width', 1440));
const browser = await chromium.launch();
const storageState = flag('auth') && existsSync(AUTH) ? AUTH : undefined;
if (flag('auth') && !storageState) console.warn('  ! --auth sem sessão salva: rode antes com --login');
const scheme = flag('dark') ? 'dark' : 'light';
const desktop = await browser.newContext({ viewport: { width: DW, height: 900 }, deviceScaleFactor: 2, storageState, colorScheme: scheme });
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, storageState, colorScheme: scheme });

const manifest = existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : { pages: {} };
manifest.source = url;
const slug = (p) => (p === '/' ? 'home' : p.replace(/^\/|\/$/g, '').replace(/[^\w-]+/g, '_')) || 'home';

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  // rola até o fim pra disparar lazy-load e animações de entrada, depois volta
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(WAIT);
  // esconde banners de cookie/chat comuns
  // (só elementos fixos/sticky: a <html> de muito site tem classe tipo "has-cookie-banner")
  await page.evaluate(() => {
    const re = /cookie|consent|lgpd|gdpr|intercom|hubspot|crisp|tawk|zendesk|chat-widget|whatsapp/i;
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if ((s.position === 'fixed' || s.position === 'sticky') && el.tagName !== 'HEADER' && el.tagName !== 'NAV'
        && (re.test(el.id) || re.test(String(el.className)) || re.test(el.innerText?.slice(0, 300) || '') || (el.tagName === 'IFRAME' && re.test(el.title + el.src))))
        el.style.setProperty('display', 'none', 'important');
    }
  }).catch(() => {});
}

for (const path of pages) {
  const target = new URL(path, url).href;
  const dir = join(OUT, slug(path));
  mkdirSync(join(dir, 'sections'), { recursive: true });
  mkdirSync(join(dir, 'components'), { recursive: true });
  console.log('▸', target);

  const page = await desktop.newPage();
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await settle(page);
  await page.screenshot({ path: join(dir, 'desktop.png') });
  await page.screenshot({ path: join(dir, 'desktop_full.png'), fullPage: true });

  // análise: textos, paleta por área, fontes, logo, seções e componentes
  const info = await page.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
    const txt = (sel, n = 12) => [...document.querySelectorAll(sel)].filter(vis).map((e) => e.innerText.trim().replace(/\s+/g, ' ')).filter((t) => t && t.length < 140).slice(0, n);
    const area = {}, textC = {};
    const add = (m, c, w) => { if (!c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent') return; m[c] = (m[c] || 0) + w; };
    for (const el of document.querySelectorAll('body *')) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect(), s = getComputedStyle(el), a = Math.min(r.width * r.height, 2e6);
      add(area, s.backgroundColor, a);
      if (el.childNodes[0]?.nodeType === 3 && el.innerText?.trim()) add(textC, s.color, el.innerText.length);
    }
    add(area, getComputedStyle(document.body).backgroundColor, 3e6);
    const top = (m, n) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([c]) => c);
    const ff = (sel) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).fontFamily : null; };
    const btns = [...document.querySelectorAll('button, a[class*="btn" i], a[class*="button" i], [role="button"]')].filter(vis);
    const accent = btns.map((b) => getComputedStyle(b).backgroundColor).filter((c) => c && !/rgba\(0, 0, 0, 0\)|255, 255, 255/.test(c));
    // logo: img/svg no header ou com "logo" no nome
    const logoEl = document.querySelector('header [class*="logo" i] img, header [class*="logo" i] svg, [class*="logo" i] img, [class*="logo" i] svg, header a img, header a svg, img[alt*="logo" i], svg[class*="logo" i]');
    let logo = null;
    if (logoEl) logo = logoEl.tagName.toLowerCase() === 'svg' ? { svg: logoEl.outerHTML } : { src: logoEl.currentSrc || logoEl.src };
    const fontSrcs = [];
    for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r instanceof CSSFontFaceRule) fontSrcs.push({ family: r.style.getPropertyValue('font-family'), weight: r.style.getPropertyValue('font-weight'), style: r.style.getPropertyValue('font-style'), range: r.style.getPropertyValue('unicode-range'), src: r.style.getPropertyValue('src'), base: sh.href || location.href }); } catch {} }
    // marca elementos pra recorte
    let k = 0;
    const tag = (el, kind) => el.setAttribute('data-cap', `${kind}-${String(k++).padStart(2, '0')}`);
    const root = document.querySelector('main') || document.body;
    [...root.children].concat([...document.querySelectorAll('section')]).filter((e, i, a) => a.indexOf(e) === i)
      .filter((e) => vis(e) && e.getBoundingClientRect().height > 160).slice(0, 16).forEach((e) => tag(e, 'section'));
    const hdr = document.querySelector('header, nav'); if (hdr && vis(hdr)) tag(hdr, 'nav');
    btns.filter((b) => b.innerText.trim()).slice(0, 8).forEach((b) => tag(b, 'button'));
    [...document.querySelectorAll('input, select, textarea')].filter(vis).slice(0, 6).forEach((e) => tag(e.closest('label, div') || e, 'input'));
    // cards: caixas com raio ou sombra, de tamanho médio
    [...document.querySelectorAll('div, article, li, table')].filter((e) => {
      if (!vis(e)) return false; const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 140 && r.width < 900 && r.height > 70 && r.height < 700 && (parseFloat(s.borderRadius) > 4 || s.boxShadow !== 'none' || e.tagName === 'TABLE');
    }).slice(0, 24).forEach((e) => tag(e, 'card'));
    return {
      title: document.title, description: document.querySelector('meta[name="description"]')?.content || '',
      h1: txt('h1', 4), h2: txt('h2', 12), h3: txt('h3', 16), buttons: [...new Set(btns.map((b) => b.innerText.trim()).filter(Boolean))].slice(0, 16),
      colors: { surfaces: top(area, 8), text: top(textC, 6), accents: [...new Set(accent)].slice(0, 6) },
      fonts: { heading: ff('h1') || ff('h2'), body: ff('p') || ff('body'), ui: ff('button') || ff('input') },
      fontFaces: fontSrcs.slice(0, 40), logo,
      favicon: document.querySelector('link[rel*="icon"]')?.href || null,
      ogImage: document.querySelector('meta[property="og:image"]')?.content || null,
    };
  });

  // recortes
  const caps = await page.$$('[data-cap]');
  for (const el of caps) {
    const name = await el.getAttribute('data-cap');
    const kind = name.split('-')[0];
    try { await el.screenshot({ path: join(dir, kind === 'section' || kind === 'nav' ? 'sections' : 'components', `${name}.png`), omitBackground: kind !== 'section' }); } catch {}
  }
  for (const sel of argv.filter((a, i) => argv[i - 1] === '--el')) {
    const els = await page.$$(sel);
    for (const [i, el] of els.slice(0, 6).entries()) await el.screenshot({ path: join(dir, 'components', `el-${sel.replace(/[^\w]+/g, '_')}-${i}.png`), omitBackground: true }).catch(() => {});
  }
  // logo
  if (info.logo?.svg) writeFileSync(join(OUT, 'logo.svg'), info.logo.svg);
  else if (info.logo?.src) { const r = await page.request.get(info.logo.src).catch(() => null); if (r?.ok()) writeFileSync(join(OUT, 'logo' + (info.logo.src.match(/\.(svg|png|webp|jpg)/i)?.[0] || '.png')), await r.body()); }
  // fontes web do site → assets/fonts/ + assets/fonts.css (o filme linka esse css e usa o mesmo nome de família)
  const fdir = join(FILM, 'assets', 'fonts');
  const css = [];
  for (const ff of info.fontFaces) {
    const m = /url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/.exec(ff.src || '');
    if (!m) continue;
    const src = new URL(m[1], ff.base || target).href;
    const fname = (ff.family.replace(/["']/g, '').replace(/\W+/g, '_') + '-' + (ff.weight || '400').replace(/\s+/g, '_') + '-' + src.split('/').pop().split('?')[0]).slice(-120);
    if (!existsSync(join(fdir, fname))) {
      const r = await page.request.get(src).catch(() => null);
      if (!r?.ok()) continue;
      mkdirSync(fdir, { recursive: true }); writeFileSync(join(fdir, fname), await r.body());
    }
    css.push(`@font-face { font-family: ${ff.family}; src: url('fonts/${fname}') format('woff2'); font-weight: ${ff.weight || 400}; font-style: ${ff.style || 'normal'};${ff.range ? ` unicode-range: ${ff.range};` : ''} }`);
  }
  if (css.length) {
    const prev = existsSync(join(FILM, 'assets', 'fonts.css')) ? readFileSync(join(FILM, 'assets', 'fonts.css'), 'utf8').split('\n') : [];
    writeFileSync(join(FILM, 'assets', 'fonts.css'), [...new Set([...prev, ...css])].filter(Boolean).join('\n') + '\n');
  }
  info.fontFiles = css.length;
  for (const [k, u] of [['favicon', info.favicon], ['og', info.ogImage]]) {
    if (!u) continue; const r = await page.request.get(u).catch(() => null);
    if (r?.ok()) writeFileSync(join(OUT, k + (u.match(/\.(svg|png|ico|webp|jpg|jpeg)/i)?.[0] || '.png')), await r.body());
  }
  await page.close();

  const m = await mobile.newPage();
  await m.goto(target, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await settle(m);
  await m.screenshot({ path: join(dir, 'mobile.png') });
  await m.screenshot({ path: join(dir, 'mobile_full.png'), fullPage: true });
  await m.close();

  manifest.pages[path] = { ...info, logo: info.logo ? (info.logo.svg ? 'logo.svg' : info.logo.src) : null, dir: slug(path), crops: caps.length };
  console.log(`  ✓ ${slug(path)}: ${caps.length} recortes · fontes ${info.fonts.heading?.split(',')[0]} / ${info.fonts.body?.split(',')[0]} · ${info.fontFiles} arquivos de fonte → assets/fonts.css`);
}

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
await browser.close();
console.log('  ✓ assets/site/manifest.json — liste o que foi achado antes de animar.');
