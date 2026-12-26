// Jedna przeglądarka, jedna karta: strona wysyła układ do domu i znika, zanim usłyszy odpowiedź. Następna strona w tej samej karcie ma poznać w domu własne słowa,
// a nie mówić „To samo zmieniło się w dwóch kartach naraz” (pomocnik Fable 24 XII; odtworzone raz na osiem wejść). Tu odpowiedź domu ginie zawsze. Potrzebny dom u siebie.
const { chromium } = require('playwright'); const [BAZA, W, H] = [process.argv[2], +(process.argv[3] || 1500), +(process.argv[4] || 900)];
const wyn = []; const ok = (n, c, d) => { wyn.push(c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: W, height: H } }); await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch {} });
  let gubi = false, zgubione = 0;
  await ctx.route('**/api/srodowisko/ruch', async r => { if (!gubi || !/stan-jaskini\/1/.test(r.request().postData() || '')) return r.continue(); await r.fetch(); zgubione++; }); // dom zapisał, strona się nie dowie
  const p = await ctx.newPage(), bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await p.waitForTimeout(5000);
  const uklad = () => p.evaluate(() => { const J = window.__JASK, s = J.store.spaces.find(x => x.id === J.store.cur); return { cur: s.preset || s.id, sizes: JSON.stringify(s.L.tree).match(/"r":[\d.]+|"sizes":\[[^\]]*\]|"f":[\d.]+/g) }; });
  const pociagnij = async (dx) => { const g = await p.evaluate(() => { const e = [...document.querySelectorAll('[role=separator]')].find(x => { const r = x.getBoundingClientRect(); return r.width && r.height > 200 && !x.closest('.pn'); }), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await p.mouse.move(g[0], g[1]); await p.mouse.down(); await p.mouse.move(g[0] + dx, g[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300); };
  // pierwszy zapis dochodzi normalnie: od tej chwili jest wspólny przodek
  const schowaj = () => p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  await pociagnij(-80); await schowaj(); await p.waitForTimeout(1500);
  gubi = true; await pociagnij(-60); await schowaj(); await p.waitForTimeout(1500); gubi = false;
  ok('A1 układ poszedł do domu, a odpowiedź zginęła', zgubione === 1, String(zgubione));
  await pociagnij(140); const przed = await uklad();
  const kopiePrzed = await p.evaluate(() => localStorage.getItem('jaskinia:kopie') || '[]'); await p.goto('about:blank'); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' });
  let t = ''; for (let k = 0; k < 16 && !/dwóch kartach/.test(t); k++) { await p.waitForTimeout(500); t += await p.evaluate(() => [...document.querySelectorAll('.jk-toast')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | ')); }
  ok('B1 następna strona nie mówi o dwóch kartach', !/dwóch kartach/.test(t), t.slice(0, 160) || 'cicho');
  const po = await uklad(); ok('B2 zostaje ostatni ruch ręki', JSON.stringify(po) === JSON.stringify(przed), JSON.stringify([przed, po]).slice(0, 220));
  const kopie = await p.evaluate(() => JSON.parse(localStorage.getItem('jaskinia:kopie') || '[]').map(x => x.why || x.label || x.name)); ok('B3 nie robi kopii po niczym (codzienna „auto” się nie liczy)', kopie.filter(x => x !== 'auto').length === JSON.parse(kopiePrzed).filter(x => (x.why || x.label || x.name) !== 'auto').length, JSON.stringify(kopie));
  ok('Z bez błędów strony', !bledy.length, bledy.join(' / ').slice(0, 200));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); await b.close(); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(String(e).slice(0, 600)); process.exit(1); });
