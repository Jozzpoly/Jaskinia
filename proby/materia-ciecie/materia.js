// materia.js — czysty rdzeń materii z kostek (bez THREE, bez DOM, bez Math.random, deterministyczny).
//
// Świat materii to zbiór KAWAŁKÓW. Każdy kawałek ma własną siatkę kostek w lokalnych współrzędnych całkowitych (i, j, k);
// kostka (i, j, k) zajmuje [i·h, (i+1)·h] × [j·h, (j+1)·h] × [k·h, (k+1)·h] w układzie kawałka.
// Położenie kawałka w świecie opisuje poza: punkt p (gdzie leży lokalny punkt 0) i obrót q (kwaternion).
// Rdzeń nie zna silnika fizyki. Dostaje pozę i prędkość z zewnątrz (przez adapter, np. box3d-adapter.js) i oddaje opis,
// co zrobić: które kawałki powstały, które zniknęły, które kształty wymienić, jaką masę i prędkość ustawić.
//
// Zasady:
// - kostki łączą się ścianą (6 sąsiadów), nie krawędzią ani rogiem;
// - kawałek statyczny: każda jego spójna część dotyka kotwicy (kostki oznaczonej jako kotwica, np. skała przy podłożu);
//   część bez kotwicy odpada i staje się kawałkiem dynamicznym;
// - kawałek dynamiczny po cięciu: największa część (remis: najmniejszy numer kostki) zostaje w tym samym ciele,
//   pozostałe części dostają nowe ciała; każda część zachowuje ruch bryły sztywnej: v' = v + ω × (c' − c), ω' = ω;
// - masa, środek masy i bezwładność liczone dokładnie z kostek (każda kostka to sześcian o boku h).

import { regionKostki, nowyRegion, przeliczSkladowe, przeliczSumy, przeliczLacza, sasiednieRegiony, czesciGlobalne, komorkiCzesci, masaZSum, sumaRegionow, sumyZKomorek, R_DOMYSLNE } from './regiony.js';

export const PUSTA = 0;

