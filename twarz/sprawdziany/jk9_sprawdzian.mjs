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
// the owner's door answers its status to everyone; only to him does it say how many devices open it (worker/drzwi-http.mjs)
let door = false;
await ctx.route(u => u.pathname === '/api/drzwi/stan', route => route.fulfill({ status: 200, contentType: 'application/json',
  body: JSON.stringify({ ok: true, sekret_sesji_ustawiony: true, wejscie_dotknieciem: true, ...(door ? { poswiadczen: 1 } : {}) }) }));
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
const tiles = await J(id => [...document.querySelectorAll(`.win[data-id="${id}"] .ch-guests .ch-tile[data-gosc]`)].map(b => ({ id: b.dataset.gosc, text: b.innerText.replace(/\s+/g, ' '), tip: b.title })), big);
ok(await J(id => document.querySelector(`.win[data-id="${id}"] .ch-guests h4`)?.textContent, big) === 'Tworzenie', 'an empty window has a section "Tworzenie" with the workshop and the tools');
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
const at = menu.indexOf('Warsztat');
ok(at >= 0 && menu.slice(at + 1, at + 4).includes('Pisarz'), 'a small empty window has the tools at the top of its menu, right after the workshop', JSON.stringify(menu.slice(at)));
await page.locator('.mi', { hasText: 'Pisarz' }).click();
await wait(800);
ok(await J(id => __JASK.L.wins[id].type === 'przyrzad' && __JASK.L.wins[id].st.gosc?.id, small) === GB, 'the menu runs the guest in that window');
await J(id => __JASK.commit('test: puste', L => { L.wins[id].st = {}; }), small); await wait(400);
const chips = await J(id => [...document.querySelectorAll(`.win[data-id="${id}"] .lv-guests .ch-tile`)].map(b => ({ id: b.dataset.gosc, opis: b.innerText.includes('Czyta spis') || b.innerText.includes('chciałby pisać') })), small);
ok(chips.length === 2 && chips.every(x => x.opis), 'the Przyrząd picker lists the guests too, each with what it does', JSON.stringify(chips));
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
ok(/Narzędzia od agentów/.test(agText) && agText.includes('Lista próbna (' + GA) && agText.includes('Pisarz (' + GB) && agText.includes(SRV.base + '/co-tu-jest, punkt 5d') && agText.includes(SRV.base + '/umowa-okna'), '"Dla agentów" tells agents the route with full addresses and lists the tools in the Miejsce', agText.split('Narzędzia od agentów')[1]?.replace(/\s+/g, ' ').slice(0, 160));
await J(id => __JASK.closeW(id), ag); await wait(200);

/* ================= any window's menu starts with the workshop and the tools (16 Dec 2026) ================= */
const sp = await J(() => __JASK.openWinOfType('spis', { free: true, w: 0.4, h: 0.5 }));
await wait(500);
await page.click(`.win[data-id="${sp}"] .wtype`); await wait(300);
const menu2 = await J(() => [...document.querySelectorAll('.mi-head, .mi .mi-l > span')].map(e => e.textContent));
const at2 = menu2.indexOf('Warsztat');
ok(at2 >= 0 && menu2.slice(at2 + 1, at2 + 4).includes('Lista próbna'), 'a window that shows something has the tools at the top of its own menu', JSON.stringify(menu2.slice(at2, at2 + 3)));
await page.locator('.mi', { hasText: 'Lista próbna' }).click(); await wait(900);
ok(await J(id => __JASK.L.wins[id].type === 'przyrzad' && __JASK.L.wins[id].st.gosc?.id, sp) === GA, 'choosing one there runs it in that window');
await J(() => __JASK.undo()); await wait(300);
ok(await J(id => __JASK.L.wins[id].type, sp) === 'spis', 'one undo gives the window back what it showed');
await J(id => __JASK.closeW(id), sp); await wait(200);

