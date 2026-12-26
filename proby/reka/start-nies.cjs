// R16 na Starcie: kafel Przestrzeni niesiony nad inne okno (ciekły i stały), podpowiedź, skutek, powrót kafla. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyniki = []; const ok = (n, c, d) => { wyniki.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Start' }).first().click(); await p.waitForTimeout(2500);
  const prz = async () => p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Przestrzeń/.test(e.querySelector('.wtype')?.textContent || '')); const r = w.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const winRect = async (re) => p.evaluate((re) => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && new RegExp(re).test(e.querySelector('.wtype')?.textContent || '')); if (!w) return null; const r = w.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, w.className]; }, re);
  // środek kafla po napisie (w oknie Przestrzeni)
  const kafel = async (txt) => p.evaluate((txt) => {
    const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Przestrzeń/.test(e.querySelector('.wtype')?.textContent || ''));
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    const all = [...w.querySelectorAll('*')].filter(e => e.childElementCount === 0 && norm(e.textContent) === txt);
    for (const e of all) { const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y), k = (e.closest('.prz-k') || e).getBoundingClientRect(); if (+getComputedStyle(e).opacity > 0.5 && top && w.contains(top)) return [x, y, k.x, k.y]; } // drugi napis tej samej nazwy (przezroczysty, po zmianie szerokości liter) i miejsce samego kafla
    return null;
  }, txt);
  const wybrany = async () => p.evaluate(() => (document.querySelector('.jk-selb b')?.textContent || '').trim());
  const podpowiedz = async () => p.evaluate(() => { const e = document.querySelector('.jk-cel-hint'); return e ? e.textContent : null; });
  const cel = async () => p.evaluate(() => [...document.querySelectorAll('section.win.cel')].map(w => (w.querySelector('.wtype')?.textContent || '').trim()));
  const nies = async (od, doo, puscic = true, esc = false) => {
    await p.mouse.move(od[0], od[1]); await p.mouse.down(); await p.mouse.move(od[0] + 12, od[1] + 6, { steps: 3 });
    await p.mouse.move(doo[0], doo[1], { steps: 18 }); await p.waitForTimeout(150);
    const h = await podpowiedz(), c = await cel(), znak = await p.evaluate(() => !!document.querySelector('.jk-cel-hint .znak canvas, .jk-cel-hint .znak svg, .jk-cel-hint .znak img'));
    if (esc) { await p.keyboard.press('Escape'); await p.waitForTimeout(100); }
    const h2 = esc ? await podpowiedz() : null;
    if (puscic) await p.mouse.up();
    await p.waitForTimeout(700);
    return { h, c, h2, znak };
  };
  const kar = await winRect('Karta'); // od 24 XII Start to Przestrzeń i Karta; Kataster stoi w Przeglądzie (proby/reka/nies.cjs)
  const celKat = [kar[0] + kar[2] / 2, kar[1] + kar[3] / 2];

  // A. ciekły (domyślny): kafel planet-matter-lab nad Kartą
  // dane żywe z domu przychodzą kilka sekund po wejściu i potrafią przestawić mozaikę: chwyt zaczyna się dopiero, gdy kafle stoją (24 XII: A4 padała tylko na GitHubie)
  const stoja = () => p.evaluate(() => JSON.stringify(Object.values([...window.__PRZESTRZEN.values()].pop().cele()).map(r => [r.x, r.y, r.w, r.h].map(Math.round))));
  for (let i = 0, bylo = '', spokoj = 0; i < 40 && spokoj < 4; i++) { const t = await stoja(); spokoj = t === bylo ? spokoj + 1 : 0; bylo = t; await p.waitForTimeout(500); }
  const a0 = await kafel('planet-matter-lab'); ok('A0 kafel planet-matter-lab widać', !!a0, JSON.stringify(a0));
  const r1 = await nies(a0, celKat);
  ok('A1 nad Kartą: przy ręce podpowiedź „puść: zaznacz planet-matter-lab”', /zaznacz planet-matter-lab/.test(r1.h || ''), r1.h);
  ok('A2 Karta podświetlona jako cel', r1.c.some(x => /Karta/.test(x)), JSON.stringify(r1.c));
  ok('A2b przy ręce jedzie znak rzeczy (nie sama chmurka)', r1.znak === true, String(r1.znak));
  ok('A3 po puszczeniu wybrany projekt to planet-matter-lab', /planet-matter-lab/.test(await wybrany()), await wybrany());
  const a4 = await kafel('planet-matter-lab');
  ok('A4 kafel wrócił na swoje miejsce w Przestrzeni (±3 px)', a4 && Math.abs(a4[2] - a0[2]) <= 3 && Math.abs(a4[3] - a0[3]) <= 3, JSON.stringify([a0, a4, await p.evaluate(() => [...window.__PRZESTRZEN.values()].pop().wiesc())]));
  ok('A5 podpowiedź zgasła', (await podpowiedz()) === null);
  const karta = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Karta/.test(e.querySelector('.wtype')?.textContent || '')); return (w.querySelector('.wbody h2, .wbody h3, .wbody h1')?.textContent || w.querySelector('.wbody').textContent).trim().slice(0, 60); });
  ok('A6 Karta pokazuje planet-matter-lab', /planet-matter-lab/.test(karta), karta);

  // B. Esc w trakcie: nic się nie dzieje, podpowiedź gaśnie
  const wyb0 = await wybrany();
  const b0 = await kafel('Jaskinia');
  const r2 = await nies(b0, celKat, true, true);
  ok('B1 Esc nad innym oknem gasi podpowiedź', r2.h && r2.h2 === null, (r2.h || '') + ' → ' + r2.h2);
  ok('B2 po Esc i puszczeniu wybór bez zmian', (await wybrany()) === wyb0, await wybrany());

  // C. puszczone w środku Przestrzeni: bez podpowiedzi innego okna
  const c0 = await kafel('Splot'); const pr = await prz();
  const r3 = await nies(c0, [pr[0] + pr[2] * 0.6, pr[1] + pr[3] * 0.5]);
  ok('C1 w środku Przestrzeni nie ma podpowiedzi innego okna', r3.h === null && r3.c.length === 0, JSON.stringify(r3));

  // D. gra: otwórz okno gry (Zagraj u góry), potem kafel z ▶ na grę
  const jv = await kafel('JV Web'); await p.mouse.click(jv[0], jv[1]); await p.waitForTimeout(500);
  await p.locator('.jk-selplay').first().click(); await p.waitForTimeout(2000);
  const gra = await winRect('Gra');
  ok('D0 okno gry stoi', !!gra, JSON.stringify(gra && gra.slice(0, 4).map(Math.round)));
  if (gra) {
    const d0 = await kafel('PROJECT ANVIL') || await kafel('PROJECT');
    const r4 = await nies(d0, [gra[0] + gra[2] / 2, gra[1] + gra[3] / 2]);
    ok('D1 nad grą: „puść: zagraj tu w …”', /zagraj tu w/.test(r4.h || ''), r4.h);
    const tyt = await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Gra/.test(e.querySelector('.wtype')?.textContent || '')); return w ? w.querySelector('.whead')?.textContent.replace(/\s+/g, ' ').trim() : ''; });
    ok('D2 okno gry gra teraz ten projekt', /ANVIL|Anvil/i.test(tyt), tyt.slice(0, 80));
  }

  // zamknij okno gry, żeby nie zasłaniało Przestrzeni
  await p.evaluate(() => { const w = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth && /Gra/.test(e.querySelector('.wtype')?.textContent || '')); w?.querySelector('[title="Zamknij okno"]')?.click(); });
  await p.waitForTimeout(600);
  // E. stały (t = 0): przełącznik „ciekły” → „stały”, potem kafel nad Kartą
  await p.locator('section.win button', { hasText: 'ciekły' }).first().click(); await p.waitForTimeout(2200);
  const stan = await p.evaluate(() => { const a = [...window.__PRZESTRZEN.values()][0]; return a.t; });
  ok('E0 Przestrzeń jest stała (t = 0)', stan === 0, String(stan));
  const e0 = await kafel('Combat Lab') || await kafel('Combat');
  const wyglad = async (xy) => p.evaluate(([x, y]) => { let e = document.elementFromPoint(x, y), out = []; while (e && e.tagName !== 'SECTION') { const s = getComputedStyle(e); out.push(s.transform + '|' + s.boxShadow); e = e.parentElement; } return out.join(' ; '); }, xy);
  const wyg0 = e0 && await wyglad(e0); if (!e0) { await p.screenshot({ path: 'stal-brak.png' }); }
  const r5 = await nies(e0, celKat);
  ok('E1 stały: nad Kartą podpowiedź „puść: zaznacz …Combat…”', /zaznacz Combat/.test(r5.h || ''), r5.h);
  ok('E2 stały: wybrany projekt to Combat Lab', /Combat/.test(await wybrany()), await wybrany());
  const e3 = await kafel('Combat Lab') || await kafel('Combat');
  await p.mouse.move(5, H - 5); await p.waitForTimeout(1500);
  const wyg1 = await wyglad(e0);
  ok('E2b stały: po puszczeniu nad innym oknem kafel wygląda jak przed niesieniem (nie zostaje uniesiony)', wyg1 === wyg0, wyg1 === wyg0 ? '' : (wyg0 + ' → ' + wyg1).slice(0, 240));
  ok('E3 stały: kafel wrócił na miejsce (±3 px)', e3 && Math.abs(e3[2] - e0[2]) <= 3 && Math.abs(e3[3] - e0[3]) <= 3, JSON.stringify([e0, e3]));
  const e4 = await kafel('Splot'); const r6 = await nies(e4, [e4[0] + 60, e4[1] + 20]);
  const e5 = await kafel('Splot');
  ok('E4 stały: niesienie w środku dalej przesuwa kafel (bez podpowiedzi)', r6.h === null && e5 && (Math.abs(e5[0] - e4[0]) > 20 || Math.abs(e5[1] - e4[1]) > 8), JSON.stringify([e4, e5]));

  // F. menu kafla ma „Nowy projekt…”
  const f0 = await kafel('Combat Lab') || await kafel('Combat'); await p.mouse.click(f0[0], f0[1], { button: 'right' }); await p.waitForTimeout(500);
  await p.locator('.jk-menu .mi').filter({ hasText: 'Więcej…' }).first().click(); await p.waitForTimeout(400); // od 24 XII pierwszy ekran menu ma to, po co się tu klika
  const menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu .lbl, .jk-menu button, .jk-menu [role=menuitem]')].map(e => e.textContent.trim()).join(' | '));
  ok('F1 menu kafla ma „Nowy projekt…” pod „Więcej…”', /Nowy projekt…/.test(menu), menu.slice(0, 200));
  await p.keyboard.press('Escape');
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyniki.filter(Boolean).length}/${wyniki.length}`);
  await b.close();
})();
