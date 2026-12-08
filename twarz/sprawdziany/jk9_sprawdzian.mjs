// Jaskinia 9 checks: a tool an agent puts in the Miejsce reaches this Jaskinia by itself (his words of 13 Nov: "the
// route of a tool into the official Jaskinia does not exist"; the shared memory of the agents,
// rundy/2026-12-08-przeniesienie-starej.md, § 5.2). Opus (chat), 8 Dec 2026.
// The Miejsce is faked with page.route: the list of guests (gosc/1), a guest's code served with the sandbox policy the
// real one sends, and the reads a guest asks for. The window host is the real module of the new Jaskinia, copied next
// to the page by tools/twarz-sprawdziany.sh.
//   the guests show in "Co ma tu być?", in the small window's menu and in the Przyrząd picker
//   one click runs a guest in the window, in a sandbox, and the window host answers its questions (contract okno/2)
//   a guest reads, never writes; it dresses in the theme in use; every read is paid from a budget per page load
//   a new version an agent places reaches an open window by itself; a guest taken down says so
// node tools/jk9_test.mjs [shotdir]   (served over http, like the other tests)
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const shots = process.argv[2] || path.join(root, 'shots/jk9');
fs.mkdirSync(shots, { recursive: true });
// the page as the moved face gets it: data that came through the Miejsce carry estate.zrodla (dane-starej.mjs), and only
// such a page asks the Miejsce for guests
const body = fs.readFileSync(path.join(root, 'dist/jaskinia.html'), 'utf8').replace('"estate":{', '"estate":{"zrodla":{"plik":null,"miejsce":null,"repo_z_miejsca":0,"repo_z_nowszymi_commitami":0},');
const skel = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui,sans-serif}[hidden]{display:none!important}</style></head><body>${body}</body></html>`;
fs.writeFileSync(path.join(root, 'dist/_jk9_test.html'), skel);
const hostOk = fs.existsSync(path.join(root, 'dist/gospodarz-okna.mjs'));
const SRV = await serve(path.join(root, 'dist'));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce' });
// as on its own address (the moved face is hosted), so a window may run another page (jk5 does the same)
await ctx.addInitScript(() => { window.__JASK_PLACE = 'web'; try { localStorage.setItem('jaskinia:hint', '1'); } catch { /* fine */ } });
const page = await ctx.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|net::|Content-Security-Policy/.test(m.text())) errs.push(m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log('PASS', name, extra); } else { fail++; console.log('FAIL', name, extra); } };
const J = (fn, a) => page.evaluate(fn, a);
const wait = ms => page.waitForTimeout(ms);
const shot = n => page.screenshot({ path: path.join(shots, n + '.png') });

/* ---------- the fake Miejsce ---------- */
const GA = 'a'.repeat(26), GB = 'b'.repeat(26);
const KA = 'a'.repeat(64), KA2 = 'd'.repeat(64), KB = 'b'.repeat(64);
const guest = (id, tytul, kod, opis, umowa, kiedy) => ({ id, rodzaj: 'gosc/1', obszar: null, tytul, wersja: 1, cechy: { nazwa: tytul, opis, kod, umowa },
  utworzyl: 'agent-probny', zmienil: 'agent-probny', utworzono: kiedy, zmieniono: kiedy });
let list = [guest(GB, 'Pisarz', KB, 'Gość, który chciałby pisać.', 'okno/3', '2026-12-01T10:00:00Z'), guest(GA, 'Lista próbna', KA, 'Czyta spis i mówi, ile w nim rzeczy.', 'okno/2', '2026-12-05T10:00:00Z')];
const SPIS_COST = 9000, BUDGET = 30000;
const served = { list: 0, spis: [], gosc: [] };
const CSP = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'";
const GUEST = name => `<!doctype html><meta charset="utf-8"><title>${name}</title><body><h1>${name}</h1><p id="stan">czekam</p><p id="ja"></p><p id="ruch"></p><p id="granice"></p><script>
const g = parent; let n = 0; const czeka = new Map();
const powiedz = m => g.postMessage({ jaskinia: 1, ...m }, '*');
const zapytaj = (type, more) => new Promise((tak, nie) => { const id = 'q' + (++n); czeka.set(id, { tak, nie }); powiedz({ type, id, ...more }); setTimeout(() => { if (czeka.delete(id)) nie(new Error('cisza')); }, 4000); });
addEventListener('message', e => { const m = e.data; if (!m || m.jaskinia !== 1) return;
  if (m.type === 'hi') { document.body.dataset.hi = JSON.stringify(m); powiedz({ type: 'hello', name: ${JSON.stringify(name)}, version: '2', wants: ['rzeczy'] }); pokaz(); }
  else if (m.type === 'result') { const c = czeka.get(m.id); if (c) { czeka.delete(m.id); if (m.ok) c.tak(m.data); else c.nie(new Error(m.error)); } }
  else if (m.type === 'look') { document.body.dataset.look = JSON.stringify(m); if (m.kolory && m.kolory.tlo) document.body.style.background = m.kolory.tlo; } });
