// Stół Materii: prawdziwy kod z guest.html na najmniejszej stronie, jakiej potrzebuje (bez przeglądarki), z czasem i losem
// w ręku sprawdzianu. SM1-SM7: Planeta i orbity (słowo Jozza z 16 XII 2026: „próbowałem w trybie planety nadać kulom orbitę”).
// SM8-SM11: materia w locie, czyli pierścień z sypanego piasku i krater po uderzeniu.
// Wygląd, prawdziwą mysz i palec sprawdza ręka w Edge (opis w zmianie).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HTML = readFileSync(new URL('./guest.html', import.meta.url), 'utf8');
const KLATKA = 1000 / 60 + 1e-7; // o włos dłużej niż krok symulacji: jedna klatka to zawsze dokładnie jeden krok
// wnętrze wystawione tylko tutaj: sprawdzian porównuje zapowiedź toru z prawdziwym lotem
const KOD = /<script>([\s\S]*?)<\/script>/.exec(HTML)[1].replace(/\}\)\(\);\s*$/, 'window.__WNETRZE = { torLotu, poprawRzut, typ, get ziaren() { return ziaren; }, zx, zy, zt, get bryly() { return bryly; }, get rPlanety() { return rPlanety; }, SX, SY, W, H };\n})();');

function otworz({ okno: [szer, wys] = [984, 696], ziarno = 11 } = {}) {
  const czas = { teraz: 1000 }, klatki = [], zegary = new Map(), glob = {}, wyslane = []; let nr = 0;
  const rysunek = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getImageData' ? () => ({ data: [14, 18, 28, 255] }) : k === 'measureText' ? () => ({ width: 40 }) : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  const element = (tag = 'div') => {
    const sluch = {}, klasy = new Set(), e = { tagName: tag.toUpperCase(), style: { setProperty() {} }, dataset: {}, dzieci: [], sluch, klasy, hidden: false, disabled: false, textContent: '', value: '', width: 0, height: 0,
      classList: { add: (k) => klasy.add(k), remove: (k) => klasy.delete(k), contains: (k) => klasy.has(k), toggle: (k, w = !klasy.has(k)) => { if (w) klasy.add(k); else klasy.delete(k); return w; } },
      append: (...d) => e.dzieci.push(...d), setAttribute() {}, focus() {}, blur() {}, setPointerCapture() {}, addEventListener: (t, f) => { (sluch[t] ||= []).push(f); }, click: () => e.onclick && e.onclick(),
      querySelectorAll: () => e.dzieci, getBoundingClientRect: () => (e.naEkranie ? e.naEkranie() : { left: 0, top: 0, width: szer, height: wys }), toDataURL: () => 'data:,', toBlob: (f) => f(null) };
    const r = rysunek(); e.getContext = () => r; return e;
  };
  const wedlugId = new Map([...HTML.matchAll(/<(\w+)[^>]*\sid="([\w-]+)"/g)].map(([, t, id]) => [id, element(t)]));
  const cv = wedlugId.get('swiat'); cv.naEkranie = () => ({ left: 0, top: 0, width: parseFloat(cv.style.width), height: parseFloat(cv.style.height) });
  const okno = { devicePixelRatio: 1, focus() {}, addEventListener: (t, f) => { (glob[t] ||= []).push(f); } };
  okno.parent = { postMessage: (m) => wyslane.push(m) };
  const dok = { hidden: false, activeElement: null, documentElement: element('html'), getElementById: (id) => wedlugId.get(id), createElement: element, addEventListener() {} };
  const matma = Object.create(Math); matma.random = () => (ziarno = (ziarno * 16807) % 2147483647) / 2147483647;
  new Function('window', 'document', 'Math', 'performance', 'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'ResizeObserver', KOD)(
    okno, dok, matma, { now: () => czas.teraz }, (f) => klatki.push(f), (f, ms = 0) => { zegary.set(++nr, [czas.teraz + ms, f]); return nr; }, (n) => zegary.delete(n), class { observe() {} });
  const S = okno.__STOL, E = okno.__WNETRZE;
  const klatka = () => { czas.teraz += KLATKA; for (const [n, [k, f]] of [...zegary]) if (k <= czas.teraz) { zegary.delete(n); f(); } for (const f of klatki.splice(0)) f(czas.teraz); };
  const minelo = (s) => { for (let i = 0; i < Math.round(s * 60); i++) klatka(); };
  const mysz = (typ, x, y) => { for (const f of cv.sluch[typ] || []) f({ clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', preventDefault() {}, ...(typ === 'pointerup' ? { buttons: 0 } : { buttons: 1 }) }); };
  const scena = (id) => wedlugId.get('sceny').dzieci.find((b) => b.dataset.scena === id).onclick();
  const gosc = (m) => { for (const f of glob.message) f({ source: okno.parent, data: { jaskinia: 1, ...m } }); };
  // ręka: łapie kulę tam, gdzie jest, i pcha ją pod kątem odch (stopnie od kierunku „w bok”) z prędkością w punktach ekranu na sekundę
  const rzut = (b, strona, odch, predk, trwaKlatek = 10) => {
    let [x, y] = S.naEkran(b.x, b.y); const kat = Math.atan2(b.y - E.SY, b.x - E.SX) + strona * (Math.PI / 2) + odch * Math.PI / 180;
    mysz('pointerdown', x, y); klatka(); klatka();
    for (let i = 1; i <= trwaKlatek; i++) { const v = predk * Math.min(1, i / trwaKlatek * 2.2) / 60; x += Math.cos(kat) * v; y += Math.sin(kat) * v; mysz('pointermove', x, y); klatka(); }
    mysz('pointerup', x, y);
  };
  return { S, E, minelo, klatka, mysz, scena, gosc, rzut, wyslane, el: (id) => wedlugId.get(id), grawitacja: (i) => wedlugId.get('grawitacje').dzieci[i].onclick() };
}
const narzedzie = (o, id) => o.el('narzedzia').dzieci.find((b) => b.dataset.id === id).onclick();
// ile jest wszystkiego: 1 piasek, 2 mokry piasek, 3 woda; w komórkach stołu i w locie razem
const materia = (o) => { let n = 0; for (const t of o.E.typ) if (t === 1 || t === 2 || t === 3) n++; return n + o.E.ziaren; };
// ręka jedzie po kole wokół planety: promień w komórkach, od kąta, o kąt (radiany), w tylu klatkach
const poKole = (o, r, od, oIle, klatek) => { const p = (k) => o.S.naEkran(o.E.SX + Math.cos(k) * r, o.E.SY + Math.sin(k) * r); o.mysz('pointerdown', ...p(od)); for (let i = 1; i <= klatek; i++) { o.mysz('pointermove', ...p(od + oIle * i / klatek)); o.klatka(); } o.mysz('pointerup', ...p(od + oIle)); };
const odSrodka = (o, b) => Math.hypot(b.x - o.E.SX, b.y - o.E.SY);
const bezInnych = (o, b) => { o.E.bryly.splice(0, o.E.bryly.length, b); return b; };

test('SM1. scena Planeta: trzy księżyce krążą minutę i żaden nie spada ani nie odlatuje', () => {
  const o = otworz(); o.scena('planeta');
  const przed = o.E.bryly.map((b) => odSrodka(o, b)); o.minelo(60);
  assert.equal(o.E.bryly.length, 3);
  o.E.bryly.forEach((b, i) => { assert.ok(Math.abs(b.obieg) > 2 * Math.PI * 7, `${b.rodzaj}: ${(Math.abs(b.obieg) / 2 / Math.PI).toFixed(1)} okrążeń`); assert.ok(Math.abs(odSrodka(o, b) - przed[i]) < przed[i] * 0.16); });
});

test('SM2. kula pchnięta w bok wchodzi na orbitę: różne kąty, siły i strony, z pomocą włączoną od początku', () => {
  const o = otworz(); let ile = 0;
  for (const odch of [-40, -20, 0, 20, 40]) for (const predk of [500, 900, 1600]) for (const strona of [1, -1]) {
    o.scena('planeta'); const b = bezInnych(o, o.E.bryly[1]), opis = `odchył ${odch}, ${predk} px/s, strona ${strona}`; o.klatka();
    o.rzut(b, strona, odch, predk); assert.equal(b.tor.los, 'orbita', opis); ile++;
    for (let i = 0; i < b.tor.pkt.length; i += 2) assert.ok(Math.hypot(b.tor.pkt[i] - o.E.SX, b.tor.pkt[i + 1] - o.E.SY) > o.E.rPlanety + b.r, opis + ': nie zawadza o planetę');
  }
  assert.equal(ile, 30);
});

test('SM3. zapowiedź mówi prawdę: kula leci dokładnie torem, który był narysowany przy puszczeniu', () => {
  const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[2]); o.klatka();
  o.rzut(b, 1, 12, 900); const tor = b.tor.pkt.slice(), start = { x: b.x, y: b.y };
  assert.deepEqual([tor[0], tor[1]], [start.x, start.y]);
  for (let k = 1; k <= 60; k++) { o.klatka(); o.klatka(); assert.ok(Math.hypot(b.x - tor[2 * k], b.y - tor[2 * k + 1]) < 1e-6, `krok ${2 * k}`); }
});

test('SM4. pomoc nie wyręcza: puszczona bez rozpędu spada, rzucona prosto w planetę trafia w planetę, a bez pomocy liczy się sama ręka', () => {
  for (const [odch, predk] of [[0, 0], [90, 1200]]) { // strona +1 i 90 stopni: prosto do środka
    const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[1]); o.klatka();
    o.rzut(b, 1, odch, predk, predk ? 10 : 14); assert.equal(b.tor.los, 'spadnie');
    o.minelo(6); assert.ok(odSrodka(o, b) < o.E.rPlanety + b.r + 2, 'leży na planecie');
  }
  const o = otworz(); o.scena('planeta'); o.el('bPomoc').onclick(); assert.equal(o.S.stan().pomoc, false);
  const b = bezInnych(o, o.E.bryly[1]); o.klatka(); o.rzut(b, 1, 0, 3200); assert.equal(b.tor.los, 'ucieknie');
  o.minelo(12); assert.equal(o.E.bryly.length, 0, 'uciekła w kosmos');
});