/* ================= a new version: in a running window the strip offers it, at the next drawing it is there ================= */
list = list.map(g => g.id === GA ? { ...g, wersja: 2, cechy: { ...g.cechy, kod: KA2 }, zmieniono: '2026-12-08T09:00:00Z' } : g);
const srcBefore = await J(id => document.querySelector(`.win[data-id="${id}"] .jk-live iframe`)?.getAttribute('src'), big);
await J(() => __JASK.readGuests(true)); await wait(500);
const strip = await J(id => { const n = document.querySelector(`.win[data-id="${id}"] .lv-newer`); return n && !n.hidden ? n.innerText : ''; }, big);
ok(/nowa wersja/.test(strip) && await J(id => document.querySelector(`.win[data-id="${id}"] .jk-live iframe`)?.getAttribute('src'), big) === srcBefore, 'a running guest is not reloaded under the hand: the strip offers the new version', strip);
await page.locator(`.win[data-id="${big}"] .lv-upd`).click(); await wait(900);
ok((await J(id => document.querySelector(`.win[data-id="${id}"] .jk-live iframe`)?.getAttribute('src'), big) || '').endsWith('/gosc/' + KA2), 'one click on it runs the new version');
await shot('04-nowa-wersja');
await J(() => __JASK.persistNow());
list = list.map(g => g.id === GA ? { ...g, wersja: 3, cechy: { ...g.cechy, kod: KA }, zmieniono: '2026-12-08T09:30:00Z' } : g);
await page.reload(); await wait(1600);
const after = await J(id => ({ url: __JASK.L.wins[id]?.st.url, src: document.querySelector(`.win[data-id="${id}"] .jk-live iframe`)?.getAttribute('src') }), big);
ok(after.url?.endsWith('/gosc/' + KA) && after.src?.endsWith('/gosc/' + KA), 'drawn again after a reload, the window runs the newest version by itself', JSON.stringify(after).slice(0, 200));
ok(await J(() => __JASK.log.some(x => /nowa wersja z Miejsca/.test(x.a || ''))), 'the log says a new version came');
await page.waitForFunction(id => __JASK.live().some(e => e.id === id && e.state && /rzeczy w spisie/.test(e.state.text)), big, { timeout: 8000 }).catch(() => {});
ok(await inGuest(() => document.getElementById('stan').textContent) === '3 rzeczy', 'the new version reads with a fresh budget after the reload');
list = list.filter(g => g.id !== GA);
await J(() => __JASK.readGuests(true)); await wait(500);
ok(/zdjął/.test(await J(id => document.querySelector(`.win[data-id="${id}"] .lv-newer`)?.innerText || '', big)), 'a running guest taken down says so in its strip');
await J(() => __JASK.persistNow());
await page.reload(); await wait(1600);
const gone = await J(id => document.querySelector(`.win[data-id="${id}"] .wbody`)?.innerText.replace(/\s+/g, ' ') || '', big);
ok(/nie ma już w Miejscu/.test(gone), 'drawn again, a guest taken down from the Miejsce says so in its window', gone.slice(0, 120));
await shot('05-zdjety');
await page.locator(`.win[data-id="${big}"] button`, { hasText: 'Uruchom tu coś innego' }).click();
await wait(500);
ok(await J(id => !!document.querySelector(`.win[data-id="${id}"] .lv-pick`), big), 'its window offers something else to run');

