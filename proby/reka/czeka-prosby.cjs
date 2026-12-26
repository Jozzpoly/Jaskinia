// Prośby agentów w oknie „Czeka na Ciebie” (55b-czeka.js), 17 XII 2026, Opus czatu, na słowo Fable: dom miał rodzaj
// prosba/1 od początku, a okno czytało tylko propozycje; prośby leżały w pliku, który wchodził wydaniem i którego nowa
// twarz nie czytała. Drzwi domu są tu udawane trasą przeglądarki (spis prośb i propozycji, stan drzwi, ruch), nic nie idzie
// do domu. Sprawdza: liczba w pasku liczy prośby; okno pokazuje prośbę z czterema zdaniami i „Otwórz” pod adresem; adres
// spoza domu (javascript:) nie staje się odnośnikiem; „Załatwione” to zmiana tej samej rzeczy z jej wersją i stanem
// zalatwiona (łatką: pole zmiany); „Odpowiedz” niesie odpowiedź; „Nie teraz” zdejmuje z paska; gość nie ma guzików; telefon bez przewijania w bok.
const { chromium } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const W = +(process.argv[4] || 1366), H = +(process.argv[5] || 768);
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 100); });

const ID = (n) => ('p' + String(n).padStart(25, '0'));
const PROSBY = [
  { id: ID(1), rodzaj: 'prosba/1', obszar: null, wersja: 9200, utworzyl: 'agent-claude', utworzono: '2026-12-17T15:00:00.000Z',
    cechy: { tresc: 'Jedno miejsce zamiast Przeglądu, Ściany, Startu i Mapy: która z trzech wersji?', stan: 'czeka', tryb: 'czeka',
      dlaczego_ty: 'To Twoje oko i ręka.', jesli_nic: 'Nic się nie buduje.', jak: 'Otwórz i chwyć każdą wersję.', adres: '/szkice/jedno-miejsce/' } },
  { id: ID(2), rodzaj: 'prosba/1', obszar: null, wersja: 9201, utworzyl: 'agent-opus-code', utworzono: '2026-12-17T14:00:00.000Z',
    cechy: { tresc: 'Adres, który nie jest adresem', stan: 'czeka', adres: 'javascript:alert(1)' } },
  { id: ID(3), rodzaj: 'prosba/1', obszar: null, wersja: 9202, utworzyl: 'agent-fable', utworzono: '2026-12-17T13:00:00.000Z',
    cechy: { tresc: 'Zobacz zgłoszenie', stan: 'czeka', adres: 'https://github.com/Jozzpoly/Jaskinia/pull/1' } },
  { id: ID(4), rodzaj: 'prosba/1', obszar: null, wersja: 9203, utworzyl: 'agent-obcy', utworzono: '2026-12-17T12:00:00.000Z',
    cechy: { tresc: 'Udaję Jaskinię', stan: 'czeka', adres: 'https://jaskinia.jozzpoly.workers.dev@evil.example/' } },
];

async function kontekst(b, wlasciciel, opcje) {
  const ctx = await b.newContext(opcje);
  const posty = [];
  await ctx.route('**/*', async r => {
    const req = r.request(), u = new URL(req.url());
    if (u.pathname === '/api/drzwi/stan') return wlasciciel ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, poswiadczen: 1 }) }) : r.fulfill({ status: 403, contentType: 'application/json', body: '{"ok":false}' });
    if (u.pathname === '/api/srodowisko/spis' && u.searchParams.get('rodzaj') === 'prosba/1') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rzeczy: PROSBY, razem: PROSBY.length, wszystko: true }) });
    if (u.pathname === '/api/srodowisko/spis' && u.searchParams.get('rodzaj') === 'propozycja/1') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rzeczy: [], razem: 0, wszystko: true }) });
    if (u.pathname === '/api/srodowisko/ruch' && req.method() === 'POST') { posty.push(JSON.parse(req.postData() || '{}')); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, skutek: 'polozone' }) }); }
    return ['GET', 'HEAD'].includes(req.method()) ? r.continue() : r.fulfill({ status: 405, body: '' });
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  return { ctx, posty };
}

