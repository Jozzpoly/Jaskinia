// Telefon: „Zagraj” gra w oknie Jaskini, nie wyrzuca do nowej karty (ślepa ręka K, 16 XII: „gra wypada poza Jaskinię”;
// jego słowa 13 X: telefon „ma być fundamentalnie i architekturalnie jak najbardziej zdolna osiagnąć większość tego co
// desktopowa”). Gra, która gra tylko w osobnej karcie, mówi to przed kliknięciem (↗) i po nim (komunikat), zamiast ciszy
// (ręka K przy MultiWorld). Ustawienie „W nowej karcie” dalej działa. Telefon iPhone 13 i biurko 1366. Tylko GET.
const { chromium, devices } = require('playwright');
const BAZA = process.argv[2], OUT = process.argv[3];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };

async function kontekst(b, opcje, prefs) {
  const ctx = await b.newContext(opcje);
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(p => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); if (p) localStorage.setItem('jaskinia:prefs', JSON.stringify(p)); } catch {} }, prefs || null);
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  // każda nowa karta jest liczona i zamykana od razu (adresy gier są obce: nie ładujemy ich)
  const nowe = []; ctx.on('page', np => { if (np === p) return; nowe.push(1); np.close().catch(() => {}); });
  // obce adresy (gry) nie wychodzą z próby: dokument gry to pusta strona, reszta idzie dalej przez strażnika GET
  await ctx.route(u => !u.href.startsWith(BAZA), r => r.request().resourceType() === 'document' ? r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>gra</title><body style="background:#123">gra</body>' }) : r.fallback());
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1600);
  return { ctx, p, bledy, nowe };
}
const tapnij = async (p, loc) => { const bb = await loc.boundingBox({ timeout: 4000 }); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); };
const naKarte = async p => { await tapnij(p, p.locator('.dk-i').filter({ hasText: 'Karta' }).first()); await p.waitForTimeout(500); };
// „Zagraj” widoczne na ekranie (na telefonie: w oknie, które jest teraz na wierzchu)
const zagrajWKarcie = p => p.locator('section.win a[href]:visible').filter({ hasText: 'Zagraj' }).first();
const ramkaGry = (p, href) => p.evaluate(href => {
  const f = [...document.querySelectorAll('section.win iframe')].find(f => f.getAttribute('src') && f.getAttribute('src').split('#')[0] === href.split('#')[0]);
  if (!f) return null;
  const r = f.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height), widac: r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0, vh: innerHeight };
}, href);
const komunikat = p => p.evaluate(() => [...document.querySelectorAll('.jk-toast, .toast, [role=status]')].map(e => e.textContent).join(' | '));