/* ================= a guest with its own address, then twenty reads at once ================= */
const GF = 'f'.repeat(26), KF = 'f'.repeat(64), GD = 'e'.repeat(26);
const FLOOD = `<!doctype html><meta charset="utf-8"><title>Zalewacz</title><body><p id="wynik">czekam</p><script>
let n = 0; const czeka = new Map();
const zapytaj = more => new Promise((tak, nie) => { const id = 'z' + (++n); czeka.set(id, { tak, nie }); parent.postMessage({ jaskinia: 1, type: 'read', id, ...more }, '*'); });
addEventListener('message', e => { const m = e.data; if (!m || m.jaskinia !== 1) return;
  if (m.type === 'result') { const c = czeka.get(m.id); if (c) { czeka.delete(m.id); if (m.ok) c.tak(m.data); else c.nie(new Error(m.error)); } }
  else if (m.type === 'hi') Promise.allSettled(Array.from({ length: 20 }, () => zapytaj({ what: 'spis' }))).then(w => { document.getElementById('wynik').textContent = 'ok ' + w.filter(x => x.status === 'fulfilled').length + ', odmowa ' + w.filter(x => x.status === 'rejected').length; }); });
</script>`;
list = [guest(GF, 'Zalewacz', KF, 'Pyta o spis 20 razy naraz.', 'okno/2', '2026-12-08T10:00:00Z'), guest(GD, 'Z adresem', null, 'Żyje pod własnym adresem.', 'okno/2', '2026-12-08T10:05:00Z')];
list[1].cechy = { nazwa: 'Z adresem', opis: 'Żyje pod własnym adresem.', adres: 'https://gosc.test/narzedzie', umowa: 'okno/2' };
const elsewhere = [];
await ctx.route('https://gosc.test/**', (route, req) => { const u = new URL(req.url()); if (u.pathname === '/narzedzie') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: GUEST('Z adresem') }); elsewhere.push(u.pathname); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rzeczy: [1, 2, 3, 4, 5, 6, 7] }) }); });
// the newest route wins in Playwright, so this one now answers for the Miejsce
await ctx.route(u => /^\/(api\/srodowisko\/|gosc\/)/.test(u.pathname) && u.hostname === '127.0.0.1', async (route, req) => {
  const u = new URL(req.url());
  if (u.pathname === '/gosc/' + KF) { served.gosc.push(KF); return route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP }, body: FLOOD }); }
  if (u.pathname === '/api/srodowisko/spis' && u.searchParams.get('rodzaj') === 'gosc/1') { served.list++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, rzeczy: list }) }); }
  if (u.pathname === '/api/srodowisko/spis') { served.spis.push(req.headers()['x-gosc'] || null); return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'x-koszt': `wiersze-czytane=${SPIS_COST}; wiersze-zapisane=0` }, body: JSON.stringify({ ok: true, rzeczy: [{ id: 'r1' }, { id: 'r2' }, { id: 'r3' }], razem: 3 }) }); }
  return route.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false}' });
});
await page.reload(); await wait(1200);
/* ================= a guest with its own address: sandboxed, and it reads this Miejsce, not its own server ================= */
const aw = await J(() => __JASK.openWinOfType('wybor', { free: true, w: 0.6, h: 0.6 }));
await page.waitForSelector(`.win[data-id="${aw}"] .ch-tile[data-gosc="${GD}"]`, { timeout: 8000 }).catch(() => {});
await page.click(`.win[data-id="${aw}"] .ch-tile[data-gosc="${GD}"]`);
await wait(1500);
const aFrame = await J(id => { const f = document.querySelector(`.win[data-id="${id}"] .jk-live iframe`); return f && { sandbox: f.getAttribute('sandbox'), src: f.src }; }, aw);
ok(aFrame?.sandbox === 'allow-scripts allow-pointer-lock' && aFrame.src === 'https://gosc.test/narzedzie', 'a guest with its own address runs in the same sandbox', JSON.stringify(aFrame));
const aState = await (async () => { const f = page.frames().find(x => x.url() === 'https://gosc.test/narzedzie'); return f ? f.evaluate(() => document.getElementById('stan').textContent) : 'brak ramki'; })();
ok(elsewhere.length === 0, 'its reads never go to its own server', JSON.stringify(elsewhere));
ok(aState === '3 rzeczy' && served.spis[served.spis.length - 1] === GD, 'its reads go to this Miejsce, marked with the guest', aState.slice(0, 100));

