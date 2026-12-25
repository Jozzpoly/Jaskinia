// Okna mają ciało (25 XII 2026, Opus czatu; jego 24 XII: „miesistosci, customizacji, plastycznosci”): okno wyrasta z tego, co kliknął, jedzie z miejsca, w którym je puścił,
// zwija się do swojego guzika na pasku, cofa się drogą, a „Bez ruchu” wyłącza to całe. node cialo-okien.cjs <adres domu> <folder na zrzuty>; świeży dom; NODE_PATH do Playwrighta.
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1600, height: 850 }, colorScheme: 'dark' }), bledy = [];
  await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch { /* bez pamięci */ }
    const oa = Element.prototype.animate; window.__ruchy = []; Element.prototype.animate = function (k, o) { const a = oa.call(this, k, o); if (this.matches('.win')) window.__ruchy.push({ id: this.dataset.id || null, cien: this.matches('.cialo-cien'), od: (k[0] || {}).transform || null, do: (k.at(-1) || {}).transform || null, ms: o && o.duration, r: [this.offsetLeft, this.offsetTop, this.offsetWidth, this.offsetHeight] }); return a; }; });
  await c.route((u) => !u.href.startsWith(BAZA) && !/^(data|blob):/.test(u.href), (r) => r.abort()); const p = await c.newPage(); p.on('pageerror', (e) => bledy.push(e.message.slice(0, 200)));
  const w = (ms) => p.waitForTimeout(ms), ruchy = (f) => p.evaluate(() => window.__ruchy.splice(0)).then((l) => l.filter(f || (() => true)));
  // skąd zaczyna: translate(x, y) scale(a, b) od miejsca, w którym stoi
  const skad = (q) => { const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+), ([\d.]+)\)/.exec(q.od || ''); return m && { x: q.r[0] + +m[1], y: q.r[1] + +m[2], w: q.r[2] * m[3], h: q.r[3] * m[4] }; };
  const okna = () => p.evaluate(() => { const J = window.__JASK; return J.L.floats.map((f) => { const e = document.querySelector(`.win[data-id="${f.id}"]`), r = e.getBoundingClientRect(), g = e.querySelector('.whead').getBoundingClientRect(); return { id: f.id, typ: J.L.wins[f.id].type, r: [r.left, r.top, r.width, r.height], g: [g.left + g.width * 0.55, g.top + g.height / 2] }; }); });
  const scena = () => p.evaluate(() => { const r = document.querySelector('.jk-stage, #stage, .stage')?.getBoundingClientRect() || document.querySelector('.win').parentElement.getBoundingClientRect(); return [r.left, r.top]; });
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await w(5000);
  await p.locator('.jk-tab-add').first().click(); await w(400); await p.locator('.jk-menu .mi').filter({ hasText: 'Pusty pulpit' }).first().click(); await w(1500);
  await p.mouse.move(900, 400); await p.keyboard.press('t'); await w(900); await ruchy();
  const wiersz = async (n) => { if (!await p.locator('.pk-r:visible').count()) { const l = await okna(), wolne = l.length ? [Math.min(...l.map((x) => x.r[0])) / 2, 700] : [900, 400]; await p.mouse.move(...wolne); await p.keyboard.press('t'); await w(900); } // półka schodzi po wyborze, więc drugą rzecz bierze się z niej od nowa
    const r = p.locator('.pk-r:visible').filter({ hasText: n }).first(); await r.scrollIntoViewIfNeeded(); return r; };

  let r = await wiersz('Rozmowa'), q = await r.boundingBox(); await r.click(); await w(700); const s = await scena(); let l = await ruchy((x) => !x.cien), o = l[0] && skad(l[0]);
  ok('C1. okno wyrasta z wiersza, który kliknął', l.length === 1 && o && Math.abs(o.x + s[0] - q.x) < 6 && Math.abs(o.y + s[1] - q.y) < 6 && l[0].do === 'none', [l[0], q]);
  r = await wiersz('Spis projektów'); await r.click(); await w(700); await ruchy(); let ok1 = (await okna()).at(-1);
  await p.mouse.move(...ok1.g); await p.mouse.down(); await p.mouse.move(ok1.g[0] + 30, ok1.g[1] + 20, { steps: 3 }); let naj = 0;
  for (let i = 1; i <= 14; i++) { await p.mouse.move(ok1.g[0] + 30 + i * 34, ok1.g[1] + 20 + i * 6); naj = Math.max(naj, Math.abs(parseFloat(await p.evaluate(() => document.querySelector('.win.niesione')?.style.rotate || '0')))); }
  await p.screenshot({ path: OUT + '/1-w-rece.png' }); await w(900); const stoi = await p.evaluate(() => document.querySelector('.win.niesione')?.style.rotate || '0');
  ok('C2. w ręce przechyla się w stronę, w którą jedzie, a zatrzymane prostuje się', naj > 0.05 && naj < 3 && Math.abs(parseFloat(stoi)) < 0.05, [naj, stoi]);
  ok('C3. póki ręka niesie, nic nie jedzie samo', (await ruchy((x) => !x.cien)).length === 0);
  const wRece = (await okna()).at(-1); await p.mouse.move(1598, 420, { steps: 8 }); const przed = (await okna()).at(-1); await p.mouse.up(); await w(700); l = await ruchy((x) => !x.cien && x.od && x.od !== 'none' && x.id === wRece.id); o = l[0] && skad(l[0]); const po = (await okna()).at(-1);
  ok('C4. puszczone przy krawędzi jedzie na połowę stamtąd, gdzie je puścił', l.length >= 1 && o && Math.abs(o.x + s[0] - przed.r[0]) < 12 && Math.abs(po.r[2] - 800) < 4, [o, przed.r, po.r]);
  await p.evaluate(() => { window.__cien = null; new MutationObserver((m) => { for (const x of m) for (const n of x.addedNodes) if (n.classList?.contains('cialo-cien')) window.__cien = true; }).observe(document.querySelector('.win').parentElement, { childList: true }); });
  const roz = (await okna()).find((x) => x.typ === 'rozmowa'); await p.locator(`.win[data-id="${roz.id}"] .whead button[title*="inimal"], .win[data-id="${roz.id}"] .whead button[title*="na pasek"], .win[data-id="${roz.id}"] .whead button[title*="chowaj"]`).first().click(); await w(900);
  l = await ruchy((x) => x.cien); const g = await p.evaluate((id) => { const e = [...document.querySelectorAll(`button[data-spi="${id}"]`)].find((x) => x.offsetWidth), z = e && e.getBoundingClientRect(); return z && [z.left, z.top, z.width, z.height]; }, roz.id);
  const cel = l[0] && skad({ ...l[0], od: l[0].do }); ok('C5. zwinięte jedzie do swojego guzika na pasku, a po drodze nic nie zostaje', l.length === 1 && g && cel && Math.abs(cel.x + s[0] - g[0]) < 6 && Math.abs(cel.y + s[1] - g[1]) < 6 && await p.evaluate(() => !document.querySelector('.cialo-cien')), [cel, g]);
  await p.locator(`button[data-spi="${roz.id}"]:visible`).first().click(); await w(700); l = await ruchy((x) => x.id === roz.id); o = l[0] && skad(l[0]); ok('C6. kliknięte na pasku wychodzi z guzika', !!o && Math.abs(o.y + s[1] - g[1]) < 30, [o, g]);
  await p.mouse.move(1000, 700); await p.keyboard.press('Control+z'); await w(500); await p.keyboard.press('Control+z'); await w(700); await ruchy(); await p.keyboard.press('Control+z'); await w(700); l = await ruchy((x) => x.id === wRece.id && x.od !== 'none'); ok('C7. Ctrl+Z nie przeskakuje: okno wraca drogą', l.length >= 1 || (await okna()).length < 2, l.slice(0, 1));
  await p.evaluate(() => { const J = window.__JASK; (J.setPref || (() => {}))('okna', 'stoja'); }); const wyl = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('jaskinia:prefs') || '{}').okna; } catch { return null; } });
  if (wyl !== 'stoja') { await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => /prefs|ustaw/i.test(x)), v = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...v, okna: 'stoja' })); }); await p.reload({ waitUntil: 'load' }); await w(5000); await p.locator('.jk-tab').last().click(); await w(900); }
  await ruchy(); await p.mouse.move(900, 600); await p.keyboard.press('Control+k'); await w(500); await p.keyboard.type('Zmiany'); await w(400); await p.keyboard.press('Enter'); await w(900); ok('C8. „Bez ruchu”: okno po prostu stoi', (await ruchy()).length === 0);
  const slady = await p.evaluate(() => [...document.querySelectorAll('.win')].filter((e) => e.style.rotate || e.style.scale || e.style.transform || e.getAnimations().length).length); ok('C9. po wszystkim żadne okno nie jest krzywe ani w drodze', slady === 0, slady);
  ok('bez błędów strony', !bledy.length, bledy.slice(0, 3)); console.log(tak + '/' + razem); await b.close(); process.exit(tak === razem ? 0 : 1);
})().catch((e) => { console.error('PRZERWANA', String(e.stack).slice(0, 700)); process.exit(1); });
