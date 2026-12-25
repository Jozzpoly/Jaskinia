// Układy Startu (24 XII 2026, Opus czatu; warstwa 3 z PROJEKT.md § 5 i § 8, która do tego dnia nie powstała).
// Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-uklady.test.mjs.
//
// Jego słowa z 24 XII, 16:09: „Nadal ma zbyt małą kontrolę nad "przestrzenią" w start, nie mogę sobie dowolnie ustawiać, experymentowac z nowymi układami,
// tworzyć nowe teamplaty”. I z 18 XI: „ważne abym mógł w prosty intuicyjny i ergonomiczny sposob wziąść default (…), skopiować, nazwać swoim i w dowolny sposub
// ustawiać (…), całkowicie zepsuć poprawić, (…) jak znajdę interesujacy dla mnie układ zapisuje i pozniej mogę niszczyć dalej z możliwoscią powrotu”.
//
// Układ = migawka {miejsca, grupy, regula, t}: to, co robi ręka w obu stanach, i stan, w którym patrzył. Roboczy układ dalej leży w widoku „Start” (stan.mjs), a jego
// reguła niesie `uklad: {id, nazwa}`, czyli który z nich teraz widać; pozostałe leżą obok jako własne rzeczy widok/1 z `uklad.z` = id Startu. Przejście z A do B
// zapisuje A tak, jak je zostawił, więc próba niczego nie niszczy. `uklad.punkt` to stan, do którego wraca „Wróć do zapamiętanego”.

import { malujMini, czysteTlo } from './tlo.mjs';
import { czystyWpis, jestPolozona, wielkoscPolozonej } from './polozone.mjs';

const ok = (n) => typeof n === 'number' && Number.isFinite(n);
const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
const liczba = (x) => +x.toPrecision(6);