const spis0 = served.spis.length;
const fw = await J(() => __JASK.openWinOfType('wybor', { free: true, w: 0.6, h: 0.6 }));
await page.waitForSelector(`.win[data-id="${fw}"] .ch-tile[data-gosc="${GF}"]`, { timeout: 8000 }).catch(() => {});
await page.click(`.win[data-id="${fw}"] .ch-tile[data-gosc="${GF}"]`);
await page.waitForFunction(() => { const f = [...document.querySelectorAll('.jk-live iframe')].find(x => /\/gosc\/f{64}/.test(x.src)); return !!f; }, null, { timeout: 8000 }).catch(() => {});
await wait(2500);
const flood = await (async () => { const f = page.frames().find(x => /\/gosc\/f{64}/.test(x.url())); return f ? f.evaluate(() => document.getElementById('wynik').textContent) : 'brak ramki'; })();
const floodReads = served.spis.length - spis0;
// one read of the address guest was paid before (SPIS_COST); reads stop at the first one past the budget
ok(SPIS_COST + floodReads * SPIS_COST >= BUDGET && SPIS_COST + (floodReads - 1) * SPIS_COST < BUDGET, 'twenty reads at once: only those the budget allows reach the Miejsce', `${floodReads} reads, guest: ${flood}`);
ok(flood === `ok ${floodReads}, odmowa ${20 - floodReads}`, 'the guest gets an answer to every read: data or a refusal', flood);

/* ================= more guests than tiles; an address no window should run ================= */
list = Array.from({ length: 11 }, (_, i) => guest(String.fromCharCode(103 + i).repeat(26), 'Narzędzie ' + (i + 1), String.fromCharCode(97 + (i % 6)).repeat(64), 'Opis ' + (i + 1), 'okno/2', `2026-12-0${(i % 9) + 1}T10:00:00Z`));
await J(() => __JASK.readGuests(true)); await wait(300);
const mw = await J(() => __JASK.openWinOfType('wybor', { free: true, w: 0.7, h: 0.8 }));
await wait(600);
const many = await J(id => ({ tiles: document.querySelectorAll(`.win[data-id="${id}"] .ch-guests .ch-tile`).length, more: document.querySelector(`.win[data-id="${id}"] .ch-more`)?.textContent || '' }), mw);
ok(many.tiles === 8 && /i jeszcze 3/.test(many.more), 'eight tiles, and a way to the rest', JSON.stringify(many));
await page.click(`.win[data-id="${mw}"] .ch-more`); await wait(500);
ok(await J(id => document.querySelectorAll(`.win[data-id="${id}"] .lv-guests .ch-tile`).length, mw) === 11, 'the Przyrząd picker lists all of them');
const title0 = await page.title();
await J(id => __JASK.commit('test: zły adres', L => { L.wins[id].st = { url: 'javascript:parent.document.title="zle"', title: 'zły' }; }), mw); await wait(500);
ok(await page.title() === title0 && await J(id => !!document.querySelector(`.win[data-id="${id}"] .lv-pick`) && !document.querySelector(`.win[data-id="${id}"] iframe`), mw), 'a stored javascript: address never runs: the window shows the picker');

