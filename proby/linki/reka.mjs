// Próba ręki: czy link ląduje dokładnie na rzeczy (23 XII 2026). Prawdziwa przeglądarka i mysz na domu u siebie.
// node proby/linki/reka.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty>
// Najpierw kładzie w domu rzeczy, potem puszcza trzy części naraz (gość, właściciel, telefon), każdą w swojej przeglądarce.
import { spawnSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { otworz, pauza } from '../reka/cdp.mjs';

const [, , DOM, WYDRUK, ZRZUTY, CZESC = ''] = process.argv, TU = dirname(fileURLToPath(import.meta.url)), ZP = join(TU, '..', 'zywa-praca'), SPIS = join(ZRZUTY, 'rzeczy.json');
mkdirSync(ZRZUTY, { recursive: true });
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], nagl = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
const api = async (u, c) => (await fetch(DOM + u, { headers: nagl, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
let n = 0; const poloz = async (c) => { const r = await api('/api/srodowisko/ruch', { op: 'linki-' + Date.now().toString(36) + '-' + n++, co: 'poloz', ...c }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };

if (!CZESC) {
  // w domu: narzędzie, praca, dwa słowa, rzecz bez własnego okna
  const o = JSON.parse(readFileSync(join(ZP, 'okna.json'), 'utf8')).find((x) => x.nazwa === 'Paleta'), p = spawnSync(process.execPath, [join(ZP, 'poloz.mjs'), DOM, WYDRUK, join(ZP, o.plik), o.nazwa, o.opis, o.znak], { encoding: 'utf8' }); if (p.status) throw new Error(p.stdout + p.stderr);
  const goscie = (await api('/api/srodowisko/spis?rodzaj=gosc/1&ile=100')).rzeczy, gosc = (nazwa) => goscie.filter((g) => g.cechy.nazwa === nazwa && !g.odlozone).pop();
  const paleta = gosc('Paleta'), barwy = [{ id: 'k1', nazwa: 'Kamień', barwa: '#7d7468' }, { id: 'mech', nazwa: 'Mech', barwa: '#2f6b52' }, { id: 'rdza', nazwa: 'Rdza agenta', barwa: '#8f4a2b' }];
  const praca = await poloz({ rodzaj: 'siedlisko/1', cechy: { nazwa: 'Barwy jaskini', gosc: paleta.id, stan: { barwy } } });
  const bezOkna = await poloz({ rodzaj: 'projekt/1', cechy: { nazwa: 'Rzecz bez własnego okna', opis: 'Opis z linkiem do pracy: /rzecz/' + praca.rzecz + ', i kropka.' } });
  const slowo = await poloz({ rodzaj: 'slowo/1', cechy: { tresc: 'Zobacz tę pracę: ' + praca.link + '. Reszta zdania.', dotyczy: [praca.rzecz] } });
  for (let i = 0; i < 14; i++) await poloz({ rodzaj: 'slowo/1', cechy: { tresc: 'Późniejsze słowo numer ' + i + (i === 5 ? ' (wzór linku: https://… i dalej zdanie)' : '') + '\n' + 'treść '.repeat(60), dotyczy: [praca.rzecz] } });
  writeFileSync(SPIS, JSON.stringify({ paleta: { id: paleta.id, kod: paleta.cechy.kod }, podReka: gosc('Pod ręką').cechy.kod, praca, bezOkna, slowo }));
  const kody = await Promise.all(['gosc', 'rzecz', 'dom', 'telefon'].map((c) => new Promise((ok) => { const x = spawn(process.execPath, [fileURLToPath(import.meta.url), DOM, WYDRUK, ZRZUTY, c], { stdio: ['ignore', 'pipe', 'pipe'] }); let t = ''; x.stdout.on('data', (d) => { t += d; }); x.stderr.on('data', (d) => { t += d; }); x.on('close', (k) => { console.log('## ' + c + '\n' + t.trimEnd()); ok(k); }); })));
  process.exit(kody.every((k) => k === 0) ? 0 : 1);
}

const { paleta, podReka, praca, bezOkna, slowo } = JSON.parse(readFileSync(SPIS, 'utf8'));
let dobrze = 0, razem = 0; const spr = (nazwa, tak, co) => { razem++; if (tak) dobrze++; console.log(tak ? 'TAK' : 'NIE', nazwa, tak ? '' : '— ' + JSON.stringify(co).slice(0, 700)); };
const okna = (K) => K.js(`JSON.stringify([...document.querySelectorAll('section.win')].filter(s => s.offsetParent).map(s => (__JASK.L.wins[s.dataset.id] || {}).type + ':' + ((s.querySelector('.whead') || {}).textContent || '').trim().slice(0, 40)))`).then(JSON.parse);
const pasek = (K) => K.js('location.pathname + location.hash');
// czeka na skutek, nie na zegar: okna stoją, a kartka rzeczy z pierwszej chwili zeszła
const idz = async (K, link, spokoj = 700) => { await K.idz(link); const t0 = Date.now(); await K.czekaj(`!!window.__JASK && !document.getElementById('kartka-rzeczy') && !!document.querySelector('section.win')`, 30000); await pauza(spokoj); console.log('    ' + (Date.now() - t0 - spokoj) + ' ms: ' + decodeURI(link.replace(DOM, '')).slice(0, 60)); };
const wPalecie = async (K) => { try { return await K.wRamce('/gosc/' + paleta.kod, `[...document.querySelectorAll('input, .nazwa')].map(e => e.value || e.textContent).join('|') + document.body.innerText`); } catch (e) { return String(e.message); } };
const srodek = (K, js) => K.js(`(() => { const e = ${js}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + Math.min(20, r.width / 2), r.y + r.height / 2]; })()`);
const otworzK = (o, port) => otworz({ szer: 1400, wys: 860, zrzuty: ZRZUTY, wolnoPisac: true, port, ...o });
let X = null;
const CZESCI = {
  async gosc() {
    X = await otworzK({}, 9960); await idz(X, slowo.link);
    const widac = await X.js(`(() => { const e = document.querySelector('#rz-${slowo.rzecz}'); if (!e) return null; const r = e.getBoundingClientRect(), o = e.closest('.rz-tok').getBoundingClientRect(); return { w: r.top >= o.top - 4 && r.top < o.bottom - 20, tekst: e.innerText.slice(0, 80) }; })()`);
    await X.zrzut('l1-slowo'); spr('L1. link do słowa ląduje na tym słowie, choć pod nim leży czternaście nowszych', widac && widac.w && /Zobacz tę pracę/.test(widac.tekst), [widac, await okna(X)]);
    spr('L1b. pasek adresu nazywa dokładnie to słowo, więc skopiowany prowadzi do niego, a nie na koniec rozmowy', (await pasek(X)).endsWith(slowo.rzecz), await pasek(X));
    const link = await X.js(`(() => { const a = document.querySelector('#rz-${slowo.rzecz} a.jk-a'); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2, tekst: a.innerText, za: a.nextSibling && a.nextSibling.textContent }; })()`);
    spr('L2. link w słowie nazywa się tak, jak rzecz, do której prowadzi, a kropka po nim zostaje w zdaniu', link && /barwy jaskini/i.test(link.tekst) && /^\. Reszta/.test(link.za || ''), link);
    await X.klik([link.x, link.y]); await pauza(3500); await X.zrzut('l3-praca-z-linku');
    const w = await X.js(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).map(f => f.title).join()`);
    spr('L3. klik w ten link otwiera pracę tutaj, bez nowej karty', /Paleta/.test(w), [w, await okna(X)]);
    spr('L4. w oknie stoi ta praca, a nie początek narzędzia', /Rdza agenta/.test(await wPalecie(X)), (await wPalecie(X)).slice(0, 200));
    await idz(X, praca.link + '/rozmowa'); const t = await X.js(`(document.querySelector('.rz-gl h3') || {}).innerText || ''`); spr('L5. link do rozmowy przy rzeczy otwiera tę rozmowę', /Barwy jaskini/.test(t), t);
  },
  async rzecz() {
    X = await otworzK({}, 9961); await idz(X, praca.link); await X.zrzut('r1-praca-wprost'); spr('R1. link do pracy w świeżej przeglądarce staje od razu na pracy', /Rdza agenta/.test(await wPalecie(X)), await okna(X));
    spr('R2. pasek adresu nazywa tę pracę, więc skopiowany prowadzi w to samo miejsce', DOM + await pasek(X) === praca.link, await pasek(X));
    const ile = (await okna(X)).length; await idz(X, DOM + await pasek(X)); spr('R3. odświeżenie nie dokłada okien, a praca stoi dalej', (await okna(X)).length === ile && /Rdza agenta/.test(await wPalecie(X)), [ile, await okna(X)]);
    await idz(X, bezOkna.link); const t = await X.js(`(document.querySelector('.rz1') || {}).innerText || ''`); await X.zrzut('r4-rzecz'); spr('R4. rzecz bez własnego okna ląduje w oknie „Rzecz”', /Rzecz bez własnego okna/.test(t) && /Opis z linkiem/.test(t), t.slice(0, 200));
    await X.klik(await srodek(X, `document.querySelector('.rz1 .rz1-t a.jk-a')`)); await pauza(3000); spr('R5. link w opisie rzeczy prowadzi dalej, do pracy', DOM + await pasek(X) === praca.link, await pasek(X));
    await idz(X, DOM + '/rzecz/' + '0'.repeat(26)); const b = await X.js(`(document.querySelector('.rz1') || {}).innerText || ''`); await X.zrzut('r6-nie-ma'); spr('R6. link donikąd mówi, dlaczego, zamiast stawiać na stronie głównej', /nie widać/.test(b), b.slice(0, 200));
    await idz(X, praca.link + '/barwy/:rdza/barwa', 3000); await X.zrzut('r7-czesc');
    const blysk = await X.wRamce('/gosc/' + podReka, `JSON.stringify([...document.querySelectorAll('.cz')].map(e => (e.className.includes('tu') ? '>' : '') + (e.innerText || '').trim()))`).catch((e) => e.message);
    const obok = await X.js(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent && (f.title === 'Paleta' || f.title === 'Pod ręką')).map(f => { const r = f.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return f.title + ':' + (e === f); }).join()`);
    spr('R7b. pasek dalej nazywa tę część', DOM + await pasek(X) === praca.link + '/barwy/:rdza/barwa', await pasek(X));
    spr('R7. link do części pracy stawia obok „Pod ręką” i pokazuje w nim tę część', /">Barwa podstawowa\\n#8f4a2b/i.test(blysk) && /Paleta:true/.test(obok) && /Pod ręką:true/.test(obok), [blysk, obok]);
    // pasek stoi na /rzecz/…, a strona dalej bierze swoje części spod /jaskinia/ (druga linia: stan właściciela przestawał iść do domu)
    await X.js(`void __JASK.openWinOfType('przestrzen', { fresh: true, w: 0.6, h: 0.7 })`); await pauza(2500); await X.zrzut('r8-przestrzen');
    const zle = await X.js(`JSON.stringify(performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(p => p.startsWith('/rzecz/')))`), prz = await X.js(`([...document.querySelectorAll('section.win')].find(s => (__JASK.L.wins[s.dataset.id] || {}).type === 'przestrzen') || {}).innerText || ''`);
    spr('R8. po wejściu linkiem działa reszta Jaskini: Przestrzeń się otwiera, a żaden plik nie jest szukany pod /rzecz/', zle === '[]' && /Przestrzeń/.test(prz) && (await pasek(X)).startsWith('/'), [zle, prz.slice(0, 160)]);
  },
  async dom() {
    X = await otworzK({ szer: 1500, wys: 880 }, 9962); await X.cdp('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin: DOM }).catch(() => {});
    await X.idz(DOM + '/__dom/wejdz'); await pauza(1500); await idz(X, DOM + '/jaskinia/#pulpit~Warsztat'); await X.czekaj(`!!document.querySelector('.wr-k.narz[data-gosc="${paleta.id}"]')`); await pauza(1200);
    await X.klik(await X.js(`(() => { const b = document.querySelector('.wr-k.narz[data-gosc="${paleta.id}"]'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return [r.x + 40, r.y + 30]; })()`)); await pauza(4500);
    const g = await X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).find(f => f.title === 'Paleta'); if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, f.closest('section.win').dataset.id]; })()`);
    const guziki = () => X.js(`(() => { const z = [...document.querySelectorAll('section.win')].find(s => s.dataset.id === ${JSON.stringify(g[4])}); return [...z.querySelectorAll('.ok-narz')].map(b => b.title).join(' | '); })()`);
    const M = (type, x, y, o = {}) => X.cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...o });
    const a = [g[0] + g[2] * 0.5, g[1] + g[3] * 0.43], b = [a[0] + 70, a[1] - 6]; await M('mouseMoved', ...a); await M('mousePressed', ...a); for (let i = 1; i <= 12; i++) { await M('mouseMoved', a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12, { buttons: 1 }); await pauza(14); } await M('mouseReleased', ...b); await pauza(500);
    const po = await guziki(); await X.klawisz('z', 2); await pauza(600); const cof = await guziki(); await X.zrzut('w1-z-polki');
    spr('W1. narzędzie otwarte z półki Warsztatu cofa z klawiatury, gdy kursor stoi w nim', /Cofnij: /.test(po) && /Ponów: /.test(cof), [po, cof]);
    await idz(X, praca.link); await X.klik(await X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent && f.title === 'Paleta').pop(); const r = f.closest('section.win').querySelector('.b-more').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`)); await pauza(500);
    await X.klik(await srodek(X, `[...document.querySelectorAll('.jk-menu .mi')].find(b => b.textContent.includes('Kopiuj link'))`)); await pauza(700);
    const schowek = await X.js(`navigator.clipboard.readText().catch(e => 'schowek: ' + e.message)`), dymek = await X.js(`(document.querySelector('.jk-toast') || {}).innerText || ''`); await X.zrzut('w2-kopiuj'); spr('W2. „Kopiuj link” w menu okna daje dokładnie link do tej pracy i mówi, dokąd prowadzi', schowek === praca.link && /Barwy jaskini/.test(dymek), [schowek, dymek]);
    await idz(X, praca.link + '/barwy/:mech', 3000); const f = await X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].find(f => f.offsetParent && f.title === 'Pod ręką'); if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y]; })()`), c = f && JSON.parse(await X.wRamce('/gosc/' + podReka, `(() => { const e = document.querySelector('details.tu .cz'); if (!e) return 'null'; const r = e.getBoundingClientRect(); return JSON.stringify([r.x + 60, r.y + 8]); })()`));
    if (f && c) { await M('mouseMoved', f[0] + c[0], f[1] + c[1]); for (const t of ['mousePressed', 'mouseReleased']) await X.cdp('Input.dispatchMouseEvent', { type: t, x: f[0] + c[0], y: f[1] + c[1], button: 'right', clickCount: 1 }); await pauza(600); await X.zrzut('w3-menu-czesci'); await X.klik(await srodek(X, `[...document.querySelectorAll('.jk-menu .mi')].find(b => b.textContent.includes('Kopiuj link do tej'))`)); await pauza(700); }
    const s3 = await X.js(`navigator.clipboard.readText().catch(e => 'schowek: ' + e.message)`); spr('W3. prawy klik na części w „Pod ręką” daje link do tej właśnie części', new RegExp('^' + praca.link.replace(/[.]/g, '\\.') + '/barwy/:mech/').test(s3), [f, c, s3]);
    const ruch = (c) => X.js(`fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify({ op: 'linki-w4-' + Date.now().toString(36) + '-' + n++, ...c }))} }).then(r => r.json()).then(JSON.stringify)`).then(JSON.parse);
    const ob = await ruch({ co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skrytka', ile_wolno: 'proponowac', widzi: 'wlasciciel' } }), tajne = await ruch({ co: 'poloz', rodzaj: 'projekt/1', obszar: ob.rzecz, cechy: { nazwa: 'Tajna niespodzianka', opis: 'x' } });
    await idz(X, DOM + '/rzecz/tajna-niespodzianka-' + tajne.rzecz, 1500); spr('W4. nazwa zamkniętej rzeczy nie wchodzi do linku, nawet gdy właściciel na niej stoi', (await pasek(X)) === '/rzecz/' + tajne.rzecz, await pasek(X));
  },
  async telefon() {
    X = await otworzK({ szer: 390, wys: 844, dotyk: true }, 9963); await idz(X, slowo.link); await X.zrzut('t1-telefon');
    const t = await X.js(`(() => { const e = document.querySelector('#rz-${slowo.rzecz}'); if (!e) return null; const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 80; })()`); spr('T1. na telefonie link też staje na słowie', t === true, [t, await okna(X)]);
    await idz(X, praca.link); await X.zrzut('t2-telefon-praca'); spr('T2. a link do pracy na pracy', /Rdza agenta/.test(await wPalecie(X)), await okna(X));
  },
};
try { await CZESCI[CZESC](); } catch (e) { spr('część doszła do końca', false, e.message + '\n' + (e.stack || '').split('\n')[1]); if (X) await X.zrzut('blad-' + CZESC).catch(() => {}); }
if (X) { spr('Z. bez błędów strony (' + CZESC + ')', !X.bledy.length, X.bledy.slice(0, 3)); await X.zamknij(); }
console.log(dobrze + '/' + razem); process.exit(dobrze === razem ? 0 : 1);
