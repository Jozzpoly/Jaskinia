// Wspólna praca (23 XII 2026, Opus Code): jedna praca, a w niej naraz kilka okien, urządzeń, ludzi i agentów. Czysta logika, bez sieci i bez
// zegara; działa w domu (worker/pokoj.mjs) i w przeglądarce (twarz/jaskinia/52h-pokoj.js). Serce pracy: public/praca-zywa.mjs.
// Jozz, 16 X: „jedna gra w wielu oknach”; 17 XII: „to nasz wspólny dom ma być”. Do 23 XII praca żyła w jednej przeglądarce, a dom dostawał co
// kilkanaście sekund całość: telefon, znajomy i agent mieli kopie, nie tę samą pracę.
//
// Jak to się układa:
//   pokoj       dom. Przyjmuje ruchy po jednym i nadaje im kolejność (w). Ruch zapisany na starszym stanie przenosi na dzisiejszy: ręka
//               wygrywa (przemoz), maszyna ustępuje (przenies). Oddaje ruch tak, jak wszedł, i ten sam ruch dostają wszyscy.
//   uczestnik   przeglądarka. Trzyma kopię tego, co dom potwierdził, a na niej swoje ruchy, o których dom jeszcze nie odpowiedział. Na ekranie
//               stoi jedno i drugie, więc ręka nie czeka na sieć, a bez sieci praca idzie dalej i wchodzi po powrocie.
// Każdy puszcza te same ruchy w tej samej kolejności przez ten sam kod, więc każdy ma ten sam stan i te same kroki. Tego pilnuje test na tysiącach
// losowych sesji z opóźnieniami i zerwaniami (worker/praca-wspolna.test.mjs).
//
// Ruch: { co: 'zmien', latka, nazwa, ciag, i, samo, po, kiedy, skad?, obok? } | { co: 'cofnij', i|nr, razem } | { co: 'ponow', i|nr }
import { dokument, roznica, zastosuj, odwroc, przenies, przemoz } from './praca-zywa.mjs';

// Dom trzyma mniej kroków niż przeglądarka: leżą w jego bazie i idą do każdego, kto wchodzi.
export const GRANICE = { krokow: 300, waga: 1500000 };
// Dom bierze wiadomość do 8 000 000 znaków (do 27 XII 2026: 900 000). Ruch cięższy niż NARAZ (wczytany GIF, model z teksturami) idzie po kawałku jako jeden gest, więc w historii jest jednym krokiem.
// Do 25 XII szedł cały: dom mówił „za duża wiadomość”, ruch zostawał w drodze na zawsze i nic, co przyszło po nim, z tego okna już nie wychodziło (obca ręka, 25 XII).
export const NARAZ = 600000, NAJCIEZSZA = 7900000;
function kawalek(latka, ile) { // początek łatki, który mieści się w jednej wiadomości; ta sama łatka, gdy mieści się cała
  const w = []; let s = 2;
  for (const o of latka) {
    const m = JSON.stringify(o).length + 1; if (s + m <= ile) { w.push(o); s += m; continue; }
    if (Array.isArray(o.w) && o.w.length > 1) { // wiele rzeczy wstawionych w jednym miejscu: tyle, ile wejdzie
      const cz = []; let q = s + m - JSON.stringify(o.w).length; for (const e of o.w) { const n = JSON.stringify(e).length + 1; if (q + n > ile && (cz.length || w.length)) break; cz.push(e); q += n; }
      if (cz.length) w.push({ ...o, w: cz });
    }
    if (!w.length) w.push(o); // jedna rzecz cięższa niż wiadomość: niech dom powie, że jej nie weźmie
    return w;
  }
  return latka;
}
function wykonaj(d, r, imie = (k) => k) {
  const o = r.co === 'cofnij' ? d.cofnij({ nr: r.nr, razem: !!r.razem, przez: imie(r.kto) }) : r.co === 'ponow' ? d.ponow({ nr: r.nr })
    : d.zmien({ latka: r.latka, nazwa: r.nazwa || '', kto: imie(r.kto), kiedy: r.kiedy || 0, ciag: r.ciag ?? null, i: r.i || null, samo: !!r.samo, po: !!r.po, skad: r.skad || null, obok: r.obok || null });
  d.wyrownaj(); return o;
}
const wagi = new WeakMap(), waga = (l) => { let w = wagi.get(l); if (w === undefined) wagi.set(l, w = JSON.stringify(l).length); return w; };
const przemianuj = (z, f) => { const k = (x) => (x.m ? x : { ...x, kto: f(x.kto), ...(x.cof ? { cof: f(x.cof) } : {}) }); return { ...z, kroki: (z.kroki || []).map(k), cofniete: (z.cofniete || []).map(k) }; };
const ostatniMoj = (l, kto) => l.filter((x) => (x.cof || x.kto) === kto).pop();

