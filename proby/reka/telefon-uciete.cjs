// Telefon: nazwy całe, a podpowiedź nie zasłania (ślepa ręka L, 17 XII: „Prze…” zamiast Przeglądu po otwarciu gry,
// „PROJECT A…” i „ReflexBr…” w górnym pasku, „Karta pro…” za brzegiem dolnego paska, podpowiedź „Ten ekran układasz Ty…”
// nad całą legendą mapy; jej zdanie: „teatralne ucięte nazwy i podpowiedź, która zasłania treść”). Nazwa układu jest
// cała; znaczek zaznaczonego projektu ustępuje, a gdy okno na ekranie samo nazywa ten projekt, zostaje sam jego znak;
// okna w dolnym pasku dzielą rząd, długa nazwa bierze drugi wiersz; podpowiedź ma własny pas nad dolnym paskiem.
// iPhone 13, telefon 360 px i biurko 1366. Tylko GET; obce adresy gier to pusta strona.
const { chromium, devices } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };

async function kontekst(b, opcje, zPodpowiedzia) {
  const ctx = await b.newContext(opcje);
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.route(u => !u.href.startsWith(BAZA), r => r.request().resourceType() === 'document' ? r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>gra</title><body style="background:#123">gra</body>' }) : r.fallback());
  if (!zPodpowiedzia) await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  ctx.on('page', np => { if (np !== p) np.close().catch(() => {}); });
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1600);
  return { ctx, p, bledy };
}
const tapnij = async (p, loc) => { await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {}); const bb = await loc.boundingBox({ timeout: 4000 }); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
// górny pasek: nazwa układu, znaczek zaznaczenia; nagłówek okna na wierzchu
const pasek = p => p.evaluate(() => {
  const sn = document.querySelector('.jk-spacebtn .sn'), sel = document.querySelector('.jk-selb'), sb = sel && sel.querySelector('.sl b');
  const proj = document.querySelector('section.win:not(.off):not([hidden]) .jk-proj b');
  const widac = el => !!el && el.checkVisibility();
  return {
    uklad: sn && sn.textContent, ukladCaly: !!sn && sn.scrollWidth <= sn.clientWidth + 1,
    znak: !!sel && sel.classList.contains('tylko-znak'), nazwa: sb && sb.textContent, nazwaWidac: widac(sb),
    nazwaCala: widac(sb) && sb.scrollWidth <= sb.clientWidth + 1, nazwaPx: sb ? sb.clientWidth : 0, aria: sel && sel.getAttribute('aria-label'),
    wOknie: proj && proj.textContent, wOknieCala: !!proj && proj.scrollWidth <= proj.clientWidth + 1,
  };
});
// dolny pasek: każda nazwa okna cała (bez wielokropka i nie za brzegiem ekranu), czy rząd się przewija, czy brzeg gaśnie
const dok = p => p.evaluate(() => {
  const l = document.querySelector('.dk-list'), W = innerWidth;
  const t = [...document.querySelectorAll('.dk-i')].map(b => { const s = b.querySelector('span'), r = b.getBoundingClientRect(); return { n: s.textContent, cala: s.scrollHeight <= s.clientHeight + 1 && s.scrollWidth <= s.clientWidth + 1, naEkranie: r.left >= -1 && r.right <= W + 1, w: Math.round(r.width) }; });
  const cs = getComputedStyle(l);
  return { t, przewija: l.scrollWidth > l.clientWidth + 1, maska: cs.maskImage || cs.webkitMaskImage || '', h: Math.round(document.querySelector('.jk-dock').getBoundingClientRect().height) };
});
const opis = d => d.t.map(x => `${x.n}${x.cala ? '' : ' (ucięte)'}${x.naEkranie ? '' : ' (za brzegiem)'}`).join(', ');
// projekt z mapy działek ręką: kafel z nazwą, potem „Zagraj” w arkuszu
const kafel = (p, nazwa) => p.locator('section.win:not(.off):not([hidden]) g.parcel').filter({ hasText: nazwa }).first();