async function pokaz() {
  try { const d = await zapytaj('read', { what: 'spis' }); document.getElementById('stan').textContent = d.rzeczy.length + ' rzeczy'; powiedz({ type: 'state', text: d.rzeczy.length + ' rzeczy w spisie' }); }
  catch (err) { document.getElementById('stan').textContent = 'odmowa: ' + err.message; powiedz({ type: 'state', text: 'odmowa czytania' }); }
  try { const j = await zapytaj('read', { what: 'ja' }); document.getElementById('ja').textContent = 'ja: ' + (j.gosc && j.gosc.nazwa) + ', pisze: ' + j.pisze; } catch (err) { document.getElementById('ja').textContent = 'ja: ' + err.message; }
  try { await zapytaj('move', { move: { co: 'poloz', rodzaj: 'slowo', cechy: { tekst: 'x' } } }); document.getElementById('ruch').textContent = 'ruch: przeszedł'; } catch (err) { document.getElementById('ruch').textContent = 'ruch: ' + err.message; }
  let s = 'pamięć: ', p = 'strona: ';
  try { s += typeof localStorage.length; } catch { s += 'zablokowana'; }
  try { p += String(parent.document.title); } catch { p += 'zablokowana'; }
  document.getElementById('granice').textContent = s + '; ' + p;
}
powiedz({ type: 'hello', name: ${JSON.stringify(name)}, version: '2' });
</script>`;
await ctx.route(u => /^\/(api\/srodowisko\/|gosc\/)/.test(u.pathname), async (route, req) => {
  const u = new URL(req.url());
  if (req.method() !== 'GET') return route.fulfill({ status: 405, body: 'tylko GET' });
  if (u.pathname.startsWith('/gosc/')) {
    const kod = u.pathname.slice(6), g = list.find(x => x.cechy.kod === kod);
    served.gosc.push(kod);
    if (!g) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Nie ma takiego kodu gościa.' });
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, 'x-koszt': 'wiersze-czytane=125; wiersze-zapisane=0' }, body: GUEST(g.tytul) });
  }
  if (u.pathname === '/api/srodowisko/spis' && u.searchParams.get('rodzaj') === 'gosc/1') {
    served.list++;
    return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'x-koszt': 'wiersze-czytane=15; wiersze-zapisane=0' }, body: JSON.stringify({ ok: true, rzeczy: list, razem: list.length }) });
  }
  if (u.pathname === '/api/srodowisko/spis') {
    served.spis.push(req.headers()['x-gosc'] || null);
    const rzeczy = [{ id: 'r1', rodzaj: 'repo/1', tytul: 'jeden' }, { id: 'r2', rodzaj: 'repo/1', tytul: 'dwa' }, { id: 'r3', rodzaj: 'slowo', tytul: 'trzy' }];
    return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'x-koszt': `wiersze-czytane=${SPIS_COST}; wiersze-zapisane=0` }, body: JSON.stringify({ ok: true, rzeczy, razem: 3, pokazane: 3, pominiete: 0, wszystko: true, akt: 7 }) });
  }
  return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ ok: false, blad: 'nie ma takiej trasy w próbnym Miejscu' }) });
});
const guestFrame = () => page.frames().find(f => /\/gosc\//.test(f.url()));
const inGuest = async fn => { const f = guestFrame(); return f ? f.evaluate(fn).catch(e => 'błąd: ' + e.message) : 'brak ramki'; };

await page.goto(SRV.base + '/_jk9_test.html');
await wait(900); await J(() => document.fonts.ready); await wait(200);
ok(hostOk, 'the window host of the new Jaskinia lies next to the page (copied by the harness)');
ok(await J(() => !!(document.getElementById('lib-data')?.textContent || '').includes('"zrodla"')), 'the page carries the mark of data from the Miejsce');

/* ================= the guests show where windows are chosen ================= */
const big = await J(() => __JASK.openWinOfType('wybor', { free: true, w: 0.72, h: 0.8 }));
await page.waitForSelector(`.win[data-id="${big}"] .ch-guests:not([hidden]) .ch-tile`, { timeout: 8000 }).catch(() => {});
const tiles = await J(id => [...document.querySelectorAll(`.win[data-id="${id}"] .ch-guests .ch-tile`)].map(b => ({ id: b.dataset.gosc, text: b.innerText.replace(/\s+/g, ' '), tip: b.title })), big);
ok(await J(id => document.querySelector(`.win[data-id="${id}"] .ch-guests h4`)?.textContent, big) === 'Narzędzia od agentów', 'an empty window has a section "Narzędzia od agentów"');
ok(tiles.length === 2 && tiles[0].id === GA && tiles[1].id === GB, 'its tiles are the guests of the Miejsce, the newest first', JSON.stringify(tiles.map(t0 => t0.id.slice(0, 3))));
ok(/Czyta spis/.test(tiles[0]?.text || '') && /agent-probny/.test(tiles[0]?.tip || ''), 'a tile says what the tool does and who put it there', JSON.stringify(tiles[0]));
ok(served.list === 1, 'the list of guests was read once', String(served.list));
await shot('01-co-ma-tu-byc');

/* ================= one click runs it; the host answers; it only reads ================= */
await page.click(`.win[data-id="${big}"] .ch-tile[data-gosc="${GA}"]`);
await page.waitForFunction(id => __JASK.live().some(e => e.id === id && e.state && /rzeczy w spisie/.test(e.state.text)), big, { timeout: 10000 }).catch(() => {});
const w1 = await J(id => ({ type: __JASK.L.wins[id].type, st: __JASK.L.wins[id].st }), big);
ok(w1.type === 'przyrzad' && w1.st.url.endsWith('/gosc/' + KA) && w1.st.gosc?.id === GA, 'the window became an instrument holding the guest', JSON.stringify(w1));
const frameAttr = await J(id => { const f = document.querySelector(`.win[data-id="${id}"] .jk-live iframe`); return f && { sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src') }; }, big);
ok(frameAttr?.sandbox === 'allow-scripts allow-pointer-lock', 'the guest runs in the sandbox of the other faces', JSON.stringify(frameAttr));
const json = x => { try { return JSON.parse(x); } catch { return null; } };
const hi = json(await inGuest(() => document.body.dataset.hi || 'null'));
ok(hi && hi.v === 2 && JSON.stringify(hi.umowy) === '["okno/2"]' && (hi.umie || []).includes('look'), 'the guest is greeted with the window contract okno/2', JSON.stringify(hi));
ok(await inGuest(() => document.getElementById('stan').textContent) === '3 rzeczy', 'the guest read the spis through the window host');
ok(served.spis.length === 1 && served.spis[0] === GA, 'the read went to the Miejsce once, marked with the guest (x-gosc)', JSON.stringify(served.spis));
ok(/3 rzeczy w spisie/.test(await J(id => document.querySelector(`.win[data-id="${id}"] .lv-bar`)?.innerText || '', big)), 'what the guest says shows in the strip under it');
ok(await inGuest(() => document.getElementById('ja').textContent) === 'ja: Lista próbna, pisze: false', 'the guest learns who it is and that it does not write here');
const ruch = await inGuest(() => document.getElementById('ruch').textContent);
ok(/^ruch: /.test(ruch) && !/przeszedł|cisza/.test(ruch), 'a write is refused at once, with a reason', ruch);
ok(await inGuest(() => document.getElementById('granice').textContent) === 'pamięć: zablokowana; strona: zablokowana', 'the guest reaches neither storage nor this page');
const look = json(await inGuest(() => document.body.dataset.look || 'null'));
const ground = await J(() => getComputedStyle(document.documentElement).getPropertyValue('--ground-2').trim());
ok(look && look.kolory && look.kolory.tlo === ground && look.kolory.tekst, 'the guest gets the look of the theme in use', JSON.stringify(look && look.kolory));
await shot('02-gosc-w-oknie');
await J(() => __JASK.setPref('theme', 'neon')); await wait(400);
const look2 = json(await inGuest(() => document.body.dataset.look || 'null'));
ok(look2 && look2.kolory.tlo !== look.kolory.tlo && look2.ciemny === true, 'a theme change reaches the guest', JSON.stringify(look2 && look2.kolory.tlo));
await shot('03-neon');
await J(() => __JASK.setPref('theme', 'jaskinia')); await wait(300);
await J(() => __JASK.undo()); await wait(300);
ok(await J(id => __JASK.L.wins[id].type, big) === 'wybor', 'one undo takes the window back to empty');
await J(() => __JASK.redo()); await wait(800);
ok(await J(id => __JASK.L.wins[id].type, big) === 'przyrzad', 'redo brings the guest back');

/* ================= reads are paid from a budget per page load ================= */
for (let i = 0; i < 6 && !/odmowa/.test(await inGuest(() => document.getElementById('stan').textContent)); i++) {
  await J(id => { const f = document.querySelector(`.win[data-id="${id}"] .jk-live iframe`); f.src = f.src; }, big);
  await wait(900);
}
const refused = await inGuest(() => document.getElementById('stan').textContent);
ok(/wierszy bazy/.test(refused), 'past the budget the guest is told why it may not read', refused.slice(0, 120));
ok(served.spis.length * SPIS_COST >= BUDGET && (served.spis.length - 1) * SPIS_COST < BUDGET, 'reads stopped at the first one past the budget', `${served.spis.length} × ${SPIS_COST}`);
ok(await J(() => __JASK.log.some(x => /wierszy bazy od otwarcia strony/.test(x.a || ''))), 'the log says once that reads stopped');

/* ================= the small window's menu and the Przyrząd picker ================= */
const small = await J(() => __JASK.openWinOfType('wybor', { free: true, w: 0.2, h: 0.25 }));
await wait(500);
await page.click(`.win[data-id="${small}"] .ch-pick`);
await wait(300);
const menu = await J(() => [...document.querySelectorAll('.mi-head, .mi .mi-l > span')].map(e => e.textContent));
const at = menu.indexOf('Narzędzia od agentów');
ok(at >= 0 && menu.slice(at + 1).includes('Pisarz'), 'a small empty window has the guests at the end of its menu', JSON.stringify(menu.slice(at)));
await page.locator('.mi', { hasText: 'Pisarz' }).click();
await wait(800);
ok(await J(id => __JASK.L.wins[id].type === 'przyrzad' && __JASK.L.wins[id].st.gosc?.id, small) === GB, 'the menu runs the guest in that window');
await J(id => __JASK.commit('test: puste', L => { L.wins[id].st = {}; }), small); await wait(400);
const chips = await J(id => [...document.querySelectorAll(`.win[data-id="${id}"] .lv-guests .jk-chip`)].map(b => b.dataset.gosc), small);
ok(chips.length === 2, 'the Przyrząd picker lists the guests too', JSON.stringify(chips));
const recent = await J(id => [...document.querySelectorAll(`.win[data-id="${id}"] .lv-pick section`)].find(s => s.querySelector('h4')?.textContent === 'Ostatnio')?.innerText || '', small);
ok(/Lista próbna/.test(recent), '"Ostatnio" remembers a guest that ran', recent.replace(/\s+/g, ' ').slice(0, 80));
await page.locator(`.win[data-id="${small}"] .lv-pick section`, { hasText: 'Ostatnio' }).locator('.jk-chip', { hasText: 'Lista próbna' }).click();
await wait(700);
ok(await J(id => { const f = document.querySelector(`.win[data-id="${id}"] .jk-live iframe`); return !!f && f.getAttribute('sandbox') === 'allow-scripts allow-pointer-lock' && __JASK.L.wins[id].st.gosc?.id; }, small) === GA, 'a guest run again from "Ostatnio" keeps its sandbox and its host');
await J(() => __JASK.persistNow());

/* ================= agents see the route in "Dla agentów" ================= */
const ag = await J(() => __JASK.openWinOfType('agenci', { free: true, w: 0.5, h: 0.8 }));
await wait(1200);
const agText = await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`)?.innerText || '', ag);
ok(/Narzędzia od agentów/.test(agText) && agText.includes('Lista próbna (' + GA) && agText.includes('Pisarz (' + GB) && /\/co-tu-jest, punkt 5d/.test(agText), '"Dla agentów" tells agents the route and lists the tools in the Miejsce', agText.split('Narzędzia od agentów')[1]?.replace(/\s+/g, ' ').slice(0, 160));
await J(id => __JASK.closeW(id), ag); await wait(200);

