// Gdzie dwie granice okien się spotykają, chwyt bierze obie, a kursor mówi o tym przed naciśnięciem (ślepa ręka I, 16 XII:
// na skrzyżowaniu kursor mówił tylko jeden kierunek i ruszała jedna granica). Jedno Ctrl+Z cofa obie. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  // a vertical border and a horizontal one that ends on it (Przegląd: map | Kataster, map over Puls)
  const g = await p.evaluate(() => {
    const dv = [...document.querySelectorAll('.jk-div.jk-dv')].map(e => e.getBoundingClientRect()), dh = [...document.querySelectorAll('.jk-div.jk-dh')].map(e => e.getBoundingClientRect());
    for (const v of dv) for (const h of dh) {
      const cx = (v.left + v.right) / 2, cy = (h.top + h.bottom) / 2;
      if (!(cy > v.top && cy < v.bottom && (Math.abs(h.right - cx) < 10 || Math.abs(h.left - cx) < 10))) continue;
      // a point on the vertical border far from every border that meets it
      const spot = dh.map(q => (q.top + q.bottom) / 2).filter(y => y > v.top && y < v.bottom);
      let best = null;
      for (let y = v.top + 30; y < v.bottom - 30; y += 10) { const d = Math.min(...spot.map(q => Math.abs(q - y))); if (!best || d > best.d) best = { y, d }; }
      return { kx: cx, ky: cy, srodekV: [cx, best.y] };
    }
    return null;
  });
  if (!g) { ok('A0 w układzie jest miejsce, gdzie granica kończy się na innej', false); await b.close(); return; }
  const kursor = (x, y) => p.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y]);
  const drzewo = () => p.evaluate(() => JSON.stringify(window.__JASK.L.tree));
  await p.mouse.move(g.srodekV[0], g.srodekV[1]); await p.waitForTimeout(100);
  const k0 = await kursor(g.srodekV[0], g.srodekV[1]);
  await p.mouse.move(g.kx, g.ky, { steps: 4 }); await p.waitForTimeout(120);
  const k1 = await kursor(g.kx, g.ky);
  ok('K1 nad samą granicą kursor mówi jeden kierunek, na spotkaniu dwóch granic: oba', k0 === 'col-resize' && k1 === 'move', `${k0} / ${k1}`);
  const t0 = await drzewo(), rs0 = await p.evaluate(() => JSON.stringify(Object.fromEntries([...document.querySelectorAll('section.win')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.id, [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]; }))));
  await p.mouse.down(); await p.mouse.move(g.kx + 70, g.ky + 50, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
  const rs1 = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('section.win')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.id, [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]; })));
  const r0 = JSON.parse(rs0), zmW = Object.keys(r0).filter(id => rs1[id] && rs1[id][2] !== r0[id][2]).length, zmH = Object.keys(r0).filter(id => rs1[id] && rs1[id][3] !== r0[id][3]).length;
  ok('K2 przeciągnięcie ze spotkania przesuwa obie granice (zmieniły się i szerokości, i wysokości okien)', zmW >= 2 && zmH >= 2, JSON.stringify({ zmW, zmH }));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  ok('K3 jedno Ctrl+Z cofa obie', (await drzewo()) === t0);
  // the middle of a border still moves only that border
  const t1 = await drzewo();
  await p.mouse.move(g.srodekV[0], g.srodekV[1]); await p.mouse.down(); await p.mouse.move(g.srodekV[0] + 50, g.srodekV[1] + 40, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const rs2 = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('section.win')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.id, [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]; })));
  const zmH2 = Object.keys(r0).filter(id => rs2[id] && rs2[id][3] !== r0[id][3]).length;
  ok('K4 chwyt w środku granicy dalej rusza tylko ją (wysokości stoją)', zmH2 === 0 && (await drzewo()) !== t1, String(zmH2));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
