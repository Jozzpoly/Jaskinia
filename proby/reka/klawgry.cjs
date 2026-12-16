// Gra trzyma klawiaturę: na pasku jej okna stoi „Klawisze ma gra”, klik oddaje klawisze Jaskini (Ctrl+Spacja znów działa).
// Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Granie' }).first().click(); await p.waitForTimeout(2500);
  const gra = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^Gra/.test(e.querySelector('.wtype')?.textContent || '') && e.querySelector('iframe')); if (!w) return null; const f = w.querySelector('iframe').getBoundingClientRect(); return { id: w.dataset.id, f: [f.x, f.y, f.width, f.height] }; });
  if (!gra) { ok('A0 w Graniu jest okno gry z ramką gry', false); await b.close(); return; }
  const stan = async () => p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"]`), c = w.querySelector('.wgk'); const r = c.getBoundingClientRect(); return { klasa: w.classList.contains('gra-ma-klawisze'), widac: getComputedStyle(c).display !== 'none' && r.width > 0, xy: [r.x + r.width / 2, r.y + r.height / 2], ae: document.activeElement?.tagName }; }, gra.id);
  const s0 = await stan();
  ok('A0 zanim gra dostanie klawisze, na pasku nie ma znaczka', !s0.widac, JSON.stringify(s0));
  // the game's window taken into use (a click on its bar, past the name): the game takes the keys. A click inside the
  // game does the same on his computer; here the game's page does not load (no network to it), so the bar is the way
  const pasek = await p.evaluate((id) => { const hd = document.querySelector(`section.win[data-id="${id}"] .whead`), r = hd.getBoundingClientRect(), tb = hd.querySelector('.wtools').getBoundingClientRect(); return [Math.round((r.x + tb.x) / 2 + 60), r.y + r.height / 2]; }, gra.id);
  await p.mouse.click(pasek[0], pasek[1]); await p.waitForTimeout(600);
  const s1 = await stan();
  ok('A1 klik w grę: gra ma klawisze, a na pasku jej okna stoi „Klawisze ma gra”', s1.ae === 'IFRAME' && s1.klasa && s1.widac, JSON.stringify(s1));
  const tost = await p.evaluate(() => [...document.querySelectorAll('.jk-toast, [role=status]')].map(e => e.innerText).join(' | '));
  ok('A1b raz na sesję słowami: jak oddać klawisze Jaskini (nie tylko w dymku)', /Klawiaturę ma teraz gra/.test(tost), tost.replace(/\s+/g, ' ').slice(0, 160));
  await p.mouse.click(s1.xy[0], s1.xy[1]); await p.waitForTimeout(400);
  const s2 = await stan();
  ok('A2 klik w znaczek oddaje klawisze Jaskini, znaczek znika', s2.ae !== 'IFRAME' && !s2.klasa && !s2.widac, JSON.stringify(s2));
  await p.mouse.move(gra.f[0] + gra.f[2] / 2, gra.f[1] + 30); await p.waitForTimeout(100);
  await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
  const mx = await p.evaluate(() => window.__JASK.L.max);
  ok('A3 potem Ctrl+Spacja nad grą daje jej okno na cały ekran', mx === gra.id, String(mx));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok('A4 Esc wraca do układu', !(await p.evaluate(() => window.__JASK.L.max)));
  // once more: a click into the game, then a click on another window gives the keys back too
  await p.mouse.click(pasek[0], pasek[1]); await p.waitForTimeout(600);
  ok('B0 znowu gra ma klawisze (znaczek stoi)', (await stan()).widac);
  const inny = await p.evaluate((id) => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.dataset.id !== id); const r = w.querySelector('.whead').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, gra.id);
  await p.mouse.click(inny[0], inny[1]); await p.waitForTimeout(400);
  const s3 = await stan();
  ok('B1 klik w inne okno też oddaje klawisze, znaczek znika', s3.ae !== 'IFRAME' && !s3.widac, JSON.stringify(s3));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
