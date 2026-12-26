// Ctrl+Z po przeładowaniu strony (24 XII 2026, Opus czatu). Jozz, 16 XI 02:51, o szkicu, w którym cofanie działało także po odświeżeniu: „standardy jakości też są krytycznie ważne […]
// gdy go nie ma to korzystanie z programu długo i krótkoterminowo jest bolesne”. W Jaskini odświeżenie kasowało do dziś całą historię okien.
// A: gość zamyka okno, ciągnie granicę i zamyka drugie; odświeża stronę; trzy razy Ctrl+Z oddaje trzy układy po kolei, a ponawianie działa także po drugim odświeżeniu.
// B: w czasie, gdy karty nie było, układ zmieniła druga karta: jej ruchu Ctrl+Z nie cofa. C: właściciel, układ przychodzi z domu; to samo, i dom dostaje cofnięty.
// D: właściciel niesie kafel na Starcie, potem w tym samym układzie ciągnie granicę okna; po odświeżeniu pierwszy Ctrl+Z oddaje granicę, drugi kafel (z domu).
// G: dwa kafle przeniesione tuż przed odświeżeniem wracają razem, bo dom dostał je jednym zapisem. E: popsuty zapis cofania nie psuje strony. F: strzałka w pasku mówi, co cofnie.
// node cofanie-po-przeladowaniu.cjs <adres domu> [folder na zrzuty]; NODE_PATH do Playwrighta; świeży dom (npm run dom -- --od-nowa)
const { chromium } = require('playwright'); const [BAZA, OUT] = process.argv.slice(2); let zle = 0, razem = 0;
const ok = (n, c, d) => { razem++; if (!c) zle++; console.log((c ? 'TAK ' : 'NIE ') + n + (c || d === undefined ? '' : ' — ' + d)); };
(async () => {
  const b = await chromium.launch(), bledy = [];
  const karta = async () => { const c = await b.newContext({ viewport: { width: 1600, height: 900 } }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } }); return c; };
  const strona = async c => { const p = await c.newPage(); p.on('pageerror', e => bledy.push(e.message.slice(0, 200))); return p; };
  const wejdz = async (p, gdzie = '') => { await p.goto(BAZA + '/jaskinia/' + gdzie, { waitUntil: 'load' }); await p.waitForTimeout(3200); };
  const swiezo = async p => { await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3600); };
  const uklad = async (p, z) => { await p.evaluate(x => window.__JASK.setSpace(x), z); await p.waitForTimeout(900); };
  // okna widoczne na ekranie: rodzaj i miejsce, co do trzech pikseli
  const okna = p => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(w => w.offsetWidth).map(w => { const r = w.getBoundingClientRect(); return [w.dataset.type, r.x, r.y, r.width, r.height].map(x => (typeof x === 'number' ? Math.round(x / 3) * 3 : x)).join(' '); }).sort().join(' | '));
  const poza = async p => { await p.mouse.move(800, 3); };
  const zamknij = async (p, typ) => { const w = p.locator(`section.win[data-type="${typ}"]:visible`).first(); await w.locator('.whead').hover(); await w.locator('.b-x').first().click(); await p.waitForTimeout(500); };
  const granica = async (p, dx, dy, odX = 0) => { const r = await p.evaluate(x0 => { const d = [...document.querySelectorAll('.jk-div')].map(e => e.getBoundingClientRect()).filter(q => q.width && q.height && q.x + q.width / 2 > x0).sort((x, y) => y.width * y.height - x.width * x.height)[0]; return d && [d.x + d.width / 2, d.y + d.height / 2, d.height > d.width]; }, odX);
    await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0] + (r[2] ? dx : 0), r[1] + (r[2] ? 0 : dy), { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500); };
  const klawisz = async (p, k) => { await poza(p); await p.keyboard.press(k); await p.waitForTimeout(700); };
  const guzik = p => p.evaluate(() => { const g = document.querySelector('.jk-undo'); return { ma: !g.disabled, co: g.title }; });

  const cA = await karta(), a = await strona(cA); await wejdz(a); await uklad(a, 'przeglad');
  const typy = await a.evaluate(() => [...document.querySelectorAll('section.win')].filter(w => w.offsetWidth).map(w => w.dataset.type)), S = [await okna(a)];
  await zamknij(a, typy[typy.length - 1]); S.push(await okna(a)); await granica(a, 90, 70); S.push(await okna(a)); await zamknij(a, typy[1]); S.push(await okna(a));
  ok('A trzy ruchy, cztery różne układy', new Set(S).size === 4, S.length);
  await swiezo(a); ok('A po odświeżeniu stoi ostatni układ', await okna(a) === S[3], await okna(a)); const g1 = await guzik(a); ok('F strzałka „Cofnij” jest czynna i mówi, co cofnie', g1.ma && /zamkni/i.test(g1.co), JSON.stringify(g1)); if (OUT) await a.screenshot({ path: OUT + '/cofanie-1.png' });
  await klawisz(a, 'Control+z'); ok('A pierwszy Ctrl+Z oddaje okno zamknięte na końcu', await okna(a) === S[2], await okna(a) + '  ≠  ' + S[2]); if (OUT) await a.screenshot({ path: OUT + '/cofanie-2.png' });
  await klawisz(a, 'Control+z'); ok('A drugi oddaje granicę', await okna(a) === S[1], await okna(a) + '  ≠  ' + S[1]);
  await swiezo(a); await klawisz(a, 'Control+z'); ok('A po drugim odświeżeniu trzeci oddaje układ sprzed wszystkiego', await okna(a) === S[0], await okna(a) + '  ≠  ' + S[0]); ok('A dalej nie ma już czego cofać', !(await guzik(a)).ma);
  await klawisz(a, 'Control+Shift+z'); await klawisz(a, 'Control+Shift+z'); ok('A ponawianie przechodzi przez odświeżenie', await okna(a) === S[2], await okna(a) + '  ≠  ' + S[2]); await swiezo(a); await klawisz(a, 'Control+Shift+z'); ok('A i kończy tam, gdzie był', await okna(a) === S[3], await okna(a));

  await a.goto('about:blank'); const a2 = await strona(cA); await wejdz(a2); await uklad(a2, 'przeglad'); await granica(a2, -160, -120); const zDrugiej = await okna(a2); await a2.waitForTimeout(600); await a2.close();
  await wejdz(a); await uklad(a, 'przeglad'); const po = await okna(a); await klawisz(a, 'Control+z'); ok('B ruchu z innej karty Ctrl+Z nie rusza', zDrugiej !== S[3] && po === zDrugiej && await okna(a) === zDrugiej, `${await okna(a)}  ≠  ${zDrugiej}`);
  await granica(a, 60, 60); await a.waitForTimeout(300); const przedE = await okna(a); await a.addInitScript(() => { try { sessionStorage.setItem('jaskinia:cofanie', '{"przeglad":{"teraz":'); } catch { /* pusta karta */ } }); await swiezo(a); ok('E popsuty zapis: strona wstaje z tym samym układem', await okna(a) === przedE && !(await guzik(a)).ma && !bledy.length, bledy.join(' | '));
  await cA.close();

  const cC = await karta(), c = await strona(cC); await c.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await wejdz(c); await uklad(c, 'przeglad');
  const C0 = await okna(c), tc = await c.evaluate(() => [...document.querySelectorAll('section.win')].filter(w => w.offsetWidth).map(w => w.dataset.type)); await zamknij(c, tc[1]); const C1 = await okna(c); await c.waitForTimeout(1500); await swiezo(c); await c.waitForTimeout(1500);
  ok('C właściciel: po odświeżeniu stoi jego układ', C0 !== C1 && await okna(c) === C1, await okna(c)); await klawisz(c, 'Control+z'); ok('C Ctrl+Z oddaje zamknięte okno', await okna(c) === C0, await okna(c)); await c.waitForTimeout(1200); await c.goto('about:blank'); await c.waitForTimeout(1500);
  { const c2 = await karta(), d = await strona(c2); await d.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await wejdz(d); await uklad(d, 'przeglad'); await d.waitForTimeout(1500); ok('C drugie urządzenie dostaje układ po cofnięciu', await okna(d) === C0, await okna(d)); await c2.close(); }

  await wejdz(c, '#start'); await uklad(c, 'start');
  const kafle = () => c.evaluate(() => { const A = [...window.__PRZESTRZEN.values()].pop(), k = A.ciekly().komorki, n = A.nazwy(), w = [...document.querySelectorAll('.prz-scena')].find(e => e.offsetWidth).getBoundingClientRect(); return { od: [w.x, w.y], k: Object.fromEntries(Object.entries(k).map(([i, r]) => [n[i], [r.x, r.y, r.w, r.h].map(Math.round)])) }; });
  const rozne = (x, y) => Object.keys(x.k).filter(n => x.k[n].some((v, i) => Math.abs(v - (y.k[n] || [])[i]) > 2)), k0 = await kafle(), duze = Object.entries(k0.k).sort((x, y) => y[1][2] * y[1][3] - x[1][2] * x[1][3]).map(x => x[0]), [n1, n2] = [duze[1], duze[4]];
  const sr = (n, fy) => [k0.od[0] + k0.k[n][0] + k0.k[n][2] / 2, k0.od[1] + k0.k[n][1] + k0.k[n][3] * fy], [p1, p2] = [sr(n1, 0.75), sr(n2, 0.5)];
  await c.mouse.move(...p1); await c.mouse.down(); await c.mouse.move(p1[0] + 10, p1[1] + 6, { steps: 4 }); await c.mouse.move(...p2, { steps: 20 }); await c.waitForTimeout(350); await c.mouse.up(); await c.waitForTimeout(1200); const k1 = await kafle(); ok('D kafel stoi gdzie indziej', rozne(k0, k1).includes(n1), rozne(k0, k1).join(', '));
  await c.waitForTimeout(2600); const o0 = await okna(c); const ileOkien = await c.evaluate(() => document.querySelectorAll('.jk-div').length); if (ileOkien) await granica(c, 80, 60); else { await c.evaluate(() => window.__JASK.openWinOfType('notatki', {})); await c.waitForTimeout(700); } const o1 = await okna(c); ok('D potem okna stoją inaczej', o0 !== o1);
  await c.waitForTimeout(1200); await swiezo(c); await c.waitForTimeout(1200); ok('D po odświeżeniu wszystko stoi, jak stało', await okna(c) === o1, await okna(c));
  await klawisz(c, 'Control+z'); ok('D pierwszy Ctrl+Z oddaje okna, nie kafel', await okna(c) === o0, await okna(c)); const k2 = await kafle(); ok('D kafel dalej tam, gdzie go położył', !rozne(k1, k2).length, rozne(k1, k2).join(', ')); const g2 = await guzik(c);
  await klawisz(c, 'Control+z'); await c.waitForTimeout(1800); const k3 = await kafle(); ok('D drugi Ctrl+Z oddaje kafel na dawne miejsce', !rozne(k0, k3).length, `${JSON.stringify(g2)} ${rozne(k0, k3).join(', ')}`); if (OUT) await c.screenshot({ path: OUT + '/cofanie-3.png' });
  // dwa kafle tuż po sobie i od razu odświeżenie: dom dostaje je jednym zapisem, więc wracają razem, a okno sprzed nich zostaje następnym krokiem
  await c.waitForTimeout(1500); const q0 = await kafle(), nies2 = async (x, y) => { const z = await kafle(), s1 = [z.od[0] + z.k[x][0] + z.k[x][2] / 2, z.od[1] + z.k[x][1] + z.k[x][3] * 0.75], s2 = [z.od[0] + z.k[y][0] + z.k[y][2] / 2, z.od[1] + z.k[y][1] + z.k[y][3] / 2]; await c.mouse.move(...s1); await c.mouse.down(); await c.mouse.move(s1[0] + 10, s1[1] + 6, { steps: 4 }); await c.mouse.move(...s2, { steps: 20 }); await c.waitForTimeout(350); await c.mouse.up(); await c.waitForTimeout(900); };
  const w0 = await okna(c); await c.evaluate(() => window.__JASK.openWinOfType('historia', { x: 0.78, y: 0.55, w: 0.2, h: 0.35 })); await c.waitForTimeout(700); const w1 = await okna(c), q1 = await kafle(); await nies2(duze[2], duze[5]); await nies2(duze[3], duze[6]); const q2 = await kafle();
  await swiezo(c); await c.waitForTimeout(1200); await klawisz(c, 'Control+z'); await c.waitForTimeout(1800); const q3 = await kafle(); if (OUT) await c.screenshot({ path: OUT + '/cofanie-4.png' }); ok('G dwa kafle z jednego zapisu wracają razem', rozne(q1, q2).length >= 3 && !rozne(q1, q3).length && await okna(c) === w1, JSON.stringify({ ruszyły: rozne(q1, q2), zostało: rozne(q1, q3), okna: [w1, await okna(c)] })); await klawisz(c, 'Control+z'); ok('G a następny Ctrl+Z oddaje okno, nie dawniejszy zapis kafli', await okna(c) === w0 && !rozne(q0, await kafle()).length, `${await okna(c)} · ${rozne(q0, await kafle()).join(', ')}`);
  ok('bez błędów strony', !bledy.length, bledy.slice(0, 3).join(' | ')); console.log(`${razem - zle}/${razem}`); await b.close(); process.exit(zle ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
