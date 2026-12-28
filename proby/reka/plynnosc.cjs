// R14: przybliżanie Ściany kółkiem idzie płynnie (kilka klatek), punkt pod ręką zostaje pod nią; przy „mniej ruchu” od razu.
// Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const sciana = async (p) => { await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1600); };
const karta = async (p, i) => p.evaluate((i) => { const e = [...document.querySelectorAll('.wall2 .wc')].filter(x => x.offsetWidth)[i]; const r = e.getBoundingClientRect(); return { k: e.dataset.k, r: [r.x, r.y, r.width, r.height] }; }, i);
const kartaR = async (p, k) => p.evaluate((k) => { const r = document.querySelector(`.wall2 [data-k="${k}"]`).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, k);
(async () => {
  const b = await chromium.launch();
  for (const ruch of ['no-preference', 'reduce']) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, reducedMotion: ruch });
    await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
    await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
    const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
    await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
    await sciana(p);
    const k0 = await karta(p, 3);
    const px = k0.r[0] + k0.r[2] * 0.3, py = k0.r[1] + k0.r[3] * 0.4;
    // the world point under the hand, as a fraction of the card
    await p.mouse.move(px, py);
    // one notch, then the card's width in the following frames
    const szer = await p.evaluate(async ({ k, px, py }) => {
      const el = () => document.querySelector(`.wall2 [data-k="${k}"]`);
      const w0 = el().getBoundingClientRect().width, out = [w0];
      document.querySelector('.wall2').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, deltaMode: 0, clientX: px, clientY: py, bubbles: true, cancelable: true }));
      for (let i = 0; i < 4; i++) { await new Promise(r => requestAnimationFrame(r)); out.push(el().getBoundingClientRect().width); }
      await new Promise(r => setTimeout(r, 500));
      out.push(el().getBoundingClientRect().width);
      return out;
    }, { k: k0.k, px, py });
    const cel = szer[0] * Math.exp(0.16), posrednie = szer.slice(1, 4).filter(w => w > szer[0] + 1 && w < cel - 1).length;
    if (ruch === 'no-preference') {
      ok('A1 jeden ząbek kółka: karta rośnie przez kilka klatek (są pośrednie rozmiary), nie w jednej', posrednie >= 1, JSON.stringify(szer.map(Math.round)));
      ok('A2 po chwili karta ma pełny krok (×1,17)', Math.abs(szer[5] - cel) < 2, JSON.stringify([Math.round(szer[5]), Math.round(cel)]));
      const r1 = await kartaR(p, k0.k);
      const fx = (px - r1[0]) / r1[2], fy = (py - r1[1]) / r1[3];
      ok('A3 punkt pod ręką został pod nią (to samo miejsce karty)', Math.abs(fx - 0.3) < 0.03 && Math.abs(fy - 0.4) < 0.03, JSON.stringify([fx.toFixed(3), fy.toFixed(3)]));
      // three notches quickly: they add up (three steps), the hand's point still in place
      await p.evaluate(({ px, py }) => { for (let i = 0; i < 3; i++) document.querySelector('.wall2').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, deltaMode: 0, clientX: px, clientY: py, bubbles: true, cancelable: true })); }, { px, py });
      await p.waitForTimeout(700); // a potem aż stanie: na maszynie bez karty przybliżenie bywa po tym czasie jeszcze w drodze (1,586 zamiast 1,616)
      let r2 = await kartaR(p, k0.k); for (let i = 0, byl = 0; i < 30 && Math.abs(r2[2] - byl) > 0.01; i++) { byl = r2[2]; await p.waitForTimeout(200); r2 = await kartaR(p, k0.k); }
      ok('A4 trzy ząbki naraz dodają się do siebie (×1,17³)', Math.abs(r2[2] / r1[2] - Math.exp(0.48)) < 0.03, (r2[2] / r1[2]).toFixed(3));
      ok('A5 Home po przybliżeniu wraca do całości', await (async () => { await p.keyboard.press('Home'); await p.waitForTimeout(700); const r3 = await kartaR(p, k0.k); return Math.abs(r3[2] - k0.r[2]) < 2; })());
    } else {
      ok('B1 przy „mniej ruchu” w systemie ząbek działa od razu (bez klatek pośrednich)', posrednie === 0 && Math.abs(szer[1] - cel) < 2, JSON.stringify(szer.map(Math.round)));
    }
    ok('Z bez błędów strony (' + ruch + ')', bledy.length === 0, bledy.join(' / ').slice(0, 200));
    await ctx.close();
  }
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
