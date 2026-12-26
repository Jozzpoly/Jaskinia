// R8 (16 XII): ramka (rodzina) na Ścianie zmienia rozmiar z każdego boku i rogu, kursor mówi o tym przed naciśnięciem.
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const scId = await p.evaluate(() => [...document.querySelectorAll('section.win')].find(e => e.offsetWidth > 0 && /Ściana/.test(e.querySelector('.wtype')?.textContent || '')).dataset.id);
  // a frame with a free right edge and a free bottom right corner
  const f = await p.evaluate(() => {
    const win = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth > 0 && /Ściana/.test(e.querySelector('.wtype')?.textContent || '')).getBoundingClientRect();
    for (const fe of document.querySelectorAll('.wall2 .wf[data-k^="f:"]')) {
      const r = fe.getBoundingClientRect();
      if (r.width < 120 || r.right > win.right - 30 || r.bottom > win.bottom - 30 || r.top < win.top + 50) continue;
      const ex = r.right - 2, ey = r.top + r.height * 0.6, cx = r.right - 2, cy = r.bottom - 2;
      const ok = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.closest('.wall2') && !t.closest('.wc, .wn, [data-grip]'); };
      if (ok(ex, ey) && ok(cx, cy)) return { k: fe.dataset.k, lab: fe.querySelector('.wf-lab')?.textContent || '', r: [r.x, r.y, r.width, r.height], ex, ey, cx, cy };
    }
    return null;
  });
  ok('0 jest ramka z wolnym prawym bokiem i rogiem', !!f, JSON.stringify(f));
  if (f) {
    const zapis = () => p.evaluate(([id, k]) => JSON.stringify(window.__JASK.L.wins[id].st.frames.find(x => 'f:' + x.id === k)), [scId, f.k]);
    const r0 = JSON.parse(await zapis());
    await p.mouse.move(f.ex, f.ey); await p.waitForTimeout(80);
    const k1 = await p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [f.ex, f.ey]);
    ok('A1 nad prawym bokiem ramki kursor ↔', k1 === 'ew-resize', k1);
    await p.mouse.down(); await p.mouse.move(f.ex + 70, f.ey, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
    const r1 = JSON.parse(await zapis());
    ok('A2 ciągnięcie prawego boku poszerza ramkę (tylko szerokość)', r1.w > r0.w + 30 && r1.h === r0.h && r1.x === r0.x && r1.y === r0.y, JSON.stringify({ r0, r1 }));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
    const r2 = JSON.parse(await zapis());
    ok('A3 Ctrl+Z oddaje rozmiar', r2.w === r0.w, JSON.stringify(r2));
    await p.mouse.move(f.cx, f.cy); await p.waitForTimeout(80);
    const k2 = await p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [f.cx, f.cy]);
    ok('B1 nad prawym dolnym rogiem kursor ⤡', k2 === 'nwse-resize', k2);
    await p.mouse.down(); await p.mouse.move(f.cx + 50, f.cy + 40, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
    const r3 = JSON.parse(await zapis());
    ok('B2 ciągnięcie rogu zmienia szerokość i wysokość', r3.w > r0.w + 20 && r3.h > r0.h + 15, JSON.stringify({ r0, r3 }));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
    // inside the frame, away from the edges: the cursor is ordinary and the press is the wall's own
    const sx = f.r[0] + f.r[2] / 2, sy = f.r[1] + f.r[3] - 18;
    await p.mouse.move(sx, sy); await p.waitForTimeout(80);
    const k3 = await p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [sx, sy]);
    ok('C1 w środku ramki nie ma kursora rozmiaru', !/resize/.test(k3), k3);
  }
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
