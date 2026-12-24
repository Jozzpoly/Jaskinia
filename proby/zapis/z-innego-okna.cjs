// Próba ręki (23 XII 2026, Opus czatu): haczyk w narzędziu zapisuje się także wtedy, gdy ręka przyszła prosto z innego okna.
// Na main 33a6806 po grze wziętej za pasek każde kliknięcie w listę potrzeb było odrzucane („narzędzie zapisuje tylko to, co
// właśnie kliknięto…”), dopóki nie kliknęło się samej Jaskini: przeglądarka dalej uważała, że klawiaturę ma gra.
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa > dom.log
//   node proby/zapis/z-innego-okna.cjs http://127.0.0.1:8961 <katalog na zrzuty> dom.log
const { chromium } = require('playwright'); const fs = require('fs');
const [BAZA, OUT, LOG] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + String(x).slice(0, 400))); };
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], A = { authorization: 'Bearer ' + klucz };
const los = () => Math.random().toString(36).slice(2, 8), op = p => p + '-' + Date.now().toString(36) + los();
const HTML = co => `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${co}</title></head><!-- ${los()} --><body class="jk"><button id="b" style="position:absolute;inset:0;width:100%;font-size:28px">${co}</button><script>
window.R = []; const cz = new Map(); let nr = 0; addEventListener('message', e => { const d = e.data; if (d && d.type === 'result' && cz.has(d.id)) { cz.get(d.id)(d); cz.delete(d.id); } });
jk.mow('hello', { name: '${co}', version: '1', wants: ['rzeczy'] }); window.ID = null; window.gotowe = 1;
window.zapisz = () => { const id = 'r' + ++nr; cz.set(id, d => R.push(d.ok ? 'zapisane' : 'odmowa')); parent.postMessage({ jaskinia: 1, type: 'move', reka: true, id, move: { co: 'poloz', rzecz: ID, wersja: 'dowolna', zmiany: { odebrane: window.NA = !window.NA } } }, '*'); };
document.getElementById('b').onclick = () => { if (window.ID) zapisz(); else R.push('klik'); };
</script></body></html>`;
(async () => {
  const api = async (u, c) => (await fetch(BAZA + u, { headers: { ...A, 'content-type': 'application/json' }, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
  const tool = async co => { const k = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: HTML(co) })).json(); const r = await api('/api/srodowisko/ruch', { op: op('okno'), co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: co, opis: co, kod: k.zapis, umowa: 'okno/3', okno: { nazwa: co, znak: 'grid4', grupa: 'tworz', opis: co } }, powod: 'próba' }); return { id: r.rzecz, kod: k.zapis }; };
  const gra = await tool('Gra ' + los()), lista = await tool('Haczyk ' + los());
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 900 } });
  await ctx.route('**/*', q => (/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(q.request().url()) ? q.continue() : q.fulfill({ status: 404, body: '' })));
  const p = await ctx.newPage(), bledy = []; p.on('pageerror', e => bledy.push(e.message));
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' }); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const pot = await p.evaluate(async c => (await fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) })).json(), { op: op('potrzeba'), co: 'poloz', rodzaj: 'potrzeba/1', cechy: { nazwa: 'Potrzeba ' + los(), stan: 'nie ma' } });
  const okno = id => p.evaluate(id => window.__JASK.openWinOfType('g-' + id, { free: true, w: 0.4, h: 0.5 }), id), wg = await okno(gra.id), wl = await okno(lista.id); await p.waitForTimeout(500);
  const pasek = async (w, dx) => { const x = await p.locator(`section.win[data-id="${w}"] .whead`).first().boundingBox(); await p.mouse.move(x.x + x.width * 0.6, x.y + 10); await p.mouse.down(); if (dx) await p.mouse.move(x.x + x.width * 0.6 + dx, x.y + 40, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(500); };
  await pasek(wl, 560); // lista na prawo, gra zostaje widoczna po lewej
  const fr = async kod => { for (let i = 0; i < 80; i++) { for (const f of p.frames()) if (f.url().includes(kod) && await f.evaluate('window.gotowe === 1').catch(() => false)) return f; await p.waitForTimeout(200); } throw new Error('okno się nie otworzyło'); };
  await fr(gra.kod); const fl = await fr(lista.kod); await fl.evaluate(i => { window.ID = i; }, pot.rzecz);
  const srodek = async kod => p.evaluate(kod => { const q = [...document.querySelectorAll('section.win iframe')].find(f => f.offsetParent && f.src.includes(kod)).getBoundingClientRect(); return [q.x + q.width / 3, q.y + q.height / 2]; }, kod);
  const klik = async t => { await p.mouse.click(...await srodek(t.kod)); await p.waitForTimeout(700); }, uslyszalo = () => fl.evaluate('R.splice(0).join()'), wDomu = () => p.evaluate(async id => (await (await fetch('/api/srodowisko/rzecz?id=' + id)).json()).rzecz.cechy.odebrane, pot.rzecz);

  await pasek(wg); await klik(gra); await klik(lista); await p.waitForTimeout(1200);
  ok('gra wzięta za pasek, klik w grze i od razu klik w liście: haczyk zapisany', (await uslyszalo()) === 'zapisane' && (await wDomu()) === true, await wDomu());
  ok('Jaskinia wie, że ręka jest teraz w liście', await p.evaluate(w => document.querySelector(`section.win[data-id="${w}"]`).classList.contains('focused'), wl));
  await p.keyboard.press('F2'); await p.waitForTimeout(500);
  ok('F2 zmienia nazwę listy, a nie gry', await p.evaluate(w => !!document.querySelector(`section.win[data-id="${w}"] .jk-win-in`), wl)); await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // ręka w grze nie jest ręką w liście: lista próbuje własnym zegarem, z wpisanym przez siebie „reka: true”. Zegar rusza 6,5 s
  // po ostatniej ręce w liście, bo tyle pamięta ją przeglądarka (a evaluate z próby sam liczy się jej za rękę)
  await fl.evaluate(() => { setTimeout(zapisz, 9800); }); await p.waitForTimeout(9000); await klik(gra); await p.waitForTimeout(2200); const przed = await wDomu();
  ok('lista nie zapisze niczego sama, gdy ręka jest w grze', (await uslyszalo()) === 'odmowa' && (await wDomu()) === przed, await wDomu());
  // odszedł do gry chwilę po kliknięciu w liście: zapis, który lista robi potem własnym zegarem, już nie przechodzi, a jej następny prawdziwy klik tak
  await klik(lista); await uslyszalo(); const po0 = await wDomu(); await fl.evaluate(() => { setTimeout(zapisz, 2600); }); await klik(gra); await p.waitForTimeout(2600);
  ok('lista nie pisze sama także zaraz po tym, jak ręka z niej wyszła', (await uslyszalo()) === 'odmowa' && (await wDomu()) === po0, await wDomu());
  await klik(lista); await p.waitForTimeout(900); const sl = await uslyszalo(); ok('a szybki powrót ręki do listy zapisuje od razu', sl === 'zapisane', sl);
  ok('strona bez błędów', bledy.length === 0, bledy.join(' | ')); await p.screenshot({ path: OUT + '/zapis-z-innego-okna.png' });
  await b.close(); console.log(wyn.filter(Boolean).length + '/' + wyn.length); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error('PRÓBA PADŁA', e); process.exit(2); });
