// Pulpity zakładek w domu (25 XII 2026, pomocnik Opusa czatu): dwie przeglądarki tego samego właściciela, sześć zakładek z pulpitami po ok. 10 KB,
// odświeżenie, druga widzi to samo, obie ruszają ten sam pulpit, pulpit nie dochodzi, kosz. Dom ani razu nie odmawia. Pulpity są wstrzykiwane w L,
// więc próba nie potrzebuje rdzenia, który je rysuje. node pulpity-w-domu.cjs <adres domu> <folder na zrzuty> [log]; świeży dom; NODE_PATH do Playwrighta.
const { chromium } = require('playwright'), fs = require('fs'); const [BAZA, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
const cicho = (o) => JSON.stringify(o).slice(0, 400);
(async () => {
  const b = await chromium.launch(), bledy = [], odmowy = [], kolizje = [];
  const wejdz = async (kto, wlasciciel = true) => {
    const c = await b.newContext({ viewport: { width: 1600, height: 900 }, colorScheme: 'dark' }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'), localStorage.setItem('jaskinia:stare-zakladki', 'raz|dwa'); } catch { /* bez pamięci */ } });
    await c.route((u) => !u.href.startsWith(BAZA), (r) => r.abort()); const p = await c.newPage(); p.on('pageerror', (e) => bledy.push(kto + ': ' + e.message.slice(0, 200)));
    p.on('response', (r) => { if (r.url().includes('/api/srodowisko/ruch')) { if (r.status() === 409) kolizje.push(kto); else if (r.status() >= 400) odmowy.push(kto + ' ' + r.status()); } });
    if (wlasciciel) await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' });
    await otworz(p); return p;
  };
  const otworz = async (p) => { await p.goto(BAZA + '/jaskinia/#przeglad', { waitUntil: 'load' }); await p.waitForFunction(() => window.__JASK && window.__JASK.store, null, { timeout: 30000 }); await p.waitForTimeout(3500); };
  const odswiez = async (p) => { await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__JASK && window.__JASK.store, null, { timeout: 30000 }); await p.waitForTimeout(3500); };
  const dom = (p) => p.evaluate(async () => { const J = async (u) => (await fetch(u, { cache: 'no-store' })).json(); const s = (await J('/api/srodowisko/spis?rodzaj=stan-jaskini/1')).rzeczy[0], w = (await J('/api/srodowisko/spis?rodzaj=widok/1&ile=100')).rzeczy.filter((r) => r.cechy.uklad && r.cechy.uklad.z === 'zakladka');
    return s ? { stan: s.cechy.stan, bajtow: new TextEncoder().encode(JSON.stringify(s.cechy.stan)).length, obszar: s.obszar, w: w.map((r) => ({ id: r.id, obszar: r.obszar, nazwa: r.cechy.nazwa })) } : null; });
  const pulpity = (p) => p.evaluate(() => Object.fromEntries(window.__JASK.store.spaces.filter((s) => s.L.podloga).map((s) => [s.id, s.L.podloga])));
  const kanon = (v) => (Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v), rowne = (x, y) => JSON.stringify(kanon(x)) === JSON.stringify(kanon(y));
  const czekaj = () => new Promise((f) => setTimeout(f, 11000));
  const rusz = (p, id, co) => p.evaluate(([id, co]) => { const J = window.__JASK; J.setSpace(id); J.commit('próba: pulpit', (L) => { if (co.nowy) { const d = { uklad: { v: 1, miejsca: {}, grupy: [], t: 0 }, regula: { v: 1, dodane: {} } }; for (let i = 0; i < 45; i++) { const k = 'd:' + id.slice(0, 2) + String(i).padStart(4, '0'); d.regula.dodane[k] = { r: 'notatka', tekst: id + ' karteczka ' + i + ' ' + 'ą'.repeat(90) }; d.uklad.miejsca[k] = { x: 10 + i, y: 20 + i, w: 120, h: 80 }; } L.podloga = { v: 1, d }; } else { L.podloga = JSON.parse(JSON.stringify(L.podloga)); L.podloga.d.regula.dodane[co.klucz] = { r: 'notatka', tekst: co.tekst }; L.podloga.d.uklad.miejsca[co.klucz] = { x: 5, y: 5 }; } }); }, [id, co]);

  const a = await wejdz('A');
  await a.evaluate(() => { const J = window.__JASK; J.store.spaces.push({ id: 'uszosta', name: 'Szósta', preset: null, purpose: '', L: { tree: { t: 'w', id: 'wszosta' }, wins: { wszosta: { type: 'wybor', z: 1, pin: null, st: {} } }, floats: [], max: null, focus: null, stats: {} } }); });
  const ids = (await a.evaluate(() => window.__JASK.store.spaces.map((s) => s.id))).slice(0, 6);
  if (!ids.includes('uszosta')) ids[5] = 'uszosta';
  for (const id of ids) await rusz(a, id, { nowy: 1 });
  const wzor = await pulpity(a), wazy = Object.values(wzor).map((x) => JSON.stringify(x).length);
  await czekaj(); let d = await dom(a);
  ok('P1. sześć pulpitów po ok. 10 KB: w domu stoi stan z samymi wskazaniami, mniejszy niż 30 KB', ids.length === 6 && Object.keys(wzor).length === 6 && d && d.bajtow < 30000 && ids.every((id) => { const s = d.stan.spaces.find((x) => x.id === id); return s && s.L.podloga && s.L.podloga.w && !s.L.podloga.d && !s.L.podloga.czeka; }), cicho([wazy, d && d.bajtow]));
  ok('P2. każdy pulpit to osobna prywatna rzecz, w tym samym obszarze co stan', d.w.length === 6 && d.w.every((w) => w.obszar === d.obszar && d.obszar), cicho(d.w.slice(0, 2)));
  const g = await wejdz('gość', false), gw = await g.evaluate(async (id) => { const r = await fetch('/api/srodowisko/rzecz?id=' + id); const s = await (await fetch('/api/srodowisko/spis?rodzaj=widok/1&ile=100')).json(); return { s: r.status, ile: s.rzeczy.filter((x) => x.cechy.uklad && x.cechy.uklad.z === 'zakladka').length }; }, d.w[0].id);
  ok('P3. gość nie widzi żadnego z nich', gw.s === 404 && gw.ile === 0, cicho(gw)); await g.context().close();

  await odswiez(a); ok('P4. po odświeżeniu pulpity są te same', rowne(await pulpity(a), wzor));
  const t = await wejdz('B'); await t.waitForTimeout(2000); const uB = await pulpity(t);
  ok('P5. druga przeglądarka właściciela widzi to samo', rowne(uB, wzor), cicho([Object.keys(uB), Object.values(uB).map((x) => Object.keys(x))]));
  await t.screenshot({ path: OUT + '/1-druga.png' });

  await rusz(a, 'granie', { klucz: 'd:zkompa', tekst: 'z komputera' }); await rusz(t, 'granie', { klucz: 'd:ztelef', tekst: 'z telefonu' });
  await czekaj(); await czekaj(); await odswiez(a); await a.waitForTimeout(2000); await odswiez(t);
  const ga = (await pulpity(a)).granie, gb = (await pulpity(t)).granie, maja = (x) => !!(x && x.d && x.d.regula.dodane['d:zkompa'] && x.d.regula.dodane['d:ztelef']);
  ok('P6. obie ruszyły ten sam pulpit: obie rzeczy są w obu przeglądarkach', maja(ga) && maja(gb), cicho([ga && Object.keys(ga.d.regula.dodane).slice(-3), gb && Object.keys(gb.d.regula.dodane).slice(-3), kolizje]));

  // ta sama karteczka zmieniona inaczej po obu stronach
  await rusz(a, 'sciana', { klucz: 'd:wspol', tekst: 'wersja komputera' }); await rusz(t, 'sciana', { klucz: 'd:wspol', tekst: 'wersja telefonu' });
  await czekaj(); await czekaj(); await odswiez(a); await a.waitForTimeout(2000);
  const spor = await t.evaluate(() => ({ tu: window.__JASK.store.spaces.find((s) => s.id === 'sciana').L.podloga.d.regula.dodane['d:wspol'].tekst, obok: window.__JASK.store.saved.filter((x) => /z drugiego urządzenia/.test(x.name)).map((x) => [x.name, x.data.L.podloga.d.regula.dodane['d:wspol'].tekst]) }));
  const spor2 = await a.evaluate(() => ({ tu: window.__JASK.store.spaces.find((s) => s.id === 'sciana').L.podloga.d.regula.dodane['d:wspol'].tekst, obok: window.__JASK.store.saved.filter((x) => /z drugiego urządzenia/.test(x.name)).map((x) => [x.name, x.data.L.podloga.d.regula.dodane['d:wspol'].tekst]) }));
  const obaTeksty = new Set([spor.tu, ...spor.obok.map((x) => x[1])]);
  ok('P7. ta sama rzecz zmieniona po obu stronach: jedna stoi, druga czeka w zapisanych układach z nazwą i godziną', obaTeksty.has('wersja komputera') && obaTeksty.has('wersja telefonu') && spor.obok.length === 1 && /\d\d:\d\d/.test(spor.obok[0][0]) && spor2.tu === spor.tu && spor2.obok.length === 1, cicho([spor, spor2]));

  // pulpit nie dochodzi: dom odmawia zapisu rzeczy widok/1
  const psuj = (r) => (String(r.request().postData() || '').includes('"rodzaj":"widok/1"') ? r.abort() : r.continue());
  await a.route('**/api/srodowisko/ruch', psuj);
  await rusz(a, 'projekt', { klucz: 'd:bezsi', tekst: 'napisane bez drogi' }); await czekaj(); d = await dom(a);
  const pp = d.stan.spaces.find((s) => s.id === 'projekt').L.podloga;
  ok('P8. pulpit nie doszedł: stan stoi ze starym wskazaniem i znakiem, że treść czeka', pp.czeka === 1 && !!pp.w && !pp.d, cicho(pp));
  await odswiez(a); const po = (await pulpity(a)).projekt;
  ok('P9. odświeżenie nie cofa tego, co napisał', !!(po.d && po.d.regula.dodane['d:bezsi']), cicho(po.d && Object.keys(po.d.regula.dodane).slice(-2)));
  await a.unroute('**/api/srodowisko/ruch', psuj); await odswiez(a); await czekaj(); d = await dom(a); await odswiez(t); await t.waitForTimeout(2000);
  const dosz = (await pulpity(t)).projekt;
  ok('P10. gdy droga wraca, treść dochodzi i druga przeglądarka ją ma', !d.stan.spaces.find((s) => s.id === 'projekt').L.podloga.czeka && !!(dosz.d && dosz.d.regula.dodane['d:bezsi']), cicho(dosz.d && Object.keys(dosz.d.regula.dodane).slice(-2)));

  // zapisany układ i zakładka w koszu niosą pulpit na drugie urządzenie
  const przed = (await pulpity(a)).statystyki;
  await a.evaluate(() => { window.__JASK.setSpace('przeglad'); window.__JASK.deleteSpace('statystyki'); }); await czekaj(); d = await dom(a);
  await odswiez(t); await t.waitForTimeout(2000);
  const kosz = await t.evaluate(() => ({ jest: window.__JASK.store.spaces.some((s) => s.id === 'statystyki'), k: window.__JASK.store.trash.filter((x) => x.data && x.data.sp).map((x) => x.data.sp.L.podloga) }));
  ok('P11. usunięta zakładka leży w koszu drugiej przeglądarki z całym pulpitem, a w domu w koszu jest wskazanie', !kosz.jest && kosz.k.length === 1 && rowne(kosz.k[0], przed) && d.stan.trash.every((x) => !x.data.sp || !x.data.sp.L.podloga.d), cicho([kosz.jest, kosz.k.length, d.bajtow]));
  await t.evaluate(() => window.__JASK.restoreTrash(window.__JASK.store.trash.find((x) => x.data && x.data.sp).id)); await t.waitForTimeout(1500);
  const wrocil = (await pulpity(t)).statystyki;
  ok('P12. przywrócona z kosza ma ten sam pulpit', rowne(wrocil, przed));
  // gość zrobił sobie pulpit na zakładce, a potem wszedł jako właściciel: pierwsze spotkanie z domem
  const c = await wejdz('C', false); await rusz(c, 'sciana', { nowy: 1 }); await c.evaluate(() => window.__JASK.persistNow()); await c.waitForTimeout(500);
  await c.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await otworz(c); await c.waitForTimeout(2500);
  const s1 = await c.evaluate(() => ({ stoi: Object.values(window.__JASK.store.spaces.find((s) => s.id === 'sciana').L.podloga.d.regula.dodane).some((x) => /wersja/.test(x.tekst)), obok: window.__JASK.store.saved.filter((x) => x.data.L && x.data.L.podloga && x.data.L.podloga.d && !x.data.L.podloga.d.regula.dodane['d:wspol']).length }));
  ok('P14. przy pierwszym wejściu stoi pulpit z domu, a ten z przeglądarki gościa czeka w zapisanych układach', s1.stoi && s1.obok === 1, cicho(s1));

  d = await dom(t);
  ok('P13. dom ani razu nie odmówił i nie było błędów na stronie', !odmowy.length && !bledy.length, cicho([odmowy, bledy, 'kolizje scalone: ' + kolizje.length, 'stan w domu B: ' + d.bajtow, 'rzeczy pulpitów: ' + d.w.length]));
  await b.close(); console.log(tak + '/' + razem); process.exit(tak === razem ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
