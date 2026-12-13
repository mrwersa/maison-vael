// Maison Vael — end-to-end test suite (Playwright / Chromium).
//
//   npm test                       run everything
//   npm test -- layout forms       run only the named suites
//   SITE_URL=https://… npm test    test a deployed site instead of the local files
//   CHROMIUM_PATH=/path/to/chrome  use a specific browser binary
//
// Suites: static, layout, intro, desktop, mobile, forms, env, stress
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = process.env.SITE_URL || pathToFileURL(path.join(root, 'index.html')).href;
const wanted = process.argv.slice(2);
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/* ---------- tiny harness ---------- */
let pass = 0, fail = 0, current = '';
const failures = [];
const ok = (cond, label, info = '') => {
  if (cond) { pass++; console.log('  PASS', label); }
  else { fail++; failures.push(`${current} › ${label} ${info}`); console.log('  FAIL', label, info); }
};
const t = async (name, fn) => {
  current = name; console.log('\n• ' + name);
  try { await fn(); } catch (e) { fail++; failures.push(`${name} › CRASH ${e.message.split('\n')[0]}`); console.log('  FAIL crashed:', e.message.split('\n')[0]); }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: GL });

async function open(o = {}, url = SITE) {
  const ctx = await browser.newContext({
    viewport: o.viewport || { width: 1440, height: 900 },
    hasTouch: !!o.touch, isMobile: !!o.touch, deviceScaleFactor: o.dpr || 1,
    reducedMotion: o.reduce ? 'reduce' : 'no-preference'
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|ERR_INTERNET|ERR_NAME|ERR_BLOCKED/.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('requestfailed', r => { if (!/fonts\.g/.test(r.url())) errs.push('requestfailed: ' + r.url()); });
  if (o.beforeGoto) await o.beforeGoto(page, ctx);
  await page.goto(url);
  return { ctx, page, errs };
}
const introDone = page => page.waitForFunction(() => !document.body.classList.contains('is-intro'), null, { timeout: 20000 });
const settleNav = async page => { await introDone(page); await sleep(1700); };
const frag = page => page.evaluate(() => document.querySelector('.card.on')?.dataset.i ?? null);
const fragTop = (page, i) => page.evaluate(i => {
  const c = document.querySelector('.collection'), r = c.getBoundingClientRect(), tot = c.offsetHeight - innerHeight;
  scrollTo(0, scrollY + r.top + tot * ((i + .5) / 6));
}, i);
async function showFrag(page, i) {
  await fragTop(page, i);
  await page.waitForFunction(i => document.querySelector('.card.on')?.dataset.i === String(i), i, { timeout: 6000 }).catch(() => {});
  await sleep(500);
}
const hov = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const topOf = (page, sel) => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top, sel);
const scrollY = page => page.evaluate(() => Math.round(scrollY));
// Real touch sequence (start → moves → end) via CDP. Input.synthesizeScrollGesture is a no-op in headless
// Chromium (even on a blank page), so we drive the touch pipeline directly; the browser turns it into a scroll + fling.
const cdps = new WeakMap();
const touchScroll = async (ctx, page, dy, x = 100, y = 600, steps = 12) => {
  let cdp = cdps.get(page); if (!cdp) { cdp = await ctx.newCDPSession(page); cdps.set(page, cdp); }
  const y0 = Math.min(Math.max(y, 60), page.viewportSize().height - 60), dir = dy > 0 ? 1 : -1;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - dir * Math.min(Math.abs(dy), y0 - 20) * i / steps }] }); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(700);
};
const rectsOverlap = (a, b, pad = 0) => a && b && a.left < b.right - pad && a.right > b.left + pad && a.top < b.bottom - pad && a.bottom > b.top + pad;

/* =====================================================================
   STATIC — markup, a11y semantics, link integrity
   ===================================================================== */
async function staticSuite() {
  const { page, ctx, errs } = await open({ reduce: true });
  await t('static: document hygiene', async () => {
    const d = await page.evaluate(() => ({
      lang: document.documentElement.lang, title: document.title, desc: !!document.querySelector('meta[name=description]'),
      vp: document.querySelector('meta[name=viewport]')?.content || '',
      h1: document.querySelectorAll('h1').length,
      ids: (() => { const a = [...document.querySelectorAll('[id]')].map(e => e.id); return a.length - new Set(a).size; })(),
      badAnchors: [...document.querySelectorAll('a[href^="#"]')].filter(a => a.getAttribute('href') !== '#top' && !document.querySelector(a.getAttribute('href'))).map(a => a.getAttribute('href')),
      unnamed: [...document.querySelectorAll('button,a,input,select')].filter(e => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('aria-labelledby'))).map(e => e.outerHTML.slice(0, 60)),
      imgNoAlt: [...document.querySelectorAll('img:not([alt])')].length
    }));
    ok(d.lang === 'en', 'html lang set', d.lang);
    ok(d.title.length > 5 && d.desc, 'title + meta description present');
    ok(/width=device-width/.test(d.vp) && !/user-scalable=no|maximum-scale=1\b/.test(d.vp), 'viewport meta allows zoom', d.vp);
    ok(d.h1 === 1, 'exactly one h1', d.h1);
    ok(d.ids === 0, 'no duplicate ids', d.ids);
    ok(d.badAnchors.length === 0, 'every in-page link has a target', d.badAnchors.join());
    ok(d.unnamed.length === 0, 'every control has an accessible name', d.unnamed.join(' | '));
    ok(d.imgNoAlt === 0, 'no images without alt');
  });
  await t('static: tabs/aria wiring', async () => {
    const r = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('[role=tab]')];
      return {
        n: tabs.length,
        controls: tabs.every(b => { const id = b.getAttribute('aria-controls'); return id && document.getElementById(id)?.getAttribute('role') === 'tabpanel'; }),
        oneSel: tabs.filter(b => b.getAttribute('aria-selected') === 'true').length,
        roving: tabs.filter(b => b.tabIndex === 0).length,
        hiddenFocusable: [...document.querySelectorAll('[aria-hidden=true] a, [aria-hidden=true] button')].length,
        menuHidden: document.getElementById('menu').hidden
      };
    });
    ok(r.controls, 'each tab controls a tabpanel');
    ok(r.oneSel === 1, 'exactly one selected tab', r.oneSel);
    ok(r.roving === 1, 'roving tabindex (one tab stop in the tablist)', r.roving);
    ok(r.hiddenFocusable === 0, 'no focusable element inside aria-hidden');
    ok(r.menuHidden, 'menu is hidden by default');
  });
  await t('static: inputs are mobile-friendly', async () => {
    const r = await page.evaluate(() => [...document.querySelectorAll('#form input,#form select')].map(e => ({
      n: e.name, fs: parseFloat(getComputedStyle(e).fontSize), type: e.type, ac: e.autocomplete, im: e.inputMode, ek: e.enterKeyHint, req: e.required
    })));
    ok(r.every(x => x.fs >= 16), 'form fields >= 16px (prevents iOS focus-zoom)', JSON.stringify(r.map(x => x.fs)));
    const em = r.find(x => x.n === 'email'), nm = r.find(x => x.n === 'name');
    ok(em.type === 'email' && em.ac === 'email' && em.im === 'email', 'email field: type/autocomplete/inputmode');
    ok(nm.ac === 'name', 'name field: autocomplete=name');
    ok(!!em.ek && !!nm.ek, 'fields declare enterkeyhint', `${nm.ek}/${em.ek}`);
    ok(r.every(x => x.n === 'drawn' || x.req), 'text fields are required');
  });
  await t('static: no console errors on load', async () => ok(errs.length === 0, 'clean console', errs.join(' | ')));
  await ctx.close();
}

