// Projekt bez wersji do zagrania nie kończy na GitHubie: w jego menu „Chcę w to zagrać” otwiera słowo do agentów przy nim,
// z gotowym zdaniem (S5, jego 17 X; zbiór 16 XII, wiersz 23). Nic nie wychodzi bez jego „Wyślij”. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  const posty = [];
  await ctx.route('**/*', r => { if (['GET', 'HEAD'].includes(r.request().method())) return r.continue(); posty.push(r.request().url()); return r.fulfill({ status: 405, body: '' }); });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2200);
  const menu = () => p.evaluate(() => [...document.querySelectorAll('.jk-menu .mi')].filter(e => e.offsetWidth).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  // the map's plots, one by one: which have „Zagraj”, which „Chcę w to zagrać”
  const dzialki = await p.evaluate(() => [...document.querySelectorAll('svg.map g.parcel')].map(g => { const r = g.getBoundingClientRect(); return { n: g.dataset.repo, xy: [r.x + Math.min(12, r.width / 2), r.y + Math.min(12, r.height / 2)], ok: r.width > 6 && r.height > 6 }; }).filter(x => x.ok));
  let z = null, c = null, oba = false;
  for (const d of dzialki) {
    await p.mouse.click(d.xy[0], d.xy[1], { button: 'right' }); await p.waitForTimeout(150);
    const m = await menu();
    const maZ = m.some(x => /^Zagraj/.test(x)), maC = m.some(x => /Chcę w to zagrać/.test(x));
    if (maZ && maC) oba = true;
    if (maZ && !z) z = d; if (maC && !c) c = d;
    await p.keyboard.press('Escape'); await p.waitForTimeout(80);
    if (z && c) break;
  }
  ok('C1 projekt z wersją do zagrania ma „Zagraj”, a projekt bez niej „Chcę w to zagrać”; nigdy oba naraz', !!z && !!c && !oba, JSON.stringify({ z: z && z.n, c: c && c.n, oba }));
  if (c) {
    await p.mouse.click(c.xy[0], c.xy[1], { button: 'right' }); await p.waitForTimeout(150);
    await p.locator('.jk-menu .mi', { hasText: 'Chcę w to zagrać' }).first().click(); await p.waitForTimeout(500);
    const s = await p.evaluate(() => { const ta = [...document.querySelectorAll('textarea.jk-in')].pop(); const pop = ta && ta.closest('[role="dialog"], .jk-pop, .jk-uwaga, div'); return { jest: !!ta, tekst: ta ? ta.value : '', fokus: document.activeElement === ta, przy: (pop?.innerText || '').replace(/\s+/g, ' ').slice(0, 200) }; });
    ok('C2 „Chcę w to zagrać” otwiera słowo przy tym projekcie z gotowym zdaniem, kursor w polu na końcu', s.jest && /^Chcę w to zagrać/.test(s.tekst) && s.fokus, JSON.stringify(s));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok('C3 nic nie poszło do domu bez „Wyślij”', posty.length === 0, posty.join(', '));
  }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
