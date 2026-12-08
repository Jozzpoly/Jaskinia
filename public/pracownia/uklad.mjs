// Układ okien Pracowni (8 XII 2026, Opus czatu): drzewo podziałów jak w Blenderze i w powłoce starej Jaskini
// (`50-shell.js`, rozbiór we wspólnej pamięci agentów: rundy/2026-12-06-stara-jaskinia-kazda-linijka.md § 8).
// Czysta logika, bez przeglądarki (sprawdziany: worker/pracownia.test.mjs). Każdy ruch zwraca nowy układ, więc cofanie
// to stos poprzednich układów.
//
// Jego słowa, z których to wyrasta (wiersze R12, R13, R3, R5, R11 jego 100%, rundy/2026-12-08-odzyskanie-zrozumienia/):
//   „to ja decyduję co przedstawia takie okno” (6 X); „monitor 40 cali (…) 50 okien” (13 X);
//   „chce przesunać aby te okno było na cały ekran to mam miec mozliwosc tak zrobic a pozniej to odsunąć” (8 XII);
//   „wziąść default (…) skopiować, nazwać swoim (…) całkowicie zepsuć poprawić (…) z możliwoscią powrotu do defaultu” (18 XI).
//
// Węzeł drzewa to liść `{ okno }` albo podział `{ podzial: 'obok' | 'pod', udzial, a, b }`: 'obok' kładzie a z lewej
// i b z prawej, 'pod' kładzie a u góry i b pod spodem; `udzial` to część miejsca dla a (0..1).
// Okno to `{ id, rodzaj, ...stan rodzaju }`. Układ (zakładka) to `{ id, nazwa, start, drzewo, plywajace, pelne }`;
// pływające okno to `{ okno, rect: { x, y, w, h } }` w pikselach obszaru okien, a `pelne` to id okna na całym obszarze.

export const RODZAJE = ['sciana', 'swiat', 'karta', 'lista', 'puls', 'notatki', 'uwagi', 'pusty'];
export const MIN = { w: 150, h: 90 };
export const SZCZELINA = 4;

let licznik = 0;
export const noweId = (przedrostek = 'o') => `${przedrostek}-${Date.now().toString(36)}-${(++licznik).toString(36)}`;
export const noweOkno = (rodzaj = 'pusty', stan = {}) => ({ id: noweId('o'), rodzaj: RODZAJE.includes(rodzaj) ? rodzaj : 'pusty', ...stan });

const lisc = (okno) => ({ okno });
const czyLisc = (w) => !!w && !!w.okno;
const tnij = (v, a, b) => Math.min(b, Math.max(a, v));

// Wszystkie okna drzewa, od lewej i od góry.
export function oknaDrzewa(w) {
  if (!w) return [];
  return czyLisc(w) ? [w.okno] : [...oknaDrzewa(w.a), ...oknaDrzewa(w.b)];
}
// Wszystkie okna układu: z drzewa i pływające.
export const oknaUkladu = (u) => [...oknaDrzewa(u.drzewo), ...u.plywajace.map((p) => p.okno)];
export const znajdzOkno = (u, id) => oknaUkladu(u).find((o) => o.id === id) || null;

// Kopia drzewa z jednym liściem zmienionym funkcją `f(liść) -> węzeł` (albo null: liść znika, a jego miejsce bierze rodzeństwo).
function mapujLisc(w, id, f) {
  if (!w) return w;
  if (czyLisc(w)) return w.okno.id === id ? f(w) : w;
  const a = mapujLisc(w.a, id, f), b = mapujLisc(w.b, id, f);
  if (a === w.a && b === w.b) return w;
  if (!a) return b;
  if (!b) return a;
  return { ...w, a, b };
}

const zmienWUkladzie = (u, drzewo, plywajace = u.plywajace, pelne = u.pelne) => {
  const ids = new Set([...oknaDrzewa(drzewo), ...plywajace.map((p) => p.okno)].map((o) => o.id));
  return { ...u, drzewo, plywajace, pelne: pelne && ids.has(pelne) ? pelne : null };
};

