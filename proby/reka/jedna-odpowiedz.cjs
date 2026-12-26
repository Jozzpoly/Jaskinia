// Uwagi ślepej ręki M (17 XII) sprawdzone u źródła i poprawione:
// - R18, drugie naciśnięcie wyłącza (jego słowa, 16 XI: „ponowne nacisniecie w interface czy "k" powinno wyłączać tą
//   funkcje”): drugie Ctrl+, zamyka Ustawienia otwarte pierwszym, bez guzika przy krawędzi; Ctrl+Z wraca; Ustawienia,
//   które już stały (jego, z menu pod logo), zostają;
// - R18, jedna odpowiedź na wskazanie: menu kafla zdejmuje notkę z najechania, która zostawała pod nim;
// - O7: długie menu („Jak tu pracować”) gaśnie u dołu, gdy czeka w nim więcej, a na końcu u góry (bez pasków
//   przewijania ucięty ostatni wiersz wyglądał jak tekst wchodzący na okno pod spodem);
// - R6, lewy zaznacza rzeczy: przeciągnięcie po legendzie mapy nie zaznacza jej słów jak tekstu strony.
// Biurko. Tylko GET.
const { chromium } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const W = +(process.argv[4] || 1366), H = +(process.argv[5] || 768);
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 50); });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const stan = () => p.evaluate(() => {
    const w = [...document.querySelectorAll('section.win:not([hidden])')];
    return {
      okien: w.length,
      ustawien: w.filter(x => /Ustawienia/.test((x.querySelector('.tn') || {}).textContent || '')).length,
      guzikUstawien: [...document.querySelectorAll('.jk-closed-box button, .jk-closed-box [role=button]')].filter(x => /Ustawienia/.test(x.textContent + ' ' + (x.title || '') + ' ' + (x.getAttribute('aria-label') || ''))).length,
    };
  });
  // the hand rests over the first window, as when he presses a key while looking at the layout
  await p.mouse.move(W * 0.3, H * 0.5);
  const s0 = await stan();
  await p.keyboard.press('Control+Comma'); await p.waitForTimeout(600);
  const s1 = await stan();
  ok('Ctrl+, otwiera Ustawienia', s1.ustawien === 1 && s1.okien === s0.okien + 1, JSON.stringify(s1));
  await p.keyboard.press('Control+Comma'); await p.waitForTimeout(600);
  const s2 = await stan();
  ok('drugie Ctrl+, zamyka je: układ jak przed pierwszym, bez guzika przy krawędzi', s2.ustawien === 0 && s2.okien === s0.okien && s2.guzikUstawien === 0, JSON.stringify(s2));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  const s3 = await stan();
  ok('Ctrl+Z po drugim Ctrl+, przywraca Ustawienia', s3.ustawien === 1, JSON.stringify(s3));
  await p.keyboard.press('Control+Comma'); await p.waitForTimeout(500); await p.keyboard.press('Control+Comma'); await p.waitForTimeout(500);
  const s4 = await stan();
  ok('Ustawienia, które już stały, zostają po Ctrl+, dwa razy (skrót ich nie otworzył)', s4.ustawien === 1, JSON.stringify(s4));
  // Settings from the menu under the logo: his, in the layout
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  const s5 = await stan();
  if (s5.ustawien) { await p.keyboard.press('Control+z'); await p.waitForTimeout(400); }
  await p.locator('.jk-brand').click(); await p.waitForTimeout(300);
  await p.locator('.jk-menu .mi').filter({ hasText: 'Ustawienia' }).first().click(); await p.waitForTimeout(600);
  const s6 = await stan();
  await p.mouse.move(W * 0.15, H * 0.5);
  await p.keyboard.press('Control+Comma'); await p.waitForTimeout(500); await p.keyboard.press('Control+Comma'); await p.waitForTimeout(500);
  const s7 = await stan();
  ok('Ustawienia otwarte z menu pod logo zostają po Ctrl+, dwa razy', s6.ustawien === 1 && s7.ustawien === 1, `${JSON.stringify(s6)} → ${JSON.stringify(s7)}`);
  // one answer at a time: the hover note of a map tile goes when the tile's menu opens (a blind hand, 17 Dec)
  await p.keyboard.press('Escape'); await p.locator('.jk-tab').filter({ hasText: 'Przegląd' }).first().click(); await p.waitForTimeout(800);
  const kafel = await p.evaluate(() => { const g = [...document.querySelectorAll('section.win:not([hidden]) g.parcel')].find(g => g.getBoundingClientRect().width > 80); if (!g) return null; const r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  let notka = null;
  if (kafel) {
    await p.mouse.move(kafel.x - 6, kafel.y - 6); await p.mouse.move(kafel.x, kafel.y, { steps: 4 }); await p.waitForTimeout(900);
    const przed = await p.evaluate(() => { const t = document.querySelector('.tip'); return !!t && !t.hidden; });
    await p.mouse.click(kafel.x, kafel.y, { button: 'right' }); await p.waitForTimeout(500);
    notka = await p.evaluate(p0 => { const t = document.querySelector('.tip'); return { przed: p0, menu: !!document.querySelector('.jk-menu'), notkaPo: !!t && !t.hidden }; }, przed);
    await p.keyboard.press('Escape');
  }
  ok('jedna odpowiedź naraz: menu kafla zdejmuje notkę z najechania, która była pod nim', !!notka && notka.przed && notka.menu && !notka.notkaPo, JSON.stringify(notka));
  // a long menu shows there is more: its lower edge fades while more waits below, the upper one at the end (O7; a blind hand,
  // 17 Dec: the cut last line of „Jak tu pracować” read as text running over the window under it)
  await p.locator('.jk-help-b').first().click(); await p.waitForTimeout(500);
  const pomoc = await p.evaluate(async () => {
    const m = document.querySelector('.jk-helpbox'); if (!m) return null;
    const maska = () => { const cs = getComputedStyle(m); return cs.maskImage || cs.webkitMaskImage || ''; };
    const r = { dluzsza: m.scrollHeight > m.clientHeight + 4, start: maska() };
    m.scrollTop = m.scrollHeight; await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    r.koniec = maska();
    return r;
  });
  ok('„Jak tu pracować” dłuższe niż okienko: dół gaśnie, a na końcu gaśnie góra', !!pomoc && pomoc.dluzsza && /gradient/.test(pomoc.start) && !/to top/.test(pomoc.start) && /to top/.test(pomoc.koniec), pomoc && `${pomoc.dluzsza ? 'dłuższe' : 'mieści się'}; start ${pomoc.start.slice(0, 40)}; koniec ${pomoc.koniec.slice(0, 40)}`);
  await p.keyboard.press('Escape');
  // R6: the left button picks things; a drag across the map's legend does not select its words like a page's text
  const lg = await p.evaluate(() => { const l = document.querySelector('section.win:not([hidden]) .jk-legend'); if (!l) return null; const r = l.getBoundingClientRect(); getSelection().removeAllRanges(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  let zazn = null;
  if (lg) { await p.mouse.move(lg.x + 2, lg.y + 5); await p.mouse.down(); await p.mouse.move(lg.x + lg.w - 10, lg.y + lg.h - 3, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200); zazn = await p.evaluate(() => getSelection().toString()); }
  ok('lewe przeciągnięcie po legendzie mapy nie zaznacza jej słów jak tekstu strony', lg !== null && zazn === '', JSON.stringify((zazn || '').slice(0, 50)));
  ok('bez błędów strony', bledy.length === 0, bledy.slice(0, 2).join(' | '));
  await p.screenshot({ path: OUT + '/jedna-odpowiedz.png' });
  await b.close();
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})();