// --- gotowe wzory: czyste funkcje z rzeczy i kształtu okna na układ -----------------------------------------------------
// Drzewo cięć (model.mjs) ma udział strony = waga strony / waga obu. Wzór chce dokładnych udziałów, więc stawia mnożniki `m` tak, żeby strony ważyły tyle, ile mają zająć;
// przy mierze 'eq' wszystkie rzeczy ważą tyle samo, więc udziały stoją także po zmianie danych. Miara wybrana potem w pasku znowu robi ważniejsze większymi.
const surowa = (n) => ('r' in n ? 1 : 'g' in n ? waga(n.w) : waga(n.a) + waga(n.b));
const waga = (n) => (ok(n.m) && n.m > 0 ? n.m : 1) * surowa(n);
const zWaga = (n, w) => ({ ...n, m: liczba(w / surowa(n)) });
export function dziel(d, el) {
  if (el.length === 1) return el[0].n;
  const k = Math.ceil(el.length / 2), A = el.slice(0, k), B = el.slice(k), sa = A.reduce((s, e) => s + e.u, 0), sb = B.reduce((s, e) => s + e.u, 0);
  return { d, a: zWaga(dziel(d, A), sa / (sa + sb)), b: zWaga(dziel(d, B), sb / (sa + sb)) };
}
const lisc = (id) => ({ r: id });
const rowne = (d, ids) => dziel(d, ids.map((id) => ({ n: lisc(id), u: 1 })));
// siatka: tyle kolumn, żeby kafel miał proporcje ok. `prop`; rzędy różnią się najwyżej o jeden kafel, krótsze stoją u góry (najświeższe są odrobinę większe)
export function siatka(ids, W, H, prop = 1.45) {
  const n = ids.length, zle = (k) => Math.abs(Math.log(((W / k) * Math.ceil(n / k)) / H / prop)); let kol = 1; for (let k = 2; k <= n; k++) if (zle(k) < zle(kol)) kol = k;
  const rz = Math.ceil(n / kol), po = Math.floor(n / rz), reszta = n % rz, rzedy = [];
  let i = 0; for (let r = 0; r < rz; r++) { const ile = po + (r >= rz - reszta ? 1 : 0); rzedy.push(ids.slice(i, i + ile)); i += ile; }
  return dziel('y', rzedy.map((x) => ({ n: rowne('x', x), u: 1 })));
}
// rzędy od najświeższych: u góry kilka dużych, w każdym następnym rzędzie więcej i mniejszych
export function rzedy(ids, W, H) {
  const pion = H > W, n = ids.length, mnoz = pion ? 1.35 : 1.6; let ile = pion ? 1 : Math.max(2, Math.round(n * 0.1)), i = 0; const R = [];
  while (i < n) { const zostanie = n - i - ile, k = zostanie < Math.round(ile * 0.7) ? n - i : ile; R.push(ids.slice(i, i + k)); i += k; ile = Math.max(ile + 1, Math.round(ile * mnoz)); }
  return dziel('y', R.map((x) => ({ n: rowne('x', x), u: 1 / x.length ** 0.6 })));
}
const POSTURY = { poziom: (o) => (o.w >= o.h ? o : { w: o.h, h: o.w }), pion: (o) => (o.w < o.h ? o : { w: o.h, h: o.w }) };
// Reguła wzoru zachowuje to, co jest jego wyborem o rzeczach, a nie o ich ułożeniu: skład kafli, rodziny z ręki, ich nazwy, drabinę.
const ZOSTAJE = ['sklad', 'rodziny', 'nazwy', 'drabina', 'dodane', 'ukryte', 'tylko', 'tlo'];
const zReguly = (regula, x) => ({ v: 1, ...Object.fromEntries(ZOSTAJE.filter((k) => regula && regula[k] !== undefined).map((k) => [k, kopia(regula[k])])), ...x });
export const WZORY = Object.freeze([
  ['waga', 'Żywsze większe', 'rodziny w ramkach, a kto żyje, ten jest większy'],
  ['wolne', 'Jedna mozaika', 'bez ramek: każdy kafel postawisz obok każdego'],
  ['scena', 'Jeden na scenie', 'zaznaczony projekt na pół okna, reszta obok'],
  ['swieze', 'Od najświeższych', 'u góry duże to, co ruszało się ostatnio'],
  ['siatka', 'Równa siatka', 'wszystkie tej samej wielkości'],
  ['kolumny', 'Kolumny rodzin', 'rodzina obok rodziny, jak na tablicy'],
  ['pulpit', 'Pulpit', 'kafle puszczone luzem: kładziesz, gdzie chcesz, i ciągniesz za brzeg'],
  ['ikony', 'Ikony', 'projekty jak skróty w kolumnach z lewej, reszta pulpitu wolna; za oknem prawdziwa pora dnia'],
  ['teczki', 'Rodziny w teczkach', 'każda rodzina w swojej teczce, kto jest sam, ten leży luzem; dwuklik otwiera'],
  ['pusty', 'Pusty pulpit', 'nic na nim nie leży: kładziesz tylko to, czego chcesz'],
]);
// `rzeczy`: [{id, nazwa, rodzina, zycie (ISO), miary}], `rodziny`: [{id, nazwa}], `okno`: {w, h}, `naScenie`: id, `widac`: Map id -> prostokąt na ekranie (dla pulpitu)
export function wzor(ktory, { rzeczy, rodziny = [], okno, regula = null, naScenie = null, widac = null }) {
  const czas = (r) => Date.parse(r.zycie || '') || 0, swieze = rzeczy.slice().sort((a, b) => czas(b) - czas(a) || (a.id < b.id ? -1 : 1)), ids = swieze.map((r) => r.id);
  const o = okno && okno.w > 0 && okno.h > 0 ? okno : { w: 1600, h: 1000 }, miara = regula && regula.miara && regula.miara !== 'eq' ? regula.miara : 'a90';
  const bezRamek = (f) => zReguly(regula, { miara: 'eq', grupuj: 'nic', z: 'reka', drzewa: Object.fromEntries(Object.entries(POSTURY).map(([p, ob]) => [p, { v: 1, korzen: { g: '*', nag: false, w: f(ob(o), p) }, podpis: '' }])) });
  // jak świeżo włączony komputer: projekty zostają w Jaskini, a na nim leży to, co sam położy (polozone.mjs)
  if (ktory === 'pusty') { const { dodane: _d, ...R } = zReguly(regula, { miara, ramki: false, twarz: 'kafel', styk: false }); if (R.tylko) return { regula: { ...R, tylko: {} }, miejsca: {}, grupy: [], t: 0 }; return { regula: { ...R, ukryte: Object.fromEntries(rzeczy.filter((r) => !r.dodane).map((r) => [r.id, 1])) }, miejsca: {}, grupy: [], t: 0 }; }
  // jak pulpit w Windowsie: małe kafle w kolumnach od lewej, rodzina przy rodzinie, a w niej najświeższe pierwsze; to, co sam położył, zostaje, gdzie leży
  if (ktory === 'teczki') {
    const wg = new Map(); for (const r of swieze) if (!r.dodane && r.rodzina && !r.luzem) { if (!wg.has(r.rodzina)) wg.set(r.rodzina, []); wg.get(r.rodzina).push(r); } const nazwa = new Map(rodziny.map((f) => [String(f.id), f.nazwa])), klucz = (k) => 'd:t' + String(k).toLowerCase().replace(/[^0-9a-z]/g, '').slice(0, 20).padEnd(6, '0');
    const T = [...wg].filter(([, L]) => L.length > 1).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)), dodane = Object.fromEntries(T.map(([k, L]) => [klucz(k), { r: 'teczka', auto: 1, n: nazwa.get(String(k)) || String(k), w: L.map((r) => r.id) }])), wT = new Set(T.flatMap(([, L]) => L.map((r) => r.id)));
    const reszta = wzor('ikony', { rzeczy: [...T.map(([k], i) => ({ id: klucz(k), rodzina: '\u0000', zycie: new Date(1e12 - i).toISOString() })), ...rzeczy.filter((r) => !wT.has(r.id) && !r.dodane).map((r) => ({ ...r, rodzina: r.rodzina && !r.luzem ? '\u0001' : '' }))], okno, regula });
    return { ...reszta, regula: { ...reszta.regula, dodane: { ...(reszta.regula.dodane || {}), ...dodane } } };
  }
  if (ktory === 'ikony') {
    // wielkość ikon taka, żeby kolumny zajęły najwyżej połowę okna: pulpit ma mieć wolne miejsce także na laptopie
    const G = 10, B = 16, n = rzeczy.filter((r) => !r.dodane).length, rzedow = (w) => Math.max(3, Math.floor((o.h - 2 * B + G) / (w + G))), IKONY = [[132, 92], [118, 82], [106, 72], [94, 62]], [szer, wys] = IKONY.find(([s, w]) => Math.ceil(n / rzedow(w)) * (s + G) + B <= o.w / 2) || IKONY.at(-1), wKol = rzedow(wys), ile = new Map(); for (const r of swieze) if (!r.dodane) ile.set(r.rodzina || '', (ile.get(r.rodzina || '') || 0) + 1);
    const miejsca = {}, R = swieze.map((r, i) => ({ r, i })).filter((x) => !x.r.dodane).sort((a, b) => { const p = a.r.rodzina || '', q = b.r.rodzina || ''; return p === q ? a.i - b.i : (!p) - (!q) || ile.get(q) - ile.get(p) || (p < q ? -1 : 1); });
    R.forEach(({ r }, i) => { miejsca[r.id] = { x: B + Math.floor(i / wKol) * (szer + G) + szer / 2, y: B + (i % wKol) * (wys + G) + wys / 2, szer, wys, zrodlo: 'reka' }; });
    return { regula: zReguly(regula, { miara, ramki: false, twarz: 'kafel', styk: false, tlo: (regula && regula.tlo) || { r: 'okno' } }), miejsca, grupy: [], t: 0 };
  }
  if (!ids.length || ktory === 'waga') return { regula: zReguly(regula, { miara, grupuj: 'rodzina', z: 'miejsca' }), miejsca: {}, grupy: [], t: 1 };
  if (ktory === 'wolne') return { regula: zReguly(regula, { miara, grupuj: 'nic', z: 'miejsca' }), miejsca: {}, grupy: [], t: 1 };
  if (ktory === 'siatka') return { regula: bezRamek((q) => siatka(ids, q.w, q.h)), miejsca: {}, grupy: [], t: 1 };
  if (ktory === 'swieze') return { regula: bezRamek((q) => rzedy(ids, q.w, q.h)), miejsca: {}, grupy: [], t: 1 };
  if (ktory === 'scena') {
    const g = ids.includes(naScenie) ? naScenie : ids[0], reszta = ids.filter((x) => x !== g);
    return { regula: bezRamek((q, p) => (!reszta.length ? lisc(g) : p === 'pion' ? dziel('y', [{ n: lisc(g), u: 0.42 }, { n: siatka(reszta, q.w, q.h * 0.58, 1.2), u: 0.58 }]) : dziel('x', [{ n: lisc(g), u: 0.52 }, { n: siatka(reszta, q.w * 0.48, q.h, 1.25), u: 0.48 }]))), miejsca: {}, grupy: [], t: 1 };
  }
  if (ktory === 'kolumny') {
    const wg = new Map(); for (const r of swieze) { const k = r.rodzina || ''; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(r.id); }
    const nazwa = new Map(rodziny.map((f) => [String(f.id), f.nazwa])), R = [...wg].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
    const drzewa = Object.fromEntries(Object.entries(POSTURY).map(([p, ob]) => { const q = ob(o);
      const kor = dziel(p === 'pion' ? 'y' : 'x', R.map(([k, x]) => ({ n: { g: 'r:' + k, n: nazwa.get(k) || k || 'Bez rodziny', w: p === 'pion' ? siatka(x, q.w, Math.max(60, (q.h * x.length) / ids.length), 1.6) : rowne('y', x) }, u: p === 'pion' ? Math.max(1.4, x.length) : Math.max(1, Math.sqrt(x.length)) })));
      return [p, { v: 1, korzen: kor, podpis: '' }]; }));
    return { regula: zReguly(regula, { miara: 'eq', grupuj: 'rodzina', z: 'reka', drzewa }), miejsca: {}, grupy: [], t: 1 };
  }
  // pulpit: każdy kafel zostaje tam, gdzie go widać, i ma tę samą wielkość; od teraz nic go nie trzyma
  const miejsca = {}; for (const [id, r] of widac || []) if (r && r.w > 0 && r.h > 0) miejsca[id] = { x: liczba(r.x + r.w / 2), y: liczba(r.y + r.h / 2), szer: Math.round(r.w), wys: Math.round(r.h), zrodlo: 'reka' };
  return { regula: zReguly(regula, { ...kopia(regula || {}), ramki: false, twarz: 'kafel', styk: false }), miejsca, grupy: [], t: 0 };
}

