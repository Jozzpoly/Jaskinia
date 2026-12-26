// O4 na Ścianie: z bliska karta staje się całą kartą projektu (więcej treści, nie większa karta); dalej da się ją
// przesunąć, a po oddaleniu wraca zwykła karta. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const c = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wc')].filter(x => x.offsetWidth)[1]; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, k: e.dataset.k, nazwa: e.dataset.repo }; });
  const karta = async () => p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`); const r = e.getBoundingClientRect(); return { lod: [...e.classList].find(x => x.startsWith('lod-')), w: Math.round(r.width), h: Math.round(r.height), tekst: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 4000), x: r.x, y: r.y }; }, c.k);
  const k0 = await karta();
  await p.mouse.move(c.x, c.y);
  let k1 = k0;
  for (let i = 0; i < 20 && k1.lod !== 'lod-XXL'; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(160); k1 = await karta(); }
  await p.waitForTimeout(500); k1 = await karta();
  ok('A1 przybliżona karta staje się kartą projektu (poziom XXL)', k1.lod === 'lod-XXL', JSON.stringify({ lod: k1.lod, w: k1.w, h: k1.h }));
  ok('A2 w niej treść karty projektu: „Po co to jest” albo README i guziki', /Po co to jest|README mówi/.test(k1.tekst) && /Otwórz na GitHubie|Zagraj/.test(k1.tekst), k1.tekst.slice(0, 140));
  // drag it by its body (a spot without buttons or links)
  const pkt = await p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`), r = e.getBoundingClientRect(), s = e.closest('.wall2').getBoundingClientRect(); /* z dala od brzegu Ściany: tam widok idzie za ręką */ for (let yy = Math.max(r.y, s.y + 30) + 20; yy < Math.min(r.y + r.height, s.bottom - 70) - 10; yy += 13) for (let xx = Math.max(r.x, s.x + 30) + 20; xx < Math.min(r.x + r.width, s.right - 70) - 10; xx += 17) { const t = document.elementFromPoint(xx, yy); if (t && e.contains(t) && !t.closest('a, button, input, select, textarea')) return [xx, yy]; } return null; }, c.k);
  if (pkt) {
    await p.mouse.move(pkt[0], pkt[1]); await p.mouse.down(); await p.mouse.move(pkt[0] + 40, pkt[1] + 30, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
    const k2 = await karta();
    ok('A3 kartę projektu na Ścianie dalej przesuwa się ręką', Math.abs(k2.x - k1.x - 40) < 6 && Math.abs(k2.y - k1.y - 30) < 6, JSON.stringify([[k1.x, k1.y], [k2.x, k2.y]].map(a => a.map(Math.round))));
  } else ok('A3 jest gdzie złapać kartę', false);
  await p.keyboard.press('Home'); await p.waitForTimeout(800);
  const k3 = await karta();
  ok('B1 po „pokaż wszystko” wraca zwykła karta', k3.lod !== 'lod-XXL' && !/README mówi/.test(k3.tekst), JSON.stringify({ lod: k3.lod, w: k3.w }));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