test('SM5. orbita wraca z pamięci: zapis w JSON, nowe okno i kule krążą dalej tymi samymi torami, także poza stołem', () => {
  const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[0]); o.klatka(); o.rzut(b, -1, 0, 1500);
  for (let i = 0; i < 900 && b.y > -b.r && b.y < o.E.H + b.r && b.x > -b.r && b.x < o.E.W + b.r; i++) o.klatka();
  assert.ok(b.x < 0 || b.x > o.E.W || b.y < 0 || b.y > o.E.H, 'jest poza stołem');
  const zapis = JSON.parse(JSON.stringify(o.S.zrzutStanu())), bylo = odSrodka(o, b);
  const n = otworz(); n.gosc({ type: 'restore', state: zapis });
  const c = n.E.bryly[0]; assert.ok(Math.abs(odSrodka(n, c) - bylo) < 0.2); n.minelo(30);
  assert.equal(c.tor.los, 'orbita'); assert.ok(Math.abs(c.obieg) > 2 * Math.PI);
  assert.ok(JSON.stringify(zapis).length < 65536);
});

test('SM6. zmiana grawitacji zabiera kule z kosmosu z powrotem na stół', () => {
  const o = otworz(); o.scena('planeta'); const b = o.E.bryly[0]; b.x = -260; b.y = 400; b.vx = b.vy = 0; b.tor = null;
  o.grawitacja(0); o.minelo(2);
  for (const k of o.E.bryly) assert.ok(k.x >= k.r && k.x <= o.E.W - k.r && k.y >= k.r && k.y <= o.E.H - k.r, `${k.rodzaj}: ${k.x.toFixed(0)}, ${k.y.toFixed(0)}`);
  assert.equal(o.el('sekcjaOrbita').hidden, true);
});

