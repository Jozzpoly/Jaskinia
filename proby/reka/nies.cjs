// R16 poza Ścianą (16 XII): wiersz Katastru i działka mapy niesione na inne okno; zwykły klik bez zmian; Ctrl+klik na Ścianie.
const { chromium } = require('playwright');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); window.__JASK_PLACE = 'web'; } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'networkidle' }); await p.waitForTimeout(2200);
  const okna = () => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => !e.hidden && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, n: (e.querySelector('.wtype')?.textContent || '').trim(), f: e.classList.contains('float'), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const sel = () => p.evaluate(() => window.__JASK.store.sel);
  const dom = await (await p.request.get(BAZA + '/api/srodowisko/jaskinia')).json().catch(() => ({}));
  const graj = new Set((dom.repos || []).filter(r => r.pages && !r.tab && r.life !== 'zakończone').map(r => r.name));
  const o0 = await okna();
  const kat = o0.find(o => o.n.includes('Kataster')), karta = o0.find(o => o.n.includes('Karta'));
  ok('0 są Kataster i Karta projektu', !!kat && !!karta, o0.map(o => o.n).join(', '));
  const wiersz = async (nie, chceGre) => p.evaluate(([id, nie, gry, chce]) => {
    // the rows start under the filters: the window scrolls so that rows fill it
    const body = document.querySelector(`section.win[data-id="${id}"] .wbody`), rows = [...body.querySelectorAll('.krow')];
    const cel0 = rows.find(r => r.dataset.repo !== nie && (!chce || gry.includes(r.dataset.repo)));
    const pas = body.querySelector('.ktools'), pod = pas && getComputedStyle(pas).position === 'sticky' ? pas.getBoundingClientRect().height + 30 : 0; // szeroki Kataster: pasek szukania stoi przyklejony nad wierszami
    if (cel0) body.scrollTop += cel0.getBoundingClientRect().top - body.getBoundingClientRect().top - 8 - pod;
    for (const h of document.querySelectorAll(`section.win[data-id="${id}"] .krow > .khead`)) {
      const row = h.closest('.krow'), r = h.getBoundingClientRect(), win = h.closest('.wbody').getBoundingClientRect();
      if (r.top < win.top + 2 || r.top + 34 > win.bottom - 4 || r.width < 100) continue;
      const top = document.elementFromPoint(r.x + 130, r.y + 22); if (!top || !row.contains(top)) continue;
      if (row.dataset.repo === nie || (chce && !gry.includes(row.dataset.repo))) continue;
      return { repo: row.dataset.repo, x: r.x + 130, y: r.y + 22, open: row.classList.contains('open') };
    }
    return null;
  }, [kat.id, nie, [...graj], !!chceGre]);
  const otwarty = repo => p.evaluate(([id, repo]) => document.querySelector(`section.win[data-id="${id}"] .krow[data-repo="${repo}"]`)?.classList.contains('open'), [kat.id, repo]);
  // A. a Kataster row carried onto the Karta: the Karta shows that project; the row did not fold open
  const s0 = await sel();
  const w1 = await wiersz(s0);
  ok('A0 jest wiersz innego projektu niż zaznaczony', !!w1, JSON.stringify(w1) + ' zaznaczony ' + s0);
  if (w1) {
    await p.mouse.move(w1.x, w1.y); await p.mouse.down();
    await p.mouse.move(w1.x + 20, w1.y + 6, { steps: 3 });
    await p.mouse.move(karta.r[0] + karta.r[2] / 2, karta.r[1] + karta.r[3] / 2, { steps: 16 }); await p.waitForTimeout(120);
    const nad = await p.evaluate(() => ({ cel: [...document.querySelectorAll('section.win.cel')].map(e => (e.querySelector('.wtype')?.textContent || '').trim()), hint: document.querySelector('.jk-cel-hint')?.textContent || '' }));
    ok('A1 nad Kartą: okno zabarwione i słowo przy ręce', nad.cel.length === 1 && /Karta/.test(nad.cel[0]) && /puść/.test(nad.hint), JSON.stringify(nad));
    await p.screenshot({ path: OUT + '-a1.png' });
    await p.mouse.up(); await p.waitForTimeout(600);
    ok('A2 po puszczeniu zaznaczony jest ten projekt', (await sel()) === w1.repo, (await sel()) + ' vs ' + w1.repo);
    ok('A3 wiersz Katastru się nie rozwinął ani nie zwinął', (await otwarty(w1.repo)) === w1.open);
    ok('A4 nic nie zostało zabarwione, nie ma słowa ani ducha przy ręce', await p.evaluate(() => !document.querySelector('section.win.cel, .jk-cel-hint, .jk-ghost') && !document.querySelector('.jk.dragging')));
  }
  // B. a plain click on a row head still does what it did
  const w2 = await wiersz(await sel());
  if (w2) {
    await p.mouse.click(w2.x, w2.y); await p.waitForTimeout(400);
    ok('B1 zwykły klik w wiersz dalej zaznacza projekt', (await sel()) === w2.repo, (await sel()) + ' vs ' + w2.repo);
    const po = await otwarty(w2.repo);
    ok('B2 i dalej rozwija albo zwija wiersz', po !== w2.open, `przed ${w2.open} po ${po}`);
    // C. pressed, moved inside its own window and let go: nothing happens (no fold, no pick)
    const s1 = await sel(), w3 = await wiersz(s1);
    if (w3) {
      await p.mouse.move(w3.x, w3.y); await p.mouse.down(); await p.mouse.move(w3.x + 30, w3.y + 4, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
      ok('C1 drżący klik (30 px we własnym oknie) zostaje zwykłym klikiem: zaznacza i rozwija', (await sel()) === w3.repo && (await otwarty(w3.repo)) !== w3.open, `sel ${await sel()} (wiersz ${w3.repo}), open ${await otwarty(w3.repo)} (było ${w3.open})`);
      // the parcel's tip does not ride with a carried parcel (checked below on the map)
    }
  }
  // D. onto a floating „Gra”: that game plays there
  await p.evaluate(() => window.__JASK.openWinOfType('gra', { free: true, w: 0.28, h: 0.36 })); await p.waitForTimeout(900);
  const gra = (await okna()).find(o => o.f && /Gra/.test(o.n));
  const w4 = await wiersz(null, true);
  // 24 XII ta jedna linia padła dwa razy z rzędu na maszynie i ani razu u mnie: gdy wiersza nie ma, wypis mówi, co go zasłania
  const czemu = w4 ? '' : await p.evaluate(([id, gry]) => { const body = document.querySelector(`section.win[data-id="${id}"] .wbody`), R = [...body.querySelectorAll('.krow')], c = R.find(r => gry.includes(r.dataset.repo)), q = c && c.querySelector('.khead').getBoundingClientRect(), w = body.getBoundingClientRect(), e = q && document.elementFromPoint(q.x + 130, q.y + 22); return JSON.stringify({ gier: gry.length, wierszy: R.length, wiersz: c && c.dataset.repo, y: q && Math.round(q.y), okno: [Math.round(w.y), Math.round(w.bottom)], przewiniete: body.scrollTop, naWierzchu: e && `${e.tagName}.${e.className}` }); }, [kat.id, [...graj]]);
  ok('D0 pływająca Gra i wiersz projektu z grą', !!gra && !!w4, JSON.stringify(gra) + ' ' + JSON.stringify(w4) + ' ' + czemu);
  if (gra && w4) {
    await p.mouse.move(w4.x, w4.y); await p.mouse.down();
    await p.mouse.move(w4.x + 20, w4.y + 6, { steps: 3 });
    await p.mouse.move(gra.r[0] + gra.r[2] / 2, gra.r[1] + gra.r[3] / 2, { steps: 16 }); await p.waitForTimeout(120);
    const hint = await p.evaluate(() => document.querySelector('.jk-cel-hint')?.textContent || '');
    await p.screenshot({ path: OUT + '-d1.png' });
    await p.mouse.up(); await p.waitForTimeout(800);
    const wg = await p.evaluate(id => JSON.parse(JSON.stringify(window.__JASK.L.wins[id] || null)), gra.id);
    ok('D1 nad Grą: „puść: zagraj tu”', /zagraj tu/.test(hint), hint);
    ok('D2 Gra gra niesiony projekt', !!wg && wg.pin === w4.repo, JSON.stringify(wg) + ' ' + w4.repo);
  }
  // E. Esc while carrying: nothing changes
  const s2 = await sel(), w5 = await wiersz(s2);
  if (w5) {
    await p.mouse.move(w5.x, w5.y); await p.mouse.down(); await p.mouse.move(karta.r[0] + karta.r[2] / 2, karta.r[1] + karta.r[3] / 2, { steps: 14 });
    await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(500);
    ok('E1 Esc w trakcie niesienia: nic się nie zmienia', (await sel()) === s2 && await p.evaluate(() => !document.querySelector('section.win.cel, .jk-cel-hint, .jk-ghost, .jk.dragging')), `sel ${await sel()} (było ${s2})`);
  }
  // F. the map: a parcel carried onto the Karta selects it
  await p.locator('.jk-tab', { hasText: 'Przegląd' }).first().click(); await p.waitForTimeout(1500);
  const o2 = await okna(), karta2 = o2.find(o => o.n.includes('Karta'));
  const s3 = await sel();
  const dz = await p.evaluate(s => { for (const g of document.querySelectorAll('svg.map g.parcel')) { if (g.dataset.repo === s) continue; const r = g.getBoundingClientRect(); if (r.width > 60 && r.height > 40) return { repo: g.dataset.repo, x: r.x + r.width / 2, y: r.y + r.height / 2 }; } return null; }, s3);
  ok('F0 Przegląd: jest działka i Karta', !!dz && !!karta2, JSON.stringify(dz) + ' ' + (o2.map(o => o.n).join(', ')));
  if (dz && karta2) {
    await p.mouse.move(dz.x, dz.y); await p.mouse.down(); await p.mouse.move(dz.x + 20, dz.y + 8, { steps: 3 });
    await p.mouse.move(karta2.r[0] + karta2.r[2] / 2, karta2.r[1] + karta2.r[3] / 2, { steps: 16 });
    const dymek = await p.evaluate(() => { const t = document.querySelector('body > .tip'); return !!t && !t.hidden; });
    ok('F2 w trakcie niesienia działki nie jedzie z ręką jej dymek', !dymek);
    await p.mouse.up(); await p.waitForTimeout(600);
    ok('F1 działka mapy niesiona na Kartę: zaznaczony ten projekt', (await sel()) === dz.repo, (await sel()) + ' vs ' + dz.repo);
  }
  // G. the wall: Ctrl+click adds to the picked cards, and a drag carries them all
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const kk = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')].filter(e => e.offsetWidth > 40).slice(4, 7).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x + r.width / 2, y: r.y + 14 }; }));
  await p.mouse.click(kk[0].x, kk[0].y); await p.waitForTimeout(150);
  await p.keyboard.down('Control'); await p.mouse.click(kk[1].x, kk[1].y); await p.mouse.click(kk[2].x, kk[2].y); await p.keyboard.up('Control'); await p.waitForTimeout(200);
  const ile = await p.evaluate(() => document.querySelectorAll('.wall2 .wc.picked').length);
  ok('G1 Ctrl+klik dokłada karty do zaznaczenia (3)', ile === 3, ile + ' zaznaczonych');
  const sc = (await okna()).find(o => o.n.includes('Ściana'));
  const przed = await p.evaluate(([id, ks]) => ks.map(k => JSON.stringify(window.__JASK.L.wins[id].st.cards[k.slice(2)])), [sc.id, kk.map(x => x.k)]);
  await p.mouse.move(kk[1].x, kk[1].y); await p.mouse.down(); await p.mouse.move(kk[1].x + 30, kk[1].y + 40, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  const po = await p.evaluate(([id, ks]) => ks.map(k => JSON.stringify(window.__JASK.L.wins[id].st.cards[k.slice(2)])), [sc.id, kk.map(x => x.k)]);
  ok('G2 przeciągnięcie jednej z nich niesie wszystkie trzy', po.every((v, i) => v !== przed[i]), JSON.stringify({ przed, po }).slice(0, 260));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
