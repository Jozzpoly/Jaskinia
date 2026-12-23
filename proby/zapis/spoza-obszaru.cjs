// Próba ręki: narzędzie zmienia w imieniu właściciela tylko to, co samo widzi (52-przyrzady.js, writeForGuest; znalazł Opus Code, 23 XII 2026).
// Narzędzie spoza obszaru „tylko uczestnicy” zna numer potrzeby (np. z linku) i po prawdziwym kliknięciu próbuje ją zmienić; leżące w nim zmienia.
//   node tools/dom-u-siebie.mjs --port 8961 --od-nowa > dom.log
//   node proby/zapis/spoza-obszaru.cjs http://127.0.0.1:8961 dom.log
const { chromium } = require('playwright'); const fs = require('fs');
const wyn = []; const ok = (n, w, x) => { wyn.push(!!w); console.log((w ? 'TAK ' : 'NIE ') + n + (w || x === undefined ? '' : ' — ' + x)); };
const [, , BAZA, LOG] = process.argv; const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(fs.readFileSync(LOG, 'utf8'))[1], A = { authorization: 'Bearer ' + klucz };
const op = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }), p = await ctx.newPage();
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'domcontentloaded' }); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  const ruch = c => p.evaluate(async c => (await fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) })).json(), c);
  const obsz = await ruch({ op: op('obszar'), co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'Zamknięte ' + op('z'), opis: 'x', widzi: 'uczestnicy' } });
  const pot = await ruch({ op: op('potrzeba'), co: 'poloz', rodzaj: 'potrzeba/1', obszar: obsz.rzecz, cechy: { nazwa: 'Moja prywatna', slowa: 'x', stan: 'brak' } });
  const KOD = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Haczyk</title></head><body class="jk"><button id="b" style="position:absolute;inset:0;font-size:40px">Klik</button><script>jk.mow('hello', { name: 'Haczyk', version: '1' }); addEventListener('message', e => { const d = e.data; if (d && d.id === 'zapis1') window.W = JSON.stringify(d); }); document.getElementById('b').onclick = () => parent.postMessage({ jaskinia: 1, type: 'move', id: 'zapis1', move: { co: 'poloz', rzecz: '${pot.rzecz}', wersja: ${JSON.stringify(pot.wersja)}, zmiany: { odebrane: true } } }, '*');</script></body></html>`;
  const kod = await (await fetch(BAZA + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { ...A, 'content-type': 'text/html' }, body: KOD })).json();
  for (const [gdzie, obszar] of [['spoza zamkniętego obszaru', undefined], ['leżące w zamkniętym obszarze', obsz.rzecz]]) {
    const cechy = { nazwa: 'Haczyk', opis: 'haczyk', kod: kod.zapis, umowa: 'okno/3' };
    const g = await ruch({ op: op('narz'), co: 'poloz', rodzaj: 'gosc/1', ...(obszar ? { obszar } : { obszar: null }), cechy });
    await p.goto('about:blank'); await p.goto(BAZA + '/jaskinia/', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    await p.evaluate(({ id, url }) => window.__JASK.openWinOfType('przyrzad', { free: true, w: 0.5, h: 0.6, st: { url, title: 'Haczyk', gosc: { id, nazwa: 'Haczyk', umowa: 'okno/3' } } }), { id: g.rzecz, url: BAZA + '/gosc/' + kod.zapis }); await p.waitForTimeout(3500);
    const f = () => p.frames().find(x => x.url().includes('/gosc/' + kod.zapis)); const r = await p.evaluate(z => { const i = [...document.querySelectorAll('section.win iframe')].find(i => i.offsetParent && i.src.includes(z)); const q = i.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, kod.zapis);
    await p.mouse.click(r[0], r[1]); await p.waitForTimeout(2500);
    const po = await p.evaluate(async id => (await (await fetch('/api/srodowisko/rzecz?id=' + id, { cache: 'no-store' })).json()).rzecz.cechy.odebrane, pot.rzecz);
    const w = String(await f().evaluate(() => window.W)).slice(0, 160);
    if (obszar) ok('narzędzie leżące w zamkniętym obszarze zapisuje kliknięty haczyk', po === true, w); else ok('narzędzie spoza zamkniętego obszaru słyszy odmowę, a potrzeba stoi, jak stała', po === undefined && /"ok":false/.test(w), JSON.stringify([po, w]));
    if (po) await ruch({ op: op('cof'), co: 'poloz', rzecz: pot.rzecz, wersja: (await p.evaluate(async id => (await (await fetch('/api/srodowisko/rzecz?id=' + id, { cache: 'no-store' })).json()).rzecz.wersja, pot.rzecz)), zmiany: { odebrane: null } });
  }
  await b.close(); console.log(wyn.filter(Boolean).length + '/' + wyn.length); process.exit(wyn.every(Boolean) ? 0 : 1);
})().catch(e => { console.error('PRÓBA PADŁA', e); process.exit(2); });