test('SM8. piasek sypany w bok zostaje pierścieniem, a sypany ręką, która stoi, spada na planetę', () => {
  const o = otworz(); o.scena('planeta'); o.E.bryly.length = 0; narzedzie(o, 'piasek');
  poKole(o, 70, 0, 2, 50); const nasypane = o.E.ziaren; assert.ok(nasypane > 250, `${nasypane} ziaren`);
  o.minelo(25); assert.ok(o.E.ziaren > nasypane * 0.7, `po 25 s leci ${o.E.ziaren} z ${nasypane}`);
  const katy = new Set(); for (let i = 0; i < o.E.ziaren; i++) { assert.ok(Math.hypot(o.E.zx[i] - o.E.SX, o.E.zy[i] - o.E.SY) > o.E.rPlanety); katy.add(Math.floor((Math.atan2(o.E.zy[i] - o.E.SY, o.E.zx[i] - o.E.SX) + Math.PI) / (Math.PI / 6))); }
  assert.ok(katy.size >= 11, `pierścień otacza planetę: ${katy.size} z 12 części koła`);
  const s = otworz(); s.scena('planeta'); s.E.bryly.length = 0; narzedzie(s, 'piasek'); poKole(s, 70, 0, 0, 30); assert.ok(s.E.ziaren > 100); s.minelo(4); assert.equal(s.E.ziaren, 0);
});

