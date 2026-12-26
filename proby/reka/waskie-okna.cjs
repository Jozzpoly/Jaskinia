// Próba ręki: w wąskim oknie, na tablecie i na telefonie górny pas, nagłówki okien, czat, Ściana i podpowiedź startowa dają się czytać i wziąć ręką (24 XII 2026).
//   node tools/dom-u-siebie.mjs --port 8976 --od-nowa > dom.log
//   node proby/reka/waskie-okna.cjs http://127.0.0.1:8976 <katalog na zrzuty>
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3] || '.', process.argv[4], process.argv[5]];
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + x)); };
const SZEROKOSCI = [['1366', 1366, 768], ['1024', 1024, 768], ['960', 959, 950], ['760', 760, 900], ['1024 dotyk', 1024, 768, 'dotyk'], ['820 dotyk', 820, 1180, 'dotyk'], ['390 telefon', 390, 844, 'telefon']];

(async () => {
  const b = await chromium.launch(); const bledy = [];
  const wejdz = async (w, h, jak, { hint = false, hash = '#start' } = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!jak, isMobile: jak === 'telefon' });
    await ctx.route('**/*', q => (q.request().url().startsWith(BAZA) || q.request().url().startsWith('data:') ? q.continue() : q.fulfill({ status: 404, body: '' })));
    if (!hint) await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* a sandboxed frame of a game has no storage */ } });
    const p = await ctx.newPage(); p.on('pageerror', e => bledy.push(e.message));
    await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' });
    await p.goto(BAZA + '/jaskinia/' + hash, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
    return { ctx, p };
  };
  // a click of a mouse or a tap of a finger in the middle of what is seen
  const rusz = async (p, loc, jak) => { const r = await loc.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; if (jak) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await p.waitForTimeout(350); };
  const pas = p => p.evaluate(() => {
    const bar = document.querySelector('.jk-bar'), tabs = document.querySelector('.jk-tabs'), phone = document.querySelector('.jk').classList.contains('phone');
    const widac = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && parseFloat(getComputedStyle(e).fontSize) > 0;
    const urwane = [];
    for (const e of bar.querySelectorAll('.jk-tab span, .jk-more, .jk-brand b, .jk-snap b, .jk-snap small, .jk-snap em, .jk-selb .sl b, .jk-selplay, .jk-spacebtn .sn')) {
      if (!widac(e)) continue;
      const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), box = e.getBoundingClientRect();
      const ramka = (e.closest('.jk-tabs') || bar).getBoundingClientRect();
      if (t.width > box.width + 0.6 || t.left < ramka.left - 0.6 || t.right > ramka.right + 0.6 || t.right > innerWidth + 0.6) urwane.push(e.textContent);
    }
    const cur = tabs.querySelector('.jk-tab.on');
    const c = phone ? document.querySelector('.jk-spacebtn') : cur, cr = c.getBoundingClientRect(), ramka = (phone ? bar : tabs).getBoundingClientRect();
    const guziki = [...bar.querySelectorAll('button, a')].filter(widac);
    return {
      phone, urwane, obecna: c.textContent.trim(), cala: cr.width > 0 && cr.left >= ramka.left - 0.6 && cr.right <= ramka.right + 0.6 && cr.right <= innerWidth,
      zaKrawedzia: guziki.filter(e => { const r = e.getBoundingClientRect(); return r.left < -0.6 || r.right > innerWidth + 0.6; }).map(e => e.getAttribute('aria-label') || e.textContent),
      male: guziki.filter(e => !e.closest('.jk-gry')).map(e => [e.getAttribute('aria-label') || e.textContent.trim(), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 40 || x[2] < 40),
      zakladki: [...tabs.querySelectorAll('.jk-tab')].filter(widac).map(e => e.textContent), wszystkie: tabs.querySelectorAll('.jk-tab').length,
      strzalki: document.querySelectorAll('.jk-tarr').length,
    };
  });
  const glowy = p => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(s => s.getClientRects().length && !s.classList.contains('przy')).map(s => {
    const r = s.getBoundingClientRect(), w = c => { const e = s.querySelector(':scope > .whead .' + c); if (!e || !e.getClientRects().length) return false; const x = e.getBoundingClientRect(); return x.width >= 18 && x.left >= r.left - 0.6 && x.right <= r.right + 0.6; };
    return { okno: s.getAttribute('aria-label'), wiecej: w('b-more'), zamknij: w('b-x'), szer: Math.round(r.width) };
  }));

  for (const [nazwa, w, h, jak] of SZEROKOSCI) {
    const { ctx, p } = await wejdz(w, h, jak);
    let s = await pas(p);
    await p.screenshot({ path: `${OUT}/pas-${nazwa.replace(' ', '-')}.png` });
    ok(`${nazwa}: obecny układ („${s.obecna}”) widać w całości, żaden napis w pasie nie jest urwany, nic nie wystaje za ekran, strzałek nie ma`, s.cala && !s.urwane.length && !s.zaKrawedzia.length && !s.strzalki, JSON.stringify(s));
    if (jak === 'dotyk') ok(`${nazwa}: każdy guzik w pasie ma na palec co najmniej 40 px`, !s.male.length, JSON.stringify(s.male));
    // to every layout in one or two moves, and it stands whole in the bar afterwards
    const nazwy = await p.evaluate(() => [...document.querySelectorAll('.jk-tabs .jk-tab')].map(e => ({ id: e.dataset.sp, n: e.textContent })));
    const zle = [];
    for (const u of [...nazwy].reverse()) {
      const tab = p.locator(`.jk-tab[data-sp="${u.id}"]`);
      if (await tab.isVisible()) await rusz(p, tab, jak);
      else {
        await rusz(p, p.locator(s.phone ? '.jk-spacebtn' : '.jk-tall'), jak);
        await p.waitForTimeout(350); const lista = await p.evaluate(() => { const L = (q) => document.querySelectorAll(q).length; return document.querySelector('.jk-wsz') ? { ile: L('.jk-wsz .wsz-k:not(.nowy)'), zazn: L('.jk-wsz .wsz-k.tu') } : { ile: L('.jk-menu.spaces [role="menuitemradio"]'), zazn: L('.jk-menu.spaces [aria-checked="true"]') }; });
        if (lista.ile !== nazwy.length || lista.zazn !== 1) zle.push(u.n + ': lista ' + JSON.stringify(lista));
        const poz = (s.phone ? p.locator('.jk-menu.spaces [role="menuitemradio"]').filter({ has: p.locator(`.mi-l > span:text-is("${u.n}")`) }) : p.locator(`.jk-wsz .wsz-k[data-sp="${u.id}"] .wsz-mini`)).first(); // od 25 XII ikona warstw pokazuje obrazki wszystkich pulpitów, a na telefonie zostaje lista
        await poz.scrollIntoViewIfNeeded(); await rusz(p, poz, jak);
      }
      await p.waitForTimeout(250);
      const po = await pas(p), jest = await p.evaluate(() => document.querySelector('.jk-tab.on').dataset.sp);
      if (jest !== u.id || !po.cala || po.urwane.length || po.zaKrawedzia.length) zle.push(u.n + ': ' + JSON.stringify([jest === u.id, po.cala, po.urwane, po.zaKrawedzia]));
    }
    ok(`${nazwa}: do każdego z ${nazwy.length} układów jednym albo dwoma ruchami, a po przejściu dalej nic nie urwane`, nazwy.length > 3 && !zle.length, JSON.stringify(zle));
    if (jak !== 'telefon') {
      const g = await glowy(p);
      ok(`${nazwa}: każde okno ma „…” i ✕ w swoich granicach`, g.length && g.every(x => x.wiecej && x.zamknij), JSON.stringify(g.filter(x => !x.wiecej || !x.zamknij)));
    }
    await ctx.close();
  }

  // napis o zapisie na Starcie: cały albo wcale
  {
    const { ctx, p } = await wejdz(1366, 768);
    const z = await p.evaluate(() => [...document.querySelectorAll('.prz-zapis')].filter(e => e.getClientRects().length).map(e => { const r = document.createRange(); r.selectNodeContents(e); const t = [...r.getClientRects()].filter(x => x.width > 1.5), box = e.getBoundingClientRect(); return { tekst: e.textContent, caly: t.every(x => (x.right <= box.right + 0.6 && x.bottom <= box.bottom + 0.6) || x.top >= box.bottom - 1), podpowiedz: !!e.title || !e.textContent }; }));
    ok('1366: napis o zapisie w pasku Startu stoi cały albo wcale, pełne zdanie w podpowiedzi', z.every(x => x.caly && x.podpowiedz), JSON.stringify(z));
    await ctx.close();
  }

  // Ściana ułożona na szerokim ekranie, potem w wąskim oknie
  {
    const { ctx, p } = await wejdz(1918, 950, null, { hash: '#ściana' });
    await p.setViewportSize({ width: 760, height: 900 }); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(3000);
    const proc = async () => parseInt(await p.locator('.win:not(.off) .w2-zv').first().textContent(), 10);
    const pierwsze = await proc();
    await p.screenshot({ path: `${OUT}/sciana-760.png` });
    await p.waitForTimeout(1600); await rusz(p, p.locator('.win:not(.off) .w2-zbar [aria-label="Pokaż wszystko (0)"]').first()); await p.waitForTimeout(700);
    const wszystko = await proc();
    ok('760: Ściana otwiera się czytelnie (co najmniej 55%), a „pokaż wszystko” dalej pokazuje wszystko', pierwsze >= 55 && wszystko < pierwsze, `${pierwsze}% → ${wszystko}%`);
    await ctx.close();
  }

  // podpowiedź na starcie: pod menu, schodzi po zmianie układu, nie wraca
  {
    const { ctx, p } = await wejdz(1024, 768, null, { hint: true });
    const jest = await p.locator('.jk-hint').count();
    await rusz(p, p.locator('.jk-brand'));
    const pod = await p.evaluate(() => { const h = document.querySelector('.jk-hint'), m = document.querySelector('.jk-menu'); if (!h || !m) return null; const a = h.getBoundingClientRect(), c = m.getBoundingClientRect(); const x0 = Math.max(a.left, c.left), x1 = Math.min(a.right, c.right), y0 = Math.max(a.top, c.top), y1 = Math.min(a.bottom, c.bottom); if (x1 <= x0 || y1 <= y0) return 'obok'; return document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2).closest('.jk-menu') ? 'menu na wierzchu' : 'podpowiedź na menu'; });
    ok('podpowiedź na pierwszym wejściu jest, a otwarte menu Jaskini nie leży pod nią', jest === 1 && (pod === 'obok' || pod === 'menu na wierzchu'), `${jest} ${pod}`);
    await p.keyboard.press('Escape');
    await p.evaluate(() => window.__JASK.openWinOfType('rozmowa', { free: true, w: 0.6, h: 0.9, x: 0.02, y: 0.1 })); await p.waitForTimeout(900);
    const ok2 = await p.evaluate(() => { const h = document.querySelector('.jk-hint'), f = [...document.querySelectorAll('section.win.float')].find(x => x.getClientRects().length); if (!h || !f) return 'brak ' + (h ? 'okienka' : 'podpowiedzi'); const a = h.getBoundingClientRect(), c = f.getBoundingClientRect(), x = (Math.max(a.left, c.left) + Math.min(a.right, c.right)) / 2, y = (Math.max(a.top, c.top) + Math.min(a.bottom, c.bottom)) / 2; return Math.min(a.bottom, c.bottom) > Math.max(a.top, c.top) && document.elementFromPoint(x, y).closest('section.win.float') ? 'okienko na wierzchu' : 'podpowiedź na okienku'; });
    ok('pływające okienko leży nad podpowiedzią', ok2 === 'okienko na wierzchu', ok2);
    await rusz(p, p.locator('section.win.float .b-x').first()); await p.waitForTimeout(1500); // the house keeps the layout: left open it would come to the phone below
    await rusz(p, p.locator('.jk-tab').first());
    const po = await p.locator('.jk-hint').count();
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    ok('schodzi po zmianie układu i nie wraca po przeładowaniu', po === 0 && (await p.locator('.jk-hint').count()) === 0, String(po));
    await ctx.close();
  }
  {
    const { ctx, p } = await wejdz(1366, 768, null, { hint: true });
    const jest = await p.locator('.jk-hint').count(); await p.waitForTimeout(21000);
    ok('nietknięta schodzi sama po 20 s', jest === 1 && (await p.locator('.jk-hint').count()) === 0, String(jest));
    await ctx.close();
  }

  // czat pod oknem na telefonie, po wysłaniu słowa
  {
    const { ctx, p } = await wejdz(390, 844, 'telefon');
    await rusz(p, p.locator('section.win:visible .whead .b-more').first(), 'telefon');
    const poz = p.locator('.jk-menu .mi').filter({ hasText: 'Czat pod tym oknem' }).first(); await poz.scrollIntoViewIfNeeded(); await rusz(p, poz, 'telefon'); await p.waitForTimeout(1200);
    await rusz(p, p.locator('.wczat textarea').first(), 'telefon'); await p.keyboard.type('Cześć z wąskiego okna'); await rusz(p, p.locator('.wczat .rz-wy').first(), 'telefon'); await p.waitForTimeout(3000);
    const g = await p.evaluate(() => { const gl = document.querySelector('.wczat .rz-gl'); if (!gl) return null; const r = gl.getBoundingClientRect(); const d = [...gl.children].filter(e => e.getClientRects().length && e.getBoundingClientRect().width).map(e => ({ t: e.textContent.trim(), l: Math.round(e.getBoundingClientRect().left), p: Math.round(e.getBoundingClientRect().right) }));
      return { szer: [Math.round(r.left), Math.round(r.right)], d, mieszcza: d.every(x => x.l >= r.left - 0.6 && x.p <= r.right + 0.6), rozdzielone: d.filter(x => x.t).every((x, i, a) => !i || x.l - a[i - 1].p >= 4), wycisz: !!gl.querySelector('.rz-slowo'),
        scisniete: [...gl.querySelectorAll('.rz-chip, .rz-chip span, .rz-chip b')].filter(e => e.getClientRects().length).filter(e => { const t = document.createRange(); t.selectNodeContents(e); return t.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.6; }).map(e => e.textContent) }; });
    await p.screenshot({ path: `${OUT}/czat-390.png` });
    ok('390: pasek rozmowy po wysłaniu słowa mieści się cały, „Wycisz” nie klei się do sąsiada, „przy:” nie wychodzi za krawędź', !!g && g.wycisz && g.mieszcza && g.rozdzielone && !g.scisniete.length, JSON.stringify(g));
    await ctx.close();
  }

  // przeciągnięcie zakładki myszą działa dalej, a te spod „Więcej” zostają na swoich miejscach
  {
    const { ctx, p } = await wejdz(760, 900);
    const kolej = () => p.evaluate(() => [...document.querySelectorAll('.jk-tabs .jk-tab')].map(e => e.textContent));
    await rusz(p, p.locator('.jk-tab').first()); await p.waitForTimeout(600);
    const przed = await kolej(), a = await p.locator('.jk-tab').nth(0).boundingBox(), c = await p.locator('.jk-tab').nth(1).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(c.x + c.width - 3, c.y + c.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
    const po = await kolej();
    ok('760: przeciągnięta zakładka zmienia miejsce, reszta zostaje', po[0] === przed[1] && po[1] === przed[0] && po.slice(2).join() === przed.slice(2).join(), JSON.stringify([przed, po]));
    await ctx.close();
  }

  ok('strona bez błędów', !bledy.length, bledy.join(' | '));
  await b.close();
  const n = wyn.filter(Boolean).length; console.log(n + '/' + wyn.length); process.exit(n === wyn.length ? 0 : 1);
})();