process.on('unhandledRejection', e => { ok('BŁĄD PRÓBY', false, String(e && e.message || e).split('\n')[0]); console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); process.exitCode = 1; setTimeout(() => process.exit(1), 200); });
(async () => {
  const b = await chromium.launch();

  // T1–T3: telefon, gra, która umie okno (zaznaczona na starcie: defaultSel wybiera taką)
  {
    const { ctx, p, bledy, nowe } = await kontekst(b, { ...devices['iPhone 13'] });
    await naKarte(p);
    const a = zagrajWKarcie(p);
    const href = await a.getAttribute('href', { timeout: 4000 }).catch(() => null);
    const tab = await p.evaluate(h => { const r = Object.values(window.__BIB.R).find(x => x && x.pages && h && h.startsWith(x.pages)); return r ? { name: r.name, short: r.short, tab: !!r.tab } : null; }, href);
    ok('telefon: na Karcie zaznaczonej gry jest „Zagraj” gry, która umie okno', !!href && tab && !tab.tab, JSON.stringify(tab));
    if (href) {
      await tapnij(p, a); await p.waitForTimeout(1500);
      const f = await ramkaGry(p, href);
      ok('telefon: „Zagraj” nie otwiera nowej karty', nowe.length === 0, `nowych kart: ${nowe.length}`);
      ok('telefon: gra stoi w oknie Jaskini, widoczna, na większość ekranu', !!f && f.widac && f.h >= f.vh * 0.5 && f.w >= 300, JSON.stringify(f));
      const zeton = await p.evaluate(() => [...document.querySelectorAll('section.win .wgk, section.win .wgk-pod')].some(e => e.getBoundingClientRect().width > 0));
      ok('telefon: bez żetonu „Klawisze ma gra” (telefon nie ma klawiatury, żeton zabierał nazwę okna)', !zeton);
      const pasek = await p.evaluate(() => (document.querySelector('.dk-i.on') || {}).textContent || '');
      ok('telefon: dolny pasek pokazuje okno z grą jako bieżące, pod nazwą tej gry', !!tab && pasek.trim() === tab.short, pasek);
      // cały ekran z menu okna (ślepa ręka L, 17 XII: gra miała 72% wysokości i drogę tylko do nowej karty)
      const naCaly = async () => {
        try {
          await tapnij(p, p.locator('section.win.focused .b-more').first()); await p.waitForTimeout(350);
          await tapnij(p, p.locator('.sheet button, .jk-menu button').filter({ hasText: 'Na cały ekran' }).first()); await p.waitForTimeout(600);
          return true;
        } catch { await p.keyboard.press('Escape').catch(() => {}); return false; } // no such item: the checks below say NIE
      };
      const jest = await naCaly();
      ok('telefon: menu okna gry ma „Na cały ekran”', jest);
      const fp = await ramkaGry(p, href);
      const paski = await p.evaluate(() => ({ bar: !!document.querySelector('.jk-bar')?.getClientRects().length, dock: !!document.querySelector('.jk-dock')?.getClientRects().length, x: !!document.querySelector('.tel-pelny-x')?.getClientRects().length }));
      ok('telefon: „Na cały ekran” w menu okna daje grze cały ekran, bez pasków Jaskini, z guzikiem powrotu', !!fp && fp.h >= fp.vh * 0.97 && fp.w >= 389 && !paski.bar && !paski.dock && paski.x, JSON.stringify({ ...fp, ...paski }));
      if (OUT) await p.screenshot({ path: `${OUT}-telefon-caly.png` });
      await tapnij(p, p.locator('.tel-pelny-x')).catch(() => {}); await p.waitForTimeout(500);
      const fw = await ramkaGry(p, href);
      const paski2 = await p.evaluate(() => ({ bar: !!document.querySelector('.jk-bar')?.getClientRects().length, dock: !!document.querySelector('.jk-dock')?.getClientRects().length }));
      ok('telefon: guzik powrotu oddaje układ (paski i okno jak przedtem)', !!fw && Math.abs(fw.h - f.h) <= 2 && paski2.bar && paski2.dock, JSON.stringify({ przed: f && f.h, po: fw && fw.h, ...paski2 }));
      const jest2 = jest && await naCaly();
      if (jest2) { await p.goBack().catch(() => {}); await p.waitForTimeout(600); }
      const fb = await ramkaGry(p, href);
      ok('telefon: Wstecz też wychodzi z całego ekranu i zostaje w Jaskini', jest2 && !!fb && Math.abs(fb.h - f.h) <= 2 && p.url().startsWith(BAZA), JSON.stringify({ h: fb && fb.h, url: p.url().slice(0, 60) }));
    }
    if (OUT) await p.screenshot({ path: `${OUT}-telefon-gra.png` });
    ok('telefon: bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 160));
    await ctx.close();
  }

  // T4–T6: telefon, gra tylko do osobnej karty: ↗ przed kliknięciem, nowa karta i słowo Jaskini po nim
  {
    const { ctx, p, bledy, nowe } = await kontekst(b, { ...devices['iPhone 13'] });
    const cel = await p.evaluate(() => { const r = Object.values(window.__BIB.R).find(x => x && x.pages && x.tab && x.life !== 'zakończone'); return r ? r.name : null; });
    ok('telefon: w danych jest gra tylko do osobnej karty', !!cel, cel);
    if (cel) {
      const dz = p.locator(`svg.map g.parcel[data-repo="${cel}"]`).first();
      await tapnij(p, dz); await p.waitForTimeout(400);
      // the sheet under the picked project keeps its name; its „Zagraj” has the sign only (a blind hand, 17 Dec: the words pushed the name out)
      const ark = await p.evaluate(() => { const sh = document.querySelector('.jk-sheet'); if (!sh || sh.hidden) return null; const b = sh.querySelector('.sh-t b'), a = sh.querySelector('a.gra-karta');
        return { nazwa: b ? Math.round(b.getBoundingClientRect().width) : 0, pelna: b ? b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1 : false, po: a ? getComputedStyle(a, '::after').content : null }; });
      ok('telefon: arkusz wybranego projektu pokazuje jego nazwę w całości, a „Zagraj” ma tam sam znak ↗', !!ark && ark.nazwa >= 40 && ark.pelna && ark.po === '"↗"', JSON.stringify(ark));
      await naKarte(p);
      const a = zagrajWKarcie(p);
      const strz = await a.evaluate(e => ({ kl: e.classList.contains('gra-karta'), po: getComputedStyle(e, '::after').content }), null, { timeout: 4000 }).catch(() => null);
      ok('telefon: jej „Zagraj” mówi przed kliknięciem, że pójdzie do nowej karty (słowa i ↗)', !!strz && strz.kl && /nowej karcie/.test(strz.po) && /↗/.test(strz.po), JSON.stringify(strz));
      await tapnij(p, a); await p.waitForTimeout(900);
      const k = await komunikat(p);
      ok('telefon: kliknięcie otwiera ją w nowej karcie, a Jaskinia mówi dlaczego', nowe.length === 1 && /osobnej karcie/.test(k), `kart: ${nowe.length}; komunikat: ${k.slice(0, 120)}`);
    }
    ok('telefon (karta): bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 160));
    await ctx.close();
  }

  // T7: telefon z ustawieniem „W nowej karcie”: jego wybór działa, bez komunikatu
  {
    const { ctx, p, bledy, nowe } = await kontekst(b, { ...devices['iPhone 13'] }, { games: 'karta', pv: 3 });
    await naKarte(p);
    const a = zagrajWKarcie(p);
    await tapnij(p, a); await p.waitForTimeout(900);
    const k = await komunikat(p);
    ok('telefon, „W nowej karcie”: gra idzie do nowej karty, bez komunikatu', nowe.length === 1 && !/osobnej karcie/.test(k), `kart: ${nowe.length}; komunikat: ${k.slice(0, 80)}`);
    await ctx.close();
  }

  // T8–T9: biurko 1366: ustawienie ma dwie drogi; „Zagraj” gry do okna nie ma ↗
  {
    const { ctx, p, bledy } = await kontekst(b, { viewport: { width: 1366, height: 768 } });
    const bez = await p.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => /Zagraj/.test(a.textContent) && a.getBoundingClientRect().width > 0)
      .map(a => { const r = Object.values(window.__BIB.R).find(x => x && x.pages === a.getAttribute('href')); return { tab: !!(r && r.tab), kl: a.classList.contains('gra-karta') }; }));
    ok('1366: każde widoczne „Zagraj” ma ↗ dokładnie wtedy, gdy gra gra tylko w karcie', bez.length > 0 && bez.every(x => x.tab === x.kl), JSON.stringify(bez.slice(0, 6)));
    await p.keyboard.press('Control+Comma'); await p.waitForTimeout(500);
    await p.locator('button:visible').filter({ hasText: /^Zachowanie$/ }).first().click(); await p.waitForTimeout(400);
    const seg = await p.evaluate(() => { const rows = [...document.querySelectorAll('.set-row, .set-card *')].filter(e => /Gdzie otwierać gry/.test(e.textContent)); const r = rows[rows.length - 1]; const box = r && (r.closest('.set-row') || r.parentElement); return box ? [...box.querySelectorAll('button')].map(x => x.textContent.trim()) : null; });
    ok('1366: „Gdzie otwierać gry” ma dwie drogi: w oknie Jaskini i w nowej karcie', JSON.stringify(seg) === JSON.stringify(['W oknie Jaskini', 'W nowej karcie']), JSON.stringify(seg));
    if (OUT) await p.screenshot({ path: `${OUT}-1366-ustawienia.png` });
    ok('1366: bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 160));
    await ctx.close();
  }

  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