export function pokoj({ zapis = null, w = 1, pamieta = 400 } = {}) {
  let d = dokument({ granice: GRANICE, ...(zapis || {}) }), nr = w, stany = [d.stan], od = w; // stany[i] to stan z wersji od + i
  const dalej = (r) => { nr++; stany.push(d.stan); if (stany.length > pamieta) { stany.splice(0, stany.length - (pamieta >> 1)); od = nr - stany.length + 1; } return { ...r, w: nr }; };
  // ruch od kogoś, kto widział wersję r.w. Oddaje { ruch } do rozesłania, { nic } (nie ma już czego zmienić), { spor, krok } albo { nieaktualne }
  function przyjmij(r, kto) {
    if (r.co === 'cofnij' || r.co === 'ponow') {
      const l = r.co === 'cofnij' ? d.kroki : d.cofniete, k = r.i !== undefined ? l.find((x) => x.i === r.i) : r.nr !== undefined ? l.find((x) => x.nr === r.nr) : ostatniMoj(l, kto);
      if (!k) return { nic: true };
      const q = { co: r.co, nr: k.nr, ...(r.razem ? { razem: true } : {}), kto }, o = wykonaj(d, q);
      if (!o) return { nic: true };
      return o.spor ? { spor: o.spor, krok: o.krok } : { ruch: dalej(q), krok: o.krok };
    }
    const baza = r.w === nr ? d.stan : r.w >= od && r.w < nr ? stany[r.w - od] : undefined;
    if (baza === undefined) return { nieaktualne: true };
    const latka = r.w === nr ? r.latka : r.samo ? przenies(r.latka, roznica(baza, d.stan)).latka : przemoz(r.latka, roznica(baza, d.stan), d.stan);
    if (!latka.length && !r.obok) return { nic: true };
    const q = { co: 'zmien', latka, kto, kiedy: r.kiedy || 0, nazwa: r.nazwa || '', ciag: r.ciag ?? null, ...(r.i ? { i: r.i } : {}), ...(r.samo ? { samo: true } : {}), ...(r.po ? { po: true } : {}), ...(r.skad ? { skad: r.skad } : {}), ...(r.obok ? { obok: r.obok } : {}) }, o = wykonaj(d, q);
    return { ruch: dalej(q), krok: o && o.krok };
  }
  // czyjaś cała wersja, wyrosła ze stanu `baza` (agent dał kopię, właściciel zmienił rzecz w domu inną drogą): wchodzi to, co ona naprawdę zmieniła
  function wpusc({ baza, nowy, latka, kto, nazwa, kiedy = 0, skad = null, i = null, idzieSamo = null }) {
    const o = d.przyjmij({ baza, nowy, latka, idzieSamo, kto, nazwa, kiedy, skad, i }), z = o.zmiana; d.wyrownaj();
    return { sporne: o.sporne, krok: z && z.krok, ruch: z ? dalej({ co: 'zmien', latka: z.latka, kto, kiedy, nazwa: z.krok ? z.krok.nazwa : '', ciag: null, ...(i ? { i } : {}), ...(skad ? { skad } : {}) }) : null };
  }
  return { przyjmij, wpusc, zapis: () => d.zapis(), get w() { return nr; }, get stan() { return d.stan; }, get kroki() { return d.kroki; }, get cofniete() { return d.cofniete; } };
}

