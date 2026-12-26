// T na Ścianie: lewy panel ze składem kart i narzędziami (jego 15 XII 23:28). Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H, OUT] = [process.argv[2], +(process.argv[3] || 1366), +(process.argv[4] || 768), process.argv[5]];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  await ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
  const p = await ctx.newPage(); const bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.locator('.jk-tab', { hasText: 'Ściana' }).first().click(); await p.waitForTimeout(1500);
  const stan = async () => p.evaluate(() => { const t = document.querySelector('.wall-wrap > .wpn-l'), w = document.querySelector('.wall2'); const tr = t && t.getBoundingClientRect(), wr = w.getBoundingClientRect(); return { pn: t && getComputedStyle(t).display !== 'none' ? Math.round(tr.width) : 0, wall: Math.round(wr.width), wx: Math.round(wr.x), segs: document.querySelectorAll('.wpn-l .wt-seg:not([aria-label="Sąsiad"])').length }; });
  const s0 = await stan();
  ok('A0 na starcie lewego panelu nie ma (nic nie zostaje na ekranie)', s0.pn === 0, JSON.stringify(s0));
  const wr = await p.evaluate(() => { const r = document.querySelector('.wall2').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await p.mouse.click(wr[0] + wr[2] - 30, wr[1] + wr[3] / 2); await p.waitForTimeout(200);
  await p.keyboard.press('t'); await p.waitForTimeout(600);
  const s1 = await stan();
  ok('A1 T na Ścianie: z lewej panel ze składem kart (dziewięć części, trzy wybory każda)', s1.pn >= 220 && s1.segs === 9 && s1.wall < s0.wall - 200, JSON.stringify(s1));
  if (OUT) await p.screenshot({ path: OUT });
  // B. klik „nigdy” przy wykresie w panelu
  const przed = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc')].filter(e => !e.hidden && e.offsetWidth && e.querySelector('.wc-sp, .wc-in > svg.spark')).length);
  await p.locator('.wpn-l .wt-row', { hasText: 'wykres aktywności' }).locator('[data-f="wykres:nigdy"]').click(); await p.waitForTimeout(500);
  const po = await p.evaluate(() => [...document.querySelectorAll('.wall2 .wc')].filter(e => !e.hidden && e.offsetWidth && e.querySelector('.wc-sp, .wc-in > svg.spark')).length);
  const on = await p.evaluate(() => document.querySelector('.wpn-l .wt-row:nth-of-type(4) .on, .wpn-l .wt-row button.on[aria-checked="true"]') ? [...document.querySelectorAll('.wpn-l .wt-row')].map(r => r.querySelector('.on')?.getAttribute('aria-label') || r.querySelector('.on')?.textContent).join(',') : '');
  ok('B1 „nigdy” przy wykresie: znikają wykresy, a w panelu świeci „nigdy”', po === 0 && /nigdy/.test(on), JSON.stringify([przed, po, on]));
  // C. narzędzie z panelu: Nowa notatka
  const n0 = await p.evaluate(() => document.querySelectorAll('.wall2 [data-k^="n:"]').length);
  await p.locator('.wpn-l .wt-b', { hasText: 'Nowa notatka' }).click(); await p.waitForTimeout(600);
  const n1 = await p.evaluate(() => document.querySelectorAll('.wall2 [data-k^="n:"]').length);
  ok('C1 „Nowa notatka” z panelu stawia notatkę', n1 === n0 + 1, JSON.stringify([n0, n1]));
  await p.keyboard.type('z panelu'); await p.keyboard.press('Escape');
  // D. T jeszcze raz chowa (fokus na ścianie)
  await p.mouse.click(wr[0] + wr[2] - 30, wr[1] + wr[3] / 2); await p.waitForTimeout(200);
  await p.keyboard.press('t'); await p.waitForTimeout(500);
  const s2 = await stan();
  ok('D1 drugie T chowa panel, ściana wraca do pełnej szerokości', s2.pn === 0 && Math.abs(s2.wall - s0.wall) <= 2, JSON.stringify(s2));
  // E. Widok → panel z lewej
  await p.locator('.jk-tb', { hasText: 'Widok' }).first().click(); await p.waitForTimeout(300);
  await p.locator('.jk-menu :text("Panel: skład kart i narzędzia")').first().click(); await p.waitForTimeout(500);
  const s3 = await stan();
  ok('E1 Widok → „Panel: skład kart…” otwiera go', s3.pn >= 220, JSON.stringify(s3));
  // F. reload: zostaje otwarty, reguła z wykresem zostaje
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const s4 = await stan();
  ok('F1 po przeładowaniu panel stoi tak samo', s4.pn >= 220, JSON.stringify(s4));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})();
