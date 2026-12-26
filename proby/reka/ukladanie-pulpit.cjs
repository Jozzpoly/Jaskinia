// Układanie na pulpicie (25 XII 2026). Prawdziwą myszą i klawiaturą: ramka z jego ręki (R), „Ułóż według”, rozsuwanie i siatka (U), wielkość ikon (W),
// klawiatura i schowek (K), prowadnice i równe odstępy (P), menu (M), telefon (T). Każdy ruch cofa jedno Ctrl+Z, a odświeżenie strony niczego nie gubi.
// node ukladanie-pulpit.cjs <adres domu> <folder na zrzuty>; NODE_PATH do Playwrighta; świeży dom (npm run dom -- --od-nowa)
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), bledy = [];
  const wejdz = async (o) => { const c = await b.newContext({ colorScheme: 'dark', ...o }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } }); await c.route((u) => !u.href.startsWith(BAZA), (r) => r.abort()); const p = await c.newPage(); p.on('pageerror', (e) => bledy.push(e.message.slice(0, 200)));
    await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await gotowe(p); return p; };
  const gotowe = async (p) => { await p.waitForFunction(() => { const a = [...(window.__PRZESTRZEN || new Map()).values()].at(-1); return a && a.okno.w > 0 && document.querySelector('.prz-scena'); }, null, { timeout: 30000 }); await p.waitForTimeout(2200); };
  const st = (p) => p.evaluate(() => { const a = [...window.__PRZESTRZEN.values()].at(-1), n = a.nazwy(), s = [...document.querySelectorAll('.prz-scena')].find((e) => e.offsetWidth).getBoundingClientRect(), R = (q) => { const b = q.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }, w = a.t === 0 ? a.staly() : {};
    return { t: a.t, s: [s.x, s.y, s.width, s.height], kam: a.kamera(), poz: Object.fromEntries(Object.entries(a.cele()).map(([k, r]) => [n[k] || k, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }])), sw: Object.fromEntries(Object.entries(w).map(([k, r]) => [n[k] || k, { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }])), zazn: a.zaznaczone.map((i) => n[i] || i).sort(), siatka: !!a.regula.siatka, ile: a.rzeczyStartu().length,
      ramy: [...document.querySelectorAll('.prz-mr')].filter((e) => e.offsetWidth).map((e) => ({ n: e.querySelector('.prz-mr-n').textContent, ile: +e.querySelector('.prz-mr-i').textContent, zw: e.classList.contains('zw'), r: R(e), g: R(e.querySelector('.prz-mr-g')) })),
      linie: [...document.querySelectorAll('.prz-linia.prow')].filter((e) => !e.hidden).length, miarki: [...document.querySelectorAll('.prz-miarka')].filter((e) => !e.hidden).length }; });
  const mid = (s, n, fx = 0.5, fy = 0.55) => [s.s[0] + s.poz[n].x + s.poz[n].w * fx, s.s[1] + s.poz[n].y + s.poz[n].h * fy];
  const ciagnij = async (p, a, c, { stop = null, alt = false } = {}) => { await p.mouse.move(...a); await p.mouse.down(); if (alt) await p.keyboard.down('Alt'); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, { steps: 8 }); await p.mouse.move(...c, { steps: 10 }); await p.waitForTimeout(250); const w = stop ? await stop() : null; await p.mouse.up(); if (alt) await p.keyboard.up('Alt'); await p.waitForTimeout(800); return w; };
  const menu = async (p, [x, y], ...teksty) => { await p.mouse.click(x, y, { button: 'right' }); await p.waitForTimeout(400); for (const t of teksty) { await p.locator('.jk-menu .mi, .jk-pop .mi').filter({ hasText: t }).last().click(); await p.waitForTimeout(500); } await p.waitForTimeout(600); };
  const pozycje = async (p, at) => { await p.mouse.click(...at, { button: 'right' }); await p.waitForTimeout(450); const L = (await p.locator('.jk-menu:visible').first().locator('.mi:visible:not(.mi-seg-b)').allInnerTexts()).map((x) => x.split('\n')[0].trim()); await p.keyboard.press('Escape'); await p.waitForTimeout(400); return L; };
  const klaw = async (p, k, ile = 700) => { await p.keyboard.press(k); await p.waitForTimeout(ile); };
  const cofnij = (p) => klaw(p, 'Control+z', 900);
  const nach = (a, c) => a.x < c.x + c.w - 1 && c.x < a.x + a.w - 1 && a.y < c.y + c.h - 1 && c.y < a.y + a.h - 1, pary = (o) => { const L = Object.entries(o); let n = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (nach(L[i][1], L[j][1])) n.push(L[i][0] + '+' + L[j][0]); return n; };
  const tenSam = (x, y) => Object.keys(y.sw).length === Object.keys(x.sw).length && Object.entries(y.sw).every(([k, r]) => x.sw[k] && Math.abs(x.sw[k].x - r.x) <= 1 && Math.abs(x.sw[k].y - r.y) <= 1 && Math.abs(x.sw[k].w - r.w) <= 1 && Math.abs(x.sw[k].h - r.h) <= 1);
  const pulpit = (p) => p.evaluate(() => { const a = [...window.__PRZESTRZEN.values()].at(-1); a.wezUklad(a.zWzoru('ikony'), null, 'pulpit'); });

  const p = await wejdz({ viewport: { width: 1600, height: 900 } }); await pulpit(p); await p.waitForTimeout(1600);
  let s = await st(p); const X = s.s[0], Y = s.s[1], W = s.s[2], H = s.s[3], nazwy = Object.keys(s.poz).sort((a, c) => s.poz[a].x - s.poz[c].x || s.poz[a].y - s.poz[c].y), [A, B, C, D, E] = nazwy;

  // R. ramka
  await p.mouse.click(...mid(s, A)); await p.keyboard.down('Shift'); await p.mouse.click(...mid(s, B)); await p.mouse.click(...mid(s, C)); await p.keyboard.up('Shift'); await p.waitForTimeout(300);
  const s0 = await st(p); await menu(p, mid(s0, B), 'Zrób ramkę z zaznaczonych'); await p.keyboard.type('Na dziś'); await klaw(p, 'Enter'); s = await st(p); await p.screenshot({ path: OUT + '/1-ramka.png' });
  ok('R1. z zaznaczonych robi się ramka i od razu wpisuje nazwę', s.ramy.length === 1 && s.ramy[0].n === 'Na dziś' && s.ramy[0].ile >= 3 && tenSam(s, s0), JSON.stringify([s.ramy, s.zazn]));
  const ile0 = s.ramy[0].ile, nag = (q) => [q.ramy[0].g[0] + 30, q.ramy[0].g[1] + q.ramy[0].g[3] / 2], r1 = s;
  await ciagnij(p, nag(s), [nag(s)[0] + 560, nag(s)[1] + 90]); let q = await st(p); await p.screenshot({ path: OUT + '/2-ramka-przeniesiona.png' });
  ok('R2. chwyt za nazwę niesie ramkę z tym, co w niej leży', Math.abs(q.ramy[0].r[0] - r1.ramy[0].r[0] - 560) < 4 && [A, B, C].every((n) => Math.abs(q.poz[n].x - r1.poz[n].x - 560) < 4 && Math.abs(q.poz[n].y - r1.poz[n].y - 90) < 4) && Math.abs(q.poz[E].x - r1.poz[E].x) < 2, JSON.stringify([q.ramy[0].r, q.poz[A], r1.poz[A]]));
  const r2 = q; await cofnij(p); q = await st(p); ok('R3. jedno Ctrl+Z oddaje ramkę i kafle', tenSam(q, r1) && Math.abs(q.ramy[0].r[0] - r1.ramy[0].r[0]) < 2, JSON.stringify(q.ramy[0].r)); await klaw(p, 'Control+y', 900); q = await st(p); ok('R3b. ponowienie przenosi z powrotem', tenSam(q, r2), JSON.stringify(q.ramy[0].r));
  // wyniesiony przestaje należeć, upuszczony w środku należy
  s = await st(p); await ciagnij(p, mid(s, A), [X + W * 0.8, Y + H * 0.82]); q = await st(p); ok('R4. kafel wyniesiony z ramki przestaje do niej należeć', q.ramy[0].ile === ile0 - 1, JSON.stringify([q.ramy[0].ile, ile0]));
  await ciagnij(p, mid(q, A), [q.ramy[0].r[0] + q.ramy[0].r[2] / 2, q.ramy[0].r[1] + q.ramy[0].r[3] - 20]); let q2 = await st(p); ok('R5. upuszczony w środku należy z powrotem', q2.ramy[0].ile === ile0, JSON.stringify(q2.ramy[0].ile));
  const rg = q2.ramy[0].r; await ciagnij(p, [rg[0] + rg[2] - 2, rg[1] + rg[3] - 2], [rg[0] + rg[2] + 118, rg[1] + rg[3] + 58]); q = await st(p); ok('R6. róg zmienia wielkość ramki, kafle stoją', Math.abs(q.ramy[0].r[2] - rg[2] - 120) < 6 && Math.abs(q.ramy[0].r[3] - rg[3] - 60) < 6 && tenSam(q, q2), JSON.stringify([rg, q.ramy[0].r])); await cofnij(p);
  s = await st(p); await p.mouse.dblclick(...nag(s)); await p.waitForTimeout(400); await p.keyboard.press('Control+a'); await p.keyboard.type('Statek'); await klaw(p, 'Enter'); q = await st(p); ok('R7. dwuklik w nazwę ją zmienia', q.ramy[0].n === 'Statek', q.ramy[0].n);
  await menu(p, nag(q), 'Kolor ramki', 'morska'); q = await st(p); await p.screenshot({ path: OUT + '/3-barwa.png' });
  const przedZw = q, kto = Object.keys(q.poz).length; await p.locator('.prz-mr-z').first().click(); await p.waitForTimeout(900); q = await st(p); await p.screenshot({ path: OUT + '/4-zwinieta.png' });
  ok('R8. „Zwiń” zostawia pasek z nazwą i liczbą, kafle z ramki chowają się', q.ramy[0].zw && q.ramy[0].ile === ile0 && q.ramy[0].r[3] <= 42 && Object.keys(q.poz).length === kto - ile0, JSON.stringify([q.ramy[0], kto, Object.keys(q.poz).length]));
  await p.reload({ waitUntil: 'load' }); await gotowe(p); q = await st(p); ok('R9. po odświeżeniu ramka jest zwinięta, z nazwą', q.ramy.length === 1 && q.ramy[0].zw && q.ramy[0].n === 'Statek' && q.ramy[0].ile === ile0, JSON.stringify(q.ramy));
  await p.mouse.click(...nag(q)); await p.waitForTimeout(900); q = await st(p); ok('R10. klik w pasek rozwija i kafle wracają na swoje miejsca', !q.ramy[0].zw && tenSam(q, przedZw), JSON.stringify(q.ramy));
  await p.mouse.click(...nag(q)); await p.waitForTimeout(300); const przedRoz = await st(p); await klaw(p, 'Delete'); q = await st(p); ok('R11. Delete na ramce ją rozwiązuje, kafle zostają', !q.ramy.length && tenSam(q, przedRoz), JSON.stringify(q.ramy)); await cofnij(p); q = await st(p); ok('R12. Ctrl+Z oddaje ramkę', q.ramy.length === 1 && q.ramy[0].n === 'Statek', JSON.stringify(q.ramy));
  const pusteX = X + W * 0.55, pusteY = Y + H * 0.62; await p.mouse.move(pusteX, pusteY); await p.mouse.down({ button: 'right' }); await p.mouse.move(pusteX + 150, pusteY + 90, { steps: 6 }); await p.mouse.move(pusteX + 300, pusteY + 170, { steps: 6 }); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(600); await p.keyboard.type('Pusta'); await klaw(p, 'Enter'); q = await st(p);
  ok('R13. prawym po pustym rozciąga się pusta ramka, a menu nie wyskakuje', q.ramy.length === 2 && q.ramy.some((r) => r.n === 'Pusta' && Math.abs(r.r[2] - 300) < 5 && Math.abs(r.r[3] - 170) < 5) && !(await p.locator('.jk-menu:visible').count()), JSON.stringify(q.ramy.map((r) => [r.n, r.r]))); await p.screenshot({ path: OUT + '/5-dwie.png' }); await cofnij(p); await cofnij(p);

  // M. menu
  await pulpit(p); await p.waitForTimeout(1600); s = await st(p); const puste = [X + W * 0.7, Y + H * 0.3];
  const m1 = await pozycje(p, puste); ok('M1. menu pustego pulpitu: 7–9 pozycji, stała kolejność', m1.length >= 7 && m1.length <= 9 && (await pozycje(p, puste)).join() === m1.join(), JSON.stringify(m1));
  const m2 = await pozycje(p, mid(s, D)); ok('M2. menu kafla: najwyżej 9 pozycji', m2.length >= 5 && m2.length <= 9, JSON.stringify(m2));
  await p.mouse.click(...puste, { button: 'right' }); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/6-menu.png' }); await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // U. ułóż, rozsuń, siatka
  await ciagnij(p, mid(s, A), [X + W * 0.75, Y + H * 0.7]); s = await st(p); const u0 = s;
  await menu(p, puste, 'Ułóż…', 'Według nazwy'); s = await st(p); await p.screenshot({ path: OUT + '/7-wg-nazwy.png' });
  const wgN = Object.keys(s.sw).sort((a, c) => s.sw[a].x - s.sw[c].x || s.sw[a].y - s.sw[c].y), ab = [...wgN].sort((a, c) => a.localeCompare(c, 'pl'));
  ok('U1. „Według nazwy”: kolumnami od A do Z, nic na niczym', wgN.join() === ab.join() && !pary(s.sw).length, JSON.stringify([wgN.slice(0, 5), pary(s.sw).slice(0, 3)])); await cofnij(p); q = await st(p); ok('U2. jedno Ctrl+Z oddaje poprzednie miejsca', tenSam(q, u0));
  await ciagnij(p, mid(q, B), mid(q, C, 0.7, 0.75), { alt: true }); const u1 = await st(p), na0 = pary(u1.sw); await menu(p, puste, 'Ułóż…', 'Rozsuń nachodzące'); s = await st(p);
  const ruszone = Object.keys(s.sw).filter((n) => Math.abs(s.sw[n].x - u1.sw[n].x) + Math.abs(s.sw[n].y - u1.sw[n].y) > 2);
  ok('U3. „Rozsuń nachodzące” rusza tylko te, które na siebie wchodziły', na0.length >= 1 && !pary(s.sw).length && ruszone.length >= 1 && ruszone.every((n) => na0.join().includes(n)), JSON.stringify([na0, ruszone])); await cofnij(p); q = await st(p); ok('U4. i cofa się jednym Ctrl+Z', tenSam(q, u1));
  await menu(p, puste, 'Ułóż…', 'Przyciągaj do siatki'); s = await st(p); await ciagnij(p, mid(s, A), [X + W * 0.62 + 7, Y + H * 0.44 + 5]); q = await st(p);
  ok('U5. z siatką puszczony kafel siada w kratce', q.siatka && q.sw[A].x % 24 === 0 && q.sw[A].y % 24 === 0, JSON.stringify([q.sw[A]])); await cofnij(p); q = await st(p); ok('U6. Ctrl+Z oddaje miejsce', tenSam(q, s)); await menu(p, puste, 'Ułóż…', 'Przyciągaj do siatki'); ok('U7. ten sam przełącznik ją wyłącza', !(await st(p)).siatka);

  // W. wielkość ikon
  s = await st(p); await menu(p, puste, 'Wielkość ikon', 'Duże'); q = await st(p); await p.screenshot({ path: OUT + '/8-duze.png' });
  ok('W1. „Duże” powiększa wszystkie ikony, bez nachodzenia', Object.values(q.sw).every((r) => r.w === 236 && r.h === 180) && !pary(q.sw).length, JSON.stringify([Object.values(q.sw)[0], pary(q.sw).slice(0, 3)])); await cofnij(p); q = await st(p); ok('W2. jedno Ctrl+Z', tenSam(q, s));
  await p.mouse.click(...mid(q, A)); await p.keyboard.down('Shift'); await p.mouse.click(...mid(q, B)); await p.keyboard.up('Shift'); await p.waitForTimeout(300); s = await st(p); await p.mouse.move(...mid(s, A)); await p.keyboard.down('Control'); for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(120); } await p.keyboard.up('Control'); await p.waitForTimeout(900); q = await st(p);
  ok('W3. Ctrl + kółko nad zaznaczonymi powiększa je, resztę zostawia', q.sw[A].w > s.sw[A].w * 1.2 && q.sw[B].w > s.sw[B].w * 1.2 && q.sw[E].w === s.sw[E].w && Math.abs(q.kam.k - s.kam.k) < 0.001, JSON.stringify([s.sw[A].w, q.sw[A].w, q.kam.k])); await cofnij(p); q = await st(p); ok('W4. cała seria kółka cofa się jednym Ctrl+Z', tenSam(q, s), JSON.stringify([q.sw[A].w, s.sw[A].w]));
  await p.mouse.move(...puste); await p.keyboard.down('Control'); await p.mouse.wheel(0, -100); await p.keyboard.up('Control'); await p.waitForTimeout(700); const k1 = await st(p); ok('W5. nad pustym Ctrl + kółko przybliża jak dotąd', k1.kam.k > q.kam.k * 1.03 && tenSam(k1, q), JSON.stringify([q.kam.k, k1.kam.k])); await klaw(p, 'Home', 900);

  // K. klawiatura
  await pulpit(p); await p.waitForTimeout(1600);
  await p.mouse.click(...puste); await p.waitForTimeout(300); s = await st(p);
  await p.mouse.click(...mid(s, A)); await p.waitForTimeout(300); await klaw(p, 'ArrowRight'); q = await st(p); const prawy = q.zazn[0];
  ok('K1. strzałka idzie do sąsiada i go zaznacza, nic się nie rusza', q.zazn.length === 1 && q.sw[prawy].x > q.sw[A].x && Math.abs(q.sw[prawy].y - q.sw[A].y) < 40 && tenSam(q, s), JSON.stringify([A, q.zazn]));
  await klaw(p, 'Shift+ArrowDown'); q = await st(p); ok('K2. Shift + strzałka dokłada', q.zazn.length === 2 && q.zazn.includes(prawy), JSON.stringify(q.zazn));
  const k2 = q; await klaw(p, 'Control+ArrowRight', 150); await klaw(p, 'Control+ArrowRight', 150); await klaw(p, 'Control+Shift+ArrowRight', 900); q = await st(p); ok('K3. Ctrl + strzałka przesuwa zaznaczone, z Shiftem szybciej', k2.zazn.every((n) => q.sw[n].x === k2.sw[n].x + 12), JSON.stringify(k2.zazn.map((n) => [k2.sw[n].x, q.sw[n].x])));
  await cofnij(p); q = await st(p); ok('K4. seria strzałek to jedno Ctrl+Z', tenSam(q, k2), JSON.stringify(q.zazn));
  await p.mouse.click(...puste); await klaw(p, 'ArrowRight'); await p.keyboard.type('glo', { delay: 60 }); await p.waitForTimeout(700); q = await st(p); ok('K5. po strzałce pisanie liter skacze do nazwy', q.zazn.join() === 'Gloopipelago' && q.t === 0, JSON.stringify(q.zazn));
  await klaw(p, 'Escape'); await klaw(p, 'a'); q = await st(p); ok('K6. po Esc litery są znowu skrótami (A zaznacza wszystko)', q.zazn.length === Object.keys(q.sw).length, String(q.zazn.length));
  await p.mouse.click(...puste); await klaw(p, 'Control+a'); q = await st(p); ok('K7. Ctrl+A', q.zazn.length === Object.keys(q.sw).length);
  await p.mouse.click(...puste); await klaw(p, 'ArrowRight'); await p.keyboard.type('glo'); await p.waitForTimeout(400); const okien = await p.evaluate(() => document.querySelectorAll('section.win').length); await klaw(p, 'Enter', 1300); const po = await p.evaluate(() => [...document.querySelectorAll('section.win')].filter((e) => e.offsetWidth && /Gloopipelago/.test(e.innerText)).length); ok('K8. Enter otwiera to, na czym stoi', po >= 1, JSON.stringify([okien, po])); await klaw(p, 'Escape', 900);
  // schowek i dwa pulpity
  await pulpit(p); await p.waitForTimeout(1500); s = await st(p); await p.evaluate(([x, y]) => [...window.__PRZESTRZEN.values()].at(-1).poloz({ r: 'notatka', tekst: 'Plan na dziś' }, { x, y }), [X + W * 0.6, Y + H * 0.3]); await p.waitForTimeout(900);
  s = await st(p); await p.mouse.click(...mid(s, 'Plan na dziś', 0.5, 0.8)); await p.waitForTimeout(300); await klaw(p, 'Control+d', 900); q = await st(p); 
  ok('K9. Ctrl+D powiela karteczkę obok', q.ile === s.ile + 1, JSON.stringify([s.ile, q.ile])); await cofnij(p); q = await st(p); ok('K10. jedno Ctrl+Z', tenSam(q, s));
  await p.mouse.click(...mid(q, 'Plan na dziś', 0.5, 0.8)); await klaw(p, 'Control+c', 500); await p.mouse.move(X + W * 0.8, Y + H * 0.6); await klaw(p, 'Control+v', 1000); q = await st(p); ok('K11. Ctrl+C, Ctrl+V kładzie kopię pod kursorem', q.ile === s.ile + 1, JSON.stringify([s.ile, q.ile])); await cofnij(p);
  s = await st(p); await p.mouse.click(...mid(s, 'Plan na dziś', 0.5, 0.8)); await klaw(p, 'Control+x', 900); q = await st(p); ok('K12. Ctrl+X zdejmuje', !q.sw['Plan na dziś'], Object.keys(q.sw).length);
  await p.evaluate(() => { const a = [...window.__PRZESTRZEN.values()].at(-1); a.wezUklad(a.zWzoru('pusty'), null, 'drugi pulpit'); }); await p.waitForTimeout(1500); await p.mouse.click(...puste); await p.mouse.move(X + 300, Y + 300); await klaw(p, 'Control+v', 1100); q = await st(p); await p.screenshot({ path: OUT + '/9-drugi-pulpit.png' }); ok('K13. Ctrl+V na drugim pulpicie kładzie tę samą karteczkę', Object.keys(q.sw).join() === 'Plan na dziś', JSON.stringify(Object.keys(q.sw)));
  await klaw(p, 'F2', 500); const pisze = await p.locator('.prz-kar-t').count(); await klaw(p, 'Escape', 400); await klaw(p, 'Delete', 800); q = await st(p); ok('K14. F2 otwiera pisanie, Delete zdejmuje', pisze === 1 && !Object.keys(q.sw).length, JSON.stringify([pisze, Object.keys(q.sw)]));

  // P. prowadnice
  await p.evaluate(([x, y]) => { const a = [...window.__PRZESTRZEN.values()].at(-1); for (const [n, dx, dy] of [['raz', 0, 0], ['dwa', 180, 0], ['trzy', 520, 220]]) a.poloz({ r: 'link', url: 'https://example.org/' + n, moja: n }, { x: x + dx, y: y + dy }); }, [X + 200, Y + 200]); await p.waitForTimeout(1200); await p.mouse.click(X + W - 80, Y + H - 120);
  s = await st(p); const cel = [X + 200 + 360 + 4, Y + 200 + 3], w1 = await ciagnij(p, mid(s, 'trzy', 0.5, 0.5), [cel[0], cel[1] + s.poz.trzy.h * 0.0], { stop: async () => { const z = await st(p); await p.screenshot({ path: OUT + '/10-prowadnice.png' }); return z; } }); q = await st(p);
  const luka = (z, a, c) => z.sw[c].x - (z.sw[a].x + z.sw[a].w);
  ok('P1. trzeci w rzędzie staje w tym samym odstępie co dwa pierwsze, z miarkami', w1.linie >= 1 && w1.miarki >= 2 && q.sw.trzy.y === q.sw.raz.y && Math.abs(luka(q, 'dwa', 'trzy') - luka(q, 'raz', 'dwa')) <= 1, JSON.stringify([w1.linie, w1.miarki, luka(q, 'raz', 'dwa'), luka(q, 'dwa', 'trzy')])); await cofnij(p);
  s = await st(p); const w2 = await ciagnij(p, mid(s, 'trzy', 0.5, 0.5), cel, { alt: true, stop: () => st(p) }); q = await st(p); ok('P2. z Alt nic nie przyciąga', !w2.linie && !w2.miarki && Math.abs(q.s[0] + q.poz.trzy.x + q.poz.trzy.w / 2 - cel[0]) < 2 && Math.abs(q.s[1] + q.poz.trzy.y + q.poz.trzy.h / 2 - cel[1]) < 2, JSON.stringify([w2.linie, w2.miarki, q.poz.trzy])); await cofnij(p);

  // jasny motyw
  await pulpit(p); await p.waitForTimeout(1500); s = await st(p); await p.mouse.click(...mid(s, A)); await p.keyboard.down('Shift'); await p.mouse.click(...mid(s, B)); await p.keyboard.up('Shift'); await klaw(p, 'Control+g', 900); await p.keyboard.type('Jasna'); await klaw(p, 'Enter'); q = await st(p); ok('R14. Ctrl+G robi ramkę z zaznaczonych', q.ramy.some((r) => r.n === 'Jasna'), JSON.stringify(q.ramy.map((r) => r.n)));
  await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + '/11-jasny.png' }); await p.mouse.click(...puste, { button: 'right' }); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/12-jasny-menu.png' }); await p.keyboard.press('Escape'); await p.waitForTimeout(400);

  // T. telefon
  const t = await wejdz({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await t.evaluate(() => { const a = [...window.__PRZESTRZEN.values()].at(-1); a.wezUklad(a.zWzoru('ikony'), null, 'pulpit'); }); await t.waitForTimeout(1500);
  await t.evaluate(() => { const a = [...window.__PRZESTRZEN.values()].at(-1); a.wezUklad({ regula: a.regula, miejsca: a.miejsca(), grupy: [{ id: 'ramka-tel', rama: { x: 0, y: 0, w: 900, h: 600 }, nazwa: 'tel', zwinieta: true, czlonkowie: Object.keys(a.nazwy()).slice(0, 5) }], t: 0 }, null, 'ramka'); }); await t.waitForTimeout(1500); const tel = await st(t); await t.screenshot({ path: OUT + '/13-telefon.png' });
  ok('T1. na telefonie ramek nie ma i żaden kafel się nie chowa; nic na niczym', !tel.ramy.length && Object.keys(tel.poz).length === await t.evaluate(() => Object.keys([...window.__PRZESTRZEN.values()].at(-1).nazwy()).length) && !pary(tel.poz).length, JSON.stringify([Object.keys(tel.poz).length, tel.ramy]));

  ok('Z. bez błędów na stronie', !bledy.length, JSON.stringify(bledy.slice(0, 3)));
  console.log(tak + '/' + razem); await b.close(); process.exit(tak === razem ? 0 : 1);
})().catch((e) => { console.error(e.message.slice(0, 600)); console.log(tak + '/' + razem + ' (przerwane)'); process.exit(1); });
