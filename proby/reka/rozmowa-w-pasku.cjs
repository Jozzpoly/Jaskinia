// Próba ręki: guzik Rozmowy w pasku z liczbą słów do właściciela i dymek, gdy agent odpisze, a okno Rozmowy jest zamknięte (55i-do-ciebie.js).
// Lista Fable'a przed nagraniami, 24 XII 2026, punkty 2 i 3: odpowiedź przychodziła dopiero po odświeżeniu strony, a Rozmowa nie miała guzika w żadnym
// układzie. Przy okazji punkt 5: „#ściana” z polską literą prowadzi tam, gdzie „#sciana”.
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa > dom.log
//   node proby/reka/rozmowa-w-pasku.cjs http://127.0.0.1:8961 <katalog na zrzuty> dom.log
const { chromium } = require('playwright'); const fs = require('fs');
const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + String(x).slice(0, 400))); };
const op = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
(async () => {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], H = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
  const api = async (u, c) => (await fetch(BAZA + u, { headers: H, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
  const kanal = (await api('/api/srodowisko/ruch', { op: op('kanal'), co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Próba paska' } })).rzecz;
  const powiedz = async (tresc, wiecej = {}) => (await api('/api/srodowisko/ruch', { op: op('slowo'), co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc, dotyczy: [kanal], ...wiecej } })).rzecz;
  const b = await chromium.launch(), bl = [];
  const nowa = async (wlasciciel, opcje = {}) => { const c = await b.newContext({ viewport: { width: 1366, height: 768 }, ...opcje }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} }); const p = await c.newPage(); p.on('pageerror', e => bl.push(String(e).slice(0, 200))); if (wlasciciel) await p.goto(BAZA + '/__dom/wejdz'); return p; };
  const guzik = p => p.evaluate(() => { const g = document.querySelector('.jk-rz-b'), pas = document.querySelector('.jk-bar'); return g ? { widac: !!g.offsetWidth, ile: g.querySelector('.cz-ile').textContent, tytul: g.title, wPasku: g.getBoundingClientRect().right <= pas.getBoundingClientRect().right + 0.5 && pas.scrollWidth <= pas.clientWidth + 1 } : null; });
  const czekaj = async (p, f, ms) => { const t = Date.now(); let x; do { x = await f(); if (x) return x; await p.waitForTimeout(400); } while (Date.now() - t < ms); return null; };

  const p = await nowa(true); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  const g0 = await guzik(p); ok('właściciel ma w pasku guzik Rozmowy, bez liczby, i pasek się mieści', g0 && g0.widac && g0.ile === '' && g0.wPasku && /nic nowego/.test(g0.tytul), JSON.stringify(g0));
  await powiedz('Fable, weź to', { wola: ['Fable'] }); await p.waitForTimeout(1200);
  const id = await powiedz('Jozzie, wyspa jest większa: zobacz ją, gdy wrócisz', { wola: ['Jozz'] });
  const t0 = Date.now(), g1 = await czekaj(p, async () => { const g = await guzik(p); return g && g.ile ? g : null; }, 45000);
  ok('agent woła Jozza, okno Rozmowy zamknięte: liczba 1 bez odświeżania; słowo do Fable nie liczy się', g1 && g1.ile === '1' && /od /.test(g1.tytul), JSON.stringify(g1));
  ok(`przyszło po ${Math.round((Date.now() - t0) / 1000)} s, nie po odświeżeniu`, g1 && Date.now() - t0 < 30000);
  const dymek = await p.evaluate(() => [...document.querySelectorAll('.jk-toast')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | ')); ok('dymek mówi, kto i co, i ma „Pokaż”', /do Ciebie: Jozzie, wyspa jest większa/.test(dymek) && /Pokaż/.test(dymek), dymek);
  await p.screenshot({ path: OUT + '/slowo-do-ciebie.png' });
  // telefon teraz, zanim Rozmowa stanie w jego układzie: układ jedzie na inne urządzenia i telefon otworzyłby się od razu na niej
  const tel = await nowa(true, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await tel.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await tel.waitForTimeout(3500);
  const gt = await czekaj(tel, async () => { const g = await guzik(tel); return g && g.ile ? g : null; }, 6000); ok('telefon, na którym nic nie przeczytał: liczba stoi w pasku i pasek się mieści', gt && gt.widac && gt.wPasku, JSON.stringify(gt || await guzik(tel)));
  const uciete = await tel.evaluate(() => [...document.querySelectorAll('.jk-bar *')].filter(e => e.offsetWidth && e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent)); ok('telefon: obok liczby nic w pasku nie jest ucięte', !uciete.length, uciete.join(' | ')); await tel.screenshot({ path: OUT + '/telefon.png' });
  await p.locator('.jk-rz-b').click(); await p.waitForTimeout(2500);
  const okno = await p.evaluate(s => { const w = [...document.querySelectorAll('.win[data-type="rozmowa"]')].find(e => e.offsetWidth); return { jest: !!w, slowo: !!w && w.innerText.includes(s) }; }, 'wyspa jest większa: zobacz ją'); ok('guzik otwiera Rozmowę na tym słowie', okno.jest && okno.slowo, JSON.stringify(okno));
  const wMenu = await (async () => { await p.locator('.jk-brand').click(); await p.waitForTimeout(500); const x = await p.evaluate(() => [...document.querySelectorAll('.jk-menu button')].map(e => e.innerText.replace(/\s+/g, ' '))); await p.keyboard.press('Escape'); await p.waitForTimeout(300); return x; })(); ok('menu pod logo ma „Rozmowa” i „Czeka na Ciebie”', wMenu.some(x => /^Rozmowa/.test(x)) && wMenu.some(x => /^Czeka na Ciebie/.test(x)), wMenu.join(' | '));
  const g2 = await czekaj(p, async () => { const g = await guzik(p); return g && g.ile === '' ? g : null; }, 6000); ok('przeczytane: liczba znika, a dymek nie zostaje nad otwartą rozmową', !!g2 && !(await p.evaluate(() => /do Ciebie:/.test(document.body.innerText))), JSON.stringify(await guzik(p))); await p.screenshot({ path: OUT + '/przeczytane.png' });

  await p.goto(BAZA + '/jaskinia/#%C5%9Bciana', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  const zak = await p.evaluate(() => ({ na: document.querySelector('.jk-tab.on, .jk-tab[aria-selected="true"], .jk-tab.cur')?.textContent.trim(), nie: [...document.querySelectorAll('.jk-toast')].map(e => e.textContent).join(' ') })); ok('„#ściana” otwiera Ścianę', /Ściana/.test(zak.na || '') && !/takiego miejsca/.test(zak.nie), JSON.stringify(zak));

  const obcy = await nowa(false); await obcy.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await obcy.waitForTimeout(3500); const go = await guzik(obcy); ok('gość nie ma guzika Rozmowy', go && !go.widac, JSON.stringify(go));
  ok('strony bez błędów', !bl.length, bl.join(' | ')); await b.close();
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
