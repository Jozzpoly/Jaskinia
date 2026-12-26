// Skróty z Blendera i Photoshopa na Ścianie: F, Home, Shift+A, F2, Spacja+lewy; lista w Ustawieniach. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const sciana = await p.evaluate(() => { const w = document.querySelector('.wall2'); const r = w.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const karta = async (i = 0) => p.evaluate((i) => { const e = [...document.querySelectorAll('.wall2 .wc')].filter(x => x.offsetWidth)[i]; const r = e.getBoundingClientRect(); return { k: e.dataset.k, r: [r.x, r.y, r.width, r.height] }; }, i);
  const kam = async () => p.evaluate(() => { const a = window.__JASK && [...(window.__JASK.WALLS || new Map()).values()][0]; return null; });
  const k0 = await karta(2);
  await p.mouse.click(k0.r[0] + k0.r[2] / 2, k0.r[1] + 10); await p.waitForTimeout(300);
  await p.keyboard.press('f'); await p.waitForTimeout(700);
  const k1 = await p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, k0.k);
  ok('A1 F: zaznaczona karta przybliżona na całe okno ściany (dużo większa, w środku)', k1[2] > k0.r[2] * 2 && Math.abs(k1[0] + k1[2] / 2 - (sciana[0] + sciana[2] / 2)) < 40, JSON.stringify([k0.r.map(Math.round), k1.map(Math.round)]));
  await p.keyboard.press('Home'); await p.waitForTimeout(700);
  const k2 = await p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`); return e.getBoundingClientRect().width; }, k0.k);
  ok('B1 Home: z powrotem całość (karta znów mała)', k2 < k1[2] / 2, JSON.stringify([Math.round(k1[2]), Math.round(k2)]));
  // C. Shift+A nad pustym miejscem
  const puste = await p.evaluate(([x, y, w, h]) => { for (let yy = y + h - 30; yy > y + 40; yy -= 23) for (let xx = x + 30; xx < x + w - 30; xx += 31) { const e = document.elementFromPoint(xx, yy); if (e && e.classList.contains('wall2') || (e && e.closest('.wall2') && !e.closest('.wc, .wf, .wn, .wall-mini, button'))) return [xx, yy]; } return null; }, sciana);
  await p.mouse.move(puste[0], puste[1]); await p.waitForTimeout(150);
  const n0 = await p.evaluate(() => document.querySelectorAll('.wall2 [data-k^="n:"]').length);
  await p.keyboard.press('Shift+A'); await p.waitForTimeout(400);
  const m = await p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); if (!m) return null; const r = m.getBoundingClientRect(); return { t: m.innerText.replace(/\s+/g, ' '), x: r.x, y: r.y, b: r.bottom }; });
  ok('C1 Shift+A: menu „Ściana” z notatką i ramką przy kursorze', m && /Nowa notatka tutaj/.test(m.t) && Math.abs(m.x - puste[0]) < 60 && (Math.abs(m.y - puste[1]) < 60 || Math.abs(m.b - puste[1]) < 60), JSON.stringify(m && { t: m.t.slice(0, 60), x: Math.round(m.x), y: Math.round(m.y), at: puste }));
  if (m) { await p.locator('.jk-menu :text("Nowa notatka tutaj")').first().click(); await p.waitForTimeout(600); }
  const n1 = await p.evaluate(() => document.querySelectorAll('.wall2 [data-k^="n:"]').length);
  ok('C2 nowa notatka stoi na ścianie', n1 === n0 + 1, JSON.stringify([n0, n1]));
  await p.keyboard.type('test skrótu'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // D. F2 na zaznaczonej ramce
  const lab = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wf-lab')].find(x => x.offsetWidth); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + 10, r.y + r.height / 2]; });
  if (lab) {
    await p.mouse.click(lab[0], lab[1]); await p.waitForTimeout(300);
    await p.keyboard.press('F2'); await p.waitForTimeout(400);
    const pr = await p.evaluate(() => { const i = [...document.querySelectorAll('.jk-menu input, .jk-pop input, input')].find(x => x.offsetWidth && x.closest('.jk-menu, .jk-pop, .jk-prompt')); return i ? i.value : null; });
    ok('D1 F2 na zaznaczonej ramce: pole nazwy ramki', pr !== null, String(pr));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  } else ok('D1 jest ramka do sprawdzenia', false);
  // E. Spacja + lewy przesuwa widok
  const kk = await karta(0);
  // an empty spot found now, from the middle of the wall (toasts may stand at the bottom by now)
  const pu = await p.evaluate(([x, y, w, h]) => { for (let d = 0; d < Math.max(w, h) / 2; d += 17) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]]) { const xx = x + w / 2 + dx, yy = y + h / 2 + dy; const e = document.elementFromPoint(xx, yy); if (e && e.classList.contains('wall2')) return [xx, yy]; } return null; }, sciana);
  await p.mouse.move(pu[0], pu[1]); await p.mouse.click(pu[0], pu[1]); await p.waitForTimeout(150);
  await p.keyboard.down('Space'); await p.mouse.down(); await p.mouse.move(pu[0] + 120, pu[1] + 40, { steps: 8 }); await p.mouse.up(); await p.keyboard.up('Space'); await p.waitForTimeout(400);
  const kk2 = await p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`); const r = e.getBoundingClientRect(); return [r.x, r.y]; }, kk.k);
  const band = await p.evaluate(() => !!document.querySelector('.wall2 .band:not([hidden]), .wall2 .wband'));
  ok('E1 Spacja + lewy: widok jedzie za ręką (karta o ok. 120 px), bez ramki zaznaczania', Math.abs(kk2[0] - kk.r[0] - 120) < 6 && Math.abs(kk2[1] - kk.r[1] - 40) < 6 && !band, JSON.stringify([kk.r.slice(0, 2).map(Math.round), kk2.map(Math.round), band]));
  // F. Ustawienia
  await p.keyboard.press('Control+,'); await p.waitForTimeout(800);
  await p.locator('.set-n', { hasText: 'Skróty' }).first().click(); await p.waitForTimeout(400);
  const set = await p.evaluate(() => document.querySelector('.set-pane')?.innerText || '');
  ok('F1 Ustawienia → Skróty: karta „Jak w Blenderze i Photoshopie” z N, F, Shift+A', /Jak w Blenderze i Photoshopie/.test(set) && /Shift\s*A/.test(set), set.slice(0, 80).replace(/\s+/g, ' '));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
