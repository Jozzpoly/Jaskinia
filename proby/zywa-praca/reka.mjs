// Próba ręki na żywej pracy, w domu u siebie, prawdziwą myszą w Edge (proby/reka/cdp.mjs). Sama kładzie pięć okien drogą agenta (poloz.mjs):
// Latarnię (przykład z umowy), Pod ręką, Kroki oraz Niebo i Paletę, które zrobiło dwóch świeżych agentów z samej umowy (okna/).
// node proby/zywa-praca/reka.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty> [szer wys]
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { otworz, pauza } from '../reka/cdp.mjs';
import { PRZYKLAD } from '../../worker/umowa-praca.mjs';

const TU = dirname(fileURLToPath(import.meta.url)), [, , DOM, WYDRUK, ZRZUTY, SZER = '1745', WYS = '828'] = process.argv;
mkdirSync(ZRZUTY, { recursive: true });
const LATARNIA = join(ZRZUTY, 'latarnia.html'); writeFileSync(LATARNIA, PRZYKLAD);
const poloz = (plik, nazwa, opis) => { const r = spawnSync(process.execPath, [join(TU, 'poloz.mjs'), DOM, WYDRUK, plik, nazwa, opis], { encoding: 'utf8' }); if (r.status) throw new Error('nie położone: ' + nazwa + ' ' + r.stdout + r.stderr); };
poloz(join(TU, '../../public/narzedzia/pod-reka/guest.html'), 'Pod ręką', 'Części tego, czego dotknąłeś ostatnio, z każdego narzędzia');
poloz(join(TU, '../../public/narzedzia/kroki/guest.html'), 'Kroki', 'Każdy Twój krok; powrót do dowolnej chwili');
poloz(LATARNIA, 'Latarnia', 'Przykład z umowy'); poloz(join(TU, 'okna/niebo.html'), 'Niebo', 'Pora dnia nad krajobrazem'); poloz(join(TU, 'okna/paleta.html'), 'Paleta', 'Barwy i rampy');

