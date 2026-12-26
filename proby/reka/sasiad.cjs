// R9 na Ścianie: karta położona lekko na dole innej odsuwa ją odrobinę w górę (nie w dół pod siebie); jedno Ctrl+Z
// cofa oba ruchy; „Sąsiad stoi” zostawia nachodzenie. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1600);
  // a pair: B above A, their columns overlapping, a small gap between them
  const para = await p.evaluate(() => {
    const cs = [...document.querySelectorAll('.wall2 .wc')].filter(e => e.offsetWidth > 40).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x, y: r.y, w: r.width, h: r.height }; });
    let best = null;
    for (const a of cs) for (const bb of cs) {
      if (a === bb) continue;
      const gap = a.y - (bb.y + bb.h), wsp = Math.min(a.x + a.w, bb.x + bb.w) - Math.max(a.x, bb.x);
      if (gap >= 2 && gap < 60 && wsp > Math.min(a.w, bb.w) * 0.6) if (!best || gap < best.gap) best = { a, b: bb, gap };
    }
    return best;
  });
  if (!para) { ok('A0 na Ścianie jest para kart jedna nad drugą', false); await b.close(); return; }
  const R = async k => p.evaluate(k => { const r = document.querySelector(`.wall2 [data-k="${k}"]`).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, k);
  const nachodza = (a, c) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > 1 && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > 1;
  const nies = async (k, dy) => {
    const r = await R(k), x = r.x + r.w / 2, y = r.y + r.h / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy / 3, { steps: 4 }); await p.mouse.move(x, y + dy, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700);
  };
  const a0 = await R(para.a.k), b0 = await R(para.b.k);
  // A goes up until its top lies 20 px over B's bottom: a touch from below
  await nies(para.a.k, -(para.gap + 20));
  const a1 = await R(para.a.k), b1 = await R(para.b.k);
  ok('A1 karta położona lekko na dole innej: tamta nie zostaje pod nią', !nachodza(a1, b1), JSON.stringify({ a1, b1 }));
  // his words: „zamiast przesunąć się dorobine w gurę to leci w chuj dół pod ten moj”; up when there is room above, or
  // the nearest free place beside (a dense wall): never down under the card put down, never far
  const dyB = b1.y - b0.y, dxB = b1.x - b0.x, droga = Math.hypot(dxB, dyB);
  ok('A2 sąsiad ustąpił odrobinę (w górę albo obok), nie poleciał w dół pod nią', dyB <= 0.5 && droga > 1 && droga <= Math.max(b0.w, b0.h) * 1.25, JSON.stringify({ dy: Math.round(dyB), dx: Math.round(dxB), szer: Math.round(b0.w) }));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  const a2 = await R(para.a.k), b2 = await R(para.b.k);
  ok('A3 jedno Ctrl+Z cofa i kartę, i sąsiada', Math.abs(a2.y - a0.y) < 2 && Math.abs(b2.y - b0.y) < 2, JSON.stringify({ a: [a0.y, a2.y].map(Math.round), b: [b0.y, b2.y].map(Math.round) }));
  // C: put down hard on the middle of a neighbour that stands in a family frame: it stays in the frame (or the frame grows)
  const ramkowa = await p.evaluate(() => {
    const fs = [...document.querySelectorAll('.wall2 .wf')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x, y: r.y, w: r.width, h: r.height }; });
    const cs = [...document.querySelectorAll('.wall2 .wc')].filter(e => e.offsetWidth > 40).map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.k, x: r.x, y: r.y, w: r.width, h: r.height }; });
    const w = (c, f) => c.x + c.w / 2 > f.x && c.x + c.w / 2 < f.x + f.w && c.y + c.h / 2 > f.y && c.y + c.h / 2 < f.y + f.h;
    for (const f of fs) { const inn = cs.filter(c => w(c, f)); if (inn.length >= 3) return { f, a: inn[0], b: inn[1] }; }
    return null;
  });
  if (ramkowa) {
    const r0 = await R(ramkowa.a.k), t0 = await R(ramkowa.b.k);
    const x = r0.x + r0.w / 2, y = r0.y + r0.h / 2, tx = t0.x + t0.w / 2, ty = t0.y + t0.h / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + tx) / 2, (y + ty) / 2, { steps: 5 }); await p.mouse.move(tx, ty, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700);
    const a4 = await R(ramkowa.a.k), b4 = await R(ramkowa.b.k);
    const f4 = await p.evaluate((k) => { const r = document.querySelector(`.wall2 [data-k="${k}"]`).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, ramkowa.f.k);
    const wRamce = b4.x >= f4.x - 1 && b4.y >= f4.y - 1 && b4.x + b4.w <= f4.x + f4.w + 1 && b4.y + b4.h <= f4.y + f4.h + 1;
    ok('C1 karta położona mocno na środku sąsiada w ramce rodziny: sąsiad ustępuje i zostaje w ramce (ramka rośnie, gdy trzeba)', !nachodza(a4, b4) && wRamce, JSON.stringify({ b4: [b4.x, b4.y, b4.w, b4.h].map(Math.round), ramka: [f4.x, f4.y, f4.w, f4.h].map(Math.round), przed: [ramkowa.f.w, ramkowa.f.h].map(Math.round) }));
    await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
    const f5 = await p.evaluate((k) => { const r = document.querySelector(`.wall2 [data-k="${k}"]`).getBoundingClientRect(); return [r.width, r.height]; }, ramkowa.f.k);
    ok('C2 Ctrl+Z cofa też urośniętą ramkę', Math.abs(f5[0] - ramkowa.f.w) < 2 && Math.abs(f5[1] - ramkowa.f.h) < 2, JSON.stringify([f5.map(Math.round), [ramkowa.f.w, ramkowa.f.h].map(Math.round)]));
  } else ok('C0 jest ramka rodziny z trzema kartami (Ułóż według rodzin)', false);
  // „Sąsiad stoi”: View menu
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetWidth && /Widok/.test(x.textContent || '') && x.closest('.win')); b && b.click(); });
  await p.waitForTimeout(300);
  const mt = await p.evaluate(() => [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop()?.innerText || '');
  ok('B1 w menu Widok jest „Sąsiad ustępuje”', /Sąsiad ustępuje/.test(mt), mt.replace(/\s+/g, ' ').slice(0, 100));
  await p.locator('.jk-menu :text("Sąsiad ustępuje")').last().click(); await p.waitForTimeout(400);
  await nies(para.a.k, -(para.gap + 20));
  const a3 = await R(para.a.k), b3 = await R(para.b.k);
  ok('B2 „Sąsiad stoi”: karta może leżeć na innej, sąsiad zostaje', nachodza(a3, b3) && Math.abs(b3.y - b0.y) < 2, JSON.stringify({ b: [b0.y, b3.y].map(Math.round) }));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 300));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
