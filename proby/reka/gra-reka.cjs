// Gra bierze klawiaturę, gdy ręka jest nad nią, jak każde okno pod ręką; pierwszy klik i kółko trafiają do gry.
// Jego 13 XI: „potrzebny jest focus, gdy klikne na ui jvweb to juz działa normalnie”. Ślepe ręce G i I (16 XII): pierwszy
// klik w guzik gry („Smooth”) przepadał, kółko nad grą nic nie robiło przed klikiem (tarcza z #258). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  // zaznaczony jest zawsze ten sam projekt: domyślnie to ostatnio ruszany, więc 24 XII po commitach w ReflexBrain próba czytała co innego niż dzień wcześniej
  await p.locator('.jk-selb').click(); await p.waitForTimeout(300); await p.keyboard.type('JV Web'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  await p.locator('.jk-tab', { hasText: 'Granie' }).first().click(); await p.waitForTimeout(2500);
  const gra = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^Gra/.test(e.querySelector('.wtype')?.textContent || '') && e.querySelector('iframe')); if (!w) return null; const f = w.querySelector('iframe').getBoundingClientRect(), hd = w.querySelector('.whead').getBoundingClientRect(); return { id: w.dataset.id, src: w.querySelector('iframe').src, f: [f.x, f.y, f.width, f.height], hd: [hd.x + hd.width * 0.35, hd.y + hd.height / 2] }; });
  if (!gra) { ok('A0 w Graniu jest okno gry z ramką gry', false); await b.close(); return; }
  const zag = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Do zagrania/.test(e.querySelector('.wtype')?.textContent || '')); if (!w) return null; const r = w.querySelector('.whead').getBoundingClientRect(); return { id: w.dataset.id, xy: [r.x + r.width * 0.6, r.y + r.height / 2] }; }); // pasek okna: klik w jego treść trafia w kafel i gra to, co akurat stoi pierwsze
  let fr = null;
  for (let i = 0; i < 40 && !fr; i++) { const el = await p.$(`section.win[data-id="${gra.id}"] iframe`); fr = el && await el.contentFrame(); if (!fr || !/^https?:/.test(fr.url())) { fr = null; await p.waitForTimeout(250); } } // ramka z okna gry, nie pierwsza o podobnym adresie
  let plotno = false;
  for (let i = 0; i < 40 && fr && !plotno; i++) { plotno = await fr.evaluate(() => !!document.querySelector('canvas')).catch(() => false); if (!plotno) await p.waitForTimeout(400); }
  ok('A0 gra w oknie stoi (ramka z płótnem)', !!fr && plotno, gra.src);
  if (!fr || !zag) { ok('A0b jest też okno „Do zagrania”', !!zag); await b.close(); return; }
  await fr.evaluate(() => { window.__k = []; window.__pd = 0; window.__wh = 0; addEventListener('keydown', e => window.__k.push(e.key), true); addEventListener('pointerdown', () => { window.__pd++; }, true); addEventListener('wheel', () => { window.__wh++; }, { capture: true, passive: true }); });
  await p.evaluate(() => { window.__pk = []; addEventListener('keydown', e => window.__pk.push(e.key), true); });
  const stan = () => p.evaluate((id) => {
    const w = document.querySelector(`section.win[data-id="${id}"]`), tz = w.querySelector('.jk-tarcza'), c = w.querySelector('.wgk'), pod = w.querySelector('.wgk-pod');
    const widac = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
    return { ae: document.activeElement?.tagName, tarcza: widac(tz), znaczek: widac(c), pod: widac(pod), podTxt: pod?.textContent || '' };
  }, gra.id);
  const sx = gra.f[0] + gra.f[2] / 2, sy = gra.f[1] + gra.f[3] * 0.62;
  // the keyboard is elsewhere first: a click in the „Do zagrania” window
  await p.mouse.click(zag.xy[0], zag.xy[1]); await p.waitForTimeout(400);
  const s0 = await stan();
  // the hand comes over the game, no click
  await p.mouse.move(sx - 60, sy, { steps: 4 }); await p.mouse.move(sx, sy, { steps: 6 }); await p.waitForTimeout(400);
  const s1 = await stan();
  ok('G1 ręka nad grą, bez kliku: gra ma klawiaturę, na pasku „Klawisze ma gra”, nic nie leży między ręką a grą', s0.ae !== 'IFRAME' && s1.ae === 'IFRAME' && s1.znaczek && !s1.tarcza, JSON.stringify({ s0, s1 }));
  await p.keyboard.down('w'); await p.waitForTimeout(300); await p.keyboard.up('w');
  const kl = { gra: await fr.evaluate(() => window.__k.slice()), jaskinia: await p.evaluate(() => window.__pk.slice()) };
  ok('G2 W trafia do gry, nie do Jaskini', kl.gra.includes('w') && !kl.jaskinia.includes('w'), JSON.stringify(kl));
  const pd0 = await fr.evaluate(() => window.__pd);
  await p.mouse.click(sx + 20, sy); await p.waitForTimeout(300);
  const pd1 = await fr.evaluate(() => window.__pd);
  ok('G3 pierwszy klik dochodzi do gry (nic go nie zjada)', pd1 === pd0 + 1, `${pd0} → ${pd1}`);
  const wh0 = await fr.evaluate(() => window.__wh);
  await p.mouse.wheel(0, 100); await p.waitForTimeout(300);
  const wh1 = await fr.evaluate(() => window.__wh);
  ok('G4 kółko nad grą trafia do gry', wh1 > wh0, `${wh0} → ${wh1}`);
  // the hand onto the game's own bar: the keys come back at once, and Ctrl+Space there takes the game to the whole screen
  await p.mouse.move(gra.hd[0], gra.hd[1], { steps: 5 }); await p.waitForTimeout(120);
  const s2 = await stan();
  await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
  const mx = await p.evaluate(() => window.__JASK.L.max);
  ok('G5 ręka na pasku okna gry: klawisze wracają do Jaskini od razu, Ctrl+Spacja daje grę na cały ekran', s2.ae !== 'IFRAME' && !s2.znaczek && mx === gra.id, JSON.stringify({ s2, mx }));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok('G5b Esc wraca do układu', !(await p.evaluate(() => window.__JASK.L.max)));
  // measured once the game stands: 400 ms after Escape it was still flying back from the whole screen on a busy machine, so „back over the game” landed on the window beside it (G6, about every third run on 25 Dec)
  const mierz = () => p.evaluate((id) => { const f = document.querySelector(`section.win[data-id="${id}"] iframe`).getBoundingClientRect(); return [f.x, f.y, f.width, f.height]; }, gra.id);
  let g2 = await mierz(); for (let i = 0, stoi = 0; i < 60 && stoi < 3; i++) { await p.waitForTimeout(100); const q = await mierz(); stoi = q.every((v, k) => v === g2[k]) ? stoi + 1 : 0; g2 = q; }
  const tx = g2[0] + g2[2] / 2, ty = g2[1] + g2[3] * 0.62;
  // back over the game, then a slip over its edge and back: the keys stay with the game
  await p.mouse.move(tx, ty, { steps: 6 }); await p.waitForTimeout(300);
  const s3 = await stan();
  // a slip is short (the page waits 300 ms): on a busy machine these moves alone took longer and it was no slip any more (25 Dec), so a too long one is made again
  let s4 = null; for (let i = 0, ile = 999; i < 5 && ile > 240; i++) { await p.mouse.move(tx, ty, { steps: 3 }); await p.waitForTimeout(300); const od = Date.now(); await p.mouse.move(g2[0] - 4, ty); await p.waitForTimeout(40); await p.mouse.move(g2[0] + 30, ty); ile = Date.now() - od; await p.waitForTimeout(400); s4 = await stan(); }
  ok('G6 ręka znów nad grą: klawisze u gry; poślizg przez jej brzeg na chwilę ich nie zabiera', s3.ae === 'IFRAME' && s4.ae === 'IFRAME', JSON.stringify({ s3: s3.ae, s4: s4.ae }));
  // a slip onto the bar under the game (still the game's window) for a while: the keys stay with the game
  const pasekPod = await p.evaluate((id) => { const e = document.querySelector(`section.win[data-id="${id}"] .jk-game-bar`); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width * 0.3, r.y + r.height / 2]; }, gra.id);
  if (pasekPod) {
    await p.mouse.move(pasekPod[0], pasekPod[1], { steps: 3 }); await p.waitForTimeout(450);
    const s4b = await stan();
    await p.mouse.move(tx, ty, { steps: 3 }); await p.waitForTimeout(200);
    ok('G6b ręka zjeżdża na pasek pod grą (to wciąż okno gry) i stoi tam: klawisze zostają u gry', s4b.ae === 'IFRAME', JSON.stringify(s4b.ae));
  } else ok('G6b pasek pod grą', false, 'brak paska');
  // the hand onto another window: the keys come back at once; a key pressed right then goes to the Jaskinia
  await fr.evaluate(() => { window.__k = []; }); await p.evaluate(() => { window.__pk = []; });
  await p.mouse.move(zag.xy[0], zag.xy[1], { steps: 6 }); await p.waitForTimeout(60);
  await p.keyboard.press('k'); await p.waitForTimeout(150);
  const s5 = await stan(), kk = { gra: await fr.evaluate(() => window.__k.slice()), jaskinia: await p.evaluate(() => window.__pk.slice()) };
  ok('G7 ręka na innym oknie: klawisze wracają do Jaskini od razu (klawisz zaraz po wejściu idzie do Jaskini), znaczka nie ma', s5.ae !== 'IFRAME' && !s5.znaczek && kk.jaskinia.includes('k') && !kk.gra.includes('k'), JSON.stringify({ s5, kk }));
  // writing in a field keeps its keys: the bar says what a click in the game does, the click gives the game the keys
  const pole = await p.evaluate(() => { const e = [...document.querySelectorAll('section.win input[type="search"], section.win input[type="text"], section.win input:not([type]), section.win textarea')].find(x => { const r = x.getBoundingClientRect(); return r.width > 20 && r.height > 8 && !x.closest('.jk-ramka'); }); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 10, r.y + r.height / 2]; });
  if (pole) {
    await p.mouse.click(pole[0], pole[1]); await p.keyboard.type('ab'); await p.waitForTimeout(150);
    await p.mouse.move(tx, ty, { steps: 8 }); await p.waitForTimeout(400);
    const s6 = await stan();
    await p.keyboard.type('c'); await p.waitForTimeout(150);
    const wart = await p.evaluate(() => document.activeElement?.value ?? document.activeElement?.textContent ?? '');
    ok('G8 piszesz w polu, ręka nad grą: klawisze zostają w polu, pasek mówi „Piszesz w polu…”, nad grą leży tarcza', s6.ae !== 'IFRAME' && /ab?c$|abc/.test(wart) && s6.pod && /Piszesz w polu/.test(s6.podTxt) && s6.tarcza, JSON.stringify({ s6, wart }));
    await p.mouse.click(tx, ty); await p.waitForTimeout(400);
    const s7 = await stan();
    ok('G8b klik w grę daje jej klawisze, tarcza znika', s7.ae === 'IFRAME' && !s7.tarcza, JSON.stringify(s7));
    await p.mouse.move(zag.xy[0], zag.xy[1], { steps: 8 }); await p.waitForTimeout(450);
  } else ok('G8 pole do pisania w układzie Granie', false, 'brak pola');
  // a window carried over the game: the game does not take the keys, the carry goes on
  const zh = await p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"] .whead`).getBoundingClientRect(); return [w.x + w.width * 0.3, w.y + w.height / 2]; }, zag.id);
  await p.mouse.move(zh[0], zh[1]); await p.mouse.down(); await p.mouse.move(zh[0] + 30, zh[1] + 10, { steps: 4 }); await p.mouse.move(tx, ty, { steps: 10 }); await p.waitForTimeout(250);
  const s8 = await stan(), niesie = await p.evaluate(() => document.querySelector('.jk')?.classList.contains('dragging'));
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(400);
  ok('G9 okno niesione nad grą: gra nie bierze klawiszy, niesienie trwa', niesie && s8.ae !== 'IFRAME', JSON.stringify({ niesie, ae: s8.ae }));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
