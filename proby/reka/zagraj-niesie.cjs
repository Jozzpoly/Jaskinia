// „Do zagrania”: kafel gry przeniesiony ręką na okno „Gra” gra w nim (R16, jego 21 X: „prubowałem przerzucić przedmioty
// na scene, przeciagając je xDDDD”). Klik w „Zagraj” dalej gra. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  // zaznaczony jest zawsze ten sam projekt: domyślnie to ostatnio ruszany, więc 24 XII po commitach w ReflexBrain próba czytała co innego niż dzień wcześniej
  await p.locator('.jk-selb').click(); await p.waitForTimeout(300); await p.keyboard.type('JV Web'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  await p.locator('.jk-tab', { hasText: 'Granie' }).first().click(); await p.waitForTimeout(2500);
  const gra = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && e.dataset.type === 'gra'); if (!w) return null; const r = w.getBoundingClientRect(); return { id: w.dataset.id, xy: [r.x + r.width / 2, r.y + r.height / 2] }; });
  const projGry = () => p.evaluate((id) => { const J = window.__JASK; return J.L.wins[id].pin || J.store.sel; }, gra.id);
  const kafel = (wzor) => p.evaluate((wzor) => { const e = [...document.querySelectorAll('.play-tile')].find(x => x.offsetWidth && new RegExp(wzor).test(x.textContent)); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), zd = e.querySelector('.pt-sense'), s = (zd.offsetWidth ? zd : e.querySelector('.pt-name')).getBoundingClientRect(), /* mały kafel nie ma zdania (24 XII, ulozKafle): ręka łapie za nazwę */ g = e.querySelector('.pt-sig').getBoundingClientRect(), z = e.querySelector('.pt-play').getBoundingClientRect(); return { repo: e.dataset.repo, sens: [s.x + s.width / 2, s.y + s.height / 2], znak: [g.x + g.width / 2, g.y + g.height / 2], zagraj: [z.x + z.width / 2, z.y + z.height / 2] }; }, wzor);
  const nies = async (od, cel) => { await p.mouse.move(od[0], od[1]); await p.mouse.down(); await p.mouse.move(od[0] + 12, od[1] + 6, { steps: 3 }); await p.mouse.move(cel[0], cel[1], { steps: 16 }); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(1200); };
  const p0 = await projGry();
  const k1 = await kafel('ReflexBrain');
  if (!gra || !k1) { ok('A0 jest okno Gry i kafel ReflexBrain w „Do zagrania”', false, JSON.stringify({ gra: !!gra, k1: !!k1 })); await b.close(); return; }
  await nies(k1.sens, gra.xy);
  const p1 = await projGry();
  ok('A1 kafel z „Do zagrania” przeniesiony na okno „Gra”: gra w nim', p1 === k1.repo && p1 !== p0, JSON.stringify({ p0, p1, cel: k1.repo }));
  const k2 = await kafel('Combat Lab');
  if (k2) { await nies(k2.znak, gra.xy); const p2 = await projGry(); ok('A2 niesiony za znak gry (link) też gra w oknie', p2 === k2.repo, JSON.stringify({ p2, cel: k2.repo })); }
  const k3 = await kafel('JV Web');
  if (k3) { await p.mouse.click(k3.zagraj[0], k3.zagraj[1]); await p.waitForTimeout(1500); const p3 = await projGry(); ok('A3 zwykły klik w „Zagraj” dalej gra (bez niesienia)', p3 === k3.repo, JSON.stringify({ p3, cel: k3.repo })); }
  const k4 = await kafel('ReflexBrain');
  await p.mouse.click(k4.sens[0], k4.sens[1], { button: 'right' }); await p.waitForTimeout(400);
  const menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
  ok('A4 prawy klik na kaflu gry: menu projektu (Karta, Zagraj obok, Powiedz agentom)', /Zagraj w nowym oknie obok/.test(menu) && /Powiedz agentom/.test(menu), menu.slice(0, 120));
  await p.keyboard.press('Escape');
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
