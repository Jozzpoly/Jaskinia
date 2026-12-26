// R17 na mapie i w Katastrze: menu rodziny i pustej mapy. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const menu = async () => p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText.replace(/\s+/g, ' ').trim() : null; });
  const zamknij = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(250); };
  const pt = async (sel, fx = 0.5, fy = 0.5) => p.evaluate(([sel, fx, fy]) => { const e = [...document.querySelectorAll(sel)].find(x => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width * fx, r.y + r.height * fy]; }, [sel, fx, fy]);
  // A. etykieta rodziny na mapie
  const a = await pt('.jk-map g.district[data-fam] .district-label');
  await p.mouse.click(a[0], a[1], { button: 'right' }); await p.waitForTimeout(400);
  const m1 = await menu();
  ok('A1 prawy klik na nazwie rodziny na mapie: menu rodziny', /·\s*\d+\s*świat/i.test(m1 || '') && /Powiedz agentom o rodzinie/.test(m1 || ''), m1 && m1.slice(0, 160));
  ok('A2 menu ma „Zagraj coś z tej rodziny” i „Przybliż tę rodzinę”', /Zagraj coś z tej rodziny/.test(m1 || '') && /Przybliż tę rodzinę/.test(m1 || ''));
  // A3. przybliż
  await p.locator('.jk-menu :text("Przybliż tę rodzinę")').first().click(); await p.waitForTimeout(700);
  const z = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Mapa/.test(e.querySelector('.wtype')?.textContent || '')); const zv = w.querySelector('.wzv'); const b = w.querySelector('.wbody').getBoundingClientRect(); const g = w.querySelector('.jk-map g.district[data-fam]'); return { zv: zv && zv.textContent, b: [b.x, b.y], f: g && [g.getBoundingClientRect().x, g.getBoundingClientRect().y] }; });
  ok('A3 okno mapy przybliżone (powyżej 100%) i rodzina przy lewym górnym rogu', z.zv && parseInt(z.zv) > 100 && z.f && Math.abs(z.f[0] - z.b[0]) < 30 && Math.abs(z.f[1] - z.b[1]) < 30, JSON.stringify(z));
  // A4. cała mapa w oknie z menu pustej mapy
  await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Mapa/.test(e.querySelector('.wtype')?.textContent || '')); const bd = w.querySelector('.wbody'); bd.scrollTop = 1e6; bd.scrollLeft = 0; }); await p.waitForTimeout(200);
  const leg = await pt('.jk-map .jk-legend', 0.02, 0.5);
  if (leg) { await p.mouse.click(leg[0], leg[1], { button: 'right' }); await p.waitForTimeout(400); }
  const m2 = await menu();
  ok('A4 prawy klik na pustym miejscu mapy: menu mapy z „Cała mapa w oknie”', /Mapa działek/i.test(m2 || '') && /Cała mapa w oknie/.test(m2 || ''), m2 && m2.slice(0, 200));
  if (m2) { await p.locator('.jk-menu :text("Cała mapa w oknie")').first().click().catch(() => {}); await p.waitForTimeout(600); }
  const zv2 = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Mapa/.test(e.querySelector('.wtype')?.textContent || '')); return w.querySelector('.wzv')?.textContent; });
  ok('A5 po „Cała mapa w oknie” powiększenie 100%', /100/.test(zv2 || ''), zv2);
  // B. losowa gra z rodziny
  const a2 = await pt('.jk-map g.district[data-fam] .district-label');
  await p.mouse.click(a2[0], a2[1], { button: 'right' }); await p.waitForTimeout(400);
  const fam = await p.evaluate(() => [...document.querySelectorAll('.jk-map g.district[data-fam]')][0].dataset.fam);
  await p.locator('.jk-menu :text("Zagraj coś z tej rodziny")').first().click(); await p.waitForTimeout(1500);
  const gra = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^Gra/.test((e.querySelector('.wtype')?.textContent || '').trim())); return w ? w.querySelector('.whead').innerText.replace(/\s+/g, ' ') : null; });
  const wyb = await p.evaluate(() => (document.querySelector('.jk-selb b')?.textContent || '').trim());
  const wRodzinie = await p.evaluate(([fam, wyb]) => { const g = document.querySelector(`.jk-map g.district[data-fam="${fam}"]`); const n = (s) => (s || '').replace(/\s+/g, '').toLowerCase(); return !!g && [...g.querySelectorAll('.parcel')].some(x => n(x.textContent).includes(n(wyb)) || x.dataset.repo === wyb); }, [fam, wyb]);
  ok('B1 „Zagraj coś z tej rodziny”: okno gry gra projekt z tej rodziny', !!gra && wRodzinie, (gra || '').slice(0, 60) + ' | ' + wyb);
  // C. działka dalej daje menu projektu
  await zamknij();
  await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /^Gra/.test((e.querySelector('.wtype')?.textContent || '').trim())); w?.querySelector('[title="Zamknij okno"]')?.click(); });
  await p.waitForTimeout(500);
  const c = await pt('.jk-map .parcel .body');
  await p.mouse.click(c[0], c[1], { button: 'right' }); await p.waitForTimeout(400);
  const m3 = await menu();
  ok('C1 działka: dalej menu projektu (Karta projektu)', /Karta projektu/.test(m3 || '') && !/Zagraj coś z tej rodziny/.test(m3 || ''), m3 && m3.slice(0, 120));
  await zamknij();
  // D. Kataster: nagłówek rodziny
  const d = await pt('.kataster .fam-h h3');
  await p.mouse.click(d[0], d[1], { button: 'right' }); await p.waitForTimeout(400);
  const m4 = await menu();
  ok('D1 nagłówek rodziny w Katastrze: menu rodziny bez „Przybliż”', /Powiedz agentom o rodzinie/.test(m4 || '') && !/Przybliż tę rodzinę/.test(m4 || ''), m4 && m4.slice(0, 160));
  await zamknij();
  // E. tekst w wierszu Katastru: bez naszego menu
  await p.evaluate(() => { const h = document.querySelector('.kataster .krow .khead'); h && h.click(); }); await p.waitForTimeout(500);
  const e1 = await pt('.kataster .krow.open .kdet p, .kataster .krow.open .kdet div', 0.3, 0.5);
  if (e1) { await p.mouse.click(e1[0], e1[1], { button: 'right' }); await p.waitForTimeout(300); }
  const m5 = await menu();
  ok('E1 tekst w rozwiniętym wierszu: bez menu Jaskini (zostaje menu przeglądarki)', e1 ? m5 === null : true, e1 ? (m5 || 'brak menu') : 'brak rozwiniętego wiersza');
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
