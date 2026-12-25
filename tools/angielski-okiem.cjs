// Angielski okiem: otwiera Jaskinię po angielsku i wypisuje widoczne napisy z polskimi literami albo słowami. Miernik angielskie-braki.mjs widzi tylko to, co idzie przez słownik t();
// 25 XII mówił „0 braków”, a każde „10 dni temu” i „wczoraj” stało po polsku. Treści z danych (opisy, notatki, słowa) są polskie z natury i też tu wyjdą: czyta je człowiek.
// NODE_PATH=<playwright> node tools/angielski-okiem.cjs http://127.0.0.1:8787 [sciana,przeglad,…]
const { chromium } = require('playwright'); const [BAZA, KTORE = 'przeglad,sciana,granie,statystyki,projekt,start,tworzenie,wszystkie-pulpity,co-nowego,ustawienia,rozmowa'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1700, height: 950 }, colorScheme: 'dark' }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch { /* bez pamięci */ } });
  const p = await c.newPage(); await p.goto(BAZA + '/jaskinia/#sciana'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const q = Object.keys(localStorage).find((x) => /prefs/.test(x)) || 'jaskinia:prefs', v = JSON.parse(localStorage.getItem(q) || '{}'); v.lang = 'en'; localStorage.setItem(q, JSON.stringify(v)); });
  const bylo = new Set(); for (const h of KTORE.split(',')) {
    await p.goto('about:blank'); await p.goto(BAZA + '/jaskinia/#' + h); await p.waitForTimeout(3500);
    const l = await p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!e || !e.getClientRects().length || /^(SCRIPT|STYLE)$/.test(e.tagName)) continue; const x = n.textContent.replace(/\s+/g, ' ').trim(); if (/[ąćęłńóśźż]|\b(temu|jest|nie|dni|dla|oraz|wczoraj|dzisiaj|zmian|okno|gra)\b/i.test(x)) o.push([x.slice(0, 110), (e.className && String(e.className.baseVal ?? e.className)) || e.tagName]); } return [document.documentElement.lang, o]; });
    console.log(`== ${h} (${l[0]}) ${l[1].length}`); for (const [x, k] of l[1]) if (!bylo.has(x)) { bylo.add(x); console.log(`  [${k.slice(0, 30)}] ${x}`); }
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