// Podziel okno `id` na dwa: nowe okno staje obok (z prawej) albo pod spodem; `przed` kładzie je z lewej albo u góry.
// Pływającego nie dzieli się w miejscu: nowe staje w drzewie obok niego nie ma sensu, więc dzielimy tylko okna drzewa.
export function podziel(u, id, kierunek, nowe = noweOkno(), { przed = false, udzial = 0.5 } = {}) {
  if (!oknaDrzewa(u.drzewo).some((o) => o.id === id)) return u;
  const drzewo = mapujLisc(u.drzewo, id, (l) => ({
    podzial: kierunek === 'pod' ? 'pod' : 'obok',
    udzial: tnij(przed ? 1 - udzial : udzial, 0.1, 0.9),
    a: przed ? lisc(nowe) : l,
    b: przed ? l : lisc(nowe),
  }));
  return zmienWUkladzie(u, drzewo);
}

// Zamknij okno: z drzewa znika, a jego miejsce bierze rodzeństwo; ostatnie okno drzewa nie znika, tylko staje się puste
// (stara: „wyjęcie odmawia, gdy okno jest jedyne”). Pływające znika.
export function zamknij(u, id) {
  if (u.plywajace.some((p) => p.okno.id === id)) return zmienWUkladzie(u, u.drzewo, u.plywajace.filter((p) => p.okno.id !== id));
  if (!oknaDrzewa(u.drzewo).some((o) => o.id === id)) return u;
  if (czyLisc(u.drzewo)) return zmienWUkladzie(u, lisc(noweOkno('pusty')));
  return zmienWUkladzie(u, mapujLisc(u.drzewo, id, () => null));
}

// Zmień stan okna (rodzaj, przypięcie, adres gry…), gdziekolwiek leży.
export function zmienOkno(u, id, zmiana) {
  const nowe = (o) => {
    const z = typeof zmiana === 'function' ? zmiana(o) : zmiana;
    const r = { ...o, ...z, id: o.id };
    if (!RODZAJE.includes(r.rodzaj)) r.rodzaj = 'pusty';
    return r;
  };
  const drzewo = mapujLisc(u.drzewo, id, (l) => ({ okno: nowe(l.okno) }));
  const plywajace = u.plywajace.map((p) => (p.okno.id === id ? { ...p, okno: nowe(p.okno) } : p));
  return { ...u, drzewo, plywajace };
}

// Zamień miejscami dwa okna drzewa (stara: „zamiana miejscami”).
export function zamien(u, idA, idB) {
  const A = oknaDrzewa(u.drzewo).find((o) => o.id === idA), B = oknaDrzewa(u.drzewo).find((o) => o.id === idB);
  if (!A || !B || A === B) return u;
  const tmp = mapujLisc(u.drzewo, idA, () => ({ okno: { ...B, id: '__b' } }));
  const tmp2 = mapujLisc(tmp, idB, () => lisc(A));
  return zmienWUkladzie(u, mapujLisc(tmp2, '__b', () => lisc(B)));
}

// Wyjmij okno z drzewa na wolne miejsce (pływające) w prostokącie `rect`; ostatniego okna drzewa nie wyjmuje.
export function wyjmij(u, id, rect) {
  const o = oknaDrzewa(u.drzewo).find((x) => x.id === id);
  if (!o || czyLisc(u.drzewo)) return u;
  return zmienWUkladzie(u, mapujLisc(u.drzewo, id, () => null), [...u.plywajace, { okno: o, rect: { ...rect } }]);
}

// Wstaw pływające okno z powrotem do drzewa, obok okna `doId` (domyślnie obok największego).
export function wstaw(u, id, doId = null, kierunek = 'obok') {
  const p = u.plywajace.find((x) => x.okno.id === id);
  if (!p) return u;
  const cel = doId || oknaDrzewa(u.drzewo)[0]?.id;
  const bez = { ...u, plywajace: u.plywajace.filter((x) => x !== p) };
  return podziel(bez, cel, kierunek, p.okno);
}

// Nowe okno od razu na wolnym miejscu (np. Karta na 90% z dwukliku na Ścianie).
export const dodajPlywajace = (u, okno, rect) => ({ ...u, plywajace: [...u.plywajace, { okno, rect: { ...rect } }] });

export function przesunPlywajace(u, id, rect) {
  return { ...u, plywajace: u.plywajace.map((p) => (p.okno.id === id ? { ...p, rect: { ...rect } } : p)) };
}
// Pływające okno na wierzch: ostatnie w liście leży najwyżej.
export function naWierzch(u, id) {
  const p = u.plywajace.find((x) => x.okno.id === id);
  if (!p || u.plywajace[u.plywajace.length - 1] === p) return u;
  return { ...u, plywajace: [...u.plywajace.filter((x) => x !== p), p] };
}