/* =====================================================================
   LAYOUT — a matrix of real device shapes
   ===================================================================== */
const VIEWPORTS = [
  ['ultrawide 3440x1440', 3440, 1440], ['4K-ish 2560x1440', 2560, 1440], ['FullHD 1920x1080', 1920, 1080], ['MacBook 1440x900', 1440, 900],
  ['laptop 1366x768', 1366, 768], ['short laptop 1280x600', 1280, 600], ['tablet-landscape 1024x768', 1024, 768, 1],
  ['wide-short 1100x420', 1100, 420], ['zoom-200% 720x450', 720, 450], ['zoom-300% 480x300', 480, 300],
  ['iPad 820x1180', 820, 1180, 1], ['iPad-mini 768x1024', 768, 1024, 1],
  ['phone-large 430x932', 430, 932, 1], ['iPhone 390x844', 390, 844, 1], ['iPhone-SE 375x667', 375, 667, 1],
  ['Android 360x640', 360, 640, 1], ['tiny 320x568', 320, 568, 1],
  ['phone-landscape 844x390', 844, 390, 1], ['phone-landscape 667x375', 667, 375, 1], ['phone-landscape 568x320', 568, 320, 1]
];
async function checkViewport([label, w, h, touch]) {
  const { page, ctx, errs } = await open({ viewport: { width: w, height: h }, touch: !!touch, reduce: true });
  await introDone(page); await sleep(400);
  await t(`layout ${label}`, async () => {
    // hero
    const hero = await page.evaluate(() => {
      const R = s => document.querySelector(s)?.getBoundingClientRect().toJSON();
      return { wm: R('.wordmark'), sub: R('.hero__sub'), line: R('.hero__line'), scr: R('.hero__scroll'), nav: R('.nav') };
    });
    const inView = r => r && r.left >= -1 && r.right <= w + 1 && r.top >= -1 && r.bottom <= h + 1;
    ok(inView(hero.wm) && inView(hero.sub), 'hero wordmark + subline inside viewport', JSON.stringify([hero.wm, hero.sub].map(r => r && [Math.round(r.left), Math.round(r.right)])));
    ok(!rectsOverlap(hero.wm, hero.sub) && !rectsOverlap(hero.sub, hero.line) && !rectsOverlap(hero.line, hero.scr) && !rectsOverlap(hero.wm, hero.line),
      'hero elements do not overlap each other');
    ok(hero.wm.top >= hero.nav.bottom - 4, 'hero wordmark clears the nav bar', `${Math.round(hero.wm.top)} vs ${Math.round(hero.nav.bottom)}`);
    ok(await hov(page) <= 1, 'no horizontal overflow (top)');

    // manifesto fits the sticky frame
    await page.evaluate(() => { const m = document.querySelector('.manifesto'); scrollTo(0, m.offsetTop + (m.offsetHeight - innerHeight) * .5); });
    await sleep(350);
    const man = await page.evaluate(() => { const r = document.querySelector('.manifesto__stick').getBoundingClientRect(), x = document.querySelector('.manifesto__text').getBoundingClientRect(), e = document.querySelector('.manifesto .eyebrow').getBoundingClientRect(); return { x: x.toJSON(), e: e.toJSON(), vh: innerHeight }; });
    ok(man.x.bottom <= man.vh - 8 && man.e.top >= 56, 'manifesto text fits the viewport', `${Math.round(man.e.top)}..${Math.round(man.x.bottom)} / ${man.vh}`);

    // every fragrance
    for (let i = 0; i < 6; i++) {
      await showFrag(page, i);
      const g = await page.evaluate(() => {
        const R = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().toJSON() : null; };
        const b = R('.bottle.on svg');
        const body = b && { left: b.left + b.width * .14, right: b.right - b.width * .14, top: b.top + b.height * .08, bottom: b.top + b.height * .95 };
        const kids = ['.card.on > div:first-child', '.card.on .notes', '.card.on .buy'].map(R);
        return { idx: document.querySelector('.card.on')?.dataset.i, card: R('.card.on'), kids, body, l1: R('.name.on .l1'), l2: R('.name.on .l2'), nav: R('.nav'), vw: innerWidth, vh: innerHeight };
      });
      const tag = `[${i + 1}/6]`;
      ok(g.idx === String(i), `${tag} correct fragrance shown`, g.idx);
      ok(g.card && g.card.bottom <= g.vh + 1 && g.card.left >= -1 && g.card.right <= g.vw + 1, `${tag} info card inside viewport`, g.card && `${Math.round(g.card.bottom)}/${g.vh}`);
      ok(g.l1.left >= -2 && g.l2.right <= g.vw + 2 && g.l1.right <= g.vw + 2, `${tag} name inside viewport`, `${Math.round(g.l1.left)}..${Math.round(g.l2.right)}/${g.vw}`);
      ok(!g.kids.some(k => rectsOverlap(g.body, k, 4)), `${tag} bottle does not overlap the info card`);
      ok(g.body.top >= g.nav.bottom - 24 && g.body.bottom <= g.vh, `${tag} bottle inside viewport & clear of nav`, `${Math.round(g.body.top)}..${Math.round(g.body.bottom)} nav ${Math.round(g.nav.bottom)}`);
      if (i === 0 || i === 5) ok(await hov(page) <= 1, `${tag} no horizontal overflow`);
    }

    // remaining sections: overflow + usable form
    for (const sel of ['#heures', '#atelier', '#cercle']) {
      await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo(0, scrollY + r.top); }, sel);
      await sleep(350);
      ok(await hov(page) <= 1, `no horizontal overflow at ${sel}`);
    }
    const form = await page.evaluate(() => [...document.querySelectorAll('#form input,#form select,#form .btn')].map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height }; }));
    ok(form.every(f => f.l >= 0 && f.r <= w + 1), 'form controls inside viewport width');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(350);
    ok(await hov(page) <= 1, 'no horizontal overflow at the footer');

    if (touch) {
      const sizes = await page.evaluate(() => ['#menuBtn', '#sound', '.hours__list button', '#form .btn', '.card .btn'].map(s => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return [s, e.offsetParent === null && cs.position !== 'fixed' ? null : Math.round(r.height), Math.round(r.width)]; }));
      const small = sizes.filter(([, hh, ww]) => hh !== null && hh > 0 && (hh < 40 || ww < 40));
      ok(small.length === 0, 'tap targets are at least 40px', JSON.stringify(small));
    }
    ok(errs.length === 0, 'no console errors', errs.join(' | '));
  });
  await ctx.close();
}
async function layoutSuite() { for (const v of VIEWPORTS) await checkViewport(v); }

