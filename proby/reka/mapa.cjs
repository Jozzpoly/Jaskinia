// R14 na mapie działek: kółko przybliża płynnie, punkt pod ręką zostaje pod nią, mapa nie rysuje się od nowa przy
// przybliżaniu (jego 16 XI: „level of detail działa jakoś nie płynnnie, bardzo skokowo”). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__n = 0; window.__dl = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__dl.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
    new MutationObserver(m => { for (const r of m) for (const n of r.addedNodes) if (n.nodeType === 1 && (n.matches?.('svg.map') || n.querySelector?.('svg.map'))) window.__n++; }).observe(document.body, { childList: true, subtree: true }); });
  const mapa = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.querySelector('svg.map')); const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, r: [r.x, r.y, r.width, r.height] }; });
  const x = Math.round(mapa.r[0] + mapa.r[2] * 0.3), y = Math.round(mapa.r[1] + mapa.r[3] * 0.45);
  const pod = () => p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y)?.closest('[data-repo]'); if (!e) return null; const q = e.getBoundingClientRect(); return { repo: e.dataset.repo, fx: +((x - q.left) / q.width).toFixed(3), fy: +((y - q.top) / q.height).toFixed(3) }; }, [x, y]);
  await p.mouse.move(x, y);
  const a0 = await pod();
  const zm = () => p.evaluate((id) => window.__JASK.L.wins[id].z || 1, mapa.id);
  for (let i = 0; i < 20; i++) { await p.mouse.wheel(0, -30); await p.waitForTimeout(60); }
  await p.waitForTimeout(150);
  const zSrodek = await zm();
  await p.waitForTimeout(900);
  const a1 = await pod(), z1 = await zm();
  ok('M1 20 ząbków kółka w środku mapy: mapa rośnie, a pod ręką zostaje ten sam projekt w tym samym miejscu', !!a0 && !!a1 && z1 > 1.5 && a1.repo === a0.repo && Math.abs(a1.fx - a0.fx) < 0.04 && Math.abs(a1.fy - a0.fy) < 0.04, JSON.stringify({ a0, a1, z1 }));
  const r1 = await p.evaluate(() => ({ nowe: window.__n, dlugie: window.__dl.filter(d => d > 120) }));
  ok('M2 przy przybliżaniu mapa nie rysuje się od nowa i żadna klatka nie stoi dłużej niż 120 ms', r1.nowe === 0 && r1.dlugie.length === 0, JSON.stringify(r1));
  ok('M3 w trakcie kółka przybliżenie płynie (zanim ręka stanie, jest już blisko celu)', zSrodek > 1.3, String(zSrodek));
  for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, 30); await p.waitForTimeout(40); }
  await p.waitForTimeout(1200);
  const z2 = await zm(), a2 = await pod();
  ok('M4 kółko w drugą stronę wraca do 100% (nie niżej) i dalej pod ręką ten sam projekt', z2 === 1 && !!a2 && a2.repo === a0.repo, JSON.stringify({ z2, a2 }));
  // the window's size still draws the map anew (a smaller browser window: the map fits again)
  const n0 = await p.evaluate(() => window.__n);
  await p.setViewportSize({ width: W - 200, height: H }); await p.waitForTimeout(1200);
  const n1 = await p.evaluate(() => window.__n), szer = await p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"]`); const s = w.querySelector('svg.map').getBoundingClientRect(), bd = w.querySelector('.wbody').getBoundingClientRect(); return [Math.round(s.width), Math.round(bd.width)]; }, mapa.id);
  ok('M5 mniejsze okno przeglądarki: mapa rysuje się od nowa i mieści się w oknie', n1 > n0 && szer[0] <= szer[1], JSON.stringify({ n0, n1, szer }));
  await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(800);
  // Ctrl + wheel over another window still steps its zoom (not the glide)
  const kat = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.dataset.type === 'kataster'); if (!w) return null; const r = w.querySelector('.wbody').getBoundingClientRect(); return { id: w.dataset.id, xy: [r.x + r.width / 2, r.y + r.height / 2] }; });
  if (kat) {
    await p.mouse.move(kat.xy[0], kat.xy[1]); await p.keyboard.down('Control'); await p.mouse.wheel(0, -100); await p.keyboard.up('Control'); await p.waitForTimeout(400);
    const zk = await p.evaluate((id) => window.__JASK.L.wins[id].z || 1, kat.id);
    ok('M6 Ctrl+kółko nad Katastrem dalej przybliża jego okno', zk > 1, String(zk));
    await p.keyboard.down('Control'); await p.mouse.wheel(0, 100); await p.keyboard.up('Control'); await p.waitForTimeout(300);
  }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
