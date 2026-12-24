// Próba ręki: jego układ na drugim urządzeniu (twarz/stan-w-domu.mjs, 55-feedback.js: domPrzyjmij, 15-store.js: mergeStores).
// Opus czatu, 23 XII 2026, z audytu Fable tego wieczoru: „Świeża przeglądarka właściciela po sesji, która zmieniła układ:
// komunikat »To samo zmieniło się w dwóch kartach naraz«, a okna z poprzedniej sesji znikają”. Wejścia:
//   A. telefon albo druga przeglądarka, w której najpierw był gościem (nic nie ruszył), potem wszedł jako on;
//   B. wszedł od razu jako on, ale zamknął kartę, zanim dom odpowiedział, i wrócił;
//   C. jako gość coś tam przestawił, potem wszedł jako on: na ekranie jest układ z domu, a tamten czeka w kopiach;
//   E. otwiera link w przeglądarce, w której był dotąd gościem; G. to samo, gdy dom odpowiada dopiero po 8 s;
//   J. na komputerze nie ruszył żadnego okna, tylko wpisał słowo w szukaniu Katastru, a gość na nowej przeglądarce zamknął okno i wszedł
//      jako on: słowo i układ na komputerze stoją, a układ gościa leży w kopiach (trzecia druga linia, 24 XII); K. gość wpisał tylko filtr;
//   L. gość, który tylko patrzył, nie dokłada kopii w domu; M. zakładka zamknięta na komputerze nie wraca od gościa, który ją ruszył;
//   N. dom jest jeszcze pusty i wchodzą dwa urządzenia naraz, a drugie zapisuje pierwsze: okna na komputerze nie znikają spod ręki (próba wyspy, 24 XII);
//   H. notatka przypięta na Ścianie komputera przeżywa ruchy gościa na drugim urządzeniu; I. wejście bez przeładowania; F. to samo co A, na telefonie;
//   D. wraca do komputera: jego układ stoi tak, jak go zostawił.
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa > dom.log
//   node proby/reka/nowe-urzadzenie.cjs http://127.0.0.1:8961 <katalog na zrzuty>
const { chromium } = require('playwright');
const [BAZA, OUT] = [process.argv[2], process.argv[3]];
const STAN = /\/api\/srodowisko\/spis\?rodzaj=stan-jaskini/; // wzorzec z gwiazdką nie łapał „stan-jaskini/1&…”, więc B i E niczego nie opóźniały (druga linia, 23 XII)
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + x)); };
(async () => {
  const b = await chromium.launch(); const bledy = [];
  const karta = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1500, height: 900 }, ...o }); const p = await c.newPage(); p.on('pageerror', e => bledy.push(String(e).slice(0, 160))); return [c, p]; };
  const jaskinia = async (p, ms = 3500) => { await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForTimeout(ms); };
  const wejdz = p => p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'commit' });
  const przeglad = async p => { await p.locator('.jk-tab, [role=tab]').filter({ hasText: 'Przegląd' }).first().click(); await p.waitForTimeout(500); };
  const okna = p => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(w => w.offsetParent).map(w => w.dataset.type || w.className.replace(/\s*(win|on|focus|sel)\s*/g, ' ').trim().split(/\s+/)[0]).sort().join(','));
  const nazwy = p => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(w => w.offsetParent).map(w => (w.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 24)).sort().join(' | '));
  const komunikat = p => p.evaluate(() => [...document.querySelectorAll('.jk-toast, .toast, [role=status], [role=alert]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' || ').slice(0, 300));
  const zamknijOkno = async (p, n = 0) => { const w = p.locator('section.win:visible').nth(n); await w.locator('.whead').hover(); await w.locator('.b-x').first().click(); await p.waitForTimeout(500); };
  const dom = p => p.evaluate(async () => { const r = await fetch('/api/srodowisko/spis?rodzaj=stan-jaskini/1', { headers: { accept: 'application/json' } }); const d = await r.json(); const s = d.rzeczy && d.rzeczy[0]; return s ? { wersja: s.wersja, okien: Object.keys((s.cechy.stan.spaces.find(x => x.id === 'przeglad') || { L: { wins: {} } }).L.wins).length } : null; });

  // komputer: jego układ „Przegląd” po zmianie (jedno okno mniej), zapisany w domu przy zejściu z karty
  const [ck, k] = await karta(); await wejdz(k); await jaskinia(k); await przeglad(k);
  const szukane = p => p.evaluate(() => { const w = Object.values(window.__JASK.store.spaces.find(x => x.id === 'przeglad').L.wins).find(x => x.type === 'kataster'); return ((w.st || {}).kat || {}).q || ''; }), kopie = p => p.evaluate(() => JSON.parse(localStorage.getItem('jaskinia:kopie') || '[]').map(x => { const w = Object.values(x.data.spaces.find(q => q.id === 'przeglad').L.wins); return w.map(q => q.type).sort().join(',') + ' ' + (((w.find(q => q.type === 'kataster') || {}).st || {}).kat || {}).q; }));
  const szukaj = async (p, co) => { await p.locator('section.win[data-type="kataster"]').getByLabel('Szukaj w katastrze').fill(co); await p.waitForTimeout(800); };
  { const [c0, r] = await karta(), granie = p => p.evaluate(() => window.__JASK.setSpace('granie')); await wejdz(r); await jaskinia(r); await granie(k); await granie(r); await k.waitForTimeout(700);
    // zapis komputera czeka, aż drugie urządzenie zejdzie: bez tego na zajętej maszynie komputer zapisywał pierwszy, zderzenia nie było i próba przechodziła dopiero za drugim razem
    let pusc; const zeszlo = new Promise(d => { pusc = d; }); await k.route(/\/api\/srodowisko\/ruch/, async q => { await zeszlo; await q.continue().catch(() => {}); });
    await zamknijOkno(k, 0); const tu = await nazwy(k); await zamknijOkno(r, 1); const tam = await nazwy(r); await r.goto('about:blank'); await r.waitForTimeout(1200); await c0.close(); pusc(); // schodząc z karty, zapisało pierwsze
    await k.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await k.waitForTimeout(2500); for (let i = 0; i < 20 && !/kopiach/.test(await komunikat(k)); i++) await k.waitForTimeout(500); /* na zajętej maszynie odpowiedź domu szła dłużej niż 2,5 s (CI, 24 XII 20:02) */ const kom = await komunikat(k); await k.screenshot({ path: OUT + '/nowe-N.png' });
    ok('N: pusty dom, dwa urządzenia naraz: okna na komputerze stoją, jak stały', tu !== tam && await nazwy(k) === tu, tu + '  →  ' + await nazwy(k)); ok('N: a układ z drugiego czeka w kopiach i komunikat o tym mówi', /kopiach/.test(kom) && !/Twój układ z domu/.test(kom) && await k.evaluate(() => JSON.parse(localStorage.getItem('jaskinia:kopie') || '[]').length > 0), kom);
    await przeglad(k); }
  { const zZaczatku = await nazwy(k); await szukaj(k, 'Lab'); await k.goto('about:blank'); await k.waitForTimeout(1200);
    const [c, p] = await karta(); await jaskinia(p); await przeglad(p); await zamknijOkno(p, 1); await p.waitForTimeout(600); await wejdz(p); await jaskinia(p); await przeglad(p); const kom = await komunikat(p);
    ok('J: na nowej przeglądarce stoi układ i słowo z komputera', await nazwy(p) === zZaczatku && await szukane(p) === 'Lab', await nazwy(p) + ' / ' + await szukane(p)); ok('J: układ gościa leży w kopiach, a komunikat o tym mówi', (await kopie(p)).some(x => !/puls/.test(x)) && /Wolę tamten/.test(kom), JSON.stringify(await kopie(p)) + ' ' + kom); if (OUT) await p.screenshot({ path: OUT + '/komunikat-zostaje.png' });
    await p.mouse.click(700, 300); await p.waitForTimeout(1500); const dalej = /Wolę tamten/.test(await komunikat(p)); await p.locator('.jk-toast-x').click(); await p.waitForTimeout(200); ok('J: komunikat o jego układzie czeka, aż go zamknie krzyżykiem', dalej && !/Wolę tamten/.test(await komunikat(p)), await komunikat(p)); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close();
    await jaskinia(k); await przeglad(k); ok('J: a na komputerze nic nie zginęło', await nazwy(k) === zZaczatku && await szukane(k) === 'Lab', await nazwy(k) + ' / ' + await szukane(k));
    const [c2, q] = await karta(); await jaskinia(q); await przeglad(q); await szukaj(q, 'Gry'); await wejdz(q); await jaskinia(q); await przeglad(q); const kom2 = await komunikat(q);
    ok('K: samo słowo w szukaniu: bez komunikatu, ale leży w kopii', await szukane(q) === 'Lab' && (await kopie(q)).some(x => /Gry/.test(x)) && !/kopi/.test(kom2), JSON.stringify([await szukane(q), await kopie(q), kom2])); await q.goto('about:blank'); await q.waitForTimeout(1200); await c2.close();
    // L. przeglądarka, w której gość tylko patrzył, nie zabiera miejsca w dziesięciu kopiach domu; M. zakładka zamknięta na komputerze nie wraca od gościa, który ją ruszył
    const kopieDomu = p => p.evaluate(async () => { const d = await (await fetch('/api/srodowisko/spis?rodzaj=stan-jaskini/1', { headers: { accept: 'application/json' } })).json(); return ((d.rzeczy[0] || { cechy: {} }).cechy.kopie || []).map(x => x.why + x.at).join('|'); }), zakladki = p => p.evaluate(() => window.__JASK.store.spaces.map(x => x.id).join(','));
    await k.goto('about:blank'); await k.waitForTimeout(800); await jaskinia(k); await k.evaluate(() => window.__JASK.deleteSpace('granie')); await k.waitForTimeout(700); await k.goto('about:blank'); await k.waitForTimeout(1200); await jaskinia(k); const mial = await kopieDomu(k);
    { const [c3, r] = await karta(); await jaskinia(r); await przeglad(r); await wejdz(r); await jaskinia(r); await r.goto('about:blank'); await r.waitForTimeout(1200); await c3.close(); } ok('L: gość, który tylko patrzył, nie dokłada kopii i żadnej nie wypycha', await kopieDomu(k) === mial, mial + '  →  ' + await kopieDomu(k));
    { const [c4, r] = await karta(); await jaskinia(r); await r.evaluate(() => window.__JASK.setSpace('granie')); await r.waitForTimeout(900); await zamknijOkno(r, 0); await wejdz(r); await jaskinia(r); ok('M: zamknięta na komputerze zakładka nie wraca od gościa, który ją ruszył', !/granie/.test(await zakladki(r)), await zakladki(r));
      await r.getByText('Wolę tamten').click(); await r.waitForTimeout(700); const z1 = await zakladki(r); await r.getByText('Cofnij', { exact: true }).last().click(); await r.waitForTimeout(700); const z2 = await zakladki(r); ok('M: „Wolę tamten” ją stawia, a „Cofnij” zdejmuje', /granie/.test(z1) && !/granie/.test(z2), z1 + ' → ' + z2); await r.goto('about:blank'); await r.waitForTimeout(1200); await c4.close(); }
    await k.goto('about:blank'); await k.waitForTimeout(800); await jaskinia(k); await przeglad(k); } // komputer bierze wersję, którą właśnie zapisało tamto urządzenie
  const przed = await nazwy(k); await zamknijOkno(k, 1); const swoj = await nazwy(k);
  ok('komputer: przestawił Przegląd', swoj !== przed, przed + ' → ' + swoj);
  await k.goto('about:blank'); await k.waitForTimeout(1200); await jaskinia(k); await przeglad(k);
  ok('komputer: po powrocie stoi jego układ', await nazwy(k) === swoj, await nazwy(k)); const wDomu = await dom(k);
  ok('dom ma jego układ', !!wDomu, JSON.stringify(wDomu));

  const sprawdz = async (n, p) => {
    await przeglad(p); const tu = await nazwy(p), kom = await komunikat(p); await p.screenshot({ path: OUT + '/nowe-' + n + '.png' });
    ok(n + ': na ekranie stoi jego układ z domu', tu === swoj, tu + '  zamiast  ' + swoj);
    return kom;
  };
  // A. najpierw gość, który nic nie ruszył
  { const [c, p] = await karta(); await jaskinia(p); await wejdz(p); await jaskinia(p); const kom = await sprawdz('A', p); ok('A: bez komunikatu o dwóch kartach', !/dwóch kartach/.test(kom), kom); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close(); }
  // B. on, ale karta zamknięta, zanim dom odpowiedział
  { const [c, p] = await karta(); await wejdz(p); await p.route(STAN, r => setTimeout(() => r.continue().catch(() => {}), 9000)); await jaskinia(p, 1500); await p.unroute(STAN); await p.goto('about:blank'); await jaskinia(p); const kom = await sprawdz('B', p); ok('B: bez komunikatu o dwóch kartach', !/dwóch kartach/.test(kom), kom); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close(); }
  // C. gość, który coś przestawił
  { const [c, p] = await karta(); await jaskinia(p); await przeglad(p); await zamknijOkno(p, 0); await p.waitForTimeout(600); await wejdz(p); await jaskinia(p); const kom = await sprawdz('C', p);
    ok('C: komunikat mówi, gdzie jest układ z tej przeglądarki', /kopi/.test(kom), kom);
    await p.getByText('Wolę tamten').click(); await p.waitForTimeout(700); const tamten = await nazwy(p);
    ok('C: „Wolę tamten” stawia układ z tej przeglądarki', tamten !== swoj && !/Mapa/.test(tamten), tamten);
    await p.getByText('Cofnij', { exact: true }).last().click(); await p.waitForTimeout(700); ok('C: a „Cofnij” wraca do tego z domu', await nazwy(p) === swoj, await nazwy(p));
    const kopii = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('jaskinia:kopie') || '[]').length; } catch { return -1; } }); ok('C: a on naprawdę leży w kopiach', kopii > 0, kopii); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close(); }
  // E. link w przeglądarce, w której był dotąd tylko gościem: okno z linku nie znika, gdy przychodzi jego układ z domu (dom odpowiada po 1,5 s)
  { const [c, p] = await karta(); await jaskinia(p); await wejdz(p); await p.goto('about:blank'); await p.evaluate(() => 0);
    await p.route(STAN, r => setTimeout(() => r.continue().catch(() => {}), 1500)); await p.goto(BAZA + '/jaskinia/#historia', { waitUntil: 'load' }); await p.waitForTimeout(5000);
    const n = await nazwy(p); ok('E: okno z linku stoi razem z jego układem', /Historia/.test(n) && /Mapa działek/.test(n) && !/Puls/.test(n), n); await c.close(); }
  // G. ten sam link, a dom odpowiada dopiero po 8 s: okno nie czeka na niego bez końca i wraca, gdy jego układ zajmie ekran
  { const [c, p] = await karta(); await jaskinia(p); await wejdz(p); await p.goto('about:blank');
    await p.route(STAN, r => setTimeout(() => r.continue().catch(() => {}), 8000)); await p.goto(BAZA + '/jaskinia/#historia', { waitUntil: 'load' }); await p.waitForTimeout(5000);
    const przed2 = await nazwy(p); await p.waitForTimeout(6500); const n = await nazwy(p);
    ok('G: okno z linku stoi, choć dom jeszcze milczy', /Historia/.test(przed2), przed2); ok('G: i stoi dalej, gdy jego układ przyszedł', /Historia/.test(n) && !/Puls/.test(n), n); await c.close(); }
  // H. notatka przypięta na Ścianie komputera, a gość na drugim urządzeniu rusza tę samą zakładkę: notatka zostaje, układ gościa leży w kopiach
  { await k.evaluate(() => { const J = window.__JASK; J.setSpace('sciana'); }); await k.waitForTimeout(1500);
    await k.locator('section.win[data-type="sciana"] button[title^="Nowa notatka na środku"]').first().click(); await k.waitForTimeout(700); await k.keyboard.type('Nie zgub mnie'); await k.waitForTimeout(1200); await k.goto('about:blank'); await k.waitForTimeout(1200);
    const ile = p => p.evaluate(() => { const s = window.__JASK.store.spaces.find(x => x.id === 'sciana'); return Object.values(s.L.wins).flatMap(w => (w.st.notes || []).map(n => (window.__JASK.store.notes[n.id] || {}).text)).join('|'); });
    await jaskinia(k); ok('H: notatka stoi na Ścianie komputera', await ile(k) === 'Nie zgub mnie', await ile(k)); await k.goto('about:blank'); await k.waitForTimeout(1000);
    const [c, p] = await karta(); await jaskinia(p); await p.evaluate(() => window.__JASK.setSpace('sciana')); await p.waitForTimeout(1200); await zamknijOkno(p, 1); await wejdz(p); await jaskinia(p);
    const tu = await ile(p), kop = await p.evaluate(() => JSON.parse(localStorage.getItem('jaskinia:kopie') || '[]').length);
    ok('H: notatka z komputera jest na drugim urządzeniu', tu === 'Nie zgub mnie', tu); ok('H: a układ gościa leży w kopiach', kop > 0, kop); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close();
    await jaskinia(k); ok('H: i dalej jest na komputerze', await ile(k) === 'Nie zgub mnie', await ile(k)); await k.goto('about:blank'); await k.waitForTimeout(1000); }
  // I. wejście jako on na stronie otwartej wcześniej jako gość, bez przeładowania: jego układ przychodzi od razu
  { const [c, p] = await karta(); await jaskinia(p); await przeglad(p); await p.evaluate(async () => { await fetch('/__dom/wejdz', { redirect: 'manual' }); await window.__JASK.askDoor(); document.dispatchEvent(new CustomEvent('jk:wlasciciel')); }); await p.waitForTimeout(3500);
    ok('I: po wejściu w tej samej karcie stoi jego układ', await nazwy(p) === swoj, await nazwy(p)); await c.close(); }
  // F. telefon: najpierw gość, potem on
  { const [c, p] = await karta({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await jaskinia(p); await wejdz(p); await jaskinia(p);
    const uk = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('jaskinia:v3')), x = s.spaces.find(q => q.id === 'przeglad'); return Object.values(x.L.wins).map(w => w.type).sort().join(','); });
    ok('F: telefon ma jego układ z komputera', !/puls/.test(uk), uk); await p.goto('about:blank'); await p.waitForTimeout(1200); await c.close(); }
  // D. komputer, na którym to wszystko zostawił
  await jaskinia(k); await przeglad(k); ok('D: na komputerze jego układ stoi nietknięty', await nazwy(k) === swoj, await nazwy(k));
  const po = await dom(k); ok('D: w domu ten sam układ', po && wDomu && po.okien === wDomu.okien, JSON.stringify([wDomu, po]));
  await k.screenshot({ path: OUT + '/nowe-D.png' });
  ok('strona bez błędów', !bledy.length, bledy.join(' | '));
  await b.close(); console.log(wyn.filter(Boolean).length + '/' + wyn.length); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error('PADŁO', e); process.exit(2); });
