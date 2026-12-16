// Pierwszy klik w grę, która nie ma klawiatury, daje jej klawiaturę (tarcza nad ramką gry, 50-shell.js ramkaZTarcza).
// Gest ślepej ręki F (16 XII): Granie, klik w obraz gry, W: auto stało (0 km/h), a Ctrl+Spacja dała na cały ekran inne
// okno. Tylko GET.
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
  const gra = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^Gra/.test(e.querySelector('.wtype')?.textContent || '') && e.querySelector('iframe')); if (!w) return null; const f = w.querySelector('iframe').getBoundingClientRect(); return { id: w.dataset.id, f: [f.x, f.y, f.width, f.height], src: w.querySelector('iframe').src }; });
  if (!gra) { ok('A0 w Graniu jest okno gry z ramką gry', false); await b.close(); return; }
  const zag = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Do zagrania/.test(e.querySelector('.wtype')?.textContent || '')); if (!w) return null; const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, xy: [r.x + 40, r.y + r.height - 30] }; });
  // the game's page: wait until it stands (a canvas), then listen for its keys and presses
  let fr = null;
  for (let i = 0; i < 40 && !fr; i++) { fr = p.frames().find(f => f.url() && f.url().startsWith(gra.src.split('?')[0].slice(0, 40)) && f !== p.mainFrame()); if (!fr) await p.waitForTimeout(250); }
  let plotno = false;
  for (let i = 0; i < 40 && fr && !plotno; i++) { plotno = await fr.evaluate(() => !!document.querySelector('canvas')).catch(() => false); if (!plotno) await p.waitForTimeout(400); }
  ok('A0 gra w oknie stoi (ramka z płótnem)', !!fr && plotno, gra.src);
  if (!fr) { await b.close(); return; }
  await fr.evaluate(() => { window.__k = []; window.__pd = 0; addEventListener('keydown', e => window.__k.push(e.key), true); addEventListener('pointerdown', () => { window.__pd++; }, true); });
  await p.evaluate(() => { window.__pk = []; addEventListener('keydown', e => window.__pk.push(e.key), true); });
  const stan = async () => p.evaluate((id) => {
    const w = document.querySelector(`section.win[data-id="${id}"]`), tz = w.querySelector('.jk-tarcza'), c = w.querySelector('.wgk');
    const r = tz ? tz.getBoundingClientRect() : null, f = w.querySelector('iframe').getBoundingClientRect();
    return { tarcza: !!tz && getComputedStyle(tz).display !== 'none' && r.width > 0, pokrywa: !!r && Math.abs(r.x - f.x) < 2 && Math.abs(r.width - f.width) < 2 && Math.abs(r.height - f.height) < 2,
      znaczek: !!c && getComputedStyle(c).display !== 'none', ae: document.activeElement?.tagName, fokus: window.__JASK?.L?.focus === id };
  }, gra.id);
  // the keyboard goes elsewhere first: a click in the „Do zagrania” window
  if (zag) { await p.mouse.click(zag.xy[0], zag.xy[1]); await p.waitForTimeout(400); }
  const s0 = await stan();
  ok('T1 gra bez klawiatury: nad obrazem gry leży tarcza (cała ramka), znaczka nie ma', s0.tarcza && s0.pokrywa && !s0.znaczek && s0.ae !== 'IFRAME', JSON.stringify(s0));
  const sx = gra.f[0] + gra.f[2] / 2, sy = gra.f[1] + gra.f[3] * 0.62;
  await p.mouse.move(sx - 40, sy, { steps: 6 }); await p.mouse.move(sx, sy, { steps: 4 }); await p.waitForTimeout(800);
  const pod = await p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"]`), e = w.querySelector('.whead .wgk-pod'); const f = w.querySelector('iframe').getBoundingClientRect(); const nadGra = [...w.querySelectorAll('.jk-ramka *')].filter(x => x.tagName !== 'IFRAME' && !x.classList.contains('jk-tarcza') && getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().width > 0); return { pasek: !!e && getComputedStyle(e).display !== 'none', txt: e?.textContent, nadGra: nadGra.length }; }, gra.id);
  ok('T2 ręka nad grą: pasek okna mówi „Klik w grę: klawisze dla gry”, a nad samą grą nic jej nie zasłania', pod.pasek && /Klik w grę/.test(pod.txt) && pod.nadGra === 0, JSON.stringify(pod));
  await p.mouse.click(sx, sy); await p.waitForTimeout(60);
  const fala = await p.evaluate((id) => !!document.querySelector(`section.win[data-id="${id}"] .jk-tarcza-fala`), gra.id);
  await p.waitForTimeout(640);
  const s1 = await stan();
  const zn = await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wgk`)?.textContent, gra.id);
  ok('T3 klik w obraz gry: gra ma klawiaturę, jej okno jest wybrane, na pasku „Klawisze ma gra · oddaj”, tarczy nie ma', s1.ae === 'IFRAME' && s1.fokus && s1.znaczek && !s1.tarcza && /oddaj/.test(zn || ''), JSON.stringify(s1) + ' ' + zn);
  ok('T3b ten klik widać: krąg w miejscu kliku', fala);
  await p.keyboard.down('w'); await p.waitForTimeout(300); await p.keyboard.up('w');
  const kl = { gra: await fr.evaluate(() => window.__k.slice()), jaskinia: await p.evaluate(() => window.__pk.slice()) };
  ok('T4 W trafia do gry, nie do Jaskini', kl.gra.includes('w') && !kl.jaskinia.includes('w'), JSON.stringify(kl));
  const pd0 = await fr.evaluate(() => window.__pd);
  await p.mouse.click(sx + 30, sy); await p.waitForTimeout(300);
  const pd1 = await fr.evaluate(() => window.__pd);
  ok('T5 następny klik dochodzi do gry (tarcza nie stoi na drodze)', pd1 > pd0, `${pd0} → ${pd1}`);
  await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
  const mx1 = await p.evaluate(() => window.__JASK.L.max);
  ok('T6 Ctrl+Spacja, gdy klawisze ma gra, nie daje na cały ekran innego okna', mx1 !== (zag && zag.id), String(mx1));
  if (mx1) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  if (zag) { await p.mouse.click(zag.xy[0], zag.xy[1]); await p.waitForTimeout(400); }
  const s2 = await stan();
  ok('T7 klik w inne okno: klawisze wracają do Jaskini, tarcza znów leży, znaczka nie ma', s2.ae !== 'IFRAME' && s2.tarcza && !s2.znaczek, JSON.stringify(s2));
  await p.mouse.move(sx - 30, sy, { steps: 5 }); await p.mouse.move(sx, sy, { steps: 3 }); await p.waitForTimeout(150);
  await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
  const mx2 = await p.evaluate(() => window.__JASK.L.max);
  ok('T8 Ctrl+Spacja z ręką nad grą bez klawiatury: na cały ekran idzie gra (okno pod ręką)', mx2 === gra.id, String(mx2));
  if (mx2) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
  ok('T8b Esc wraca do układu', !(await p.evaluate(() => window.__JASK.L.max)));
  // carrying a window over the game: the pane steps away, the game's frame does not swallow the hand
  const naglowek = await p.evaluate((id) => { const hd = document.querySelector(`section.win[data-id="${id}"] .whead`), r = hd.getBoundingClientRect(), tb = hd.querySelector('.wtools').getBoundingClientRect(); return [Math.round((r.x + tb.x) / 2 + 40), r.y + r.height / 2]; }, zag ? zag.id : gra.id);
  await p.mouse.move(naglowek[0], naglowek[1]); await p.mouse.down(); await p.mouse.move(naglowek[0] + 40, naglowek[1] + 10, { steps: 4 });
  await p.mouse.move(sx, sy, { steps: 12 }); await p.waitForTimeout(150);
  const wNiesieniu = await p.evaluate((id) => { const tz = document.querySelector(`section.win[data-id="${id}"] .jk-tarcza`); return { niesie: document.querySelector('.jk')?.classList.contains('dragging'), tarcza: !!tz && getComputedStyle(tz).display !== 'none' }; }, gra.id);
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(400);
  ok('T9 okno niesione nad grą: tarcza znika z drogi, niesienie trwa', wNiesieniu.niesie && !wNiesieniu.tarcza, JSON.stringify(wNiesieniu));
  // with a menu open over the game (a blind hand, 16 Dec: the window type menu of „Do zagrania” lay over the game)
  if (zag) {
    const typ = await p.evaluate((id) => { const b0 = document.querySelector(`section.win[data-id="${id}"] .wtype`); const r = b0.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, zag.id);
    await p.mouse.click(typ[0], typ[1]); await p.waitForTimeout(400);
    const menu = await p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu, [role="menu"]')].find(e => e.offsetWidth); if (!m) return null; const r = m.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    const mx = menu ? Math.min(menu[0] + menu[2] - 20, gra.f[0] + gra.f[2] - 20) : sx, my = menu ? Math.min(menu[1] + menu[3] / 2, gra.f[1] + gra.f[3] - 20) : sy;
    const podMenu = menu && mx > gra.f[0];
    await p.mouse.move(mx, my, { steps: 5 }); await p.waitForTimeout(150);
    await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
    const mx3 = await p.evaluate(() => window.__JASK.L.max);
    const otwarte = await p.evaluate(() => [...document.querySelectorAll('.jk-menu, [role="menu"]')].some(e => e.offsetWidth));
    ok('T10 menu otwarte nad grą, ręka nad grą pod menu: Ctrl+Spacja daje na cały ekran grę i zamyka menu', !!podMenu && mx3 === gra.id && !otwarte, JSON.stringify({ menu, podMenu, mx3, otwarte }));
    if (mx3) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