// Cały obszar dla jednego okna i z powrotem (stara: dwuklik i Ctrl+Spacja; Esc wraca).
export const pelne = (u, id) => ({ ...u, pelne: u.pelne === id || !znajdzOkno(u, id) ? null : id });

// Udział podziału pod ścieżką ('' korzeń, 'a', 'ab'…), przycięty tak, żeby żadne okno nie było mniejsze niż MIN.
export function ustawUdzial(u, sciezka, udzial) {
  const zmien = (w, s) => {
    if (!w || czyLisc(w)) return w;
    if (!s) return { ...w, udzial: tnij(udzial, 0.04, 0.96) };
    return s[0] === 'a' ? { ...w, a: zmien(w.a, s.slice(1)) } : { ...w, b: zmien(w.b, s.slice(1)) };
  };
  return { ...u, drzewo: zmien(u.drzewo, sciezka) };
}
export function wezelPod(w, sciezka) {
  let x = w;
  for (const c of sciezka) { if (!x || czyLisc(x)) return null; x = c === 'a' ? x.a : x.b; }
  return x;
}

// Prostokąty okien drzewa i szczelin w obszarze `r` ({x, y, w, h}). Udział przycina się do MIN obu stron, gdy się da.
export function prostokaty(w, r, szczelina = SZCZELINA) {
  const okna = [], szczeliny = [];
  const idz = (n, R, sciezka) => {
    if (!n) return;
    if (czyLisc(n)) { okna.push({ id: n.okno.id, x: R.x, y: R.y, w: R.w, h: R.h }); return; }
    const obok = n.podzial !== 'pod';
    // bardzo głęboki podział (50 okien na jednym ekranie, jego 13 X) może zejść poniżej szczeliny: wtedy okna mają zero, a nie mniej
    const cala = Math.max(0, (obok ? R.w : R.h) - szczelina);
    const minA = Math.min(obok ? MIN.w : MIN.h, cala / 2), minB = minA;
    const ileA = Math.round(tnij(cala * n.udzial, minA, cala - minB));
    if (obok) {
      idz(n.a, { x: R.x, y: R.y, w: ileA, h: R.h }, sciezka + 'a');
      szczeliny.push({ sciezka, podzial: 'obok', x: R.x + ileA, y: R.y, w: szczelina, h: R.h, rodzic: R });
      idz(n.b, { x: R.x + ileA + szczelina, y: R.y, w: cala - ileA, h: R.h }, sciezka + 'b');
    } else {
      idz(n.a, { x: R.x, y: R.y, w: R.w, h: ileA }, sciezka + 'a');
      szczeliny.push({ sciezka, podzial: 'pod', x: R.x, y: R.y + ileA, w: R.w, h: szczelina, rodzic: R });
      idz(n.b, { x: R.x, y: R.y + ileA + szczelina, w: R.w, h: cala - ileA }, sciezka + 'b');
    }
  };
  idz(w, r, '');
  return { okna, szczeliny };
}

// Udział z położenia wskaźnika na szczelinie (dla ciągnięcia ręką).
export function udzialZWskaznika(sz, px, py, szczelina = SZCZELINA) {
  const R = sz.rodzic;
  return sz.podzial === 'obok' ? (px - R.x - szczelina / 2) / Math.max(1, R.w - szczelina) : (py - R.y - szczelina / 2) / Math.max(1, R.h - szczelina);
}

// Największe okno drzewa danego rodzaju (albo każdego): tam idzie nowa gra, gdy nie ma okna gry.
export function najwiekszeOkno(u, r, rodzaj = null) {
  const { okna } = prostokaty(u.drzewo, r);
  const znane = new Map(oknaDrzewa(u.drzewo).map((o) => [o.id, o]));
  return okna.filter((p) => !rodzaj || znane.get(p.id).rodzaj === rodzaj).sort((a, b) => b.w * b.h - a.w * a.h)[0]?.id || null;
}

// --- układy startowe od agentów (R11: „defaulotwe będziecie mogli aktualizować bez mojej zgody”) -------------------