/* =====================================================================
   INTRO — lock, fast-forward, deep link, reload, blocked fonts
   ===================================================================== */
async function introSuite() {
  await t('intro: scroll is locked, then released (desktop)', async () => {
    const { page, ctx, errs } = await open();
    await sleep(1200);
    await page.mouse.move(700, 450); await page.mouse.wheel(0, 900); await sleep(300);
    ok(await scrollY(page) === 0, 'wheel does nothing during intro');
    await page.keyboard.press('End'); await sleep(300);
    ok(await scrollY(page) === 0, 'End key does nothing during intro');
    await introDone(page); await sleep(1700);
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.nav')).opacity) === '1', 'nav fades in after the intro');
    await page.mouse.wheel(0, 500); await sleep(400);
    ok(await scrollY(page) > 200, 'wheel scrolls after intro', await scrollY(page));
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('intro: scroll is locked, then released (touch)', async () => {
    const { page, ctx } = await open({ viewport: { width: 390, height: 844 }, touch: true });
    await sleep(1500);
    await touchScroll(ctx, page, 500);
    ok(await scrollY(page) === 0, 'touch-swipe does nothing during intro', await scrollY(page));
    await introDone(page); await sleep(800);
    await touchScroll(ctx, page, 500);
    ok(await scrollY(page) > 200, 'touch-swipe scrolls after intro', await scrollY(page));
    await ctx.close();
  });
  await t('intro: fast-forward after the key moment', async () => {
    const { page, ctx } = await open();
    await sleep(4200);
    const still = await page.evaluate(() => document.body.classList.contains('is-intro'));
    await page.mouse.wheel(0, 200);
    await page.waitForFunction(() => !document.body.classList.contains('is-intro'), null, { timeout: 1500 }).then(() => ok(true, 'wheel after ~4s skips the remainder'), () => ok(!still, 'wheel after ~4s skips the remainder (intro had already ended)'));
    await ctx.close();
  });
  await t('intro: Google Fonts blocked (offline-ish) still completes', async () => {
    const { page, ctx, errs } = await open({ beforeGoto: p => p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()) });
    const t0 = Date.now();
    await introDone(page);
    ok(Date.now() - t0 < 12000, 'intro finishes within 12s', `${Date.now() - t0}ms`);
    ok(await hov(page) <= 1, 'no horizontal overflow with fallback fonts');
    const wm = await page.evaluate(() => { const r = document.querySelector('.wordmark').getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
    ok(wm[0] >= 0 && wm[1] <= wm[2], 'wordmark fits with fallback font', JSON.stringify(wm));
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('intro: deep link #cercle lands there after the intro', async () => {
    const { page, ctx } = await open({}, SITE + '#cercle');
    await introDone(page); await sleep(3000);
    const d = Math.abs(await topOf(page, '#cercle'));
    ok(d < 6, 'deep link honoured', `${Math.round(d)}px off`);
    await ctx.close();
  });
  await t('intro: reload mid-page restarts cleanly at the top', async () => {
    const { page, ctx } = await open({ reduce: true });
    await introDone(page);
    await page.evaluate(() => scrollTo(0, 4000)); await sleep(300);
    await page.reload(); await sleep(1200);
    ok(await scrollY(page) === 0, 'scroll restored to the top, not stranded mid-page', await scrollY(page));
    await ctx.close();
  });
}

/* =====================================================================
   DESKTOP — navigation, keyboard, focus, hours
   ===================================================================== */
async function desktopSuite() {
  const { page, ctx, errs } = await open();
  await settleNav(page);
  await t('desktop: nav links + rail + transitions land exactly', async () => {
    await page.click('a[data-gender="lui"]'); await sleep(1700); ok(await frag(page) === '3', 'Pour Lui → fragrance 4');
    await page.click('a[data-gender="elle"]'); await sleep(1700); ok(await frag(page) === '0', 'Pour Elle → fragrance 1');
    for (const i of [5, 2, 4, 1]) { await page.click(`.rail button[data-i="${i}"]`); await sleep(1700); ok(await frag(page) === String(i), `rail → ${i + 1}`); }
    await page.click('a[href="#cercle"]'); await sleep(1700); ok(Math.abs(await topOf(page, '#cercle')) < 4, 'Le Cercle lands on target');
    await page.click('.foot a[href="#top"]'); await sleep(1700); ok(await scrollY(page) === 0, 'back to top');
  });
  await t('desktop: keyboard — skip link, tab order, Enter on controls', async () => {
    const f = await open({ reduce: true });            // fresh page: Tab starts from the document, not the last click
    await introDone(f.page); await sleep(300);
    await f.page.keyboard.press('Tab');
    ok(await f.page.evaluate(() => document.activeElement.className) === 'skip', 'first Tab stop is the skip link');
    await f.page.keyboard.press('Enter'); await sleep(600);
    ok(await f.page.evaluate(() => document.querySelector('.collection').getBoundingClientRect().top < 100), 'skip link jumps to the collection');
    ok(await f.page.evaluate(() => document.activeElement !== document.body), 'focus is not dropped to <body> after the jump');
    // tab through the whole page: every stop must be visible and nothing may trap focus
    const stops = []; for (let i = 0; i < 60; i++) { await f.page.keyboard.press('Tab'); stops.push(await f.page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return [e.tagName, e.id || e.className.toString().slice(0, 12), r.width > 0 && r.height > 0 && cs.visibility !== 'hidden']; })); }
    ok(stops.every(s => s[2] || s[0] === 'BODY'), 'every Tab stop is a visible element', JSON.stringify(stops.filter(s => !s[2]).slice(0, 3)));
    ok(new Set(stops.map(s => s[0] + s[1])).size > 8, 'Tab key keeps moving through the page (no focus trap)');
    ok(f.errs.length === 0, 'no errors', f.errs.join(' | '));
    await f.ctx.close();
  });
  await t('desktop: hours tabs — arrow keys, Home/End, roving focus', async () => {
    await page.evaluate(() => { const r = document.querySelector('#heures').getBoundingClientRect(); scrollTo(0, scrollY + r.top); }); await sleep(500);
    await page.focus('.hours__list button[aria-selected=true]');
    await page.keyboard.press('ArrowRight'); await sleep(200);
    ok(await page.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').dataset.h) === '1', 'ArrowRight selects the next tab');
    ok(await page.evaluate(() => document.activeElement.dataset.h) === '1', 'focus follows selection');
    await page.keyboard.press('End'); await sleep(200);
    ok(await page.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').dataset.h) === '3', 'End selects the last tab');
    await page.keyboard.press('ArrowRight'); await sleep(200);
    ok(await page.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').dataset.h) === '0', 'ArrowRight wraps to the first');
    await page.keyboard.press('ArrowLeft'); await sleep(200);
    ok(await page.evaluate(() => document.querySelector('[role=tab][aria-selected=true]').dataset.h) === '3', 'ArrowLeft wraps to the last');
    const ans = await page.evaluate(() => document.querySelectorAll('#hoursAnswer a').length);
    ok(ans === 2, 'each hour suggests two fragrances', ans);
    for (const h of [0, 1, 2, 3]) {
      await page.click(`.hours__list button[data-h="${h}"]`); await sleep(120);
      const names = await page.evaluate(() => [...document.querySelectorAll('#hoursAnswer a span')].map(s => s.textContent));
      ok(names.length === 2 && names[0] !== names[1], `hour ${h}: two distinct suggestions`, names.join());
    }
  });
  await t('desktop: hours link → collection shows that exact fragrance', async () => {
    await page.click('.hours__list button[data-h="2"]');
    const want = await page.evaluate(() => document.querySelector('#hoursAnswer a').dataset.go);
    await page.click('#hoursAnswer a >> nth=0'); await sleep(1800);
    ok(await frag(page) === want, 'lands on the suggested fragrance', `${await frag(page)} vs ${want}`);
  });
  await t('desktop: sample button preselects the fragrance in the form', async () => {
    await showFrag(page, 4);
    await page.click('.card.on .btn'); await sleep(1800);
    ok(await page.evaluate(() => document.querySelector('#drawn').value) === '4', 'select is preset to the fragrance you were viewing');
    ok(Math.abs(await topOf(page, '#cercle')) < 4, 'and the page scrolled to the form');
  });
  await t('desktop: keyboard scrolling & lock release', async () => {
    await page.evaluate(() => scrollTo(0, 0)); await sleep(200);
    await page.keyboard.press('PageDown'); await sleep(500);
    ok(await scrollY(page) > 300, 'PageDown scrolls');
    await page.keyboard.press('Home'); await sleep(500);
    ok(await scrollY(page) < 5, 'Home scrolls to top');
    ok(await page.evaluate(() => !document.querySelector('.veil').classList.contains('on')), 'veil not stuck');
  });
  await t('desktop: custom cursor appears for a mouse, never blocks clicks', async () => {
    await page.mouse.move(300, 300); await sleep(300);
    ok(await page.evaluate(() => document.querySelector('.cursor').classList.contains('on')), 'cursor shown');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.cursor')).pointerEvents) === 'none', 'cursor has pointer-events:none');
  });
  await t('desktop: sound toggle is a real toggle and survives rapid clicks', async () => {
    for (let i = 0; i < 6; i++) await page.click('#sound');
    ok(await page.getAttribute('#sound', 'aria-pressed') === 'false', 'even number of clicks → off');
    await page.click('#sound'); ok(await page.getAttribute('#sound', 'aria-pressed') === 'true', 'odd → on');
    await page.click('#sound');
  });
  ok(errs.length === 0, 'no console errors during the desktop run', errs.join(' | '));
  await ctx.close();
}

/* =====================================================================
   MOBILE — menu, touch, soft keyboard, rotation
   ===================================================================== */
async function mobileSuite() {
  const vp = { width: 390, height: 844 };
  const { page, ctx, errs } = await open({ viewport: vp, touch: true, dpr: 2 });
  await settleNav(page);
  const menuTo = async sel => { await page.tap('#menuBtn'); await sleep(450); await page.tap(sel); await sleep(1700); };
  await t('mobile: menu navigation reaches every section', async () => {
    await menuTo('#menu a[data-gender="lui"]'); ok(await frag(page) === '3', 'Pour Lui');
    ok(await page.evaluate(() => document.getElementById('menu').hidden), 'menu closes after navigating');
    await menuTo('#menu a[data-gender="elle"]'); ok(await frag(page) === '0', 'Pour Elle');
    for (const [sel, id] of [['#menu a[href="#heures"]', '#heures'], ['#menu a[href="#atelier"]', '#atelier'], ['#menu a[href="#cercle"]', '#cercle']]) {
      await menuTo(sel); ok(Math.abs(await topOf(page, id)) < 4, `menu → ${id}`);
    }
  });
  await t('mobile: menu — focus management, Escape, toggle, scroll lock', async () => {
    await page.evaluate(() => scrollTo(0, 3000)); await sleep(300);
    const y0 = await scrollY(page);
    await page.tap('#menuBtn'); await sleep(500);
    ok(await page.evaluate(() => document.getElementById('menu').contains(document.activeElement)), 'focus moves into the open menu');
    await touchScroll(ctx, page, 400);
    ok(Math.abs(await scrollY(page) - y0) < 3, 'page does not scroll behind the open menu', `${y0} → ${await scrollY(page)}`);
    await page.keyboard.press('Escape'); await sleep(300);
    ok(await page.evaluate(() => document.getElementById('menu').hidden), 'Escape closes the menu');
    ok(await page.evaluate(() => document.activeElement.id) === 'menuBtn', 'focus returns to the Menu button');
    await touchScroll(ctx, page, 400);
    ok(await scrollY(page) > y0 + 150, 'touch scrolling works again after closing', `${y0} → ${await scrollY(page)}`);
    await page.tap('#menuBtn'); await sleep(300); await page.tap('#menuBtn'); await sleep(300);
    ok(await page.evaluate(() => document.getElementById('menu').hidden && !document.body.classList.contains('menu-open')), 'toggle open/close leaves no lock behind');
  });
  await t('mobile: real touch-scroll through the whole page, no dead zones', async () => {
    await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
    let prev = 0, stuck = 0;
    for (let i = 0; i < 40; i++) { await touchScroll(ctx, page, 700); const y = await scrollY(page); if (y <= prev + 5) { stuck++; if (stuck > 2) break; } else stuck = 0; prev = y; }
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    ok(prev >= H - 40, 'swiping reaches the very bottom', `${prev}/${H}`);
  });
  await t('mobile: soft keyboard — nav hides, canvas untouched, field visible', async () => {
    await page.evaluate(() => { const r = document.querySelector('#form').getBoundingClientRect(); scrollTo(0, scrollY + r.top - 120); }); await sleep(400);
    const before = await page.evaluate(() => document.getElementById('smoke').dataset.px);
    await page.tap('input[name=email]');
    await page.setViewportSize({ width: 390, height: 844 - 340 }); await sleep(600);        // keyboard opens (Android-style resize)
    ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.nav')).opacity)) < .2, 'fixed nav steps aside while typing');
    ok(await page.evaluate(() => document.getElementById('smoke').dataset.px) === before, 'WebGL canvas is NOT re-allocated by the keyboard resize', `${before} → ${await page.evaluate(() => document.getElementById('smoke').dataset.px)}`);
    ok(await hov(page) <= 1, 'no horizontal overflow with keyboard open');
    const vis = await page.evaluate(() => { const el = document.querySelector('input[name=email]'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
    ok(vis[0] > 0 && vis[1] < vis[2], 'focused field can be scrolled fully into the short viewport', JSON.stringify(vis));
    await page.keyboard.type('claire@example.com'); await sleep(100);
    await page.setViewportSize(vp); await sleep(900);                                       // keyboard closes
    ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.nav')).opacity)) > .9, 'keyboard dismissed but field still focused (Android Back): nav comes back, menu not trapped');
    ok(await page.evaluate(() => document.activeElement.name) === 'email', '(field really is still focused)');
    await page.evaluate(() => document.activeElement.blur()); await sleep(400);
    ok(await page.evaluate(() => document.querySelector('input[name=email]').value) === 'claire@example.com', 'typed text survives keyboard open/close');
    ok(await hov(page) <= 1, 'no overflow after keyboard closes');
  });
  await t('mobile: scrolled-to-focus fields are not hidden under the fixed nav', async () => {
    const tops = await page.evaluate(() => [...document.querySelectorAll('#form input,#form select')].map(el => { el.scrollIntoView(true); return Math.round(el.getBoundingClientRect().top); }));
    ok(tops.every(v => v >= 64), 'scroll-padding keeps focused fields below the nav', JSON.stringify(tops));
  });
  await t('mobile: Enter in the name field moves to email (not a premature submit)', async () => {
    await page.fill('input[name=name]', 'Claire'); await page.focus('input[name=name]'); await page.keyboard.press('Enter'); await sleep(200);
    ok(await page.evaluate(() => document.activeElement.name) === 'email', 'focus advanced to email');
    ok(await page.textContent('#formMsg') === '', 'no validation message yet');
    await page.fill('input[name=name]', '');
  });
  await t('mobile: rotate portrait → landscape → portrait mid-collection', async () => {
    await showFrag(page, 3);
    await page.setViewportSize({ width: 844, height: 390 }); await sleep(900);
    ok(await hov(page) <= 1, 'no overflow in landscape');
    const f = await frag(page); ok(f !== null, 'a fragrance card is shown in landscape', f);
    await page.setViewportSize(vp); await sleep(900);
    ok(await hov(page) <= 1, 'no overflow back in portrait');
    ok(await page.evaluate(() => !document.querySelector('.veil').classList.contains('on')), 'veil not stuck');
  });
  await t('mobile: open menu → rotate to desktop width → nothing left locked', async () => {
    await page.evaluate(() => scrollTo(0, 2500)); await sleep(300);
    await page.tap('#menuBtn'); await sleep(400);
    await page.setViewportSize({ width: 1280, height: 800 }); await sleep(700);
    ok(await page.evaluate(() => document.getElementById('menu').hidden), 'menu overlay closes when the layout becomes desktop');
    ok(await page.evaluate(() => !document.body.classList.contains('menu-open')), 'scroll lock released');
    await page.mouse.wheel(0, 400); await sleep(400);
    ok(await scrollY(page) > 2600, 'page scrolls normally afterwards', await scrollY(page));
    await page.setViewportSize(vp); await sleep(500);
  });
  await t('mobile: double-tapping nav links / menu quickly does not wedge anything', async () => {
    await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
    await page.tap('#menuBtn'); await sleep(450);
    await page.tap('#menu a[href="#cercle"]'); await page.tap('#menu a[href="#cercle"]', { force: true, timeout: 1500 }).catch(() => {});
    await sleep(2500);
    ok(Math.abs(await topOf(page, '#cercle')) < 4, 'lands on target');
    ok(await page.evaluate(() => document.getElementById('menu').hidden && !document.querySelector('.veil').classList.contains('on')), 'menu closed, veil gone');
  });
  ok(errs.length === 0, 'no console errors during the mobile run', errs.join(' | '));
  await ctx.close();
}

/* =====================================================================
   FORMS — hostile and awkward input
   ===================================================================== */
async function formsSuite() {
  const { page, ctx, errs } = await open({ reduce: true });
  await introDone(page);
  await page.evaluate(() => { const r = document.querySelector('#form').getBoundingClientRect(); scrollTo(0, scrollY + r.top - 100); }); await sleep(300);
  const submit = async (name, email) => {
    await page.fill('input[name=name]', name); await page.fill('input[name=email]', email);
    await page.click('#form .btn'); await sleep(120);
    return { msg: await page.textContent('#formMsg'), nBad: await page.evaluate(() => document.querySelector('input[name=name]').classList.contains('bad')), eBad: await page.evaluate(() => document.querySelector('input[name=email]').classList.contains('bad')) };
  };
  await t('forms: rejects empty / whitespace-only / malformed', async () => {
    let r = await submit('', ''); ok(/valid/i.test(r.msg) && r.nBad && r.eBad, 'empty form is rejected, both fields flagged', JSON.stringify(r));
    r = await submit('   ', 'a@b.co'); ok(/valid/i.test(r.msg) && r.nBad && !r.eBad, 'whitespace-only name rejected');
    for (const bad of ['plain', 'a@b', 'a b@c.co', '@c.co', 'a@.co', 'a@@c.co', 'a@c..', ',a@c.co']) {
      r = await submit('Claire', bad); ok(/valid/i.test(r.msg) && r.eBad, `rejects email "${bad}"`);
    }
  });
  await t('forms: accepts legitimate edge-case values', async () => {
    for (const [n, e] of [['Claire', 'c@x.co'], ['  Zoë  Müller-Åkesson ', 'zoe+test@sub.example.co.uk'], ['李雷', 'li.lei@例え.jp'.replace('例え', 'example')], ["Ó'Brien", 'o.brien@mail.example'], ['A', ' spaced@x.co ']]) {
      const r = await submit(n, e); const first = n.trim().split(/\s+/)[0];
      ok(r.msg.startsWith(`Merci, ${first}.`) && !r.nBad && !r.eBad, `accepts "${n.trim()}" / "${e.trim()}" and greets "${first}"`, r.msg);
      ok(await page.evaluate(() => document.querySelector('input[name=name]').value === '' && document.querySelector('input[name=email]').value === ''), 'form cleared after each success');
    }
  });
  await t('forms: hostile input is inert (no HTML injection)', async () => {
    await page.evaluate(() => { window.__pwned = 0; });
    const r = await submit('<img src=x onerror="window.__pwned=1">', 'a@b.co');
    await sleep(300);
    ok(await page.evaluate(() => window.__pwned) === 0, 'script in the name never executes');
    ok(await page.evaluate(() => !document.querySelector('#formMsg img')), 'message contains no injected elements');
    const r2 = await submit('"><script>window.__pwned=2</script>', 'a@b.co'); await sleep(200);
    ok(await page.evaluate(() => window.__pwned) === 0, 'script tag in the name never executes');
  });
  await t('forms: very long input does not break the layout', async () => {
    const long = 'W'.repeat(600);
    await page.fill('input[name=name]', long); await page.fill('input[name=email]', 'a@b.co'); await page.click('#form .btn'); await sleep(200);
    ok(await hov(page) <= 1, 'no horizontal overflow after a 600-char name');
    const w = await page.evaluate(() => { const m = document.querySelector('#formMsg').getBoundingClientRect(); return [m.right, innerWidth]; });
    ok(w[0] <= w[1], 'success message stays inside the viewport', JSON.stringify(w));
  });
  await t('forms: errors clear as you fix them; Enter submits; rapid double submit is harmless', async () => {
    await submit('', '');
    await page.fill('input[name=name]', 'Claire');
    ok(await page.evaluate(() => !document.querySelector('input[name=name]').classList.contains('bad')), 'name error clears as soon as you type');
    await page.fill('input[name=email]', 'c@x.co'); await page.focus('input[name=email]'); await page.keyboard.press('Enter'); await sleep(150);
    ok((await page.textContent('#formMsg')).startsWith('Merci, Claire'), 'Enter key submits');
    ok(await page.evaluate(() => document.querySelector('input[name=name]').value) === '', 'form resets after success');
    await page.fill('input[name=name]', 'Xavier'); await page.fill('input[name=email]', 'x@y.co');
    await page.dblclick('#form .btn'); await sleep(150);
    ok((await page.textContent('#formMsg')).startsWith('Merci, Xavier'), 'double-click: success message is not replaced by an error');
    ok(await page.evaluate(() => document.getElementById('formMsg').getAttribute('role')) === 'status', 'result is announced to screen readers (role=status)');
  });
  await t('forms: select keeps working (keyboard + programmatic)', async () => {
    await page.selectOption('#drawn', '5'); ok(await page.evaluate(() => document.getElementById('drawn').selectedOptions[0].textContent) === 'Mer Obscure — Pour Tous', 'option text includes name and gender');
    ok(await page.evaluate(() => document.querySelectorAll('#drawn option').length) === 6, 'six options');
  });
  ok(errs.length === 0, 'no console errors', errs.join(' | '));
  await ctx.close();
}

/* =====================================================================
   ENV — reduced motion, no WebGL, GL context loss, slow CPU, hidden tab
   ===================================================================== */
async function envSuite() {
  await t('env: prefers-reduced-motion — no intro, nothing hidden, instant navigation', async () => {
    const { page, ctx, errs } = await open({ reduce: true });
    await sleep(900);
    ok(await page.evaluate(() => !document.body.classList.contains('is-intro')), 'intro skipped immediately');
    const vis = await page.evaluate(() => ['.wordmark__row span', '.hero__sub', '.hero__line'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).opacity)));
    ok(vis.every(v => v === 1), 'hero text fully visible without animation', JSON.stringify(vis));
    await page.click('a[href="#cercle"]'); await sleep(500);
    ok(Math.abs(await topOf(page, '#cercle')) < 4, 'navigation is an instant jump');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.veil')).opacity) === '0', 'no black fade for reduced-motion users');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.grain')).display) === 'none', 'film grain animation disabled');
    await page.click('.rail button[data-i="3"]'); await sleep(400);
    ok(await frag(page) === '3', 'rail still works');
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('env: WebGL unavailable — site fully usable', async () => {
    const b2 = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--disable-gpu', '--disable-3d-apis', '--disable-webgl', '--disable-webgl2'] });
    const ctx = await b2.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(SITE); await sleep(1200);
    ok(await page.evaluate(() => document.documentElement.dataset.gl) === 'none', 'detected: no WebGL');
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('smoke')).display) === 'none', 'dead canvas hidden');
    ok(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundImage.includes('gradient')), 'gradient fallback background applied');
    await page.click('.rail button[data-i="2"]').catch(() => {});
    await page.evaluate(() => { const r = document.querySelector('.collection').getBoundingClientRect(); scrollTo(0, scrollY + r.top + 5); }); await sleep(500);
    ok(await page.evaluate(() => document.querySelectorAll('.bottle').length) === 6, 'content still renders');
    await page.mouse.move(400, 400); await page.mouse.wheel(0, 3000); await sleep(400);
    ok(errs.length === 0, 'no JS errors without WebGL', errs.join(' | '));
    await b2.close();
  });
  await t('env: WebGL context lost and restored (backgrounded mobile tab)', async () => {
    const { page, ctx, errs } = await open({ reduce: true });
    await introDone(page); await sleep(500);
    await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); }); // extra context pressure
    const lost = await page.evaluate(async () => {
      const c = document.getElementById('smoke'); const gl = c.getContext('webgl'); const ext = gl.getExtension('WEBGL_lose_context');
      if (!ext) return 'noext';
      window.__lose = ext; ext.loseContext(); await new Promise(r => setTimeout(r, 300));
      return document.documentElement.dataset.gl;
    });
    ok(lost === 'lost', 'site notices the lost context', lost);
    await page.mouse.wheel(0, 600); await sleep(300);
    ok(await scrollY(page) > 200, 'page stays fully usable while the context is lost');
    const restored = await page.evaluate(async () => {
      window.__lose.restoreContext();
      await new Promise(r => setTimeout(r, 700)); return document.documentElement.dataset.gl;
    });
    ok(restored === 'ok', 'rendering re-initialises after restore', restored);
    ok(errs.length === 0, 'no errors through loss + restore', errs.join(' | '));
    await ctx.close();
  });
  await t('env: slow device — resolution steps down instead of janking', async () => {
    const { page, ctx } = await open({ viewport: { width: 390, height: 844 }, touch: true, reduce: true });
    await introDone(page);
    const q0 = parseFloat(await page.evaluate(() => document.getElementById('smoke').dataset.q));
    // CPU-throttling only slows the main thread, not the (software) GPU, so simulate a genuinely slow device
    // by burning ~45ms of main-thread time every frame.
    await page.evaluate(() => { const burn = () => { const t = performance.now(); while (performance.now() - t < 45); requestAnimationFrame(burn); }; requestAnimationFrame(burn); });
    await page.waitForFunction(q0 => parseFloat(document.getElementById('smoke').dataset.q) < q0, q0, { timeout: 30000, polling: 250 }).catch(() => {});
    const q1 = parseFloat(await page.evaluate(() => document.getElementById('smoke').dataset.q));
    ok(q1 < q0 && q1 >= .45, 'quality reduced under load, never below the floor', `${q0} → ${q1}`);
    ok(await page.evaluate(() => document.getElementById('smoke').width) > 100, 'canvas still a usable size');
    await ctx.close();
  });
  await t('env: a fast device keeps full quality', async () => {
    const { page, ctx } = await open({ viewport: { width: 390, height: 844 }, touch: true, reduce: true, beforeGoto: p => p.addInitScript(() => { /* nothing: baseline */ }) });
    await introDone(page);
    const q = parseFloat(await page.evaluate(() => document.getElementById('smoke').dataset.q));
    ok(q >= .7, 'phones start at high resolution (sharp smoke)', q);
    await ctx.close();
  });
  await t('env: pointer type — touch device never shows the custom cursor', async () => {
    const { page, ctx } = await open({ viewport: { width: 390, height: 844 }, touch: true, reduce: true });
    await introDone(page); await page.tap('.hero'); await sleep(300);
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.cursor')).display) === 'none', 'cursor hidden on touch');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.grain')).animationName) === 'none', 'film-grain animation is off on touch devices (saves GPU/battery)');
    await ctx.close();
  });
}

