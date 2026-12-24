// Jedna ręka (25 XII, pomocnik Opusa czatu). Jozz, 19 XII: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami”; październik: „prubowałem przerzucić przedmioty na scene”.
// Ta sama ręka z półki, listy i Rozmowy: okno, połówka, ikona z Altem, teczka, inna zakładka, pole pisania; Esc odkłada, klik dalej otwiera, telefon po przytrzymaniu.
// node jedna-reka.cjs <adres domu> <folder na zrzuty>; NODE_PATH do Playwrighta; świeży dom
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), bledy = [];
  const wejdz = async (opcje) => { const c = await b.newContext({ viewport: { width: 1918, height: 842 }, colorScheme: 'dark', ...opcje }), p = await c.newPage(); p.on('pageerror', e => bledy.push(e.message.slice(0, 200))); await p.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch {} }); await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await gotowe(p); return p; };
  const gotowe = async p => { await p.waitForFunction(() => { const a = [...(window.__PRZESTRZEN || new Map()).values()].at(-1); return a && a.okno.w > 0 && document.querySelector('.prz-scena'); }, null, { timeout: 30000 }); await p.waitForTimeout(1800); };
  const p = await wejdz();
  const api = fn => p.evaluate(fn), pol = () => api(() => [...window.__PRZESTRZEN.values()].at(-1).rzeczyStartu().filter(r => r.dodane).map(r => ({ n: r.nazwa, d: r.dodane, w: (r.zawartosc || []).map(x => x.nazwa) })));
  const okna = () => api(() => { const J = window.__JASK; return J.L.floats.map(f => ({ id: f.id, typ: J.L.wins[f.id].type, x: +f.x.toFixed(3), y: +f.y.toFixed(3), w: +f.w.toFixed(3), h: +f.h.toFixed(3) })); });
  const duch = () => api(() => { const g = document.querySelector('.jk-reka'); return g ? g.querySelector('.co').textContent + ' | ' + g.querySelector('b').textContent : null; });
  const czysto = () => api(() => !document.querySelector('.jk-reka, .reka-cel, section.win.cel, .jk.dragging'));
  const srodek = async sel => { const q = await p.locator(sel).first().boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  const nies = async (od, doo, { alt, zrzut, pusc = true, esc } = {}) => { await p.mouse.move(...od); await p.mouse.down(); await p.mouse.move(od[0] + 14, od[1] + 9, { steps: 3 }); if (alt) await p.keyboard.down('Alt'); await p.mouse.move(...doo, { steps: 16 }); await p.waitForTimeout(220); const s = await duch(); if (zrzut) await p.screenshot({ path: OUT + '/' + zrzut + '.png' }); if (esc) await p.keyboard.press('Escape'); if (pusc) { await p.mouse.up(); await p.waitForTimeout(800); } if (alt) await p.keyboard.up('Alt'); return s; };
  const scena = await p.locator('.prz-scena').first().boundingBox(), na = (fx, fy) => [scena.x + scena.width * fx, scena.y + scena.height * fy];
  // półka T przy oknie z Kartą
  const karta = await api(() => { const J = window.__JASK, id = Object.keys(J.L.wins).find(i => J.L.wins[i].type === 'karta'); return id; });
  await p.locator(`section.win[data-id="${karta}"] .whead`).hover(); await p.keyboard.press('t'); await p.waitForTimeout(900);
  const zPolki = async nazwa => { const r = p.locator('.pk-r:visible').filter({ has: p.locator('b', { hasText: new RegExp('^' + nazwa + '$') }) }).first(); await r.scrollIntoViewIfNeeded(); const q = await r.boundingBox(); return [q.x + 40, q.y + q.height / 2]; };
  let o0 = await okna(), s = await nies(await zPolki('Statystyki: wszystko'), na(0.45, 0.45), { zrzut: '1-polka-okno' });
  let o1 = await okna(); ok('A1 z półki nad pulpit: duszek mówi „okno tutaj · z Altem ikona”', /okno tutaj · z Altem ikona \| Statystyki/.test(s || ''), s); ok('A2 puszczone staje oknem pod ręką, nic nie zostaje na ekranie', o1.length === o0.length + 1 && await czysto(), JSON.stringify(o1));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600); ok('A3 jedno Ctrl+Z zabiera to okno', (await okna()).length === o0.length);
  s = await nies(await zPolki('Statystyki: wszystko'), [1918 - 6, 440], { zrzut: '2-prawa-polowa' }); o1 = await okna(); const f = o1.at(-1); ok('A4 przy prawej krawędzi mówi „prawa połowa” i tam staje', /prawa połowa/.test(s || '') && f && Math.abs(f.x - 0.5) < 0.01 && Math.abs(f.w - 0.5) < 0.01, JSON.stringify([s, f])); await p.keyboard.press('Control+z'); await p.waitForTimeout(600); ok('A5 i Ctrl+Z', (await okna()).length === o0.length);
  s = await nies(await zPolki('Statystyki: wszystko'), na(0.3, 0.35), { alt: true, zrzut: '3-alt-ikona' }); let l = await pol(); ok('A6 z Altem: ikona na pulpicie, żadnego okna', /ikona na pulpicie/.test(s || '') && l.length === 1 && l[0].d.r === 'okno' && (await okna()).length === o0.length, JSON.stringify([s, l]));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(700); ok('A7 Ctrl+Z zdejmuje ikonę', (await pol()).length === 0, JSON.stringify(await pol()));
  s = await nies(await zPolki('Statystyki: wszystko'), na(0.5, 0.5), { pusc: false }); await p.keyboard.press('Escape'); await p.waitForTimeout(120); const e1 = await duch(); await p.mouse.up(); await p.waitForTimeout(500); ok('A8 Esc odkłada: ani okna, ani ikony', e1 === null && (await okna()).length === o0.length && !(await pol()).length && await czysto(), JSON.stringify([s, e1]));
  await p.mouse.click(...await zPolki('Statystyki: wszystko')); await p.waitForTimeout(800); ok('A9 klik bez ruchu dalej otwiera okno', (await okna()).length === o0.length + 1); await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  await p.locator(`section.win[data-id="${karta}"] .whead`).hover(); await p.keyboard.press('t'); await p.waitForTimeout(500);
  // teczka
  await api(() => [...window.__PRZESTRZEN.values()].at(-1).poloz({ r: 'teczka', n: 'Części', w: [] }, (() => { const q = document.querySelector('.prz-scena').getBoundingClientRect(); return { x: q.x + q.width * 0.62, y: q.y + q.height * 0.5 }; })())); await p.waitForTimeout(1200);
  const tecz = await srodek('.prz-pol[data-ton="teczka"]');
  await api(() => { const J = window.__JASK; J.openWinOfType('spis', { free: true, w: 0.2, h: 0.8, x: 0.79, y: 0.1 }); }); await p.waitForTimeout(1500);
  const wiersz = async (n = 0) => { const q = await p.locator('section.win.float .spis-r:visible').nth(n).boundingBox(); return { od: [q.x + q.width * 0.4, q.y + q.height / 2], nazwa: await p.locator('section.win.float .spis-r:visible').nth(n).evaluate(e => e.closest('[data-repo]').dataset.repo) }; };
  let w = await wiersz(0); s = await nies(w.od, tecz, { zrzut: '4-do-teczki' }); l = await pol(); const T = l.find(x => x.d.r === 'teczka'); ok('B1 projekt z listy do teczki „Części”', /do teczki „Części”/.test(s || '') && T && T.w.length === 1, JSON.stringify([s, T]));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(800); l = await pol(); ok('B2 Ctrl+Z wyjmuje z teczki jednym ruchem', l.find(x => x.d.r === 'teczka').w.length === 0, JSON.stringify(l));
  w = await wiersz(1); const ile = (await pol()).length; s = await nies(w.od, na(0.2, 0.8), { zrzut: '5-projekt-na-pulpit' }); l = await pol(); ok('B3 projekt z listy na pulpit: skrót, projekt na liście zostaje', /ikona na pulpicie/.test(s || '') && l.length === ile + 1 && l.some(x => x.d.r === 'link' && x.d.url.includes('#repo~' + w.nazwa)) && await p.locator('section.win.float .spis-r:visible').count() > 2, JSON.stringify([s, l.map(x => x.d)]));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(700); ok('B4 Ctrl+Z', (await pol()).length === ile);
  // klik w wiersz
  const sel0 = await api(() => window.__JASK.store.sel); w = await wiersz(2); await p.mouse.click(...w.od); await p.waitForTimeout(500); ok('B5 zwykły klik w wiersz dalej zaznacza', (await api(() => window.__JASK.store.sel)) === w.nazwa, sel0 + ' → ' + await api(() => window.__JASK.store.sel));
  // inna zakładka: z „Przeglądu” na „Start”
  await api(() => window.__JASK.setSpace('przeglad')); await p.waitForTimeout(1500);
  await api(() => { window.__JASK.openWinOfType('spis', { free: true, w: 0.22, h: 0.8, x: 0.05, y: 0.1 }); }); await p.waitForTimeout(1500);
  w = await wiersz(3); const zak = await srodek('.jk-tab[data-sp="start"]');
  await p.mouse.move(...w.od); await p.mouse.down(); await p.mouse.move(w.od[0] + 14, w.od[1] + 8, { steps: 3 }); await p.mouse.move(...zak, { steps: 14 }); s = await duch(); await p.screenshot({ path: OUT + '/6-nad-zakladka.png' }); await p.waitForTimeout(900);
  const cur = await api(() => window.__JASK.store.cur); await p.mouse.move(scena.x + 500, scena.y + 600, { steps: 10 }); await p.waitForTimeout(300); const s2 = await duch(); await p.screenshot({ path: OUT + '/7-po-przelaczeniu.png' }); await p.mouse.up(); await p.waitForTimeout(900); l = await pol();
  ok('C1 nad nagłówkiem mówi, co będzie, po zatrzymaniu przełącza i ręka niesie dalej', /zatrzymaj: przejdziesz · puść: ikona na „Start”/.test(s || '') && cur === 'start' && !!s2, JSON.stringify([s, cur, s2])); ok('C2 puszczone na pulpicie „Startu” leży tam', l.some(x => x.d.r === 'link' && x.d.url.includes('#repo~' + w.nazwa)), JSON.stringify(l.map(x => x.n)));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(700); ok('C3 Ctrl+Z', !(await pol()).some(x => x.d.r === 'link'), JSON.stringify((await pol()).map(x => x.n)));
  await api(() => window.__JASK.setSpace('przeglad')); await p.waitForTimeout(1500); w = await wiersz(4); await p.mouse.move(...w.od); await p.mouse.down(); await p.mouse.move(w.od[0] + 14, w.od[1] + 8, { steps: 3 }); await p.mouse.move(...await srodek('.jk-tab[data-sp="start"]'), { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(2500); l = await pol();
  ok('C4 puszczone od razu na nagłówku też kładzie ikonę na tamtym pulpicie', (await api(() => window.__JASK.store.cur)) === 'start' && l.some(x => x.d.url && x.d.url.includes('#repo~' + w.nazwa)), JSON.stringify(l.map(x => x.n)));
  // Rozmowa: słowo na pulpit, rzecz w pole pisania
  await api(() => { const J = window.__JASK; J.openWinOfType('rozmowa', { free: true, w: 0.34, h: 0.8, x: 0.62, y: 0.1 }); }); await p.waitForTimeout(2000);
  const R = 'section.win.float[data-type="rozmowa"], section.win.float'; const pole = p.locator('textarea.rz-in:visible').first(); await pole.click(); await p.keyboard.type('Pierwsze słowo do próby ręki'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500); await p.keyboard.press('Tab');
  const uchwyt = await p.locator('.rz-gr > .rz-av:visible, .rz-kto small:visible').last(); const u = await uchwyt.boundingBox(); ok('D0 w Rozmowie jest słowo z uchwytem', !!u, JSON.stringify(u));
  s = await nies([u.x + u.width / 2, u.y + u.height / 2], na(0.25, 0.6), { zrzut: '8-slowo-na-pulpit' }); l = await pol(); ok('D1 słowo z Rozmowy na pulpit', /ikona na pulpicie/.test(s || '') && l.some(x => x.d.k === 'slowo'), JSON.stringify([s, l.map(x => x.d)]));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(700);
  await api(() => { const J = window.__JASK; J.commit('próba: spis na lewo', () => { for (const f of [...J.L.floats]) if (J.L.wins[f.id].type === 'spis') { f.x = 0.02; } }); }); await p.waitForTimeout(600);
  w = await wiersz(0); const q = await pole.boundingBox(); s = await nies(w.od, [q.x + q.width / 2, q.y + q.height / 2], { zrzut: '9-w-pole', pusc: false }); await p.screenshot({ path: OUT + '/9-w-pole.png' }); await p.mouse.up(); await p.waitForTimeout(600);
  const v = await pole.inputValue(); ok('D2 rzecz w pole pisania wstawia link', /wstawi link/.test(s || '') && v.includes('#repo~' + w.nazwa), JSON.stringify([s, v])); await p.keyboard.press('Control+z'); await p.waitForTimeout(300); ok('D3 Ctrl+Z w polu go zabiera', (await pole.inputValue()) === '', await pole.inputValue());
  // Ctrl+K: wiersz listy w ręce
  await api(() => { const J = window.__JASK; J.commit('próba: bez okien nad pulpitem', () => { for (const f of [...J.L.floats]) delete J.L.wins[f.id]; J.L.floats = []; }); }); await p.waitForTimeout(500);
  await p.mouse.click(...na(0.9, 0.95)); await p.keyboard.press('Control+k'); await p.waitForTimeout(700); await p.keyboard.type('Statystyki'); await p.waitForTimeout(500);
  const mi = await p.locator('.jk-menu.skocz .mi:visible').filter({ hasText: 'wszystko' }).first().boundingBox(); o0 = await okna(); s = await nies([mi.x + 60, mi.y + mi.height / 2], na(0.7, 0.5), { zrzut: '10-skocz' }); ok('E1 wiersz „Skocz” (Ctrl+K) wyciągnięty staje oknem pod ręką, lista znika', /okno tutaj/.test(s || '') && (await okna()).length === o0.length + 1 && !(await p.locator('.jk-menu.skocz').count()), JSON.stringify([s, await okna()]));
  // prawy przycisk odkłada
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500); await api(() => { window.__JASK.openWinOfType('spis', { free: true, w: 0.2, h: 0.8, x: 0.79, y: 0.1 }); }); await p.waitForTimeout(1200); w = await wiersz(1); const n0 = (await pol()).length;
  await p.mouse.move(...w.od); await p.mouse.down(); await p.mouse.move(...na(0.4, 0.4), { steps: 12 }); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(150); const e2 = await duch(); await p.mouse.up({ button: 'right' }); await p.mouse.up(); await p.waitForTimeout(500); ok('E2 drugi przycisk odkłada', e2 === null && (await pol()).length === n0 && await czysto() && !(await p.locator('.jk-menu:visible').count()), JSON.stringify([e2]));
  // to samo bez niesienia: trzy pozycje w menu rzeczy
  w = await wiersz(2); await p.mouse.click(...w.od, { button: 'right' }); await p.waitForTimeout(500); const poz = await p.locator('.jk-menu .mi-l > span').allInnerTexts(); await p.screenshot({ path: OUT + '/10b-menu.png' });
  ok('G1 menu wiersza ma „Połóż na pulpicie”, „Do teczki…”', poz.includes('Połóż na pulpicie') && poz.includes('Do teczki…') && poz.includes('Karta projektu'), JSON.stringify(poz));
  const n1 = (await pol()).length; await p.locator('.jk-menu .mi').filter({ hasText: 'Połóż na pulpicie' }).click(); await p.waitForTimeout(900); ok('G2 „Połóż na pulpicie” kładzie skrót', (await pol()).length === n1 + 1, JSON.stringify((await pol()).map(x => x.n)));
  w = await wiersz(3); await p.mouse.click(...w.od, { button: 'right' }); await p.waitForTimeout(400); await p.locator('.jk-menu .mi').filter({ hasText: 'Do teczki…' }).click(); await p.waitForTimeout(400); await p.locator('.jk-menu .mi').filter({ hasText: 'Części' }).last().click(); await p.waitForTimeout(900); ok('G3 „Do teczki…” wkłada do „Części”', (await pol()).find(x => x.d.r === 'teczka').w.length === 1, JSON.stringify(await pol()));
  await p.context().close();
  // telefon: przytrzymanie, prawdziwe zdarzenia dotyku
  const t = await wejdz({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), cdp = await t.context().newCDPSession(t), dot = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await t.evaluate(() => { window.__JASK.openWinOfType('spis', { free: true }); }); await t.waitForTimeout(2000);
  const tw = await t.locator('.spis-r:visible').nth(2).boundingBox(), nazwa = await t.locator('.spis-r:visible').nth(2).evaluate(e => e.closest('[data-repo]').dataset.repo), x = tw.x + 90, y = tw.y + tw.height / 2;
  await dot('touchStart', x, y); await t.waitForTimeout(80); for (let i = 1; i <= 6; i++) await dot('touchMove', x, y - i * 30); await dot('touchEnd'); await t.waitForTimeout(600);
  ok('F1 telefon: szybki palec przewija, niczego nie bierze', await t.evaluate(() => !document.querySelector('.jk-reka')));
  await t.waitForTimeout(1200); const { x2, y2, nazwa2 } = await t.evaluate(() => { for (const e of document.querySelectorAll('.spis-r')) { const r = e.getBoundingClientRect(), y = r.y + r.height / 2; if (y > 300 && y < 600 && e.contains(document.elementFromPoint(r.x + 90, y))) return { x2: r.x + 90, y2: y, nazwa2: e.closest('[data-repo]').dataset.repo }; } return {}; });
  await dot('touchStart', x2, y2); await t.waitForTimeout(480); const td = await t.evaluate(() => document.querySelector('.jk-reka .co')?.textContent || null); await t.screenshot({ path: OUT + '/11-telefon-w-rece.png' });
  ok('F2 telefon: przytrzymany wiersz jest w ręce i mówi, co da puszczenie', /menu tej rzeczy/.test(td || ''), td);
  await dot('touchEnd'); await t.waitForTimeout(700); const pozT = await t.locator('.jk-menu .mi-l > span, .jk-sheet .mi-l > span').allInnerTexts(); await t.screenshot({ path: OUT + '/12-telefon-menu.png' });
  ok('F3 telefon: puszczony daje menu z „Połóż na pulpicie” i „Do teczki…”', pozT.includes('Połóż na pulpicie') && pozT.includes('Do teczki…'), JSON.stringify(pozT));
  await t.locator('.mi:visible').filter({ hasText: 'Połóż na pulpicie' }).first().tap(); await t.waitForTimeout(900);
  await t.evaluate(() => window.__JASK.setSpace('start')); await t.waitForTimeout(3000); await t.screenshot({ path: OUT + '/13-telefon-pulpit.png' });
  const tl = await t.evaluate(() => [...window.__PRZESTRZEN.values()].at(-1).rzeczyStartu().filter(r => r.dodane).map(r => r.dodane.url || r.nazwa)); ok('F4 telefon: rzecz leży na pulpicie', tl.some(u => String(u).includes('#repo~' + nazwa2)), JSON.stringify([nazwa2, tl]));
  ok('bez błędów strony', !bledy.length, bledy.join(' | ')); console.log(`${tak}/${razem}`); await b.close(); process.exit(tak === razem ? 0 : 1);
})().catch(e => { console.error('PRZERWANA', String(e && e.stack || e).slice(0, 900)); process.exit(1); });
