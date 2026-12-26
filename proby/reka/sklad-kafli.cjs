// Start: co stoi na kaflach, wybiera on (24 XII 2026; jego 16 XI 02:51: „Level of details i co i jak jest pokazywane, komponowane i kontrolowanie na to,
// wpływanie, edycja i kompozycja”). Panel T, prawy klik na części kafla, menu okna na telefonie. Tylko GET.
const { chromium } = require('playwright');
const [BAZA, W, H, OUT] = [process.argv[2], +(process.argv[3] || 1500), +(process.argv[4] || 900), process.argv[5]];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const tylkoGet = (ctx) => ctx.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 405, body: '' }));
const start = async (ctx, bledy) => { await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} }); await tylkoGet(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => bledy.push(e.message)); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await p.waitForSelector('.prz-k', { timeout: 30000 }); await p.waitForTimeout(1500); return p; };
// ile kafli naprawdę pokazuje daną część (widać ją i ma wysokość)
const ile = (p) => p.evaluate(() => { const n = (s) => [...document.querySelectorAll('.prz-k ' + s)].filter(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return !e.hidden && c.display !== 'none' && +c.opacity > 0.5 && r.height > 6 && r.width > 6; }).length;
  const a = [...window.__PRZESTRZEN.values()][0], pn = document.querySelector('.prz-wrap > .wpn-l'), sc = document.querySelector('.prz-scena').getBoundingClientRect(), okno = document.querySelector('.prz').closest('.win').getBoundingClientRect();
  return { imiona: n('.prz-imie'), obrazy: n('.prz-obraz'), opisy: n('.prz-op'), wykresy: n('.prz-wk'), zycie: n('.prz-zy'), graj: n('.prz-zagraj'), sklad: a.regula.sklad || null, kafli: a.wezly(), panel: pn && !pn.classList.contains('zw') && pn.offsetWidth ? pn.offsetWidth : 0, szer: Math.round(sc.width), dol: Math.round(sc.bottom - okno.bottom) }; });
