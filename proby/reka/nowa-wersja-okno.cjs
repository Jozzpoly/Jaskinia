// Nowa wersja narzędzia staje w domu, gdy okno jest już w drodze po starą (worker/okno-goscia.mjs: stronaBezKodu; 52-przyrzady.js: `wymieniony`; 28 XII 2026, Opus Code).
// Dom wymienia narzędzia przy pierwszych odwiedzinach po wydaniu, więc gość, który wszedł pierwszy, dostawał spis sprzed wymiany i okno z napisem „Nie ma takiego kodu gościa”, które tak zostawało (właścicielowi podmieniał je żywy kanał z domu).
// Kolejność jest tu ułożona, nie trafiana: strona dostaje dawny spis, dom nową wersję, i dopiero wtedy ramka idzie po kod. node proby/reka/nowa-wersja-okno.cjs <adres domu> [folder na obrazy]
const { chromium } = require('playwright'), fs = require('fs'), [BAZA, OUT] = [process.argv[2], process.argv[3] || '/tmp/zrzuty-nowa-wersja']; fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 420) : '')); }, s = (n) => new Promise((f) => setTimeout(f, n * 1000));
const STRONA = (co) => `<!doctype html><meta charset="utf-8"><title>Tablica</title><body style="background:#123;color:#fff;font:40px system-ui"><p id="co">${co}</p><script>window.__raz = Math.random();</script>`;
(async () => {
  const b = await chromium.launch(), bledy = [], c = await b.newContext({ viewport: { width: 1300, height: 800 }, colorScheme: 'dark' }); await c.route((u) => !u.href.startsWith(BAZA), (r) => r.abort());
  const dom = await c.newPage(); await dom.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' });
  // bez `rzecz` kładzie nowe narzędzie, z nią daje mu nową wersję
  const poloz = (co, stara = null) => dom.evaluate(async ([kod, stara]) => { const op = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), j = (r) => r.json(), k = await fetch('/api/srodowisko/kod?op=' + op('k'), { method: 'POST', headers: { 'content-type': 'text/html' }, body: kod }).then(j);
    const cechy = { nazwa: 'Tablica', opis: 'Próba nowej wersji.', kod: k.zapis, umowa: 'okno/3', okno: { nazwa: 'Tablica', opis: 'próba', grupa: 'tworz', znak: 'M1.5 13h13' } }, r = await fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: op('g'), co: 'poloz', rodzaj: 'gosc/1', cechy, ...(stara ? { rzecz: stara.rzecz, wersja: stara.wersja } : {}) }) }).then(j); return { rzecz: r.rzecz, wersja: r.wersja, kod: k.zapis, blad: r.blad || k.blad }; }, [STRONA(co), stara]);
  const karta = await c.newPage(), p = karta; p.on('pageerror', (e) => bledy.push(e.message.slice(0, 160))); const drogi = []; let brama = null; // brama: { kod, zanim }, co zrobić, gdy ramka idzie po ten kod
  await p.route((u) => u.pathname.startsWith('/gosc-okno/'), async (r) => { const kod = r.request().url().split('/gosc-okno/')[1].slice(0, 64); drogi.push(kod); if (brama && brama.kod === kod) { const z = brama.zanim; brama = null; await z(); } await r.continue().catch(() => {}); });
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForFunction(() => window.__JASK && window.__JASK.store && window.__JASK.miejsceJa === true, null, { timeout: 45000 });
  const otworz = (g) => p.evaluate(async (typ) => { for (let i = 0; i < 40 && !window.__JASK.TYPES[typ]; i++) { await window.__JASK.readGuests(true); await new Promise((r) => setTimeout(r, 120)); } return window.__JASK.openWinOfType(typ, { fresh: true, w: .4, h: .5 }); }, 'g-' + g.rzecz);
  const pokazuje = async (kod, ms = 9000, p = karta) => { for (const k = Date.now() + ms; Date.now() < k; await s(.15)) for (const f of p.frames()) if (f.url().includes('/gosc/' + kod)) { try { const w = await f.evaluate(() => [document.getElementById('co').textContent, window.__raz]); if (w && w[0]) return w; } catch { /* strona jeszcze wstaje */ } } return null; };
  const naEkranie = () => p.evaluate(() => [...document.querySelectorAll('.win .jk-empty')].map((x) => x.textContent).join(' | '));

  const a1 = await poloz('wersja pierwsza'); const id1 = await otworz(a1), a = await pokazuje(a1.kod); ok('W1. zwykłe okno: narzędzie działa, a po kod idzie raz', !!id1 && !!a && a[0] === 'wersja pierwsza' && drogi.filter((k) => k === a1.kod).length === 1, [a1.blad, a, drogi.length]);

  // wejście z linku, jak u pierwszego, kto przyszedł po wydaniu: strona dostaje spis z pierwszą wersją, a dom wymienia narzędzie, zanim ona zacznie słuchać. Raz właściciel, raz gość bez klucza
  const zLinku = async (kto, k, stara, napis) => { const q = await k.newPage(), drogi = []; q.on('pageerror', (e) => bledy.push(kto + ': ' + e.message.slice(0, 160))); let nowa = null, trzymaj = true;
    await q.route((u) => u.pathname === '/api/srodowisko/spis' && (u.searchParams.get('rodzaj') || '').startsWith('gosc'), async (r) => { const o = await r.fetch(), tekst = await o.text(); if (trzymaj) { trzymaj = false; nowa = await poloz(napis, stara); } await r.fulfill({ response: o, body: tekst }).catch(() => {}); });
    await q.route((u) => u.pathname.startsWith('/gosc-okno/'), async (r) => { drogi.push(r.request().url().split('/gosc-okno/')[1].slice(0, 6)); await r.continue().catch(() => {}); });
    await q.goto(BAZA + '/rzecz/tablica-' + stara.rzecz, { waitUntil: 'load' }); for (let i = 0; i < 100 && !nowa; i++) await s(.1);
    const w = nowa && await pokazuje(nowa.kod, 9000, q); await s(1); await q.screenshot({ path: OUT + '/z-linku-' + kto + '.png' }); await q.close();
    ok((k === c ? 'W2. ' : 'W2b. ') + kto + ' wchodzi z linku, a nowa wersja staje w drodze: okno samo ją otwiera, zamiast zostać z odmową', !!w && w[0] === napis && drogi[0] === stara.kod.slice(0, 6), [nowa && nowa.blad, w, drogi]); return nowa; };
  const a2 = await zLinku('właściciel', c, a1, 'wersja druga'), obcy = await b.newContext({ viewport: { width: 1300, height: 800 }, colorScheme: 'dark' }); await obcy.route((u) => !u.href.startsWith(BAZA), (r) => r.abort()); await zLinku('gość', obcy, a2, 'wersja trzecia');
  const dawne = await pokazuje(a1.kod, 600); ok('W3. okno, w którym pierwsza wersja już działała, działa dalej i nie zaczyna od nowa', !!dawne && !!a && dawne[1] === a[1], [a, dawne]);

  // narzędzie zdjęte w drodze: okno mówi to wprost i nie krąży
  const z = await poloz('na chwilę'); drogi.length = 0; brama = { kod: z.kod, zanim: () => dom.evaluate(async (g) => { await fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'od' + Date.now().toString(36), co: 'odloz', rzecz: g.rzecz, wersja: g.wersja }) }); }, z) };
  await otworz(z); let slowo = ''; for (let i = 0; i < 60 && !/nie ma już/.test(slowo); i++) { await s(.15); slowo = await naEkranie(); } await s(2); await p.screenshot({ path: OUT + '/2-zdjete.png' });
  ok('W4. narzędzie zdjęte w drodze: okno mówi, że go nie ma, i nie pyta w kółko', /nie ma już/.test(slowo) && drogi.filter((k) => k === z.kod).length <= 2, [slowo.slice(0, 120), drogi.length]);
  ok('W5. bez błędów strony', bledy.length === 0, bledy); await b.close();
})().catch((e) => { razem++; console.log('NIE próba stanęła — ' + String(e.stack || e).slice(0, 600)); }).finally(() => { console.log(`${tak}/${razem}`); process.exit(tak === razem ? 0 : 1); });