// ---------- kwaterniony (q = {x, y, z, w}) ----------
export function obroc(q, v) {
  const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]);
  return [v[0] + q.w * tx + (q.y * tz - q.z * ty), v[1] + q.w * ty + (q.z * tx - q.x * tz), v[2] + q.w * tz + (q.x * ty - q.y * tx)];
}
export function obrocOdwrotnie(q, v) { return obroc({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, v); }
export const iloczyn = (a, c) => [
  a[1] * c[2] - a[2] * c[1],
  a[2] * c[0] - a[0] * c[2],
  a[0] * c[1] - a[1] * c[0],
];
// punkt lokalny -> świat
export const doSwiata = (poza, l) => { const r = obroc(poza.q, l); return [r[0] + poza.p[0], r[1] + poza.p[1], r[2] + poza.p[2]]; };
// punkt świata -> lokalny
export const doLokalnych = (poza, s) => obrocOdwrotnie(poza.q, [s[0] - poza.p[0], s[1] - poza.p[1], s[2] - poza.p[2]]);
export const POZA_ZERO = Object.freeze({ p: [0, 0, 0], q: { x: 0, y: 0, z: 0, w: 1 } });

// ---------- klucz kostki: współrzędne od -512 do 511 ----------
const OFF = 512, ZAKRES = 1024;
export const klucz = (i, j, k) => ((i + OFF) * ZAKRES + (j + OFF)) * ZAKRES + (k + OFF);
export const zKlucza = (key) => { const k = (key % ZAKRES) - OFF; const j = (Math.floor(key / ZAKRES) % ZAKRES) - OFF; const i = Math.floor(key / (ZAKRES * ZAKRES)) - OFF; return [i, j, k]; };
const K1 = 1, KJ = ZAKRES, KI = ZAKRES * ZAKRES;
const SASIEDZI = [KI, -KI, KJ, -KJ, K1, -K1];

// ---------- scalanie kostek w prostopadłościany (zachłanne, w obrębie jednego materiału) ----------
// Zwraca listę pudeł { i0, j0, k0, i1, j1, k1, mat } (zakresy domknięte w kostkach).
export function scalWPudla(klucze, mat, wynik = []) {
  const lista = Array.from(klucze).sort((a, b) => a - b); // porządek i, j, k (klucze mogą być iteratorem jednorazowym)
  const zbior = new Set(lista);
  const uzyte = new Set();
  for (const start of lista) {
    if (uzyte.has(start)) continue;
    const m = mat.get(start);
    const wolna = (c) => zbior.has(c) && !uzyte.has(c) && mat.get(c) === m;
    let di = 1; while (wolna(start + di * KI)) di++;
    let dj = 1;
    petlaJ: while (true) {
      for (let a = 0; a < di; a++) if (!wolna(start + a * KI + dj * KJ)) break petlaJ;
      dj++;
    }
    let dk = 1;
    petlaK: while (true) {
      for (let a = 0; a < di; a++) for (let c = 0; c < dj; c++) if (!wolna(start + a * KI + c * KJ + dk * K1)) break petlaK;
      dk++;
    }
    for (let a = 0; a < di; a++) for (let c = 0; c < dj; c++) for (let e = 0; e < dk; e++) uzyte.add(start + a * KI + c * KJ + e * K1);
    const [i, j, k] = zKlucza(start);
    wynik.push({ i0: i, j0: j, k0: k, i1: i + di - 1, j1: j + dj - 1, k1: k + dk - 1, mat: m });
  }
  return wynik;
}
export const pudloZawiera = (p, i, j, k) => i >= p.i0 && i <= p.i1 && j >= p.j0 && j <= p.j1 && k >= p.k0 && k <= p.k1;

// ---------- masa z kostek ----------
// komorki: iterowalne kluczy; gestoscMat: tablica gęstości wg materiału.
export function policzMase(komorki, mat, gestoscMat, h) {
  return masaZSum(sumyZKomorek(Array.from(komorki), mat, gestoscMat.length), gestoscMat, h);
}

// ---------- spójne części (6 sąsiadów), deterministyczna kolejność ----------
export function spojneCzesci(komorki) {
  const zbior = komorki instanceof Map ? new Set(komorki.keys()) : komorki instanceof Set ? komorki : new Set(komorki);
  const odw = new Set();
  const czesci = [];
  const starty = Array.from(zbior).sort((a, b) => a - b);
  const stos = [];
  for (const s of starty) {
    if (odw.has(s)) continue;
    const cz = [];
    stos.length = 0; stos.push(s); odw.add(s);
    while (stos.length) {
      const c = stos.pop(); cz.push(c);
      for (let d = 0; d < 6; d++) { const s2 = c + SASIEDZI[d]; if (zbior.has(s2) && !odw.has(s2)) { odw.add(s2); stos.push(s2); } }
    }
    cz.sort((a, b) => a - b);
    czesci.push(cz);
  }
  return czesci;
}

// ---------- rdzeń ----------
export function utworzMaterie({ rozmiarKostki = 0.25, tryb = 'regiony', rozmiarRegionu = R_DOMYSLNE, pudlaZgrubne = false, materialy = [{ nazwa: 'pustka', gestosc: 0 }, { nazwa: 'kamien', gestosc: 2600 }] } = {}) {
  const h = rozmiarKostki;
  const gestoscMat = materialy.map((m) => m.gestosc);
  const kawalki = new Map(); // id -> kawałek
  const gdzie = new Map(); // id kostki -> id kawałka
  let nastKawalek = 1, nastKomorka = 1;

  function nowyKawalek(statyczny) {
    const kw = { id: nastKawalek++, statyczny, komorki: new Map(), mat: new Map(), kotwice: new Set(), pudla: [], pudloKomorki: new Map(), masa: null };
    kawalki.set(kw.id, kw);
    return kw;
  }
  const pobierz = (id) => { const k = kawalki.get(id); if (!k) throw new Error('nie ma kawałka ' + id); return k; };

  // Pełne scalanie od zera.
  function scalPelne(kw) {
    kw.pudla = scalWPudla(kw.komorki.keys(), kw.mat);
    przypiszPudla(kw);
  }
  function przypiszPudla(kw) {
    kw.pudloKomorki = new Map();
    kw.pudla.forEach((p, idx) => {
      for (let i = p.i0; i <= p.i1; i++) for (let j = p.j0; j <= p.j1; j++) for (let k = p.k0; k <= p.k1; k++) kw.pudloKomorki.set(klucz(i, j, k), idx);
    });
  }
  // Scalanie miejscowe: pudła, które straciły kostkę, są rozbierane, ich pozostałe kostki scalane od nowa razem.
  // Jeśli któraś z tych kostek styka się ścianą z kostką nierozebranego pudła tego samego materiału i da się je scalić
  // w jedno pudło, dokładamy też tamto pudło (jedno przejście po sąsiadach). Zwraca { usuniete: [pudła], dodane: [pudła] }.
  function scalMiejscowe(kw, usunieteKlucze) {
    const stare = kw.pudla;
    const brudne = new Set();
    for (const c of usunieteKlucze) { const idx = kw.pudloKomorki.get(c); if (idx !== undefined) brudne.add(idx); }
    // kostki pozostałe z brudnych pudeł
    const kandydaci = [];
    const komorkiPudla = new Map();
    for (const [c, idx] of kw.pudloKomorki) { if (!brudne.has(idx)) continue; if (!kw.komorki.has(c)) continue; kandydaci.push(c); if (!komorkiPudla.has(idx)) komorkiPudla.set(idx, []); komorkiPudla.get(idx).push(c); }
    // sąsiednie czyste pudła
    const kand = new Set(kandydaci);
    for (const c of kandydaci) for (let d = 0; d < 6; d++) {
      const s = c + SASIEDZI[d];
      if (!kw.komorki.has(s) || kand.has(s)) continue;
      const idx = kw.pudloKomorki.get(s);
      if (idx === undefined || brudne.has(idx)) continue;
      if (kw.mat.get(s) !== kw.mat.get(c)) continue;
      brudne.add(idx);
    }
    const doScalenia = [];
    for (const [c, idx] of kw.pudloKomorki) if (brudne.has(idx) && kw.komorki.has(c)) doScalenia.push(c);
    const nowe = scalWPudla(doScalenia, kw.mat);
    const usuniete = Array.from(brudne).sort((a, b) => a - b).map((idx) => stare[idx]);
    const zostaja = stare.filter((_, idx) => !brudne.has(idx));
    kw.pudla = zostaja.concat(nowe);
    przypiszPudla(kw);
    return { usuniete, dodane: nowe };
  }

  function dodajKomorke(kw, i, j, k, m, kotwica = false) {
    const c = klucz(i, j, k);
    if (kw.komorki.has(c)) throw new Error('kostka już jest');
    const id = nastKomorka++;
    kw.komorki.set(c, id); kw.mat.set(c, m); if (kotwica) kw.kotwice.add(c);
    gdzie.set(id, kw.id); idNaKlucz.set(id, c);
    return id;
  }

  // Tworzy kawałek z listy kostek { i, j, k, mat, kotwica? }. Zwraca id kawałka.
  function dodajKawalek(lista, { statyczny = true } = {}) {
    const kw = nowyKawalek(statyczny);
    for (const c of lista) dodajKomorke(kw, c.i, c.j, c.k, c.mat, !!c.kotwica && statyczny);
    if (tryb === 'regiony') zbudujRegiony(kw);
    else { scalPelne(kw); kw.masa = policzMase(kw.komorki.keys(), kw.mat, gestoscMat, h); }
    return kw.id;
  }

  // Wybór kostek do usunięcia: lista id kostek albo funkcja (opis) => bool, gdzie opis = { id, kawalek, i, j, k, mat, lokalny:[x,y,z], swiat:[x,y,z] }.
  function wybierz(cel, pozaKawalka) {
    const usun = []; // { kawalek, klucz }
    if (Array.isArray(cel) || cel instanceof Set || ArrayBuffer.isView(cel)) {
      for (const id of cel) { const kid = gdzie.get(id); if (kid === undefined) continue; const kw = kawalki.get(kid); for (const [c, cid] of kw.komorki) if (cid === id) { usun.push({ kawalek: kid, klucz: c }); break; } }
      return usun;
    }
    if (typeof cel === 'function') {
      const ids = cel.kawalki ? cel.kawalki : Array.from(kawalki.keys()).sort((a, b) => a - b);
      for (const kid of ids) {
        const kw = kawalki.get(kid); if (!kw) continue;
        const poza = pozaKawalka(kid);
        for (const [c, cid] of kw.komorki) {
          const [i, j, k] = zKlucza(c);
          const lokalny = [(i + 0.5) * h, (j + 0.5) * h, (k + 0.5) * h];
          if (cel({ id: cid, kawalek: kid, i, j, k, mat: kw.mat.get(c), lokalny, swiat: doSwiata(poza, lokalny) })) usun.push({ kawalek: kid, klucz: c });
        }
      }
      return usun;
    }
    throw new Error('cel cięcia: lista id albo funkcja');
  }

  // Główna operacja. Ruch kawałka podaje wywołujący: stan(id) => { poza, v, w } (v = prędkość środka masy, w = prędkość kątowa, obie w świecie).
  // strategia: 'pelne' (scal od nowa cały kawałek) albo 'miejscowe' (wymień tylko zmienione pudła).
  // Zwraca plan zmian dla adaptera.
  function tnij(cel, { stan = () => ({ poza: POZA_ZERO, v: [0, 0, 0], w: [0, 0, 0] }), strategia = 'pelne' } = {}) {
    const czas = {};
    let t0 = teraz();
    if (tryb === 'regiony') return tnijRegiony(cel, stan, strategia, czas, t0);
    const usun = wybierz(cel, (kid) => stan(kid).poza || POZA_ZERO);
    const wgKawalka = new Map();
    for (const u of usun) { if (!wgKawalka.has(u.kawalek)) wgKawalka.set(u.kawalek, []); wgKawalka.get(u.kawalek).push(u.klucz); }
    const plan = { usunieteKomorki: [], zmienione: [], nowe: [], zniknely: [], czas, strategia };
    for (const kid of Array.from(wgKawalka.keys()).sort((a, b) => a - b)) {
      const kw = pobierz(kid);
      const klucze = wgKawalka.get(kid);
      const ruch = stan(kid);
      const staraMasa = kw.masa;
      for (const c of klucze) {
        const id = kw.komorki.get(c);
        plan.usunieteKomorki.push(id);
        kw.komorki.delete(c); kw.mat.delete(c); kw.kotwice.delete(c); gdzie.delete(id);
      }
      if (kw.komorki.size === 0) { kawalki.delete(kid); plan.zniknely.push(kid); continue; }

      // spójność
      t0 = teraz();
      const czesci = spojneCzesci(kw.komorki);
      czas.spojnosc = (czas.spojnosc || 0) + teraz() - t0;

      // podział na: zostaje w kw, odchodzi jako nowe kawałki
      let zostaje, odchodza = [];
      if (kw.statyczny) {
        const zost = [];
        for (const cz of czesci) { if (cz.some((c) => kw.kotwice.has(c))) zost.push(cz); else odchodza.push(cz); }
        zostaje = zost.length ? [].concat(...zost) : null;
      } else {
        let naj = 0;
        for (let t = 1; t < czesci.length; t++) if (czesci[t].length > czesci[naj].length || (czesci[t].length === czesci[naj].length && czesci[t][0] < czesci[naj][0])) naj = t;
        zostaje = czesci[naj];
        odchodza = czesci.filter((_, t) => t !== naj);
      }

      // nowe kawałki (dynamiczne), w tej samej pozie co rodzic
      const opisyNowych = [];
      for (const cz of odchodza) {
        const nk = nowyKawalek(false);
        for (const c of cz) { nk.komorki.set(c, kw.komorki.get(c)); nk.mat.set(c, kw.mat.get(c)); gdzie.set(kw.komorki.get(c), nk.id); kw.komorki.delete(c); kw.mat.delete(c); }
        t0 = teraz(); scalPelne(nk); czas.scalanie = (czas.scalanie || 0) + teraz() - t0;
        t0 = teraz(); nk.masa = policzMase(nk.komorki.keys(), nk.mat, gestoscMat, h); czas.masa = (czas.masa || 0) + teraz() - t0;
        opisyNowych.push(nk);
      }

      let zmianaPudel = null;
      if (zostaje === null) {
        kawalki.delete(kid);
        plan.zniknely.push(kid);
      } else {
        t0 = teraz();
        if (strategia === 'miejscowe' && odchodza.length === 0) zmianaPudel = scalMiejscowe(kw, klucze);
        else if (strategia === 'miejscowe' && kw.statyczny) {
          // odpadły części: pudła oderwanych kostek znikają, a pudła z ugryzieniem są przebudowane miejscowo
          zmianaPudel = scalMiejscowe(kw, klucze.concat(...odchodza));
        } else scalPelne(kw);
        czas.scalanie = (czas.scalanie || 0) + teraz() - t0;
        t0 = teraz(); kw.masa = policzMase(kw.komorki.keys(), kw.mat, gestoscMat, h); czas.masa = (czas.masa || 0) + teraz() - t0;
        plan.zmienione.push({ kawalek: kid, statyczny: kw.statyczny, pudla: kw.pudla, zmianaPudel, masa: kw.masa, ruch: przeniesRuch(ruch, staraMasa, kw.masa), oderwane: odchodza.length });
      }
      for (const nk of opisyNowych) {
        plan.nowe.push({ kawalek: nk.id, z: kid, pudla: nk.pudla, masa: nk.masa, poza: ruch.poza || POZA_ZERO, ruch: przeniesRuch(ruch, staraMasa, nk.masa) });
      }
    }
    return plan;
  }


  // ======================= tryb regionów =======================
  const R = rozmiarRegionu;
  const liczbaMat = gestoscMat.length;
  const idNaKlucz = new Map(); // id kostki -> klucz (żeby lista id nie wymagała przeglądu kawałka)
  const stat = { przeliczoneRegiony: 0, odwiedzoneKostki: 0, przeniesioneKostki: 0, podzialy: 0 };

  function zbudujRegiony(kw) {
    kw.regiony = new Map();
    kw.regionKostki = new Map();
    for (const c of kw.komorki.keys()) {
      const rk = regionKostki(c, R);
      let reg = kw.regiony.get(rk);
      if (!reg) { reg = nowyRegion(rk); kw.regiony.set(rk, reg); }
      reg.komorki.push(c);
      kw.regionKostki.set(c, rk);
    }
    for (const reg of kw.regiony.values()) { przeliczSkladowe(reg, kw, R); przeliczSumy(reg, kw, liczbaMat); scalRegion(reg, kw); }
    for (const reg of kw.regiony.values()) for (const [rkB, krok] of sasiednieRegiony(reg.rk, R)) if (rkB > reg.rk && kw.regiony.has(rkB)) przeliczLacza(kw.regiony, reg.rk, rkB, krok, R, kw);
    zlozPudla(kw);
    kw.masa = masaZSum(sumaRegionow(kw.regiony, liczbaMat), gestoscMat, liczbaMat && h);
  }

  // pudła regionu: scalanie zachłanne w obrębie regionu; zgrubnie: jedno pudło = pudełko otaczające kostki regionu danego materiału
  function scalRegion(reg, kw) {
    if (!pudlaZgrubne) { reg.pudla = scalWPudla(reg.komorki, kw.mat); return; }
    const wg = new Map();
    for (const c of reg.komorki) {
      const m = kw.mat.get(c);
      const [i, j, k] = zKlucza(c);
      const p = wg.get(m);
      if (!p) wg.set(m, { i0: i, j0: j, k0: k, i1: i, j1: j, k1: k, mat: m });
      else { p.i0 = Math.min(p.i0, i); p.j0 = Math.min(p.j0, j); p.k0 = Math.min(p.k0, k); p.i1 = Math.max(p.i1, i); p.j1 = Math.max(p.j1, j); p.k1 = Math.max(p.k1, k); }
    }
    reg.pudla = Array.from(wg.keys()).sort((a, b) => a - b).map((m) => wg.get(m));
  }
  function zlozPudla(kw) {
    const out = [];
    for (const rk of Array.from(kw.regiony.keys()).sort((a, b) => a - b)) for (const p of kw.regiony.get(rk).pudla) out.push(p);
    kw.pudla = out;
  }

  // Usuwa kostki z regionów; zwraca zbiór regionów do przeliczenia.
  function usunZRegionow(kw, klucze) {
    const dotk = new Set();
    for (const c of klucze) {
      const rk = kw.regionKostki.get(c);
      if (rk === undefined) continue;
      kw.regionKostki.delete(c);
      const reg = kw.regiony.get(rk);
      const t = reg.komorki.indexOf(c);
      if (t >= 0) reg.komorki[t] = reg.komorki[reg.komorki.length - 1], reg.komorki.pop();
      dotk.add(rk);
    }
    return dotk;
  }

  // Przelicza dotknięte regiony i łącza na ich ścianach. Zwraca zmianę pudeł { usuniete, dodane }.
  function przeliczDotkniete(kw, dotk) {
    const usuniete = [], dodane = [];
    for (const rk of dotk) {
      const reg = kw.regiony.get(rk);
      if (!reg) continue;
      for (const p of reg.pudla) usuniete.push(p);
      if (reg.komorki.length === 0) {
        for (const [rkB] of sasiednieRegiony(rk, R)) { const B = kw.regiony.get(rkB); if (B) B.lacza.delete(rk); }
        kw.regiony.delete(rk);
        continue;
      }
      stat.odwiedzoneKostki += przeliczSkladowe(reg, kw, R);
      przeliczSumy(reg, kw, liczbaMat);
      scalRegion(reg, kw);
      for (const p of reg.pudla) dodane.push(p);
      stat.przeliczoneRegiony++;
    }
    for (const rk of dotk) {
      if (!kw.regiony.has(rk)) continue;
      for (const [rkB, krok] of sasiednieRegiony(rk, R)) if (kw.regiony.has(rkB)) przeliczLacza(kw.regiony, rk, rkB, krok, R, kw);
    }
    zlozPudla(kw);
    return { usuniete, dodane };
  }

  // Przenosi kostki części do nowego kawałka. Regiony, które przechodzą w całości, są oddawane bez kopiowania kostek.
  function przeniesCzesc(kw, cz, nk) {
    nk.regiony = new Map(); nk.regionKostki = new Map();
    const wgReg = new Map();
    for (const [rk, s] of cz.wezly) { if (!wgReg.has(rk)) wgReg.set(rk, []); wgReg.get(rk).push(s); }
    const dotkRodzic = new Set();
    przeniesCzesc.oddanePudla = przeniesCzesc.oddanePudla || [];
    for (const [rk, ss] of wgReg) {
      const reg = kw.regiony.get(rk);
      const cale = ss.length === reg.liczbaSkl;
      if (cale) {
        kw.regiony.delete(rk);
        for (const [rkB] of sasiednieRegiony(rk, R)) { const B = kw.regiony.get(rkB); if (B && B !== reg) B.lacza.delete(rk); }
        reg.lacza = new Map();
        for (const p of reg.pudla) przeniesCzesc.oddanePudla.push(p);
        nk.regiony.set(rk, reg);
        for (const c of reg.komorki) { nk.regionKostki.set(c, rk); kw.regionKostki.delete(c); przeniesKomorke(kw, nk, c); }
        stat.przeniesioneKostki += reg.komorki.length;
      } else {
        const zbior = new Set(ss);
        const zostaja = [], ida = [];
        for (const c of reg.komorki) (zbior.has(reg.skl.get(c)) ? ida : zostaja).push(c);
        reg.komorki = zostaja;
        dotkRodzic.add(rk);
        const nr = nowyRegion(rk);
        nr.komorki = ida;
        nk.regiony.set(rk, nr);
        for (const c of ida) { nk.regionKostki.set(c, rk); kw.regionKostki.delete(c); przeniesKomorke(kw, nk, c); }
        stat.przeniesioneKostki += ida.length;
      }
    }
    // nowy kawałek: przelicz jego regiony (to koszt zależny od oderwanej części)
    for (const reg of nk.regiony.values()) { przeliczSkladowe(reg, nk, R); przeliczSumy(reg, nk, liczbaMat); scalRegion(reg, nk); reg.lacza = new Map(); }
    for (const reg of nk.regiony.values()) for (const [rkB, krok] of sasiednieRegiony(reg.rk, R)) if (rkB > reg.rk && nk.regiony.has(rkB)) przeliczLacza(nk.regiony, reg.rk, rkB, krok, R, nk);
    zlozPudla(nk);
    nk.masa = masaZSum(sumaRegionow(nk.regiony, liczbaMat), gestoscMat, h);
    return dotkRodzic;
  }
  function przeniesKomorke(kw, nk, c) {
    nk.komorki.set(c, kw.komorki.get(c)); nk.mat.set(c, kw.mat.get(c));
    gdzie.set(kw.komorki.get(c), nk.id);
    kw.komorki.delete(c); kw.mat.delete(c); kw.kotwice.delete(c);
  }

  function tnijRegiony(cel, stan, strategia, czas, t0) {
    const usun = wybierzSzybko(cel, (kid) => stan(kid).poza || POZA_ZERO);
    czas.wybor = teraz() - t0;
    const wgKawalka = new Map();
    for (const u of usun) { if (!wgKawalka.has(u.kawalek)) wgKawalka.set(u.kawalek, []); wgKawalka.get(u.kawalek).push(u.klucz); }
    const plan = { usunieteKomorki: [], zmienione: [], nowe: [], zniknely: [], czas, strategia, tryb: 'regiony', podzialy: [] };
    for (const kid of Array.from(wgKawalka.keys()).sort((a, b) => a - b)) {
      const kw = pobierz(kid);
      const klucze = wgKawalka.get(kid);
      const ruch = stan(kid);
      const staraMasa = kw.masa;
      for (const c of klucze) {
        const id = kw.komorki.get(c);
        plan.usunieteKomorki.push(id);
        kw.komorki.delete(c); kw.mat.delete(c); kw.kotwice.delete(c); gdzie.delete(id); idNaKlucz.delete(id);
      }
      let t1 = teraz();
      const dotk = usunZRegionow(kw, klucze);
      if (kw.komorki.size === 0) { kawalki.delete(kid); plan.zniknely.push(kid); continue; }
      const zmiana0 = przeliczDotkniete(kw, dotk);
      czas.regiony = (czas.regiony || 0) + teraz() - t1;

      t1 = teraz();
      const czesci = czesciGlobalne(kw.regiony);
      let zostaja, odchodza = [];
      if (kw.statyczny) {
        zostaja = czesci.filter((c) => c.kotwica);
        odchodza = czesci.filter((c) => !c.kotwica);
      } else {
        let naj = 0;
        for (let t = 1; t < czesci.length; t++) if (czesci[t].rozmiar > czesci[naj].rozmiar || (czesci[t].rozmiar === czesci[naj].rozmiar && czesci[t].min < czesci[naj].min)) naj = t;
        zostaja = [czesci[naj]];
        odchodza = czesci.filter((_, t) => t !== naj);
      }
      czas.spojnosc = (czas.spojnosc || 0) + teraz() - t1;

      const usunietePudla = zmiana0.usuniete.slice(); let dodanePudla = [];
      const noweKw = [];
      if (odchodza.length) {
        t1 = teraz();
        stat.podzialy++;
        const dotkRodzic = new Set();
        przeniesCzesc.oddanePudla = [];
        for (const cz of odchodza) {
          const nk = nowyKawalek(false);
          nk.pudla = [];
          const d = przeniesCzesc(kw, cz, nk);
          for (const x of d) dotkRodzic.add(x);
          noweKw.push(nk);
        }
        // pudła rodzica w regionach, które oddał w całości, znikają; regiony oddane częściowo są przeliczane
        for (const p of przeniesCzesc.oddanePudla) usunietePudla.push(p);
        for (const p of zmiana0.dodane) if (!dotkRodzic.size || true) dodanePudla.push(p);
        if (kw.komorki.size > 0) {
          const z = przeliczDotkniete(kw, dotkRodzic);
          for (const p of z.usuniete) usunietePudla.push(p);
          for (const p of z.dodane) dodanePudla.push(p);
        }
        // pudło dodane po cięciu, a potem oddane albo przeliczone, nie może zostać w dodanych
        {
          const kp = (p) => p.i0 + ',' + p.j0 + ',' + p.k0 + ',' + p.i1 + ',' + p.j1 + ',' + p.k1 + ',' + p.mat;
          const obecne = new Set(kw.pudla.map(kp));
          dodanePudla = dodanePudla.filter((p) => obecne.has(kp(p)));
        }
        czas.podzial = (czas.podzial || 0) + teraz() - t1;
        plan.podzialy.push({ kawalek: kid, oderwane: odchodza.length, przeniesione: odchodza.reduce((s, c) => s + c.rozmiar, 0), czas: czas.podzial });
      } else {
        for (const p of zmiana0.dodane) dodanePudla.push(p);
      }
      czas.scalanie = (czas.scalanie || 0);

      if (kw.komorki.size === 0) {
        kawalki.delete(kid);
        plan.zniknely.push(kid);
      } else {
        t1 = teraz();
        kw.masa = masaZSum(sumaRegionow(kw.regiony, liczbaMat), gestoscMat, h);
        czas.masa = (czas.masa || 0) + teraz() - t1;
        // pudła, które były usunięte i dodane bez zmian (region przeliczony, ale pudła te same), nie muszą być wymieniane
        const kluczP = (p) => p.i0 + ',' + p.j0 + ',' + p.k0 + ',' + p.i1 + ',' + p.j1 + ',' + p.k1 + ',' + p.mat;
        const licz = new Map();
        for (const p of usunietePudla) licz.set(kluczP(p), (licz.get(kluczP(p)) || 0) + 1);
        const dod2 = [];
        for (const p of dodanePudla) { const k = kluczP(p); if (licz.get(k)) licz.set(k, licz.get(k) - 1); else dod2.push(p); }
        const us2 = [];
        const zost = new Map(licz);
        for (const p of usunietePudla) { const k = kluczP(p); if (zost.get(k) > 0) { us2.push(p); zost.set(k, zost.get(k) - 1); } }
        const zmianaPudel = strategia === 'pelne' ? null : { usuniete: us2, dodane: dod2 };
        plan.zmienione.push({ kawalek: kid, statyczny: kw.statyczny, pudla: kw.pudla, zmianaPudel, masa: kw.masa, ruch: przeniesRuch(ruch, staraMasa, kw.masa), oderwane: odchodza.length });
      }
      for (const nk of noweKw) {
        plan.nowe.push({ kawalek: nk.id, z: kid, pudla: nk.pudla, masa: nk.masa, poza: ruch.poza || POZA_ZERO, ruch: przeniesRuch(ruch, staraMasa, nk.masa) });
      }
    }
    return plan;
  }

  // Wybór kostek: lista id przez mapę id -> klucz; funkcja z podpowiedzią kuli sprawdza tylko kostki w pudełku kuli.
  function wybierzSzybko(cel, pozaKawalka) {
    if (Array.isArray(cel) || cel instanceof Set || ArrayBuffer.isView(cel)) {
      const usun = [];
      for (const id of cel) { const kid = gdzie.get(id); if (kid === undefined) continue; const c = idNaKlucz.get(id); if (c === undefined) continue; usun.push({ kawalek: kid, klucz: c }); }
      return usun;
    }
    if (typeof cel === 'function' && cel.kula) {
      const { srodek, r } = cel.kula;
      const usun = [];
      const ids = cel.kawalki ? cel.kawalki : Array.from(kawalki.keys()).sort((a, b) => a - b);
      for (const kid of ids) {
        const kw = kawalki.get(kid); if (!kw) continue;
        const poza = pozaKawalka(kid);
        const l = doLokalnych(poza, srodek);
        const i0 = Math.floor((l[0] - r) / h - 0.5), i1 = Math.ceil((l[0] + r) / h + 0.5);
        const j0 = Math.floor((l[1] - r) / h - 0.5), j1 = Math.ceil((l[1] + r) / h + 0.5);
        const k0 = Math.floor((l[2] - r) / h - 0.5), k1 = Math.ceil((l[2] + r) / h + 0.5);
        if ((i1 - i0 + 1) * (j1 - j0 + 1) * (k1 - k0 + 1) > kw.komorki.size) { for (const u of wybierzKawalekPelny(cel, kid, poza)) usun.push(u); continue; }
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
          if (i < -512 || i > 511 || j < -512 || j > 511 || k < -512 || k > 511) continue;
          const c = klucz(i, j, k);
          const cid = kw.komorki.get(c);
          if (cid === undefined) continue;
          const lokalny = [(i + 0.5) * h, (j + 0.5) * h, (k + 0.5) * h];
          if (cel({ id: cid, kawalek: kid, i, j, k, mat: kw.mat.get(c), lokalny, swiat: doSwiata(poza, lokalny) })) usun.push({ kawalek: kid, klucz: c });
        }
      }
      return usun;
    }
    return wybierz(cel, pozaKawalka);
  }
  function wybierzKawalekPelny(cel, kid, poza) {
    const kw = kawalki.get(kid), usun = [];
    for (const [c, cid] of kw.komorki) {
      const [i, j, k] = zKlucza(c);
      const lokalny = [(i + 0.5) * h, (j + 0.5) * h, (k + 0.5) * h];
      if (cel({ id: cid, kawalek: kid, i, j, k, mat: kw.mat.get(c), lokalny, swiat: doSwiata(poza, lokalny) })) usun.push({ kawalek: kid, klucz: c });
    }
    return usun;
  }

  // Ruch części po cięciu: bryła sztywna. v' = v + ω × (c' − c) w świecie, ω' = ω. Środki masy w lokalnych współrzędnych, poza wspólna.
  function przeniesRuch(ruch, stara, nowa) {
    const poza = ruch.poza || POZA_ZERO;
    const v = ruch.v || [0, 0, 0], w = ruch.w || [0, 0, 0];
    if (!stara || stara.n === 0) return { v: v.slice(), w: w.slice() };
    const dl = [nowa.srodek[0] - stara.srodek[0], nowa.srodek[1] - stara.srodek[1], nowa.srodek[2] - stara.srodek[2]];
    const ds = obroc(poza.q, dl);
    const wx = iloczyn(w, ds);
    return { v: [v[0] + wx[0], v[1] + wx[1], v[2] + wx[2]], w: w.slice() };
  }

  const teraz = () => (typeof performance !== 'undefined' ? performance.now() : Number(process.hrtime.bigint()) / 1e6);

  // Opis do sprawdzeń
  function opisKawalka(id) {
    const kw = pobierz(id);
    return { id, statyczny: kw.statyczny, liczba: kw.komorki.size, pudla: kw.pudla, masa: kw.masa, komorki: Array.from(kw.komorki, ([c, cid]) => { const [i, j, k] = zKlucza(c); return { id: cid, i, j, k, mat: kw.mat.get(c), kotwica: kw.kotwice.has(c) }; }) };
  }
  function wszystkieKomorki() { const out = []; for (const kw of kawalki.values()) for (const id of kw.komorki.values()) out.push(id); return out.sort((a, b) => a - b); }

  return {
    h, materialy, gestoscMat,
    dodajKawalek, tnij, opisKawalka, wszystkieKomorki,
    kawalek: pobierz,
    listaKawalkow: () => Array.from(kawalki.keys()).sort((a, b) => a - b),
    kawalekKomorki: (id) => gdzie.get(id),
    scalPelne, scalMiejscowe, tryb, statystykiRegionow: stat,
  };
}

// ---------- gotowe narzędzia cięcia ----------
// Laser kulisty: usuwa kostki, których środek leży w kuli o promieniu r wokół punktu świata.
export function kula(srodek, r, kawalki = null) {
  const r2 = r * r;
  const f = (k) => { const d = k.swiat; const dx = d[0] - srodek[0], dy = d[1] - srodek[1], dz = d[2] - srodek[2]; return dx * dx + dy * dy + dz * dz <= r2; };
  if (kawalki) f.kawalki = kawalki;
  f.kula = { srodek, r }; // podpowiedź dla trybu regionów: sprawdza tylko kostki w pudełku kuli
  return f;
}