/* ================= the file and the Miejsce did not answer: data from this browser's memory ================= */
// as ladowanie.mjs leaves it when both fetches fail after an earlier visit (checked on the live page 8 Dec 14:15)
const zMemory = '"zrodla":{"plik":"2026-12-08T04:30:00Z","miejsce":"2026-12-08T11:01:00Z","repo_z_miejsca":29,"repo_z_nowszymi_commitami":0,"plik_z_pamieci":"Failed to fetch","blad_miejsca":"Failed to fetch"},';
fs.writeFileSync(path.join(root, 'dist/_jk9_pamiec.html'), skel.replace(body, () => body.replace('"zrodla":{"plik":null,"miejsce":null,"repo_z_miejsca":0,"repo_z_nowszymi_commitami":0},', zMemory)));
await page.goto(SRV.base + '/_jk9_pamiec.html');
await wait(900); await J(() => document.fonts.ready); await wait(200);
await page.click('.jk-brand'); await wait(300);
await page.locator('.jk-menu >> text=/O danych/').first().click(); await wait(300);
const odanych = (await page.locator('.jk-helpbox').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
ok(/Miejsce nie odpowiedziało przy otwarciu strony, więc jego część pokazuję z ostatniego razu/.test(odanych) && !/Miejsce nowej Jaskini \(stan/.test(odanych), '"O danych": the Miejsce did not answer, so its part is what this browser remembers', odanych.slice(0, 160));
ok(/Pliku faktów nie dało się teraz pobrać/.test(odanych), '"O danych": the facts file is the one this browser remembers');
fs.rmSync(path.join(root, 'dist/_jk9_pamiec.html'), { force: true });

/* ================= his session at the owner's door: "To mnie uwiera" also goes to the Miejsce as a słowo ================= */
// The Miejsce knows him by the door's cookie; /api/drzwi/stan tells only him how many devices open the door (8 Dec).
{
  const names = (JSON.parse((body.match(/<script id="lib-data" type="application\/json">([\s\S]*?)<\/script>/) || [])[1] || '{}').repos || []).map(r => r.name);
  const ids = Object.fromEntries(names.map((n, i) => [n, String(i).padStart(2, '0') + 'r'.repeat(24)]));
  const zDoor = '"zrodla":{"plik":null,"miejsce":null,"repo_z_miejsca":0,"repo_z_nowszymi_commitami":0,"repo_id":' + JSON.stringify(ids) + '},';
  fs.writeFileSync(path.join(root, 'dist/_jk9_drzwi.html'), skel.replace(body, () => body.replace('"zrodla":{"plik":null,"miejsce":null,"repo_z_miejsca":0,"repo_z_nowszymi_commitami":0},', zDoor)));
  const posted = [];
  await ctx.route(u => u.pathname === '/api/srodowisko/ruch', (route, req) => {
    if (req.method() !== 'POST') return route.fulfill({ status: 405, body: '' });
    posted.push(JSON.parse(req.postData() || '{}'));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, akt: 7, rzecz: { id: 'z'.repeat(26) } }) });
  });
  const remark = async (text) => {
    await page.keyboard.press('Escape'); await page.mouse.click(5, 300); await wait(150);
    await page.keyboard.press('Control+.'); await wait(300);
    await page.locator('.jk-uwaga textarea').fill(text); await page.keyboard.press('Control+Enter'); await wait(700);
    return (await page.locator('.jk-toast').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
  };
  // not his browser: the note stays here, nothing goes out
  await page.goto(SRV.base + '/_jk9_drzwi.html'); await wait(1200);
  ok(await J(() => __JASK.miejsceJa) === false, 'without his session the page knows it is not his', String(await J(() => __JASK.miejsceJa)));
  const t0 = await remark('próba bez drzwi');
  ok(posted.length === 0 && /Uwaga zapisana \(/.test(t0), 'and a note stays in this browser, nothing is sent', JSON.stringify({ posted: posted.length, t0 }));
  // his browser: the same note is also a słowo in the Miejsce, pinned to the selected project's repo/1
  door = true;
  await page.goto(SRV.base + '/_jk9_drzwi.html'); await wait(1200);
  ok(await J(() => __JASK.miejsceJa) === true, 'with his session the page knows it is his');
  const sel = await J(() => __JASK.store.sel);
  const t1 = await remark('próba przez drzwi');
  const p = posted[0] || {};
  ok(posted.length === 1 && p.co === 'poloz' && p.rodzaj === 'slowo/1' && p.cechy?.tresc === 'próba przez drzwi' && p.cechy?.dotyczy?.[0] === ids[sel] && p.cechy?.oko?.twarz === 'jaskinia' && typeof p.op === 'string'
    // as the Miejsce checks it (worker/oko.mjs): short face name, a version, the act as a number, `widok` only as a thing id, at most 2000 characters
    && Number.isInteger(p.cechy?.oko?.akt) && !('widok' in (p.cechy?.oko || {})) && !!p.cechy?.oko?.wersja && JSON.stringify(p.cechy?.oko || {}).length <= 2000 && p.cechy?.oko?.stan?.uklad,
    'a note in his browser is also a słowo in the Miejsce, on the selected project', JSON.stringify({ sel, p }).slice(0, 300));
  ok(/wysłana do agentów/.test(t1) && await J(() => __JASK.uwagi.some(u => u.text === 'próba przez drzwi')), 'he is told it went to the agents, and the note stays in this browser too', t1);
  fs.rmSync(path.join(root, 'dist/_jk9_drzwi.html'), { force: true });
}

ok(errs.length === 0, 'no errors on the page', errs.slice(0, 3).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); SRV.close();
process.exit(fail ? 1 : 0);
