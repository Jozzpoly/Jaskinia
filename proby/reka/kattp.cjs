// T w Katastrze: filtry w panelu z lewej, lista obok; panel stoi, gdy lista się przewija; menu okna ma „Schowaj panel: Filtry”.
// Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const okno = async () => p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => /Kataster/.test(e.querySelector('.wtype')?.textContent || '')); const r = w.getBoundingClientRect(); const pn = w.querySelector('.kat-wrap > .wpn-l'); const pr = pn.getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height], otw: w.querySelector('.kat-wrap').classList.contains('t-otwarty'), pn: [pr.x, pr.y, pr.width, pr.height].map(Math.round), filtryWPanelu: !!pn.querySelector('.ktools select') && !!pn.querySelector('.kcounts'), wiersze: w.querySelectorAll('.krow').length }; });
  const o0 = await okno();
  ok('A0 na starcie panel T Katastru jest zamknięty, filtry stoją u góry', !o0.otw && !o0.filtryWPanelu, JSON.stringify(o0));
  await p.mouse.move(o0.r[0] + o0.r[2] / 2, o0.r[1] + o0.r[3] * 0.7); await p.waitForTimeout(100);
  await p.keyboard.press('t'); await p.waitForTimeout(700);
  const o1 = await okno();
  ok('A1 T nad Katastrem: filtry w panelu z lewej, lista obok', o1.otw && o1.filtryWPanelu && o1.pn[2] >= 200, JSON.stringify(o1));
  // a life chip in the panel filters the list
  const chip = await p.evaluate((id) => { const b = document.querySelector(`section.win[data-id="${id}"] .wpn-l .kcounts .kc`); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, b.innerText.replace(/\s+/g, ' ')]; }, o1.id);
  await p.mouse.click(chip[0], chip[1]); await p.waitForTimeout(500);
  const o2 = await okno();
  ok('A2 klik w życie w panelu filtruje listę', o2.wiersze > 0 && o2.wiersze < o1.wiersze, JSON.stringify([chip[2], o1.wiersze, o2.wiersze]));
  await p.mouse.click(chip[0], chip[1]); await p.waitForTimeout(400);
  // the search field in the panel: a „t” typed there stays in the field
  const pole = await p.evaluate((id) => { const i = document.querySelector(`section.win[data-id="${id}"] .wpn-l .ktools input[type=search]`); const r = i.getBoundingClientRect(); return [r.x + 20, r.y + r.height / 2]; }, o1.id);
  await p.mouse.click(pole[0], pole[1]); await p.keyboard.type('jaskinia', { delay: 20 }); await p.waitForTimeout(500);
  const o3 = await okno();
  const wPolu = await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .wpn-l input[type=search]`).value, o1.id);
  ok('A3 szukanie w panelu: pisanie zostaje w polu (z „t” w środku) i zawęża listę, panel dalej otwarty', wPolu === 'jaskinia' && o3.otw && o3.wiersze >= 1 && o3.wiersze < o1.wiersze, JSON.stringify([wPolu, o3.wiersze]));
  await p.keyboard.press('Control+a'); await p.keyboard.press('Backspace'); await p.waitForTimeout(400);
  // the panel stands while the list scrolls
  const wiersz0 = async () => p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .kataster .krow`).getBoundingClientRect().y, o1.id);
  const y0 = await wiersz0();
  await p.evaluate((id) => { const b = document.querySelector(`section.win[data-id="${id}"] .wbody`); b.scrollTop = 600; }, o1.id);
  await p.waitForTimeout(300);
  const o4 = await okno(), y1 = await wiersz0();
  ok('A4 lista przewinięta (wiersz pojechał w górę), panel stoi na górze okna', y1 < y0 - 100 && Math.abs(o4.pn[1] - o1.pn[1]) < 3, JSON.stringify({ wiersz: [y0, y1].map(Math.round), panel: [o1.pn[1], o4.pn[1]] }));
  // the window's menu: „Schowaj panel: Filtry”
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .b-more`).click(), o1.id); await p.waitForTimeout(300);
  const menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop()?.innerText || '');
  ok('A5 menu okna ma „Schowaj panel: Filtry” (T)', /Schowaj panel: Filtry/.test(menu), menu.replace(/\s+/g, ' ').slice(0, 120));
  if (/Schowaj panel: Filtry/.test(menu)) { await p.locator('.jk-menu :text("Schowaj panel: Filtry")').last().click(); await p.waitForTimeout(500); }
  const o5 = await okno();
  ok('A6 zamknięty: filtry wracają na górę', !o5.otw && !o5.filtryWPanelu, JSON.stringify(o5));
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const o6 = await okno();
  ok('A7 po przeładowaniu zostaje zamknięty', !o6.otw, JSON.stringify(o6.otw));
  // the wall's window menu offers its T panel too
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  await p.evaluate(() => { const w = document.querySelector('.wall2').closest('.win'); w.querySelector('.b-more').click(); }); await p.waitForTimeout(300);
  const menuS = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop()?.innerText || '');
  ok('B1 menu okna Ściany też ma „Pokaż panel: Skład kart” (T)', /Pokaż panel: Skład kart/.test(menuS), menuS.replace(/\s+/g, ' ').slice(0, 120));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
