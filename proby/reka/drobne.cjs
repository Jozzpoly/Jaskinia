// Pełny ekran z paska (R3), „Zminimalizuj” w menu okna, chwyt brzegu pływającego okna tuż za nim (R4). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const okno = async (re) => p.evaluate((re) => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && !e.hidden && new RegExp(re).test(e.querySelector('.wtype')?.textContent || '')); if (!w) return null; const r = w.getBoundingClientRect(); return { r: [r.x, r.y, r.width, r.height].map(Math.round), float: w.classList.contains('float') }; }, re);
  const menuKlik = async (txt) => { await p.locator('.jk-menu').filter({ hasText: txt }).last().locator(`:text("${txt}")`).first().click(); await p.waitForTimeout(500); };
  // A. pełny ekran z paska
  const fs = await p.evaluate(() => { const b = document.querySelector('.jk-fs-b'); if (!b) return null; const r = b.getBoundingClientRect(); return { vis: r.width > 0, title: b.title, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  ok('A1 w pasku jest guzik pełnego ekranu całości', fs && fs.vis && /pełnym ekranie/.test(fs.title), fs && fs.title);
  if (fs) {
    await p.mouse.click(fs.x, fs.y); await p.waitForTimeout(600);
    const on = await p.evaluate(() => ({ fe: !!document.fullscreenElement, t: document.querySelector('.jk-fs-b').title }));
    ok('A2 klik: cała Jaskinia na pełnym ekranie, guzik mówi, jak wyjść', on.fe && /Wyjdź/.test(on.t), JSON.stringify(on));
    await p.mouse.click(fs.x, fs.y); await p.waitForTimeout(600);
    ok('A3 drugi klik: z powrotem', await p.evaluate(() => !document.fullscreenElement));
  }
  // B. Zminimalizuj
  const puls0 = await okno('Puls');
  await p.mouse.click(puls0.r[0] + 140, puls0.r[1] + 12, { button: 'right' }); await p.waitForTimeout(400);
  await menuKlik('Zminimalizuj');
  const puls1 = await okno('Puls');
  const guzik = await p.evaluate(() => [...document.querySelectorAll('.jk-closed')].filter(e => e.offsetWidth).map(e => ({ t: e.title, c: e.className, r: e.getBoundingClientRect().toJSON() })));
  ok('B1 „Zminimalizuj”: Puls zasnął, na krawędzi stoi guzik', !puls1 && guzik.some(g => /Puls/.test(g.t)), JSON.stringify(guzik.map(g => g.c + ' ' + g.t)).slice(0, 160));
  const g = guzik.find(g => /Puls/.test(g.t));
  if (g) { await p.mouse.click(g.r.x + g.r.width / 2, g.r.y + g.r.height / 2); await p.waitForTimeout(700); }
  const puls2 = await okno('Puls');
  ok('B2 guzik oddaje Puls co do piksela', puls2 && JSON.stringify(puls2.r) === JSON.stringify(puls0.r), JSON.stringify([puls0 && puls0.r, puls2 && puls2.r]));
  // C. chwyt tuż za brzegiem pływającego okna
  const k0 = await okno('Kataster');
  await p.mouse.click(k0.r[0] + 140, k0.r[1] + 12, { button: 'right' }); await p.waitForTimeout(400);
  await menuKlik('Wyjmij');
  const k1 = await okno('Kataster');
  ok('C0 Kataster pływa', k1 && k1.float, JSON.stringify(k1));
  const [x, y, w, h] = k1.r;
  // przesuń go trochę do środka, żeby brzegi były na scenie
  await p.mouse.move(x + 100, y + 12); await p.mouse.down(); await p.mouse.move(x - 120, y + 80, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(500);
  const k2 = await okno('Kataster'); const [x2, y2, w2, h2] = k2.r;
  await p.mouse.move(x2 + w2 + 3, y2 + h2 / 2); await p.mouse.down(); await p.mouse.move(x2 + w2 + 63, y2 + h2 / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
  const k3 = await okno('Kataster');
  ok('C1 3 px za prawym brzegiem: szerokość rośnie o ok. 60 px', Math.abs(k3.r[2] - (w2 + 60)) <= 3 && k3.r[0] === x2, JSON.stringify([k2.r, k3.r]));
  const [x3, y3, w3, h3] = k3.r;
  await p.mouse.move(x3 - 3, y3 + h3 + 3); await p.mouse.down(); await p.mouse.move(x3 - 43, y3 + h3 + 33, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
  const k4 = await okno('Kataster');
  ok('C2 3 px za lewym dolnym rogiem: rośnie w lewo i w dół', Math.abs(k4.r[2] - (w3 + 40)) <= 3 && Math.abs(k4.r[3] - (h3 + 30)) <= 3, JSON.stringify([k3.r, k4.r]));
  const kursor = await p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [k4.r[0] + k4.r[2] + 3, k4.r[1] + k4.r[3] / 2]);
  ok('C3 kursor tuż za prawym brzegiem mówi o rozciąganiu', kursor === 'ew-resize', kursor);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  const k5 = await okno('Kataster');
  ok('C4 Ctrl+Z cofa ostatnie rozciągnięcie', JSON.stringify(k5.r) === JSON.stringify(k3.r), JSON.stringify([k3.r, k5.r]));
  // D. pierścień tylko przy pływającym, ukryty na innej zakładce
  const tiled = await okno('Mapa');
  const pod = await p.evaluate(([x, y]) => (document.elementFromPoint(x, y)?.className || '').toString(), [tiled.r[0] + tiled.r[2] - 2, tiled.r[1] + 50]);
  ok('D1 okno w układzie nie ma pierścienia (brzeg to brzeg okna)', !/fr /.test(pod) && !/\bfr\b/.test(pod), pod);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(800);
  const widac = await p.evaluate(() => [...document.querySelectorAll('.fring')].filter(e => !e.hidden && e.offsetWidth).length);
  ok('D2 na innej zakładce pierścienia nie widać', widac === 0, String(widac));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