// ja: jak nazywa mnie dom (moje kroki stoją tu jako 'ja'); k: to jedno okno albo karta, inne na każdym urządzeniu. Ma te same słowa co dokument
// (zmien, cofnij, ponow, przyjmij, stan, kroki, zapis…), więc strona, która trzymała dokument, trzyma teraz jego i nie wie o różnicy.
export function uczestnik({ ja = 'ja', k = 'k', zapis = null, w = 0, pisze = true, czeka = [], potw: odlozone = [], n = 0, naraz = NARAZ } = {}) {
  const tu = (kto) => (kto === ja ? 'ja' : kto), tam = (kto) => (kto === 'ja' ? ja : kto); // ja przychodzi od domu, przy powitaniu
  let pd = dokument(przemianuj({ granice: GRANICE, ...(zapis || {}) }, tu)), sd, nr = n, lot = null, obce = false, kolejka = czeka.map((x) => ({ ...x })), potw = odlozone.filter((x) => Array.isArray(x.l) && Array.isArray(x.d)).map((x) => ({ ...x, d: x.d.slice() }));
  const opis = ({ kto = 'ja', kiedy = 0, ciag = null, samo = false, po = false, skad = null, obok = null, rola = null }) => ({ kto, kiedy, ciag, samo, po, skad, obok, ...(samo && rola ? { rola } : {}) });
  // dalszy ciąg tego samego gestu (albo tej samej maszyny), którego początek jeszcze nie wyszedł: pójdzie razem z nim jako jeden ruch
  const ciagDalszy = (x) => { const o = kolejka[kolejka.length - 1]; return o && !o.n && o.co === 'zmien' && !!o.samo === !!x.samo && o.rola === x.rola && o.kto === x.kto && !o.obok && !x.obok && !x.skad && (x.samo || (x.ciag !== null && o.ciag === x.ciag && !!o.po === !!x.po)) ? o : null; };
  function zapamietaj(x) { const o = ciagDalszy(x); if (o) { o.b = x.b; o.nazwa = x.nazwa; o.kiedy = x.kiedy; } else kolejka.push(x); }
  function zmien(o) {
    const x = opis({ ...o, ciag: o.ciag == null ? null : k + ':' + o.ciag }), t = ciagDalszy(x), i = x.samo ? null : t ? t.i : o.i || k + '.' + ++nr, a = sd.stan, r = sd.zmien({ ...o, ciag: x.ciag, i });
    if (r) zapamietaj({ co: 'zmien', a, b: sd.stan, i, nazwa: r.krok && !x.samo ? r.krok.nazwa : '', ...x });
    return r;
  }
  const imieKroku = (x) => (x.i ? { i: x.i } : { nr: x.nr }), ten = (l, x) => l.find((s) => (x.i ? s.i === x.i : s.nr === x.nr));
  function cofnij(o = {}) {
    const x = o.nr !== undefined ? sd.kroki.find((s) => s.nr === o.nr) : sd.kroki.filter((s) => o.kto === undefined || s.kto === o.kto).pop(), r = x ? sd.cofnij({ nr: x.nr, razem: !!o.razem, przez: 'ja' }) : null;
    if (r && !r.spor) kolejka.push({ co: 'cofnij', ...imieKroku(x), razem: !!o.razem });
    return r;
  }
  function ponow() { // to, co cofnąłem ja: ktoś inny mógł cofnąć coś swojego po mnie
    const x = ostatniMoj(sd.cofniete, 'ja'), r = x ? sd.ponow({ nr: x.nr }) : null;
    if (r && !r.spor) kolejka.push({ co: 'ponow', ...imieKroku(x) });
    return r;
  }
  function przyjmij(o) {
    const i = o.i || k + '.' + ++nr, a = sd.stan, r = sd.przyjmij({ ...o, i });
    if (r.zmiana) kolejka.push({ co: 'zmien', a, b: sd.stan, i, nazwa: r.zmiana.krok && !o.samo ? r.zmiana.krok.nazwa : '', ...opis(o) });
    return r;
  }
  // moje ruchy na tym, co dom ma dzisiaj. Oddaje różnicę wobec tego, co stało na ekranie
  function przebuduj() {
    const nd = dokument(pd.zapis());
    for (const x of lot ? [lot, ...kolejka] : kolejka) {
      if (x.co !== 'zmien') { const q = ten(x.co === 'cofnij' ? nd.kroki : nd.cofniete, x); if (q) nd[x.co]({ nr: q.nr, razem: x.razem, przez: 'ja' }); continue; }
      let l = x.latka; if (l) delete x.latka; else { const l0 = roznica(x.a, x.b), y = roznica(x.a, nd.stan); l = !y.length ? l0 : x.samo ? przenies(l0, y).latka : przemoz(l0, y, nd.stan); } // latka: odłożona w przeglądarce, zapisana na tym samym podłożu
      x.a = nd.stan; if (l.length || x.obok) nd.zmien({ latka: l, nazwa: x.nazwa, i: x.i, ...opis(x) }); x.b = nd.stan;
    }
    const bylo = sd ? sd.stan : nd.stan; sd = nd; return roznica(bylo, sd.stan);
  }
  przebuduj();
  // Ruchy potwierdzone, których dom nie ma jeszcze w bazie (potw), też idą do pamięci przeglądarki: gdy dom padnie przed zapisem, a strona w tej samej chwili się odświeży,
  // nikt inny ich nie pamięta (25 XII 2026). Potwierdzony obraz pracy już je niesie, więc leżą jako droga wstecz od niego: l to ruch tak, jak wszedł w domu, a d to łatki
  // wszystkiego, co weszło od niego do następnego (null: droga urwana, liczy się ją ze stanów a i b). Różnic nie liczymy przy każdym zapisie: na mapie z 36 tys. kolumn to 10 ms
  // sztuka. Najstarsze odpadają, gdy razem ważą za dużo, a zegar świata nie idzie wcale. Czy dom ruch ma, rozstrzyga po powrocie jego numer (zk, n), jak przy ruchu w drodze
  function doOdlozenia() {
    const w = []; let ile = 0, po = pd.stan, dalej = [];
    for (let i = potw.length - 1; i >= 0; i--) {
      const x = potw[i]; x.l ||= roznica(x.a, x.b); x.d ||= [roznica(x.b, po)]; po = x.a;
      if (x.samo) { dalej = [x.l, ...x.d, ...dalej]; continue; }
      const { a: _a, b: _b, ...reszta } = x, d = [...x.d, ...dalej].filter((l) => l.length); dalej = []; ile += waga(x.l) + d.reduce((n, l) => n + waga(l), 0);
      if (ile > 2 * GRANICE.waga && w.length) break; w.unshift({ ...reszta, d });
    }
    return w;
  }
  function poOdlozonych(l) { const x = potw[potw.length - 1]; if (!x || !x.d) return; x.d.push(l); if (x.d.length > 500) { rozwin(); x.d = null; } } // dom długo nie zapisuje (pula doby): zamiast tysięcy tyknięć zostaje jedna różnica
  // stany sprzed i po każdym odłożonym ruchu. Potrzebne dopiero wtedy, gdy dom któregoś nie ma. Zepsuta pamięć nie zamyka pracy
  function rozwin() {
    let po = pd.stan; try { for (let i = potw.length - 1; i >= 0; i--) { const x = potw[i]; if (!('a' in x)) { x.b = x.d.reduceRight((s, l) => zastosuj(s, odwroc(l)), po); x.a = zastosuj(x.b, odwroc(x.l)); } po = x.a; } } catch (e) { console.error(e); potw = potw.filter((x) => 'a' in x); }
  }
  // następny ruch do wysłania albo null. W drodze jest najwyżej jeden, a reszta składa się w tym czasie w całość: tak samo na szybkim i na wolnym łączu
  function doWyslania() {
    if (!pisze || lot) return null; let puste = false;
    while (kolejka.length) {
      const x = kolejka.shift(); let latka = x.co === 'zmien' ? roznica(x.a, x.b) : null; if (latka && !latka.length && !x.obok) { puste = true; continue; } // gest wrócił tam, skąd wyszedł
      const cz = latka && kawalek(latka, naraz); if (cz && cz !== latka) { if (x.ciag === null && !x.samo) x.ciag = k + ':' + x.i; const dotad = zastosuj(x.a, latka = cz); kolejka.unshift({ ...x, a: dotad, obok: null }); x.b = dotad; } // reszta idzie zaraz za nim, tym samym gestem
      lot = { ...x, n: ++nr, zk: k }; obce = false; // zk: które okno wysłało; numer znaczy coś tylko razem z nim
      if (!latka) return { co: x.co, n: nr, w, ...imieKroku(x), ...(x.razem ? { razem: true } : {}) };
      return { co: 'zmien', n: nr, w, latka, nazwa: x.nazwa, kiedy: x.kiedy, ciag: x.ciag, ...(x.i ? { i: x.i } : {}), ...(x.samo ? { samo: true, ...(x.rola ? { rola: x.rola } : {}) } : {}), ...(x.po ? { po: true } : {}), ...(x.kto !== 'ja' && !x.samo ? { kto: x.kto } : {}), ...(x.skad ? { skad: x.skad } : {}), ...(x.obok ? { obok: x.obok } : {}) };
    }
    if (puste) przebuduj(); // po takim geście u mnie mógł zostać ślad (skasowane ponawianie), którego dom nie zna
    return null;
  }
  // ruch, który dom przyjął, mój albo cudzy. { delta, krok, kto, moj } albo { luka }, gdy po drodze coś zginęło i trzeba wejść od nowa.
  // trwale: do której wersji dom ma już wszystko w bazie; moje późniejsze ruchy trzymam na wypadek, gdyby je stracił
  function zDomu(r) {
    if (r.w <= w) return { delta: [] };
    if (r.w !== w + 1) return { luka: true }; const moj = !!lot && (r.moj !== undefined ? r.moj === lot.n : r.k === k && r.n === lot.n);
    // w wiadomości z domu `kiedy` to lista części, a godzina kroku jedzie w krokT. Do 24 XII lista wchodziła krokowi za godzinę, więc Ctrl+Z nie wiedział, co było ostatnie: krok w pracy czy ruch okna
    const bylo = pd.stan, o = wykonaj(pd, Array.isArray(r.kiedy) ? { ...r, kiedy: r.krokT || (moj ? lot.kiedy : r.czas) || 0 } : r, tu); w = r.w;
    if (moj) potw.push({ ...lot, a: bylo, b: pd.stan, l: r.latka || null, d: [], w }); else poOdlozonych(r.latka || (potw.length ? roznica(bylo, pd.stan) : [])); if (r.trwale) zapisane(r.trwale);
    const czysto = moj && !obce && kolejka.length; if (moj) lot = null; else obce = true;
    return { delta: czysto ? [] : przebuduj(), krok: o && o.krok, kto: tu(r.kto), moj }; // czysto: wszedł tak, jak go wysłałem, a za nim idą już następne
  }
  // dom nie wziął mojego ruchu: nie było już czego zmienić albo stoi na nim cudzy krok
  function odmowa(nrRuchu = lot && lot.n) { if (!lot || lot.n !== nrRuchu) return []; lot = null; return przebuduj(); } // bez numeru: wiadomość była za duża, żeby dom ją w ogóle czytał, więc mówi o tej w drodze
  // wejście od nowa: stan domu jest podłożem, a na nim stają jeszcze raz moje ruchy, których dom nie ma. ost: numer ostatniego mojego, który ma.
  // Które ma, ale jeszcze nie w bazie, trzymam dalej: obiekt domu może paść, zanim je zapisze
  // ost: { imię okna: numer }, bo ruch w drodze mógł wysłać poprzednik tego okna, zanim stronę odświeżono
  function odNowa(z, nw, ost = 0, trwale = 0) {
    const ma = (x) => x.n <= (typeof ost === 'number' ? (x.zk === k ? ost : 0) : (ost && ost[x.zk]) || 0), wDrodze = [...(lot ? [lot] : []), ...kolejka.filter((x) => x.n)].map((x) => ({ ...x, w: nw })), wszystkie = !wDrodze.length && potw.every(ma), bylo = pd.stan;
    if (!wszystkie) rozwin(); const moje = [...potw, ...wDrodze];
    pd = dokument(przemianuj({ granice: GRANICE, ...z }, tu)); w = nw; lot = null; obce = false; potw = moje.filter((x) => ma(x) && x.w > trwale);
    if (!wszystkie) for (const x of potw) { x.d = null; if (!('a' in x)) x.a = x.b = pd.stan; } else if (potw.length) poOdlozonych(roznica(bylo, pd.stan)); // droga wstecz prowadzi teraz od nowego obrazu
    kolejka = [...moje.filter((x) => !ma(x)).map(({ n: _n, w: _w, zk: _z, l: _l, d: _d, ...x }) => x), ...kolejka.filter((x) => !x.n)];
    return przebuduj();
  }
  const zapisane = (trwale) => { potw = potw.filter((x) => x.w > trwale); };
  return { zmien, cofnij, ponow, przyjmij, doWyslania, zDomu, odmowa, odNowa, zapisane,
    znak: () => sd.znak(), odChwili: (z) => sd.odChwili(z), scal: (z, od, maJuz) => sd.scal(z, od, maJuz), zapis: () => sd.zapis(), wyrownaj() {},
    // co odłożyć w przeglądarce, żeby po zamknięciu bez sieci nic nie zginęło; wraca przez uczestnik({ …pamiec })
    pamiec: () => ({ w, zapis: przemianuj(pd.zapis(), tam), czeka: [...(lot ? [lot] : []), ...kolejka].map(({ a, b, w: _w, ...x }) => (x.co === 'zmien' ? { ...x, latka: roznica(a, b) } : x)), potw: doOdlozenia() }),
    get stan() { return sd.stan; }, get kroki() { return sd.kroki; }, get cofniete() { return sd.cofniete; }, get w() { return w; }, get czeka() { return kolejka.length + (lot ? 1 : 0); }, get wDrodze() { return !!lot; }, get niepewne() { return !!lot || kolejka.length > 0 || potw.some((x) => !x.samo); }, /* jest co odłożyć: dom tego nie ma albo ma, ale jeszcze nie w bazie */ get tylkoMaszyna() { return !kolejka.some((x) => !x.samo); }, get potwierdzony() { return pd.stan; }, get dawne() { return [...new Set([...potw, ...(lot ? [lot] : []), ...kolejka].map((x) => x.zk).filter((x) => x && x !== k))].slice(0, 8); }, set k(x) { k = x; }, set ja(x) { ja = x; }, get ja() { return ja; }, set pisze(x) { pisze = !!x; }, get pisze() { return pisze; } };
}