/* =====================================================================
   STRESS — seeded random clicks, scrolls and resizes; invariants must hold
   ===================================================================== */
async function stressSuite() {
  await t('stress: 40 random navigation actions with random timing (desktop)', async () => {
    const { page, ctx, errs } = await open();
    await settleNav(page);
    const rand = rng(1234);
    let expect = null;
    for (let n = 0; n < 40; n++) {
      const r = rand();
      if (r < .45) { const i = Math.floor(rand() * 6); await page.click(`.rail button[data-i="${i}"]`).catch(() => {}); expect = { frag: String(i) }; }
      else if (r < .6) { await page.click('a[data-gender="lui"]').catch(() => {}); expect = { frag: '3' }; }
      else if (r < .7) { await page.click('a[data-gender="elle"]').catch(() => {}); expect = { frag: '0' }; }
      else if (r < .85) { await page.click('a[href="#cercle"]').catch(() => {}); expect = { sel: '#cercle' }; }
      else { await page.click('a.nav__mark').catch(() => {}); expect = { y0: true }; }
      await sleep(Math.floor(rand() * 500));
    }
    await sleep(3000);
    ok(await page.evaluate(() => !document.querySelector('.veil').classList.contains('on')), 'veil is cleared');
    if (expect.frag) ok(await frag(page) === expect.frag, 'ended on the LAST requested fragrance', `${await frag(page)} vs ${expect.frag}`);
    if (expect.sel) ok(Math.abs(await topOf(page, expect.sel)) < 4, 'ended on the last requested section');
    if (expect.y0) ok(await scrollY(page) === 0, 'ended at the top');
    const y = await scrollY(page); await page.mouse.wheel(0, 300); await sleep(400);
    ok(await scrollY(page) !== y, 'scrolling still works (nothing left locked)');
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('stress: 60 random scroll positions — shown fragrance always matches the scroll', async () => {
    const { page, ctx, errs } = await open({ reduce: true });
    await introDone(page);
    const rand = rng(99);
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    let bad = [];
    for (let n = 0; n < 60; n++) {
      const y = Math.floor(rand() * H);
      await page.evaluate(y => scrollTo(0, y), y);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await sleep(40);   // scroll events are delivered on the next painted frame
      const r = await page.evaluate(() => {
        const c = document.querySelector('.collection').getBoundingClientRect(), vh = innerHeight, tot = c.height - vh;
        const shown = document.querySelector('.card.on')?.dataset.i;
        if (c.top < vh * .6 && c.bottom > vh * .4) return { exp: String(Math.min(5, Math.floor(Math.max(0, Math.min(.9999, -c.top / tot)) * 6))), shown };
        if (c.top >= vh * .6) return { exp: '0', shown };
        return { exp: null, shown };
      });
      if (r.exp !== null && r.exp !== r.shown) bad.push(`${y}:${r.shown}≠${r.exp}`);
    }
    ok(bad.length === 0, 'scroll ↔ fragrance always in sync', bad.slice(0, 4).join(' '));
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('stress: 30 random viewport resizes — no overflow, no errors, nothing stuck', async () => {
    const { page, ctx, errs } = await open({ reduce: true });
    await introDone(page);
    const rand = rng(7);
    let bad = [];
    for (let n = 0; n < 30; n++) {
      const w = 320 + Math.floor(rand() * 1700), h = 320 + Math.floor(rand() * 900);
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => scrollTo(0, Math.floor(Math.random() * document.documentElement.scrollHeight))); await sleep(160);
      if (await hov(page) > 1) bad.push(`${w}x${h}`);
    }
    ok(bad.length === 0, 'no horizontal overflow at any random size', bad.join(' '));
    ok(await page.evaluate(() => document.getElementById('menu').hidden), 'menu closed');
    ok(await page.evaluate(() => { const c = document.getElementById('smoke'); return c.width > 2 && c.height > 2; }), 'canvas valid');
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
  await t('stress: 60 rapid menu taps and nav hammering on mobile', async () => {
    const { page, ctx, errs } = await open({ viewport: { width: 390, height: 844 }, touch: true });
    await settleNav(page);
    for (let i = 0; i < 60; i++) await page.tap('#menuBtn', { timeout: 1500 }).catch(() => {});
    await sleep(500);
    const isOpen = await page.evaluate(() => !document.getElementById('menu').hidden);
    ok(await page.evaluate(o => document.documentElement.classList.contains('is-locked') === o && document.body.classList.contains('menu-open') === o, isOpen), 'menu state and scroll-lock never disagree');
    if (isOpen) await page.tap('#menuBtn');
    await sleep(400);
    await touchScroll(ctx, page, 600);
    ok(await scrollY(page) > 200, 'touch scrolling works afterwards', await scrollY(page));
    ok(errs.length === 0, 'no errors', errs.join(' | '));
    await ctx.close();
  });
}

/* ---------- run ---------- */
const SUITES = { static: staticSuite, layout: layoutSuite, intro: introSuite, desktop: desktopSuite, mobile: mobileSuite, forms: formsSuite, env: envSuite, stress: stressSuite };
const run = wanted.length ? wanted : Object.keys(SUITES);
const t0 = Date.now();
for (const name of run) {
  if (!SUITES[name]) { console.log('unknown suite', name); continue; }
  console.log(`\n==================== ${name.toUpperCase()} ====================`);
  try { await SUITES[name](); } catch (e) { fail++; failures.push(`${name} › SUITE CRASH ${e.message.split('\n')[0]}`); console.log('SUITE CRASH', e.message); }
}
await browser.close();
console.log(`\n==================== SUMMARY (${Math.round((Date.now() - t0) / 1000)}s) ====================`);
console.log(`${pass} passed, ${fail} failed`);
failures.forEach(f => console.log(' ✗ ' + f));
process.exit(fail ? 1 : 0);
