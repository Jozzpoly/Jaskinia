// Środkowy przycisk zaraz po kółku przesuwa mapę (ślepa ręka I, 16 XII: pierwsze przeciągnięcie tuż po zoomie było
// zjedzone, bo mapa jeszcze płynęła). Jego 16 XI: „przycisk skrola powinien przesuwać przestrzeń”. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2200);
  const mapa = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.querySelector('svg.map')); const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height] }; });
  const x = Math.round(mapa.r[0] + mapa.r[2] * 0.5), y = Math.round(mapa.r[1] + mapa.r[3] * 0.5);
  const scroll = () => p.evaluate((id) => { const bd = document.querySelector(`section.win[data-id="${id}"] .wbody`); return [Math.round(bd.scrollLeft), Math.round(bd.scrollTop)]; }, mapa.id);
  const zm = () => p.evaluate((id) => window.__JASK.L.wins[id].z || 1, mapa.id);
  await p.mouse.move(x, y);
  // the wheel in, and right away (the map still gliding) the middle button drags
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(25); }
  const s0 = await scroll();
  await p.mouse.down({ button: 'middle' });
  await p.mouse.move(x - 40, y - 30, { steps: 4 });
  const kursor = await p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x - 40, y - 30]);
  await p.mouse.move(x - 120, y - 90, { steps: 6 }); await p.waitForTimeout(80);
  const s1 = await scroll();
  await p.mouse.up({ button: 'middle' }); await p.waitForTimeout(500);
  const s2 = await scroll(), z1 = await zm();
  ok('S1 środkowy zaraz po kółku przesuwa mapę (pierwsze przeciągnięcie nie ginie)', s1[0] - s0[0] >= 60 && s1[1] - s0[1] >= 40, JSON.stringify({ s0, s1, z1 }));
  ok('S2 w trakcie przesuwania kursor to zaciśnięta dłoń', kursor === 'grabbing', kursor);
  ok('S3 po puszczeniu widok zostaje tam, gdzie ręka go zostawiła, a przybliżenie stoi', Math.abs(s2[0] - s1[0]) <= 2 && Math.abs(s2[1] - s1[1]) <= 2 && z1 > 1.3, JSON.stringify({ s1, s2, z1 }));
  // once more, the map standing still: the middle button moves it as before
  const s3 = await scroll();
  await p.mouse.move(x, y); await p.mouse.down({ button: 'middle' }); await p.mouse.move(x + 60, y + 40, { steps: 6 }); await p.mouse.up({ button: 'middle' }); await p.waitForTimeout(200);
  const s4 = await scroll();
  ok('S4 przy stojącej mapie środkowy dalej przesuwa', s3[0] - s4[0] >= 40 && s3[1] - s4[1] >= 25, JSON.stringify({ s3, s4 }));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