(async () => {
  const b = await chromium.launch();
  const { ctx, posty } = await kontekst(b, true, { viewport: { width: W, height: H } });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const znak = () => p.evaluate(() => { const b = document.querySelector('.jk-cz-b:not(.jk-wj-b)'); return b ? { widac: !b.hidden && b.getBoundingClientRect().width > 0, ile: b.textContent.trim() } : null; });
  const z0 = await znak();
  ok('liczba w pasku liczy prośby: 4', !!z0 && z0.widac && z0.ile === '4', JSON.stringify(z0));
  await p.locator('.jk-cz-b:not(.jk-wj-b)').click(); await p.waitForTimeout(800);
  const okno = () => p.locator('section.win:not([hidden])').filter({ has: p.locator('.cz-w') }).first();
  const w0 = await okno().evaluate(w => {
    const li = w.querySelector('li.cz-prosba');
    const a = li && li.querySelector('a.cz-otworz');
    return { naglowek: (w.querySelector('.cz-s h4') || {}).textContent || '', prosb: w.querySelectorAll('li.cz-prosba').length, tekst: li ? li.textContent : '', otworz: a ? a.getAttribute('href') : null, nowa: a ? a.target : null,
      drugaOtworz: w.querySelectorAll('li.cz-prosba')[1] ? !!w.querySelectorAll('li.cz-prosba')[1].querySelector('a.cz-otworz') : null, null: /null|undefined/.test(w.textContent),
      trzecia: (w.querySelectorAll('li.cz-prosba')[2] && w.querySelectorAll('li.cz-prosba')[2].querySelector('a.cz-otworz') || {}).textContent || null,
      czwarta: w.querySelectorAll('li.cz-prosba')[3] ? !!w.querySelectorAll('li.cz-prosba')[3].querySelector('a.cz-otworz') : null };
  });
  ok('okno: sekcja „Prośby do Ciebie” na górze, cztery prośby', /Prośby do Ciebie/.test(w0.naglowek) && w0.prosb === 4, JSON.stringify(w0.naglowek));
  ok('prośba mówi, kto prosi (imieniem z Rozmowy, nie loginem), czemu Ty, co jeśli nic i jak', /prosi Opus czatu\b/.test(w0.tekst) && !/agent-claude/.test(w0.tekst) && /Czemu Ty:\s*To Twoje oko/.test(w0.tekst) && /Jeśli nic:\s*Nic się nie buduje/.test(w0.tekst) && /Jak:\s*Otwórz i chwyć/.test(w0.tekst), w0.tekst.slice(0, 260));
  ok('„Otwórz” prowadzi pod adres prośby, w nowej karcie (Twój układ zostaje)', !!w0.otworz && /\/szkice\/jedno-miejsce\/$/.test(w0.otworz) && w0.nowa === '_blank', JSON.stringify([w0.otworz, w0.nowa]));
  ok('adres spoza domu (javascript:) nie staje się odnośnikiem; w oknie nie ma „null”', w0.drugaOtworz === false && !w0.null);
  ok('jego GitHub: guzik mówi, dokąd prowadzi („Otwórz · github.com”); obca strona udająca Jaskinię nie dostaje guzika', w0.trzecia === 'Otwórz · github.com' && w0.czwarta === false, JSON.stringify([w0.trzecia, w0.czwarta]));
  // Załatwione na pierwszej
  await okno().locator('li.cz-prosba').first().locator('.cz-acts .btn').filter({ hasText: 'Załatwione' }).click(); await p.waitForTimeout(700);
  const z = posty[0];
  ok('„Załatwione”: łatka na tej samej rzeczy, z jej wersją, niesie tylko stan zalatwiona (reszta cech zostaje w domu)', !!z && z.co === 'poloz' && z.rzecz === ID(1) && z.wersja === 9200 && z.rodzaj === 'prosba/1' && !('cechy' in z) && !('obszar' in z) && JSON.stringify(z.zmiany) === '{"stan":"zalatwiona"}', JSON.stringify(z && { co: z.co, rzecz: z.rzecz, wersja: z.wersja, zmiany: z.zmiany, cechy: z.cechy }));
  // Odpowiedz na drugiej
  await okno().locator('li.cz-prosba').nth(1).locator('.cz-acts .btn').filter({ hasText: 'Odpowiedz' }).click(); await p.waitForTimeout(300);
  await p.locator('.jk-uwaga textarea').fill('Nie, zostawcie to.'); await p.locator('.jk-uwaga textarea').press('Enter'); await p.waitForTimeout(700);
  const o = posty[1];
  ok('„Odpowiedz”: ta sama łatka z jego odpowiedzią przy prośbie', !!o && o.rzecz === ID(2) && o.zmiany && o.zmiany.stan === 'zalatwiona' && o.zmiany.odpowiedz === 'Nie, zostawcie to.', JSON.stringify(o && o.zmiany));
  // Nie teraz: zdejmuje z paska (spis dalej oddaje obie, bo dom jest udawany)
  await okno().locator('li.cz-prosba').first().locator('.cz-acts .btn').filter({ hasText: 'Nie teraz' }).click(); await p.waitForTimeout(500);
  const z1 = await znak();
  const odl = await okno().evaluate(w => ({ wSekcji: w.querySelectorAll('.cz-s > ul li.cz-prosba').length, odlozone: (w.querySelector('.cz-odlozone summary') || {}).textContent || '' }));
  ok('„Nie teraz”: pasek liczy 3, prośba czeka niżej wśród odłożonych', !!z1 && z1.ile === '3' && /Odłożone przez Ciebie: 1/.test(odl.odlozone), JSON.stringify({ z1, odl }));
  await p.screenshot({ path: OUT + '/czeka-prosby-' + W + '.png' });
  // zamknięte okno nie zabiera odłożenia (atak faktów, 17 XII: do tej pory pasek liczył ją znowu)
  await okno().locator('.whead .b-x').click(); await p.waitForTimeout(500);
  const z2 = await znak();
  await p.locator('.jk-cz-b:not(.jk-wj-b)').click(); await p.waitForTimeout(800);
  const odl2 = await okno().evaluate(w => (w.querySelector('.cz-odlozone summary') || {}).textContent || '');
  ok('okno zamknięte i otwarte od nowa: odłożona dalej odłożona, pasek dalej 3', !!z2 && z2.ile === '3' && /Odłożone przez Ciebie: 1/.test(odl2), JSON.stringify({ z2, odl2 }));
  ok('bez błędów strony u właściciela', bledy.length === 0, bledy.slice(0, 2).join(' | '));

  // gość: widzi prośby, nie ma guzików, pasek nie liczy
  const g = await kontekst(b, false, { viewport: { width: W, height: H } });
  const q = await g.ctx.newPage(); const bg = []; q.on('pageerror', e => bg.push(e.message));
  await q.goto(BAZA + '/jaskinia/#czeka', { waitUntil: 'networkidle' }); await q.waitForTimeout(1500);
  const gs = await q.evaluate(() => { const w = [...document.querySelectorAll('section.win:not([hidden])')].find(x => x.querySelector('.cz-w')); const b = document.querySelector('.jk-cz-b:not(.jk-wj-b)');
    return { okno: !!w, naglowek: w ? (w.querySelector('.cz-s h4') || {}).textContent : '', guzikow: w ? w.querySelectorAll('li.cz-prosba .cz-acts').length : -1, pasek: b ? !b.hidden : null }; });
  ok('gość: „Prośby do właściciela”, bez guzików, pasek nic nie liczy', gs.okno && /Prośby do właściciela/.test(gs.naglowek) && gs.guzikow === 0 && gs.pasek === false, JSON.stringify(gs));
  ok('bez błędów strony u gościa', bg.length === 0, bg.slice(0, 2).join(' | '));

  // telefon
  const t = await kontekst(b, true, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const r = await t.ctx.newPage();
  await r.goto(BAZA + '/jaskinia/#czeka', { waitUntil: 'networkidle' }); await r.waitForTimeout(1500);
  const tel = await r.evaluate(() => ({ szer: document.documentElement.scrollWidth, prosb: document.querySelectorAll('li.cz-prosba').length }));
  ok('telefon: okno z prośbami bez przewijania w bok', tel.prosb === 4 && tel.szer <= 390, JSON.stringify(tel));
  await r.screenshot({ path: OUT + '/czeka-prosby-telefon.png' });
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})();
