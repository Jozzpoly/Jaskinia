// Ściana po ręce Opusa Code (16 XII): karta na pływającą Grę nad Ścianą, prawy klik w ramce (rodzinie), słowo przy karcie.
const { chromium } = require('playwright');
const sharp = require('sharp');
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const wyniki = []; const ok = (n, w, s = '') => wyniki.push((w ? 'TAK ' : 'NIE ') + n + (s ? ' — ' + s : ''));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); window.__JASK_PLACE = 'web'; } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2000);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const shot = async n => { await sharp(await p.screenshot()).jpeg({ quality: 78 }).toFile(`${OUT}-${n}.jpg`); };
  const okna = () => p.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => !e.hidden && e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.id, n: (e.querySelector('.wtype')?.textContent || '').trim(), f: e.classList.contains('float'), r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const sciana = (await okna()).find(o => o.n.includes('Ściana'));
  ok('0 jest Ściana', !!sciana, (await okna()).map(o => o.n).join(', '));
  const dom = await (await p.request.get(BAZA + '/api/srodowisko/jaskinia')).json().catch(() => ({}));
  const grajNazwy = new Set((dom.repos || []).filter(r => r.pages && !r.tab && r.life !== 'zakończone').map(r => 'c:' + r.name));
  // A. a floating „Gra” over the middle of the wall
  await p.evaluate(() => window.__JASK.openWinOfType('gra', { free: true, w: 0.3, h: 0.4 })); await p.waitForTimeout(900);
  let gra = (await okna()).find(o => o.f && /Gra/.test(o.n));
  ok('A0 pływająca Gra stoi nad Ścianą', !!gra && gra.r[0] < sciana.r[0] + sciana.r[2] && gra.r[0] + gra.r[2] > sciana.r[0] && gra.r[1] < sciana.r[1] + sciana.r[3] && gra.r[1] + gra.r[3] > sciana.r[1], JSON.stringify(gra) + ' ściana ' + sciana.r);
  const karty = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')].filter(e => e.offsetWidth > 20).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, r: [r.x, r.y, r.width, r.height].map(Math.round) }; }));
  const pod = (k, o) => !(k.r[0] + k.r[2] < o.r[0] || k.r[0] > o.r[0] + o.r[2] || k.r[1] + k.r[3] < o.r[1] || k.r[1] > o.r[1] + o.r[3]);
  const zazn = await p.evaluate(() => 'c:' + window.__JASK.store.sel); // zaznaczony projekt okno „Gra” gra i tak, więc niczego by nie pokazał
  const k0 = karty.find(k => grajNazwy.has(k.k) && k.k !== zazn && !pod(k, gra) && k.r[0] > sciana.r[0] + 20 && k.r[1] > sciana.r[1] + 60 && k.r[1] + k.r[3] < sciana.r[1] + sciana.r[3] - 20);
  ok('A1 karta z grą, nie pod Grą', !!k0, k0 ? k0.k : 'brak; grywalnych ' + karty.filter(k => grajNazwy.has(k.k)).length);
  if (k0 && gra) {
    await p.mouse.move(k0.r[0] + k0.r[2] / 2, k0.r[1] + 12); await p.mouse.down();
    await p.mouse.move(k0.r[0] + k0.r[2] / 2 + 30, k0.r[1] + 30, { steps: 4 });
    await p.mouse.move(gra.r[0] + gra.r[2] / 2, gra.r[1] + gra.r[3] / 2, { steps: 18 }); await p.waitForTimeout(150);
    const nad = await p.evaluate(() => ({ cel: [...document.querySelectorAll('section.win.cel')].map(e => (e.querySelector('.wtype')?.textContent || '').trim()), hint: document.querySelector('.jk-cel-hint')?.textContent || '' }));
    ok('A2 nad pływającą Grą: okno zabarwione i „puść: zagraj tu”', nad.cel.length === 1 && /Gra/.test(nad.cel[0]) && /zagraj tu/.test(nad.hint), JSON.stringify(nad));
    await shot('a2-nad-gra');
    await p.mouse.up(); await p.waitForTimeout(900);
    const wg = await p.evaluate(id => JSON.parse(JSON.stringify(window.__JASK.L.wins[id] || null)), gra.id);
    ok('A3 pływająca Gra gra upuszczony projekt', wg && wg.type === 'gra' && wg.pin === k0.k.slice(2), JSON.stringify(wg) + ' ' + k0.k);
    const k0po = await p.evaluate(k => { const e = document.querySelector(`.wall2 .wc[data-k="${k}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y].map(Math.round); }, k0.k);
    ok('A4 karta na Ścianie wróciła na swoje miejsce', !!k0po && Math.abs(k0po[0] - k0.r[0]) < 3 && Math.abs(k0po[1] - k0.r[1]) < 3, JSON.stringify(k0po) + ' vs ' + k0.r.slice(0, 2));
    // a move under nothing (within the wall, away from the float) still moves the card on the wall
    const k1 = karty.find(k => k.k !== k0.k && !pod(k, gra) && k.r[0] > sciana.r[0] + 60 && k.r[1] > sciana.r[1] + 80 && k.r[1] + k.r[3] < sciana.r[1] + sciana.r[3] - 80);
    if (k1) {
      const before = await p.evaluate(([id, n]) => JSON.stringify(window.__JASK.L.wins[id].st.cards[n]), [sciana.id, k1.k.slice(2)]);
      await p.mouse.move(k1.r[0] + k1.r[2] / 2, k1.r[1] + 12); await p.mouse.down();
      await p.mouse.move(k1.r[0] + k1.r[2] / 2 + 40, k1.r[1] + 52, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
      const after = await p.evaluate(([id, n]) => JSON.stringify(window.__JASK.L.wins[id].st.cards[n]), [sciana.id, k1.k.slice(2)]);
      ok('A5 zwykłe przesunięcie karty po Ścianie dalej działa', before !== after, before + ' → ' + after);
      await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
    }
    await p.evaluate(id => window.__JASK.closeW && window.__JASK.closeW(id), gra.id); await p.waitForTimeout(500);
  }
  // B. a right click inside a frame (a family): that frame's menu
  const ramka = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.wall2 .wc')].map(e => e.getBoundingClientRect());
    const win = [...document.querySelectorAll('section.win')].find(e => (e.querySelector('.wtype')?.textContent || '').includes('Ściana')).getBoundingClientRect();
    for (const f of document.querySelectorAll('.wall2 [data-k^="f:"]')) {
      const r = f.getBoundingClientRect(); if (r.width < 80 || r.height < 80) continue;
      for (const [fx, fy] of [[0.5, 0.92], [0.08, 0.92], [0.92, 0.92], [0.5, 0.5], [0.08, 0.5]]) {
        const x = r.x + r.width * fx, y = r.y + r.height * fy;
        if (x < win.x + 10 || x > win.right - 10 || y < win.y + 50 || y > win.bottom - 10) continue;
        if (cards.some(c => x > c.x - 4 && x < c.right + 4 && y > c.y - 4 && y < c.bottom + 4)) continue;
        const top = document.elementFromPoint(x, y); if (!top || top.closest('.wc, .wn, [data-grip], .w2-zbar, .w2-mini')) continue;
        return { k: f.dataset.k, x, y, lab: (f.querySelector('.wf-lab')?.textContent || '').trim() };
      }
    }
    return null;
  });
  ok('B0 jest ramka z wolnym miejscem', !!ramka, JSON.stringify(ramka));
  if (ramka) {
    await p.mouse.click(ramka.x, ramka.y, { button: 'right' }); await p.waitForTimeout(350);
    const m = await p.evaluate(() => { const m = document.querySelector('.jk-menu'); return m ? { glowa: m.querySelector('.mi-head')?.textContent || '', poz: [...m.querySelectorAll('.mi')].map(x => x.querySelector('.mi-l > span')?.textContent || '') } : null; });
    ok('B1 prawy klik w ramce: menu tej ramki, nie pustej ściany', !!m && m.glowa.startsWith(ramka.lab) && m.poz.includes('Zaznacz wszystko w ramce'), JSON.stringify(m));
    ok('B2 w menu ramki jest słowo przy ramce', !!m && m.poz.some(x => /^Powiedz agentom o ramce \(\d+\)$/.test(x)), JSON.stringify(m && m.poz));
    await shot('b1-menu-ramki');
    if (!(m && m.poz.includes('Zaznacz wszystko w ramce'))) { await p.keyboard.press('Escape'); } else {
    await p.locator('.jk-menu .mi', { hasText: 'Zaznacz wszystko w ramce' }).first().click(); await p.waitForTimeout(300);
    const ile = await p.evaluate(() => document.querySelectorAll('.wall2 .wc.picked').length);
    ok('B3 „Zaznacz wszystko w ramce” zaznacza jej karty', ile > 0, ile + ' zaznaczonych');
    // the colour submenu stands by its item, not in the corner
    await p.mouse.click(ramka.x, ramka.y, { button: 'right' }); await p.waitForTimeout(300);
    const pz = await p.locator('.jk-menu .mi', { hasText: 'Kolor i usuwanie ramki…' }).first().boundingBox();
    await p.locator('.jk-menu .mi', { hasText: 'Kolor i usuwanie ramki…' }).first().click(); await p.waitForTimeout(300);
    const sub = await p.evaluate(() => { const m = document.querySelector('.jk-menu'); if (!m) return null; const r = m.getBoundingClientRect(); return { r: [r.x, r.y, r.bottom].map(Math.round), glowa: m.querySelector('.mi-head')?.textContent || '' }; });
    ok('B4 podmenu ramki stoi przy pozycji (pod nią albo nad nią), nie w rogu ekranu', !!sub && !!pz && (Math.abs(sub.r[1] - (pz.y + pz.height)) < 14 || Math.abs(sub.r[2] - pz.y) < 14 || sub.r[1] >= 8 && sub.r[2] >= pz.y) && !(sub.r[0] <= 10 && sub.r[1] <= 10), JSON.stringify(sub) + ' pozycja ' + JSON.stringify(pz && [pz.x, pz.y].map(Math.round)));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
  }
  // C. a right click on a card: a word at it; the window says where
  const kc = (await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')].filter(e => e.offsetWidth > 40).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x + r.width / 2, y: r.y + 14 }; })))[3];
  await p.mouse.click(kc.x, kc.y); await p.waitForTimeout(150);
  await p.mouse.click(kc.x, kc.y, { button: 'right' }); await p.waitForTimeout(350);
  const mc = await p.evaluate(() => [...document.querySelectorAll('.jk-menu .mi')].map(x => x.querySelector('.mi-l > span')?.textContent || ''));
  ok('C1 menu karty ma „Powiedz agentom o tym”', mc.includes('Powiedz agentom o tym'), JSON.stringify(mc));
  if (mc.includes('Powiedz agentom o tym')) {
    await p.locator('.jk-menu .mi', { hasText: 'Powiedz agentom o tym' }).first().click(); await p.waitForTimeout(400);
    const sl = await p.evaluate(() => { const e = document.querySelector('.jk-uwaga'); if (!e) return null; const r = e.getBoundingClientRect(); return { przy: e.querySelector('.uw-przy')?.textContent || '', r: [r.x, r.y].map(Math.round), fokus: document.activeElement?.classList.contains('jk-in') }; });
    const krotka = dom.repos?.find(r => 'c:' + r.name === kc.k)?.short || kc.k.slice(2);
    ok('C2 okno słowa: „przy: <ten projekt>”, kursor w polu, przy ręce', !!sl && sl.przy.includes(krotka) && sl.fokus && Math.abs(sl.r[0] - kc.x) < 500, JSON.stringify(sl) + ' ' + krotka);
    await shot('c2-slowo-przy-karcie');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  }
  // D. two cards picked: the word speaks of both
  const dwie = (await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc[data-k^="c:"]')].filter(e => e.offsetWidth > 40).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x + r.width / 2, y: r.y + 14 }; }))).slice(5, 7);
  await p.mouse.click(dwie[0].x, dwie[0].y); await p.waitForTimeout(150);
  await p.keyboard.down('Shift'); await p.mouse.click(dwie[1].x, dwie[1].y); await p.keyboard.up('Shift'); await p.waitForTimeout(200);
  await p.mouse.click(dwie[1].x, dwie[1].y, { button: 'right' }); await p.waitForTimeout(350);
  const md = await p.evaluate(() => [...document.querySelectorAll('.jk-menu .mi')].map(x => x.querySelector('.mi-l > span')?.textContent || ''));
  ok('D1 dwie zaznaczone: „Powiedz agentom o zaznaczonych (2)”', md.includes('Powiedz agentom o zaznaczonych (2)'), JSON.stringify(md));
  await p.keyboard.press('Escape');
  // E. the wall's own submenu (Ułóż…) stands by its item too
  const pusto = await p.evaluate(() => { const win = [...document.querySelectorAll('section.win')].find(e => (e.querySelector('.wtype')?.textContent || '').includes('Ściana')).getBoundingClientRect(); for (let y = win.bottom - 30; y > win.y + 60; y -= 23) for (let x = win.x + 30; x < win.right - 30; x += 37) { const e = document.elementFromPoint(x, y); if (e && e.closest('.wall2') && !e.closest('.wc, .wn, [data-k], .w2-zbar, .w2-mini')) return { x, y }; } return null; });
  if (pusto) {
    await p.mouse.click(pusto.x, pusto.y, { button: 'right' }); await p.waitForTimeout(300);
    const pu = await p.locator('.jk-menu .mi', { hasText: 'Ułóż…' }).first().boundingBox();
    await p.locator('.jk-menu .mi', { hasText: 'Ułóż…' }).first().click(); await p.waitForTimeout(300);
    const su = await p.evaluate(() => { const m = document.querySelector('.jk-menu'); if (!m) return null; const r = m.getBoundingClientRect(); return { r: [r.x, r.y].map(Math.round), glowa: m.querySelector('.mi-head')?.textContent || '' }; });
    ok('E1 podmenu „Ułóż…” stoi przy pozycji, nie w rogu', !!su && !!pu && !(su.r[0] <= 10 && su.r[1] <= 10) && Math.abs(su.r[1] - pu.y) < 400, JSON.stringify(su) + ' pozycja ' + JSON.stringify(pu && [pu.x, pu.y].map(Math.round)));
    await p.keyboard.press('Escape');
  }
  ok('Z bez błędów strony', !bledy.length, bledy.join(' | ').slice(0, 300));
  console.log(wyniki.join('\n'));
  console.log('ZLICZENIE', wyniki.filter(x => x.startsWith('TAK')).length + '/' + wyniki.length);
  await b.close();
})().catch(e => { console.error('PADŁO', e); process.exit(1); });