test('SM9. uderzenie wybija koronę, a materii nie ubywa ani nie przybywa', () => {
  const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[0]), ile = materia(o); o.klatka();
  o.rzut(b, 1, 90, 1400); let najwiecej = 0, najwyzej = 0;
  for (let i = 0; i < 240; i++) { o.klatka(); najwiecej = Math.max(najwiecej, o.E.ziaren); for (let k = 0; k < o.E.ziaren; k++) najwyzej = Math.max(najwyzej, Math.hypot(o.E.zx[k] - o.E.SX, o.E.zy[k] - o.E.SY)); assert.equal(materia(o), ile, `klatka ${i}`); }
  assert.ok(najwiecej > 60, `w powietrzu najwyżej ${najwiecej}`); assert.ok(najwyzej > o.E.rPlanety + 15, `do ${najwyzej.toFixed(0)} od środka`);
  o.minelo(6); assert.equal(o.E.ziaren, 0, 'wszystko spadło');
});

test('SM10. ręka bez kuli zagarnia ocean i ciska wodą', () => {
  const o = otworz(); o.scena('planeta'); o.E.bryly.length = 0; const ile = materia(o);
  poKole(o, 40, 0, 1.2, 14); assert.ok(o.E.ziaren > 10, `${o.E.ziaren} kropli`); assert.equal(materia(o), ile);
});