const p = (podzial, udzial, a, b) => ({ podzial, udzial, a, b });
export const STARTOWE = {
  przeglad: () => ({ nazwa: 'Przegląd', drzewo: p('obok', 0.64, lisc(noweOkno('sciana')), p('pod', 0.56, lisc(noweOkno('karta')), lisc(noweOkno('lista')))) }),
  granie: () => ({ nazwa: 'Granie', drzewo: p('obok', 0.26, p('pod', 0.62, lisc(noweOkno('lista')), lisc(noweOkno('karta'))), lisc(noweOkno('swiat'))) }),
  statystyki: () => ({ nazwa: 'Statystyki', drzewo: p('pod', 0.5, lisc(noweOkno('puls')), p('obok', 0.62, lisc(noweOkno('lista')), lisc(noweOkno('karta')))) }),
};
export function ukladStartowy(klucz) {
  const f = STARTOWE[klucz] || STARTOWE.przeglad;
  const s = f();
  return { id: noweId('u'), nazwa: s.nazwa, start: STARTOWE[klucz] ? klucz : 'przeglad', drzewo: s.drzewo, plywajace: [], pelne: null };
}
export const ukladyStartowe = () => Object.keys(STARTOWE).map(ukladStartowy);

// Powiel układ: ta sama treść, nowe id okien (dwa okna nie dzielą identyfikatorów), nazwa z dopiskiem.
export function powiel(u, nazwa = `${u.nazwa} (kopia)`) {
  const kopiuj = (w) => (!w ? w : czyLisc(w) ? lisc({ ...w.okno, id: noweId('o') }) : { ...w, a: kopiuj(w.a), b: kopiuj(w.b) });
  return { ...u, id: noweId('u'), nazwa, drzewo: kopiuj(u.drzewo), plywajace: u.plywajace.map((x) => ({ ...x, okno: { ...x.okno, id: noweId('o') } })), pelne: null };
}
// Przywróć ustawienie startowe tego układu (z którego wyrósł), z jego nazwą i id.
export function przywrocStartowy(u) {
  const s = ukladStartowy(u.start || 'przeglad');
  return { ...s, id: u.id, nazwa: u.nazwa, start: s.start };
}

// --- zapis i odczyt -----------------------------------------------------------------------------------------------

const okNum = (v) => typeof v === 'number' && Number.isFinite(v);
function naprawWezel(w, widziane) {
  if (!w || typeof w !== 'object') return null;
  if (w.okno && typeof w.okno === 'object') {
    const o = { ...w.okno };
    if (typeof o.id !== 'string' || !o.id || widziane.has(o.id)) o.id = noweId('o');
    widziane.add(o.id);
    if (!RODZAJE.includes(o.rodzaj)) o.rodzaj = 'pusty';
    return lisc(o);
  }
  const a = naprawWezel(w.a, widziane), b = naprawWezel(w.b, widziane);
  if (!a) return b;
  if (!b) return a;
  return { podzial: w.podzial === 'pod' ? 'pod' : 'obok', udzial: okNum(w.udzial) ? tnij(w.udzial, 0.04, 0.96) : 0.5, a, b };
}
// Układ z pamięci: wszystko, czego nie da się odczytać, wraca do ustawienia startowego zamiast psuć stronę.
export function naprawUklad(x) {
  if (!x || typeof x !== 'object') return ukladStartowy('przeglad');
  const widziane = new Set();
  const drzewo = naprawWezel(x.drzewo, widziane) || ukladStartowy(x.start).drzewo;
  const plywajace = (Array.isArray(x.plywajace) ? x.plywajace : []).map((pw) => {
    const l = pw && naprawWezel({ okno: pw.okno }, widziane);
    const r = pw && pw.rect;
    if (!l || !r || ![r.x, r.y, r.w, r.h].every(okNum)) return null;
    return { okno: l.okno, rect: { x: r.x, y: r.y, w: Math.max(MIN.w, r.w), h: Math.max(MIN.h, r.h) } };
  }).filter(Boolean);
  const u = { id: typeof x.id === 'string' && x.id ? x.id : noweId('u'), nazwa: typeof x.nazwa === 'string' && x.nazwa.trim() ? x.nazwa.slice(0, 60) : 'Układ', start: STARTOWE[x.start] ? x.start : null, drzewo, plywajace, pelne: null };
  return zmienWUkladzie(u, drzewo, plywajace, typeof x.pelne === 'string' ? x.pelne : null);
}
export function naprawStol(x) {
  const uklady = (x && Array.isArray(x.uklady) ? x.uklady : []).map(naprawUklad);
  const wszystkie = uklady.length ? uklady : ukladyStartowe();
  const aktywny = x && wszystkie.some((u) => u.id === x.aktywny) ? x.aktywny : wszystkie[0].id;
  return { wersja: 1, uklady: wszystkie, aktywny };
}
