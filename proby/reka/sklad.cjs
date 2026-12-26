// O9: skład karty jego ręką na Ścianie (prawy klik na części karty; lista w Widoku). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const wall = await p.evaluate(() => { const r = document.querySelector('.wall2').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await p.mouse.move(wall[0] + wall[2] / 2, wall[1] + wall[3] / 2); await p.mouse.click(wall[0] + 8, wall[1] + wall[3] - 8);
  for (let i = 0; i < 2; i++) { await p.keyboard.press('+'); await p.waitForTimeout(300); }
  await p.waitForTimeout(500);
  const ile = async (sel) => p.evaluate((sel) => [...document.querySelectorAll('.wall2 .wc')].filter(e => !e.hidden && e.offsetWidth).filter(e => e.querySelector(sel)).length, sel);
  const menu = async () => p.evaluate(() => { const m = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return m ? m.innerText.replace(/\s+/g, ' ') : null; });
  const sp0 = await ile('.wc-sp, .wc-in > .spark, .wc-in > svg.spark, .wc-in > .sp');
  ok('A0 przybliżone karty mają wykres aktywności', sp0 > 0, String(sp0));
  // a card's chart wholly inside the wall, the widest; with live data the zoom at the middle can miss every chart, so the
  // hand zooms where a chart is (16 Dec: the trial fell on live data, the cards with charts lay outside the view)
  const naj = async () => p.evaluate((wall) => { const [wx, wy, ww, wh] = wall; const c = [...document.querySelectorAll('.wall2 .wc')].filter(e => !e.hidden && e.offsetWidth).map(e => { const s0 = e.querySelector('.wc-sp, .wc-in > svg'); if (!s0) return null; const r = s0.getBoundingClientRect(); return r.width > 0 && r.x >= wx && r.y >= wy + 40 && r.x + r.width <= wx + ww && r.y + r.height <= wy + wh ? { w: r.width, xy: [r.x + r.width / 2, r.y + r.height / 2] } : null; }).filter(Boolean).sort((a, b) => b.w - a.w); return c[0] || null; }, wall);
  let cel = await naj();
  for (let i = 0; i < 5 && (!cel || cel.w <= 20); i++) { if (cel) { await p.mouse.move(cel.xy[0], cel.xy[1]); await p.keyboard.press('+'); } else await p.keyboard.press('Home'); await p.waitForTimeout(600); cel = await naj(); }
  const sp = cel ? cel.xy : [wall[0] + wall[2] / 2, wall[1] + wall[3] / 2];
  const spPrzed = await ile('.wc-sp, .wc-in > .spark, .wc-in > svg.spark, .wc-in > .sp'); // after the zoom: what undo must give back
  await p.mouse.click(sp[0], sp[1], { button: 'right' }); await p.waitForTimeout(400);
  const m1 = await menu();
  ok('A1 prawy klik na wykresie karty: „Na kartach tej ściany: wykres aktywności” i trzy wybory', /Na kartach tej ściany: wykres aktywności/i.test(m1 || '') && /zawsze/.test(m1) && /gdy się zmieści/.test(m1) && /nigdy/.test(m1), (m1 || '').slice(0, 120));
  await p.locator('.jk-menu :text-is("nigdy")').first().click(); await p.waitForTimeout(500);
  const sp1 = await ile('.wc-sp, .wc-in > .spark, .wc-in > svg.spark, .wc-in > .sp');
  ok('A2 „nigdy”: żadna karta nie ma wykresu', sp1 === 0, String(sp1));
  await p.mouse.click(wall[0] + 8, wall[1] + wall[3] - 8);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  const sp2 = await ile('.wc-sp, .wc-in > .spark, .wc-in > svg.spark, .wc-in > .sp');
  ok('B1 Ctrl+Z oddaje wykresy', sp2 === spPrzed, JSON.stringify([spPrzed, sp2]));
  // C. wiek: nigdy
  const me = await p.evaluate(() => { const e = [...document.querySelectorAll('.wall2 .wc .wc-meta')].find(x => { const r = x.getBoundingClientRect(); return r.width > 20 && r.x > 0 && r.y > 60; }); const r = e.getBoundingClientRect(); return [r.x + 8, r.y + r.height / 2]; });
  await p.mouse.click(me[0], me[1], { button: 'right' }); await p.waitForTimeout(400);
  const m2 = await menu();
  ok('C1 prawy klik na „życie i wiek”', /życie i wiek/i.test(m2 || ''), (m2 || '').slice(0, 80));
  await p.locator('.jk-menu :text-is("nigdy")').first().click(); await p.waitForTimeout(500);
  ok('C2 „nigdy”: żadna karta nie pokazuje wieku', (await ile('.wc-meta')) === 0);
  // D. lista w Widoku: „Zagraj” zawsze
  const zg0 = await ile('.wc-play');
  await p.locator('.jk-tb', { hasText: 'Widok' }).first().click(); await p.waitForTimeout(300);
  await p.locator('.jk-menu :text("Co pokazują karty…")').first().click(); await p.waitForTimeout(400);
  const m3 = await menu();
  ok('D1 „Co pokazują karty…”: osiem części z ich stanem', m3 && /znak projektu/i.test(m3) && /ustalenia do decyzji/i.test(m3) && /nigdy/.test(m3), (m3 || '').slice(0, 160));
  await p.locator('.jk-menu :text("„Zagraj”")').first().click(); await p.waitForTimeout(400);
  await p.locator('.jk-menu :text-is("zawsze")').last().click(); await p.waitForTimeout(600);
  const zg1 = await ile('.wc-play');
  ok('D2 „Zagraj: zawsze”: więcej kart ma „Zagraj” (także mniejsze)', zg1 > zg0, JSON.stringify([zg0, zg1]));
  // E. po przeładowaniu reguły zostają
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.mouse.move(wall[0] + wall[2] / 2, wall[1] + wall[3] / 2); await p.waitForTimeout(300);
  ok('E1 po przeładowaniu: wieku dalej nie ma', (await ile('.wc-meta')) === 0);
  // F. wszystko jak na początku
  await p.locator('.jk-tb', { hasText: 'Widok' }).first().click(); await p.waitForTimeout(300);
  await p.locator('.jk-menu :text("Co pokazują karty…")').first().click(); await p.waitForTimeout(400);
  await p.locator('.jk-menu :text("Wszystko „gdy się zmieści”")').first().click(); await p.waitForTimeout(600);
  ok('F1 „Wszystko gdy się zmieści”: wiek wraca', (await ile('.wc-meta')) > 0);
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