test('SM12. pełny stół materii w locie (ponad 1500 ziaren, ręka sypie do 2000) mieści się w zapisie pracy domu, a dawny zapis w liczbach dalej się wczytuje', () => {
  const o = otworz(); o.scena('planeta'); narzedzie(o, 'piasek'); for (let i = 0; i < 14; i++) poKole(o, 52 + i * 5, i, 3, 60); o.minelo(0.5);
  const st = JSON.parse(JSON.stringify(o.S.zrzutStanu())), rozmiar = JSON.stringify(st).length;
  assert.ok(o.E.ziaren > 1600, `leci ${o.E.ziaren}`); assert.ok(rozmiar < 65536, `${rozmiar} znaków`);
  const n = otworz(); n.gosc({ type: 'restore', state: st }); assert.equal(n.E.ziaren, o.E.ziaren);
  // zapis sprzed 17 XII: liczby w tablicach p, m, w
  const stary = { ...st, w_locie: { p: [0, -400, 150, 0, 0, 400, -150, 0], m: [], w: [] } };
  const s = otworz(); s.gosc({ type: 'restore', state: stary }); assert.equal(s.E.ziaren, 2);
});
test('SM11. pierścień wraca z pamięci, mieści się w zapisie, a po wyjściu z Planety spada na stół', () => {
  const o = otworz(); o.scena('planeta'); narzedzie(o, 'piasek'); for (let i = 0; i < 6; i++) poKole(o, 60 + i * 8, i, 3, 60); o.minelo(1);
  const zapis = JSON.parse(JSON.stringify(o.S.zrzutStanu())), rozmiar = JSON.stringify(zapis).length; assert.ok(o.E.ziaren > 1200, `leci ${o.E.ziaren}`); assert.ok(rozmiar < 60000, `${rozmiar} znaków`);
  const n = otworz(); n.gosc({ type: 'restore', state: zapis }); assert.equal(n.E.ziaren, o.E.ziaren, 'wraca każde ziarno (do 17 XII ponad 1500 wracało co drugie)');
  n.minelo(5); assert.ok(n.E.ziaren > 500); n.grawitacja(0); assert.equal(n.E.ziaren, 0); n.minelo(1);
});

test('SM7. stuknięcie w kosmosie zmienia tor, ale z pomocą żadnej kuli nie strąca', () => {
  const o = otworz(); o.scena('planeta'); const [a, b] = o.E.bryly; o.E.bryly.length = 2; o.klatka();
  // naprzeciw siebie na tym samym kole
  const v = Math.hypot(b.vx, b.vy); a.x = o.E.SX + 86; a.y = o.E.SY; a.vx = 0; a.vy = -v; a.tor = null; b.x = o.E.SX - 86; b.y = o.E.SY; b.vx = 0; b.vy = -v; b.tor = null;
  o.minelo(40);
  for (const k of [a, b]) { assert.equal(k.tor.los, 'orbita', k.rodzaj); assert.ok(odSrodka(o, k) > o.E.rPlanety + k.r); }
});

test('SM13. krótkie zawahanie przed puszczeniem (150–185 ms) nie kasuje orbity, a długie zatrzymanie (>240 ms) upuszcza kulę', () => {
  const rzutZPauza = (pauzaKlatek) => {
    const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[1]); o.klatka();
    let [x, y] = o.S.naEkran(b.x, b.y);
    const kat = Math.atan2(b.y - o.E.SY, b.x - o.E.SX) + Math.PI / 2;
    o.mysz('pointerdown', x, y); o.klatka(); o.klatka();
    for (let i = 1; i <= 10; i++) { const v = 900 * Math.min(1, i / 10 * 2.2) / 60; x += Math.cos(kat) * v; y += Math.sin(kat) * v; o.mysz('pointermove', x, y); o.klatka(); }
    for (let i = 0; i < pauzaKlatek; i++) { o.mysz('pointermove', x, y); o.klatka(); }
    o.mysz('pointerup', x, y);
    return b.tor.los;
  };
  assert.equal(rzutZPauza(9), 'orbita', 'pauza 150 ms przed puszczeniem powinna zachować orbitę');
  assert.equal(rzutZPauza(11), 'orbita', 'pauza 183 ms (z narzutem systemu) nadal zachowuje orbitę');
  assert.equal(rzutZPauza(16), 'spadnie', 'zatrzymanie ręki na >250 ms nadal upuszcza kulę');
  // lostpointercapture przy wciśniętym przycisku (buttons=1) nie może przedwcześnie upuścić kuli w trakcie rzutu
  const o = otworz(); o.scena('planeta'); const b = bezInnych(o, o.E.bryly[1]); o.klatka();
  let [x, y] = o.S.naEkran(b.x, b.y);
  const kat = Math.atan2(b.y - o.E.SY, b.x - o.E.SX) + Math.PI / 2;
  o.mysz('pointerdown', x, y); o.klatka();
  o.mysz('lostpointercapture', x, y); // buttons: 1 w pomocniku mysz()
  for (let i = 1; i <= 10; i++) { const v = 900 * Math.min(1, i / 10 * 2.2) / 60; x += Math.cos(kat) * v; y += Math.sin(kat) * v; o.mysz('pointermove', x, y); o.klatka(); }
  o.mysz('pointerup', x, y);
  assert.equal(b.tor.los, 'orbita', 'utrata capture przy wciśniętym przycisku nie przerywa rzutu');
});