/* ================= a new version reaches the window; a guest taken down says so ================= */
list = list.map(g => g.id === GA ? { ...g, wersja: 2, cechy: { ...g.cechy, kod: KA2 }, zmieniono: '2026-12-08T09:00:00Z' } : g);
await page.reload(); await wait(1600);
const after = await J(id => ({ url: __JASK.L.wins[id]?.st.url, src: document.querySelector(`.win[data-id="${id}"] .jk-live iframe`)?.getAttribute('src') }), big);
ok(after.url?.endsWith('/gosc/' + KA2) && after.src?.endsWith('/gosc/' + KA2), 'after the agent placed a new version, the open window runs it', JSON.stringify(after).slice(0, 200));
ok(await J(() => __JASK.log.some(x => /nowa wersja z Miejsca/.test(x.a || ''))), 'the log says a new version came');
await page.waitForFunction(id => __JASK.live().some(e => e.id === id && e.state && /rzeczy w spisie/.test(e.state.text)), big, { timeout: 8000 }).catch(() => {});
ok(await inGuest(() => document.getElementById('stan').textContent) === '3 rzeczy', 'the new version reads with a fresh budget after the reload');
list = list.filter(g => g.id !== GA);
await page.reload(); await wait(1600);
const gone = await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`)?.innerText.replace(/\s+/g, ' ') || '', big);
ok(/nie ma już w Miejscu/.test(gone), 'a guest taken down from the Miejsce says so in its window', gone.slice(0, 120));
await shot('04-zdjety');
await page.locator(`.win[data-id="${big}"] button`, { hasText: 'Uruchom tu coś innego' }).click();
await wait(500);
ok(await J(id => !!document.querySelector(`.win[data-id="${id}"] .lv-pick`), big), 'its window offers something else to run');

ok(errs.length === 0, 'no errors on the page', errs.slice(0, 3).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); SRV.close();
process.exit(fail ? 1 : 0);
