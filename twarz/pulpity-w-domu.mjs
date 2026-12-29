// Pulpity zakładek w domu (25 XII 2026, pomocnik Opusa czatu). Status: próba. Sprawdzian: worker/pulpity-w-domu.test.mjs.
//
// W pamięci przeglądarki pulpit leży w swojej zakładce (L.podloga.d), bo ma mieć jedno Ctrl+Z z oknami. Do domu cały stan idzie jako
// jedna rzecz z ograniczonym miejscem na stan, a jeden pulpit ma 3 do 35 KB. Więc w drodze do domu treść pulpitu zostaje w osobnej rzeczy
// widok/1, a w stanie jest tylko wskazanie {v:1, w: rzecz, h: odcisk, a: wersja}. Po drodze z domu wskazanie znowu staje się treścią.
// Reszta (stan-w-domu.mjs, scalanie, kopie, kosz) widzi zawsze pełny stan: ten plik stoi tylko między nią a siecią.
//
// Zasady, których nie wolno złamać:
// - najpierw pulpit, dopiero po jego przyjęciu wskazanie na niego; gdy nie dojdzie, idzie stare wskazanie ze znakiem `czeka`;
// - niczyjej treści nie zastępujemy pustym wskazaniem: czego nie da się przeczytać przez chwilę, przerywa cały odczyt;
// - rzeczy leżą w prywatnym obszarze „Twoja Jaskinia”; bez niego nie zapisujemy żadnej (karteczki to jego notatki);
// - nic tu niczego nie odkłada ani nie kasuje;
// - strona sprzed pulpitów (otwarta w telefonie od wczoraj) przepisuje wskazania, których nie rozumie, i przy zderzeniu zostawia stare, choć
//   w domu leży już nowsza treść (zmierzone 25 XII: karteczka z komputera znikała). Poznajemy ją po braku znaku `pulpity` w stanie, bo pisze
//   tylko pola, które zna. Jej wskazanie mówi wtedy tylko, która to rzecz: treść bierzemy najnowszą;
// - karta zamykana zaraz po ruchu nie usłyszy odpowiedzi, więc nie ma na co czekać ze wskazaniem: wszystko idzie jednym żądaniem, a zmieniony
//   pulpit jedzie w stanie cały, {v:1, d, w: rzecz, a: wersja, z której wyrósł}. Następny zwykły zapis odkłada go do jego rzeczy;
// - wspólne z domem jest dokładnie to, na co wskazuje stan, nigdy nowsza rzecz. Każdy odkłada najpierw pulpit, a dopiero potem stan, więc przez
//   chwilę rzecz bywa nowsza niż stan, który o niej mówi. Dopóki braliśmy ją wtedy za wspólną, następny odczyt tego samego stanu pokazywał
//   starszą treść i wyglądało to jak „dom to zdjął”: karteczka z drugiego urządzenia znikała wszędzie, bez kopii (druga linia, 25 XII: 128 na
//   400 prób, gdy trzecie urządzenie zamknęło stronę zaraz po ruchu). Do nowszej rzeczy zaglądamy, gdy nasz zapis się z nią zderzył: jej
//   zmiany wchodzą do tego, co leży tutaj, a wspólne zostaje to, co mówi stan (`wspolny`, biorą je stan-w-domu.mjs i domPrzyjmij).

import { GRANICA_B, naWyjscie } from './stan-w-domu.mjs';