test('SM14. grawitacja Do środka nie dubluje nazwy sceny Planeta, podpowiada przejście na Tamie i znika po dotknięciu płótna', () => {
  const o = otworz();
  assert.equal(o.el('grawitacje').dzieci[3].textContent, 'Do środka');
  assert.equal(o.el('sceny').dzieci.find((b) => b.dataset.scena === 'planeta').textContent, 'Planeta');
  o.grawitacja(3);
  const baner = o.el('banerWersji');
  assert.equal(baner.classList.contains('on'), true);
  const guzik = baner.dzieci.find((d) => d.tagName === 'BUTTON');
  assert.ok(guzik, 'baner daje przycisk przejścia na scenę Planeta');
  guzik.click();
  assert.equal(o.S.stan().scena, 'planeta');
  assert.ok(o.E.rPlanety >= 30);
  // baner znikający po pierwszym dotknięciu płótna
  o.scena('planeta');
  assert.equal(baner.classList.contains('on'), true);
  const [x, y] = o.S.naEkran(o.E.SX + 90, o.E.SY);
  o.mysz('pointerdown', x, y); o.mysz('pointerup', x, y);
  assert.equal(baner.classList.contains('on'), false);
});

test('SM15. Pomoc w orbicie siedzi na dole panelu (nie przesuwa narzędzi ani scen) i telefon ma cele dotyku >= 40 px', () => {
  assert.ok(HTML.indexOf('id="sekcjaAkcje"') < HTML.indexOf('id="sekcjaOrbita"'), 'sekcjaOrbita nie powinna wypychać scen ani narzędzi');
  const portret = HTML.slice(HTML.indexOf('@media (max-width: 560px) and (orientation: portrait)'));
  for (const selektor of ['#grawitacje button.btn', '.sceny-i-akcje button.btn', '#sekcjaAkcje button.btn', '#sekcjaOrbita button.btn']) {
    const blok = portret.slice(portret.indexOf(selektor), portret.indexOf(selektor) + 140);
    assert.ok(blok.includes('min-height: 40px'), selektor + ' na telefonie ma min-height: 40px');
  }
});

test('SM16. po zniknięciu banera po czasie (8 s) przycisk znika z DOM i traci fokus/klikalność (uwaga Krzemienia)', () => {
  const o = otworz();
  o.grawitacja(3); // Tama -> Do środka: baner z przyciskiem „Scena Planeta” na 7,5 s
  const baner = o.el('banerWersji');
  assert.equal(baner.classList.contains('on'), true);
  assert.equal(baner.hidden, false);
  assert.ok(baner.dzieci.some((d) => d.tagName === 'BUTTON'), 'podczas wyświetlania baner ma przycisk');
  o.minelo(8); // po 8 s zegar wywołuje ukryjBaner()
  assert.equal(baner.classList.contains('on'), false);
  assert.equal(baner.hidden, true);
  assert.equal(baner.inert, true);
  assert.equal(baner.dzieci.length, 0, 'ukryty baner nie zostawia przycisku w DOM');
  assert.equal(o.S.stan().scena, 'tama');
  assert.ok(HTML.includes('.baner-wersji.on .baner-btn { pointer-events: auto'), 'pointer-events: auto tylko przy aktywnym .on');
  assert.ok(HTML.includes('.baner-wersji[hidden] { display: none; }'), '[hidden] wyłącza display: flex');
});
