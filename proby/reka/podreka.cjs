// Klawisze pod ręką, jak w Blenderze: N i T oraz klawisze Ściany idą do okna pod kursorem, bez klikania; Ctrl+A i A na
// Ścianie; „zawsze” na małych kartach; prawy klik na nazwie karty; N przy widoku „wszystko” nie ucina kart. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const okno = async (re) => p.evaluate((re) => {
    const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && !e.hidden && new RegExp(re).test(e.querySelector('.wtype')?.textContent || ''));
    if (!w) return null; const r = w.getBoundingClientRect(), pn = w.querySelector('.wpn');
    return { r: [r.x, r.y, r.width, r.height].map(Math.round), pn: !!pn && getComputedStyle(pn).display !== 'none', fokus: w.classList.contains('focused') };
  }, re);
  // A. N nad Katastrem, gdy fokus ma Mapa (klik w jej pasek)
  const m0 = await okno('Mapa'), k0 = await okno('Kataster');
  if (!m0 || !k0) { ok('A0 na starcie są Mapa i Kataster', false, JSON.stringify([m0, k0])); await b.close(); return; }
  await p.mouse.click(m0.r[0] + m0.r[2] * 0.5, m0.r[1] + 12); await p.waitForTimeout(200);
  await p.mouse.move(k0.r[0] + k0.r[2] / 2, k0.r[1] + k0.r[3] * 0.6); await p.waitForTimeout(100);
  await p.keyboard.press('n'); await p.waitForTimeout(700);
  const m1 = await okno('Mapa'), k1 = await okno('Kataster');
  ok('A1 N z kursorem nad Katastrem (kliknięta była Mapa): panel otwiera się w Katastrze, nie w Mapie', k1.pn && !m1.pn, JSON.stringify({ mapa: m1.pn, kataster: k1.pn }));
  ok('A2 okno pod ręką dostało fokus (to ono słucha klawiszy)', k1.fokus && !m1.fokus, JSON.stringify([m1.fokus, k1.fokus]));
  await p.keyboard.press('n'); await p.waitForTimeout(600);
  ok('A3 drugie N nad Katastrem chowa jego panel', !(await okno('Kataster')).pn);
  // B. Ściana: Spacja trzymana nad ścianą bez klikania w nią
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const sc = await p.evaluate(() => { const w = document.querySelector('.wall2'); const r = w.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const pustePunkt = async () => p.evaluate(([x, y, w, h]) => { for (let d = 0; d < Math.max(w, h) / 2; d += 17) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]]) { const xx = x + w / 2 + dx, yy = y + h / 2 + dy; const e = document.elementFromPoint(xx, yy); if (e && (e.classList.contains('wall2') || e.classList.contains('w2-grid') || e.classList.contains('w2-layer'))) return [xx, yy]; } return null; }, sc);
  const karta = async (i = 0) => p.evaluate((i) => { const e = [...document.querySelectorAll('.wall2 .wc')].filter(x => x.offsetWidth)[i]; const r = e.getBoundingClientRect(); return { k: e.dataset.k, r: [r.x, r.y, r.width, r.height] }; }, i);
  const kartaR = async (k) => p.evaluate((k) => { const e = document.querySelector(`.wall2 [data-k="${k}"]`); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, k);
  const fokusWScianie = async () => p.evaluate(() => !!document.querySelector('.wall2')?.contains(document.activeElement));
  const pu = await pustePunkt();
  const kk = await karta(0);
  ok('B0 fokus klawiatury nie jest w ścianie (klik był w zakładkę)', !(await fokusWScianie()));
  await p.mouse.move(pu[0], pu[1]); await p.waitForTimeout(100);
  await p.keyboard.down('Space'); await p.mouse.down(); await p.mouse.move(pu[0] + 110, pu[1] + 30, { steps: 8 }); await p.mouse.up(); await p.keyboard.up('Space'); await p.waitForTimeout(400);
  const kk2 = await kartaR(kk.k);
  const band = await p.evaluate(() => !!document.querySelector('.wall2 .band:not([hidden]), .wall2 .wband:not([hidden])'));
  ok('B1 Spacja trzymana nad ścianą bez klikania + lewy: widok jedzie za ręką, bez ramki zaznaczania', Math.abs(kk2[0] - kk.r[0] - 110) < 6 && Math.abs(kk2[1] - kk.r[1] - 30) < 6 && !band, JSON.stringify([kk.r.slice(0, 2).map(Math.round), kk2.slice(0, 2).map(Math.round), band]));
  // C. Shift+A nad ścianą, bez klikania
  const pu2 = await pustePunkt();
  await p.mouse.move(pu2[0], pu2[1]); await p.waitForTimeout(100);
  await p.keyboard.press('Shift+A'); await p.waitForTimeout(400);
  const menu = await p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText.replace(/\s+/g, ' ').slice(0, 60) : null; });
  ok('C1 Shift+A nad ścianą bez klikania: menu dodawania przy kursorze', !!menu && /Nowa notatka tutaj/.test(menu), String(menu));
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  // D. + i Home pod ręką
  const kd0 = await kartaR(kk.k);
  await p.mouse.move(pu2[0], pu2[1]);
  await p.keyboard.press('+'); await p.keyboard.press('+'); await p.waitForTimeout(400);
  const kd1 = await kartaR(kk.k);
  await p.keyboard.press('Home'); await p.waitForTimeout(700);
  const kd2 = await kartaR(kk.k);
  ok('D1 + nad ścianą przybliża, Home wraca do całości', kd1[2] > kd0[2] * 1.3 && kd2[2] < kd1[2] * 0.85, JSON.stringify([kd0[2], kd1[2], kd2[2]].map(Math.round)));
  // E. Ctrl+A nad ścianą: wszystkie karty, a nie tekst strony
  const ile = async () => p.evaluate(() => ({ kart: document.querySelectorAll('.wall2 .wc').length, zazn: document.querySelectorAll('.wall2 .wc.picked').length, tekst: String(window.getSelection() || '').length }));
  await p.keyboard.press('Control+a'); await p.waitForTimeout(300);
  const e1 = await ile();
  ok('E1 Ctrl+A nad ścianą: zaznaczone wszystkie karty, tekst strony nie', e1.kart > 3 && e1.zazn === e1.kart && e1.tekst === 0, JSON.stringify(e1));
  await p.keyboard.press('a'); await p.waitForTimeout(300);
  const e2 = await ile();
  await p.keyboard.press('a'); await p.waitForTimeout(300);
  const e3 = await ile();
  ok('E2 A (Blender) przy wszystkich zaznaczonych puszcza wszystkie, drugie A zaznacza znowu', e2.zazn === 0 && e3.zazn === e3.kart, JSON.stringify([e2.zazn, e3.zazn, e3.kart]));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // F. klik w tło ściany + F: bez pomarańczowej ramki wokół całej ściany
  const pu3 = await pustePunkt();
  await p.mouse.click(pu3[0], pu3[1]); await p.waitForTimeout(200);
  await p.keyboard.press('f'); await p.waitForTimeout(500);
  const ring = await p.evaluate(() => getComputedStyle(document.querySelector('.wall2')).boxShadow);
  ok('F1 po kliknięciu w ścianę i F nie ma ramki fokusu wokół całej ściany', ring === 'none', ring);
  // G. „zawsze” na małych kartach
  await p.mouse.move(pu3[0], pu3[1]);
  for (let i = 0; i < 4; i++) { await p.keyboard.press('-'); await p.waitForTimeout(120); }
  await p.waitForTimeout(400);
  await p.evaluate(() => { const a = [...window.__JASK.WALLS.values()][0]; a.sklad('wiek', 'zawsze'); });
  await p.waitForTimeout(500);
  const g1 = await p.evaluate(() => { const s = [...document.querySelectorAll('.wall2 .wc.lod-S')].filter(e => e.offsetWidth && !e.querySelector('.wc-sname.vert')); return { male: s.length, zWiekiem: s.filter(e => e.querySelector('.wc-sx .wc-meta')).length }; });
  ok('G1 „życie i wiek: zawsze”: każda mała karta pokazuje życie i wiek', g1.male > 0 && g1.zWiekiem === g1.male, JSON.stringify(g1));
  await p.evaluate(() => { const a = [...window.__JASK.WALLS.values()][0]; a.sklad('wiek', 'miesci'); });
  await p.waitForTimeout(300);
  const g2 = await p.evaluate(() => document.querySelectorAll('.wall2 .wc.lod-S .wc-sx').length);
  ok('G2 z powrotem „gdy się zmieści”: małe karty znów bez dopisku', g2 === 0, String(g2));
  await p.keyboard.press('Home'); await p.waitForTimeout(700);
  // H. prawy klik na nazwie karty: droga do panelu z lewej
  const nazwa = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wc .wc-name, .wall2 .wc .wc-sname')].find(x => x.offsetWidth); const r = e.getBoundingClientRect(); return [r.x + Math.min(12, r.width / 2), r.y + r.height / 2]; });
  await p.mouse.click(nazwa[0], nazwa[1], { button: 'right' }); await p.waitForTimeout(400);
  const hm = await p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText : ''; });
  ok('H1 prawy klik na nazwie karty: w menu „Co pokazują karty: skład kart”', /Co pokazują karty: skład kart/.test(hm), hm.replace(/\s+/g, ' ').slice(0, 120));
  if (/Co pokazują karty: skład kart/.test(hm)) { await p.locator('.jk-menu :text("Co pokazują karty: skład kart")').last().click(); await p.waitForTimeout(500); }
  const tOtw = async () => p.evaluate(() => { const t = document.querySelector('.wall-wrap > .wpn-l'); return !!t && !t.classList.contains('zw') && t.getBoundingClientRect().width > 150; });
  ok('H2 wybór otwiera panel T z lewej', await tOtw());
  // I. T nad ścianą bez klikania chowa panel; widok „wszystko” zostaje cały
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(400);
  const pu4 = await pustePunkt();
  await p.mouse.move(pu4[0], pu4[1]); await p.waitForTimeout(100);
  await p.keyboard.press('Home'); await p.waitForTimeout(700);
  await p.keyboard.press('t'); await p.waitForTimeout(600);
  ok('I1 T nad ścianą (fokus w zakładce) chowa panel z lewej', !(await tOtw()));
  // J. N przy widoku „wszystko”: karty dalej całe w oknie
  const pu5 = await pustePunkt();
  await p.mouse.move(pu5[0], pu5[1]); await p.keyboard.press('Home'); await p.waitForTimeout(800);
  await p.keyboard.press('n'); await p.waitForTimeout(900);
  const j1 = await p.evaluate(() => { const w = document.querySelector('.wall2'), r = w.getBoundingClientRect(), pn = w.closest('.win').querySelector('.wpn'); const cut = [...w.querySelectorAll('.wc')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + 2 || q.left < r.left - 2 || q.bottom > r.bottom + 2 || q.top < r.top - 2); }).map(e => e.dataset.k); return { pn: !!pn && getComputedStyle(pn).display !== 'none', szer: Math.round(r.width), uciete: cut.slice(0, 5), ile: cut.length }; });
  ok('J1 N nad ścianą z widokiem „wszystko”: panel stoi, żadna karta nie wychodzi za okno', j1.pn && j1.ile === 0, JSON.stringify(j1));
  await p.keyboard.press('n'); await p.waitForTimeout(500);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
