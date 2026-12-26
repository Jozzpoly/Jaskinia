// Druga linia Muse (16 XII, słowa w domu do Opusa czatu): pęknięcia w #245, #247–#251, #257 sprawdzone ręką. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const nowy = async (b, opcje = {}) => {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, ...opcje });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); p.bledy = []; p.on('pageerror', e => p.bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  return { ctx, p };
};
(async () => {
  const b = await chromium.launch();
  const bledy = [];
  // ---------- A. Ściana ----------
  {
    const { ctx, p } = await nowy(b);
    await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
    const wr = await p.evaluate(() => { const r = document.querySelector('.wall2').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    const pusto = [wr[0] + wr[2] - 24, wr[1] + wr[3] - 60];
    const zoom = () => p.evaluate(() => document.querySelector('.wall2 .w2-zv')?.textContent || document.querySelector('.w2-zv')?.textContent);
    await p.mouse.click(pusto[0], pusto[1]); await p.waitForTimeout(200);
    const z0 = await zoom();
    await p.keyboard.press('+'); await p.waitForTimeout(700);
    const z1 = await zoom();
    await p.keyboard.press('Control+0'); await p.waitForTimeout(500);
    const z2 = await zoom();
    ok('A1 nad Ścianą Ctrl+0 zostaje przeglądarki: widok Ściany się nie rusza (a samo + przybliża)', z1 !== z0 && z2 === z1, JSON.stringify([z0, z1, z2]));
    // a note through the T panel, picked by its grip
    await p.keyboard.press('t'); await p.waitForTimeout(500);
    await p.locator('.wpn-l .wt-b', { hasText: 'Nowa notatka' }).click(); await p.waitForTimeout(600);
    await p.keyboard.type('na próbę'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const ileN = () => p.evaluate(() => document.querySelectorAll('.wall2 [data-k^="n:"]').length);
    const n0 = await ileN();
    const grip = await p.evaluate(() => { const g = [...document.querySelectorAll('.wall2 [data-k^="n:"] .wn-grip')].pop(); const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await p.mouse.click(grip[0], grip[1]); await p.waitForTimeout(300);
    await p.keyboard.press('Control+Backspace'); await p.waitForTimeout(400);
    const n1 = await ileN();
    ok('A2 Ctrl+Backspace nad Ścianą nie usuwa zaznaczonej notatki', n0 >= 1 && n1 === n0, JSON.stringify([n0, n1]));
    // F2 on a note too small to write in
    await p.mouse.move(pusto[0] - 200, pusto[1] - 100);
    for (let i = 0; i < 8; i++) { await p.keyboard.press('-'); await p.waitForTimeout(250); }
    await p.waitForTimeout(500);
    const mala = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wn.small')].pop(); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 4]; });
    if (mala) { await p.mouse.click(mala[0], mala[1]); await p.waitForTimeout(250); }
    await p.keyboard.press('F2'); await p.waitForTimeout(900);
    const f2 = await p.evaluate(() => ({ ae: document.activeElement?.tagName, wsc: !!document.activeElement?.closest('.wall2'), rename: !!document.querySelector('.whead input') }));
    ok('A3 F2 na małej notatce: notatka rośnie do pisania i pisze się w niej (nazwa okna stoi)', !!mala && f2.ae === 'TEXTAREA' && f2.wsc && !f2.rename, JSON.stringify({ mala: !!mala, ...f2 }));
    await p.keyboard.press('Escape'); await p.mouse.click(pusto[0], pusto[1]); await p.waitForTimeout(200);
    // a choice in the T panel with the keyboard keeps the keyboard
    const otw = await p.evaluate(() => { const t0 = document.querySelector('.wall-wrap > .wpn-l'); return t0 && !t0.classList.contains('zw'); });
    if (!otw) { await p.keyboard.press('t'); await p.waitForTimeout(500); }
    await p.evaluate(() => document.querySelector('.wpn-l [data-f="wykres:zawsze"]')?.focus());
    await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const fk = await p.evaluate(() => document.activeElement?.dataset?.f || document.activeElement?.tagName);
    ok('A4 wybór w panelu T klawiaturą: klawiatura zostaje na tym samym wyborze', fk === 'wykres:zawsze', String(fk));
    // every part „always”, then far: the name of a small card is never cut
    for (const k of ['znak', 'wiek', 'stan', 'dalej', 'liczby', 'zagraj', 'ustalenia']) { await p.evaluate((k) => document.querySelector(`.wpn-l [data-f="${k}:zawsze"]`)?.click(), k); await p.waitForTimeout(120); }
    await p.mouse.move(pusto[0] - 200, pusto[1] - 100);
    await p.keyboard.press('Home'); await p.waitForTimeout(800);
    const im = await p.evaluate(() => { const out = { male: 0, uciete: [] }; for (const c of document.querySelectorAll('.wall2 .wc.lod-S')) { if (!c.offsetWidth) continue; const bx = c.querySelector('.wc-box').getBoundingClientRect(), n = c.querySelector('.wc-sname'); if (!n) continue; out.male++; const r = n.getBoundingClientRect(); if (r.top < bx.top - 0.5 || r.bottom > bx.bottom + 0.5) out.uciete.push(n.textContent.slice(0, 18)); } return out; });
    ok('A5 wszystko „zawsze”, małe karty: imię żadnej nie jest ucięte', im.male > 0 && im.uciete.length === 0, JSON.stringify(im));
    // a broken saved rule does not break the View menu
    await p.evaluate(() => { const J = window.__JASK; const id = Object.keys(J.L.wins).find(k => J.L.wins[k].type === 'sciana'); J.L.wins[id].st.sklad = { wykres: 'zle', stan: 42 }; J.WALLS.get(id)?.paint(); });
    await p.locator('.jk-tb', { hasText: 'Widok' }).first().click(); await p.waitForTimeout(400);
    const bl0 = p.bledy.length;
    await p.locator('.jk-menu :text("Co pokazują karty")').first().click().catch(() => {}); await p.waitForTimeout(400);
    const menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
    ok('A6 zepsuta reguła w zapisanym stanie: Widok → „Co pokazują karty” otwiera listę części bez błędu', /wykres aktywności/.test(menu) && /następny krok/.test(menu) && p.bledy.length === bl0, menu.slice(0, 100) + ' · ' + p.bledy.slice(bl0).join(' / ').slice(0, 80));
    await p.keyboard.press('Escape');
    bledy.push(...p.bledy.map(x => 'A: ' + x));
    await ctx.close();
  }
  // ---------- B. okna ----------
  {
    const { ctx, p } = await nowy(b);
    const puls = await p.evaluate(() => Object.keys(window.__JASK.L.wins).find(k => window.__JASK.L.wins[k].type === 'puls'));
    const inny = await p.evaluate((pid) => Object.keys(window.__JASK.L.wins).find(k => k !== pid && window.__JASK.L.wins[k].type === 'kataster'), puls);
    await p.evaluate((id) => window.__JASK.floatWin(id), puls); await p.waitForTimeout(600);
    const hd = async (id) => p.evaluate((id) => { const r = document.querySelector(`section.win[data-id="${id}"] .whead`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
    const ki = await hd(inny); await p.mouse.click(ki[0] - 60, ki[1]); await p.waitForTimeout(300);
    const r = await p.evaluate((id) => { const e = document.querySelector(`section.win[data-id="${id}"]`).getBoundingClientRect(); return [e.x, e.y, e.width, e.height]; }, puls);
    const f0 = await p.evaluate(() => window.__JASK.L.focus);
    await p.mouse.move(r[0] - 3, r[1] + r[3] / 2); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(300);
    const f1 = await p.evaluate(() => window.__JASK.L.focus);
    ok('B1 chwyt pierścienia tuż za brzegiem pływającego okna wybiera to okno', f0 !== puls && f1 === puls, JSON.stringify([f0, f1, puls]));
    // the whole screen, then „Zminimalizuj”, then the edge button: back on the whole screen
    const kp = await hd(puls); await p.mouse.move(kp[0] - 80, kp[1] + 60); await p.waitForTimeout(100);
    await p.keyboard.press('Control+Space'); await p.waitForTimeout(500);
    const mx0 = await p.evaluate(() => window.__JASK.L.max);
    await p.locator(`section.win[data-id="${puls}"] .b-more`).first().click(); await p.waitForTimeout(300);
    await p.locator('.jk-menu :text("Zminimalizuj")').first().click(); await p.waitForTimeout(700);
    const sen = await p.evaluate((id) => ({ jest: !window.__JASK.L.wins[id], max: (window.__JASK.L.closed || []).find(c => c.id === id)?.max || false }), puls);
    await p.locator('.jk-closed').first().click(); await p.waitForTimeout(700);
    const po = await p.evaluate(() => window.__JASK.L.max);
    ok('B2 okno na całym ekranie zminimalizowane wraca na cały ekran', mx0 === puls && sen.jest && sen.max === true && po === puls, JSON.stringify({ mx0, sen, po }));
    if (po) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    const tyt = await p.evaluate(() => document.querySelector('.jk-fs-b')?.title || '');
    ok('B3 guzik pełnego ekranu nie obiecuje F11', !!tyt && !/F11/.test(tyt), tyt);
    // a narrow Kataster with its T panel: the list keeps most of the window
    await p.evaluate((id) => { const J = window.__JASK; J.floatWin(id); }, inny); await p.waitForTimeout(500);
    await p.evaluate((id) => { const J = window.__JASK, f = J.L.floats.find(x => x.id === id), st = document.querySelector('.jk-stage') || document.querySelector('main'); f.w = 330 / (st?.clientWidth || innerWidth); J.apply(); }, inny); await p.waitForTimeout(500);
    const kh = await hd(inny); await p.mouse.click(kh[0] + 20, kh[1]); await p.waitForTimeout(200);
    await p.evaluate((id) => window.__JASK.RT.get(id)?.pnT?.przelacz(), inny); await p.waitForTimeout(500);
    const szer = await p.evaluate((id) => { const w = document.querySelector(`section.win[data-id="${id}"] .kat-wrap`), pn = w?.querySelector('.wpn-l'); return w && pn ? [Math.round(pn.getBoundingClientRect().width), Math.round(w.getBoundingClientRect().width)] : null; }, inny);
    ok('B4 wąski Kataster z panelem T: panel bierze najwyżej 55% okna', !!szer && szer[0] > 0 && szer[0] <= szer[1] * 0.55 + 1, JSON.stringify(szer));
    bledy.push(...p.bledy.map(x => 'B: ' + x));
    await ctx.close();
  }
  // ---------- C. palec: długie przytrzymanie na wykresie karty ----------
  {
    const { ctx, p } = await nowy(b, { hasTouch: true });
    await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
    const wr = await p.evaluate(() => { const r = document.querySelector('.wall2').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    const naj = async () => p.evaluate((wall) => { const [wx, wy, ww, wh] = wall; const c = [...document.querySelectorAll('.wall2 .wc')].filter(e => e.offsetWidth).map(e => { const s0 = e.querySelector('.wc-sp'); if (!s0) return null; const r = s0.getBoundingClientRect(); return r.width > 0 && r.x >= wx && r.y >= wy + 40 && r.x + r.width <= wx + ww && r.y + r.height <= wy + wh ? { w: r.width, xy: [r.x + r.width / 2, r.y + r.height / 2] } : null; }).filter(Boolean).sort((a, b0) => b0.w - a.w); return c[0] || null; }, wr);
    await p.mouse.move(wr[0] + wr[2] / 2, wr[1] + wr[3] / 2);
    let cel = await naj();
    for (let i = 0; i < 5 && (!cel || cel.w <= 20); i++) { if (cel) await p.mouse.move(cel.xy[0], cel.xy[1]); await p.evaluate(() => { const J = window.__JASK, id = Object.keys(J.L.wins).find(k => J.L.wins[k].type === 'sciana'); J.WALLS.get(id)?.zoomBy(1.4); }); await p.waitForTimeout(500); cel = await naj(); }
    let menu = '';
    if (cel) {
      const cdp = await ctx.newCDPSession(p);
      const pt = [{ x: Math.round(cel.xy[0]), y: Math.round(cel.xy[1]), id: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
      await p.waitForTimeout(900);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(500);
      menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
    }
    ok('C1 palec przytrzymany na wykresie karty: menu ma regułę tej części', /Na kartach tej ściany: wykres/i.test(menu), (cel ? '' : 'brak wykresu na ekranie · ') + menu.slice(0, 110));
    bledy.push(...p.bledy.map(x => 'C: ' + x));
    await ctx.close();
  }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 220));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
