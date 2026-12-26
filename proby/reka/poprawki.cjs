// Poprawki po drugiej linii (16 XII): krzyżyk przy krawędzi z poślizgiem zamyka; puste okno dociśnięte albo wyniesione znika.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1920), +(process.argv[4] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  const okna = () => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => !e.hidden && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, n: (e.querySelector('.wtype')?.textContent || '').trim(), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const guziki = () => p.evaluate(() => document.querySelectorAll('.jk-closed').length);
  const win = n => p.locator('section.win:visible', { has: p.locator('.wtype', { hasText: n }) }).first();
  // A. krzyżyk Katastru (prawa krawędź) wciśnięty z poślizgiem 9 px w prawo: zamyka, nie usypia
  await win('Kataster').locator('header.whead').hover(); await p.waitForTimeout(200);
  const x = await win('Kataster').locator('.b-x').boundingBox();
  await p.mouse.move(x.x + x.width / 2, x.y + x.height / 2); await p.mouse.down();
  await p.mouse.move(x.x + x.width / 2 + 9, x.y + x.height / 2 + 2, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(500);
  const poA = await okna();
  ok('A1 krzyżyk z poślizgiem 9 px przy prawej krawędzi zamyka okno (bez guzika uśpienia)', !poA.some(o => o.n.includes('Kataster')) && (await guziki()) === 0, poA.map(o => o.n).join(', ') + ' guziki:' + (await guziki()));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  ok('A2 Ctrl+Z oddaje Kataster', (await okna()).some(o => o.n.includes('Kataster')));
  // B. pasek okna wciśnięty pod paskiem zakładek i pchnięty w górę ponad scenę: dalej usypia
  const g = await win('Kataster').locator('header.whead').boundingBox();
  await p.mouse.move(g.x + 140, g.y + 6); await p.mouse.down();
  await p.mouse.move(g.x + 140, 4, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(500);
  ok('B1 okno spod paska zakładek wypchnięte w górę zasypia', !(await okna()).some(o => o.n.includes('Kataster')) && (await guziki()) === 1, 'guziki:' + (await guziki()));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  // C. puste okno: podziel Kartę, dociśnij granicę do końca → puste znika
  await win('Karta projektu').locator('header.whead').click({ button: 'right', position: { x: 300, y: 12 } }); await p.waitForTimeout(300);
  await p.locator('.jk-menu .mi', { hasText: 'Podziel: nowe okno pod spodem' }).first().click(); await p.waitForTimeout(500);
  const pusty = (await okna()).find(o => /Pusty|Wybierz/.test(o.n));
  ok('C0 jest puste okno', !!pusty, (await okna()).map(o => o.n).join(', '));
  const dv = await p.evaluate(([px, py]) => { const d = [...document.querySelectorAll('.jk-div.jk-dh')].map(e => e.getBoundingClientRect()).find(r => Math.abs(r.y + r.height / 2 - py) < 12 && r.x <= px && r.x + r.width >= px); return d ? [d.x, d.y, d.width, d.height].map(Math.round) : null; }, [pusty.r[0] + pusty.r[2] / 2, pusty.r[1]]);
  ok('C1 granica nad pustym oknem znaleziona', !!dv, JSON.stringify(dv));
  if (dv) {
    await p.mouse.move(dv[0] + dv[2] / 2, dv[1] + dv[3] / 2); await p.mouse.down();
    await p.mouse.move(dv[0] + dv[2] / 2, H - 6, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(500);
    ok('C2 dociśnięte puste okno znika (bez guzika)', !(await okna()).some(o => o.id === pusty.id) && (await guziki()) === 0, (await okna()).map(o => o.n).join(', '));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
    ok('C3 Ctrl+Z oddaje puste okno', (await okna()).some(o => o.id === pusty.id));
  }
  // D. puste okno wyniesione za krawędź znika
  const gp = await p.locator(`section.win[data-id="${pusty.id}"] header.whead`).boundingBox();
  await p.mouse.move(gp.x + gp.width / 2, gp.y + 12); await p.mouse.down();
  await p.mouse.move(W - 1, gp.y + 40, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(500);
  ok('D1 puste okno wyniesione za krawędź znika (bez guzika)', !(await okna()).some(o => o.id === pusty.id) && (await guziki()) === 0, (await okna()).map(o => o.n).join(', ') + ' guziki:' + (await guziki()));
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | '));
  console.log(wyniki.join('\n')); await b.close();
})().catch(e => { console.log(wyniki.join('\n')); console.log('BŁĄD PRÓBY', e.message); process.exit(1); });