export const OPIS = 'Pulpit zakładki, zapisany z ręki.';
export const KLUCZ = 'jaskinia:pulpity';
const obiekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const kanon = (v) => (Array.isArray(v) ? v.map(kanon) : obiekt(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v);
const napis = (x) => (x === undefined ? '' : JSON.stringify(kanon(JSON.parse(JSON.stringify(x)))));
const rowne = (a, b) => napis(a) === napis(b);
function skrot(tx) {
  let a = 2166136261, b = 5381;
  for (let i = 0; i < tx.length; i++) { const c = tx.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36) + '-' + tx.length.toString(36);
}
export const odciskD = (d) => skrot(napis(d));
const zTrescia = (p) => obiekt(p) && p.v === 1 && obiekt(p.d) && obiekt(p.d.uklad);
const wskazaniem = (p) => obiekt(p) && p.v === 1 && !p.d && (typeof p.h === 'string' || !!p.czeka);
export const odciskPodlogi = (p) => (zTrescia(p) ? odciskD(p.d) : p === undefined || p === null ? undefined : p.h || napis(p));

// Każde `podloga` w czymkolwiek (zakładki, zapisane układy, kosz, kopie) przez f(pulpit, droga do L); kopiuje tylko to, co się zmienia.
export function zamien(x, f, droga = []) {
  if (!x || typeof x !== 'object') return x;
  let out = x;
  for (const k of Object.keys(x)) {
    const v = x[k], n = k === 'podloga' && (zTrescia(v) || wskazaniem(v)) ? f(v, droga) : zamien(v, f, [...droga, k]);
    if (n !== v) { if (out === x) out = Array.isArray(x) ? x.slice() : { ...x }; out[k] = n; }
  }
  return out;
}
// id zakładki, gdy to jest jej żywy pulpit, a nie migawka w zapisanym układzie, koszu czy kopii
const zakladka = (stan, droga) => (droga.length === 3 && droga[0] === 'spaces' && droga[2] === 'L' && stan.spaces[droga[1]] ? stan.spaces[droga[1]].id : null);
const zakladkiZ = (stan) => new Map((stan && Array.isArray(stan.spaces) ? stan.spaces : []).filter((s) => s && s.L && s.L.podloga).map((s) => [s.id, s.L.podloga]));

/* ---------- trójstronne scalenie jednego pulpitu ---------- */
const WGLAB = { uklad: { miejsca: {} }, regula: { dodane: {}, tylko: {}, ukryte: {} } };
function trzy(b, o, t, wglab, licz) {
  if (rowne(o, t)) return o;
  if (rowne(o, b)) return t;
  if (rowne(t, b)) return o;
  // brak spisu znaczy pusty spis: pulpit bez ani jednej położonej rzeczy nie ma w regule pola `dodane`. Dotąd zdjęta ostatnia karteczka wracała, gdy drugie urządzenie dołożyło tam cokolwiek (25 XII, trzeci odczyt)
  if (wglab && (obiekt(o) || o === undefined) && (obiekt(t) || t === undefined)) {
    const out = {}, O = o || {}, T = t || {};
    for (const k of new Set([...Object.keys(O), ...Object.keys(T)])) { const v = trzy(obiekt(b) ? b[k] : undefined, O[k], T[k], wglab[k], licz); if (v !== undefined) out[k] = v; }
    return (o && t) || Object.keys(out).length ? out : undefined;
  }
  if (o === undefined) return t; // zdjęte tu, zmienione tam: zmiana zostaje, jak przy zakładkach
  if (t === undefined) return o;
  licz.ile++;
  return o;
}
// b: ostatnie wspólne z domem, o: tu, t: tam. Oddaje { v: pulpit, przegrany: pulpit z drugiej strony, gdy czegoś z niego nie ma w v }.
export function scalPodloge(b, o, t) {
  const hb = odciskPodlogi(b), ho = odciskPodlogi(o), ht = odciskPodlogi(t);
  if (ho === ht) return { v: zTrescia(o) || !zTrescia(t) ? o : t, przegrany: null };
  // samo wskazanie nigdy nie przykrywa treści, którą tu mamy: z domu przychodzi już sklejone, więc gołe niesie albo coś, czego w domu nie ma, albo stara
  // karta tej samej przeglądarki, która przepisała je z domu do wspólnej pamięci (25 XII: karteczka z ostatnich sekund znikała)
  if (zTrescia(o) && wskazaniem(t)) return { v: o, przegrany: null };
  // „wspólne”, które nigdy do domu nie doszło (czeka, bez rzeczy), nie dowodzi, że ta strona nic nie zmieniła: wtedy sumujemy
  const niedoszle = wskazaniem(b) && !!b.czeka && !b.w;
  if (ho === hb && !(niedoszle && zTrescia(o) && zTrescia(t))) return { v: t, przegrany: null };
  if (ht === hb) return { v: o, przegrany: null };
  if (!o) return { v: t, przegrany: null };
  if (!t) return { v: o, przegrany: null };
  if (zTrescia(o) && zTrescia(t)) {
    const licz = { ile: 0 }, d = trzy(zTrescia(b) ? b.d : undefined, o.d, t.d, WGLAB, licz);
    return { v: { ...o, d }, przegrany: licz.ile ? t : null };
  }
  if (wskazaniem(o) && zTrescia(t)) return { v: t, przegrany: null };
  return { v: o, przegrany: zTrescia(t) ? t : null };
}

/* ---------- droga do domu i z domu ---------- */
const NA_WAGE = { v: 1, w: 'x'.repeat(26), h: 'x'.repeat(20), a: 1000000 };
const enc = new TextEncoder();
export const waga = (x) => enc.encode(JSON.stringify(zamien(x, (p) => (zTrescia(p) ? NA_WAGE : p)))).length;
/* Zapisany układ niesie teksty notatek, żeby wrócić cały także wtedy, gdy notatki już nie ma. Osiem zapisów z długą notatką ważyło przez to 116 KB i do domu nie szło NIC: ani przesunięte okno, ani ustawienie (druga linia, 25 XII).
   Teraz do domu idzie wtedy stan bez części tych tekstów: najpierw bez tych, które i tak stoją w nim obok jako żywe notatki, potem od najdłuższych. W tej przeglądarce zostają całe, a trójstronne scalanie bierze je stąd,
   bo przodkiem jest to, co naprawdę poszło. Zapis wyrzucony do kosza waży tyle samo co na półce, więc liczy się tak samo. Oddaje { stan, bez: nazwy zapisów, które straciły tekst } albo null, gdy i to za mało */
export function lzejszyStan(stan, granica) {
  const s = JSON.parse(JSON.stringify(stan)), lista = (x) => (Array.isArray(x) ? x : []), z = [...lista(s.saved), ...lista(s.trash).filter((x) => x && x.kind === 'saved').map((x) => x.data)].filter((x) => x && x.data && x.data.notes && typeof x.data.notes === 'object'), zywe = s.notes || {}, tekst = (n) => (typeof n === 'string' ? n : (n && n.text) || ''), bez = new Set();
  for (const x of z) for (const [id, n] of Object.entries(x.data.notes)) if (zywe[id] && zywe[id].text === tekst(n)) delete x.data.notes[id];
  if (waga(s) > granica && s.ust) for (const k of Object.keys(s.ust)) if (k.startsWith('przejazd.')) delete s.ust[k]; // przejazd (52l-przejazd.js) da się przejechać jeszcze raz, notatki nikt drugi raz nie napisze; w przeglądarce, w której jechał, zostaje
  let ile = waga(s); const l = z.flatMap((x) => Object.entries(x.data.notes).map(([id, n]) => ({ x, id, b: enc.encode(JSON.stringify(n)).length }))).sort((p, q) => q.b - p.b);
  for (const q of l) { if (ile <= granica) break; delete q.x.data.notes[q.id]; ile -= q.b; bez.add(String(q.x.name || '')); } // szacunek z góry: każdy tekst waży co najmniej tyle
  return waga(s) <= granica ? { stan: s, bez: [...bez] } : null;
}

// czytaj() i zapisz(cialo, o): to samo, co dostaje stanWDomu. pobierz(adres) -> { status, odp }, rzuca przy błędzie sieci.
// lokalny() -> { stan, kopie } (pełne), baza() -> ostatni stan wspólny z domem, pamiec: { czytaj() -> obiekt, pisz(obiekt) }.
export function pulpityWDomu({ czytaj, zapisz, pobierz, lokalny, baza = () => null, pamiec, obszarDomyslny = null, powiedz = () => {}, granica = GRANICA_B }) {
  // Pamięć czytana raz: dwie karty tej przeglądarki mają każda swoją i pilnuje ich wersja rzeczy w domu (409), nie wspólny zapis.
  const byla = (pamiec && pamiec.czytaj()) || {};
  const zak = { ...byla.zak }, znane = { ...byla.znane }, zderzone = new Set();
  let mowione = !!byla.mowione, obszar = null;
  const zapamietaj = () => { const k = Object.keys(znane); if (k.length > 400) for (const x of k.slice(0, k.length - 300)) delete znane[x]; if (pamiec) pamiec.pisz({ zak, znane, mowione }); }; // znane to skrót drogi: zapomniany zapis znajdzie się po swoim op
  const poznaj = (id, rz) => { const r = zak[id]; if (!r || r.w !== rz.w || !(r.wersja > rz.wersja)) zak[id] = { w: rz.w, wersja: rz.wersja, h: rz.h, niepewne: (r && r.w === rz.w && r.niepewne) || [] }; };

  const dDoRzeczy = (d, nazwa, klucz) => ({ nazwa: String(nazwa || 'Pulpit').slice(0, 80), opis: OPIS, uklad: { ...d.uklad, z: 'zakladka', klucz }, ...(d.regula !== undefined && d.regula !== null ? { regula: d.regula } : {}) });
  const dZRzeczy = (c) => { const { z: _z, klucz: _k, ...uklad } = (c && c.uklad) || {}; return { uklad, ...(c && c.regula !== undefined ? { regula: c.regula } : {}) }; };
  // chwilowy brak (sieć, 429, błąd domu) rzuca; „nie ma i nie będzie” oddaje null
  async function wez(adres) {
    const w = await pobierz(adres);
    if (w.status >= 200 && w.status < 300 && w.odp) return w.odp;
    if (w.status >= 400 && w.status < 500 && w.status !== 429 && w.status !== 408 && w.status !== 401 && w.status !== 403) return null;
    throw new Error('pulpit: ' + w.status);
  }
  // stan bez znaku. Strona sprzed pulpitów wyrzuca też z widoków miejsce, w którym stało oko nad pulpitem (`p:<zakładka>`): to nie jest jego zmiana
  function bezZnaku(stan, b) {
    if (!obiekt(stan)) return stan;
    const { pulpity: _znak, ...out } = stan, s = Array.isArray(stan.spaces) ? stan.spaces : [];
    const oczy = Object.entries((b && obiekt(b.views) && b.views) || {}).filter(([k]) => k.startsWith('p:') && !(obiekt(stan.views) && k in stan.views) && s.some((x) => x && ('p:' + x.id === k || 'p:' + x.id + ':t' === k)));
    if (oczy.length) out.views = { ...stan.views, ...Object.fromEntries(oczy) };
    return out;
  }
  async function najnowszy(rzecz) {
    const o = await wez('/api/srodowisko/rzecz?historia=1&id=' + encodeURIComponent(rzecz)), r = o && o.rzecz;
    if (!r || !r.cechy || !obiekt(r.cechy.uklad)) return null;
    const d = dZRzeczy(r.cechy);
    return { w: r.id, wersja: r.wersja, h: odciskD(d), d, klucz: r.cechy.uklad.klucz };
  }
  async function zWersji(rzecz, a) {
    const o = await wez('/api/srodowisko/wersja?id=' + encodeURIComponent(rzecz) + '&akt=' + a), c = o && o.wersja && o.wersja.cechy;
    return c && obiekt(c.uklad) ? dZRzeczy(c) : null;
  }

  /* z domu: wskazania na treść */
  async function sklej(r) {
    const surowy = r && r.cechy && r.cechy.stan, kopie = r && r.cechy && r.cechy.kopie, dawna = obiekt(surowy) && surowy.pulpity !== 1;
    const l = lokalny(), b = baza(), tresci = new Map(), moje = zakladkiZ(l.stan), wspolne = zakladkiZ(b);
    const stan = bezZnaku(surowy, dawna ? b : null);
    for (const zrodlo of [b, l.kopie, l.stan]) zamien(zrodlo, (p) => { if (zTrescia(p)) tresci.set(odciskD(p.d), p.d); return p; });
    const szukane = [], ile = new Map(); // ile zakładek wskazuje na tę samą rzecz
    const wynik = new Map(), wprost = []; // wprost: pulpity, które przyjechały w stanie całe
    const zeStanu = new Map(); // co o pulpicie mówi sam stan, gdy wynik ma więcej: jego rzecz poszła dalej
    const zTejWersji = async (p) => tresci.get(p.h) || (await zWersji(p.w, p.a)), swoj = (id, n) => !!(zak[id] && zak[id].w === n.w && (zak[id].niepewne || []).includes(n.h)); // swój: to, co sami wysłaliśmy i nie usłyszeliśmy odpowiedzi, nie jest cudzą zmianą
    zamien(stan, (p, droga) => { const id = zakladka(stan, droga); if (wskazaniem(p)) { szukane.push({ p, id }); if (id) ile.set(p.w, (ile.get(p.w) || 0) + 1); } else if (p.w || p.a) wprost.push({ p, id }); return p; });
    zamien(kopie, (p) => { if (wskazaniem(p)) szukane.push({ p, id: null }); return p; });
    await Promise.all(wprost.map(async ({ p, id }) => {
      const sporny = !dawna && typeof p.w === 'string' && zderzone.has(id);
      let d = p.d; const n = (dawna || sporny) && typeof p.w === 'string' ? await najnowszy(p.w) : null; if (dawna && n && n.wersja !== p.a) d = n.d; // stara strona trzyma go od dawna, a rzecz poszła dalej
      if (sporny && n) { // z jednej wersji wyrosły dwie: ta, która przyjechała w stanie, i ta, którą ktoś właśnie odłożył. Sam jej numer, bez treści, kazałby następnemu zapisowi ją przykryć
        zderzone.delete(id);
        if (n.wersja !== p.a && !swoj(id, n)) { const z = await zWersji(p.w, p.a); d = scalPodloge(z ? { v: 1, d: z } : null, { v: 1, d: p.d }, { v: 1, d: n.d }).v.d; zeStanu.set(p, { v: 1, d: p.d }); }
        poznaj(id, n);
      }
      wynik.set(p, { v: 1, d }); if (id && typeof p.w === 'string' && !(zak[id] && zak[id].w === p.w)) zak[id] = { w: p.w, wersja: n ? n.wersja : p.a, h: n ? n.h : '', niepewne: [] };
    }));
    await Promise.all(szukane.map(async ({ p, id }) => {
      // bez rzeczy w domu (nigdy nie doszedł) wskazanie zostaje, jak jest: to, co ma tę treść, pozna to i dośle ją
      if (typeof p.w !== 'string') return;
      if (!id) {
        const d = tresci.get(p.h) || (await zWersji(p.w, p.a));
        if (d) { wynik.set(p, { v: 1, d }); if (!p.czeka) znane[odciskD(d)] = { w: p.w, a: p.a }; }
        return;
      }
      const sporny = zderzone.delete(id), wspolna = ile.get(p.w) > 1, zwykly = !dawna && !wspolna;
      const d0 = zwykly && !sporny ? await zTejWersji(p) : null;
      if (d0) {
        wynik.set(p, { v: 1, d: d0 });
        poznaj(id, { w: p.w, wersja: p.a, h: p.h });
        return;
      }
      const n = await najnowszy(p.w);
      if (n && wspolna && n.klucz !== id) {
        // strona sprzed pulpitów powieliła zakładkę razem ze wskazaniem: rzecz zostaje przy tej, która ją założyła, a kopia bierze samą treść
        // i przy następnym zapisie dostaje własną
        const d = tresci.get(p.h) || (await zWersji(p.w, p.a));
        delete zak[id];
        wynik.set(p, { v: 1, d: d || n.d });
        return;
      }
      if (n) {
        znane[n.h] = { w: n.w, a: n.wersja };
        const swoje = swoj(id, n) && (wspolne.get(id) || moje.get(id)), z = zwykly && !swoje && n.wersja !== p.a ? await zTejWersji(p) : null;
        poznaj(id, n);
        wynik.set(p, swoje || { v: 1, d: n.d });
        if (z) zeStanu.set(p, { v: 1, d: z });
      } else {
        // rzeczy nie ma: to, co tu jest, nie ustępuje pustemu
        const zastepczy = wspolne.get(id) || moje.get(id);
        delete zak[id];
        if (zTrescia(zastepczy)) wynik.set(p, zastepczy);
      }
    }));
    // zderzenie z pulpitem, którego dom nie ma w stanie: następny zapis bierze jego wersję (poprzednia zostaje w historii rzeczy)
    for (const id of [...zderzone]) { zderzone.delete(id); if (zak[id]) { const n = await najnowszy(zak[id].w); if (n) poznaj(id, n); else delete zak[id]; } }
    zapamietaj();
    if (!r || !r.cechy) return r;
    const podstaw = (p) => wynik.get(p) || p;
    return { ...r, cechy: { ...r.cechy, stan: zamien(stan, podstaw), ...(kopie !== undefined ? { kopie: zamien(kopie, podstaw) } : {}) }, ...(zeStanu.size ? { wspolny: zamien(stan, (p) => zeStanu.get(p) || podstaw(p)) } : {}) };
  }

  // poloz wymienia całą rzecz. Pominięcie za dużych kopii usuwało z bieżącej wersji też poprzednie.
  // Pamiętamy to, co dom przyjął, ze wskazaniami na wersje pulpitów. Jawne [] dalej usuwa kopie.
  let kopieDomu;
  async function zapiszStan(c, o) {
    const cechy = c.cechy.kopie === undefined && kopieDomu !== undefined ? { ...c.cechy, kopie: kopieDomu } : c.cechy;
    const w = await zapisz({ ...c, cechy }, o);
    if (dobrze(w)) kopieDomu = cechy.kopie;
    return w;
  }

  async function czytajCale() {
    const r = await czytaj();
    if (r && r.obszar) obszar = r.obszar;
    const cale = await sklej(r || null);
    kopieDomu = r?.cechy?.kopie;
    return r ? cale : r;
  }

  async function poloz(op, rzecz, cechy, o) {
    if (!obszar) obszar = obszarDomyslny && (await obszarDomyslny());
    if (!obszar) return { status: 0, odp: {} };
    return zapisz({ op, co: 'poloz', rodzaj: 'widok/1', cechy, ...(rzecz ? { rzecz: rzecz.w, wersja: rzecz.wersja } : { obszar }) }, o);
  }
  const dobrze = (w) => !!w && w.status >= 200 && w.status < 300 && w.odp && w.odp.ok !== false;

  // pulpit zakładki -> wskazanie, null (nie doszedł) albo 'zderzenie'
  async function wyslijZakladke(id, d, nazwa, o) {
    const h = odciskD(d);
    for (let proba = 0; proba < 3; proba++) {
      const r = zak[id];
      if (r && r.h === h && (r.n === undefined || r.n === nazwa)) return { v: 1, w: r.w, h, a: r.wersja };
      if (r) { r.niepewne = [h, ...(r.niepewne || []).filter((x) => x !== h)].slice(0, 4); zapamietaj(); }
      let w;
      try { w = await poloz('pul-' + skrot(id + ' ' + h + ' ' + (r ? r.w + ' ' + r.wersja : 'nowy') + ' ' + nazwa), r, dDoRzeczy(d, nazwa, id), o); } catch { return null; }
      if (dobrze(w) && w.odp.wersja !== undefined) {
        zak[id] = { w: w.odp.rzecz || r.w, wersja: w.odp.wersja, h, n: nazwa, niepewne: [] };
        znane[h] = { w: zak[id].w, a: zak[id].wersja };
        zapamietaj();
        return { v: 1, w: zak[id].w, h, a: zak[id].wersja };
      }
      if (w.status === 404 && r) { delete zak[id]; continue; }
      if (w.status !== 409 || !r) return null;
      let n;
      try { n = await najnowszy(r.w); } catch { return null; }
      if (!n) { delete zak[id]; continue; }
      if (n.h === h || r.niepewne.includes(n.h) || n.h === r.h) { zak[id] = { w: n.w, wersja: n.wersja, h: n.h, niepewne: r.niepewne }; continue; }
      return 'zderzenie';
    }
    return null;
  }
  // migawka (zapisany układ, kosz, kopia) się nie zmienia: własna rzecz, raz, pod swoim odciskiem
  async function wyslijMigawke(d, o) {
    const h = odciskD(d);
    if (!znane[h]) {
      let w;
      try { w = await poloz('pul-h-' + h, null, dDoRzeczy(d, 'Pulpit (zapis)', 'h:' + h), o); } catch { return null; }
      if (!dobrze(w) || !w.odp.rzecz || w.odp.wersja === undefined) return null;
      znane[h] = { w: w.odp.rzecz, a: w.odp.wersja };
    }
    return { v: 1, w: znane[h].w, h, a: znane[h].a };
  }

  function uwazaj(n) {
    if (n > granica * 0.8) { if (!mowione) { mowione = true; zapamietaj(); powiedz('blisko', { bajtow: n, granica }); } }
    else if (mowione && n < granica * 0.7) { mowione = false; zapamietaj(); }
  }

  // jednym żądaniem: tyle, ile wolno wysłać karcie, która się zamyka (64 KB na wszystko); za dużo → null i zostaje zwykła droga
  function naRaz(cialo, zywe) {
    const id = new Map(zywe.map((x) => [x.p, x.id])), { stan, kopie } = cialo.cechy;
    const f = (p) => { if (!zTrescia(p)) return p; const h = odciskD(p.d), r = id.has(p) ? zak[id.get(p)] : null, zn = id.has(p) ? null : znane[h]; if (r && r.h === h) return { v: 1, w: r.w, h, a: r.wersja }; if (zn) return { v: 1, w: zn.w, h, a: zn.a }; return { v: 1, d: p.d, ...(r ? { w: r.w, a: r.wersja } : {}) }; };
    const out = { ...cialo, cechy: { ...cialo.cechy, stan: { ...zamien(stan, f), pulpity: 1 }, ...(kopie !== undefined ? { kopie: zamien(kopie, f) } : {}) } };
    if (naWyjscie(JSON.stringify(out))) return { ruch: out };
    // Ostatni ruch okna może się jeszcze zmieścić z poprzednimi kopiami. Nowe pozostają do wysłania.
    if (!kopie?.length) return null;
    const ruch = { ...out, cechy: { ...out.cechy, kopie: kopieDomu } };
    return naWyjscie(JSON.stringify(ruch)) ? { ruch, czeka: true } : null;
  }

  async function zapiszCale(cialo, o) {
    const { stan, kopie } = cialo.cechy;
    const zywe = [], migawki = [];
    zamien(stan, (p, droga) => { if (zTrescia(p)) { const id = zakladka(stan, droga); if (id) zywe.push({ p, id, nazwa: stan.spaces[droga[1]].name }); else migawki.push(p); } return p; });
    zamien(kopie, (p) => { if (zTrescia(p)) migawki.push(p); return p; });
    if (!zywe.length && !migawki.length) { uwazaj(waga(stan)); return zapiszStan(cialo, o); }
    if (o && o.keepalive) {
      const jedno = naRaz(cialo, zywe);
      if (jedno) {
        const w = await zapiszStan(jedno.ruch, o);
        return jedno.czeka ? { ...w, niepelne: true, stanDomu: stan } : w;
      }
    }
    const wsk = new Map(), czekaja = new Map(), przed = zderzone.size;
    // najpierw zakładki: zapisany układ o tej samej treści bierze potem ich rzecz i nic nie kosztuje
    for (const { p, id, nazwa } of zywe) {
      const w = await wyslijZakladke(id, p.d, nazwa, o);
      if (w === 'zderzenie') { zderzone.add(id); continue; }
      if (w) wsk.set(p, w);
      else { const r = zak[id]; wsk.set(p, r ? { v: 1, w: r.w, h: r.h, a: r.wersja, czeka: 1 } : { v: 1, h: odciskD(p.d), czeka: 1 }); czekaja.set(p, id); }
    }
    // wszystkie zderzenia naraz, żeby jeden odczyt i jedno scalenie je załatwiły; stan czeka
    if (zderzone.size > przed) return { status: 409, odp: { ok: false, status: 409, blad: 'pulpit zmienił się na innym urządzeniu' } };
    let niepelne = czekaja.size > 0;
    for (const p of migawki) {
      const w = await wyslijMigawke(p.d, o);
      wsk.set(p, w || { v: 1, h: odciskD(p.d), czeka: 1 });
      if (!w) niepelne = true;
    }
    zapamietaj();
    const podstaw = (p) => wsk.get(p) || p;
    const chude = { ...zamien(stan, podstaw), pulpity: 1 };
    uwazaj(enc.encode(JSON.stringify(chude)).length);
    const odp = await zapiszStan({ ...cialo, cechy: { ...cialo.cechy, stan: chude, ...(kopie !== undefined ? { kopie: zamien(kopie, podstaw) } : {}) } }, o);
    if (!niepelne) return odp;
    // co dom naprawdę ma: przodek następnego scalenia nie może udawać, że ma treść, która nie doszła
    const wspolne = zakladkiZ(baza());
    return { ...odp, niepelne: true, stanDomu: zamien(stan, (p) => (czekaja.has(p) ? wspolne.get(czekaja.get(p)) || wsk.get(p) : p)) };
  }

  return { czytaj: czytajCale, zapisz: zapiszCale, waga, lzejszy: lzejszyStan };
}