(async () => {
  const b = await chromium.launch(), bledy = [];
  const p = await start(await b.newContext({ viewport: { width: W, height: H } }), bledy);
  await p.evaluate(() => [...document.querySelectorAll('section.win')].find(e => e.querySelector('.prz')).querySelector('.whead').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))); await p.waitForTimeout(1200);
  const s0 = await ile(p);
  ok('A0 na starcie panelu nie ma, a kafle mówią, ile się zmieści', s0.panel === 0 && !s0.sklad && s0.zycie > 5, JSON.stringify(s0));
  const sr = await p.evaluate(() => { const r = document.querySelector('.prz-scena').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await p.mouse.move(sr[0] + sr[2] * 0.6, sr[1] + sr[3] * 0.5); await p.keyboard.press('t'); await p.waitForTimeout(700);
  const s1 = await ile(p);
  ok('A1 T: z lewej panel „Skład kafli”, a Start ustępuje mu miejsca i nie wychodzi pod okno', s1.panel >= 220 && s1.szer < s0.szer - 200 && s1.dol <= 1 && await p.locator('.wpn-l .wt-raz').count() === 12, JSON.stringify([s1.panel, s0.szer, s1.szer, s1.dol]));
  await p.locator('.wt-got button', { hasText: 'Obrazy' }).click(); await p.waitForTimeout(900);
  const s2 = await ile(p); if (OUT) await p.screenshot({ path: OUT });
  ok('A2 „Obrazy”: obraz albo słoje na większości kafli, żadnych opisów, wykresów ani dat', s2.obrazy >= s2.kafli * 0.7 && s2.obrazy > s1.obrazy && !s2.opisy && !s2.wykresy && !s2.zycie && s2.imiona >= s1.imiona - 1, JSON.stringify(s2));
  await p.locator('.wt-got button', { hasText: 'Same nazwy' }).click(); await p.waitForTimeout(900);
  const s3 = await ile(p);
  ok('A3 „Same nazwy”: zostają nazwy i nic więcej', s3.imiona >= s1.imiona - 1 && !s3.obrazy && !s3.opisy && !s3.wykresy && !s3.zycie && !s3.graj, JSON.stringify(s3));
  await p.locator('.wt-got button', { hasText: 'Ile się zmieści' }).click(); await p.waitForTimeout(900);
  const s4 = await ile(p);
  ok('A4 „Ile się zmieści” oddaje to, co było', JSON.stringify({ ...s4 }) === JSON.stringify({ ...s1 }), JSON.stringify(s4));
  await p.locator('.wpn-l [data-f="opis:zawsze"]').click(); await p.waitForTimeout(900);
  const s5 = await ile(p);
  ok('A5 „co to jest: zawsze”: więcej kafli mówi, co to jest', s5.opisy > s4.opisy && s5.sklad && s5.sklad.opis === 'zawsze', JSON.stringify([s4.opisy, s5.opisy]));
  await p.locator('.wpn-l [data-f="opis:miesci"]').click(); await p.waitForTimeout(500);
  // prawy klik na części kafla
  const cel = await p.evaluate(() => { for (const e of document.querySelectorAll('.prz-k .prz-zy')) { const r = e.getBoundingClientRect(); if (!e.hidden && +getComputedStyle(e).opacity > 0.9 && r.width > 60) return [r.x + 20, r.y + r.height / 2]; } return null; });
  await p.mouse.click(cel[0], cel[1], { button: 'right' }); await p.waitForTimeout(400);
  const m = await p.evaluate(() => { const x = [...document.querySelectorAll('.jk-menu')].filter(e => e.offsetWidth).pop(); return x ? x.innerText.replace(/\s+/g, ' ') : ''; });
  ok('B1 prawy klik na „3 dni temu”: „Na kaflach: życie i wiek” i trzy wybory, a niżej zwykłe menu projektu', /Na kaflach: życie i wiek/i.test(m) && /zawsze.*gdy się zmieści.*nigdy/.test(m) && /Karta projektu/.test(m), m.slice(0, 140));
  await p.locator('.jk-menu :text-is("nigdy")').first().click(); await p.waitForTimeout(800);
  const s6 = await ile(p);
  ok('B2 „nigdy”: żaden kafel nie mówi, kiedy', s6.zycie === 0 && s6.sklad && s6.sklad.zycie === 'nigdy', JSON.stringify([s4.zycie, s6.zycie]));
  await p.mouse.move(sr[0] + sr[2] * 0.6, sr[1] + sr[3] * 0.5); await p.keyboard.press('Control+z'); await p.waitForTimeout(800);
  const s7 = await ile(p);
  ok('B3 jedno Ctrl+Z oddaje je z powrotem', s7.zycie === s4.zycie && !s7.sklad, JSON.stringify([s7.zycie, s7.sklad]));
  ok('B4 panel mówi to samo po cofnięciu', await p.locator('.wpn-l [data-f="zycie:miesci"].on').count() === 1);
  // zostaje po odświeżeniu
  await p.locator('.wt-got button', { hasText: 'Obrazy' }).click(); await p.waitForTimeout(1500); await p.reload({ waitUntil: 'load' }); await p.waitForSelector('.prz-k', { timeout: 30000 }); await p.waitForTimeout(1800);
  const s8 = await ile(p);
  ok('C1 po odświeżeniu stoi tak, jak wybrał, razem z panelem', s8.sklad && s8.sklad.obraz === 'zawsze' && s8.panel >= 220 && !s8.opisy, JSON.stringify([s8.sklad, s8.panel]));
  await p.mouse.move(sr[0] + sr[2] * 0.6, sr[1] + sr[3] * 0.5); await p.keyboard.press('t'); await p.waitForTimeout(600);
  const s9 = await ile(p);
  ok('C2 drugie T chowa panel i nic po nim nie zostaje', s9.panel === 0 && Math.abs(s9.szer - s0.szer) <= 2, JSON.stringify([s9.panel, s9.szer, s0.szer]));
  // telefon: bez panelu, te same wybory w menu okna
  const tel = await start(await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), bledy);
  const t0 = await ile(tel); await tel.locator('section.win:has(.prz) .b-more').tap(); await tel.waitForTimeout(500);
  const wpis = tel.locator('.jk-menu :text("Co pokazują kafle…")').first(), jest = await wpis.count(); if (jest) { await wpis.tap(); await tel.waitForTimeout(500); await tel.locator('.jk-menu :text-is("Same nazwy")').first().tap(); await tel.waitForTimeout(1000); }
  const t1 = await ile(tel);
  ok('D1 na telefonie to samo z menu okna: „Same nazwy” zostawia nazwy, panelu nie ma', jest > 0 && t1.panel === 0 && !t1.zycie && !t1.obrazy && t1.imiona >= t0.imiona - 1, JSON.stringify([jest, t0.imiona, t1.imiona, t1.zycie, t1.obrazy]));
  ok('Z bez błędów strony', bledy.length === 0, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
  await b.close();
})().catch(e => { console.error(String(e).slice(0, 900)); process.exit(1); });
