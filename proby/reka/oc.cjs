// Prośby Opusa Code z 16 XII 02:04: karta Ściany puszczona na pływające okno „Gra”; prawy klik na karcie ma „Zagraj” i
// „Powiedz agentom”. Tylko GET.
const { chromium } = require('playwright');
const BAZA = process.argv[2];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  // a card with a game: right click
  const karta = await p.evaluate(() => { const R = [...document.querySelectorAll('.wall2 .wc')].filter(e => e.offsetWidth); for (const e of R) { const r = e.getBoundingClientRect(); if (r.top > 120 && r.bottom < 700 && r.left > 20 && r.width > 40 && /ReflexBrain|Combat Lab|Companion|ANVIL|Voxel|Character/.test(e.textContent)) return { k: e.dataset.k, xy: [r.x + r.width / 2, r.y + r.height / 2] }; } const e = R.find(x => { const r = x.getBoundingClientRect(); return r.top > 120 && r.bottom < 700 && r.width > 40; }); const r = e.getBoundingClientRect(); return { k: e.dataset.k, xy: [r.x + r.width / 2, r.y + r.height / 2] }; });
  await p.mouse.click(karta.xy[0], karta.xy[1], { button: 'right' }); await p.waitForTimeout(400);
  const menu = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
  ok('P3 prawy klik na karcie Ściany ma „Zagraj” (gdy projekt ma grę) i „Powiedz agentom”', /Powiedz agentom/.test(menu) && (/Zagraj/.test(menu) || !/JV/.test(karta.k)), karta.k + ' · ' + menu.slice(0, 140));
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // a floating game window over the wall
  const gid = await p.evaluate(() => { const J = window.__JASK; const id = J.openWinOfType('gra', { free: true }); return id || Object.keys(J.L.wins).find(k => J.L.wins[k].type === 'gra'); });
  await p.waitForTimeout(1200);
  // the game window stands on the right, so cards on the left of the wall are free to carry
  await p.evaluate((id) => { const J = window.__JASK, f = J.L.floats.find(x => x.id === id); if (f) { Object.assign(f, { x: 0.6, y: 0.12, w: 0.38, h: 0.6, anchor: null }); J.apply(); } }, gid);
  await p.waitForTimeout(600);
  const g = await p.evaluate((id) => { const J = window.__JASK; const w = document.querySelector(`section.win[data-id="${id}"]`); if (!w) return null; const r = w.getBoundingClientRect(); return { pływa: J.L.floats.some(f => f.id === id), r: [r.x, r.y, r.width, r.height], repo: J.L.wins[id].pin || J.store.sel }; }, gid);
  // carry another card onto it
  const inna = await p.evaluate(([gr]) => { const R = [...document.querySelectorAll('.wall2 .wc')].filter(e => e.offsetWidth); for (const e of R) { const r = e.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const nad = cx > gr[0] && cx < gr[0] + gr[2] && cy > gr[1] && cy < gr[1] + gr[3]; if (!nad && r.top > 120 && r.bottom < 700 && r.width > 40 && /ReflexBrain|Combat Lab|Companion|ANVIL|Voxel|Character/.test(e.textContent)) return { k: e.dataset.k, xy: [cx, cy] }; } return null; }, [g ? g.r : [0, 0, 0, 0]]);
  if (g && inna) {
    const stos = (lbl) => p.evaluate(([x, y, id, lbl]) => { const f = document.querySelector(`section.win[data-id="${id}"]`); const cs = f && getComputedStyle(f); const r = f && f.getBoundingClientRect(); return lbl + ' ' + JSON.stringify({ stos: document.elementsFromPoint(x, y).slice(0, 4).map(n => n.tagName + '.' + (n.getAttribute('class') || '').slice(0, 24) + (n.closest && n.closest('section.win') ? '@' + n.closest('section.win').dataset.id : '')), gra: f ? { z: cs.zIndex, pe: cs.pointerEvents, vis: cs.visibility, disp: cs.display, cls: f.className.slice(0, 60), r: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] } : null }); }, [g.r[0] + g.r[2] / 2, g.r[1] + g.r[3] / 2, gid, lbl]);
    console.log(await stos('przed'));
    await p.mouse.move(inna.xy[0], inna.xy[1]); await p.mouse.down(); await p.mouse.move(inna.xy[0] + 20, inna.xy[1] + 10, { steps: 4 });
    // the hand goes where the game window stands now (it may have been placed anew when the wall took the hand)
    const gr = await p.evaluate((id) => { const r = document.querySelector(`section.win[data-id="${id}"]`).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, gid);
    g.r = gr;
    await p.mouse.move(gr[0] + gr[2] / 2, gr[1] + gr[3] / 2, { steps: 18 }); await p.waitForTimeout(250);
    console.log(await stos('w trakcie'));
    console.log('pod reka', JSON.stringify(await p.evaluate(([x, y]) => ({ stos: document.elementsFromPoint(x, y).slice(0, 6).map(n => n.tagName + '.' + (n.getAttribute('class') || '').slice(0, 30) + (n.closest && n.closest('section.win') ? '@' + n.closest('section.win').dataset.id : '')), drag: document.querySelector('.jk')?.className.slice(0, 80) }), [g.r[0] + g.r[2] / 2, g.r[1] + g.r[3] / 2])));
    await p.mouse.up(); await p.waitForTimeout(900);
  }
  const po = g && await p.evaluate((id) => { const J = window.__JASK; const w = J.L.wins[id]; const f = document.querySelector(`section.win[data-id="${id}"]`); return { repo: w.pin || J.store.sel, tekst: (f?.querySelector('.wbody')?.innerText || '').slice(0, 60).replace(/\s+/g, ' ') }; }, gid);
  ok('P1 karta Ściany puszczona na pływające okno „Gra”: gra zmienia się na ten projekt', !!g && g.pływa && !!inna && !!po && po.repo === inna.k.slice(2), JSON.stringify({ g: g && { pływa: g.pływa, repo: g.repo }, inna: inna && inna.k, po }));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
