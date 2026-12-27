// Kafel z „Tekstur” na „Wyspie z ręki” i z powrotem, po jednym kliknięciu (26 XII 2026, Opus czatu). Na nagraniu z 16:24 Jozz zrobił trawę i nazwał ją Grass_Test, a ona nie wyszła z okna: droga na wyspę była, tylko nikt o niej nie mówił.
// node kafel-na-wyspie.cjs <adres> <folder na zrzuty> <dziennik domu>; NODE_PATH do Playwrighta.
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : '')); };
(async () => {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], A = { authorization: 'Bearer ' + klucz }, spis = async (r) => (await (await fetch(BAZA + '/api/srodowisko/spis?ile=60&rodzaj=' + r, { headers: A })).json()).rzeczy || [];
  const tek = (await spis('gosc/1')).find((r) => r.cechy.nazwa === 'Tekstury').id; const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1918, height: 906 }, colorScheme: 'dark' }), bledy = []; await c.addInitScript(() => { window.WYSPA_BEZ_ZAMKA = true; window.WYSPA_SKALA = 0.25; try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } }); await c.route((u) => !u.href.startsWith(BAZA) && !/^(data|blob):/.test(u.href), (r) => r.abort());
  const p = await c.newPage(); p.on('pageerror', (e) => bledy.push(e.message.slice(0, 200))); await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); const spij = (ms) => p.waitForTimeout(ms);
  // pulpit, tak jak u niego: „Tekstury” są jednym z okien, a wyspa ma stanąć obok
  await p.goto(BAZA + '/jaskinia/#pulpit', { waitUntil: 'load' }); await p.waitForFunction((t) => window.__JASK && window.__JASK.store && window.__JASK.miejsceJa !== null && window.__JASK.TYPES[t], 'g-' + tek, { timeout: 60000 }); await spij(1500);
  await p.evaluate((t) => { const J = window.__JASK; for (const i of Object.keys(J.L.wins)) J.closeW(i); J.openWinOfType(t, { fresh: true }); }, 'g-' + tek);
  const ramka = async (g, ile = 120) => { for (let i = 0; i < ile; i++) { if (i === ile - 1) await p.screenshot({ path: OUT + '/brak-okna.png' }); for (const x of p.frames()) if (/\/gosc\//.test(x.url()) && await x.evaluate((g) => !!window[g] && (g !== 'WYSPA' || !!window.WYSPA.obraz), g).catch(() => false)) return x; await spij(300); } throw new Error('nie ma okna z ' + g + '; ostatnie słowo: ' + await p.locator('.jk-toast').last().textContent({ timeout: 500 }).catch(() => 'brak') + '; okna: ' + await p.evaluate(() => JSON.stringify(Object.values(window.__JASK.L.wins).map((x) => x.type)))); }, czek = async (f, fn, x, ms = 20000) => { for (let i = 0; i < ms / 250; i++) { if (await f.evaluate(fn, x).catch(() => false)) return true; await spij(250); } return false; };
  // w wąskim oknie panele „Tekstur” są zakładkami: zanim ręka kliknie guzik, otwiera tę, w której leży
  const klik = async (f, s) => { const n = await f.evaluate((s) => { const e = document.querySelector(s), q = e && e.closest('[data-jk-panel]'); return q && getComputedStyle(q).display === 'none' ? q.dataset.jkNazwa : null; }, s); if (n) { const r = f.locator('jk-rama').filter({ hasText: n }), g = r.locator('.g').first(); await (await g.isVisible() ? g : r.locator('.u').first()).click(); await spij(350); } await f.locator(s).click(); };
  const t = await ramka('__tekstury'); await spij(500); await t.locator('.kf[data-id="darn"]').click(); await spij(600); await klik(t, '#wiecej'); await spij(600);
  ok('N1. zestaw jest nowy: nie ma go jeszcze w Jaskini', !(await spis('siedlisko/1')).some((x) => x.cechy.format === 'tekstury/1')); await klik(t, '#naWyspe'); let zest = null; for (let i = 0; i < 40 && !zest; i++) { await spij(400); zest = (await spis('siedlisko/1')).find((x) => x.cechy.format === 'tekstury/1'); } ok('N2. „Na wyspę” sama go tam zostawia, tak jak guzik w nagłówku', !!zest, zest && zest.id);
  const w = await ramka('WYSPA'); await w.evaluate(() => { WYSPA.v.kostka = 4; }); const wreku = await czek(w, () => WYSPA.v.narz === 'farba' && /(^|\/)darn$/.test(WYSPA.v.kaf), null, 45000); ok('N3. jedno kliknięcie otwiera wyspę obok, z tym kaflem w ręce', wreku, await w.evaluate(() => [WYSPA.v.narz, WYSPA.v.kaf])); ok('N4. na wyspie stoją wzory, a odmiany nie zajmują miejsca', await w.locator('.fb', { hasText: 'Darń' }).count() === 1, await w.locator('.fb').allTextContents()); await spij(1500); await p.screenshot({ path: OUT + '/1-obok.png' });
  const r = await (await w.frameElement()).boundingBox(), ciag = async (a, z) => { await p.mouse.move(...a); await p.mouse.down(); for (let i = 1; i <= 16; i++) { await p.mouse.move(a[0] + (z[0] - a[0]) * i / 16, a[1] + (z[1] - a[1]) * i / 16); await spij(40); } await p.mouse.up(); }; await ciag([r.x + r.width * .4, r.y + r.height * .62], [r.x + r.width * .6, r.y + r.height * .6]);
  ok('N5. pociągnięcie kładzie go na ziemi jako ruch, który pamięta kafel', await czek(w, () => WYSPA.P.stan.ruchy.at(-1).kaf === 'darn'), await w.evaluate(() => ({ ...WYSPA.P.stan.ruchy.at(-1), t: '…' }))); ok('N6. odmiany stoją na ziemi na zmianę', (await w.evaluate(() => { const n = WYSPA.nrKafla('darn'), s = new Set(); for (let x = 0; x < 20; x++) for (let z = 0; z < 20; z++) s.add(WYSPA.odmianaTu(n, x, 8, z)); return s.size; })) === 4);
  // piksel położony w Teksturach jest na wyspie
  const probka = () => w.evaluate(() => WYSPA.probkaK('darn')), przed = await probka(); await t.locator('.pd[data-p="piksel"]').click(); const [s, ox, oy] = await t.evaluate(() => window.__tekstury.skala), q = await t.locator('#c').boundingBox(); await p.mouse.move(q.x + ox + 16.5 * s, q.y + oy + 16.5 * s); await p.mouse.down(); await p.mouse.move(q.x + ox + 20.5 * s, q.y + oy + 16.5 * s, { steps: 5 }); let naZywo = false; for (let i = 0; i < 20 && !naZywo; i++) { await spij(100); naZywo = (await probka()) !== przed; } await p.mouse.up(); ok('N7. piksel jest na wyspie, zanim puści przycisk', naZywo);
  // i z powrotem: „Popraw ten kafel” wraca do niego w Teksturach
  await t.evaluate(() => window.__tekstury.otworz('cegla')); await spij(500); await w.locator('#popraw').click(); ok('N8. „Popraw ten kafel” na wyspie otwiera go w Teksturach', await czek(t, () => window.__tekstury.W.kafel === 'darn', null, 15000), await t.evaluate(() => window.__tekstury.W.kafel)); await spij(800); await p.screenshot({ path: OUT + '/2-z-powrotem.png' });
  // na jego trawie las zostaje, a na kamieniu nie rośnie
  { const las = () => w.evaluate(() => WYSPA.stoi.filter((s) => s.las).length), l0 = await las(); await w.evaluate(() => { const d = [], k = (a, b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[a >> 6] + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[a & 63]; const t = k(1856) + k(1920) + 'F'; void d; WYSPA.P.zmien('trawa', (s) => { s.ruchy.push({ id: 'cala', co: 'farba', v: 1, r: 2000, kaf: 'darn', t }); }); }); await spij(1500); const l1 = await las(); await w.evaluate(() => { WYSPA.P.zmien('kamień', (s) => { s.ruchy.at(-1).kaf = 'kamien'; }); }); await spij(1500); const l2 = await las(); ok('N9. na jego trawie las zostaje, na jego kamieniu nie rośnie', l0 > 3 && l1 >= l0 * .8 && l2 < l0 / 2, [l0, l1, l2]); }
  // zamknął wyspę, której nigdzie nie zostawił, i klika „Na wyspę” jeszcze raz: ma stanąć ta sama, a nie nowa (obca ręka, 26 XII)
  { const ile = await w.evaluate(() => WYSPA.P.stan.ruchy.length); await spij(1200); await p.evaluate(() => { const J = window.__JASK; for (const [i, x] of Object.entries(J.L.wins)) if (x.type.startsWith('g-') && document.querySelector(`.win[data-id="${i}"] iframe`)?.title.startsWith('Wyspa')) J.closeW(i); }); await spij(1500); const bez = p.frames().filter((x) => /\/gosc\//.test(x.url())).length; await t.evaluate(() => window.__tekstury.otworz('darn')); await spij(400); await klik(t, '#naWyspe'); const wz = await ramka('WYSPA'), ile2 = await (async () => { for (let i = 0; i < 40; i++) { const n = await wz.evaluate(() => WYSPA.P.stan.ruchy.length).catch(() => 0); if (n === ile) return n; await spij(250); } return wz.evaluate(() => WYSPA.P.stan.ruchy.length); })(); ok('N14. „Na wyspę” po zamknięciu otwiera ostatnią wyspę, z jego ruchami', ile2 === ile, [ile, ile2, bez]); }
  // „Tekstury” stoją w siatce pulpitu, a wyspa wisiała na nich (obca ręka, 26 XII): oba mają być widoczne, w obie strony
  // Ukryte okno pulpitu pamięta innerWidth, nawet gdy nie widać ani jednego guzika.
  { const p2 = await c.newPage(); p2.on('pageerror', (e) => bledy.push(e.message.slice(0, 200))); await p2.goto(BAZA + '/jaskinia/#tworzenie', { waitUntil: 'load' }); const sp = (ms) => p2.waitForTimeout(ms), r2 = async (g) => { for (let i = 0; i < 120; i++) { for (const x of p2.frames()) if (/\/gosc\//.test(x.url()) && await x.evaluate((g) => !!window[g] && (g !== 'WYSPA' || !!window.WYSPA.obraz) && document.documentElement.getBoundingClientRect().width > 300, g).catch(() => false)) return x; await sp(300); } throw new Error('w siatce nie ma okna z ' + g); };
    const obok = async () => { const [a, b] = await Promise.all((await Promise.all(['__tekstury', 'WYSPA'].map(r2))).map(async (x) => (await x.frameElement()).boundingBox())); return { ok: a && b && a.width > 600 && b.width > 600 && (a.x + a.width <= b.x + 3 || b.x + b.width <= a.x + 3), a: a && [a.x, a.width].map(Math.round), b: b && [b.x, b.width].map(Math.round) }; };
    await p2.bringToFront(); await p2.getByText('Malujesz kafle do gier').first().click(); const t2 = await r2('__tekstury'); await sp(1500); if (await t2.locator('#polka').isVisible()) await t2.locator('.kf[data-id="kamien"]').click(); await sp(800); await klik(t2, '#naWyspe'); await r2('WYSPA'); await sp(2500); const o1 = await obok(); await p2.screenshot({ path: OUT + '/3-siatka.png' }); ok('N10. okno, które stoi w siatce, dzieli się miejscem: widać i kafel, i wyspę', o1.ok, o1); await p2.close(); }
  // dwa zestawy w domu: „Na wyspę” ze starszego niesie kafel ze starszego (Opus Code, 26 XII: wyspa brała najnowszy, a ręka zostawała pusta)
  { const n = (await spis('siedlisko/1')).filter((x) => x.cechy.format === 'tekstury/1').length, c3 = await b.newContext({ viewport: { width: 1918, height: 906 }, colorScheme: 'dark' }); await c3.addInitScript(() => { window.WYSPA_BEZ_ZAMKA = true; window.WYSPA_SKALA = 0.25; try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } }); await c3.route((u) => !u.href.startsWith(BAZA) && !/^(data|blob):/.test(u.href), (r) => r.abort()); /* druga przeglądarka: układ okien z pierwszej by tu przeszkadzał */ const p3 = await c3.newPage(); p3.on('pageerror', (e) => bledy.push(e.message.slice(0, 200))); await p3.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p3.goto(BAZA + '/rzecz/' + zest.id, { waitUntil: 'load' }); const r3 = async (g) => { for (let i = 0; i < 150; i++) { for (const x of p3.frames()) if (/\/gosc\//.test(x.url()) && await x.evaluate((g) => !!window[g] && (g !== 'WYSPA' || !!window.WYSPA.obraz), g).catch(() => false)) return x; await p3.waitForTimeout(300); } throw new Error('trzecia strona: nie ma okna z ' + g); };
    const t3 = await r3('__tekstury'); await p3.waitForTimeout(1200); if (await t3.locator('#wroc').isVisible()) await t3.locator('#wroc').click(); await t3.locator('.kf[data-id="deski"]').click(); await p3.waitForTimeout(600); await klik(t3, '#naWyspe'); const w3 = await r3('WYSPA'), dobry = await czek(w3, (z) => WYSPA.v.narz === 'farba' && (WYSPA.v.kaf === z + '/deski' || (WYSPA.v.kaf === 'deski' && WYSPA.P.stan.tekstury === z)), zest.id, 40000); ok('N11. przy dwóch zestawach w domu do ręki idzie kafel z tego, z którego kliknął', n === 2 && dobry, [n, await w3.evaluate(() => [WYSPA.v.kaf, [...WYSPA.ZES.keys()], WYSPA.P.stan.tekstury])]); await w3.evaluate(() => { WYSPA.v.kostka = 4; }); await p3.waitForTimeout(2500); const b0 = await w3.evaluate(() => WYSPA.brudne.size); await p3.waitForTimeout(1500); ok('N12. kafle, których nikt nie położył, nie każą budować wyspy od nowa', b0 < 40, b0); await c3.close(); await p.bringToFront(); }
  // Odlew jako jedyny nośnik kafla z drugiego zestawu. Kształt ze źródłowego kodu,
  // zapis i powrót przez okna. Bez pędzla i bez pytania o ostatnio używane Tekstury.
  {
    const { Ziemia, zapiszDroge, zrobOdlew } = await import('../../twarz/wyspa-z-reki/ruchy.mjs');
    const w = await ramka('WYSPA'), kaf = zest.id + '/darn', z = new Ziemia();
    const gora = { id: 'g', co: 'gora', v: 1, r: 800, m: 101, t: zapiszDroge([2048, 2048, 24]) };
    const farba = { id: 'f', co: 'farba', v: 1, r: 350, kaf, t: zapiszDroge([2048, 2048, 7]) };
    z.ustaw([gora, farba]);
    const o = zrobOdlew(z, 64, 64, 6);
    await w.locator('#narz .nz').first().click();
    await w.evaluate(({ gora, o }) => WYSPA.P.zmien('Sam odlew', (s) => {
      s.ruchy = [gora, { id: 'r', co: 'odlew', v: 1, od: 'o', x: 2048, z: 2048, r: 192 }];
      s.odlewy = { o }; delete s.tekstury;
    }), { gora, o });
    const zyje = (k) => {
      const { ziemia, P, v, probkaK, nrKafla, odmianaTu } = WYSPA, n = ziemia.farba(64, 64);
      if (v.narz === 'farba' || P.stan.ruchy.some((r) => r.kaf) || P.stan.odlewy?.o?.kaf?.[0] !== k ||
          !n || !probkaK(k) || n !== nrKafla(k)) return false;
      const l = new Set();
      for (let x = 0; x < 20; x++) for (let z = 0; z < 20; z++) l.add(odmianaTu(n, x, 8, z));
      return l.size === 4;
    };
    ok('N15. cztery odmiany na odlewie bez pierwotnego pociągnięcia', await czek(w, zyje, kaf));
    const przed = new Set((await spis('siedlisko/1')).map((x) => x.id));
    await p.getByText('Zostaw w Jaskini', { exact: true }).last().click();
    let zapis;
    for (let i = 0; i < 40 && !zapis; i++) {
      await spij(400); zapis = (await spis('siedlisko/1')).find((x) => !przed.has(x.id) && x.cechy.format === 'wyspa-z-reki/1');
    }
    if (!zapis) throw Error('brak zapisu odlewu');
    const p4 = await c.newPage(); p4.on('pageerror', (e) => bledy.push(e.message.slice(0, 200)));
    await p4.goto(BAZA + '/rzecz/' + zapis.id);
    let w4;
    for (let i = 0; i < 100 && !w4; i++) {
      for (const f of p4.frames()) if (await f.evaluate(() => !!window.WYSPA && document.documentElement.getBoundingClientRect().width > 0).catch(() => false)) w4 = f;
      if (!w4) await spij(250);
    }
    ok('N16. wejście z linku bez Farby w ręce wczytuje właściwy zestaw i odmiany', w4 && await czek(w4, zyje, kaf));
    await w4.locator('#narz [aria-label="Farba"]').click();
    await w4.locator('.fb[data-kaf="' + kaf + '"]').click();
    await w4.locator('#popraw').click();
    let t4;
    for (let i = 0; i < 80 && !t4; i++) {
      for (const f of p4.frames()) if (await f.evaluate(() => window.__tekstury?.W?.kafel === 'darn' && document.documentElement.getBoundingClientRect().width > 0).catch(() => false)) t4 = f;
      if (!t4) await spij(250);
    }
    const zrodlo = await w4.evaluate((id) => WYSPA.ZES.get(id)?.praca.klucz, zest.id);
    ok('N17. Popraw otwiera tę darń z tego samego zestawu', t4 && zrodlo && await t4.evaluate((k) => window.__tekstury.P.klucz === k, zrodlo));
    if (t4) {
      const piksel = await w4.evaluate((k) => WYSPA.probkaK(k), kaf);
      await t4.locator('.pd[data-p="piksel"]').click();
      // Po podziale pulpitu okno jeszcze zmienia szerokość. Zmierz płótno po ustaniu ruchu.
      let poprzedni, zgodne = 0;
      for (let i = 0; i < 32 && zgodne < 3; i++) {
        await spij(200);
        const poz = JSON.stringify([await t4.evaluate(() => window.__tekstury.skala), await (await t4.frameElement()).boundingBox()]);
        zgodne = poprzedni === poz ? zgodne + 1 : 0; poprzedni = poz;
      }
      const [bok, x, y] = await t4.evaluate(() => window.__tekstury.skala), ram = await (await t4.frameElement()).boundingBox();
      await p4.mouse.move(ram.x + x + 7.5 * bok, ram.y + y + 9.5 * bok);
      await p4.mouse.down(); await p4.mouse.move(ram.x + x + 11.5 * bok, ram.y + y + 9.5 * bok, { steps: 5 }); await p4.mouse.up();
      ok('N18. kolejna poprawka piksela zmienia próbkę używaną przez odlew', await czek(w4, ([k, byl]) => !!WYSPA.probkaK(k) && WYSPA.probkaK(k) !== byl, [kaf, piksel]));
    }
    await p4.close();
  }
  // wyspa stoi obok, ale otwarta inaczej niż z menu (z ułożonego pulpitu, z karty „Co nowego”): „Na wyspę” ma trafić w nią, a nie otwierać drugą (Opus Code, 27 XII; „Maluj” miało to samo)
  { const p5 = await c.newPage(); p5.on('pageerror', (e) => bledy.push(e.message.slice(0, 200))); await p5.goto(BAZA + '/jaskinia/#pulpit', { waitUntil: 'load' }); await p5.waitForFunction((t) => window.__JASK && window.__JASK.store && window.__JASK.miejsceJa !== null && window.__JASK.TYPES[t], 'g-' + tek, { timeout: 60000 }); await p5.waitForTimeout(1200); await p5.bringToFront();
    await p5.evaluate(() => { const J = window.__JASK; for (const i of Object.keys(J.L.wins)) J.closeW(i); for (const [n, x] of [['Tekstury', .01], ['Wyspa z ręki', .5]]) { const g = J.narzedzia.find((q) => q.tytul === n); J.openWinOfType('przyrzad', { fresh: true, free: true, x, y: .02, w: .48, h: .94, st: { url: g.url, src: g.url, title: g.tytul, gosc: { id: g.id, nazwa: g.tytul, umowa: g.umowa } } }); } });
    const r5 = async (g) => { for (let i = 0; i < 120; i++) { for (const x of p5.frames()) if (/\/gosc\//.test(x.url()) && await x.evaluate((g) => !!window[g] && (g !== 'WYSPA' || !!window.WYSPA.obraz), g).catch(() => false)) return x; await p5.waitForTimeout(300); } throw new Error('nie ma okna z ' + g); }, t5 = await r5('__tekstury'), w5 = await r5('WYSPA'), okien = () => p5.evaluate(() => Object.keys(window.__JASK.L.wins).length); await p5.waitForTimeout(1200); if (await t5.locator('#wroc').isVisible()) await t5.locator('#wroc').click(); await t5.locator('.kf[data-id="cegla"]').click(); await p5.waitForTimeout(600); const o1 = await okien(); await klik(t5, '#naWyspe');
    ok('N13. „Na wyspę” trafia w wyspę, która już stoi, także otwartą z ułożonego pulpitu, i nie otwiera drugiej', await czek(w5, () => WYSPA.v.narz === 'farba' && /(^|\/)cegla$/.test(WYSPA.v.kaf), null, 40000) && await okien() === o1, [o1, await okien(), await w5.evaluate(() => WYSPA.v.kaf)]); await p5.close(); }
  ok('bez błędów na stronie', !bledy.length, bledy.join(' | ')); await b.close(); console.log(tak + '/' + razem); process.exit(tak === razem ? 0 : 1);
})().catch((e) => { console.error(String(e && e.stack || e).slice(0, 900)); console.log(`NIE przerwana ${tak}/${razem}`); process.exit(1); });
