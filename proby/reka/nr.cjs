// Działka za mała na swoje imię nie pokazuje samego „nr N” (ślepa ręka F na telefonie, 16 XII: „nr 2”, „nr 4”, „nr 11”
// bez nazwy). Telefon (iPhone 13) i biurko 1366. Tylko GET.
const { chromium, devices } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const policz = () => {
  const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
  const out = { dzialek: 0, samNr: [], zImieniem: 0, nrZImieniem: 0 };
  for (const p of document.querySelectorAll('svg.map g.parcel')) {
    if (!p.getBoundingClientRect().width) continue;
    out.dzialek++;
    const im = vis(p.querySelector('text.pname')), nr = vis(p.querySelector('text.pno')), gr = vis(p.querySelector('path.pplay'));
    if (im) out.zImieniem++;
    if (im && nr) out.nrZImieniem++;
    if (!im && (nr || gr)) out.samNr.push(p.dataset.repo + (nr ? ' ' + p.querySelector('text.pno').textContent : ' ▶'));
  }
  return out;
};
(async () => {
  const b = await chromium.launch();
  for (const [nazwa, opcje] of [['telefon', { ...devices['iPhone 13'] }], ['1366', { viewport: { width: 1366, height: 768 } }]]) {
    const ctx = await b.newContext(opcje);
    await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
    await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch {} });
    const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
    await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1800);
    const s = await p.evaluate(policz);
    ok(`${nazwa}: żadna działka nie pokazuje samego numeru ani samego ▶ bez imienia`, s.dzialek > 0 && s.samNr.length === 0, JSON.stringify(s));
    ok(`${nazwa}: działki z imieniem dalej mają numer`, s.nrZImieniem > 0 || nazwa === 'telefon', `${s.nrZImieniem} z ${s.zImieniem}`);
    if (OUT) await p.screenshot({ path: `${OUT}-${nazwa}.png` });
    ok(`${nazwa}: bez błędów strony`, bledy.length === 0, bledy.join(' / ').slice(0, 160));
    await ctx.close();
  }
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
