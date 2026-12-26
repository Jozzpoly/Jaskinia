// Dymek czatu w pasku okna cichy do najechania (jak narzędzia okna); uchwyt czatu tylko pod ręką. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.mouse.move(W - 5, H - 5); await p.waitForTimeout(300);
  const widac = await p.evaluate(() => [...document.querySelectorAll('.whead > .wcz')].filter(e => !e.hidden && e.offsetWidth && +getComputedStyle(e).opacity > 0.5).length);
  ok('A1 bez najechania żaden dymek czatu nie świeci w paskach okien', widac === 0, String(widac));
  const k = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Kataster/.test(e.querySelector('.wtype')?.textContent || '')); const r = w.querySelector('.whead').getBoundingClientRect(); return [r.x + r.width * 0.5, r.y + r.height / 2, w.dataset.id]; });
  await p.mouse.move(k[0], k[1]); await p.waitForTimeout(400);
  const nad = await p.evaluate((id) => { const e = document.querySelector(`section.win[data-id="${id}"] .whead > .wcz`); return e ? +getComputedStyle(e).opacity : -1; }, k[2]);
  ok('A2 najechany pasek Katastru pokazuje swój dymek', nad > 0.9, String(nad));
  await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .whead > .wcz`).click(), k[2]); await p.waitForTimeout(700);
  await p.mouse.move(W - 5, H - 5); await p.waitForTimeout(400);
  const on = await p.evaluate((id) => { const e = document.querySelector(`section.win[data-id="${id}"] .whead > .wcz`); return { op: +getComputedStyle(e).opacity, on: e.classList.contains('on'), czat: !!document.querySelector(`section.win[data-id="${id}"] .wczat`) }; }, k[2]);
  ok('B1 otwarty czat: jego dymek świeci także bez najechania (tak się go zamyka)', on.on && on.op > 0.9 && on.czat, JSON.stringify(on));
  const grip = await p.evaluate((id) => { const u = document.querySelector(`section.win[data-id="${id}"] .wczat-u`); return u ? { op: +getComputedStyle(u, '::after').opacity, cur: getComputedStyle(u).cursor } : null; }, k[2]);
  ok('B2 brzeg czatu: bez ręki pasek uchwytu niewidoczny, kursor mówi, że się ciągnie', grip && grip.op === 0 && grip.cur === 'ns-resize', JSON.stringify(grip));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
