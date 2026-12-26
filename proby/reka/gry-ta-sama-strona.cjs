// MultiWorld i Tysiąc w oknie Jaskini (S3, G1; jego 13 X: „klikam zakładkę graj a tam już czeka na mnie świat (…)
// z prostym kliknięciem projekt z grywalną wersją”). Dane mówią „tylko w osobnej karcie”, bo ramka dzieliła pamięć gry
// (ich linie, 19–20 X, gdy Jaskinia stała na github.io). Nowa Jaskinia i obie gry stoją pod jozzpoly.workers.dev: to ta
// sama strona (workers.dev jest sufiksem publicznym), a ramka tej samej strony ma tę samą pamięć co karta gry. Pod adresem
// domu gry grają więc w oknie; na innej stronie (np. kopia na 127.0.0.1) zostają w karcie, jak mówią dane.
// Argumenty: adres, folder na zrzuty, [katalog public/ do podłożenia pod adres domu przed scaleniem]. Biurko 1366×768.
// Tylko GET; adresy gier to pusta plansza, WebSockety zamknięte: nic nie łączy się z serwerami gier.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BAZA = process.argv[2], OUT = process.argv[3], PODLOZ = process.argv[4];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 50); });
const TA_SAMA = /\.jozzpoly\.workers\.dev$/.test(new URL(BAZA).hostname);
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

(async () => {
  const b = await chromium.launch();
  const nowe = [], bledy = [];
  // each look starts in a fresh browser: a game played in a window stays in the layout and would shrink the map
  const otworz = async () => {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
    await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
    await ctx.routeWebSocket(/.*/, s => s.close());
    await ctx.route(u => !u.href.startsWith(BAZA), r => r.request().resourceType() !== 'document' ? r.fallback()
      : r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>gra</title><body style="background:#123;color:#fff">gra</body>' }));
    if (PODLOZ) await ctx.route(u => u.href.startsWith(BAZA + '/jaskinia/'), r => {
      const rel = new URL(r.request().url()).pathname.replace(/^\/+/, '');
      let f = path.join(PODLOZ, rel); if (rel.endsWith('/')) f = path.join(f, 'index.html');
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fallback();
      return r.fulfill({ status: 200, contentType: TYP[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
    const p = await ctx.newPage(); p.on('pageerror', e => bledy.push(e.message));
    ctx.on('page', np => nowe.push(np));
    await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    return p;
  };
  // the map redraws itself (live data), so the hand clicks where the tile is now rather than waiting on one element
  const naKafel = async (p, krotka) => {
    const bb = await p.evaluate(k => { const g = [...document.querySelectorAll('section.win:not([hidden]) g.parcel')].find(x => x.textContent.includes(k) && x.getBoundingClientRect().width > 10); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; }, krotka);
    if (!bb) throw new Error('nie ma kafla ' + krotka);
    await p.mouse.click(bb.x, bb.y); await p.waitForTimeout(700);
  };
  let p = null;
  for (const [krotka, adres] of [['MultiWorld', 'cloudflare-multiplayer-lab'], ['Tysiąc', 'tysiac-the-game']]) {
    // the hand: the tile on the map, then „Zagraj” on the project's card
    p = await otworz(); const przed = nowe.length;
    await naKafel(p, krotka);
    const st = await p.evaluate(adres => {
      const a = [...document.querySelectorAll('section.win:not([hidden]) a[href]')].find(x => x.href.includes(adres) && /Zagraj/.test(x.textContent));
      return a ? { karta: a.classList.contains('gra-karta'), tytul: a.title } : null;
    }, adres);
    if (!st) { ok(`${krotka}: „Zagraj” na karcie projektu`, false, 'nie ma linku'); await p.context().close(); p = null; continue; }
    await p.locator(`section.win:not([hidden]) a[href*="${adres}"]`).filter({ hasText: 'Zagraj' }).first().click(); await p.waitForTimeout(1200);
    const ramka = await p.evaluate(adres => [...document.querySelectorAll('section.win:not([hidden]) iframe')].some(f => (f.getAttribute('src') || '').includes(adres)), adres);
    const kart = nowe.length - przed; // tabs „Zagraj” opened
    await p.context().close();
    // the „Granie” layout: its game window follows the selection
    p = await otworz();
    await naKafel(p, krotka);
    await p.locator('.jk-tab').filter({ hasText: 'Granie' }).first().click(); await p.waitForTimeout(1200);
    const okno = await p.evaluate(adres => {
      const w = [...document.querySelectorAll('section.win:not([hidden])')].find(x => /^Gra$/.test(((x.querySelector('.tn') || {}).textContent || '').trim()));
      if (!w) return null;
      return { ramka: [...w.querySelectorAll('iframe')].some(f => (f.getAttribute('src') || '').includes(adres)), nota: [...w.querySelectorAll('.jl-note')].map(x => x.textContent).join(' | ') };
    }, adres);
    if (TA_SAMA) {
      ok(`${krotka} pod adresem domu: „Zagraj” z karty bez „w nowej karcie”, gra w oknie Jaskini, bez nowej karty`, !st.karta && ramka && kart === 0, `↗ ${st.karta}; ramka ${ramka}; nowych kart ${kart}`);
      ok(`${krotka}: okno „Gra” w Graniu gra od razu, bez zdania „tylko w osobnej karcie”`, !!okno && okno.ramka && !/tylko w osobnej karcie/.test(okno.nota), JSON.stringify(okno).slice(0, 160));
    } else {
      ok(`${krotka} na innej stronie (${new URL(BAZA).hostname}): zostaje w osobnej karcie i mówi to przed kliknięciem`, st.karta && !ramka && kart === 1, `↗ ${st.karta}; ramka ${ramka}; nowych kart ${kart}`);
      ok(`${krotka} na innej stronie: okno „Gra” mówi, że gra działa tylko w osobnej karcie`, !!okno && !okno.ramka && /tylko w osobnej karcie/.test(okno.nota), JSON.stringify(okno).slice(0, 160));
    }
    if (krotka !== 'Tysiąc') { await p.context().close(); p = null; }
  }
  ok('bez błędów strony', bledy.length === 0, bledy.slice(0, 2).join(' | '));
  if (p) { await p.screenshot({ path: OUT + '/gry-ta-sama-strona.png' }); await p.context().close(); }
  await b.close();
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})();
