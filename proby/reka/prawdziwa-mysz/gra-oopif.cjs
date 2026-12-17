// Czy ręka nad grą daje jej klawisze także wtedy, gdy ramka gry żyje w osobnym procesie (jak u Jozza: gra z github.io
// w Jaskini z workers.dev, przeglądarka z izolacją stron)? Ruch myszy jest prawdziwy (XTest przez system okien), nie
// wstrzyknięty przez CDP: wstrzyknięty trafia prosto do ramki i rodzic go nie słyszy (Opus Code w Edge, 16 XII: 0 zdarzeń;
// tu z CDP i izolacją też 0). Tylko GET. Uruchom: xvfb-run -s "-screen 0 1400x900x24" node gra-oopif.cjs <adres>
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const BAZA = process.argv[2];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--site-per-process', '--window-position=0,0', '--window-size=1366,860'] });
  const ctx = await b.newContext({ viewport: null });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch {} });
  const p = await ctx.newPage();
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const name = await p.evaluate(() => { const r = Object.values(window.__BIB.R).find(x => x && x.pages && !x.tab && /JV-Box3D-Web/.test(x.name)); return r && r.name; });
  await p.evaluate(n => window.__BIB.HOOK.play(window.__BIB.R[n]), name);
  for (let i = 0; i < 60; i++) { if (p.frames().some(f => f !== p.mainFrame() && /github\.io/.test(f.url()))) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(1500);
  const cdp = await b.newBrowserCDPSession();
  const { targetInfos } = await cdp.send('Target.getTargets');
  ok('ramka gry żyje w osobnym procesie (izolacja stron)', targetInfos.some(t => t.type === 'iframe' && /github\.io/.test(t.url)));
  // klawisze najpierw zabrane grze, jak po kliknięciu gdzie indziej
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); window.focus(); window.__wejscia = 0;
    const f = [...document.querySelectorAll('section.win iframe')].find(f => /github\.io/.test(f.src));
    f.addEventListener('pointerenter', () => window.__wejscia++); });
  const g = await p.evaluate(() => { const f = [...document.querySelectorAll('section.win iframe')].find(f => /github\.io/.test(f.src)); const r = f.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, sx: window.screenX, sy: window.screenY, gora: window.outerHeight - window.innerHeight, bok: window.outerWidth - window.innerWidth, aktywna: document.activeElement === f }; });
  ok('przed ruchem klawisze nie są u gry', !g.aktywna);
  const ex = x => Math.round(g.sx + g.bok / 2 + x), ey = y => Math.round(g.sy + g.gora - g.bok / 2 + y);
  const mysz = (a, c) => execFileSync('python3', [__dirname + '/mysz.py', ...[...a, ...c].map(String), '25']);
  mysz([ex(g.x - 60), ey(g.y + g.h / 2)], [ex(g.x - 59), ey(g.y + g.h / 2)]); await p.waitForTimeout(300);
  mysz([ex(g.x - 60), ey(g.y + g.h / 2)], [ex(g.x + g.w / 2), ey(g.y + g.h / 2)]); await p.waitForTimeout(700);
  const s = await p.evaluate(() => { const f = [...document.querySelectorAll('section.win iframe')].find(f => /github\.io/.test(f.src));
    return { wejscia: window.__wejscia, hover: f.matches(':hover'), fokus: document.activeElement === f, klasa: f.closest('section.win').classList.contains('gra-ma-klawisze') }; });
  ok('rodzic słyszy wejście ręki nad ramkę (pointerenter, :hover)', s.wejscia > 0 && s.hover, JSON.stringify(s));
  ok('gra dostaje klawisze bez klikania', s.fokus && s.klasa);
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
