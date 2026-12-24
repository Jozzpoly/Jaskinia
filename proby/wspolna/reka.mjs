// Próba ręki: jedna scena w wielu oknach (23 XII 2026). Trzy prawdziwe przeglądarki naraz na domu u siebie: komputer właściciela, jego telefon i gość,
// a obok agent bez okna. node proby/wspolna/reka.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty>
import { readFileSync, mkdirSync } from 'node:fs';
import { otworz, pauza } from '../reka/cdp.mjs';

const [, , DOM, WYDRUK, ZRZUTY] = process.argv; mkdirSync(ZRZUTY, { recursive: true });
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], nagl = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
const api = async (u, c) => (await fetch(DOM + u, { headers: nagl, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
let n = 0; const poloz = async (c) => { const r = await api('/api/srodowisko/ruch', { op: 'wspolna-' + Date.now().toString(36) + '-' + n++, co: 'poloz', ...c }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };
let dobrze = 0, razem = 0; const spr = (nazwa, tak, co) => { razem++; if (tak) dobrze++; console.log(tak ? 'TAK' : 'NIE', nazwa, tak ? '' : '— ' + JSON.stringify(co).slice(0, 600)); };

// Dwa różne narzędzia, które się nie znają. Łączy je tylko kształt sceny: punkty/1.
const strona = (tytul, kod) => `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${tytul}</title><style>html,body{height:100%;margin:0;overflow:hidden}canvas{width:100%;height:100%;display:block;touch-action:none}#l{padding:10px;overflow:auto;height:100%;box-sizing:border-box}</style></head><body class="jk">${kod}</body></html>`;
const MAPA = strona('Mapa punktów', `<canvas id="c"></canvas><script>(async()=>{const c=document.getElementById('c'),g=c.getContext('2d');let ob=[];
const p=await jk.praca({nazwa:'Punkty',format:'punkty/1',poczatek:{tlo:'#1b2a33',punkty:[{id:'a',nazwa:'Alfa',x:.3,y:.4,barwa:'#e8a33d'},{id:'b',nazwa:'Beta',x:.6,y:.6,barwa:'#6db1ff'}]},opis:{'punkty.x':{nazwa:'W poziomie',od:0,do:1,krok:.01},'punkty.barwa':{nazwa:'Barwa'}},widok:{kat:0}});
window.P=p;const r=()=>{c.width=c.clientWidth;c.height=c.clientHeight;if(!p.stan)return;g.fillStyle=p.stan.tlo;g.fillRect(0,0,c.width,c.height);for(const q of p.stan.punkty){g.fillStyle=q.barwa;g.beginPath();g.arc(q.x*c.width,q.y*c.height,16,0,7);g.fill();}for(const o of ob)if(o.x){g.strokeStyle='#fff';g.strokeRect(o.x.x*c.width-6,o.x.y*c.height-6,12,12);}};
p.na(r);p.naObecnych(l=>{ob=l;r();});let t=null;const m=e=>({x:e.offsetX/c.clientWidth,y:e.offsetY/c.clientHeight});
c.onpointerdown=e=>{const q=m(e);t=(p.stan.punkty.find(z=>Math.hypot((z.x-q.x)*c.clientWidth,(z.y-q.y)*c.clientHeight)<22)||{}).id;c.setPointerCapture(e.pointerId);};
c.onpointermove=e=>{const q=m(e);p.tu(q);if(t)p.zmien('przesunięte',s=>{const z=s.punkty.find(z=>z.id===t);z.x=q.x;z.y=q.y;});};c.onpointerup=()=>t=null;new ResizeObserver(r).observe(c);})();</script>`);
const LISTA = strona('Lista punktów', `<div id="l"></div><script>(async()=>{const l=document.getElementById('l'),p=await jk.praca({nazwa:'Lista',czyta:['punkty/1'],opis:{'punkty.nazwa':{nazwa:'Imię punktu'}}});window.P=p;
p.na(s=>{l.innerHTML='';for(const q of (s&&s.punkty)||[]){const b=document.createElement('button');b.textContent=q.nazwa+' '+Math.round(q.x*100);b.dataset.id=q.id;b.onclick=()=>p.zmien('na środek: '+q.nazwa,s=>{s.punkty.find(z=>z.id===q.id).x=.5;});l.append(b,document.createElement('br'));}});})();</script>`);
const gosc = async (nazwa, html, czyta) => { const k = await (await fetch(DOM + '/api/srodowisko/kod?op=wspolna-kod-' + Date.now().toString(36) + n++, { method: 'POST', headers: { ...nagl, 'content-type': 'text/html' }, body: html })).json(); return { id: (await poloz({ rodzaj: 'gosc/1', cechy: { nazwa, opis: 'próba wspólnej sceny', kod: k.zapis, umowa: 'okno/3', czyta } })).rzecz, kod: k.zapis }; };
const ZNAK = ' ' + String(Date.now() % 10000), NM = 'Mapa punktów' + ZNAK, NL = 'Lista punktów' + ZNAK; // każda próba ma własne narzędzia, a układ okien właściciela zostaje po poprzedniej
const mapa = await gosc(NM, MAPA, ['punkty/1']), lista = await gosc(NL, LISTA, ['punkty/1']);
const START = { tlo: '#1b2a33', punkty: [{ id: 'a', nazwa: 'Alfa', x: 0.3, y: 0.4, barwa: '#e8a33d' }, { id: 'b', nazwa: 'Beta', x: 0.6, y: 0.6, barwa: '#6db1ff' }] };
const praca = await poloz({ rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wspólne punkty', gosc: mapa.id, format: 'punkty/1', stan: START } });

const K = await Promise.all([otworz({ szer: 1400, wys: 860, zrzuty: ZRZUTY, wolnoPisac: true, port: 9941 }), otworz({ szer: 390, wys: 844, dotyk: true, zrzuty: ZRZUTY, wolnoPisac: true, port: 9942 }), otworz({ szer: 1200, wys: 800, zrzuty: ZRZUTY, port: 9943 })]);
const [A, T, G] = K, stan = (X, w = mapa) => X.wRamce('/gosc/' + w.kod, `JSON.stringify(window.P && P.stan)`).then(JSON.parse).catch(() => null), x = (s, id) => s && s.punkty.find((q) => q.id === id).x;
const az = async (f, ms = 6000) => { const t0 = Date.now(); for (;;) { const w = await f().catch(() => null); if (w) return Date.now() - t0; if (Date.now() - t0 > ms) return null; await pauza(40); } };
const ramka = (X, w) => X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).find(f => (f.src + (f.dataset.src || '')).includes('${w.kod.slice(0, 20)}') || f.title === ${JSON.stringify(w === mapa ? NM : NL)}); if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, f.closest('section.win').dataset.id]; })()`);
const naglowek = (X) => X.js(`JSON.stringify([...document.querySelectorAll('.ok-pokoj')].filter(e => e.offsetParent).map(e => [e.className, e.textContent, e.title]))`).then(JSON.parse);
const M = (X, type, a, b, o = {}) => X.cdp('Input.dispatchMouseEvent', { type, x: a, y: b, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...o });
try {
  await Promise.all([A, T].map(async (X) => { await X.idz(DOM + '/__dom/wejdz'); await pauza(1200); await X.idz(praca.link); })); await G.idz(praca.link);
  spr('S0. link stawia trzy przeglądarki w tej samej pracy', (await Promise.all(K.map((X) => az(async () => (await stan(X)) && !(await X.js(`!!document.getElementById('kartka-rzeczy')`)), 15000)))).every((t) => t !== null), await Promise.all(K.map((X) => stan(X))));
  await az(async () => (await naglowek(A))[0]?.[1].startsWith('3')); const h = await naglowek(A); spr('S1. nagłówek mówi, że są trzy osoby, a gość wie, że patrzy', h[0]?.[1].startsWith('3') && /na żywo/.test((await naglowek(G))[0]?.[1] || ''), [h, await naglowek(G)]);
  const r = await ramka(A, mapa), od = [r[0] + r[2] * 0.3, r[1] + r[3] * 0.4]; await M(A, 'mouseMoved', ...od); await M(A, 'mousePressed', ...od); for (let i = 1; i <= 20; i++) { await M(A, 'mouseMoved', od[0] + i * 12, od[1] + i * 3, { buttons: 1 }); await pauza(16); }
  const wTrakcie = x(await stan(G), 'a'); await M(A, 'mouseReleased', od[0] + 240, od[1] + 60); const cel = x(await stan(A), 'a'); const t1 = await az(async () => x(await stan(T), 'a') === cel && x(await stan(G), 'a') === cel);
  spr('S2. ciągnę punkt na komputerze: telefon i gość widzą to w trakcie, a po puszczeniu mają dokładnie to samo miejsce', wTrakcie > 0.31 && t1 !== null, [wTrakcie, cel, t1]); console.log('    doszło po puszczeniu: ' + t1 + ' ms');
  const ag = await api('/api/praca/' + praca.rzecz, { nazwa: 'dołożony Gamma', zmiany: [{ czesc: 'punkty', dodaj: { id: 'g', nazwa: 'Gamma', x: 0.8, y: 0.2, barwa: '#7bd88f' } }] });
  spr('S3. agent bez okna dokłada punkt, a on staje na wszystkich trzech ekranach', ag.ok && (await Promise.all(K.map((X) => az(async () => (await stan(X)).punkty.length === 3)))).every((t) => t !== null), ag);
  await A.js(`void focusWin(${JSON.stringify(r[4])})`).catch(() => {}); await A.klik(await A.js(`(() => { const b = document.querySelector('.win[data-id="${r[4]}"] .b-more').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`)); await pauza(500); await A.zrzut('s4-menu');
  const poz = await A.js(`(() => { const e = [...document.querySelectorAll('.jk-menu .mi')].find(b => b.textContent.includes(${JSON.stringify(NL)}) && !/Zmień/.test(b.textContent)); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + 30, r.y + r.height / 2]; })()`); if (poz) await A.klik(poz);
  const t4 = await az(async () => (await stan(A, lista)).punkty.length === 3, 8000); await A.zrzut('s4-dwa-okna'); spr('S4. „Otwórz to samo w…” daje tę samą scenę w innym narzędziu, obok pierwszego', !!poz && t4 !== null, [poz, await stan(A, lista)]);
  const przedPrzesunieciem = x(await stan(A, lista), 'b');
  const rl = await ramka(A, lista), g5 = JSON.parse(await A.wRamce('/gosc/' + lista.kod, `(() => { const r = document.querySelector('[data-id="b"]').getBoundingClientRect(); return JSON.stringify([r.x + r.width / 2, r.y + r.height / 2]); })()`)); await A.klik([rl[0] + g5[0], rl[1] + g5[1]]); const t5 = await az(async () => x(await stan(A), 'b') === 0.5 && x(await stan(T), 'b') === 0.5); spr('S5. zmiana w liście rusza mapę obok i mapę na telefonie', t5 !== null, [x(await stan(A), 'b'), x(await stan(T), 'b')]);
  await A.js(`(() => { const w = document.querySelector('.win[data-id="${r[4]}"]'), b = [...w.querySelectorAll('.whead button')].find(b => /^Zamknij/.test(b.title || b.getAttribute('aria-label') || '')); if (b) b.click(); return !!b; })()`); await pauza(1200); const bezMapy = !(await ramka(A, mapa)); await api('/api/praca/' + praca.rzecz + '/punkty/:a/nazwa', { na: 'Alfa z domu', nazwa: 'nowe imię' });
  spr('S6. pierwsze narzędzie zamknięte: drugie i agent dalej czytają i zmieniają tę samą scenę', bezMapy && (await az(async () => (await stan(A, lista)).punkty.some((q) => q.nazwa === 'Alfa z domu'))) !== null, [bezMapy, await stan(A, lista)]);
  const d = await api('/api/praca/' + praca.rzecz); spr('S7. a dom pamięta, co znaczą części, choć narzędzie, które to powiedziało, jest zamknięte', /W poziomie/.test(JSON.stringify(d.opis_czesci)) && /Imię punktu/.test(JSON.stringify(d.opis_czesci)), d.opis_czesci);
  const nazwa = 'Dopisek po zamknięciu mapy';
  const dopisz = (gdzieB) => api('/api/praca/' + praca.rzecz, {
    nazwa: 'Dopisuję na podstawie położenia drugiego punktu',
    jesli: [{ czesc: 'punkty/:b/x', jest: gdzieB }], czekaj_na_zapis: true,
    zmiany: [{ czesc: 'punkty/:a/nazwa', na: nazwa }],
  });
  const a1 = await dopisz(przedPrzesunieciem);
  spr('S8. stara podstawa blokuje zmianę innego punktu po zamknięciu mapy',
    !a1.ok && a1.czesc === 'punkty/:b/x' && (await stan(A, lista)).punkty.some(q => q.nazwa === 'Alfa z domu'), a1);
  const a2 = await dopisz(x(await stan(A, lista), 'b'));
  const zgodne = await Promise.all(K.map(X => az(async () => (await stan(X, X === A ? lista : mapa)).punkty.some(q => q.nazwa === nazwa))));
  spr('S9. przy poprawnej podstawie trzy ekrany zgadzają się i jest zapis w pokoju',
    a2.ok && a2.trwale >= a2.w && zgodne.every(t => t !== null), a2);
  await Promise.all(K.map((X, i) => X.zrzut('s9-' + ['komputer', 'telefon', 'gosc'][i])));
} catch (e) { spr('próba doszła do końca', false, e.message + ' ' + (e.stack || '').split('\n')[1]); await Promise.all(K.map((X, i) => X.zrzut('blad-' + i).catch(() => {}))); }
spr('Z. bez błędów strony', K.every((X) => !X.bledy.length), K.map((X) => X.bledy.slice(0, 2)));
await Promise.all(K.map((X) => X.zamknij())); console.log(dobrze + '/' + razem); process.exit(dobrze === razem ? 0 : 1);