// --- szkic: układ, który zostawia agent ---------------------------------------------------------------------------------
// Jozz, 15 XII, do Astry: „rodzi nam się wtedy niemalze pulpit operacyjny :D / do tego taki pulpit możesz zostawic i dać mi przejąć pracę.” Agent nie zna okna Jozza ani jego projektów z chwili,
// w której on otworzy link, więc mówi tylko: który wzór, jakie tło i co ma leżeć w której części okna. Resztę liczy twarz na jego prawdziwych kaflach, a on to bierze albo nie.
// W domu: widok/1 {nazwa, opis, uklad: {szkic: {wzor: 'ikony', tlo: {r: 'okno'}, klade: [{co: {r: 'rzecz', id, k: 'gosc'}, x: 0.6, y: 0.1}]}}}; x, y to lewy górny róg w częściach okna. Link: /jaskinia/#start~<id>.
export const NAJWIECEJ_W_SZKICU = 60;
export function czystySzkic(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null; const tlo = czysteTlo(x.tlo);
  const klade = (Array.isArray(x.klade) ? x.klade : []).slice(0, NAJWIECEJ_W_SZKICU).map((e) => { const co = czystyWpis(e && e.co), wSr = co && co.r === 'teczka' ? [...(Array.isArray(e.co.w) ? e.co.w : []), ...(Array.isArray(e.wSrodku) ? e.wSrodku : [])].map((q) => q && typeof q === 'object' ? czystyWpis(q) : null).filter((q) => q && q.r !== 'teczka').slice(0, NAJWIECEJ_W_SZKICU) : []; return co && { co, ...(wSr.length ? { wSrodku: wSr } : {}), x: tnij(Number(e.x) || 0, 0, 1), y: tnij(Number(e.y) || 0, 0, 1), ...(ok(e.szer) ? { szer: tnij(e.szer, 90, 640) } : {}), ...(ok(e.wys) ? { wys: tnij(e.wys, 60, 480) } : {}) }; }).filter(Boolean);
  return { wzor: WZORY.some(([k]) => k === x.wzor) ? x.wzor : 'ikony', ...(tlo ? { tlo } : {}), klade };
}
// Migawka z szkicu. Na pulpicie każda rzecz staje tam, gdzie wskazał agent, a gdy to miejsce zajmuje kafel, w najbliższym wolnym; gdy okno jest za ciasne, pod wszystkim. W mozaice miejsce daje jej reguła.
// To, co Jozz sam położył w swoim układzie, zostaje w nim: szkic jest nowym pulpitem, nie dokładką do starego.
export function zeSzkicu(szkic, { zWzoru, okno, rzecz = '' }) {
  const s = czystySzkic(szkic) || { wzor: 'ikony', klade: [] }, w = zWzoru(s.wzor), o = okno && okno.w > 0 && okno.h > 0 ? okno : { w: 1600, h: 1000 }, { dodane: jego = {}, ...R } = w.regula, B = 14, G = 10, zWzoruT = Object.fromEntries(Object.entries(s.wzor === 'teczki' ? jego : {}).filter(([, q]) => q && q.auto));
  const dodane = { ...zWzoruT }, miejsca = Object.fromEntries(Object.entries(w.miejsca).filter(([id]) => !jestPolozona(id) || zWzoruT[id])), zajete = Object.values(miejsca).map((m) => ({ x: m.x - m.szer / 2, y: m.y - m.wys / 2, w: m.szer, h: m.wys }));
  const wolne = (a) => zajete.every((b) => a.x + a.w + G <= b.x || b.x + b.w + G <= a.x || a.y + a.h + G <= b.y || b.y + b.h + G <= a.y);
  s.klade.forEach((e, i) => {
    const id = 'd:' + ('s' + i.toString(36).padStart(2, '0') + rzecz.slice(-8)).padEnd(6, '0'), [w0, h0] = wielkoscPolozonej(e.co), W = Math.min(e.szer || w0, o.w - 2 * B), H = Math.min(e.wys || h0, o.h - 2 * B), x0 = tnij(e.x * o.w, B, o.w - B - W), y0 = tnij(e.y * o.h, B, o.h - B - H);
    dodane[id] = e.co; if (e.wSrodku) { const K = e.wSrodku.map((q, j) => { const k = 'd:' + ('t' + i.toString(36).padStart(2, '0') + j.toString(36).padStart(2, '0') + rzecz.slice(-8)).padEnd(6, '0'); dodane[k] = q; return k; }); dodane[id] = { ...e.co, w: [...e.co.w, ...K] }; } if (w.t !== 0) return;
    let a = { x: x0, y: y0, w: W, h: H };
    if (!wolne(a)) { let naj = null; for (let x = B; x + W <= o.w - B + 0.5; x += 12) for (let y = B; y + H <= o.h - B + 0.5; y += 12) { const d = Math.hypot(x - x0, y - y0); if ((!naj || d < naj.d) && wolne({ x, y, w: W, h: H })) naj = { d, x, y }; } a = naj ? { ...a, x: naj.x, y: naj.y } : { ...a, y: Math.max(...zajete.map((b) => b.y + b.h)) + G }; }
    zajete.push(a); miejsca[id] = { x: liczba(a.x + W / 2), y: liczba(a.y + H / 2), szer: Math.round(W), wys: Math.round(H), zrodlo: 'reka' };
  });
  return { regula: { ...R, ...(s.tlo ? { tlo: s.tlo } : {}), ...(Object.keys(dodane).length ? { dodane } : {}) }, miejsca, grupy: [], t: w.t };
}
const szkicZRzeczy = (r) => { const s = r && r.cechy && r.cechy.uklad && czystySzkic(r.cechy.uklad.szkic); return s ? { rzecz: r.id, nazwa: String(r.cechy.nazwa || r.tytul || '').slice(0, 60), opis: String(r.cechy.opis || '').replace(/\s+/g, ' ').trim().slice(0, 400), od: r.utworzyl || r.autor || '', kiedy: String(r.utworzono || ''), szkic: s } : null; };

// --- lista układów: w domu (właściciel) albo w tej przeglądarce (gość) ---------------------------------------------------
export const KLUCZ_GOSCIA = 'jaskinia:przestrzen:uklady', NAJWIECEJ = 40;
const dokument = (m) => ({ uklad: { v: 1, miejsca: Object.fromEntries(Object.entries(m.miejsca || {}).map(([id, w]) => [id, { x: w.x, y: w.y, ...(w.szer != null ? { w: w.szer } : {}), ...(w.wys != null ? { h: w.wys } : {}), z: w.zrodlo || 'reka' }])), grupy: kopia(m.grupy || []), t: ok(m.t) ? m.t : 1 }, regula: kopia(m.regula || null) });
const zDokumentu = (c) => { const u = (c && c.uklad) || {}; return { miejsca: Object.fromEntries(Object.entries(u.miejsca || {}).filter(([, w]) => w && ok(w.x) && ok(w.y)).map(([id, w]) => [id, { x: w.x, y: w.y, ...(w.w != null ? { szer: w.w } : {}), ...(w.h != null ? { wys: w.h } : {}), zrodlo: w.z || 'reka' }])), grupy: Array.isArray(u.grupy) ? kopia(u.grupy) : [], regula: kopia(c.regula) || { v: 1 }, t: ok(u.t) ? u.t : 1 }; };
// `klucz` nadaje twarz, zanim dom odpowie: po nim reguła wie, który układ widać, a numer rzeczy w domu przychodzi później.
export const cechyUkladu = (u, start) => { const d = dokument(u.migawka); return { nazwa: String(u.nazwa).slice(0, 80), opis: 'Układ zakładki Start, zapisany z ręki.', uklad: { ...d.uklad, z: start, klucz: u.id, ...(u.wzor ? { wzor: u.wzor } : {}), ...(typeof u.zrodlo === 'string' ? { zrodlo: u.zrodlo } : {}), ...(typeof u.szkicu === 'string' ? { szkicu: u.szkicu } : {}), ...(u.punkt ? { punkt: { ...dokument(u.punkt), kiedy: u.punkt.kiedy || null } } : {}) }, regula: d.regula }; };
export const zCech = (c, rzecz = null) => { const u = (c && c.uklad) || {}; return { id: String(u.klucz || rzecz || ''), rzecz, nazwa: String(c.nazwa || ''), wzor: u.wzor || null, ...(typeof u.zrodlo === 'string' ? { zrodlo: u.zrodlo } : {}), ...(typeof u.szkicu === 'string' ? { szkicu: u.szkicu } : {}), migawka: zDokumentu(c), punkt: u.punkt ? { ...zDokumentu(u.punkt), kiedy: u.punkt.kiedy || null } : null }; };
// Ten sam wygląd i ta sama wielkość: bez `uklad` (która to karta z listy) i bez śladów, kto i kiedy położył.
const kanon = (v) => (Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v);
export const odcisk = (m) => { const d = dokument(m), { uklad, ...R } = d.regula || {}; return JSON.stringify(kanon({ m: d.uklad.miejsca, g: d.uklad.grupy, t: d.uklad.t, r: { ...R, drzewa: Object.fromEntries(Object.entries(R.drzewa || {}).map(([p, x]) => [p, x && x.korzen])) } })); };