const X = await otworz({ szer: +SZER, wys: +WYS, zrzuty: ZRZUTY, wolnoPisac: true });
let kod = {}; const kody = async () => { kod = {}; for (const r of (await (await fetch(DOM + '/api/srodowisko/spis?rodzaj=gosc/1&ile=100')).json()).rzeczy) if (r.cechy.okno) kod[r.cechy.nazwa] = r.cechy.kod; }; await kody();
let dobrze = 0, razem = 0;
const spr = (nazwa, tak, co) => { razem++; if (tak) dobrze++; console.log(tak ? 'TAK' : 'NIE', nazwa, tak ? '' : '— ' + JSON.stringify(co)); if (!tak) zle.push(nazwa); };
const zle = [], strona = async () => { if (zle.length) console.log('    strona:', await X.js(`JSON.stringify({ klawisze: document.activeElement && (document.activeElement.title || document.activeElement.tagName), okna: [...document.querySelectorAll('section.win')].filter(s => s.offsetParent).map(s => (s.querySelector('iframe') || {}).title + (s.classList.contains('focused') ? '*' : '')), slowa: [...new Set([...document.querySelectorAll('[class*=toast]')].map(e => e.textContent))], wiadomosci: (window.__w || []).slice(-8) })`)); zle.length = 0; };
await X.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (window.top === window) { window.__w = []; addEventListener('message', (e) => { const d = e.data; if (d && d.jaskinia === 1 && (d.type === 'klawisz' || d.type === 'blad' || (d.type === 'praca' && !['zmien', 'kroki'].includes(d.co)))) __w.push([d.type, d.co || d.tekst || d.key, Math.round(performance.now())].join(' ')); }); }` });
const w = (okno, js, K = X) => K.wRamce('/gosc/' + kod[okno], js);
const okno = (nazwa, n = 0) => X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.title === ${JSON.stringify(nazwa)})[${n}]; if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
const mysz = (type, x, y, o = {}) => X.cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...o });
async function ciagnij(a, b, krokow = 14) { await mysz('mouseMoved', ...a); await mysz('mousePressed', ...a); for (let i = 1; i <= krokow; i++) { await mysz('mouseMoved', a[0] + (b[0] - a[0]) * i / krokow, a[1] + (b[1] - a[1]) * i / krokow, { buttons: 1 }); await pauza(12); } await mysz('mouseReleased', ...b); await pauza(300); }
const wOknie = async (nazwa, x, y, n = 0) => { const o = await okno(nazwa, n); return [o[0] + o[2] * x, o[1] + o[3] * y]; };
// pole i gniazdko części w „Pod ręką”, w pikselach strony; grupy po drodze są rozwinięte
const pole = async (nazwa, n = 0) => { const o = await okno('Pod ręką'), p = JSON.parse(await w('Pod ręką', `(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); const e = [...document.querySelectorAll('.cz')].filter(e => e.querySelector('.nz')?.textContent === ${JSON.stringify(nazwa)})[${n}]; if (!e) return 'null'; e.scrollIntoView({ block: 'center' }); const r = e.querySelector('.pole').getBoundingClientRect(), g = e.querySelector('.gn').getBoundingClientRect(); return JSON.stringify([r.x, r.y, r.width, r.height, g.x + g.width / 2, g.y + g.height / 2]); })()`)); return p && { x: o[0] + p[0], y: o[1] + p[1], w: p[2], h: p[3], gn: [o[0] + p[4], o[1] + p[5]] }; };
const kroki = async () => JSON.parse(await w('Kroki', `JSON.stringify([...document.querySelectorAll('li')].map(l => l.className + '|' + l.querySelector('span').textContent))`));
const panelMowi = () => w('Pod ręką', `document.querySelector('#n').textContent`);
// barwa piksela na płótnie: czy obraz naprawdę się zmienił, a nie tylko stan. Karta graficzna rysuje ten sam gradient z różnicą jednego poziomu
const PIKSEL = (x, y) => `(() => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(c.width * ${x} | 0, c.height * ${y} | 0, 1, 1).data; return [...d].slice(0, 3).join(); })()`;
const piksel = (nazwa, x, y, K) => w(nazwa, PIKSEL(x, y), K), blisko = (a, b) => a.split(',').every((x, i) => Math.abs(x - b.split(',')[i]) <= 3);
const gotowe = async (ile, K = X) => { await K.czekaj(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.dataset.gotowe === '1').length >= ${ile}`, 30000); await pauza(900); };
const srodek = (js) => X.js(`(() => { const e = ${js}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + Math.min(r.width / 2, 60), r.y + r.height / 2]; })()`);
const menuOkna = async (nazwa, pozycja) => { // „⋯” w nagłówku okna i pozycja o tej nazwie
  await X.klik(await srodek(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).find(f => f.title === ${JSON.stringify(nazwa)}).closest('section.win').querySelector('.b-more')`)); await pauza(450);
  const m = await srodek(`[...document.querySelectorAll('.jk-menu .mi')].find(b => b.textContent.includes(${JSON.stringify(pozycja)}))`);
  if (!m) throw new Error('nie ma w menu: ' + pozycja + '; jest: ' + await X.js(`[...document.querySelectorAll('.jk-menu .mi')].map(b => b.textContent).slice(0, 30).join(' | ')`)); await X.klik(m); await pauza(900);
};
const pulpit = async (x, ile, K = X) => { await K.idz(DOM + '/jaskinia/#pulpit~' + encodeURI(x)); await gotowe(ile, K); };

try {
  await X.idz(DOM + '/__dom/wejdz'); await pauza(1500);
  await pulpit('Latarnia*Pod ręką+Kroki', 3);
  spr('R1. link stawia cały pulpit: trzy okna z domu, każde gotowe', !!(await okno('Latarnia')) && !!(await okno('Pod ręką')) && !!(await okno('Kroki')));
  const przed = await piksel('Latarnia', 0.8, 0.3);
  await ciagnij(await wOknie('Latarnia', 0.5, 0.6), await wOknie('Latarnia', 0.8, 0.3));
  spr('R2. przeciągam światło: obraz się zmienia', !blisko(await piksel('Latarnia', 0.8, 0.3), przed), przed);
  let k = await kroki(); spr('R3. „Kroki” mają jeden krok na jedno pociągnięcie', k.length === 2 && k[0].startsWith('tu|'), k);
  const m = await pole('Moc światła'), p1 = await piksel('Latarnia', 0.7, 0.4);
  spr('R4. „Pod ręką” pokazuje części Latarni z jej nazwami', !!m && !!(await pole('Barwa światła')) && !!(await pole('Gęstość mgły')), m);
  const m1 = await pole('Moc światła'); await ciagnij([m1.x + m1.w * 0.8, m1.y + m1.h / 2], [m1.x + m1.w * 0.3, m1.y + m1.h / 2]);
  spr('R5. ciągnę liczbę w „Pod ręką”, a zmienia się obraz w Latarni', (await piksel('Latarnia', 0.7, 0.4)) !== p1, p1);
  k = await kroki(); spr('R6. to jest drugi krok, z nazwą od Jaskini', k.length === 3 && /Moc światła: 0,8 → 0,\d+/.test(k[0]), k); await X.zrzut('1-dwa-kroki');
  await X.klawisz('z', 2); await pauza(350); await X.klawisz('z', 2); await pauza(500);
  await strona(); spr('R7. dwa razy Ctrl+Z z klawiszami w oknie: obraz jak na początku', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
  k = await kroki(); await strona(); spr('R8. cofnięte kroki czekają na liście', k.filter((x) => x.startsWith('po|')).length === 2, k);
  await X.klawisz('z', 2 | 8); await pauza(500); const po = await piksel('Latarnia', 0.8, 0.3); spr('R9. Ctrl+Shift+Z oddaje krok', !blisko(po, przed), [po, przed]);
  await X.js('location.reload()'); await pauza(2500); await gotowe(3);
  spr('R10. po odświeżeniu strony praca jest', blisko(await piksel('Latarnia', 0.8, 0.3), po), [await piksel('Latarnia', 0.8, 0.3), po]);
  await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await X.klawisz('z', 2); await pauza(500);
  spr('R11. i cofa się dalej, przez odświeżenie', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
  await X.klawisz('z', 2 | 8); await pauza(500);

  // nowa wersja kodu wchodzi w otwarte okno, a praca i kroki zostają; póki klawiatura jest w tym oknie, czeka, więc ręka idzie do „Kroków”
  await X.klik(await wOknie('Kroki', 0.5, 0.95));
  writeFileSync(LATARNIA, PRZYKLAD.replace('g.fillStyle = r; g.fillRect(0, 0, w, h);', 'g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = "#00ff00"; g.fillRect(0, 0, w * 0.1, h * 0.1);')); poloz(LATARNIA, 'Latarnia', 'Przykład z umowy'); await kody();
  let nowa = null; for (let i = 0; i < 40 && nowa === null; i++) { try { nowa = await piksel('Latarnia', 0.05, 0.05); } catch { await pauza(500); } }
  await pauza(700); spr('R12. nowa wersja narzędzia wchodzi w otwarte okno sama, a praca zostaje', nowa !== null && (await piksel('Latarnia', 0.05, 0.05)) === '0,255,0' && blisko(await piksel('Latarnia', 0.8, 0.3), po), [nowa, nowa && await piksel('Latarnia', 0.8, 0.3), po]);

  // drugie okno, nowa praca i powrót do dawnej z listy
  await menuOkna('Latarnia', 'Drugie okno na tę samą pracę'); await gotowe(4); await X.zrzut('2-dwa-okna');
  const dwa = await X.js(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.title === 'Latarnia').length`); await strona(); spr('R13. drugie okno na tę samą pracę stoi obok', dwa === 2, dwa);
  await ciagnij(await wOknie('Latarnia', 0.5, 0.5, 1), await wOknie('Latarnia', 0.25, 0.75, 1));
  spr('R14. ruch w drugim oknie widać w pierwszym', !blisko(await piksel('Latarnia', 0.8, 0.3), po), [await piksel('Latarnia', 0.8, 0.3), po]);
  const zanim = (await kroki()).length; await menuOkna('Latarnia', 'Nowa praca w tym oknie'); await gotowe(4); await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await pauza(400);
  k = await kroki(); spr('R15. „Nowa praca w tym oknie” zaczyna od czysta', k.length === 1, k);
  await menuOkna('Latarnia', 'Inne prace tego narzędzia'); await X.zrzut('3-lista-prac'); await X.klik(await srodek(`document.querySelector('.jk-menu .mi')`)); await pauza(600); await gotowe(4);
  await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await pauza(500); k = await kroki(); spr('R16. dawna praca wraca z listy, ze wszystkimi krokami', k.length === zanim, [k.length, zanim]);

  // dwa narzędzia dwóch agentów, które o sobie nie wiedzą
  await pulpit('Niebo+Paleta*Pod ręką+Kroki', 4);
  await X.klik(await wOknie('Paleta', 0.06, 0.27)); await pauza(500); await strona(); spr('R17. panel idzie za ręką z okna do okna', (await panelMowi()) === 'Paleta', await panelMowi());
  await X.klik((await pole('Barwa podstawowa', 1)).gn); await pauza(300); await X.zrzut('4-lacze');
  await X.klik(await wOknie('Niebo', 0.5, 0.35)); await pauza(500); const g0 = await piksel('Niebo', 0.23, 0.55); await X.klik((await pole('Barwa gór')).gn); await pauza(700); const g1 = await piksel('Niebo', 0.23, 0.55); await X.zrzut('5-polaczone');
  const za = await w('Pod ręką', `[...document.querySelectorAll('.za')].map(e => e.textContent).join(' ; ')`); spr('R18. barwa z Palety prowadzi góry w Niebie, a panel mówi, za czym idą', g0 !== g1 && /Paleta · Mech · Barwa podstawowa/.test(za), [g0, g1, za]);
  await ciagnij(await wOknie('Paleta', 0.5, 0.62), await wOknie('Paleta', 0.86, 0.60)); await pauza(400); const g2 = await piksel('Niebo', 0.23, 0.55); await X.zrzut('6-paleta-prowadzi');
  await X.klawisz('z', 2); await pauza(600); const g3 = await piksel('Niebo', 0.23, 0.55); spr('R19. ciągnę Mech w Palecie, góry idą za nim, a jedno Ctrl+Z cofa oba', g2 !== g1 && blisko(g3, g1), [g1, g2, g3]);
  const suwak = JSON.parse(await w('Paleta', `(() => { const r = document.querySelector('input[type=range]').getBoundingClientRect(); return JSON.stringify([r.x, r.y, r.width, r.height]); })()`)), oP = await okno('Paleta'), wart = () => w('Paleta', `document.querySelector('input[type=range]').value`), s0 = await wart();
  await ciagnij([oP[0] + suwak[0] + suwak[2] / 2, oP[1] + suwak[1] + suwak[3] / 2], [oP[0] + suwak[0] + suwak[2] * 0.9, oP[1] + suwak[1] + suwak[3] / 2]); const s1 = await wart(); await X.klawisz('z', 2); await pauza(600);
  spr('R20. Ctrl+Z z kursorem na suwaku przeglądarki też cofa', s1 !== s0 && (await wart()) === s0, [s0, s1, await wart()]);

  // druga karta tej samej przeglądarki, obie na ekranie
  const D = await X.druga(); await D.idz(DOM + '/jaskinia/'); await gotowe(4, D); const d0 = await piksel('Niebo', 0.2, 0.1, D);
  await X.cdp('Page.bringToFront'); await ciagnij(await wOknie('Niebo', 0.5, 0.35), await wOknie('Niebo', 0.2, 0.1)); await pauza(1500); const d1 = await piksel('Niebo', 0.2, 0.1, D), tu = await piksel('Niebo', 0.2, 0.1);
  spr('R21. zmiana w jednej karcie jest po chwili w drugiej', !blisko(d1, d0) && blisko(d1, tu), [d0, d1, tu]);
  spr('Z2. druga karta bez błędów', !D.bledy.length, D.bledy.slice(0, 3));
} catch (e) { spr('próba doszła do końca', false, e.message); await X.zrzut('blad'); }
await strona(); spr('Z1. bez błędów strony', !X.bledy.length, X.bledy.slice(0, 3));
console.log(dobrze + '/' + razem); await X.zamknij(); process.exit(dobrze === razem ? 0 : 1);
