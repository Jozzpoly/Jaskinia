// Próba ręki na żywej pracy, w domu u siebie, prawdziwą myszą w Edge (proby/reka/cdp.mjs). Okna: Latarnia (przykład z umowy), Pod ręką, Kroki.
// node proby/zywa-praca/reka.mjs <adres domu> <folder na zrzuty> [szer wys]
import { otworz, pauza } from '../reka/cdp.mjs';

const [, , DOM, ZRZUTY, SZER = '1745', WYS = '828'] = process.argv;
const X = await otworz({ szer: +SZER, wys: +WYS, zrzuty: ZRZUTY, wolnoPisac: true });
const kod = {}; for (const r of (await (await fetch(DOM + '/api/srodowisko/spis?rodzaj=gosc/1&ile=100')).json()).rzeczy) if (r.cechy.okno) kod[r.cechy.nazwa] = r.cechy.kod;
let dobrze = 0, razem = 0;
const spr = (nazwa, tak, co) => { razem++; if (tak) dobrze++; console.log(tak ? 'TAK' : 'NIE', nazwa, tak ? '' : '— ' + JSON.stringify(co)); };
const w = (okno, js) => X.wRamce('/gosc/' + kod[okno], js);
const okno = (nazwa, n = 0) => X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.title === ${JSON.stringify(nazwa)})[${n}]; if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
const mysz = (type, x, y, o = {}) => X.cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...o });
async function ciagnij(a, b, krokow = 14) { await mysz('mouseMoved', ...a); await mysz('mousePressed', ...a); for (let i = 1; i <= krokow; i++) { await mysz('mouseMoved', a[0] + (b[0] - a[0]) * i / krokow, a[1] + (b[1] - a[1]) * i / krokow, { buttons: 1 }); await pauza(12); } await mysz('mouseReleased', ...b); await pauza(250); }
const pole = async (nazwa) => { const o = await okno('Pod ręką'), p = JSON.parse(await w('Pod ręką', `(() => { const e = [...document.querySelectorAll('.pole')].find(e => e.querySelector('.nz')?.textContent === ${JSON.stringify(nazwa)}); if (!e) return 'null'; const r = e.getBoundingClientRect(), g = e.parentElement.querySelector('.gn').getBoundingClientRect(); return JSON.stringify([r.x, r.y, r.width, r.height, g.x + g.width / 2, g.y + g.height / 2]); })()`)); return p && { x: o[0] + p[0], y: o[1] + p[1], w: p[2], h: p[3], gn: [o[0] + p[4], o[1] + p[5]] }; };
const kroki = async () => JSON.parse(await w('Kroki', `JSON.stringify([...document.querySelectorAll('li')].map(l => l.className + '|' + l.querySelector('span').textContent))`));
// barwa piksela na płótnie: czy obraz naprawdę się zmienił, a nie tylko stan
const blisko = (a, b) => a.split(',').every((x, i) => Math.abs(x - b.split(',')[i]) <= 3); // karta graficzna rysuje ten sam gradient z różnicą jednego poziomu
const piksel = (nazwa, x, y) => w(nazwa, `(() => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(c.width * ${x} | 0, c.height * ${y} | 0, 1, 1).data; return [...d].slice(0, 3).join(); })()`);

try {
  await X.idz(DOM + '/__dom/wejdz'); await pauza(1500);
  await X.idz(DOM + '/jaskinia/#pulpit~Latarnia*Pod%20r%C4%99k%C4%85+Kroki');
  await X.czekaj(`[...document.querySelectorAll('section.win iframe')].filter(f => f.dataset.gotowe === '1').length >= 3`, 30000); await pauza(900);
  spr('R1. link stawia cały pulpit: trzy okna z domu, każde gotowe', !!(await okno('Latarnia')) && !!(await okno('Pod ręką')) && !!(await okno('Kroki')));
  await X.zrzut('1-pulpit');
  const L = await okno('Latarnia'), sr = (x, y) => [L[0] + L[2] * x, L[1] + L[3] * y], przed = await piksel('Latarnia', 0.8, 0.3);
  await ciagnij(sr(0.5, 0.6), sr(0.8, 0.3)); await pauza(300);
  spr('R2. przeciągam światło: obraz się zmienia', (await piksel('Latarnia', 0.8, 0.3)) !== przed, przed);
  let k = await kroki(); spr('R3. „Kroki” mają jeden krok na jedno pociągnięcie', k.length === 2 && k[0].startsWith('tu|'), k);
  const m = await pole('Moc światła'), p1 = await piksel('Latarnia', 0.75, 0.35);
  spr('R4. „Pod ręką” pokazuje części Latarni z jej nazwami', !!m && !!(await pole('Barwa światła')) && !!(await pole('Gęstość mgły')), m);
  await ciagnij([m.x + m.w * 0.8, m.y + m.h / 2], [m.x + m.w * 0.3, m.y + m.h / 2]); await pauza(300);
  spr('R5. ciągnę liczbę w „Pod ręką”, a zmienia się obraz w Latarni', (await piksel('Latarnia', 0.75, 0.35)) !== p1, p1);
  k = await kroki(); spr('R6. to jest drugi krok, z nazwą od Jaskini', k.length === 3 && /Moc światła: 0,8 → 0,\d+/.test(k[0]), k); await X.zrzut('2-po-dwoch-krokach');
  await X.klawisz('z', 2); await pauza(350); await X.klawisz('z', 2); await pauza(450);
  spr('R7. dwa razy Ctrl+Z z klawiszami w oknie: obraz jak na początku', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
  k = await kroki(); spr('R8. cofnięte kroki czekają na liście', k.filter((x) => x.startsWith('po|')).length === 2, k); await X.zrzut('3-po-cofnieciu');
  await X.klawisz('z', 2 | 8); await pauza(350); const po = await piksel('Latarnia', 0.8, 0.3); spr('R9. Ctrl+Shift+Z oddaje krok', po !== przed);
  await pauza(500); await X.js('location.reload()'); await pauza(2500);
  await X.czekaj(`[...document.querySelectorAll('section.win iframe')].filter(f => f.dataset.gotowe === '1').length >= 3`, 30000); await pauza(900);
  spr('R10. po odświeżeniu strony praca jest', blisko(await piksel('Latarnia', 0.8, 0.3), po), [await piksel('Latarnia', 0.8, 0.3), po]);
  await X.klik(sr(0.1, 0.9)); await X.klawisz('z', 2); await pauza(500);
  spr('R11. i cofa się dalej, przez odświeżenie', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
} catch (e) { spr('próba doszła do końca', false, e.message); await X.zrzut('blad'); }
spr('Z1. bez błędów strony', !X.bledy.length, X.bledy.slice(0, 3));
console.log(dobrze + '/' + razem); await X.zamknij(); process.exit(dobrze === razem ? 0 : 1);