process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 50); });
(async () => {
  const b = await chromium.launch();

  // U1–U7: iPhone 13 (390 px), bez podpowiedzi
  {
    const { ctx, p, bledy } = await kontekst(b, { ...devices['iPhone 13'] });
    let s = await pasek(p), d = await dok(p);
    ok('390: na starcie nazwa układu cała', s.ukladCaly, `${s.uklad}`);
    ok('390: na starcie każde okno w dolnym pasku z całą nazwą i na ekranie', d.t.length >= 4 && d.t.every(x => x.cala && x.naEkranie), opis(d));
    // projekt o długiej nazwie zaznaczony ręką na mapie: arkusz i znaczek u góry
    await tapnij(p, kafel(p, 'PROJECT')); await p.waitForTimeout(700);
    s = await pasek(p);
    const ark = await p.evaluate(() => { const t = document.querySelector('.jk-sheet .sh-t'); if (!t || !t.checkVisibility()) return null; const b = t.querySelector('b'), sp = t.querySelector('span'); return { n: b.textContent, nCala: b.scrollHeight <= b.clientHeight + 1, wiek: sp.textContent.trim(), wiekCaly: sp.scrollWidth <= sp.clientWidth + 1 }; });
    ok('390: arkusz po dotknięciu kafla: cała nazwa i cały wiek', !!ark && ark.nCala && ark.wiekCaly, JSON.stringify(ark));
    ok('390: mapa nie nazywa projektu, więc znaczek u góry pokazuje jego nazwę (co najmniej pięć liter), a nazwa układu cała', !s.znak && s.nazwaWidac && s.nazwaPx >= 48 && s.ukladCaly, `${s.nazwa} ${s.nazwaPx} px; układ ${s.uklad}`);
    // gra w oknie z arkusza: okno samo nazywa projekt
    await tapnij(p, p.locator('.jk-sheet .sh-play').first()); await p.waitForTimeout(1500);
    s = await pasek(p); d = await dok(p);
    ok('390: po otwarciu gry nazwa układu dalej cała (było „Prze…”)', s.ukladCaly, `${s.uklad}`);
    ok('390: okno gry nazywa projekt w całości, a znaczek u góry, który by go uciął, zostaje samym znakiem z nazwą dla czytnika', !!s.wOknie && s.wOknieCala && (s.nazwaCala || s.znak) && /PROJECT/.test(s.aria || ''), `w oknie ${s.wOknie}; u góry ${s.znak ? 'sam znak' : s.nazwa}; aria ${s.aria}`);
    ok('390: z oknem gry (5 okien) każde okno w dolnym pasku z całą nazwą i na ekranie', d.t.length >= 5 && d.t.every(x => x.cala && x.naEkranie), opis(d) + `; pasek ${d.h} px`);
    // więcej okien niż rząd: rząd się przewija, brzeg gaśnie, nazwy dalej całe
    for (const typ of ['Spis projektów', 'Ustalenia', 'Od poprzedniego zrzutu']) {
      await tapnij(p, p.locator('.dk-add')); await p.waitForTimeout(350);
      await tapnij(p, p.locator('.jk-menu button.mi').filter({ hasText: typ }).first()); await p.waitForTimeout(600);
    }
    d = await dok(p);
    ok('390: przy 8 oknach (z „Od poprzedniego zrzutu”) rząd się przewija, jego brzeg gaśnie, a żadna nazwa nie traci końca', d.t.length === 8 && d.przewija && /gradient/.test(d.maska) && d.t.every(x => x.cala), opis(d) + `; maska ${d.maska.slice(0, 40)}`);
    // the hand scrolls the row to see further windows; a redraw (fresh data, a resize) keeps it where the hand left it
    const lb = await p.locator('.dk-list').boundingBox();
    // to the row's far end, away from where the current window would be centred
    await p.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2); await p.mouse.wheel(3000, 0); await p.waitForTimeout(500);
    const przed = await p.evaluate(() => document.querySelector('.dk-list').scrollLeft);
    const vp = p.viewportSize(); await p.setViewportSize({ width: vp.width, height: vp.height - 12 }); await p.waitForTimeout(700);
    const po = await p.evaluate(() => document.querySelector('.dk-list').scrollLeft);
    await p.setViewportSize(vp); await p.waitForTimeout(500);
    ok('390: przewinięty ręką dolny pasek zostaje tam, gdzie go zostawiła, po przerysowaniu (zmiana rozmiaru)', przed > 20 && Math.abs(po - przed) <= 2, `przed ${przed}, po ${po}`);
    // a window picked from the row comes to its middle
    await tapnij(p, p.locator('.dk-i').filter({ hasText: 'Ustalenia' }).first()); await p.waitForTimeout(500);
    const srodek = await p.evaluate(() => { const l = document.querySelector('.dk-list').getBoundingClientRect(), on = document.querySelector('.dk-i.on').getBoundingClientRect(); return Math.round(Math.abs((on.left + on.width / 2) - (l.left + l.width / 2))); });
    ok('390: okno wybrane z dolnego paska staje na jego środku', srodek <= 40, `odchylenie ${srodek} px`);
    ok('390: bez błędów strony', bledy.length === 0, bledy.slice(0, 2).join(' | '));
    await p.screenshot({ path: OUT + '/telefon-uciete-390.png' });
    await ctx.close();
  }

  // U8: wąski telefon 360 px
  {
    const { ctx, p } = await kontekst(b, { ...devices['iPhone 13'], viewport: { width: 360, height: 690 } });
    let s = await pasek(p);
    const start = s.ukladCaly;
    await tapnij(p, kafel(p, 'PROJECT')); await p.waitForTimeout(700);
    const ark = await p.evaluate(() => {
      const t = document.querySelector('.jk-sheet .sh-t'); if (!t || !t.checkVisibility()) return null;
      const sp = t.querySelector(':scope > span'), czesci = [...sp.querySelectorAll(':scope > *')];
      const guziki = [...document.querySelectorAll('.jk-sheet button, .jk-sheet a')].filter(e => e.checkVisibility()).map(e => Math.round(e.getBoundingClientRect().height));
      return { wiek: sp.textContent.trim(), caly: sp.scrollWidth <= sp.clientWidth + 1 && czesci.every(c => c.scrollWidth <= c.clientWidth + 1), guziki };
    });
    ok('360: arkusz: życie i wiek całe (było „uśp”), guziki na palec (co najmniej 40 px)', !!ark && ark.caly && ark.guziki.length >= 3 && ark.guziki.every(x => x >= 40), JSON.stringify(ark));
    await tapnij(p, p.locator('.jk-sheet .sh-play').first()); await p.waitForTimeout(1500);
    s = await pasek(p);
    ok('360: nazwa układu cała na starcie i po otwarciu gry', start && s.ukladCaly, `${s.uklad}; znaczek ${s.znak ? 'sam znak' : s.nazwa}`);
    const typ = await p.evaluate(() => { const tn = document.querySelector('section.win:not(.off):not([hidden]) .wtype .tn'); return tn && { n: tn.textContent, cala: tn.scrollWidth <= tn.clientWidth + 1 }; });
    ok('360: nagłówek okna gry mówi całe „Gra” (było „G…”)', !!typ && typ.cala, JSON.stringify(typ));
    await ctx.close();
  }

  // U9–U11: podpowiedź na starcie (pierwsze wejście)
  {
    const { ctx, p } = await kontekst(b, { ...devices['iPhone 13'] }, true);
    const pod = await p.evaluate(() => {
      const h = document.querySelector('.jk-hint'), st = document.querySelector('.jk-stage');
      if (!h) return null;
      const hr = h.getBoundingClientRect(), sr = st.getBoundingClientRect();
      const leg = [...document.querySelectorAll('section.win:not(.off):not([hidden]) .lg-i')].map(e => e.getBoundingClientRect());
      return { hint: [Math.round(hr.top), Math.round(hr.bottom)], stage: [Math.round(sr.top), Math.round(sr.bottom)], nadOknem: hr.top < sr.bottom - 1, leg: leg.length, legPod: leg.filter(r => r.bottom > hr.top + 1 && r.top < hr.bottom - 1).length, legWOknie: leg.filter(r => r.bottom <= sr.bottom + 1).length };
    });
    ok('podpowiedź na starcie jest i ma własny pas: okno kończy się nad nią', !!pod && !pod.nadOknem, JSON.stringify(pod));
    ok('legenda mapy cała widoczna, nic z niej pod podpowiedzią (było: sześć pozycji pod nią)', !!pod && pod.leg >= 3 && pod.legPod === 0 && pod.legWOknie === pod.leg, pod && `legenda ${pod.leg}, pod podpowiedzią ${pod.legPod}`);
    // a project from the map while the hint is there: the sheet stands above the hint and „Zagraj” takes the finger
    await tapnij(p, kafel(p, 'PROJECT')); await p.waitForTimeout(700);
    const ark = await p.evaluate(() => {
      const sh = document.querySelector('.jk-sheet'), h = document.querySelector('.jk-hint'), a = document.querySelector('.jk-sheet .sh-play');
      if (!sh || sh.hidden || !h || !a) return null;
      const sr = sh.getBoundingClientRect(), hr = h.getBoundingClientRect(), ar = a.getBoundingClientRect();
      const top = document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2);
      return { arkusz: [Math.round(sr.top), Math.round(sr.bottom)], podpowiedz: [Math.round(hr.top), Math.round(hr.bottom)], zagrajNaWierzchu: !!top && !!top.closest('.sh-play') };
    });
    ok('arkusz projektu stoi nad pasem podpowiedzi, a „Zagraj” jest na wierzchu (było: pod podpowiedzią, dotyk nic nie robił)', !!ark && ark.arkusz[1] <= ark.podpowiedz[0] + 1 && ark.zagrajNaWierzchu, JSON.stringify(ark));
    await tapnij(p, p.locator('.jk-sheet .sh-play').first()); await p.waitForTimeout(1300);
    const gra = await p.evaluate(() => !!document.querySelector('section.win:not(.off):not([hidden]) iframe'));
    ok('„Zagraj” z arkusza przy podpowiedzi otwiera grę w oknie', gra);
    await tapnij(p, p.locator('.dk-i').filter({ hasText: 'Puls' }).first()); await p.waitForTimeout(500);
    const po = await p.evaluate(() => ({ jest: !!document.querySelector('.jk-hint'), ls: (() => { try { return localStorage.getItem('jaskinia:hint'); } catch { return null; } })() }));
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
    const poPrzeladowaniu = await p.evaluate(() => !!document.querySelector('.jk-hint'));
    ok('pierwsze okno wybrane z dolnego paska zdejmuje podpowiedź na stałe (ręka się nauczyła)', !po.jest && po.ls === '1' && !poPrzeladowaniu, JSON.stringify(po) + ` po przeładowaniu: ${poPrzeladowaniu ? 'jest' : 'nie ma'}`);
    await ctx.close();
  }

  // U12: biurko bez zmian: podpowiedź pływa w rogu, znaczek zaznaczenia z nazwą
  {
    const { ctx, p } = await kontekst(b, { viewport: { width: 1366, height: 768 } }, true);
    const s = await p.evaluate(() => { const h = document.querySelector('.jk-hint'), sel = document.querySelector('.jk-selb'); return { poz: h && getComputedStyle(h).position, znak: sel && sel.classList.contains('tylko-znak'), dok: !!document.querySelector('.jk-dock') && document.querySelector('.jk-dock').checkVisibility() }; });
    ok('biurko: podpowiedź dalej pływa w rogu, znaczek z nazwą, bez dolnego paska', s.poz === 'fixed' && !s.znak && !s.dok, JSON.stringify(s));
    await ctx.close();
  }

  await b.close();
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  process.exitCode = wyn.every(Boolean) ? 0 : 1;
})();
