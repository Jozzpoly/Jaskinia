// R16: karta ze Ściany puszczona na inne okno robi tam to, co to okno robi z projektem.
const { chromium } = require('playwright');
const sharp = require('sharp');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); window.__JASK_PLACE = 'web'; } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const shot = async n => { await sharp(await p.screenshot()).jpeg({ quality: 78 }).toFile(`${OUT}/${n}.jpg`); };
  const okna = () => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => !e.hidden && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, n: (e.querySelector('.wtype')?.textContent || '').trim(), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const L = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__JASK.L.wins)));
  const sel = () => p.evaluate(() => window.__JASK.store.sel);
  console.log((await okna()).map(o => o.n + ' ' + o.r).join(' | '));
  // karta na Ścianie z wersją do zagrania
  const karty = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')].filter(e => e.offsetWidth > 20).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const graj = await p.evaluate(() => Object.values(window.__JASK ? {} : {}));
  const zagrywalne = await p.evaluate(ks => ks.filter(k => { const n = k.slice(2); const r = (window.R || {})[n]; return true; }), karty.map(x => x.k));
  ok('A0 na Ścianie widać karty', karty.length > 3, karty.length + ' kart');
  const kartaOkno = (await okna()).find(o => o.n.includes('Karta projektu'));
  const k0 = karty.find(x => x.r[0] > 40 && x.r[1] > 80) || karty[0];
  // A. karta ze Ściany na Kartę projektu: Karta pokazuje ten projekt
  const nazwa = k0.k.slice(2);
  const scId0 = (await okna()).find(o => o.n.includes('Ściana')).id;
  const kartaZapis = await p.evaluate(([id, n]) => JSON.stringify((window.__JASK.L.wins[id].st.cards || {})[n] || null), [scId0, nazwa]);
  await p.mouse.move(k0.r[0] + k0.r[2] / 2, k0.r[1] + 12); await p.mouse.down();
  await p.mouse.move(k0.r[0] + 40, k0.r[1] + 30, { steps: 4 });
  const cel = [kartaOkno.r[0] + kartaOkno.r[2] / 2, kartaOkno.r[1] + kartaOkno.r[3] / 2];
  await p.mouse.move(cel[0], cel[1], { steps: 16 });
  const nad = await p.evaluate(() => ({ cel: [...document.querySelectorAll('section.win.cel')].map(e => (e.querySelector('.wtype')?.textContent || '').trim()), hint: document.querySelector('.jk-cel-hint')?.textContent || '' }));
  ok('A1 nad Kartą: okno zabarwione i słowo przy ręce', nad.cel.length === 1 && /Karta/.test(nad.cel[0]) && /puść/.test(nad.hint), JSON.stringify(nad));
  await shot('a1-nad-karta');
  await p.mouse.up(); await p.waitForTimeout(600);
  ok('A2 po puszczeniu zaznaczony jest ten projekt (Karta go pokazuje)', (await sel()) === nazwa, (await sel()) + ' vs ' + nazwa);
  const kartaPo = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')]; return e.length; });
  const scId = (await okna()).find(o => o.n.includes('Ściana')).id;
  const k0po = await p.evaluate(([id, n]) => JSON.stringify((window.__JASK.L.wins[id].st.cards || {})[n] || null), [scId, nazwa]);
  ok('A3 karta na Ścianie została na swoim miejscu (zapis Ściany bez zmian)', k0po === kartaZapis, k0po + ' vs ' + kartaZapis);
  ok('A4 nic nie zostaje zabarwione ani słowo przy ręce', await p.evaluate(() => !document.querySelector('section.win.cel') && !document.querySelector('.jk-cel-hint')));
  await shot('a2-po');
  // B. puste okno: podziel Kartę, upuść kartę w pustym → Karta tego projektu
  const glowaK = await p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: 'Karta projektu' }) }).locator('header.whead').first().boundingBox();
  await p.mouse.click(glowaK.x + glowaK.width - 300, glowaK.y + glowaK.height / 2, { button: 'right' }); await p.waitForTimeout(300);
  await p.locator('.jk-menu .mi', { hasText: 'Podziel: nowe okno pod spodem' }).first().click(); await p.waitForTimeout(500);
  const pusty = (await okna()).find(o => /Pusty|Wybierz/.test(o.n));
  ok('B0 jest puste okno', !!pusty, (await okna()).map(o => o.n).join(', '));
  const k1 = karty.find(x => x.k !== k0.k && x.r[0] > 40 && x.r[1] > 80) || karty[1];
  await p.mouse.move(k1.r[0] + k1.r[2] / 2, k1.r[1] + 12); await p.mouse.down();
  await p.mouse.move(pusty.r[0] + pusty.r[2] / 2, pusty.r[1] + pusty.r[3] / 2, { steps: 18 }); await p.waitForTimeout(100);
  await p.mouse.up(); await p.waitForTimeout(600);
  const w = (await L())[pusty.id];
  ok('B1 puste okno stało się Kartą tego projektu', w && w.type === 'karta' && w.pin === k1.k.slice(2), JSON.stringify(w));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  ok('B2 Ctrl+Z oddaje puste okno', ((await L())[pusty.id] || {}).type === 'wybor', JSON.stringify((await L())[pusty.id]));
  // C. okno Gra: zmień puste na Grę i upuść kartę → ta gra w tym oknie
  await p.locator(`section.win[data-id="${pusty.id}"] .wtype`).first().click(); await p.waitForTimeout(400);
  const graMi = p.locator('.jk-menu .mi').filter({ has: p.locator('.mi-l > span', { hasText: /^Gra$/ }) }).first();
  console.log('pozycja Gra w menu:', await graMi.count());
  if (await graMi.count()) { await graMi.click(); await p.waitForTimeout(1200); }
  console.log('okno po zmianie:', JSON.stringify((await L())[pusty.id]));
  const graOkno = (await okna()).find(o => o.id === pusty.id);
  const grywalne = await p.evaluate(() => Object.keys(window.__JASK.store ? {} : {}));
  const dom = await (await p.request.get(BAZA + '/api/srodowisko/jaskinia')).json().catch(() => ({}));
  const grajNazwy = new Set((dom.repos || []).filter(r => r.pages && !r.tab).map(r => 'c:' + r.name));
  const grajace = karty.map(x => x.k).filter(k => grajNazwy.has(k));
  const k2 = karty.find(x => grajace.includes(x.k) && x.k !== k0.k && x.k !== k1.k && x.r[0] > 40 && x.r[1] > 80 && x.r[1] < 900) || karty[2];
  console.log('grywalne na Ścianie:', grajace.length, 'biorę', k2.k);
  await p.mouse.move(k2.r[0] + k2.r[2] / 2, k2.r[1] + 12); await p.mouse.down();
  await p.mouse.move(graOkno.r[0] + graOkno.r[2] / 2, graOkno.r[1] + graOkno.r[3] / 2, { steps: 18 }); await p.waitForTimeout(100);
  const hintC = await p.evaluate(() => document.querySelector('.jk-cel-hint')?.textContent || '');
  await shot('c1-nad-gra');
  await p.mouse.up(); await p.waitForTimeout(800);
  const wg = (await L())[pusty.id];
  ok('C1 nad Grą słowo przy ręce mówi, co się stanie', /zagraj tu|nie gra w oknie/.test(hintC), hintC);
  ok('C2 okno Gra gra upuszczony projekt', wg && wg.type === 'gra' && wg.pin === k2.k.slice(2), JSON.stringify(wg) + ' ' + k2.k);
  await shot('c2-gra-gra');
  // D. prawy przycisk na Ścianie otwiera menu (także tam, gdzie menu przychodzi przy wciśnięciu)
  const sc = (await okna()).find(o => o.n.includes('Ściana'));
  await p.mouse.click(sc.r[0] + 30, sc.r[1] + sc.r[3] - 60, { button: 'right' }); await p.waitForTimeout(400);
  ok('D1 prawy przycisk na pustej Ścianie otwiera menu', await p.evaluate(() => !!document.querySelector('.jk-menu')), '');
  await p.keyboard.press('Escape');
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | '));
  console.log(wyniki.join('\n'));
  await b.close();
})().catch(e => { console.log(wyniki.join('\n')); console.log('BŁĄD PRÓBY', e.message); process.exit(1); });
