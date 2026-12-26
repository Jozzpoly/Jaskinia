// Link po linku (24 XII 2026, Opus czatu). Ręka Fable na bliźniaku domu: osiem linków /rzecz/ po kolei zostawiło czternaście żywych okien na układzie Jozza, a ósma praca
// wstawała 6–14 s. Od tego dnia okno z linku należy do karty przeglądarki, w której powstało, i ustępuje następnemu, dopóki ręka go nie ruszy (15-store.js, 59a-linki.js).
// A: linki po kolei: jego układ i jedno okno więcej. C: Ctrl+Z oddaje poprzednie. D: odświeżenie go nie zabiera, choć pasek adresu mówi już co innego. E: druga karta i dom
// go nie znają, a zmiana układu w drugiej karcie dochodzi do pierwszej i niczego nie zamyka. G: przesunięte zostaje. H: rozmowa, w której kliknął link, zostaje. T: telefon
// nie rozcina układu z komputera. Potrzebny dom u siebie i jego dziennik (klucz agenta tylko do niego).
const { chromium } = require('playwright'), fs = require('fs');
const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (x === undefined ? '' : ' — ' + String(x).slice(0, 420))); };
const op = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const OKNO = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Latarnia</title></head><!-- ${Math.random()} --><body class="jk"><h2 class="jk-naglowek">Latarnia</h2><p id="n"></p><script>
(async () => { jk.mow('hello', { name: 'Latarnia', version: '1' }); const p = await jk.praca({ nazwa: 'Latarnia', format: 'latarnia/1', poczatek: { moc: 0.5 } }); document.getElementById('n').textContent = JSON.stringify(p.stan || {}); })();
</script></body></html>`;
(async () => {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], A = { authorization: 'Bearer ' + klucz };
  const api = async (u, c) => (await fetch(BAZA + u, { headers: { ...A, 'content-type': 'application/json' }, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
  const poloz = async (rodzaj, cechy) => (await api('/api/srodowisko/ruch', { op: op('poloz'), co: 'poloz', rodzaj, cechy, powod: 'próba linków' })).rzecz;
  const k = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: OKNO })).json();
  const narz = await poloz('gosc/1', { nazwa: 'Latarnia', opis: 'latarnia', kod: k.zapis, umowa: 'okno/3', okno: { nazwa: 'Latarnia', znak: 'grid4', grupa: 'tworz', opis: 'latarnia' } });
  const prace = []; for (const n of ['pierwsza', 'druga', 'trzecia', 'czwarta']) prace.push(await poloz('siedlisko/1', { nazwa: 'Latarnia ' + n, gosc: narz, format: 'latarnia/1', stan: { moc: 0.5 } }));
  const slowo = await poloz('slowo/1', { tresc: `Zobacz ${BAZA}/rzecz/${prace[0]} a potem ${BAZA}/rzecz/${prace[1]} i już.`, dotyczy: [prace[0]] });
  ok('agent położył narzędzie, cztery prace i słowo z linkami', narz && prace.every(Boolean) && slowo, JSON.stringify([narz, prace, slowo]));

  const b = await chromium.launch(), bledy = [], przegladarka = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1500, height: 900 }, ...o }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); for (const x of ['start', 'granie', 'projekt']) localStorage.setItem('jaskinia:nowy-uklad:' + x, '1'); } catch {} });
    await c.route('**/*', q => (/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(q.request().url()) ? q.continue() : q.fulfill({ status: 404, body: '' }))); return c; };
  const strona = async c => { const p = await c.newPage(); p.on('pageerror', e => bledy.push(e.message)); return p; };
  const okna = p => p.evaluate(() => { const L = window.__JASK.L; return Object.entries(L.wins).map(([id, w]) => { const e = document.querySelector(`section.win[data-id="${id}"]`); return { id, typ: w.type, nazwa: (e?.querySelector('.whead')?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60), plywa: L.floats.some(f => f.id === id), link: !!w.link, praca: (w.st || {}).zywaDom || ((w.st || {}).praca || {}).id || null }; }); });
  const zLinku = l => l.filter(x => prace.includes(x.praca)), ktora = x => ['pierwsza', 'druga', 'trzecia', 'czwarta'][prace.indexOf(x.praca)], ile = l => l.length, toasty = p => p.evaluate(() => [...document.querySelectorAll('.jk-toast')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));
  const stoi = async (p, n) => { for (let i = 0; i < 60; i++) { const l = zLinku(await okna(p).catch(() => [])); if (l.some(x => ktora(x) === n)) break; await p.waitForTimeout(250); } await p.waitForTimeout(700); };
  const wejdz = async (p, gdzie) => { await p.goto(BAZA + gdzie, { waitUntil: 'load' }); await p.waitForFunction(() => window.__JASK && window.__JASK.L, null, { timeout: 15000 }); await p.waitForTimeout(1800); };
  const ctx = await przegladarka(), p = await strona(ctx); await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await wejdz(p, '/jaskinia/#przeglad');
  const U0 = await okna(p);

  const liczby = []; for (const [i, n] of ['pierwsza', 'druga', 'trzecia', 'czwarta'].entries()) { await wejdz(p, '/rzecz/' + prace[i]); await stoi(p, n); const l = await okna(p); liczby.push(`${ile(l)}: ${zLinku(l).map(ktora).join(' + ')}`); }
  ok('A cztery linki po kolei: jego układ i jedno okno więcej', liczby.every((x, i) => x.startsWith(U0.length + 1 + ':') && x.includes(['pierwsza', 'druga', 'trzecia', 'czwarta'][i])), `${U0.length} okien w układzie; ${liczby.join(' | ')}`);
  await p.screenshot({ path: OUT + '/linki-1.png' });

  await p.evaluate(x => { location.hash = '#rzecz~' + x; }, prace[1]); await stoi(p, 'druga'); const c1 = await okna(p); await p.mouse.move(700, 4); await p.keyboard.press('Control+z'); await p.waitForTimeout(900); const c2 = await okna(p);
  ok('C następny link bierze miejsce poprzedniego, a jedno Ctrl+Z oddaje poprzednie', zLinku(c1).length === 1 && ktora(zLinku(c1)[0]) === 'druga' && ktora(zLinku(c2)[0]) === 'czwarta' && zLinku(c2).length === 1 && zLinku(c2)[0].id !== zLinku(c1)[0].id, JSON.stringify([zLinku(c1), zLinku(c2)]));

  await p.evaluate(x => { location.hash = '#rzecz~' + x; }, prace[1]); await stoi(p, 'druga'); { const g = await p.locator('section.win[data-type="kataster"] .whead').first().boundingBox(); await p.mouse.click(g.x + g.width * 0.45, g.y + g.height / 2); } await p.waitForTimeout(500); const adres = await p.evaluate(() => location.pathname + location.hash);
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3500); const d = await okna(p); ok('D po odświeżeniu okno z linku dalej stoi, raz, choć pasek nazywał już co innego', !/rzecz\/latarnia/.test(adres) && ile(d) === U0.length + 1 && zLinku(d).length === 1 && ktora(zLinku(d)[0]) === 'druga', `${adres}; ${JSON.stringify(zLinku(d))}`);

  const q = await strona(ctx); await wejdz(q, '/jaskinia/#przeglad'); const e1 = await okna(q); ok('E druga karta ma sam jego układ', ile(e1) === U0.length && !zLinku(e1).length, e1.map(x => x.typ).join(', '));
  await q.evaluate(() => { const id = Object.entries(window.__JASK.L.wins).find(([, w]) => w.type === 'puls')[0]; document.querySelector(`section.win[data-id="${id}"] .b-x`).click(); }); await q.waitForTimeout(1500); let slowa = ''; for (let i = 0; i < 10; i++) { slowa += await toasty(p) + await toasty(q); await p.waitForTimeout(300); }
  const e2 = await okna(p), e3 = await okna(q); ok('E zamknięte w drugiej karcie znika i w pierwszej, a okno z linku stoi', !e2.some(x => x.typ === 'puls') && zLinku(e2).length === 1 && !e3.some(x => x.typ === 'puls') && !zLinku(e3).length, JSON.stringify([e2.map(x => x.typ), e3.map(x => x.typ)])); ok('E bez słowa o dwóch kartach', !/dwóch kartach/.test(slowa), slowa.slice(0, 200) || 'cicho');
  await q.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await q.waitForTimeout(1500);
  const wDomu = await q.evaluate(async () => { const r = await (await fetch('/api/srodowisko/spis?rodzaj=stan-jaskini/1')).json(), s = (r.rzeczy || [])[0]; const c = s && (s.cechy.stan.spaces || []).find(x => x.id === 'przeglad'); return c ? Object.values(c.L.wins).map(w => w.type + (w.link ? ' z linku' : '')) : null; }); ok('E dom nie zna okna z linku', !!wDomu && wDomu.length === U0.length - 1 && !wDomu.some(x => /linku/.test(x)), JSON.stringify(wDomu)); await q.close();

  const id = zLinku(await okna(p))[0].id, h = await p.locator(`section.win[data-id="${id}"] .whead`).boundingBox(); await p.mouse.move(h.x + h.width * 0.55, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(h.x + h.width * 0.55 - 90, h.y + h.height / 2 + 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  await p.evaluate(x => { location.hash = '#rzecz~' + x; }, prace[2]); await stoi(p, 'trzecia'); const g1 = zLinku(await okna(p)); await p.waitForTimeout(600); const r = await strona(ctx); await wejdz(r, '/jaskinia/#przeglad'); await r.waitForTimeout(2500); const g2 = zLinku(await okna(r)); await p.screenshot({ path: OUT + '/linki-2.png' });
  ok('G przesunięte ręką zostaje obok następnego i wchodzi do układu, a następne nie', g1.length === 2 && g1.some(x => x.id === id) && g2.length === 1 && g2[0].id === id, JSON.stringify([g1, g2])); await r.close();
  await p.close();

  { const n = await strona(ctx); await wejdz(n, '/rzecz/' + slowo); await n.waitForTimeout(2500); const l0 = await okna(n), roz = l0.find(x => x.typ === 'rozmowa'); const link = n.locator(`section.win[data-id="${roz && roz.id}"] a.jk-a`).first(); const jest = await link.count(); if (jest) await link.click(); await stoi(n, 'pierwsza'); const l1 = await okna(n); await n.screenshot({ path: OUT + '/linki-3.png' });
    ok('H link kliknięty w rozmowie: rozmowa zostaje, praca staje obok', !!roz && jest && l1.some(x => x.id === roz.id) && zLinku(l1).some(x => ktora(x) === 'pierwsza'), JSON.stringify([roz, l1.map(x => x.typ + ' ' + x.nazwa)])); await n.close(); }
  await ctx.close();

  // drzwi domu odpowiadają później niż rzecz: jego praca i tak otwiera się do pracy, nie do oglądania
  { const vc = await przegladarka(), v = await strona(vc); await v.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await wejdz(v, '/rzecz/' + prace[0]); await stoi(v, 'pierwsza'); await v.route('**/api/drzwi/stan', async (q) => { await new Promise((f) => setTimeout(f, 3500)); await q.continue(); }); await v.goto(BAZA + '/rzecz/' + prace[3], { waitUntil: 'load' }); await v.waitForFunction(() => window.__JASK && window.__JASK.miejsceJa !== null, null, { timeout: 20000 }); await stoi(v, 'czwarta'); const o = await v.evaluate((id) => { const L = window.__JASK.L, w = Object.values(L.wins).find((x) => (x.st || {}).zywaDom === id || ((x.st || {}).praca || {}).id === id); return w ? { oglad: !!w.st.oglad, zywa: w.st.zywaDom === id, max: !!L.max } : null; }, prace[3]); ok('D2 drugi link w tej samej karcie, a drzwi spóźnione o 3,5 s: jego praca otwiera się do pracy, nie do oglądania', o && o.zywa && !o.oglad, JSON.stringify(o)); await vc.close(); }
  { const c = await przegladarka({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), t = await strona(c); await t.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await wejdz(t, '/jaskinia/#przeglad'); const t0 = await okna(t); const drzewo = () => t.evaluate(() => { const s = JSON.parse(localStorage.getItem('jaskinia:v3')).spaces.find(x => x.id === 'przeglad'); return JSON.stringify([s.L.tree, s.L.floats]); }), d0 = await drzewo();
    await wejdz(t, '/rzecz/' + prace[3]); await stoi(t, 'czwarta'); await t.waitForTimeout(900); const t1 = await okna(t), widac = await t.evaluate(() => [...document.querySelectorAll('section.win')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 200 && r.height > 200 && getComputedStyle(e).visibility !== 'hidden'; }).map(e => e.querySelector('.whead')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 40)).join(' | ')); await t.screenshot({ path: OUT + '/linki-telefon.png' });
    ok('T telefon pokazuje rzecz z linku, a zapisany układ stoi nietknięty', ile(t1) === ile(t0) + 1 && zLinku(t1).some(x => ktora(x) === 'czwarta') && /Latarni/.test(widac) && await drzewo() === d0, `${widac}; okien ${ile(t0)} → ${ile(t1)}`);
    await wejdz(t, '/rzecz/' + prace[2]); await stoi(t, 'trzecia'); const t2 = await okna(t); ok('T drugi link na telefonie też nie dokłada okna', ile(t2) === ile(t0) + 1 && zLinku(t2).filter(x => x.id !== id).map(ktora).join() === 'trzecia', JSON.stringify(zLinku(t2))); await c.close(); }
  ok('Z bez błędów strony', !bledy.length, bledy.slice(0, 3).join(' | '));
  console.log(`${wyn.filter(Boolean).length}/${wyn.length}`); await b.close(); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(String(e && e.stack || e).slice(0, 900)); process.exit(1); });
