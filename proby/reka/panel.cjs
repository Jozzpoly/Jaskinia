// N: panel z kartą projektu w oknach (jego 15 XII 23:28, Blender). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  // zaznaczony jest zawsze ten sam projekt: domyślnie to ostatnio ruszany, więc 24 XII po commitach w ReflexBrain próba czytała co innego niż dzień wcześniej
  await p.locator('.jk-selb').click(); await p.waitForTimeout(300); await p.keyboard.type('JV Web'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  const okno = async (re) => p.evaluate((re) => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && !e.hidden && new RegExp(re).test(e.querySelector('.wtype')?.textContent || '')); if (!w) return null; const r = w.getBoundingClientRect(), bd = w.querySelector('.wbody').getBoundingClientRect(), pn = w.querySelector('.wpn'); const pr = pn && pn.getBoundingClientRect(); return { r: [r.x, r.y, r.width, r.height].map(Math.round), body: Math.round(bd.width), pn: pn && getComputedStyle(pn).display !== 'none' ? { w: Math.round(pr.width), x: Math.round(pr.x), tekst: (pn.innerText || '').slice(0, 40).replace(/\s+/g, ' ') } : null, sx: w.querySelector('.wbody').scrollWidth > w.querySelector('.wbody').clientWidth + 2, id: w.dataset.id }; }, re);
  const m0 = await okno('Mapa');
  const widacPaneli = await p.evaluate(() => [...document.querySelectorAll('.wpn')].filter(e => getComputedStyle(e).display !== 'none').length);
  ok('A0 na starcie żaden panel N nie stoi na ekranie (zamknięty nic nie zostawia)', widacPaneli === 0, String(widacPaneli));
  // fokus na Mapie: klik w pasek okna
  await p.mouse.click(m0.r[0] + m0.r[2] * 0.5, m0.r[1] + 12); await p.waitForTimeout(200);
  await p.keyboard.press('n'); await p.waitForTimeout(700);
  const m1 = await okno('Mapa');
  ok('A1 N w Mapie: obok mapy staje panel z kartą zaznaczonego projektu', m1.pn && m1.pn.w >= 240 && /JV Web/.test(m1.pn.tekst), JSON.stringify(m1.pn));
  ok('A2 mapa zrobiła miejsce (węższa treść, bez przewijania w bok)', m1.body < m0.body - 200 && !m1.sx, JSON.stringify([m0.body, m1.body, m1.sx]));
  // zaznacz inny projekt na mapie
  const parc = await p.evaluate(() => { const e = [...document.querySelectorAll('.jk-map .parcel')].find(x => /planet-matter-lab/i.test(x.dataset.repo || '')) || [...document.querySelectorAll('.jk-map .parcel')][3]; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.dataset.repo]; });
  await p.mouse.click(parc[0], parc[1]); await p.waitForTimeout(700);
  const m2 = await okno('Mapa');
  ok('B1 klik w inną działkę: panel pokazuje jej kartę', m2.pn && !/^JV Web/.test(m2.pn.tekst), JSON.stringify([parc[2], m2.pn && m2.pn.tekst]));
  // granica panelu ręką
  const gx = m2.pn.x, gy = m2.r[1] + m2.r[3] / 2;
  await p.mouse.move(gx + 1, gy); await p.mouse.down(); await p.mouse.move(gx - 79, gy, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
  const m3 = await okno('Mapa');
  ok('C1 granica pociągnięta o 80 px: panel szerszy o 80', Math.abs(m3.pn.w - (m2.pn.w + 80)) <= 3, JSON.stringify([m2.pn.w, m3.pn.w]));
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const m4 = await okno('Mapa');
  ok('C2 po przeładowaniu panel stoi tak samo (otwarty, ta sama szerokość)', m4.pn && Math.abs(m4.pn.w - m3.pn.w) <= 2, JSON.stringify(m4.pn));
  // N jeszcze raz chowa
  await p.mouse.click(m4.r[0] + m4.r[2] * 0.5, m4.r[1] + 12); await p.waitForTimeout(200);
  await p.keyboard.press('n'); await p.waitForTimeout(600);
  const m5 = await okno('Mapa');
  ok('D1 drugie N chowa panel i oddaje miejsce mapie', !m5.pn && m5.body >= m0.body - 2, JSON.stringify([m5.pn, m5.body, m0.body]));
  // N w polu wyszukiwania Katastru nie przełącza
  const q = await p.evaluate(() => { const i = document.querySelector('.kataster .ksearch input'); const r = i.getBoundingClientRect(); return [r.x + 20, r.y + r.height / 2]; });
  await p.mouse.click(q[0], q[1]); await p.keyboard.type('n'); await p.waitForTimeout(400);
  const k1 = await okno('Kataster');
  ok('E1 litera n w polu szukania Katastru nie otwiera panelu', !k1.pn, JSON.stringify(k1.pn));
  await p.keyboard.press('Backspace');
  // menu okna i guzik w pasku
  const k0 = await okno('Kataster');
  await p.mouse.click(k0.r[0] + 140, k0.r[1] + 12, { button: 'right' }); await p.waitForTimeout(400);
  const menu = await p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText.replace(/\s+/g, ' ') : ''; });
  ok('E2 menu okna ma „Panel z kartą projektu” ze skrótem N', /Panel z kartą projektu/.test(menu) && /\bN\b/.test(menu), menu.slice(0, 120));
  await p.keyboard.press('Escape');
  const guziki = await p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => e.offsetWidth).map(w => [(w.querySelector('.wtype')?.textContent || '').trim().slice(0, 14), !!w.querySelector('.b-pn') && !w.querySelector('.b-pn').hidden]));
  ok('E3 guzik panelu w pasku jest przy Mapie i Katastrze, a przy Karcie go nie ma', guziki.some(g => /Mapa/.test(g[0]) && g[1]) && guziki.some(g => /Kataster/.test(g[0]) && g[1]) && guziki.some(g => /Karta/.test(g[0]) && !g[1]), JSON.stringify(guziki));
  // G. okno gry: guzik panelu w pasku pokazuje kartę gry
  const jv = await p.evaluate(() => { const e = [...document.querySelectorAll('.jk-map .parcel')].find(x => /JV-Box3D-Web-experiment/.test(x.dataset.repo || '')); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.click(jv[0], jv[1]); await p.waitForTimeout(500);
  await p.locator('.jk-selplay').first().click(); await p.waitForTimeout(1800);
  const g0 = await okno('^\\s*Gra');
  if (g0) {
    await p.evaluate((id) => document.querySelector(`section.win[data-id="${id}"] .b-pn`).click(), g0.id); await p.waitForTimeout(800);
    const g1 = await okno('^\\s*Gra');
    const bok = await p.evaluate(() => { const e = [...document.querySelectorAll('section.win.przy')].find(x => x.offsetWidth); return e && [e.dataset.type, Math.round(e.getBoundingClientRect().width)]; }); // od 22 XII panel przy grze jest oknem przyklejonym do jej boku (50b-przy-oknie.js), nie panelem N
    ok('G1 okno gry: guzik ⓘ otwiera panel przyklejony do boku gry (dla JV są to jego suwaki)', bok && bok[1] >= 240, JSON.stringify([g0.body, g1.body, bok]));
  } else ok('G1 okno gry stoi', false);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