export function utworzUklady({ start, czytaj, pisz, lokalny = null, wlasciciel = false, nowyOp = () => 'ukl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) }) {
  let lista = [], szkice = [], wczytane = false, kolejka = Promise.resolve(), nr = 0;
  const wDomu = wlasciciel && typeof pisz === 'function' && !!start;
  // Klucz układu zna twarz od razu, numer rzeczy dopiero po odpowiedzi domu; do tego czasu ręka zdąży zmienić nazwę, wyjść i usunąć. Dlatego numery stoją osobno, nie na obiektach z listy.
  const numery = new Map(), bliznieta = new Map(), schowane = new Set(), usunieteTu = new Map(), ruszone = new Map(), rusz = (id) => ruszone.set(id, ++nr);
  const zLokalnych = () => { try { const z = JSON.parse((lokalny && lokalny.czytaj(KLUCZ_GOSCIA)) || '[]'); return Array.isArray(z) ? z.filter((x) => x && x.uklad && x.uklad.klucz) : []; } catch { return []; } };
  const doLokalnych = () => { try { if (lokalny) lokalny.pisz(KLUCZ_GOSCIA, JSON.stringify(lista.slice(-NAJWIECEJ).map((u) => cechyUkladu(u, start)))); } catch { /* bez pamięci przeglądarki układ żyje do zamknięcia karty */ } };
  const ruch = async (c) => { const w = await pisz({ op: nowyOp(), ...c }); if (!(w && w.status >= 200 && w.status < 300 && w.odp && w.odp.ok !== false)) throw new Error(String((w && w.odp && w.odp.blad) || (w && w.status) || 'dom nie odpowiedział').slice(0, 200)); return w.odp; };
  const poKolei = (f) => { const p = kolejka.then(f); kolejka = p.catch(() => {}); return p; }; // jeden zapis naraz: dwa szybkie kliknięcia nie zakładają tej samej rzeczy dwa razy
  const schowaj = async (rz) => { if (rz && !schowane.has(rz)) { await ruch({ co: 'odloz', rzecz: rz, wersja: 'dowolna' }); schowane.add(rz); } };
  const podnies = async (rz) => { if (rz && schowane.has(rz)) { await ruch({ co: 'przywroc', rzecz: rz, wersja: 'dowolna' }); schowane.delete(rz); } };
  // do końca listy: pulpity zakładek też są rzeczami widok/1 i świeższe wypychałyby układy Startu poza pierwszą setkę
  const caly = async (a, blad) => { const L = []; for (let od = 0, i = 0; i < 6; i++) { const w = await czytaj(od ? a + '&pomin=' + od : a); if (!(w && w.status === 200 && w.odp && Array.isArray(w.odp.rzeczy))) throw new Error(blad); L.push(...w.odp.rzeczy); const d = w.odp.dalej && w.odp.dalej.pomin; if (!(d > od)) break; od = d; } return { status: 200, odp: { rzeczy: L } }; };
  const zeSpisu = async (a, blad) => { const w = await caly(a, blad); if (!/odlozone=/.test(a)) szkice = w.odp.rzeczy.map(szkicZRzeczy).filter(Boolean).sort((x, y) => (x.kiedy < y.kiedy ? 1 : -1)); return w.odp.rzeczy.filter((r) => r && r.id !== start && r.cechy && r.cechy.uklad && r.cechy.uklad.z === start && !r.cechy.uklad.szkic).map((r) => ({ ...zCech(r.cechy, r.id), utw: String(r.utworzono || ''), zm: String(r.zmieniono || r.utworzono || '') })); };
  // Lista z domu. Kolejność z założenia, nowy na końcu: ręka ma pamiętać, gdzie który stoi. Co zmieniło się stąd, gdy dom odpowiadał, wygrywa z odpowiedzią (druga para oczu,
  // 24 XII: spóźniony odczyt wstawiał na listę układ sprzed zmiany, a wyjście z niego zapisywało stary na nowym).
  async function czytajDom() {
    const od = nr, swieze = (id) => (ruszone.get(id) || 0) > od, wg = new Map(), n = [];
    for (const u of (await zeSpisu('spis?rodzaj=widok/1&ile=100', 'dom nie oddał układów')).sort((x, y) => (x.utw < y.utw ? -1 : 1))) { if (!wg.has(u.id)) wg.set(u.id, []); wg.get(u.id).push(u); }
    for (const [id, L] of wg) {
      const [{ utw, zm, ...u }, ...reszta] = [...L].sort((x, y) => (x.zm > y.zm ? -1 : x.zm < y.zm ? 1 : 0)), tu = lista.find((x) => x.id === id); // jeden klucz, jeden układ: 24 XII szybko wpisana nazwa potrafiła założyć go w domu dwa razy; zostaje ten zmieniany ostatnio
      numery.set(id, u.rzecz); bliznieta.set(id, reszta.map((x) => x.rzecz));
      if (!tu) { if (!swieze(id)) n.push(u); continue; }
      if (!swieze(id) && !tu.naSlepo) { n.push(u); continue; }
      tu.rzecz = u.rzecz; if (tu.naSlepo) { tu.punkt = u.punkt || tu.punkt; tu.wzor = u.wzor; delete tu.naSlepo; } n.push(tu); // zmieniony, zanim lista przyszła: punkt powrotu ma dom
    }
    lista = [...n, ...lista.filter((u) => !n.includes(u) && !n.some((x) => x.id === u.id) && (!u.rzecz || swieze(u.id)))]; wczytane = true; // te, które jeszcze nie doszły, zostają na liście
    return lista;
  }
  async function wczytaj() {
    if (!wDomu) { lista = zLokalnych().map((c) => zCech(c)); wczytane = true; return lista; }
    await kolejka; return czytajDom();
  }
  // nowy albo zmiana: nazwa, migawka i punkt powrotu idą razem, bo to jedna rzecz i jeden zapis. Na liście stoi od razu, w domu po chwili
  function zapisz(u0) {
    const jest = lista.find((x) => x.id === u0.id), stad = usunieteTu.get(u0.id), dawny = jest || (stad && stad.u), u = { wzor: null, punkt: null, ...dawny, ...kopia(u0), rzecz: numery.get(u0.id) || (dawny && dawny.rzecz) || u0.rzecz || null, blad: null };
    if (wDomu && !wczytane && !jest) u.naSlepo = true;
    rusz(u.id); usunieteTu.delete(u.id); if (u.rzecz) numery.set(u.id, u.rzecz);
    if (jest) lista = lista.map((x) => (x === jest ? u : x)); else { lista = [...lista]; lista.splice(stad ? Math.min(stad.i, lista.length) : lista.length, 0, u); }
    if (!wDomu) { doLokalnych(); return Promise.resolve(u); }
    return poKolei(async () => {
      const ten = () => lista.find((y) => y.id === u.id);
      try {
        if (!wczytane) await czytajDom(); // bez listy ten sam układ powstawał w domu drugi raz, a prawdziwy punkt powrotu przepadał
        const x = ten(); if (!x) return u; // usunięty, zanim doszedł
        const rz = numery.get(x.id) || x.rzecz; await podnies(rz);
        const odp = await ruch(rz ? { co: 'poloz', rzecz: rz, rodzaj: 'widok/1', wersja: 'dowolna', cechy: cechyUkladu(x, start) } : { co: 'poloz', rodzaj: 'widok/1', obszar: null, cechy: cechyUkladu(x, start) });
        numery.set(x.id, rz || odp.rzecz); x.rzecz = numery.get(x.id); x.blad = null; const y = ten(); if (y) y.rzecz = x.rzecz; return x;
      } catch (e) { const x = ten(); if (x) x.blad = e.message; throw e; }
    });
  }
  function usun(id) {
    const i = lista.findIndex((x) => x.id === id), u = lista[i]; if (!u) return Promise.resolve(null);
    lista = lista.filter((x) => x !== u); rusz(id); usunieteTu.set(id, { u, i }); if (!wDomu) { doLokalnych(); return Promise.resolve(u); }
    return poKolei(async () => { if (!wczytane) await czytajDom(); for (const rz of new Set([numery.get(id) || u.rzecz, ...(bliznieta.get(id) || [])])) await schowaj(rz); return u; });
  }
  const oddaj = (u) => zapisz(u); // „Cofnij” po usunięciu i droga z „Usunięte układy…”: zapis sam podnosi odłożoną rzecz i niesie stan, w którym układ znikał
  // odłożone w domu: droga powrotna także następnego dnia, gdy „Cofnij” dawno zgasło
  async function usuniete() {
    if (!wDomu) return []; await kolejka; const byly = new Set(lista.map((u) => u.id)), L = [];
    for (const { utw, zm, ...u } of await zeSpisu('spis?rodzaj=widok/1&odlozone=tak&ile=60', 'dom nie oddał usuniętych układów')) { schowane.add(u.rzecz); if (byly.has(u.id)) continue; byly.add(u.id); L.push({ ...u, kiedy: zm.slice(0, 10) }); }
    return L;
  }
  const dawny = (id) => lista.find((x) => x.id === id) || (usunieteTu.get(id) || {}).u || null;
  // jeden szkic po numerze rzeczy: link działa także u gościa, który listy z domu nie czyta
  async function szkic(id) {
    const z = szkice.find((s) => s.rzecz === id); if (z) return z; if (!/^[0-9a-z]{26}$/.test(String(id)) || typeof czytaj !== 'function') return null;
    const w = await czytaj('rzecz?historia=1&id=' + id), r = w && w.status === 200 && w.odp && w.odp.rzecz; return r && !r.odlozone ? szkicZRzeczy(r) : null;
  }
  const schowajSzkic = (id) => { szkice = szkice.filter((s) => s.rzecz !== id); return wDomu ? poKolei(() => ruch({ co: 'odloz', rzecz: id, wersja: 'dowolna' })) : Promise.resolve(); };
  return { wczytaj, zapisz, usun, oddaj, usuniete, dawny, szkic, schowajSzkic, get szkice() { return szkice; }, get lista() { return lista; }, get wczytane() { return wczytane; }, get wDomu() { return wDomu; }, spokoj: () => kolejka };
}

// --- pas z obrazkami -------------------------------------------------------------------------------------------------------
// Ręka na obrazku: jego projekty układają się tak na żywo; ręka zeszła: wracają. Klik bierze. Nic nie jest niszczone: układ, z którego wychodzi, zostaje na liście taki, jaki był.
const nowyKlucz = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function utworzPasUkladow({ h, box, P, t_, uklady, guzik, powiedz, okno, teraz, znak, podejrzyj, wez, nazwij, prostokaty, zWzoru, oknoPulpitu = null, barwa, poPodgladzie, naWysokosc = () => {} }) {
  const rzad = h('div', { class: 'prz-uk-l' }), zdanie = h('p', { class: 'prz-uk-z' }), koniec = h('button', { class: 'prz-uk-x', type: 'button', title: t_('Schowaj układy (U albo Esc)'), 'aria-label': t_('Schowaj układy'), text: '✕', onclick: () => zamknij() });
  const pas = h('div', { class: 'prz-uk', role: 'region', 'aria-label': t_('Układy'), hidden: true }, rzad, zdanie, koniec); box.append(pas);
  const miarka = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (otwarty()) naWysokosc(pas.offsetTop + pas.offsetHeight + 6); }) : null; if (miarka) miarka.observe(pas);
  const ZACHETA = () => (P.telefon ? t_('Stuknij w obrazek, a Start tak się ułoży.') : t_('Najedź na obrazek, a zobaczysz go na swoich projektach. Klik bierze, Ctrl+Z oddaje.'));
  let timer = 0, blad = null, czyta = false, edytuje = null, cisza = null, wskazany = null; const obrazki = new Map(); // wskazany: układ z linku, stoi podejrzany na scenie, dopóki go nie weźmie albo nie odeśle
  const imie = (kto) => (P.imie ? P.imie(kto) : String(kto || ''));
  // element karty -> funkcja rysująca
  const otwarty = () => !pas.hidden;
  const wolna = (n) => { const z = znak(), jest = new Set([...uklady.lista.map((u) => u.nazwa), ...(z ? [z.nazwa] : [])]); if (!jest.has(n)) return n; for (let i = 2; ; i++) if (!jest.has(n + ' ' + i)) return n + ' ' + i; };
  const nieDoszlo = (e) => { blad = t_('Układ nie zapisał się w domu ({0}). Stoi na liście do zamknięcia karty; następna zmiana spróbuje jeszcze raz.', String((e && e.message) || e)); powiedz(blad); rysuj(); };
  const zapisz = (u) => uklady.zapisz(u).then(() => { if (blad) { blad = null; rysuj(); } }, nieDoszlo);
  // układ, który widać, dostaje imię dopiero wtedy, gdy ma z czego wracać: przy pierwszym przejściu do innego
  function biezacy() { const z = znak(); if (z) return z; const n = { id: nowyKlucz(), nazwa: wolna(t_('Mój Start')) }; nazwij(n); return n; }
  function zachowaj(z, m) { const u = uklady.lista.find((x) => x.id === z.id), d = uklady.dawny(z.id); if (u && odcisk(u.migawka) === odcisk(m)) return; zapisz({ id: z.id, nazwa: z.nazwa, migawka: m, punkt: (d && d.punkt) || m }); }
  function wezUklad(u) {
    const z = znak(); if (z && z.id === u.id) { podejrzyj(null); return; }
    const m = teraz(), b = biezacy(); zachowaj(b, m); wez(u.migawka, { id: u.id, nazwa: u.nazwa }, t_('układ: {0}', u.nazwa)); poWyborze(t_('Układ „{0}”. „{1}” czeka taki, jaki był; Ctrl+Z wraca.', u.nazwa, b.nazwa));
  }
  function wezWzor(k) {
    const w = zWzoru(k), m = teraz(), b = biezacy(), u0 = uklady.lista.find((x) => x.id === b.id), nietkniety = u0 && u0.wzor && u0.punkt && odcisk(m) === odcisk(u0.punkt); // same przymiarki nie zostawiają po sobie stosu układów
    const stary = nietkniety ? null : uklady.lista.find((x) => x.wzor === k && x.punkt && x.migawka && odcisk(x.migawka) === odcisk(x.punkt)); // ten sam wzór wzięty kiedyś i nieruszony staje znowu, świeżo ułożony, a nie obok jako „… 2”
    const n = t_(WZORY.find((x) => x[0] === k)[1]), id = nietkniety ? b.id : stary ? stary.id : nowyKlucz(), nazwa = nietkniety && u0.wzor === k ? b.nazwa : stary ? stary.nazwa : wolna(n); if (!nietkniety) zachowaj(b, m);
    wez(w, { id, nazwa }, t_('układ: {0}', nazwa)); const po = teraz(); zapisz({ id, nazwa, migawka: po, punkt: { ...po, kiedy: new Date().toISOString() }, wzor: k, ...(w.t === 0 && !nietkniety ? { zrodlo: b.id } : nietkniety && u0.zrodlo !== undefined ? { zrodlo: u0.zrodlo } : {}) });
    poWyborze(nietkniety ? t_('Układ „{0}”. Układaj dalej po swojemu.', nazwa) : stary ? t_('Układ „{0}”. „{1}” czeka taki, jaki był; Ctrl+Z wraca.', nazwa, b.nazwa) : t_('Nowy układ „{0}”. Psuj śmiało: „{1}” czeka obok.', nazwa, b.nazwa));
  }
  // Szkic od agenta staje się jego układem; oryginał zostaje w domu, a drugi klik wraca do tego, który już wziął
  const wzietyZ = (rzecz) => uklady.lista.find((u) => u.szkicu === rzecz) || null, migawkaSzkicu = (s) => zeSzkicu(s.szkic, { zWzoru, okno: oknoPulpitu ? oknoPulpitu() : okno(), rzecz: s.rzecz });
  function wezSzkic(s) {
    const juz = wzietyZ(s.rzecz); if (juz) { wezUklad(juz); return; }
    const w = migawkaSzkicu(s), m = teraz(), b = biezacy(), id = nowyKlucz(), nazwa = wolna(s.nazwa || t_('Pulpit')); zachowaj(b, m);
    wez(w, { id, nazwa }, t_('układ: {0}', nazwa)); const po = teraz(); zapisz({ id, nazwa, migawka: po, punkt: { ...po, kiedy: new Date().toISOString() }, wzor: null, szkicu: s.rzecz, ...(w.t === 0 ? { zrodlo: b.id } : {}) });
    poWyborze(t_('„{0}” jest teraz Twój. Psuj śmiało: „{1}” czeka obok.', nazwa, b.nazwa));
  }
  // Link do układu (#start~ikony, #start~<rzecz z domu>): pas staje otwarty, a na scenie od razu widać jego projekty tak ułożone. Nic nie jest jeszcze zmienione: bierze guzikiem albo pierwszym
  // dotknięciem tego, co widzi, a „Nie teraz” oddaje jego układ
  async function pokaz(co, { poNie = null } = {}) { // poNie: co powłoka schowała, żeby było widać, wraca razem z jego układem
    const k = WZORY.find((x) => x[0] === co); let w = k && { id: 'wzor:' + co, nazwa: t_(k[1]), opis: ((o) => o.charAt(0).toUpperCase() + o.slice(1) + '.')(t_(k[2])), daj: () => zWzoru(co), wez: () => wezWzor(co) };
    if (!w) {
      const s = await uklady.szkic(co).catch(() => null); if (!s) { powiedz(t_('Tego układu nie ma już w domu.')); if (poNie) poNie(); return false; }
      if (uklady.wDomu && !uklady.wczytane) await uklady.wczytaj().catch(() => null); const juz = wzietyZ(s.rzecz), z = znak(); if (juz) { if (z && z.id === juz.id) powiedz(t_('„{0}” masz już przed sobą.', juz.nazwa)); else wezUklad(juz); return true; }
      w = { id: 'szkic:' + s.rzecz, nazwa: s.nazwa, opis: (s.opis ? s.opis + ' ' : '') + (s.od ? t_('Zostawił: {0}.', imie(s.od)) : ''), daj: () => migawkaSzkicu(s), wez: () => wezSzkic(s) };
    }
    cisza = {}; otworz(); wskazany = { ...w, poNie }; rysuj(); podejrzyj(w.daj()); /* pas otwiera się pod stojącą ręką: obrazek, na który trafił, niczego jeszcze nie znaczy */ const e = [...rzad.querySelectorAll('.prz-uk-c')].find((x) => x.dataset.uklad === w.id); if (e) e.scrollIntoView({ block: 'nearest', inline: 'center' }); return true;
  }
  const wezWskazany = () => { const w = wskazany; if (!w) return; wskazany = null; w.wez(); zamknij(); };
  // Guziki stoją, dopóki stoi układ z linku: ręka idzie do nich po innych obrazkach i nie mogą jej po drodze zniknąć
  let opisWsk = null;
  function napiszZdanie(inne = null) {
    zdanie.classList.toggle('wsk', !!wskazany); if (!wskazany) { opisWsk = null; zdanie.textContent = inne || blad || (czyta && !uklady.wczytane ? t_('Pytam dom o Twoje układy…') : ZACHETA()); return; }
    if (!opisWsk) { opisWsk = h('span'); zdanie.replaceChildren(opisWsk, h('button', { class: 'btn hot', type: 'button', text: t_('Weź ten układ'), onclick: wezWskazany }), h('button', { class: 'btn', type: 'button', text: t_('Nie teraz'), title: t_('Wraca Twój układ (Esc)'), onclick: () => zamknij() })); }
    if (inne) opisWsk.textContent = inne; else opisWsk.replaceChildren(h('b', { text: t_('Tak wyglądałby Twój Start: „{0}”.', wskazany.nazwa) }), ' ' + wskazany.opis);
  }
  // „Puść luzem” i „Mozaika” to jeden guzik w dwie strony (obca ręka, 24 XII: drugi klik robił drugi „Pulpit”, a powrót to były dwa kliki i zamykanie listy)
  const ukladZ = (id) => uklady.lista.find((x) => x.id === id) || null;
  function puscLuzem() {
    const b = biezacy(), u = uklady.lista.filter((x) => x.zrodlo === b.id && x.id !== b.id && x.migawka && x.migawka.t === 0).at(-1); if (!u) { wezWzor('pulpit'); return; }
    zachowaj(b, teraz()); wez(u.migawka, { id: u.id, nazwa: u.nazwa }, t_('układ: {0}', u.nazwa)); powiedz(t_('„{0}”, taki, jaki go zostawiłeś. Ten sam guzik wraca do „{1}”.', u.nazwa, b.nazwa)); rysuj();
  }
  const zrodlo = () => { const z = znak(), u = z && ukladZ(z.id); return u && typeof u.zrodlo === 'string' ? ukladZ(u.zrodlo) : null; };
  function doZrodla() { const s = zrodlo(), b = biezacy(); if (!s) return; zachowaj(b, teraz()); wez(s.migawka, { id: s.id, nazwa: s.nazwa }, t_('układ: {0}', s.nazwa)); powiedz(t_('„{0}” stoi tak, jak stał. „Puść luzem” oddaje pulpit „{1}”.', s.nazwa, b.nazwa)); rysuj(); }
  function nowy() {
    podejrzyj(null, 0); const m = teraz(), b = biezacy(), id = nowyKlucz(), nazwa = wolna(t_('Mój układ')); zachowaj(b, m);
    wez(m, { id, nazwa }, t_('nowy układ: {0}', nazwa), { patrzTak: true }); zapisz({ id, nazwa, migawka: m, punkt: { ...m, kiedy: new Date().toISOString() }, wzor: null }); edytuje = id; rysuj();
    powiedz(t_('Nowy układ z tego, co widać. Psuj śmiało: „{0}” czeka obok.', b.nazwa));
  }
  const poWyborze = (tx) => { clearTimeout(timer); powiedz(tx); cisza ||= {}; rysuj(); }; // `cisza`: po kliknięciu karty przesuwają się pod stojącą ręką; podgląd rusza dopiero z jej ruchem
  function przemianuj(u, n) { edytuje = null; n = String(n || '').trim().slice(0, 60); if (n && n !== u.nazwa) { const z = znak(), m = z && z.id === u.id ? teraz() : u.migawka; if (z && z.id === u.id) nazwij({ id: u.id, nazwa: n }); zapisz({ ...u, nazwa: n, migawka: m }); } rysuj(); }
  const utrwal = () => { const m = teraz(), b = biezacy(); zapisz({ id: b.id, nazwa: b.nazwa, migawka: m, punkt: { ...m, kiedy: new Date().toISOString() } }); return uklady.lista.find((x) => x.id === b.id); };
  function menu(u, at) {
    if (u.wid) { P.menu([{ head: u.nazwa }, { label: t_('Zmień nazwę'), icon: 'pencil', act: () => { edytuje = utrwal().id; rysuj(); } }, { label: t_('Zapamiętaj tak, jak jest'), desc: t_('do tego stanu wrócisz, choćbyś wszystko popsuł'), icon: 'save', act: () => { utrwal(); powiedz(t_('Zapamiętane. „{0}” wraca do tego stanu z tego samego menu.', u.nazwa)); rysuj(); } }], at); return; }
    const z = znak(), tu = !!z && z.id === u.id, m = tu ? teraz() : u.migawka, inny = !!u.punkt && odcisk(m) !== odcisk(u.punkt);
    P.menu([{ head: u.nazwa },
      { label: t_('Zmień nazwę'), icon: 'pencil', act: () => { edytuje = u.id; rysuj(); } },
      { label: t_('Zapamiętaj tak, jak jest'), desc: t_('do tego stanu wrócisz, choćbyś wszystko popsuł'), icon: 'save', disabled: !inny, act: () => { zapisz({ ...u, migawka: m, punkt: { ...m, kiedy: new Date().toISOString() } }); powiedz(t_('Zapamiętane. „{0}” wraca do tego stanu z tego samego menu.', u.nazwa)); rysuj(); } },
      { label: t_('Wróć do zapamiętanego'), desc: inny ? t_('układ sprzed Twoich zmian; Ctrl+Z je oddaje') : t_('nic się od tamtej chwili nie zmieniło'), icon: 'reset', disabled: !inny, act: () => { if (tu) { wez(u.punkt, z, t_('powrót układu: {0}', u.nazwa)); poWyborze(t_('„{0}” stoi tak, jak go zapamiętałeś. Ctrl+Z oddaje zmiany.', u.nazwa)); } else { zapisz({ ...u, migawka: u.punkt }); rysuj(); } } },
      { label: t_('Powiel'), desc: t_('drugi taki sam, do psucia'), icon: 'plus', act: () => { zapisz({ id: nowyKlucz(), nazwa: wolna(u.nazwa), migawka: m, punkt: m, wzor: null }); rysuj(); } },
      { sep: true },
      { label: t_('Usuń ten układ'), icon: 'trash', danger: true, act: () => usunUklad({ ...u, migawka: m }, tu) },
      ...(uklady.wDomu ? [{ label: t_('Usunięte układy…'), desc: t_('każdy da się przywrócić'), icon: 'reset', act: () => pokazUsuniete(at) }] : []),
    ], at);
  }
  // Usunięcie tego, na który patrzy, stawia sąsiedni z listy: bez tego zostawał drugi „Mój Start” z treścią usuniętego (obca ręka, 24 XII)
  function usunUklad(u, tu) {
    if (tu) zachowaj({ id: u.id, nazwa: u.nazwa }, u.migawka); // odkładamy to, co widać, a nie wersję sprzed ostatnich ruchów
    const L = uklady.lista, i = L.findIndex((x) => x.id === u.id), ten = L[i] || u, nast = tu ? L[i - 1] || L[i + 1] || null : null;
    if (nast) wez(nast.migawka, { id: nast.id, nazwa: nast.nazwa }, t_('usunięcie układu: {0}', u.nazwa)); else if (tu) nazwij(null);
    uklady.usun(u.id).catch(nieDoszlo); cisza ||= {}; rysuj();
    const tx = nast ? t_('Układ „{0}” usunięty. Widzisz teraz „{1}”.', u.nazwa, nast.nazwa) : t_('Układ „{0}” usunięty.', u.nazwa);
    const oddaj = () => { const z = znak(), wraca = !!nast && !!z && z.id === nast.id; if (wraca) zachowaj(z, teraz()); uklady.oddaj(ten).catch(nieDoszlo); if (wraca) wez(ten.migawka, { id: ten.id, nazwa: ten.nazwa }, t_('układ: {0}', ten.nazwa)); else if (tu && !z) nazwij({ id: ten.id, nazwa: ten.nazwa }); rysuj(); };
    if (P.powiedzZ) P.powiedzZ(tx, { label: t_('Cofnij'), act: oddaj }); else powiedz(tx);
  }
  function pokazUsuniete(at) {
    uklady.usuniete().then((L) => { if (!L.length) { powiedz(t_('Nie ma usuniętych układów.')); return; } P.menu([{ head: t_('Usunięte układy') }, ...L.map((u) => ({ label: u.nazwa, desc: u.kiedy ? t_('usunięty {0}', u.kiedy) : null, icon: 'reset', act: () => { uklady.oddaj(u).then(() => { rysuj(); powiedz(t_('Układ „{0}” jest znowu na liście.', u.nazwa)); }, nieDoszlo); rysuj(); } }))], at); }, nieDoszlo);
  }
  // obrazek: te same prostokąty co na ekranie, w barwach życia, w kształcie tego okna
  function rysujObrazek(cv, m) {
    const o = okno(), W = 112, H = Math.round(tnij((W * (o.h || 1)) / (o.w || 1.6), 54, 84)), d = Math.min(2, window.devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'), st = getComputedStyle(pas), barwaZ = (x) => (/^var\(/.test(x) ? st.getPropertyValue(x.slice(4, -1)).trim() : x) || '#8a94a6'; let r; try { r = prostokaty(m); } catch { return; }
    if (m && m.t === 0 && m.regula && m.regula.tlo) { g.save(); g.scale(d, d); malujMini(g, W, H, m.regula.tlo, { ciemno: getComputedStyle(pas).colorScheme === 'dark', adres: P.obrazTla, potem: () => { if (cv.isConnected) rysujObrazek(cv, m); } }); g.restore(); }
    const P0 = [...r.prostokaty]; if (!P0.length) { if (m && m.regula && m.regula.tlo) return; g.scale(d, d); g.fillStyle = barwaZ('var(--ink-3)'); g.globalAlpha = 0.55; for (let y = 8; y < H; y += 11) for (let x = 7; x < W; x += 11) { g.beginPath(); g.arc(x, y, 0.9, 0, 7); g.fill(); } return; } /* pusty pulpit: sama siatka kropek, jak na nim */ let x0 = 0, y0 = 0, k = r.okno && r.okno.w ? W / r.okno.w : 0, ky = r.okno && r.okno.h ? H / r.okno.h : 0;
    if (!k) { const xs = P0.map(([, q]) => q), a = Math.min(...xs.map((q) => q.x)), b = Math.min(...xs.map((q) => q.y)), w = Math.max(...xs.map((q) => q.x + q.w)) - a, hh = Math.max(...xs.map((q) => q.y + q.h)) - b; k = ky = Math.min((W - 6) / w, (H - 6) / hh); x0 = a - (W / k - w) / 2; y0 = b - (H / k - hh) / 2; }
    g.scale(d, d); for (const [id, q] of P0) { const x = (q.x - x0) * k, y = (q.y - y0) * ky, w = Math.max(1, q.w * k - 1), hh = Math.max(1, q.h * ky - 1); g.fillStyle = barwaZ(barwa(id)); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, 1.5); else g.rect(x, y, w, hh); g.fill(); }
  }
  function karta({ id, nazwa, opis, m, on = false, wzor: w = false, u = null, act }) {
    const cv = h('canvas', { 'aria-hidden': 'true' }), podpis = h('span', { class: 'prz-uk-n', text: nazwa }), b = h('button', { class: 'prz-uk-b', type: 'button', 'aria-pressed': w ? null : String(on), title: opis || nazwa, onclick: act }, cv, podpis), el = h('div', { class: 'prz-uk-c' + (on ? ' on' : '') + (u && u.blad ? ' blad' : ''), 'data-uklad': id }, b);
    const daj = typeof m === 'function' ? m : () => m; obrazki.set(el, () => rysujObrazek(cv, daj()));
    const wejdz = () => { if (cisza) return; clearTimeout(timer); if (wskazany && wskazany.id === id) { zgasPodglad(); return; } napiszZdanie(opis || (on ? t_('To jest układ, który teraz widać.') : nazwa)); timer = setTimeout(() => { if (on) podejrzyj(null); else podejrzyj(daj()); }, 90); };
    b.wejdz = wejdz; b.addEventListener('pointerleave', () => { if (wskazany && !cisza) zgasPodglad(); }); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') wejdz(); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) wejdz(); });
    if (u) {
      const w3 = h('button', { class: 'prz-uk-m', type: 'button', 'aria-label': t_('Układ „{0}”: nazwa, zapamiętanie, usunięcie', nazwa), title: t_('Nazwa, zapamiętanie, usunięcie'), text: '⋯', onclick: (e) => { const q = e.currentTarget.getBoundingClientRect(); podejrzyj(null); menu(u, { x: q.left, y: q.bottom + 4 }); } });
      el.append(w3); el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); podejrzyj(null); menu(u, { x: e.clientX, y: e.clientY }); }); podpis.addEventListener('dblclick', (e) => { e.stopPropagation(); edytuje = u.id; rysuj(); });
      if (edytuje === u.id) { const inp = h('input', { class: 'prz-uk-i', type: 'text', maxlength: '60', value: u.nazwa, 'aria-label': t_('Nazwa układu') }); inp.value = u.nazwa; let juz = false; const zrob = (tak) => { if (juz) return; juz = true; przemianuj(u, tak ? inp.value : u.nazwa); };
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); zrob(true); } else if (e.key === 'Escape') { e.preventDefault(); zrob(false); } }); inp.addEventListener('blur', () => zrob(true)); podpis.replaceWith(); el.append(inp); setTimeout(() => { if (inp.isConnected) { inp.focus(); inp.select(); } }, 0); }
    }
    return el;
  }
  let kluczOst = '';
  function rysuj() {
    if (!otwarty()) return; const z = znak(), L = uklady.lista, naSc = rzad.scrollLeft, f = document.activeElement, fk = !edytuje && f && rzad.contains(f) && f.closest('.prz-uk-c') ? f.closest('.prz-uk-c').dataset.uklad ?? '+' : null; obrazki.clear();
    const szk = uklady.szkice.filter((s) => !wzietyZ(s.rzecz)).slice(0, 8), swoje = [...(z && L.some((u) => u.id === z.id) ? [] : [{ id: (z && z.id) || '', nazwa: (z && z.nazwa) || t_('Mój Start'), wid: true }]), ...L];
    const grupa = (n, ...k) => h('div', { class: 'prz-uk-g' }, h('span', { class: 'prz-uk-h', text: n }), h('div', { class: 'prz-uk-k' }, ...k));
    rzad.replaceChildren(grupa(uklady.wDomu ? t_('Twoje układy') : t_('Twoje układy, w tej przeglądarce'), ...swoje.map((u) => karta({ id: u.id, nazwa: z && z.id === u.id ? z.nazwa : u.nazwa, on: !!u.wid || (!!z && z.id === u.id), m: u.wid || (z && z.id === u.id) ? teraz : u.migawka, u, opis: u.wid || (z && z.id === u.id) ? t_('To jest układ, który teraz widać.') : t_('„{0}”, taki, jaki go zostawiłeś.', u.nazwa), act: () => (u.wid ? podejrzyj(null) : wezUklad(u)) })),
      h('div', { class: 'prz-uk-c nowy' }, h('button', { class: 'prz-uk-b', type: 'button', title: t_('Kopia tego, co widać, do psucia'), onclick: nowy }, h('span', { class: 'prz-uk-p', text: '+' }), h('span', { class: 'prz-uk-n', text: t_('Nowy układ') })))),
      ...(szk.length ? [grupa(t_('Od agentów'), ...szk.map((s) => { const e = karta({ id: 'szkic:' + s.rzecz, nazwa: s.nazwa, opis: '„' + s.nazwa + '”' + (s.od ? ', ' + imie(s.od) : '') + (s.opis ? ': ' + s.opis : ''), m: () => migawkaSzkicu(s), wzor: true, act: () => { if (wskazany) { wskazany = null; } wezSzkic(s); } });
        e.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); podejrzyj(null); P.menu([{ head: s.nazwa }, { label: t_('Weź ten układ'), icon: 'layers', act: () => wezSzkic(s) }, { label: t_('Schowaj z listy'), desc: t_('w domu zostaje; wraca z listy odłożonych'), icon: 'close', act: () => { uklady.schowajSzkic(s.rzecz).catch(nieDoszlo); rysuj(); } }], { x: ev.clientX, y: ev.clientY }); }); return e; }))] : []),
      grupa(t_('Gotowe wzory'), ...WZORY.map(([k, n, o]) => karta({ id: 'wzor:' + k, nazwa: t_(n), opis: t_(n) + ': ' + t_(o) + '. ' + t_('Klik robi z niego nowy układ.'), m: () => zWzoru(k), wzor: true, act: () => wezWzor(k) }))));
    napiszZdanie(); rzad.scrollLeft = naSc; kluczOst = ''; rysujObrazki();
    if (fk !== null) { const e = [...rzad.querySelectorAll('.prz-uk-c')].find((x) => (x.dataset.uklad ?? '+') === fk) || rzad.querySelector('.prz-uk-c.on'); if (e) e.querySelector('.prz-uk-b').focus({ preventScroll: true }); }
  }
  function rysujObrazki() { requestAnimationFrame(() => { if (!otwarty()) return; for (const [el, f] of obrazki) if (el.isConnected) f(); }); }
  // to, co widać, zmieniło się pod ręką: obrazek bieżącego i wzorów idzie za tym
  function odswiez() { if (!otwarty() || pas.contains(document.activeElement) && edytuje) return; const k = odcisk(teraz()) + JSON.stringify([znak(), okno(), uklady.lista.map((u) => [u.id, u.nazwa])]); if (k === kluczOst) return; const pierwszy = !kluczOst; kluczOst = k; if (!pierwszy) rysuj(); kluczOst = k; }
  const pokazTeraz = () => { const e = rzad.querySelector('.prz-uk-c.on'); if (!e) return; const a = e.getBoundingClientRect(), b = rzad.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) rzad.scrollLeft += a.left - b.left - Math.max(0, (b.width - a.width) / 2); }; // obecny układ widać od razu, także na telefonie
  function przelacz() { if (otwarty()) zamknij(); else otworz(); }
  function otworz() {
    if (otwarty()) return; pas.hidden = false; guzik.setAttribute('aria-expanded', 'true'); czyta = true; rysuj(); naWysokosc(pas.offsetTop + pas.offsetHeight + 6); pokazTeraz();
    uklady.wczytaj().then(() => { blad = null; }, (e) => { blad = t_('Dom nie oddał Twoich układów ({0}). Wzory działają.', String((e && e.message) || e)); }).then(() => { czyta = false; if (!edytuje) { rysuj(); pokazTeraz(); } });
  }
  function zamknij() { clearTimeout(timer); const w = wskazany; wskazany = null; podejrzyj(null); if (w && w.poNie) w.poNie(); const bylFokus = pas.contains(document.activeElement); pas.hidden = true; naWysokosc(0); edytuje = null; obrazki.clear(); guzik.setAttribute('aria-expanded', 'false'); if (bylFokus && poPodgladzie) poPodgladzie(); }
  const zgasPodglad = () => { clearTimeout(timer); timer = setTimeout(() => { podejrzyj(wskazany ? wskazany.daj() : null); if (otwarty()) napiszZdanie(); }, 70); };
  pas.addEventListener('pointerleave', () => { cisza = null; zgasPodglad(); });
  pas.addEventListener('focusout', (e) => { if (e.relatedTarget && !pas.contains(e.relatedTarget) && !pas.matches(':hover')) zgasPodglad(); });
  pas.addEventListener('pointermove', (e) => { if (!cisza) return; if (!('x' in cisza)) { cisza = { x: e.clientX, y: e.clientY }; return; } if (Math.hypot(e.clientX - cisza.x, e.clientY - cisza.y) < 6) return; cisza = null; const b = e.pointerType === 'mouse' && e.target.closest('.prz-uk-b'); if (b && b.wejdz) b.wejdz(); });
  pas.addEventListener('wheel', (e) => { if (rzad.scrollWidth > rzad.clientWidth + 2) { e.preventDefault(); rzad.scrollLeft += e.deltaY || e.deltaX; } }, { passive: false });
  pas.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zamknij(); guzik.focus(); return; }
    const kr = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!kr) return; const B = [...pas.querySelectorAll('.prz-uk-b')], i = B.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); e.stopPropagation(); const n = B[(i + kr + B.length) % B.length]; n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  return { przelacz, otworz, zamknij, otwarty, pokaz, wezWskazany, get wskazany() { return !!wskazany; }, odswiez, nowy, wezWzor, puscLuzem, doZrodla, zrodlo, el: pas, zniszcz: () => { clearTimeout(timer); if (miarka) miarka.disconnect(); pas.remove(); } };
}
