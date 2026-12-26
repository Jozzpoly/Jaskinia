// R17 i R19 (16 XII): prawy klik na wierszu Katastru i na działce mapy daje menu projektu; nowa notatka na Ścianie przyjmuje pisanie od razu.
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); window.__JASK_PLACE = 'web'; } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('.jk-tab', { hasText: 'Przegląd' }).first().click(); await p.waitForTimeout(1500);
  const menu = () => p.evaluate(() => { const m = document.querySelector('.jk-menu'); return m ? { glowa: m.querySelector('.mi-head')?.textContent || '', poz: [...m.querySelectorAll('.mi')].map(x => x.querySelector('.mi-l > span')?.textContent || '') } : null; });
  // A. a Kataster row
  const w = await p.evaluate(() => { const win = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth > 0 && /Kataster/.test(e.querySelector('.wtype')?.textContent || '')); if (!win) return null; const body = win.querySelector('.wbody'), row0 = body.querySelector('.krow'); body.scrollTop += row0.getBoundingClientRect().top - body.getBoundingClientRect().top - 8; for (const row of body.querySelectorAll('.krow')) { const hd = row.querySelector('.khead'), r = hd.getBoundingClientRect(), x = r.x + 60, y = r.y + 22; if (document.elementFromPoint(x, y)?.closest('.khead') === hd) return { repo: row.dataset.repo, x, y }; } return null; });
  ok('A0 jest wiersz Katastru', !!w, JSON.stringify(w));
  if (w) {
    await p.mouse.click(w.x, w.y, { button: 'right' }); await p.waitForTimeout(350);
    const m = await menu();
    ok('A1 prawy klik na wierszu Katastru: menu projektu', !!m && m.poz.includes('Karta projektu') && m.poz.includes('Powiedz agentom o tym'), JSON.stringify(m));
    await p.screenshot({ path: OUT + '-a1.png' });
    if (m && m.poz.includes('Powiedz agentom o tym')) {
      await p.locator('.jk-menu .mi', { hasText: 'Powiedz agentom o tym' }).first().click(); await p.waitForTimeout(400);
      const sl = await p.evaluate(() => { const e = document.querySelector('.jk-uwaga'); return e ? { przy: e.querySelector('.uw-przy')?.textContent || '', fokus: document.activeElement?.classList.contains('jk-in') } : null; });
      ok('A2 „Powiedz agentom o tym”: okno słowa przy tym projekcie, kursor w polu', !!sl && sl.fokus && sl.przy.length > 5, JSON.stringify(sl) + ' ' + w.repo);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
  }
  // B. a parcel of the map
  const dz = await p.evaluate(() => { for (const g of document.querySelectorAll('svg.map g.parcel')) { const r = g.getBoundingClientRect(); if (r.width > 60 && r.height > 40) return { repo: g.dataset.repo, x: r.x + r.width / 2, y: r.y + r.height / 2 }; } return null; });
  if (dz) {
    await p.mouse.click(dz.x, dz.y, { button: 'right' }); await p.waitForTimeout(350);
    const m = await menu();
    ok('B1 prawy klik na działce mapy: menu projektu', !!m && m.poz.includes('Karta projektu'), JSON.stringify(m));
    if (m && m.poz.includes('Karta projektu')) {
      await p.locator('.jk-menu .mi', { hasText: 'Karta projektu' }).first().click(); await p.waitForTimeout(700);
      ok('B2 „Karta projektu” zaznacza ten projekt', (await p.evaluate(() => window.__JASK.store.sel)) === dz.repo);
    }
  }
  // C. the window bar keeps its own menu; a right click in a Karta (not a list) gives nothing of ours
  const bar = await p.evaluate(() => { const win = [...document.querySelectorAll('section.win')].find(e => e.offsetWidth > 0 && /Kataster/.test(e.querySelector('.wtype')?.textContent || '')); const r = win.querySelector('header.whead').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.keyboard.press('Escape'); await p.mouse.click(bar[0], bar[1], { button: 'right' }); await p.waitForTimeout(300);
  const mb = await menu();
  ok('C1 pasek okna dalej daje menu okna', !!mb && !mb.poz.includes('Powiedz agentom o tym'), JSON.stringify(mb));
  await p.keyboard.press('Escape');
  // D. a new note on the wall takes typing at once (a blind hand, 16 Dec: the first words were lost)
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const ile0 = await p.evaluate(() => document.querySelectorAll('.wall2 .wn').length);
  await p.locator('section.win:visible button', { hasText: 'Notatka' }).first().click(); await p.waitForTimeout(250);
  await p.keyboard.type('pierwsze słowa');
  await p.waitForTimeout(300);
  const nt = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wn textarea')].map(t => t.value));
  ok('D1 nowa notatka: pierwsze słowa trafiają do niej od razu', nt.some(v => v === 'pierwsze słowa'), JSON.stringify(nt) + ' notatek przed ' + ile0);
  await p.screenshot({ path: OUT + '-d1.png' });
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