// Połączenie z pokojem, to samo dla strony i dla programu bez okna. Wita się, wysyła moje ruchy po jednym, po zerwaniu wraca samo i wnosi to, czego
// dom nie ma. gniazdo(): nowe połączenie (WebSocket albo coś o tym samym kształcie); na: co ma się stać { stan(delta, skad), obecni(lista),
// nie(powod), punkt(x), gdzie(x), silnik(), opis(o), wszedl(d), wyszedl(), odlozona(), zamkniete() }.
// Rytm: ręka najwyżej 25 razy na sekundę, zegar świata 10 razy, gdy ktoś patrzy, a gdy jestem sam, co 15 s: nikt go wtedy nie ogląda.
// tajne: tylko tym słowem to samo okno zastępuje swoje martwe połączenie; samego k używać może każdy, kto je zobaczy w krokach.
const losowe = () => Array.from({ length: 14 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.random() * 36 | 0]).join('');
export function lacznik({ gniazdo, k = losowe(), u, zaproszenie = null, zasiew = null, na = {}, teraz = () => Date.now(), czekaj = (f, ms) => setTimeout(f, ms), zdejmij = (t) => clearTimeout(t) }) {
  const tajne = losowe(); let ws = null, gotowe = false, koniec = false, raz = 0, ostatni = 0, zegar = null, zegarO = 0, powrot = null, puls = null, slychac = 0, obecni = [], posiany = false, zegary = new Map(), stoja = new Map(), numer = 0, wszedlem = 0, roznica = 0, kiedy = {}, imie = null; // roznica: o ile zegar domu jest przed moim; kiedy: od kiedy część jest taka, jaka jest (czas domu); zegary: rola (narzędzie) → { moj, pytany }
  const powiedz = (co, ...a) => { try { if (na[co]) na[co](...a); } catch (e) { console.error(e); } };
  const mow = (o) => { try { ws.send(JSON.stringify(o)); return true; } catch { return false; } };
  const odstep = () => (!u.tylkoMaszyna ? 40 : obecni.length > 1 ? 100 : 15000);
  function pchnij() {
    if (!gotowe || koniec || u.wDrodze || !u.czeka) return;
    const t = teraz(), kiedy = Math.max(t, ostatni + odstep());
    if (kiedy > t) { if (zegar && zegarO <= kiedy) return; zdejmij(zegar); zegarO = kiedy; zegar = czekaj(() => { zegar = null; pchnij(); }, kiedy - t); return; }
    const m = u.doWyslania(); if (!m) return; ostatni = t; if (!mow({ t: 'ruch', ...m })) zerwane();
  }
  const pokazSie = () => { for (const t of stoja.values()) mow({ ...JSON.parse(t), t: 'gdzie' }); };
  function wejdz() { gotowe = false; wszedlem = teraz(); mow({ t: 'wejdz', k, tajne, dawne: u.dawne, ...(zaproszenie ? { zaproszenie } : {}) }); }
  function slucham(tekst) {
    slychac = teraz(); if (tekst === 'pong') return; let d; try { d = JSON.parse(tekst); } catch { return; }
    if (d.t === 'jestes') {
      if (Number.isFinite(d.czas)) roznica = Math.round(d.czas - (wszedlem + teraz()) / 2); kiedy = { ...(d.kiedy || {}) }; raz = 0; imie = d.zaproszony || null; u.ja = d.ja; u.pisze = !!d.pisze; obecni = d.obecni || [];
      if (d.swiezy && zasiew && !posiany && d.pisze) { posiany = true; const z = zasiew(d), m = z && { t: 'zasiew', zapis: z.zapis, wersja: z.wersja }; if (m && JSON.stringify(m).length < NAJCIEZSZA && mow(m)) return; /* cięższy niż drzwi: wchodzi bez dawnych kroków, zamiast czekać na odpowiedź, która nie przyjdzie */ } // kroki sprzed pokoju idą pierwsze; dom przywita nas jeszcze raz
      const delta = u.odNowa(d.zapis, d.w, d.ost, d.trwale); gotowe = true; zegary.clear();
      powiedz('wszedl', d); powiedz('stan', delta, { skad: 'wejscie' }); powiedz('obecni', obecni); if (obecni.length > 1) pokazSie(); pchnij(); return;
    }
    if (d.t === 'ruch') {
      if (!gotowe) return; const r = u.zDomu(d); if (r.luka) { wejdz(); return; } const zn = Array.isArray(d.kiedy) && Number.isFinite(d.czas) ? { kiedy: d.kiedy, chwila: d.czas } : {}; for (const q of zn.kiedy || []) kiedy[q] = d.czas;
      if (r.delta.length) powiedz('stan', r.delta, { ...zn, skad: 'ruch', kto: r.kto, krok: r.krok, samo: !!d.samo, moj: r.moj, cofa: d.co === 'cofnij' }); else powiedz('stan', [], { ...zn, skad: 'potwierdzone', kto: r.kto, krok: r.krok, moj: r.moj });
      pchnij(); return;
    }
    if (d.t === 'nie') { const delta = u.odmowa(d.n); if (/zegar/.test(d.powod || '')) zegary.set(d.rola || '-', { moj: false, pytany: teraz() }); powiedz('stan', delta, { skad: 'odmowa' }); if (d.spor || (d.powod && !/zegar/.test(d.powod))) powiedz('nie', d); pchnij(); return; }
    if (d.t === 'obecni') { const znani = new Set(obecni.map((x) => x.k)); obecni = d.lista || []; powiedz('obecni', obecni); if (d.pokaz || obecni.some((x) => !znani.has(x.k))) pokazSie(); pchnij(); return; } // kto właśnie wszedł, widzi od razu, gdzie stoją pozostali; „pokaz” mówi pokój, gdy ktoś wrócił pod tym samym imieniem
    if (d.t === 'silnik') { const r = d.rola || '-', z = zegary.get(r); zegary.set(r, { moj: d.wolny ? null : !!d.tak, pytany: z ? z.pytany : 0 }); powiedz('silnik', !!d.tak, r); return; }
    if (d.t === 'punkt') { if (d.trwale) u.zapisane(d.trwale); powiedz('punkt', d); return; }
    if (d.t === 'odlozona') { powiedz('odlozona'); return; }
    if (d.t === 'zaproszenia') { powiedz('zaproszenia', d); return; }
    if (d.t === 'gdzie' || d.t === 'opis') powiedz(d.t, d);
  }
  function zerwane(kod) {
    if (!ws && !kod) return; const byl = gotowe; ws = null; gotowe = false; zegary.clear(); obecni = []; zdejmij(zegar); zegar = null; zdejmij(puls);
    if (byl) { powiedz('wyszedl'); powiedz('obecni', []); } if (kod === 4003) { koniec = true; powiedz('zamkniete'); } if (koniec || powrot) return; // 4003: dom zamknął to przede mną
    if (kod === 4000 || kod === 4001) { k = losowe(); u.k = k; } // moje imię zajął ktoś inny: wracam pod nowym, a ruchy pamiętają stare
    const za = Math.min(15000, 300 * 2 ** Math.min(raz++, 6)); powrot = czekaj(() => { powrot = null; otworz(); }, za);
  }
  function otworz() {
    if (koniec || ws) return; const moj = ++numer; let g; try { g = gniazdo(); } catch { zerwane(1); return; }
    ws = g; const ten = () => ws === g && moj === numer;
    g.onopen = () => { if (ten()) { slychac = teraz(); wejdz(); } }; g.onmessage = (e) => { if (ten()) slucham(e.data); };
    g.onclose = (e) => { if (ten()) zerwane((e && e.code) || 1); }; g.onerror = () => { if (ten()) { try { g.close(); } catch { /* i tak zamknięte */ } zerwane(1); } };
    // Połączenie jest martwe, gdy dwa pytania z rzędu zostały bez odpowiedzi. Nie po czasie: schowana karta budzi się raz na minutę, więc sama uznawała się za zerwaną
    // i wchodziła od nowa co minutę, a każde wejście budzi pokój. Ruch, na który pokój długo nie odpowiada, odzyskuje ponowne wejście (24 XII 2026)
    let pytalem = 0, bez = 0; const pilnuj = () => { puls = czekaj(() => { if (!ten()) return; bez = pytalem && slychac < pytalem ? bez + 1 : 0; if (bez > 1) { try { g.close(); } catch { /* i tak zamknięte */ } zerwane(1); return; } pytalem = teraz(); try { g.send('ping'); } catch { /* jeszcze się otwiera */ } if (gotowe && u.wDrodze && teraz() - ostatni > 15000) wejdz(); pilnuj(); }, 20000); }; pilnuj();
  }
  otworz();
  return {
    pchnij, get k() { return k; }, get ja() { return u.ja; }, get gotowe() { return gotowe; }, get roznica() { return roznica; }, get kiedy() { return kiedy; }, get imie() { return imie; }, zaproszenia: (co, x = {}) => gotowe && mow({ t: co, ...x }), // co: zapros {nazwa} | odwolaj {id} | zaproszenia
     get obecni() { return obecni; },
    // czy zegar tego świata mam puszczać ja. Pytamy pokój raz, a po odmowie najwyżej co 3 s
    silnik(rola = '-') { if (!gotowe) return true; const z = zegary.get(rola) || { moj: null, pytany: 0 }; if (z.moj === null || (z.moj === false && teraz() - z.pytany > 3000)) { z.pytany = teraz(); if (z.moj === null) z.moj = false; zegary.set(rola, z); mow({ t: 'silnik', rola }); } return z.moj === true; },
    oddajSilnik(rola = '-') { const z = zegary.get(rola); if (z && z.moj && gotowe) mow({ t: 'silnik', oddaje: true, rola }); zegary.delete(rola); },
    // gdzie kto stoi, idzie tylko wtedy, gdy się zmieniło. Kto stoi, milczy: każde słowo budzi pokój, a dwie zostawione karty nie dawały mu zasnąć
    // całą dobę. Że ktoś dalej tu jest, mówi lista obecnych, a kto dopiero wszedł albo wrócił, dostaje ostatnie słowa jeszcze raz (pokazSie).
    // Zapamiętane jest także to, co przyszło bez połączenia, żeby po powrocie nie pokazać dawnego miejsca
    gdzie: (x) => {
      const o = (x && x.o) || '', t = JSON.stringify(x); if (!x || x.x === null || x.x === undefined) stoja.delete(o); else { if (stoja.get(o) === t) return; if (stoja.size > 40) stoja.clear(); stoja.set(o, t); }
      if (gotowe && obecni.length > 1) mow({ ...x, t: 'gdzie' });
    }, opis: (kod, opis, format) => { if (gotowe) mow({ t: 'opis', kod, opis, ...(format ? { format } : {}) }); }, punkt: () => { if (gotowe) mow({ t: 'punkt' }); },
    zaraz() { zdejmij(powrot); powrot = null; raz = 0; if (!ws) otworz(); else if (gotowe) { ostatni = 0; pchnij(); } },
    zamknij() { koniec = true; ostatni = 0; const m = gotowe && !u.wDrodze ? u.doWyslania() : null; if (m) mow({ t: 'ruch', ...m }); for (const x of [zegar, powrot, puls]) zdejmij(x); const g = ws; ws = null; gotowe = false; try { if (g) g.close(1000); } catch { /* zamknięte */ } },
  };
}
