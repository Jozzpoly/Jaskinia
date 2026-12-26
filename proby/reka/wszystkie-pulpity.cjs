// Wszystkie pulpity i przełącznik okien (59f-wszystkie.js): otwarcie, przejście klikiem, przeniesienie okna, kolejność, nazwa, zamknięcie i cofnięcie, nowy pulpit, filtr literami,
// Alt+`, telefon. node wszystkie-pulpity.cjs <adres domu> <folder na zrzuty> [ignorowane]; NODE_PATH do Playwrighta; świeży dom (npm run dom -- --od-nowa)
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const J = o => JSON.stringify(o).slice(0, 300);
// dziewięć zakładek: siedem domyślnych, kopia z dwóch oknami i jedna z pulpitem pod oknami (rysuje go miniatura; bez 54c-podloga zakładka zostaje zwykła)
const DZIEWIEC = () => {
  const st = JSON.parse(localStorage.getItem('jaskinia:v3'));
  const kopia = (i, nazwa, n) => { const x = JSON.parse(JSON.stringify(st.spaces[i])); x.id = 'u' + n; x.name = nazwa; delete x.preset; const m = {}; x.L.wins = Object.fromEntries(Object.entries(x.L.wins).map(([k, v]) => [(m[k] = k + 'k' + n), v])); let t = JSON.stringify(x.L.tree); for (const k in m) t = t.split('"' + k + '"').join('"' + m[k] + '"'); x.L.tree = JSON.parse(t); return x; };
  st.spaces.push(kopia(1, 'Buduję statek', 1), kopia(0, 'Wieczorne notatki', 2)); localStorage.setItem('jaskinia:v3', JSON.stringify(st));
};
(async () => {
  const b = await chromium.launch(), bledy = [];
  const wejdz = async (o) => { const c = await b.newContext(o); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } }); await c.route(u => !u.href.startsWith(BAZA), r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => bledy.push(e.message.slice(0, 200)));
    await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForSelector('section.win'); await p.waitForTimeout(1500); await p.evaluate(DZIEWIEC); await p.reload({ waitUntil: 'load' }); await p.waitForSelector('section.win'); await p.waitForTimeout(2500); return p; };
  const stan = p => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('jaskinia:v3')), leaf = (n, o = []) => { if (!n) return o; if (n.t === 'w') o.push(n.id); else { leaf(n.a, o); leaf(n.b, o); } return o; };
    return { cur: s.cur, n: s.spaces.map(x => x.name), id: s.spaces.map(x => x.id), w: s.spaces.map(x => [...leaf(x.L.tree), ...x.L.floats.map(f => f.id)]), typ: s.spaces.map(x => Object.fromEntries(Object.entries(x.L.wins).map(([k, v]) => [k, v.type]))) }; });
  const otw = p => p.locator('.jk-wsz').count();
  const kafel = (p, nazwa) => p.locator('.wsz-k').filter({ has: p.locator('.wsz-nazwa', { hasText: nazwa }) }).first();
  const srodek = async loc => { const r = await loc.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const ciagnij = async (p, a, c) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 8 }); await p.mouse.move(...c, { steps: 8 }); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(600); };
  const W = async p => { await p.mouse.move(900, 5); await p.keyboard.press('Alt+w'); await p.waitForTimeout(500); };

  for (const motyw of ['dark', 'light']) {
    const p = await wejdz({ viewport: { width: 1918, height: 842 }, colorScheme: motyw });
    await W(p); await p.screenshot({ path: `${OUT}/1-wszystkie-${motyw}.png` });
    if (motyw === 'light') { await p.close(); continue; }
    let s = await stan(p);
    const kafle = await p.locator('.wsz-k:not(.nowy)').count(), widac = await p.locator('.wsz-k').evaluateAll(l => l.every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
    ok('W1. W otwiera: każda zakładka ma obrazek, jest płytka „Pusty pulpit” i wszystko mieści się na ekranie', await otw(p) === 1 && kafle === 9 && s.n.length === 9 && widac && await p.locator('.wsz-k.nowy').count() === 1, J([kafle, widac]));
    const prop = await p.evaluate(() => { const m = document.querySelector('.wsz-k .wsz-mini').getBoundingClientRect(), st = document.querySelector('.jk-stage').getBoundingClientRect(); return [m.width / m.height, st.width / st.height]; });
    ok('W2. obrazek ma proporcje sceny, a okna stoją w nim tam, gdzie na scenie', Math.abs(prop[0] - prop[1]) < 0.03, J(prop));
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok('W3. Esc zamyka', await otw(p) === 0);
    await p.locator('.jk-tall').click(); await p.waitForTimeout(500); ok('W4. ikona warstw u góry otwiera to samo', await otw(p) === 1);
    await p.mouse.click(8, 500); await p.waitForTimeout(400); ok('W5. klik w tło zamyka', await otw(p) === 0);
    await W(p); await kafel(p, 'Statystyki').locator('.wsz-mini').click(); await p.waitForTimeout(700); s = await stan(p);
    ok('W6. klik w obrazek przechodzi na tę zakładkę', await otw(p) === 0 && s.n[s.id.indexOf(s.cur)] === 'Statystyki', s.cur);
    // okno z obrazka na obrazek
    await W(p); s = await stan(p); const skad = s.n.indexOf('Granie'), dokad = s.n.indexOf('Ściana'), okno = Object.keys(s.typ[skad]).find(k => s.typ[skad][k] === 'spis');
    await ciagnij(p, await srodek(p.locator(`.wsz-win[data-win="${okno}"]`)), await srodek(kafel(p, 'Ściana').locator('.wsz-mini'))); await p.screenshot({ path: OUT + '/2-przeniesione.png' }); let q = await stan(p);
    ok('W7. okno przeciągnięte na inny obrazek zmienia zakładkę, a nakładka zostaje', !q.w[skad].includes(okno) && q.w[dokad].includes(okno) && await otw(p) === 1, J([q.w[skad], q.w[dokad]]));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(600); q = await stan(p); ok('W8. jedno Ctrl+Z odkłada je na miejsce', J(q.w[skad]) === J(s.w[skad]) && J(q.w[dokad]) === J(s.w[dokad]), J([q.w[skad], q.w[dokad]]));
    // kolejność
    await ciagnij(p, await srodek(kafel(p, 'Buduję statek').locator('.wsz-pod')), await srodek(kafel(p, 'Przegląd').locator('.wsz-mini'))); q = await stan(p);
    ok('W9. obrazek przeciągnięty na pierwsze miejsce przestawia zakładki', q.n[0] === 'Buduję statek' && q.n[1] === 'Przegląd', J(q.n));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(500); q = await stan(p); ok('W10. Ctrl+Z oddaje kolejność', J(q.n) === J(s.n), J(q.n));
    // nazwa
    await kafel(p, 'Ściana').locator('.wsz-nazwa').dblclick(); await p.waitForTimeout(500); await p.keyboard.type('Tablica pomysłów'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); q = await stan(p);
    ok('W11. dwuklik na nazwie zmienia ją i nakładka zostaje', q.n.includes('Tablica pomysłów') && !q.n.includes('Ściana') && await otw(p) === 1, J(q.n));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(500); ok('W12. Ctrl+Z oddaje nazwę', (await stan(p)).n.includes('Ściana'));
    // zamknięcie
    await kafel(p, 'Projekt').hover(); await kafel(p, 'Projekt').locator('.wsz-x').click(); await p.waitForTimeout(500); q = await stan(p); await p.screenshot({ path: OUT + '/3-zamkniety.png' });
    ok('W13. × zamyka zakładkę i mówi „Cofnij”', !q.n.includes('Projekt') && q.n.length === 8 && await p.locator('.jk-toast-b', { hasText: 'Cofnij' }).count() === 1, J(q.n));
    await p.locator('.jk-toast-b', { hasText: 'Cofnij' }).click(); await p.waitForTimeout(600); q = await stan(p); ok('W14. „Cofnij” oddaje ją w to samo miejsce', J(q.n) === J(s.n) && q.n[q.id.indexOf(q.cur)] === s.n[s.id.indexOf(s.cur)], J(q.n));
    // zamknięcie klawiszem zakładki, na której stoję
    await p.keyboard.press('Delete'); await p.waitForTimeout(500); q = await stan(p); const bylo = q.n.length; await p.keyboard.press('Control+z'); await p.waitForTimeout(600); q = await stan(p);
    ok('W15. Delete zamyka zaznaczony, Ctrl+Z oddaje', bylo === 8 && J(q.n) === J(s.n), J([bylo, q.n]));
    // filtr
    await p.keyboard.type('rytm'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/4-filtr.png' });
    const jasne = await p.locator('.wsz-k:not(.nie):not(.nowy) .wsz-nazwa').allTextContents(), traf = await p.locator('.wsz-win.trafione').count();
    ok('W16. litery zostawiają zakładki z pasującym oknem i podświetlają to okno', jasne.join() === 'Projekt' && traf === 1, J([jasne, traf]));
    await p.keyboard.press('Enter'); await p.waitForTimeout(600); q = await stan(p); ok('W17. Enter przechodzi do znalezionej', await otw(p) === 0 && q.n[q.id.indexOf(q.cur)] === 'Projekt');
    // strzałki
    await W(p); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(600); q = await stan(p); ok('W18. strzałka i Enter', q.id.indexOf(q.cur) === s.n.indexOf('Projekt') + 1, q.n[q.id.indexOf(q.cur)]);
    // nowy
    await W(p); await p.locator('.wsz-k.nowy').click(); await p.waitForTimeout(800); q = await stan(p); ok('W19. „Pusty pulpit” zakłada nową zakładkę i przechodzi na nią', q.n.length === 10 && q.id.indexOf(q.cur) === 9 && await otw(p) === 0, J(q.n));
    // przełącznik okien
    await p.locator(`.jk-tab`).filter({ hasText: 'Statystyki' }).first().click(); await p.waitForTimeout(700);
    const ids = await p.locator('section.win:visible').evaluateAll(l => l.map(e => e.dataset.id));
    for (const i of [2, 0]) { await p.locator(`section.win[data-id="${ids[i]}"] .whead`).click({ position: { x: 8, y: 8 } }); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(250); } // klik w nazwę otwiera listę okien, a ona zasłania pasek drugiego
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const fok = () => p.locator('section.win.focused').evaluateAll(l => l.filter(e => e.offsetWidth).map(e => e.dataset.id)[0]);
    await p.keyboard.down('Alt'); await p.keyboard.press('Backquote'); await p.waitForTimeout(300); const karty = await p.locator('.alt-k').evaluateAll(l => l.map(e => e.dataset.id)), zazn = await p.locator('.alt-k.on').getAttribute('data-id'); await p.screenshot({ path: OUT + '/5-alt.png' }); await p.keyboard.up('Alt'); await p.waitForTimeout(400);
    ok('A1. Alt+` pokazuje okna od ostatnio używanego, zaznacza poprzednie, puszczenie Alta je bierze', karty[0] === ids[0] && karty[1] === ids[2] && zazn === ids[2] && await fok() === ids[2] && await p.locator('.jk-alt').count() === 0, J([ids, karty, zazn, await fok()]));
    await p.keyboard.down('Alt'); await p.keyboard.press('KeyQ'); await p.keyboard.press('KeyQ'); await p.keyboard.press('KeyQ'); await p.keyboard.press('Shift+KeyQ'); await p.waitForTimeout(200); const z2 = await p.locator('.alt-k.on').getAttribute('data-id'), k2 = await p.locator('.alt-k').evaluateAll(l => l.map(e => e.dataset.id)); await p.keyboard.up('Alt'); await p.waitForTimeout(400);
    ok('A2. Alt+Q: każde następne idzie dalej, z Shiftem wstecz', z2 === k2[2] && await fok() === k2[2], J([z2, k2]));
    const min = await fok(); await p.locator(`section.win[data-id="${min}"] .b-more`).click(); await p.waitForTimeout(250); await p.locator('.jk-menu .mi').filter({ hasText: 'Zminimalizuj' }).first().click(); await p.waitForTimeout(700); // okno w siatce chowa się z menu „…”, kreskę mają okna nad pulpitem
    await p.keyboard.down('Alt'); await p.keyboard.press('Backquote'); await p.waitForTimeout(200); const sch = await p.locator('.alt-k.schowane').count(); let n = 0; while (n++ < 6 && !(await p.locator('.alt-k.on.schowane').count())) await p.keyboard.press('Backquote'); await p.keyboard.up('Alt'); await p.waitForTimeout(800);
    ok('A3. schowane okno jest na liście i wraca', sch === 1 && await p.locator(`section.win[data-id="${min}"]`).isVisible(), J([sch, min]));
    await p.close();
  }
  // telefon
  const p = await wejdz({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, colorScheme: 'dark' }), cdp = await p.context().newCDPSession(p);
  const palec = async (a, c, trzymaj = 0) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] }); if (trzymaj) await p.waitForTimeout(trzymaj); if (c) for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + (c[0] - a[0]) * i / 8, y: a[1] + (c[1] - a[1]) * i / 8 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(700); };
  await p.locator('.jk-spacebtn').tap(); await p.waitForTimeout(500); await p.locator('.jk-menu .mi').filter({ hasText: 'Wszystkie pulpity' }).first().tap(); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/6-telefon.png' });
  const kol = await p.locator('.wsz-k').evaluateAll(l => new Set(l.map(e => Math.round(e.getBoundingClientRect().x))).size);
  ok('T1. z menu nazwy zakładki otwiera się siatka w dwóch kolumnach', await otw(p) === 1 && kol === 2, kol);
  await palec([200, 600], [200, 150]); const sc = await p.locator('.wsz-siatka').evaluate(e => e.scrollTop); await p.screenshot({ path: OUT + '/7-telefon-przewiniete.png' });
  ok('T2. palec przewija i niczego nie otwiera', sc > 100 && await otw(p) === 1 && await p.locator('.jk-menu').count() === 0, sc);
  await p.locator('.wsz-siatka').evaluate(e => { e.scrollTop = 0; }); await p.waitForTimeout(300);
  await palec(await srodek(kafel(p, 'Granie').locator('.wsz-mini')), null, 600); await p.screenshot({ path: OUT + '/8-telefon-menu.png' });
  ok('T3. przytrzymany otwiera menu', await p.locator('.jk-menu .mi').filter({ hasText: 'Zamknij pulpit' }).count() === 1 && await otw(p) === 1);
  await p.locator('.jk-menu .mi').filter({ hasText: 'Przejdź tutaj' }).tap(); await p.waitForTimeout(700); let q = await stan(p);
  ok('T4. „Przejdź tutaj” przechodzi', await otw(p) === 0 && q.n[q.id.indexOf(q.cur)] === 'Granie');
  await p.locator('.jk-spacebtn').tap(); await p.waitForTimeout(400); await p.locator('.jk-menu .mi').filter({ hasText: 'Wszystkie pulpity' }).first().tap(); await p.waitForTimeout(700); await kafel(p, 'Przegląd').locator('.wsz-mini').tap(); await p.waitForTimeout(700); q = await stan(p);
  ok('T5. dotknięcie obrazka przechodzi', await otw(p) === 0 && q.n[q.id.indexOf(q.cur)] === 'Przegląd');
  ok('E. bez błędów na stronie', !bledy.length, J(bledy));
  console.log(`${tak}/${razem}`); await b.close(); process.exit(tak === razem ? 0 : 1);
})();
