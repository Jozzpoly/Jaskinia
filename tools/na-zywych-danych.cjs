// Twoja wersja twarzy na żywych danych i układzie Jozza, tylko do odczytu (24 XII 2026, Opus czatu).
// Po co: próby ręki chodzą w świeżym domu, a on siedzi w układzie, który ręka układała tygodniami. 24 XII wszystkie próby były zielone, a na jego Starcie „Jaskinia”
// miała 22 px szerokości i 575 wysokości; widać to było dopiero tutaj.
//
// node tools/na-zywych-danych.cjs <#adres> <plik.png> [szer] [wys] [ms] [skrypt.cjs]      (NODE_PATH do Playwrighta)
//   np. node tools/na-zywych-danych.cjs "#start" /tmp/start.png 1918 950
// `skrypt.cjs` to opcjonalne module.exports = async (strona) => {…}: ruchy ręki przed zdjęciem. Wchodzisz jako gość, więc to, co zrobisz, zostaje w pamięci tej przeglądarki.
// Pliki /jaskinia/, /obrazy/ i /reka* idą z tego drzewa (najpierw `node tools/twarz-zbuduj.mjs`), reszta z żywego domu. Przepuszczane są tylko GET i HEAD, a gniazda są zamknięte,
// więc nie da się tędy niczego zapisać. Jedno wejście to ok. 40 zapytań: nie puszczaj tego w pętli.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [HASZ = '#start', OUT = 'zywe.png', W = '1918', H = '950', MS = '7000', PO] = process.argv.slice(2), DOM = 'https://jaskinia.jozzpoly.workers.dev', PUB = path.join(__dirname, '..', 'public');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: +W, height: +H }, timezoneId: 'Europe/Warsaw' }); await c.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch { /* bez pamięci strona też stoi */ } });
  const p = await c.newPage(); let nr = 0; p.on('pageerror', (e) => { nr++; console.log('BŁĄD STRONY', e.message.slice(0, 300)); }); await p.routeWebSocket(/.*/, (g) => g.close());
  await p.route('**/*', (r) => { const q = r.request(), u = new URL(q.url()); if (!['GET', 'HEAD'].includes(q.method())) return r.fulfill({ status: 405, body: '' });
    if (u.origin === DOM && /^\/(jaskinia|obrazy|reka)/.test(u.pathname)) { const f = path.normalize(path.join(PUB, decodeURIComponent(u.pathname) + (u.pathname.endsWith('/') ? 'index.html' : ''))); if (f.startsWith(PUB) && fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ status: 200, contentType: TYP[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); }
    return r.continue(); });
  await p.goto(DOM + '/jaskinia/' + HASZ, { waitUntil: 'load' }); await p.waitForTimeout(+MS); if (PO) await require(path.resolve(PO))(p); await p.screenshot({ path: OUT }); console.log(OUT, nr ? nr + ' błędów strony' : 'bez błędów strony'); await b.close();
})().catch((e) => { console.error(String((e && e.stack) || e).slice(0, 600)); process.exit(1); });
