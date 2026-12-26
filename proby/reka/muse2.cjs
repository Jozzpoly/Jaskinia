// Druga linia Muse, druga porcja (16 XII 13:39): #254 strój, #255 sąsiad, #256 karta z bliska. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const nowy = async (b) => {
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); p.bledy = []; p.on('pageerror', e => p.bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  return { ctx, p };
};
(async () => {
  const b = await chromium.launch(); const bledy = [];
  // ---------- R. sąsiad w ramce: mały krok w górę zamiast dalekiej drogi, by zostać w ramce ----------
  {
    const { ctx, p } = await nowy(b);
    await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
    const ab = await p.evaluate(() => {
      const J = window.__JASK, id = Object.keys(J.L.wins).find(k => J.L.wins[k].type === 'sciana'), st = J.L.wins[id].st;
      const names = Object.keys(st.cards); const [A, B] = names;
      names.slice(2).forEach((n, i) => { st.cards[n].x = 6000 + (i % 6) * 400; st.cards[n].y = 6000 + Math.floor(i / 6) * 400; });
      // B stands in the frame 15 px under the frame's inner top line (frame top + 40): one small step up leaves that line
      const hB = J.WALLS.get(id) ? null : null;
      st.cards[B].x = 300; st.cards[B].y = 950; st.cards[A].x = 300; st.cards[A].y = 950;
      st.notes = []; st.showFrames = true; st.ustepuje = true;
      st.frames = [{ id: 'fproba', x: 0, y: 0, w: 900, h: 640, label: 'Próba', tone: '' }];
      J.WALLS.get(id).setCam({ cx: 300, cy: 400, z: 0.5 });
      return { id, A, B };
    });
    await p.waitForTimeout(600);
    // B's height on screen gives its world height (z 0.5): its top goes to frame top + 55, A starts far below
    await p.evaluate(({ id, A, B }) => { const J = window.__JASK, st = J.L.wins[id].st; const e = document.querySelector(`.wall2 [data-k="c:${CSS.escape(B)}"]`), ea = document.querySelector(`.wall2 [data-k="c:${CSS.escape(A)}"]`); const hB = e.getBoundingClientRect().height / 0.5, hA = ea.getBoundingClientRect().height / 0.5; st.cards[B].y = 55 + hB / 2; st.cards[A].y = 55 + hB + 260 + hA / 2; J.WALLS.get(id).paint(); }, ab);
    await p.waitForTimeout(500);
    const rect = (n) => p.evaluate((n) => { const e = document.querySelector(`.wall2 [data-k="c:${CSS.escape(n)}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, n);
    const rA = await rect(ab.A), rB = await rect(ab.B);
    const przedB = await p.evaluate(({ id, B }) => window.__JASK.L.wins[id].st.cards[B].y, ab);
    if (rA && rB) {
      const cx = rA[0] + rA[2] / 2, cy = rA[1] + 12, tx = rB[0] + rB[2] / 2, ty = rB[1] + rB[3] - 10 + 12; // A's top 20 world px (10 on screen) over B's bottom
      await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx, cy - 10, { steps: 3 });
      await p.mouse.move(tx, ty, { steps: 16 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(700);
    }
    const po = await p.evaluate(({ id, B }) => { const st = window.__JASK.L.wins[id].st; const f = st.frames.find(x => x.id === 'fproba'); return { x: st.cards[B].x, y: st.cards[B].y, fy: f.y }; }, ab);
    const dx = Math.round(po.x - 300), dy = Math.round(po.y - przedB);
    ok('R1 karta dotknięta od dołu w ramce rodziny: sąsiad idzie odrobinę w górę (nie daleko w bok ani w dół), ramka rośnie', !!rA && !!rB && Math.abs(dx) < 5 && dy < 0 && dy >= -45 && po.fy < 0, JSON.stringify({ dx, dy, ramkaY: po.fy }));
    bledy.push(...p.bledy.map(x => 'R: ' + x));
    // ---------- X. karta z bliska ma znak, że jest więcej ----------
    const nz = await p.evaluate(({ id, B }) => { const J = window.__JASK; const api = J.WALLS.get(id); api.picked.clear(); api.picked.add('c:' + B); api.paint(); return true; }, ab);
    const rB2 = await rect(ab.B);
    if (rB2) { await p.mouse.move(rB2[0] + 10, rB2[1] + 10); }
    await p.keyboard.press('f'); await p.waitForTimeout(1500);
    const xxl = await p.evaluate(() => { const e = document.querySelector('.wall2 .wc-in.xxl'); return e ? getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage : null; });
    ok('X1 karta z bliska (cała karta projektu) gaśnie u dołu: widać, że jest więcej', !!xxl && /gradient/.test(xxl), String(xxl).slice(0, 60));
    await ctx.close();
  }
  // ---------- T. panel T mówi, gdzie kończą się reguły ----------
  {
    const { ctx, p } = await nowy(b);
    await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
    const wr = await p.evaluate(() => { const r = document.querySelector('.wall2').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    await p.mouse.click(wr[0] + wr[2] - 24, wr[1] + wr[3] - 60); await p.keyboard.press('t'); await p.waitForTimeout(500);
    const tip = await p.evaluate(() => document.querySelector('.wall-wrap > .wpn-l')?.innerText || '');
    ok('T1 panel T: „Z bliska karta staje się całą kartą projektu”', /Z bliska karta staje się całą kartą projektu/.test(tip), tip.slice(0, 80).replace(/\s+/g, ' '));
    bledy.push(...p.bledy.map(x => 'T: ' + x));
    await ctx.close();
  }
  // ---------- S. strój z pliku ----------
  {
    const { ctx, p } = await nowy(b);
    await p.keyboard.press('Control+,'); await p.waitForTimeout(900);
    const wczytaj = async (obj) => { const inp = p.locator('.set-range.stj, .stj-akcje').locator('xpath=ancestor::*[contains(@class,"set-")][1]').locator('input[type=file]').first(); const any = (await inp.count()) ? inp : p.locator('input[type=file][accept*="json"]').first(); await any.setInputFiles({ name: 'stroj.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) }); await p.waitForTimeout(700); };
    const smieci = {}; for (let i = 0; i < 30; i++) smieci['Zly' + i] = { ah: 10 };
    await wczytaj({ jaskinia: 'stroj/2', stroje: { ...smieci, neon: { ah: 200 } } });
    const s1 = await p.evaluate(() => window.__JASK.prefs.stroj || null);
    ok('S1 plik stroju z 30 złymi kluczami przed dobrym: dobry strój zostaje wczytany', !!s1 && s1.neon && s1.neon.ah === 200, JSON.stringify(s1).slice(0, 120));
    await wczytaj({ motyw: 'piwnica', stroj: { th: 30 } });
    const s2 = await p.evaluate(() => ({ stroj: window.__JASK.prefs.stroj || null, motyw: document.documentElement.dataset.jk || window.__JASK.prefs.theme || null }));
    ok('S2 strój jednego motywu z polem „motyw” idzie do tego motywu, nie do bieżącego', !!s2.stroj && s2.stroj.piwnica && s2.stroj.piwnica.th === 30 && !(s2.stroj.jaskinia && s2.stroj.jaskinia.th === 30), JSON.stringify(s2).slice(0, 160));
    bledy.push(...p.bledy.map(x => 'S: ' + x));
    await ctx.close();
  }
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
