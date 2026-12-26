// Start: rodziny z jego ręki (24 XII 2026). Zaznacza kilka kafli, prawy klik → „Nowa rodzina…”, pisze nazwę; rodzina stoi w mozaice i w stanie stałym, zostaje po
// odświeżeniu, Ctrl+Z ją zabiera, a „Wróć do swojej” oddaje każdy projekt jego rodzinie. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H, OUT] = [process.argv[2], +(process.argv[3] || 1500), +(process.argv[4] || 900), process.argv[5]];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), bledy = [], ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); p.on('pageerror', e => bledy.push(e.message));
  const wejdz = async () => { await p.waitForSelector('.prz-k', { timeout: 30000 }); for (let i = 0, a = '', n = 0; i < 40 && n < 4; i++) { const t = await p.evaluate(() => { const A = [...window.__PRZESTRZEN.values()][0]; return JSON.stringify(Object.values(A.cele()).map(r => [r.x, r.y, r.w].map(Math.round))); }); n = t === a ? n + 1 : 0; a = t; await p.waitForTimeout(400); } };
  await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await wejdz();
  await p.evaluate(() => [...document.querySelectorAll('section.win')].find(e => e.querySelector('.prz')).querySelector('.whead').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))); await p.waitForTimeout(1500);
  const st = () => p.evaluate(() => { const A = [...window.__PRZESTRZEN.values()][0], S = document.querySelector('.prz-scena').getBoundingClientRect(), n = A.nazwy(), c = A.ciekly(), kaf = {}; for (const [id, r] of Object.entries(A.pokazane())) kaf[n[id]] = [S.x + r.x, S.y + r.y, r.w, r.h].map(Math.round);
    return { kaf, rodziny: Object.fromEntries(c.dzielnice.map(D => [D.nazwa, D.czlonkowie.map(i => n[i]).sort()])), nazwy: [...document.querySelectorAll('.prz-dz .prz-dz-n, .prz-rama .prz-dz-n')].filter(e => e.offsetWidth && +getComputedStyle(e.parentElement).opacity > 0.5).map(e => e.textContent), regula: { rodziny: A.regula.rodziny || null, nazwy: A.regula.nazwy || null }, t: A.t }; });
  const srodek = (r, y = 0.75) => [r[0] + r[2] / 2, r[1] + r[3] * y];
  const menu = () => p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText.replace(/\s+/g, ' ') : ''; });
  const wybierz = async (tx) => { await p.locator('.jk-menu .mi', { hasText: tx }).first().click(); await p.waitForTimeout(400); };
  const s0 = await st(), rodz = Object.entries(s0.rodziny).filter(([n, c]) => c.length >= 2 && n !== 'drobne');
  const [f1, f2] = rodz, A1 = f1[1][0], B1 = f2[1][0], B2 = f2[1][1];
  ok('A0 mozaika z rodzinami', rodz.length >= 2 && s0.t === 1, JSON.stringify(Object.keys(s0.rodziny)));
  await p.mouse.click(...srodek(s0.kaf[A1])); await p.keyboard.down('Shift'); await p.mouse.click(...srodek(s0.kaf[B1])); await p.keyboard.up('Shift'); await p.waitForTimeout(400);
  const s0b = await st();
  await p.mouse.click(...srodek(s0b.kaf[B1]), { button: 'right' }); await p.waitForTimeout(400);
  ok('A1 prawy klik w zaznaczonym kaflu mówi o rodzinie zaznaczonych', /Rodzina zaznaczonych \(2\)/.test(await menu()), (await menu()).slice(0, 200));
  await wybierz('Rodzina zaznaczonych'); const m1 = await menu();
  ok('A2 dalej stoją: nowa rodzina i te, które są', /Nowa rodzina…/.test(m1) && m1.includes(f1[0]) && m1.includes(f2[0]), m1.slice(0, 200));
  await wybierz('Nowa rodzina…'); await p.keyboard.type('Moje dwa światy'); await p.keyboard.press('Enter'); await p.waitForTimeout(1300);
  const s1 = await st(); if (OUT) await p.screenshot({ path: OUT });
  ok('B1 stoi nowa rodzina z jego nazwą i dokładnie tymi dwoma', JSON.stringify(s1.rodziny['Moje dwa światy']) === JSON.stringify([A1, B1].sort()) && s1.nazwy.some(n => /Moje dwa/.test(n)), JSON.stringify([s1.rodziny['Moje dwa światy'], s1.nazwy]));
  ok('B2 nikt nie zginął i nikt inny nie zmienił rodziny', Object.keys(s1.kaf).length === Object.keys(s0.kaf).length && Object.entries(s0.rodziny).every(([n, c]) => JSON.stringify((s1.rodziny[n] || []).filter(x => ![A1, B1].includes(x))) === JSON.stringify(c.filter(x => ![A1, B1].includes(x)))), JSON.stringify(Object.fromEntries(Object.entries(s1.rodziny).map(([n, c]) => [n, c.length]))));
  // stan stały: ta sama rodzina
  await p.mouse.move(...srodek(s1.kaf[B2])); await p.keyboard.press('k'); await p.waitForTimeout(1800);
  const s2 = await st(); if (OUT) await p.screenshot({ path: OUT.replace(/\.png$/, '-staly.png') });
  ok('C1 K: w stanie stałym ta sama rodzina ma swoje pole i nazwę', s2.t === 0 && s2.nazwy.some(n => /Moje dwa/.test(n)), JSON.stringify(s2.nazwy));
  await p.keyboard.press('k'); await p.waitForTimeout(1800);
  // zmiana nazwy z menu nazwy rodziny
  const napis = async (re) => p.evaluate((re) => { const e = [...document.querySelectorAll('.prz-dz')].find(x => x.offsetWidth && new RegExp(re).test(x.textContent)); const r = e.getBoundingClientRect(); return [r.x + 20, r.y + r.height / 2]; }, re);
  await p.mouse.click(...await napis('Moje dwa'), { button: 'right' }); await p.waitForTimeout(400); const m3 = await menu();
  ok('D1 prawy klik na nazwie rodziny: zmiana nazwy i rozwiązanie', /Zmień nazwę rodziny…/.test(m3) && /Rozwiąż tę rodzinę/.test(m3), m3.slice(0, 220));
  await wybierz('Zmień nazwę rodziny…'); await p.keyboard.press('Control+a'); await p.keyboard.type('Razem'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000);
  const s3 = await st(); ok('D2 nowa nazwa stoi, skład ten sam', JSON.stringify(s3.rodziny.Razem) === JSON.stringify([A1, B1].sort()) && !s3.rodziny['Moje dwa światy'], JSON.stringify(Object.keys(s3.rodziny)));
  await p.waitForTimeout(1500); await p.reload({ waitUntil: 'load' }); await wejdz(); const s4 = await st();
  ok('E1 po odświeżeniu rodzina stoi', JSON.stringify(s4.rodziny.Razem) === JSON.stringify([A1, B1].sort()), JSON.stringify(Object.keys(s4.rodziny)));
  // gość po odświeżeniu cofa swoje ruchy naraz (jego układ nie ma wersji w domu); właściciel cofa zapis po zapisie
  await p.mouse.move(...srodek(s4.kaf[B2])); await p.keyboard.press('Control+z'); await p.waitForTimeout(1400); const s5 = await st();
  ok('E2 Ctrl+Z po odświeżeniu oddaje stare rodziny', !s5.rodziny.Razem && JSON.stringify(s5.rodziny[f1[0]]) === JSON.stringify(f1[1]) && JSON.stringify(s5.rodziny[f2[0]]) === JSON.stringify(f2[1]), JSON.stringify([s5.regula, Object.keys(s5.rodziny)]));
  // jeden projekt do istniejącej rodziny i z powrotem
  const s6 = await st(); await p.mouse.click(...srodek(s6.kaf[A1]), { button: 'right' }); await p.waitForTimeout(400); await wybierz('Rodzina: ' + f1[0]); await wybierz(f2[0]); await p.waitForTimeout(1000); const s7 = await st();
  ok('F1 jeden projekt przeniesiony do rodziny, która jest', (s7.rodziny[f2[0]] || []).includes(A1), JSON.stringify(s7.rodziny[f2[0]]));
  await p.mouse.click(...srodek(s7.kaf[A1]), { button: 'right' }); await p.waitForTimeout(400); await wybierz('Rodzina: ' + f2[0]); const m7 = await menu(); await wybierz('Wróć do swojej'); await p.waitForTimeout(1000); const s8 = await st();
  ok('F2 „Wróć do swojej” mówi dokąd i oddaje go', m7.includes('Wróć do swojej: ' + f1[0]) && (s8.rodziny[f1[0]] || []).includes(A1) && !s8.regula.rodziny, JSON.stringify([m7.slice(-60), s8.regula]));
  // G: kafel niesiony ręką na nazwę cudzej rodziny idzie do niej (24 XII: wracał bez słowa, a w „Co nowego” stało już, że przechodzi)
  { const g0 = await st(), z = srodek(g0.kaf[A1]), na = await napis('^' + f2[0]); await p.mouse.move(z[0], z[1] + 4); await p.mouse.down(); for (let i = 1; i <= 14; i++) { await p.mouse.move(z[0] + (na[0] - z[0]) * i / 14, z[1] + (na[1] - z[1]) * i / 14); await p.waitForTimeout(25); } await p.waitForTimeout(500); if (OUT) await p.screenshot({ path: OUT.replace(/\.png$/, '-na-nazwe.png') });
    const pod = await p.evaluate(() => { const c = document.querySelector('.prz-cien'); const q = c && !c.hidden ? c.getBoundingClientRect() : null; return q ? [q.x + q.width / 2, q.y + q.height / 2] : null; }); await p.mouse.up(); await p.waitForTimeout(1300); const g1 = await st(), tu = g1.kaf[A1] ? srodek(g1.kaf[A1], 0.5) : [0, 0];
    ok('G1 kafel puszczony na nazwę rodziny jest w niej, a reszta w swoich', (g1.rodziny[f2[0]] || []).includes(A1) && Object.keys(g1.kaf).length === Object.keys(g0.kaf).length, JSON.stringify(g1.rodziny[f2[0]]));
    ok('G2 cień pokazał właśnie to miejsce', !!pod && Math.hypot(pod[0] - tu[0], pod[1] - tu[1]) < 14, JSON.stringify([pod, tu].map(x => x && x.map(Math.round))));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(1200); const g2 = await st(); ok('G3 Ctrl+Z oddaje go swojej rodzinie', (g2.rodziny[f1[0]] || []).includes(A1), JSON.stringify(g2.rodziny[f1[0]])); }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})().catch(e => { console.error(String(e).slice(0, 900)); process.exit(1); });
