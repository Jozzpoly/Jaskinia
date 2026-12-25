// Przestrzeń: ręka i pętla rysowania w oknie twarzy /jaskinia/ (umowa: twarz/przestrzen/PROJEKT.md § 1, § 4–7, warstwa 1a).
// Status: próba (TYMCZASOWE.md). Napisał budowniczy linii Fable, 10 XII 2026.
//
// Moduł ES z jednym importem: sąsiad `./wyglad.mjs` (wygląd rzeczy: barwa, pismo, kafel i karta, rodziny, mapka; od
// 11 XII). Reszta przychodzi przez wstrzyknięcie (klej `twarz/jaskinia/54-przestrzen.js` zna powłokę, adresy dawców
// i dom). Tu: DOM okna, pętla klatek, ręka w trzech postaciach, kamera i pasek okna.
//   t = 0                 ręka stała = silnik `Reka` + łącznik `podepnijReke` (dawcy bez zmian), kamera silnika;
//   0 < t < progReki      ręka stała na mieszance: rzecz idzie za kursorem, `model.osiadzie` rysuje cień lądowania,
//                         puszczenie = `model.miejsceZUpuszczenia` (rzecz kładzie się w stanie stałym);
//   t ≥ progReki          ręka mozaiki: zamiana i wstawienie z celem z układu zamrożonego w chwili chwytu
//                         (`celUpuszczenia`), podgląd na żywo (`podgladUpuszczenia`), linie cięć za ręką (`przesunCiecie`).
// Układ (miejsca, grupy, reguła) żyje w zapisie (`stan.mjs`), stan oka (t, kamera, lupa) w oknie powłoki.
// Cofanie: każdy akt ręki zapisuje migawkę układu i numer kroku w `win.st.krok` przez `commit` powłoki, więc Ctrl+Z
// i guziki powłoki cofają też Przestrzeń (hak `onSt` w 50-shell.js mówi oknu o zmianie `st` bez przebudowy).

import { utworzWyglad } from './wyglad.mjs';
import { utworzPasUkladow, wzor, WZORY } from './uklady.mjs';
import { utworzTlo, czysteTlo } from './tlo.mjs';
import { zPolozonymi, polozW, zdejmijZ, oddajW, nowyKlucz, jestPolozona, wielkoscPolozonej, wpisZTekstu, nazwaLinku, NAJDLUZSZA_KARTECZKA, TONY_KARTECZKI, doTeczki, zTeczki, bezTeczek, maTylko, widacProjekt } from './polozone.mjs';
import { utworzTeczke } from './teczka.mjs';

import { ekranTelefonu, przestawNaTelefonie } from './telefon.mjs';
import * as U from './ukladanie.mjs';

// Pozycje menu od innych nurtów (np. „Zapytaj agentów o to”): funkcje (kontekst) => pozycja | null.
export const POZYCJE_MENU = { rzecz: [], grupa: [], puste: [] };
// Migawki układu na krokach cofania: okno -> Map krok -> {miejsca, grupy, regula}. Żyją przez sesję strony.
const HISTORIA = new Map();

const ok = (n) => typeof n === 'number' && Number.isFinite(n);
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const zawiera = (r, p) => r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const srodek = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const IDENT = Object.freeze({ skala: 1, cien: 0, przechylX: 0, przechylY: 0, dx: 0, dy: 0, ugiecie: { nx: 0, ny: 0, ile: 0 }, blysk: null, opoznienie: 0 });

// Atrapa odczucia (interfejs z briefu): tożsamość. Klej podmienia ją na `twarz/przestrzen/odczucie.mjs`, gdy jest.
export function atrapaOdczucia() {
  const nic = () => {};
  return { wcisniecie: nic, niesienie: nic, styk: nic, przyleganie: nic, puszczenie: nic, przejscie: nic, dla: () => IDENT, czynne: () => false, pyl: () => [], atrapa: true };
}

function h(tag, a = null, ...dzieci) {
  const e = document.createElement(tag);
  if (a) for (const [k, v] of Object.entries(a)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const d of dzieci.flat()) if (d != null && d !== false) e.append(d);
  return e;
}


export function utworzPrzestrzen({ box, model: M, Reka, podepnijReke, drabina, barwyZycia, mieszajHex, kolor = null, odczucie = null, zapis, powloka: P, pasek, winId, uklady = null }) {
  const t_ = (s, ...a) => (P.t ? P.t(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  const od = odczucie || atrapaOdczucia();
  const teraz = () => performance.now();
  const hist = HISTORIA.get(winId) || new Map(); if (P.bezHistorii) hist.set = () => hist; else HISTORIA.set(winId, hist); // pod oknami zakładki kroki trzyma powłoka, razem z ruchami okien (zapis-zakladki.mjs)

  // --- DOM okna ---------------------------------------------------------------------------------------------------
  const root = h('div', { class: 'prz', tabindex: '-1' });
  // jeden przystanek Tab: scena (strzałki do sąsiada według położenia, Enter zaznacza, Spacja dokłada, Shift+F10 menu)
  const scena = h('div', { class: 'prz-scena', tabindex: '0', role: 'application', 'aria-roledescription': t_('przestrzeń'), 'aria-label': t_('Przestrzeń: Twoje projekty. Strzałki: następna rzecz, Enter: zaznacz, Spacja: dołóż do zaznaczenia, Shift+F10: menu, K: stały i ciekły, ?: co to jest.') });
  const ogloszenie = h('div', { class: 'prz-sr', 'aria-live': 'polite' });
  const pomocEl = h('div', { class: 'prz-pomoc', hidden: true, role: 'tooltip' });
  const info = h('div', { class: 'prz-info', hidden: true, 'aria-hidden': 'true' });
  const warstwaDz = h('div', { class: 'prz-dzielnice', 'aria-hidden': 'true' });
  const warstwaKart = h('div', { class: 'prz-karty' });
  const cien = h('div', { class: 'prz-cien', hidden: true });
  const ramka = h('div', { class: 'prz-ramka', hidden: true });
  const linia = h('div', { class: 'prz-linia', hidden: true }), linia2 = h('div', { class: 'prz-linia', hidden: true }); // dwie, gdy ręka trzyma róg kafla
  const pyl = h('canvas', { class: 'prz-pyl', 'aria-hidden': 'true' });
  const warstwaRam = h('div', { class: 'prz-ramy' }); // ramki z jego ręki leżą pod kaflami
  // oko 1b: kropkowana siatka stanu stałego (idzie z kamerą), pola rodzin pod kartami, pas na dole okna (legenda rampy
  // w stanie ciekłym, przybliżenie w stałym), mapka i znak „rzeczy są tam”, gdy nie wszystko widać, pas sporu dwóch urządzeń
  const siatka = h('div', { class: 'prz-siatka', 'aria-hidden': 'true' });
  const warstwaPol = h('div', { class: 'prz-pola', 'aria-hidden': 'true' });
  scena.append(siatka, warstwaPol, warstwaDz, cien, warstwaRam, warstwaKart, linia, linia2, ramka, pyl);
  const LEG = [['--h5', 'dobę temu'], ['--h4', '3 dni'], ['--h3', 'tydzień'], ['--h2', '2 tygodnie'], ['--h1', 'miesiąc'], ['--h0', 'dawniej']];
  const legenda = h('div', { class: 'prz-legenda', 'aria-label': t_('Kolor: ostatni commit w chwili danych') },
    h('span', { class: 'prz-lg-cap', text: t_('Ostatni commit:') }),
    LEG.map(([c0, tx]) => h('span', { class: 'prz-lg-i' }, h('i', { style: `background: var(${c0})` }), t_(tx))),
    h('span', { class: 'prz-lg-i' }, h('i', { class: 'pusto' }), t_('pusto')),
    h('span', { class: 'prz-lg-i' }, h('i', { class: 'krzyz' }), t_('zakończone')),
    h('span', { class: 'prz-lg-i' }, h('b', { class: 'prz-u', text: '2' }), t_('ustalenia do Twojej decyzji')));
  const zoomMniej = h('button', { class: 'prz-zb', type: 'button', title: t_('Oddal (kółko w dół)'), 'aria-label': t_('Oddal'), text: '−', onclick: () => zoomStaly(-1) });
  const zoomIle = h('span', { class: 'prz-zi', title: t_('Przybliżenie stanu stałego') });
  const zoomWiecej = h('button', { class: 'prz-zb', type: 'button', title: t_('Przybliż (kółko w górę)'), 'aria-label': t_('Przybliż'), text: '+', onclick: () => zoomStaly(1) });
  const zoomCaly = h('button', { class: 'prz-zb', type: 'button', title: t_('Pokaż wszystko (Home albo 0)'), 'aria-label': t_('Pokaż wszystko'), text: '⤢', onclick: () => pokazWszystko() });
  const zoom = h('div', { class: 'prz-zoom' }, zoomMniej, zoomIle, zoomWiecej, zoomCaly);
  const pasDol = h('div', { class: 'prz-dol' }, legenda, P.pasekOkien || null, zoom); // okna, które stoją nad Startem: klocki kładzie powłoka (54b-na-starcie.js)
  const mapka = h('canvas', { class: 'prz-mapka', title: t_('Mapka: kliknij, żeby tam pojechać'), hidden: true });
  const powrot = h('button', { class: 'prz-powrot', type: 'button', hidden: true, title: t_('Rzeczy są poza oknem. Kliknij: pokaż wszystko (Home)') }, h('i', { class: 'prz-strz', 'aria-hidden': 'true', text: '➜' }), h('span', { text: t_('rzeczy są tam') }));
  const sporZdanie = h('span', { class: 'prz-spor-z' });
  const sporGuzik = h('button', { class: 'jk-tb prz-g', type: 'button', text: t_('przywróć moje'), onclick: () => { zapis.przywrocMoje(); przeliczStaly(); przeliczCiekly(); budujReke(); plynWszystko(); popros(); rysujPasek(); } });
  const spor = h('div', { class: 'prz-spor', role: 'status', hidden: true }, sporZdanie, sporGuzik);
  root.append(scena, mapka, powrot, spor, ...(P.pasPowloki ? [] : [pasDol]), info, pomocEl, ogloszenie); if (P.pasPowloki) P.pasPowloki({ zoom, legenda }); /* pulpit pod oknami ma pasek nad nimi, więc kładzie go powłoka (54c-podloga.js) */ const tlo = utworzTlo({ h, root, scena, P, t_ }); // tło układu leży pod sceną (tlo.mjs)
  for (const [e, tx] of [[mapka, 'Mapka: cała przestrzeń w barwach życia, ramka to okno. Klik: jedź tam.'], [powrot, 'Znak powrotu: rzeczy są w tę stronę. Klik albo Home: pokaż wszystko.'],
    [zoomMniej, 'Oddal stan stały (kółko w dół).'], [zoomWiecej, 'Przybliż stan stały (kółko w górę).'], [zoomCaly, 'Pokaż wszystko (Home albo 0).'], [zoomIle, 'Przybliżenie stanu stałego w procentach.'],
    [legenda, 'Legenda: barwa rzeczy to czas od ostatniego commita w chwili danych; kółko z liczbą to ustalenia do Twojej decyzji.'],
    [spor, 'Pas sporu: zmiana z innego urządzenia wygrała z Twoją. „przywróć moje” oddaje Twoją wersję.']]) e.dataset.pomoc = t_(tx);
  box.append(root);

  // --- dane ------------------------------------------------------------------------------------------------------
  let rzeczy = [], poId = new Map(), rodziny = [], nazwyRodzin = new Map(), wizyta = 0;
  try { wizyta = Number(localStorage.getItem('jaskinia:przestrzen:wizyta')) || 0; localStorage.setItem('jaskinia:przestrzen:wizyta', String(Math.floor(Date.now() / 1000))); } catch { /* bez pamięci: wszystko „nowe” nie, nic */ }
  let bezRodziny = '', zDanych = { rodziny: new Map(), rzeczy: new Map(), nazwy: new Map() }; // co mówią dane, zanim jego ręka coś zmieniła (droga powrotna w menu)
  // Jedna droga od danych i reguły do rzeczy na ekranie: bez projektów, które zdjął, z tym, co położył (polozone.mjs), w rodzinach z jego ręki. Tą samą idą obrazki układów i wzory.
  function daneZReguly(R) {
    const d0 = P.dane(), bez = String(d0.bezRodziny || ''), d = M.rodzinyZReki(zPolozonymi(d0, R, (w) => ({ ...(w.r === 'link' ? { nazwa: w.moja || w.n || nazwaLinku(w.url), opis: w.url } : {}), ...(P.opiszPolozona ? P.opiszPolozona(w) : {}) })), R);
    return { d0, bez, rodziny: d.rodziny, rzeczy: d.rzeczy.map((r) => (!r.rodzina || r.rodzina === bez ? { ...r, luzem: true } : r)) };
  }
  let wSrodku = new Map(); // id -> rzecz, która leży w teczce, a nie na pulpicie
  function wczytajDane() {
    const { d0, bez, ...d } = daneZReguly(regula);
    bezRodziny = bez; zDanych = { rodziny: new Map(d0.rodziny.map((f) => [f.id, f.nazwa])), rzeczy: new Map(d0.rzeczy.map((r) => [r.id, r.rodzina || ''])), nazwy: new Map(d0.rzeczy.map((r) => [r.id, r.nazwa])) };
    rzeczy = d.rzeczy; rodziny = d.rodziny;
    poId = new Map(rzeczy.map((r) => [r.id, r])); wSrodku = new Map(); for (const r of rzeczy) for (const x of r.zawartosc || []) wSrodku.set(x.id, { ...x, teczka: r.id });
    nazwyRodzin = new Map(rodziny.map((f) => [f.id, f.nazwa]));
  }

  // --- stan oka i reguła --------------------------------------------------------------------------------------------
  const st0 = P.st() || {};
  const widok0 = P.widok() || {};
  let t = ok(st0.t) ? tnij(st0.t, 0, 1) : 1; // wejście: stan ciekły (umowa § 1)
  let tCel = null, tAnim = null;
  let lupa = widok0.lupa && ok(widok0.lupa.k) ? { k: tnij(widok0.lupa.k, 1, 8), x: widok0.lupa.x || 0, y: widok0.lupa.y || 0 } : { k: 1, x: 0, y: 0 };
  let lupaDrobnych = null; // klucz dzielnicy drobnych, którą przybliża lupa (drugie kliknięcie wraca)
  const obrazZapisu = () => zapis.obraz();
  let regula = obrazZapisu().regula || { v: 1, miara: st0.miara || 'a28', grupuj: 'rodzina', z: 'miejsca' };
  if (!regula.miara) regula = { ...regula, miara: st0.miara || 'a28' };
  // Tryb (mozaika czy pulpit) pamięta okno, a układ dom. Zapisują się osobno i gdy zamyka przeglądarkę, dochodzi czasem tylko jedno z nich: runda rąk Fable 24 XII pokazała nazwę „Mój Start”
  // z trybem „Pulpitu”, a przy następnym przejściu karta „Mojego Startu” zapisała się już zepsuta. Dlatego tryb z okna liczy się tylko przy tym układzie, przy którym powstał.
  const znakOka = () => (regula && regula.uklad && regula.uklad.id) || null, zapiszT = (v = t) => P.zapiszOko({ t: v, uk: znakOka() });
  if (st0.uk !== undefined && st0.uk !== znakOka()) t = regula.uklad && ok(regula.uklad.t) ? tnij(regula.uklad.t, 0, 1) : 1;
  wczytajDane();
  // czy sąsiad ustępuje: wybór należy do układu (na pulpicie karty leżą jedna na drugiej, w mozaice się odsuwają); układ, który o tym milczy, bierze dawny wybór z okna
  let stykOkna = st0.styk !== false; const stykT = () => (regula.styk === undefined ? stykOkna : regula.styk !== false);
  // Kto na kim leży, gdy karty mogą na siebie nachodzić: to, co położyła ręka, zostaje na wierzchu w kolejności kładzenia; reszta jak dotąd, mniejsza nad większą.
  // Należy do układu (regula.wierzch, regula.spod: od spodu), więc zapisuje się i cofa razem z nim.
  const warstwa = (id) => { const g = (regula.wierzch || []).indexOf(id); if (g >= 0) return g + 1; const d = (regula.spod || []).indexOf(id); return d >= 0 ? d - regula.spod.length : 0; };
  function przeloz(ids, gora = true) {
    const bez = (L) => (L || []).filter((x) => !ids.includes(x) && poId.has(x)), po = [...ids].sort((a, b) => warstwa(a) - warstwa(b)), { wierzch, spod, ...reszta } = regula || {}, g = gora ? [...bez(wierzch), ...po] : bez(wierzch), d = gora ? bez(spod) : [...po, ...bez(spod)];
    regula = { ...reszta, ...(g.length ? { wierzch: g } : {}), ...(d.length ? { spod: d } : {}) };
  }
  // na telefonie palec przewija, a niesie dopiero przytrzymany; nic się nie odpycha ani nie przyciąga, bo o miejscu mówi kolejność (telefon.mjs)
  const nastawyReki = () => (P.telefon ? { styk: false, przyciaganie: 0, brzegKazdej: false, przytrzymanieDotyku: 360, progRuchu: 7, kMin: 1, kMax: 2.5 } : { styk: stykT(), przyciaganie: regula.przyciaganie === false ? 0 : 7, brzegKazdej: true, krok: regula.siatka ? U.SIATKA : 1, krokShift: regula.siatka ? U.SIATKA * 4 : 10, rowneOdstepy: U.rowneOdstepy });
  let nad = false; // wskaźnik nad oknem albo fokus w nim: klawisze należą do Przestrzeni
  let okno = { w: 0, h: 0 };
  let staly = null, stalyBaza = null, ekranTel = null, ck = null, postura = null; // stalyBaza: miejsca z zapisu (te z komputera), z nich liczy się też mozaika; staly: to, co widać; na telefonie ekran z ikonami
  const miara = () => regula.miara || 'a28';
  const kont = () => ({ rzeczy, staly: stalyBaza, okno, miara: miara(), nazwyRodzin, poprzedniaPostura: postura });

  // Podgląd układu (ręka na obrazku w pasie „Układy”): przez chwilę wszystko liczy się z cudzej migawki, a zapis i cofanie o niczym nie wiedzą.
  let podglad = null; // { regula, t, kam, lupa: sprzed podglądu; miejsca, grupy: z migawki }
  const miejscaTeraz = () => (podglad ? podglad.miejsca : zapis.miejsca()), grupyWszystkie = () => (podglad ? podglad.grupy : [...zapis.grupy().values()]), ramy = () => (P.telefon ? [] : grupyWszystkie().filter(U.jestRama)), grupyTeraz = () => (P.telefon ? [] : grupyWszystkie().filter((g) => !g.rama));
  function przeliczStaly() {
    staly = stalyBaza = M.ukladStaly({ rzeczy, miejsca: miejscaTeraz(), rodziny, miara: miara(), regula });
    ekranTel = P.telefon && okno.w > 0 ? ekranTelefonu(rzeczy, okno.w, regula && regula.telefon) : null;
    if (ekranTel) staly = { ...stalyBaza, prostokaty: ekranTel.prostokaty, bezRamek: true, granice: { x: 0, y: 0, w: okno.w, h: ekranTel.wys } };
    else { const w = schowane(); if (w.size) staly = { ...stalyBaza, prostokaty: new Map([...stalyBaza.prostokaty].filter(([id]) => !w.has(id))) }; } // zwinięta ramka chowa to, co trzyma
  }
  function przeliczCiekly() {
    if (!(okno.w > 0 && okno.h > 0)) { ck = null; return; }
    const r = M.stanCiekly(regula, kont());
    regula = r.regula; postura = r.postura; ck = r.uklad;
  }

  // --- silnik ręki (t = 0) ----------------------------------------------------------------------------------------
  przeliczStaly();
  let reka = null, odlacz = null;
  let fokus = null, fokusKlaw = false, ostatniaMysz = 0, pomoc = false; // klawiatura (oko 1b) i tryb „?”
  const kam0 = widok0.kam && ok(widok0.kam.k) ? widok0.kam : null;
  const kamObca = () => !!(kam0 && Array.isArray(kam0.o) && (Math.abs(kam0.o[0] - okno.w) > okno.w * 0.12 || Math.abs(kam0.o[1] - okno.h) > okno.h * 0.12)); // zapisana w oknie innej wielkości (inny ekran, telefon): pokaż wszystko, zamiast ucinać
  // klawiatura dla łącznika bez Ctrl+Z/Y: te idą do powłoki (jedno cofanie dla całej Jaskini)
  const klawiatura = {
    wrap: new Map(),
    addEventListener(n, f) { const g = n === 'keydown' ? (e) => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) return; if (!rekaCzynna()) return; if (fokusKlaw && document.activeElement === scena && /^(Arrow|Enter$| $|ContextMenu|F10)/.test(e.key) && !((e.ctrlKey || e.metaKey) && /^Arrow/.test(e.key))) return; f(e); } : f; this.wrap.set(f, g); window.addEventListener(n, g); },
    removeEventListener(n, f) { window.removeEventListener(n, this.wrap.get(f) || f); },
  };
  const rekaCzynna = () => t === 0 && !mGest;
  // Kółko stanu stałego (R2, 15 XII): Muse i Jozz widzieli 94% → 109% po jednym ząbku i 79% → 19% po kilku („wszystko robi się
  // plamką”). Krok równy w skali logarytmicznej, ok. 8% na ząbek (silnik: exp(−dy·kolko), ząbek = 100), a najdalej tyle, żeby
  // całość zajmowała co najmniej połowę okna (kMin z dopasowania „pokaż wszystko”).
  const KOLKO = 0.0008;
  function granicaOddalenia() {
    if (!reka || !(okno.w > 0)) return; if (ekranTel) { trzymajEkran(); return; }
    const c = celPokazWszystko();
    if (c && ok(c.k) && c.k > 0) reka.u.kMin = Math.min(c.k, Math.max(0.05, c.k * 0.5));
    if (reka.kam.k < reka.u.kMin) reka.kam = { ...reka.kam, k: reka.u.kMin };
  }
  // Ekran telefonu przewija się w pionie i ma początek i koniec; rozpędzony palcem jedzie jeszcze chwilę
  const wEkranie = (c) => { const k = tnij(c.k, 1, 2.5); return { k, x: tnij(c.x, 0, okno.w - okno.w / k), y: tnij(c.y, 0, Math.max(0, (ekranTel ? ekranTel.wys : 0) - okno.h / k)) }; };
  function trzymajEkran() { if (ekranTel && reka) reka.kam = wEkranie(reka.kam); }
  let ped = null;
  function przewijanie() { // po każdej zmianie w ręce: granice ekranu, a po puszczeniu rozpęd
    if (!ekranTel || !reka) return; trzymajEkran(); const g = reka.gest && reka.gest.rodzaj === 'widok', czas = performance.now();
    if (g) { if (!ped) kamAnim = null; const w = (ped && ped.w || []).filter((q) => czas - q.czas < 90); w.push({ czas, y: reka.kam.y }); ped = { w }; return; }
    if (!ped) return; const w = ped.w.filter((q) => czas - q.czas < 90); ped = null; if (w.length < 2 || reka.szczyp) return;
    const v = (w.at(-1).y - w[0].y) / Math.max(8, w.at(-1).czas - w[0].czas); if (Math.abs(v) > 0.18) kameraDo(wEkranie({ ...reka.kam, y: reka.kam.y + v * 320 }), 520);
  }
  // Niesiony palcem kafel rozsuwa resztę, zanim go puści: widać, gdzie stanie
  let niesTel = null;
  function rozsunNaTelefonie() {
    const g = ekranTel && reka && reka.gest, ids = g && g.rodzaj === 'ruch' && g.niesione ? [...g.niesione] : null;
    if (!ids) { if (niesTel) { niesTel = null; plynWszystko(); popros(); } return; } // odłożony (Esc, drugi palec): wszyscy wracają
    const r = reka.rzeczy.get(ids[0]); if (!r || teczkaPodReka(ids)) return; const porz = przestawNaTelefonie(ekranTel, ids, { x: r.x + r.w / 2, y: r.y + r.h / 2 }), klucz = porz.join(); if (niesTel && niesTel.klucz === klucz) return;
    niesTel = { klucz, porz, ids, prostokaty: ekranTelefonu(rzeczy, okno.w, porz).prostokaty }; for (const id of poId.keys()) if (!ids.includes(id)) plyna.add(id);
  }
  function przewinPodNiesionym() { // trzymany przy górnym albo dolnym brzegu ekranu przewija go dalej, a kafel zostaje pod palcem
    const g = niesTel && reka && reka.gest; if (!g || g.rodzaj !== 'ruch') return false; const y = reka.ostatni.sy, B = 60, v = y < B ? (y - B) / B : y > okno.h - B ? (y - okno.h + B) / B : 0; if (!v) return false;
    const przed = reka.kam.y; reka.kam = wEkranie({ ...reka.kam, y: przed + tnij(v, -1, 1) * 10 }); const d = reka.kam.y - przed; if (Math.abs(d) < 0.01) return false;
    g.start = { ...g.start, sy: g.start.sy - d * reka.kam.k }; reka.ruch({ ...reka.ostatni, przyciski: 1, t: performance.now() }); return true;
  }
  function budujReke() {
    if (odlacz) { odlacz(); odlacz = null; }
    const kam = reka ? { ...reka.kam } : kam0;
    reka = new Reka(M.stanDlaReki(staly, grupyTeraz(), { kamera: kam, ustawienia: { przechyl: !!od.atrapa, kolko: KOLKO, mniejszeNaWierzchu: true, warstwa, ...nastawyReki() } }));
    granicaOddalenia();
    if (!kam && okno.w) dopasujKamere();
    reka.naAkt(poAkcieReki);
    // nowy łącznik nie wie, że wskaźnik już jest nad sceną (pointerenter nie przyjdzie): fokus w scenie daje mu klawisze
    if (nad && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && !document.activeElement?.closest?.('.prz-uk')) scena.focus({ preventScroll: true }); // fokus w pasie układów zostaje: klawisze chodzą tam po obrazkach
    odlacz = podepnijReke(scena, reka, { naZmiane: () => { rekaWRuchu(); podniesionaNadTeczka(); if (ekranTel) { przewijanie(); rozsunNaTelefonie(); } else policzWRece(); popros(); }, naDwuklik: () => {}, chwyt: chwytRodziny, klawiatura });
  }
  // „okno w ręku” (jak Ściana): każdy gest silnika trzyma okno, powłoka nie przebudowuje go do końca gestu,
  // a dane żywe czekają; anulowanie (Esc, pointercancel, utrata okna) też zdejmuje, bo silnik wraca wtedy do spoczynku
  let rekaBusy = false;
  function rekaWRuchu() {
    const w = !!(reka && (reka.gest || reka.szczyp));
    if (w !== rekaBusy) { rekaBusy = w; P.busy(w || !!mGest); if (!w) poGescie(); }
  }
  // Rodzina rzeczy, którą niesie ręka w stanie stałym (model.rodzinaWRece): ramki widać od razu takie, jakie zostaną po puszczeniu
  let wRece = new Map();
  const zRamkami = () => regula.ramki !== false && (regula.grupuj || 'rodzina') === 'rodzina', rodzinaRzeczy = (id) => { const k = (poId.get(id) || {}).rodzina || ''; return k === bezRodziny ? '' : k; };
  function policzWRece() {
    const g = reka && reka.gest, niesie = t === 0 && !!g && (g.rodzaj === 'ruch' || g.rodzaj === 'chwytG') && !!g.niesione && zRamkami(), k = reka ? reka.kam.k : 1;
    wRece = niesie ? M.rodzinaWRece({ rodzina: rodzinaRzeczy, prostokaty: reka.rzeczy, przed: g.przed, niesione: g.niesione, marg: 8 / k, prog: 48 / k }) : new Map();
  }
  // Na pulpicie duży kafel potrafi przykryć mały w całości (obca ręka, 24 XII: MiniFeniks zniknął i nic o nim nie mówiło)
  function powiedzCoPodSpodem(akt) {
    const na = new Set([...reka.zazn].flatMap((id) => (reka.grupy.has(id) ? reka.grupy.get(id).czlonkowie : [id]))), przed = new Map((akt.zmiany || []).map((z) => [z.id, z.przed])), cz = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const pod = [...reka.rzeczy.values()].filter((r) => !na.has(r.id) && [...na].some((id) => { const n = reka.rzeczy.get(id), p = przed.get(id); return n && cz(n, r) > 0.94 * r.w * r.h && !(p && cz(p, r) > 0.94 * r.w * r.h); })).map((r) => (poId.get(r.id) || {}).nazwa || r.id);
    if (pod.length) powiedzWOknie(t_('Pod spodem leży teraz: {0}. Klawisz [ odsyła ten kafel na spód.', pod.join(', ')), 9000);
  }
  function rodzinyPoAkcie(akt) {
    if (akt.co !== 'przesun' || !zRamkami() || !(akt.zmiany && akt.zmiany.length)) return null;
    const niesione = [...reka.zazn].flatMap((id) => (reka.grupy.has(id) ? reka.grupy.get(id).czlonkowie : [id])), k = reka.kam.k;
    const w = M.rodzinaWRece({ rodzina: rodzinaRzeczy, prostokaty: reka.rzeczy, przed: new Map(akt.zmiany.map((z) => [z.id, z.przed])), niesione, marg: 8 / k, prog: 48 / k }); return w.size ? w : null;
  }
  function poGescie() { if (daneCzekaja && !mGest && !podglad && !(reka && reka.gest)) { daneCzekaja = false; naDane(); } }
  let daneCzekaja = false;
  function dopasujKamere() {
    const g = staly && staly.granice;
    if (!(g && g.w > 0 && okno.w > 0)) return;
    reka.dopasuj(g, okno.w, okno.h, 24);
    const c = celPokazWszystko();
    if (c) reka.kam = c;
  }
  // nazwa rodziny na półce (t = 0) niesie całą rodzinę (silnik: chwycRzeczy; wiersz R2)
  function chwytRodziny(e) {
    const n = e.target && e.target.closest && e.target.closest('.prz-rama');
    if (!n || t !== 0) return null;
    const ram = (staly.ramki || []).find((r) => r.klucz === n.dataset.klucz);
    return ram ? ram.czlonkowie.slice() : null;
  }
  function przekazStanDoReki() {
    if (!reka) return;
    if (reka.gest) return void (czekaNaReke = true);
    const s = M.stanDlaReki(staly, grupyTeraz());
    reka.ustawRzeczy(s.rzeczy);
  }
  let czekaNaReke = false;
  // „Sąsiad ustępuje” do końca (R2, 15 XII): silnik odpycha trącone karty tylko w trakcie niesienia, a para, która już na
  // siebie weszła, przestaje się pchać, więc karta upuszczona na kartę zostawała na niej (nagranie Jozza 11 XII, t 84–86;
  // scena r2-calosc: 1 para nachodząca po jednym upuszczeniu). Po puszczeniu każda karta, na którą weszła niesiona, odchodzi
  // na najbliższe wolne miejsce (ta sama zasada co reguła stanu stałego: model.wolneMiejsce), w tym samym akcie (jedno Ctrl+Z).
  // Przy „sąsiad stoi” (styk wyłączony) karty mogą nachodzić, bo tak się wybrało.
  // „Przyciągaj do siatki”: puszczony kafel siada w kratce (Alt: tym razem nie)
  let ostatniAlt = false;
  function wSiatke(akt) {
    if (!regula.siatka || ostatniAlt || strzalka || !akt || akt.co !== 'przesun' || t !== 0) return;
    const R = akt.zmiany.map((z) => reka.rzeczy.get(z.id)).filter(Boolean); if (!R.length) return; const o = U.obrys(R), p = U.doSiatki(o), dx = p.x - o.x, dy = p.y - o.y;
    for (const z of akt.zmiany) { const r = reka.rzeczy.get(z.id); if (!r) continue; r.x += dx; r.y += dy; z.po = { ...z.po, x: z.po.x + dx, y: z.po.y + dy }; plyna.add(r.id); }
  }
  // Pulpit ma brzegi: rzecz puszczona w połowie za krawędzią wsuwa się cała, jak ikona w Windowsie (obca ręka, 24 XII: JV Web leżał ucięty pod paskiem także następnego dnia).
  // Wyniesiona prawie cała zostaje tam, gdzie ją wyniósł.
  function wsunWWidok(akt) {
    if (!akt || akt.co !== 'przesun' || t !== 0 || !(akt.zmiany && akt.zmiany.length)) return; const R = akt.zmiany.map((z) => reka.rzeczy.get(z.id)).filter(Boolean), K = reka.kam, m = 6 / K.k; if (!R.length) return;
    const x0 = Math.min(...R.map((r) => r.x)), y0 = Math.min(...R.map((r) => r.y)), W = Math.max(...R.map((r) => r.x + r.w)) - x0, H = Math.max(...R.map((r) => r.y + r.h)) - y0, vx = K.x + m, vy = K.y + m, vw = okno.w / K.k - 2 * m, vh = okno.h / K.k - 2 * m; if (W > vw || H > vh) return;
    const cz = 1 / K.k, dx = x0 < K.x - cz ? vx - x0 : x0 + W > K.x + okno.w / K.k + cz ? vx + vw - x0 - W : 0, dy = y0 < K.y - cz ? vy - y0 : y0 + H > K.y + okno.h / K.k + cz ? vy + vh - y0 - H : 0; // tylko naprawdę ucięta: dosunięta do sąsiada przy samym brzegu zostaje na jego linii
    if ((!dx && !dy) || Math.abs(dx) > 0.65 * W || Math.abs(dy) > 0.65 * H) return;
    for (const z of akt.zmiany) { const r = reka.rzeczy.get(z.id); if (!r) continue; r.x += dx; r.y += dy; z.po = { ...z.po, x: z.po.x + dx, y: z.po.y + dy }; plyna.add(r.id); }
  }
  function ustapPoPuszczeniu(akt) {
    if (!stykT() || !akt || akt.co !== 'przesun' || !(akt.zmiany && akt.zmiany.length) || !M.wolneMiejsce) return;
    const ruch = (z) => Math.hypot(z.po.x - z.przed.x, z.po.y - z.przed.y);
    const maks = Math.max(...akt.zmiany.map(ruch));
    if (!(maks > 0.5)) return;
    const niesione = new Set(akt.zmiany.filter((z) => ruch(z) > maks - 0.5).map((z) => z.id));
    const nachodza = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
    const wszystkie = [...reka.rzeczy.values()];
    const L = M.liczby(regula);
    for (const r of wszystkie) {
      if (niesione.has(r.id) || r.grupa) continue; // członek grupy rusza się z grupą: tego tu nie rozplątujemy
      if (![...niesione].some((n) => nachodza(r, reka.rzeczy.get(n)))) continue;
      const przed = { x: r.x, y: r.y, w: r.w, h: r.h };
      const zajete = wszystkie.filter((b) => b !== r).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h }));
      // najpierw miejsce w tym, co widać (cztery ściany wokół okna kamery), dopiero gdy w oknie nie ma miejsca: gdziekolwiek
      // (pierwsza próba odsyłała sąsiada nad górną krawędź okna, scena r2-karta)
      const k = reka.kam.k, V = { x: reka.kam.x, y: reka.kam.y, w: okno.w / k, h: okno.h / k }, G = 4000;
      const sciany = [{ x: V.x - G, y: V.y - G, w: V.w + 2 * G, h: G }, { x: V.x - G, y: V.y + V.h, w: V.w + 2 * G, h: G }, { x: V.x - G, y: V.y, w: G, h: V.h }, { x: V.x + V.w, y: V.y, w: G, h: V.h }];
      let p = M.wolneMiejsce(przed, [...zajete, ...sciany], L);
      if (!(p.x >= V.x && p.y >= V.y && p.x + p.w <= V.x + V.w && p.y + p.h <= V.y + V.h)) p = M.wolneMiejsce(przed, zajete, L);
      if (p.x === przed.x && p.y === przed.y) continue;
      Object.assign(r, { x: p.x, y: p.y });
      const z = akt.zmiany.find((q) => q.id === r.id);
      if (z) z.po = { ...z.po, x: p.x, y: p.y };
      else akt.zmiany.push({ id: r.id, przed: { ...przed, grupa: r.grupa || null }, po: { ...przed, x: p.x, y: p.y, grupa: r.grupa || null } });
      plyna.add(r.id);
    }
  }
  // Strzałki chodzą po rzeczach jak na pulpicie systemu, a z Ctrl przesuwają zaznaczone o 1 (z Shiftem o 10); seria wciśnięć to jedno Ctrl+Z. Rozstrzygnięte
  // 25 XII, gdy Start stał się pulpitem; dzień wcześniej same strzałki przesuwały to, co zaznaczyła mysz, i dwie obce ręce czekały na dwie różne rzeczy.
  let strzalka = 0, seria = 0;
  let dolaczNastepny = 0; // wyjęte z teczki pod ręką: puszczenie jest tym samym krokiem cofania co wyjęcie
  function poAkcieReki(akt) {
    const zWyjecia = dolaczNastepny && performance.now() - dolaczNastepny < 6e4; dolaczNastepny = 0;
    const doT = akt.co === 'przesun' ? teczkaPodReka((akt.zmiany || []).map((z) => z.id)) : null; nadTeczka(null); if (doT) { niesTel = null; pokazDokad(''); wlozDoTeczki(doT.ids, doT.teczka, zWyjecia); return; }
    if (ekranTel) { // na telefonie ręka zmienia kolejność na ekranie, a miejsca z komputera zostają nietknięte
      const ids = (akt.zmiany || []).map((z) => z.id), r = reka.rzeczy.get(ids[0]), nt = niesTel; niesTel = null; if (akt.co !== 'przesun' || !r) { przekazStanDoReki(); plynWszystko(); popros(); return; }
      regula = { ...regula, telefon: nt ? nt.porz : przestawNaTelefonie(ekranTel, ids, { x: r.x + r.w / 2, y: r.y + r.h / 2 }) }; poZmianieUkladu(t_('kolejność na telefonie'), { reguleJuzMam: true, dolacz: zWyjecia }); return;
    }
    const dolacz = zWyjecia || strzalka && performance.now() - strzalka < 80 && performance.now() - seria < 900; if (strzalka) { seria = performance.now(); strzalka = 0; } else seria = 0;
    wSiatke(akt); wsunWWidok(akt); ustapPoPuszczeniu(akt);
    if (!stykT() && (akt.co === 'przesun' || akt.co === 'rozmiar')) przeloz([...reka.zazn].flatMap((id) => (reka.grupy.has(id) ? reka.grupy.get(id).czlonkowie : [id])));
    if (!stykT() && (akt.co === 'przesun' || akt.co === 'rozmiar')) powiedzCoPodSpodem(akt);
    const zmiany = M.zAktuReki(akt, { widok: P.widokId || null, miejsca: zapis.miejsca(), grupy: [...zapis.grupy().values()] });
    if (zmiany.length) zapis.aktReki(zmiany);
    // odczucie: puszczenie z prędkością ręki; przyleganie krawędzi do sąsiada
    const wr = rodzinyPoAkcie(akt); wRece = new Map();
    if (wr) { // jeden krok cofania razem z położeniem
      regula = zRodzinami(new Map([...wr].map(([id, k]) => [id, k || bezRodziny]))); odswiezDane(); const L0 = [...wr], n0 = (id) => (poId.get(id) || {}).nazwa || id, [id1, k1] = L0[0];
      powiedzWOknie(L0.length > 1 ? t_('Zaznaczone zmieniły rodzinę ({0}). Ctrl+Z cofa.', L0.length) : k1 ? t_('{0} jest teraz w rodzinie „{1}”. Ctrl+Z cofa.', n0(id1), nazwaRodziny(k1)) : t_('{0} leży teraz luzem, poza rodzinami. Ctrl+Z cofa.', n0(id1)));
    }
    const czas = teraz(), v = reka.v || { x: 0, y: 0 };
    for (const z of akt.zmiany || []) od.puszczenie({ id: z.id, vx: v.x * 1000, vy: v.y * 1000, czas });
    if (akt.zmiany && akt.zmiany.length === 1) przyleganie(akt.zmiany[0].id, czas);
    poZmianieUkladu(akt.co === 'rozmiar' ? t_('rozmiar rzeczy') : akt.co === 'grupuj' || akt.co === 'rozgrupuj' ? t_('grupa') : t_('przesunięcie'), { dolacz });
  }
  function przyleganie(id, czas) {
    const a = reka.rzeczy.get(id);
    if (!a) return;
    for (const b of reka.rzeczy.values()) {
      if (b.id === id) continue;
      const nakladY = a.y < b.y + b.h && b.y < a.y + a.h, nakladX = a.x < b.x + b.w && b.x < a.x + a.w;
      const pary = [['e', nakladY && Math.abs(a.x + a.w - b.x) < 1.5], ['w', nakladY && Math.abs(b.x + b.w - a.x) < 1.5], ['s', nakladX && Math.abs(a.y + a.h - b.y) < 1.5], ['n', nakladX && Math.abs(b.y + b.h - a.y) < 1.5]];
      for (const [k, tak] of pary) if (tak) od.przyleganie({ id, krawedz: k, v: 0, czas });
    }
  }

  // --- zmiana układu: zapis, przeliczenie, krok cofania --------------------------------------------------------------
  let krok = ok(st0.krok) ? st0.krok : 0;
  const migawka = () => ({ miejsca: Object.fromEntries(zapis.miejsca()), grupy: [...zapis.grupy().values()], regula: kopia(regula), t: tAnim ? tAnim.do : t });
  if (!hist.has(krok)) hist.set(krok, migawka());
  function poZmianieUkladu(etykieta, { reguleJuzMam = false, dolacz = false } = {}) {
    przeliczStaly();
    if (!reguleJuzMam) {
      // drzewo w trybie `miejsca` przyjmuje nowe położenia sam (stanCiekly); reguła idzie do zapisu razem z aktem
      przeliczCiekly();
    }
    zapis.regula(regula);
    przekazStanDoReki();
    krok = Math.max(krok, ...hist.keys()) + 1;
    hist.set(krok, migawka());
    if (dolacz) P.zapiszOko({ krok }); else P.krok(etykieta, krok);
    plynWszystko(); zapamietajOdcisk();
    popros(); rysujPasek(); teczka.odswiez();
  }
  // Ctrl+Z powłoki: st.krok wrócił do innej liczby; układ wraca do migawki tego kroku (nowa zmiana ręki w zapisie)
  function naSt(st) {
    if (!st) return;
    if (st.styk !== undefined && (st.styk !== false) !== stykOkna) { stykOkna = st.styk !== false; if (reka) Object.assign(reka.u, nastawyReki()); rysujPasek(); }
    const k = ok(st.krok) ? st.krok : 0;
    if (k === krok || !hist.has(k)) return;
    if (wiesc) wiesc.hidden = true; // wieść o ruchu, który właśnie cofnięto, byłaby nieprawdą
    podejrzyj(null, 0);
    const m = hist.get(k), innyUklad = znakUkladu(m.regula) !== znakUkladu(regula);
    przywroc(m);
    if (innyUklad && ok(m.t)) naStan(m.t); // cofnięte przejście do innego układu oddaje też stan, w którym tamten stał; zwykłe K krokiem nie jest
    krok = k;
  }
  function przywroc(m) {
    const teraz0 = zapis.miejsca(), zmiany = [];
    for (const [id, w] of Object.entries(m.miejsca)) {
      const a = teraz0.get(id);
      if (a && a.x === w.x && a.y === w.y && a.szer === w.szer && a.wys === w.wys) continue;
      zmiany.push({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: w.x, y: w.y, ...(w.szer != null ? { szer: w.szer, wys: w.wys } : {}), zrodlo: w.zrodlo || 'reka' } });
    }
    for (const id of teraz0.keys()) if (!(id in m.miejsca)) zmiany.push({ co: 'odloz', rodzaj: 'miejsce/1', rzecz: id });
    const gTeraz = zapis.grupy(), gM = new Map(m.grupy.map((g) => [String(g.id ?? g.znak), g]));
    for (const [id, g] of gM) if (JSON.stringify(gTeraz.get(id)) !== JSON.stringify(g)) zmiany.push({ co: 'poloz', rodzaj: 'grupa/1', znak: id, cechy: { ...kopia(g), znak: id } }); // cała grupa z migawki: nazwa, ton i cechy nieznane też
    for (const id of gTeraz.keys()) if (!gM.has(id)) zmiany.push({ co: 'odloz', rodzaj: 'grupa/1', znak: id });
    if (zmiany.length) zapis.aktReki(zmiany);
    regula = kopia(m.regula);
    zapis.regula(regula);
    odswiezDane();
    przeliczStaly(); przeliczCiekly();
    budujReke();
    plynWszystko(); zapamietajOdcisk(); popros(); rysujPasek();
  }

  // --- układy (24 XII): podgląd, przejście i to, co pas o nich wie ---------------------------------------------------
  // Pas z obrazkami stoi u góry, a przestrzeń robi krok w tył: cała, w tych samych proporcjach, więc podgląd nie chowa się pod pasem i dalej da się na niej pracować.
  let cofniete = 0; // ile pikseli u góry zajmuje pas; 0 = pasa nie ma
  function cofnijScene(wys) {
    cofniete = wys; const H = scena.offsetHeight, k = wys > 0 && H > 0 ? tnij((H - wys - 4) / H, 0.4, 1) : 1;
    root.classList.toggle('cofnieta', k < 1); scena.style.transform = k < 1 ? `translateY(${wys}px) scale(${k})` : '';
  }
  const skalaSceny = (b) => { const W = scena.offsetWidth; return W > 0 && b.width > 0 && Math.abs(b.width - W) > 1 ? b.width / W : 1; };
  const znakUkladu = (R) => (R && R.uklad && R.uklad.id) || '';
  function naStan(doT, ile = 420) {
    const z = tAnim ? tAnim.do : t; if (z === doT && !tAnim) return;
    if (doT !== 0 && reka && reka.gest) reka.anulowanie();
    tAnim = { z: t, do: doT, od: performance.now(), ile: document.documentElement.dataset.motion === 'less' ? 1 : Math.max(1, ile) }; if (doT === 0) bylStaly = true; popros(); rysujPasek();
  }
  // Pulpit zrobiony z tego, co widać, ma stanąć dokładnie tam; układ z innego okna albo szerszy niż okno mieści się cały.
  const wOknie = (g) => g.x >= -2 && g.y >= -2 && g.x + g.w <= okno.w + 2 && g.y + g.h <= okno.h + 2 && (g.w > okno.w * 0.6 || g.h > okno.h * 0.6);
  function kameraUkladu() {
    const g = swiatRzeczy(); if (!(okno.w > 0)) return; if (!g) { reka.kam = { k: 1, x: 0, y: 0 }; return; } // pusty pulpit stoi w swojej wielkości
    const c = wOknie(g) ? { k: 1, x: 0, y: 0 } : celPokazWszystko(); if (c) reka.kam = c;
  }
  function podejrzyj(m, ile = 420) {
    if (!m && !podglad) return false; teczka.zamknij();
    if (mGest || (reka && (reka.gest || reka.szczyp))) return false;
    kamAnim = null;
    if (m) {
      if (!podglad) podglad = { regula, t: tAnim ? tAnim.do : t, kam: { ...reka.kam }, lupa: { ...lupa }, widac: new Map(ostatnieCele) };
      podglad.miejsca = new Map(Object.entries(m.miejsca || {})); podglad.grupy = kopia(m.grupy || []); regula = kopia(m.regula) || { v: 1 };
      lupa = { k: 1, x: 0, y: 0 };
    } else { regula = podglad.regula; lupa = podglad.lupa; }
    const wraca = m ? null : podglad; if (!m) podglad = null;
    odswiezDane(); przeliczStaly(); przeliczCiekly(); budujReke();
    if (wraca) reka.kam = wraca.kam; else kameraUkladu();
    if (ile > 0) { plynWszystko(); naStan(m ? (ok(m.t) ? m.t : 1) : wraca.t, ile); } else { tAnim = null; t = m ? (ok(m.t) ? m.t : 1) : wraca.t; suwak.value = String(Math.round(t * 1000)); }
    root.classList.toggle('podglad', !!podglad); popros(); rysujPasek();
    if (!m && daneCzekaja) poGescie();
    return true;
  }
  // Bierze układ: to jeden krok cofania. `znak` {id, nazwa} mówi, który to z listy; null = roboczy bez imienia.
  function wezUklad(m, znak, etykieta, { patrzTak = false } = {}) { // patrzTak: kamera i lupa zostają (kopia tego, co widać)
    if (mGest || (reka && reka.gest)) return false;
    const skad = podglad ? podglad.t : tAnim ? tAnim.do : t, przed = hist.get(krok); if (przed) przed.t = skad;
    if (podglad) { regula = podglad.regula; podglad = null; root.classList.remove('podglad'); }
    const { uklad: _stary, ...R } = kopia(m.regula) || { v: 1 }, doT = ok(m.t) ? m.t : 1;
    const kam = { ...reka.kam }; if (!patrzTak) lupa = { k: 1, x: 0, y: 0 }; kamAnim = null;
    przywroc({ miejsca: m.miejsca || {}, grupy: m.grupy || [], regula: znak ? { ...R, uklad: { id: znak.id, nazwa: znak.nazwa, t: doT } } : R }); // `t`: gdy dom odda ten układ po przeładowaniu albo z innego urządzenia, wiadomo też, czy był pulpitem
    if (patrzTak) reka.kam = kam; else kameraUkladu(); naStan(doT); zapiszKamere();
    krok = Math.max(krok, ...hist.keys()) + 1; hist.set(krok, { ...migawka(), t: doT });
    P.krok(etykieta, krok); zapiszT(doT); if (znak && zapis.wyslij) setTimeout(() => { zapis.wyslij(); }, 400); rysujPasek(); // przejście do innego układu to jeden świadomy ruch: idzie do domu od razu, nie po ciszy
    return true;
  }
  // zmiana samego znaku (nowa nazwa, układ odłożony): nic się nie rusza i nie jest krokiem cofania
  function nazwijUklad(znak) {
    const { uklad: stary, ...R } = regula || {}, doT = stary && znak && stary.id === znak.id && ok(stary.t) ? stary.t : t >= 0.5 ? 1 : 0; regula = znak ? { ...R, uklad: { id: znak.id, nazwa: znak.nazwa, t: doT } } : R; zapis.regula(regula); if (znak) for (const m of hist.values()) if (m.regula && m.regula.uklad && m.regula.uklad.id === znak.id) m.regula.uklad = { ...m.regula.uklad, nazwa: znak.nazwa };
    zapamietajOdcisk(); rysujPasek();
  }
  // prostokąty układu dla obrazka w pasie: ten sam rachunek co na ekranie, w kształcie tego okna
  function prostokatyUkladu(m) {
    const d = daneZReguly(m.regula), R = m.regula || { v: 1 }, st = M.ukladStaly({ rzeczy: d.rzeczy, miejsca: new Map(Object.entries(m.miejsca || {})), rodziny: d.rodziny, miara: R.miara || 'a28', regula: R });
    if (P.telefon && ok(m.t) && m.t < 0.5) return { prostokaty: ekranTelefonu(d.rzeczy, okno.w || 390, R.telefon).prostokaty, okno };
    if (ok(m.t) && m.t < 0.5) { const R0 = [...st.prostokaty.values()], x = Math.min(...R0.map((q) => q.x)), y = Math.min(...R0.map((q) => q.y)); return { prostokaty: st.prostokaty, okno: R0.length && wOknie({ x, y, w: Math.max(...R0.map((q) => q.x + q.w)) - x, h: Math.max(...R0.map((q) => q.y + q.h)) - y }) ? okno : null }; } // co stanie w oknie jeden do jednego, tak samo stoi na obrazku
    return { prostokaty: M.stanCiekly(R, { rzeczy: d.rzeczy, staly: st, okno, miara: R.miara || 'a28', nazwyRodzin: new Map(d.rodziny.map((f) => [f.id, f.nazwa])), poprzedniaPostura: postura }).uklad.prostokaty, okno };
  }
  // Wzór układa to, co leży. Gdy na pulpicie nie ma ani jednego projektu albo zostało ich mniej niż połowa, siatka z niczego nie ma sensu: wzór bierze wtedy wszystkie.
  // Teczki wzór rozpakowuje: „Żywsze większe” ma pokazać projekty, nie osiem teczek. „Pulpit” bierze to, co widać, razem z nimi, a ikony zostawiają te, które zrobił sam.
  const wzorReguly = (R0, ktory = '') => { const R = ktory === 'pulpit' ? R0 : bezTeczek(R0, ktory === 'ikony' ? (w) => !!w.auto : undefined), n = Object.keys((R && R.ukryte) || {}).length; if (maTylko(R)) return ktory !== 'pulpit' && ktory !== 'pusty' && ![...zDanych.rzeczy.keys()].some((id) => widacProjekt(R, id)) ? oddajW(R, [...zDanych.rzeczy.keys()]) : R; return n * 2 > zDanych.rzeczy.size ? oddajW(R, Object.keys(R.ukryte)) : R; };
  // Pulpit zrobiony na telefonie ma stać dobrze także na komputerze, więc jego miejsca liczą się dla okna komputera; telefon i tak pokazuje swój ekran
  const oknoPulpitu = () => (P.telefon ? { w: 1414, h: 864 } : okno);
  const zWzoru = (ktory) => { if (P.telefon && ktory === 'pulpit') { const { tlo: _t, ...R } = zWzoru('ikony').regula; return { ...zWzoru('ikony'), regula: { ...R, ...(regula && regula.tlo ? { tlo: regula.tlo } : {}) } }; } const Rw = wzorReguly(podglad ? podglad.regula : regula, ktory), d = daneZReguly(Rw), z = zaznaczenie(); return wzor(ktory, { rzeczy: d.rzeczy, rodziny: d.rodziny, okno: ktory === 'ikony' ? oknoPulpitu() : okno, regula: Rw, naScenie: z.length === 1 ? z[0] : null, widac: podglad ? podglad.widac : new Map(ostatnieCele) }); };

  // --- wyświetlanie: cele, płynięcie, karty ------------------------------------------------------------------------
  const karty = new Map(); // id -> {el, kb, czesci, imie, ...}
  const wyswietlane = new Map(); // id -> {x, y, w, h} na ekranie
  const plyna = new Set();
  let ostatnieCele = new Map();
  function plynWszystko() { for (const id of poId.keys()) plyna.add(id); }
  let zaznaczone = new Set(); // zaznaczenie poza silnikiem (mozaika, mieszanka); przy t = 0 prawdą jest silnik
  let najechana = null, szukaj = '';
  let mGest = null; // gest mozaiki / mieszanki
  const lupaTeraz = () => (lupa.k > 1.0001 || lupa.x || lupa.y ? lupa : null);
  function cele() {
    const kam = reka.kam, k = kam.k;
    const rs = reka.stan().rzeczy;
    const stEkr = new Map(rs.map((r) => [r.id, { x: (r.x - kam.x) * k, y: (r.y - kam.y) * k, w: r.w * k, h: r.h * k }]));
    if (niesTel) for (const [id, r] of niesTel.prostokaty) if (!niesTel.ids.includes(id)) stEkr.set(id, { x: (r.x - kam.x) * k, y: (r.y - kam.y) * k, w: r.w * k, h: r.h * k }); // telefon: reszta rozsunięta pod niesionym
    if (t === 0 || !ck) return stEkr;
    const ciek = mGest && mGest.podglad ? mGest.podglad.prostokaty : ck.prostokaty;
    if (!(tAnim && tAnim.opozn && tAnim.opozn.size)) return M.przejscie(stEkr, ciek, t, lupaTeraz());
    // fala przejścia z odczucia: każda rzecz rusza z własnym opóźnieniem (czytanym raz, przy starcie przejścia)
    const l = lupaTeraz(), C = l ? M.lupa(ciek, l, 1) : ciek, wyn = new Map(), czas = performance.now();
    const gl = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    for (const [id, a] of stEkr) {
      const b = C.get(id) || a;
      const u = tnij((czas - tAnim.od - (tAnim.opozn.get(id) || 0)) / tAnim.ile, 0, 1);
      const k = gl(tAnim.z + (tAnim.do - tAnim.z) * u);
      wyn.set(id, k === 0 ? { ...a } : k === 1 ? { ...b } : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
    }
    return wyn;
  }
  const tau = () => { const v = P.pokretlo ? P.pokretlo('odczucie.ruch.doganianie') : 80; return ok(v) ? Math.max(1, v) : 80; };
  let poprzedniaKlatka = 0, dogon = 1;
  const klatki = []; // czasy klatek (ms pracy), do pomiaru sceną
  function klatka(czas) {
    zaplanowana = 0;
    const t0 = performance.now();
    const dt = poprzedniaKlatka ? Math.min(100, czas - poprzedniaKlatka) : 16;
    poprzedniaKlatka = czas;
    let dalej = false;
    if (tAnim) {
      const u = tnij((czas - tAnim.od) / tAnim.ile, 0, 1);
      t = tAnim.z + (tAnim.do - tAnim.z) * u;
      const zapas = tAnim.opozn ? Math.max(0, ...tAnim.opozn.values()) : 0;
      if (u >= 1 && czas - tAnim.od >= tAnim.ile + zapas) { t = tAnim.do; tAnim = null; if (!podglad) zapiszT(); rysujPasek(); } else dalej = true;
      suwak.value = String(Math.round(t * 1000));
    }
    if (!reka) return; tlo.naStan(t);
    if (krokKamery(czas)) dalej = true; if (niesTel && przewinPodNiesionym()) dalej = true;
    const cel = cele();
    ostatnieCele = cel;
    const a = 1 - Math.exp(-dt / tau());
    dogon = plyna.size ? a : 1; // tace i nazwy rodzin idą w tym samym tempie co kafle (wyglad.mjs)
    for (const [id, c] of cel) {
      let w = wyswietlane.get(id);
      if (!w || !plyna.has(id) || (mGest && mGest.id === id && mGest.niesie)) { wyswietlane.set(id, { ...c }); plyna.delete(id); continue; }
      const n = { x: w.x + (c.x - w.x) * a, y: w.y + (c.y - w.y) * a, w: w.w + (c.w - w.w) * a, h: w.h + (c.h - w.h) * a };
      if (Math.abs(n.x - c.x) < 0.3 && Math.abs(n.y - c.y) < 0.3 && Math.abs(n.w - c.w) < 0.3 && Math.abs(n.h - c.h) < 0.3) { wyswietlane.set(id, { ...c }); plyna.delete(id); }
      else { wyswietlane.set(id, n); dalej = true; }
    }
    for (const id of [...wyswietlane.keys()]) if (!cel.has(id)) wyswietlane.delete(id);
    // rzecz niesiona przez mozaikę albo mieszankę idzie za kursorem
    // cień pola lądowania w mozaice = to, co pokaże przejście przy bieżącym t po puszczeniu (podgląd zmieszany ze stałym)
    if (mGest && mGest.niesie && mGest.rodzaj === 'mozaika') mGest.cien = mGest.podglad ? cel.get(mGest.id) || null : null;
    if (mGest && mGest.niesie && mGest.pod) wyswietlane.set(mGest.id, { ...mGest.pod });
    if (mGest && mGest.niesie && mGest.ids) for (const [id, r] of mGest.r0) wyswietlane.set(id, { ...r, x: r.x + mGest.dx, y: r.y + mGest.dy });
    rysujKarty(czas);
    rysujDzielnice();
    rysujRamy();
    rysujNakladki();
    rysujPowierzchnie();
    if (wyg.brudne() > 0) dalej = true;
    if (od.czynne(czas)) dalej = true;
    if (reka.wLocie()) dalej = true;
    klatki.push(performance.now() - t0); if (klatki.length > 600) klatki.shift();
    if (dalej) popros();
  }
  let zaplanowana = 0;
  function popros() { if (!zaplanowana) zaplanowana = requestAnimationFrame(klatka); }

  // --- wygląd rzeczy: barwa, pismo, kafel i karta, rodziny, powierzchnia, mapka (`wyglad.mjs`, linia wyglądu) -------------
  // Wycięte 11 XII 2026 przez Opusa czatu jako czysty ruch kodu: tu zostaje to, czym rusza ręka. Stałe idą do wyglądu
  // w kontekście, a stan, który przestawia ręka, w migawce `stan()`.
  let suwakCzas = 0; // chwila ostatniego ruchu suwaka: wygląd tnie wtedy koszt przejścia przy wielu rzeczach
  const SVGNS = 'http://www.w3.org/2000/svg';
  const wyg = utworzWyglad({
    M, P, t_, warstwa, od, kolor, mieszajHex, IDENT, root, warstwaKart, warstwaDz, warstwaPol, pyl, siatka, zoom, legenda, zoomIle, powrot, mapka,
    karty, wyswietlane, popros, lupaTeraz, swiatRzeczy, pok: (n, z) => pok(n, z),
    stan: () => ({ wRece, bezRodziny, reka, t, tAnim, regula, okno, staly, ck, poId, nazwyRodzin, wizyta, zaznaczone, najechana, szukaj, mGest, fokus, fokusKlaw, lupaDrobnych, suwakCzas, dogon, uklad: mGest && mGest.niesie && mGest.podglad ? mGest.podglad : ck }),
  });
  const { paleta, rysujKarty, rysujDzielnice, rysujPowierzchnie, wypelnij, mapkaSkala, pamiecImion } = wyg;
  function swiatRzeczy() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of [...reka.rzeczy.values(), ...(t < 0.5 ? ramy().map((g) => prostRamy(g)) : [])]) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
    return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }
  mapka.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    const m = mapkaSkala(); if (!m) return;
    const b = mapka.getBoundingClientRect(), wx = (e.clientX - b.left - m.ox) / m.s0 + m.X0, wy = (e.clientY - b.top - m.oy) / m.s0 + m.Y0;
    const kam = reka.kam;
    kameraDo({ k: kam.k, x: wx - okno.w / 2 / kam.k, y: wy - okno.h / 2 / kam.k });
  });
  powrot.addEventListener('click', (e) => { e.stopPropagation(); pokazWszystko(); });
  powrot.addEventListener('pointerdown', (e) => e.stopPropagation(), true);
  for (const b of [zoomMniej, zoomWiecej, zoomCaly]) b.addEventListener('pointerdown', (e) => e.stopPropagation(), true);
  // kamera stanu stałego płynie do celu (Home, mapka, „pokaż wszystko”, przyciski przybliżenia)
  let kamAnim = null;
  function kameraDo(cel, ms = 320) {
    if (!reka) return;
    kamAnim = { od: performance.now(), z: { ...reka.kam }, do: cel, ile: ms };
    popros();
  }
  function krokKamery(czas) {
    if (!kamAnim || !reka) return false;
    const u = tnij((czas - kamAnim.od) / kamAnim.ile, 0, 1), e = 1 - (1 - u) ** 3;
    const a = kamAnim.z, b = kamAnim.do;
    // przybliżenie w skali logarytmicznej, środek liniowo: ruch wygląda jak jedno płynne odjechanie
    const k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * e);
    const ca = { x: a.x + okno.w / 2 / a.k, y: a.y + okno.h / 2 / a.k }, cb = { x: b.x + okno.w / 2 / b.k, y: b.y + okno.h / 2 / b.k };
    const c = { x: ca.x + (cb.x - ca.x) * e, y: ca.y + (cb.y - ca.y) * e };
    reka.kam = { k, x: c.x - okno.w / 2 / k, y: c.y - okno.h / 2 / k };
    for (const id of poId.keys()) plyna.delete(id);
    if (u >= 1) { kamAnim = null; P.ustawWidok({ ...(P.widok() || {}), kam: { ...reka.kam } }); return false; }
    return true;
  }
  function celPokazWszystko() {
    if (ekranTel) return { k: 1, x: 0, y: 0 };
    const g = staly && staly.granice;
    const g2 = swiatRzeczy() || g;
    if (!g2 || !(g2.w > 0) || !(okno.w > 0)) return null;
    const marg = 16;
    let k = Math.min((okno.w - 2 * marg) / g2.w, (okno.h - 2 * marg) / (g2.h + 24));
    // telefon i wąskie okno: całość dałaby karty bez imion; wtedy przybliżenie, przy którym najmniejsza karta ma ok. 104 px,
    // od lewego górnego rogu (reszta czeka po przewinięciu, mapka i znak powrotu mówią, gdzie)
    const minW = Math.min(...[...reka.rzeczy.values()].map((r) => r.w));
    if (okno.w < 600 && ok(minW) && minW * k < 104) { k = Math.min(104 / minW, (okno.w - 2 * marg) / Math.max(...[...reka.rzeczy.values()].map((r) => r.w))); return { k, x: g2.x - marg / k, y: g2.y - (marg + 24) / k }; }
    // pulpit stoi w swojej wielkości: gdy wszystko widać bez ruszania kamery, zostaje jak było, a kilka rzeczy w dużym oknie nie robi się wielkie
    // i trzyma się lewego górnego rogu, jak ikony na pulpicie: w węższym oknie maleje całość, a w szerszym wraca dokładnie tam, gdzie leżała (obca ręka: ikony odjeżdżały na środek)
    if (regula && regula.twarz === 'kafel' && okno.w >= 600) { const x = Math.min(0, g2.x - 8), y = Math.min(0, g2.y - 8); return { k: Math.min(1, okno.w / (g2.x + g2.w + 4 - x), okno.h / (g2.y + g2.h + 4 - y)), x, y }; }
    return { k, x: g2.x + g2.w / 2 - okno.w / 2 / k, y: g2.y - 12 / k + g2.h / 2 - okno.h / 2 / k };
  }
  function pokazWszystko() {
    lupaDrobnych = null;
    if (lupa.k > 1.0001 || lupa.x || lupa.y) ustawLupeAnim({ k: 1, x: 0, y: 0 });
    const c = celPokazWszystko();
    if (c) kameraDo(c);
    popros();
  }
  // + i − pod ręką: w stanie stałym kamera, w ciekłym lupa (24 XII; działały tylko kółko i guziki)
  function przyblizKlawiszem(kier) {
    if (t < 0.5) { zoomStaly(kier); return; }
    zoomLupy(nad && punkt ? lokalnie({ clientX: punkt.x, clientY: punkt.y }) : { x: okno.w / 2, y: okno.h / 2 }, lupa.k * (kier > 0 ? 1.25 : 0.8)); P.ustawWidok({ ...(P.widok() || {}), lupa });
  }
  function przyblizZaznaczone() { // F w stanie ciekłym, jak w stałym: to, co zaznaczone, na całe okno; bez zaznaczenia całość
    const rs = zaznaczenie().map((id) => ck && ck.prostokaty.get(id)).filter(Boolean); if (!rs.length) { pokazWszystko(); return; }
    const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y)), w = Math.max(...rs.map((r) => r.x + r.w)) - x0, hh = Math.max(...rs.map((r) => r.y + r.h)) - y0, k = tnij(Math.min(okno.w / w, okno.h / hh) * 0.94, 1, 8);
    ustawLupeAnim({ k, x: x0 + w / 2 - okno.w / (2 * k), y: y0 + hh / 2 - okno.h / (2 * k) });
  }
  function ustawZaznaczone(ids) { zaznaczone = new Set(ids); if (t === 0 && reka) reka.zaznacz(ids); odswiezKarty(); }
  function zoomStaly(kier) {
    if (!reka) return;
    const kam = reka.kam, k1 = tnij(kam.k * (kier > 0 ? 1.25 : 0.8), reka.u.kMin || 0.05, 8);
    const cx = kam.x + okno.w / 2 / kam.k, cy = kam.y + okno.h / 2 / kam.k;
    kameraDo({ k: k1, x: cx - okno.w / 2 / k1, y: cy - okno.h / 2 / k1 }, 200);
  }
  const pok = (n, z) => { const v = P.pokretlo ? P.pokretlo(n) : undefined; return v === undefined ? z : v; };
  // informacje zamiast efektu (domyślnie wyłączone): położenie i przesunięcie przy niesieniu, wymiary przy rozmiarze
  function rysujInfo() {
    let tx = '', q = null;
    if (pok('wyglad.przestrzen.informacje', false)) {
      const g = reka && reka.gest;
      if (t === 0 && g && g.niesione && g.przed && g.niesione.size) {
        const id = [...g.niesione][0], r = reka.rzeczy.get(id), p0 = g.przed.get(id);
        if (r && p0) { q = reka.naEkran(r); const zm = Math.abs(r.w - p0.w) > 0.5 || Math.abs(r.h - p0.h) > 0.5;
          tx = zm ? `${Math.round(r.w)} × ${Math.round(r.h)}` : `x ${Math.round(r.x + r.w / 2)}  y ${Math.round(r.y + r.h / 2)}  ·  Δ ${Math.round(r.x - p0.x)}, ${Math.round(r.y - p0.y)}`; }
      } else if (mGest && mGest.niesie && mGest.pod) {
        q = mGest.pod; tx = `Δ ${Math.round(q.x - mGest.r0.x)}, ${Math.round(q.y - mGest.r0.y)} px`;
      }
    }
    info.hidden = !tx;
    if (tx) { info.textContent = tx; info.style.transform = `translate(${Math.round(q.x)}px, ${Math.round(q.y - 22)}px)`; }
  }
  const miarki = [];
  function rysujNakladki() {
    rysujInfo();
    const rs = reka.stan();
    if (t === 0 && rs.ramka) { const r = rs.ramka; Object.assign(ramka.style, { transform: `translate(${r.x}px, ${r.y}px)`, width: r.w + 'px', height: r.h + 'px' }); ramka.hidden = false; }
    else ramka.hidden = true;
    const od1 = t === 0 && reka.gest && reka.gest.odstepy || []; // równe odstępy: dwie (albo trzy) jednakowe miarki
    while (miarki.length < od1.length) { const m = h('div', { class: 'prz-miarka', 'aria-hidden': 'true' }); scena.append(m); miarki.push(m); }
    miarki.forEach((m, i) => { const o = od1[i]; m.hidden = !o; if (!o) return; const R = reka.naEkran(o.os === 'x' ? { x: o.od, y: o.poz, w: o.do - o.od, h: 0 } : { x: o.poz, y: o.od, w: 0, h: o.do - o.od }); m.classList.toggle('pion', o.os === 'y'); Object.assign(m.style, { transform: `translate(${R.x}px, ${R.y}px)`, width: Math.max(1, R.w) + 'px', height: Math.max(1, R.h) + 'px' }); });
    const c = mGest && mGest.cien;
    if (c) { Object.assign(cien.style, { transform: `translate(${c.x}px, ${c.y}px)`, width: c.w + 'px', height: c.h + 'px' }); cien.hidden = false; }
    else cien.hidden = true;
    const lns = t >= progReki() ? (mGest && mGest.rodzaj === 'linia' ? mGest.linie.map((c) => (ck && ck.ciecia.find((x) => x.sciezka === c.sciezka)) || c) : liniaPod || []) : [];
    const l = lupaTeraz(), prow = t === 0 && reka.gest && reka.gest.linie ? reka.gest.linie : [];
    for (const [i, el] of [linia, linia2].entries()) {
      el.classList.toggle('prow', !!prow[i]);
      if (prow[i]) { // prowadnica: do czego krawędź albo środek się dosunął; biegnie przez wszystkie karty, które na niej stoją
        const p = prow[i], R = reka.naEkran(p.os === 'x' ? { x: p.poz, y: p.od, w: 0, h: p.do - p.od } : { x: p.od, y: p.poz, w: p.do - p.od, h: 0 }); el.hidden = false;
        Object.assign(el.style, p.os === 'x' ? { transform: `translate(${Math.round(R.x)}px, ${R.y - 10}px)`, width: '1px', height: R.h + 20 + 'px' } : { transform: `translate(${R.x - 10}px, ${Math.round(R.y)}px)`, width: R.w + 20 + 'px', height: '1px' }); continue;
      }
      const ln = lns[i]; el.hidden = !ln; if (!ln) continue;
      const R0 = ln.d === 'x' ? { x: ln.pozycja, y: ln.region.y, w: 0, h: ln.region.h } : { x: ln.region.x, y: ln.pozycja, w: ln.region.w, h: 0 }, R = l ? M.lupa(new Map([[0, R0]]), l, 1).get(0) : R0;
      Object.assign(el.style, ln.d === 'x' ? { transform: `translate(${R.x - 1}px, ${R.y}px)`, width: '2px', height: R.h + 'px' } : { transform: `translate(${R.x}px, ${R.y - 1}px)`, width: R.w + 'px', height: '2px' });
    }
  }

  // --- przejście: przełącznik i suwak -------------------------------------------------------------------------------
  const progReki = () => M.liczby(regula).progReki;
  // Linia cięcia staje na kaflu, który po dalszym ruchu nie pokazałby już nazwy (obca ręka, 24 XII: Companion Brain zniknął w pasku 12 px, bez słowa); kto był węższy, zanim ręka zaczęła, może zejść do 16 px, żeby w ciasnym oknie linia nie stała w miejscu.
  const zgniata = (uk, uk0) => { for (const [id, r] of uk.prostokaty) { const p = uk0.prostokaty.get(id); if (p && (r.w < (p.w < 39.5 ? Math.min(16, p.w) : 40) - 0.5 || r.h < (p.h < 27.5 ? Math.min(14, p.h) : 28) - 0.5)) return id; } return null; };
  function przelacz(x = null, y = null) {
    const z = tAnim ? tAnim.do : t;
    const doT = z < 0.5 ? 1 : 0; // drugie naciśnięcie wraca
    const ile = P.pokretlo ? P.pokretlo('odczucie.ruch.przelacznik') : 700;
    if (mGest) anulujGest();
    przedZmianaT(doT);
    tAnim = { z: t, do: doT, od: performance.now(), ile: Math.max(1, ok(ile) ? ile : 700) };
    const czas = teraz();
    od.przejscie({ t: doT, x, y, czas, rzeczy: [...wyswietlane].map(([id, q]) => ({ id, ...srodek(q) })) });
    const opozn = new Map();
    for (const id of wyswietlane.keys()) { const o = od.dla(id, czas).opoznienie; if (o > 0) opozn.set(id, o); }
    if (opozn.size) { tAnim.opozn = opozn; tAnim.ile0 = tAnim.ile; }
    // pierwsze wejście w stan stały w tym oknie pokazuje wszystko, jeśli zapisana kamera ucina karty (R2, 15 XII: Muse widział
    // uciętą górną kartę; scena r2-skok: po przeładowaniu z kamerą 149% 14 kart poza oknem); kolejne K zostawiają kamerę ręki
    if (doT === 0 && !bylStaly && reka && okno.w > 0) {
      const kam = reka.kam, k = kam.k;
      const ucina = [...reka.rzeczy.values()].some((r) => (r.x - kam.x) * k < -1 || (r.y - kam.y) * k < -1 || (r.x + r.w - kam.x) * k > okno.w + 1 || (r.y + r.h - kam.y) * k > okno.h + 1);
      const c = ucina ? celPokazWszystko() : null;
      if (c) kameraDo(c, Math.max(1, tAnim.ile));
    }
    if (doT === 0) bylStaly = true;
    popros(); rysujPasek();
  }
  let bylStaly = t === 0;
  function ustawT(v) {
    tAnim = null; suwakCzas = performance.now();
    const n = tnij(v, 0, 1);
    przedZmianaT(n);
    t = n;
    od.przejscie({ t: 'suwak', x: null, y: null, czas: teraz() });
    zapiszT();
    popros(); rysujPasek();
  }
  function przedZmianaT(n) {
    // silnik ręki działa tylko przy t = 0: przed odejściem od zera kończy gest (nic nie zostaje w ręce)
    if (n !== 0 && reka && reka.gest) reka.anulowanie();
    for (const id of poId.keys()) plyna.delete(id);
  }

  // --- ręka poza silnikiem: mozaika (t ≥ próg) i mieszanka (0 < t < próg) --------------------------------------------
  let liniaPod = null;
  const lokalnie = (e) => { const b = scena.getBoundingClientRect(), s = skalaSceny(b); return { x: (e.clientX - b.left) / s, y: (e.clientY - b.top) / s }; };
  function rzeczPod(p) {
    let naj = null;
    for (const [id, r] of wyswietlane) if (zawiera(r, p)) naj = id; // ostatnia narysowana leży na wierzchu
    return naj;
  }
  function dzielnicaPod(p) {
    if (!ck || t < 0.5) return null;
    const l = lupaTeraz();
    for (const D of ck.dzielnice) {
      const n = D.naglowek || (D.drobne ? D.prostokat : null);
      if (!n) continue;
      const q = l ? M.lupa(new Map([[0, n]]), l, 1).get(0) : n;
      if (zawiera(q, p) && (D.naglowek || D.drobne)) return D;
    }
    return null;
  }
  const lupaNaOkno = (p) => { const l = lupaTeraz(); return l ? { x: p.x / l.k + l.x, y: p.y / l.k + l.y } : p; };
  function kursor(p) {
    if (t === 0) return;
    if (mGest) return;
    liniaPod = null;
    let c = 'default';
    if (t >= progReki() && ck) {
      const L = M.linieW(ck, lupaNaOkno(p), regula);
      if (L.linie.length) { liniaPod = L.linie; c = L.kursor; }
    }
    if (c === 'default') { const id = rzeczPod(p), D = id == null ? dzielnicaPod(p) : null; if (id != null) c = 'grab'; else if (D) c = D.naglowek && !D.drobne && t >= progReki() ? 'grab' : 'pointer'; }
    const n = rzeczPod(p);
    if (n !== najechana) { najechana = n; for (const k of karty.values()) k.ostatnie = ''; }
    scena.style.cursor = c;
    popros();
  }
  let dotykTimer = 0;
  const palce = new Map();
  function dol(e) {
    if (t === 0 && !tAnim) return; // silnik ręki
    if (e.target.closest('a[href], button, input, select, textarea')) return; // „Zagraj” i guziki klikają
    e.stopPropagation();
    const p = lokalnie(e);
    if (e.pointerType === 'touch') {
      palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (palce.size === 2) { clearTimeout(dotykTimer); anulujGest(); const [a, b] = [...palce.values()]; mGest = { rodzaj: 'szczyp', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, k0: lupa.k, c: lokalnie({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), l0: { ...lupa } }; P.busy(true); return; }
    }
    if (e.button === 1 || (e.button === 0 && e.pointerType === 'touch' && rzeczPod(p) == null)) {
      e.preventDefault();
      mGest = { rodzaj: 'lupa', start: p, l0: { ...lupa } }; P.busy(true);
      scena.setPointerCapture(e.pointerId); scena.style.cursor = 'grabbing';
      return;
    }
    if (e.button !== 0) return;
    if (tAnim) { tAnim = null; zapiszT(); } // ręka zatrzymuje przejście tam, gdzie jest
    const q = lupaNaOkno(p);
    if (t >= progReki() && ck) {
      const L = M.linieW(ck, q, regula), dotyk = e.pointerType === 'touch';
      const linie = dotyk ? [M.ciecieW(ck, q, null, regula)].filter(Boolean) : L.linie; // palec jest za gruby na brzeg kafla: na nim niesie
      // ręka trzyma linię w tym punkcie, w którym ją chwyciła: od brzegu kafla do linii jest parę pikseli i nic nie ma skoczyć
      if (linie.length) { mGest = { rodzaj: 'linia', linie, r0: regula, uk0: ck, od: Object.fromEntries(linie.map((c) => [c.d, c.pozycja - (c.d === 'x' ? q.x : q.y)])) }; P.busy(true); scena.setPointerCapture(e.pointerId); return; }
    }
    const id = rzeczPod(p);
    if (id == null) {
      const D = dzielnicaPod(p);
      if (D && D.naglowek && !D.drobne && t >= progReki() && ck) { // rodzina za nazwę, jak półka w stanie stałym (24 XII; obca ręka: „nic się nie dzieje”)
        const ids = new Set(D.czlonkowie.filter((i) => wyswietlane.has(i)));
        mGest = { rodzaj: 'dzielnica', D, ids, start: p, zamrozony: ck, r0: new Map([...ids].map((i) => [i, { ...wyswietlane.get(i) }])), dx: 0, dy: 0, niesie: false, shift: e.shiftKey || e.ctrlKey || e.metaKey };
        P.busy(true); scena.setPointerCapture(e.pointerId); return;
      }
      mGest = { rodzaj: 'pusto', start: p, D }; P.busy(true);
      scena.setPointerCapture(e.pointerId);
      return;
    }
    const r = wyswietlane.get(id);
    od.wcisniecie({ id, u: (p.x - r.x) / r.w, v: (p.y - r.y) / r.h, czas: teraz() });
    mGest = { rodzaj: t >= progReki() ? 'mozaika' : 'mieszanka', id, start: p, ostatni: { ...p, czas: teraz() }, r0: { ...r }, niesie: false, shift: e.shiftKey || e.ctrlKey || e.metaKey,
      zamrozony: ck, dotyk: e.pointerType === 'touch', uzbrojony: e.pointerType !== 'touch' };
    P.busy(true);
    if (mGest.dotyk) dotykTimer = setTimeout(() => { if (mGest && mGest.id === id) { mGest.uzbrojony = true; od.wcisniecie({ id, u: 0.5, v: 0.5, czas: teraz() }); popros(); } }, 380);
    scena.setPointerCapture(e.pointerId);
    popros();
  }
  function ruch(e) {
    if (palce.has(e.pointerId)) palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = lokalnie(e);
    if (t !== 0 || tAnim) e.stopPropagation(); // kursor należy do ręki mozaiki, nie do silnika
    if (!mGest) { kursor(p); return; }
    const g = mGest;
    if (g.rodzaj === 'szczyp') {
      if (palce.size < 2) return;
      const [a, b] = [...palce.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomLupy(g.c, (g.k0 * d) / g.d0, g.l0); return;
    }
    if (g.rodzaj === 'lupa') {
      const l = g.l0;
      ustawLupe({ k: l.k, x: l.x - (p.x - g.start.x) / l.k, y: l.y - (p.y - g.start.y) / l.k });
      return;
    }
    if (g.rodzaj === 'linia') {
      const q0 = lupaNaOkno(p), q = { x: q0.x + (g.od.x || 0), y: q0.y + (g.od.y || 0) };
      // róg: najpierw linia zewnętrzna, potem wewnętrzna, liczona już z pola, które zostawiła pierwsza
      let R2 = g.r0, uk = g.uk0;
      for (const c of g.linie) {
        const R1 = R2, cz = uk.ciecia.find((x) => x.sciezka === c.sciezka) || c, cel = M.udzialZPunktu(cz, q);
        const licz = (u) => { const R = M.przesunCiecie(R1, c.sciezka, u, kont()); return [R, M.ukladCiekly({ ...kont(), regula: R, drzewo: R.drzewa[postura], miara: miara(), wagi: R.wagi, liczby: M.liczby(R, null, okno), postura })]; };
        let w = licz(cel);
        const kto = zgniata(w[1], g.uk0); if (kto && !g.rzekl) { g.rzekl = true; powiedzWOknie(t_('Dalej ta linia nie pójdzie: {0} przestałby pokazywać nazwę.', (poId.get(kto) || {}).nazwa || kto)); }
        if (kto) { let a = cz.udzial, z = cel, dobry = null; for (let i = 0; i < 9; i++) { const m = (a + z) / 2, v = licz(m); if (zgniata(v[1], g.uk0)) z = m; else { a = m; dobry = v; } } w = dobry || licz(cz.udzial); }
        [R2, uk] = w;
      }
      regula = R2; ck = uk; g.ruszyl = true;
      popros(); return;
    }
    if (g.rodzaj === 'pusto') return;
    const dx = p.x - g.start.x, dy = p.y - g.start.y;
    if (g.rodzaj === 'dzielnica') {
      if (!g.niesie) { if (Math.hypot(dx, dy) < 4) return; g.niesie = true; scena.style.cursor = 'grabbing'; }
      g.dx = dx; g.dy = dy;
      const cel = M.celDzielnicy(g.zamrozony, lupaNaOkno(p), g.D.klucz, regula), k = cel ? cel.cel + '|' + cel.strefa : '';
      if (k !== (g.celKlucz || '')) { g.celKlucz = k; g.cel = cel; g.podglad = cel ? M.podgladDzielnicy(regula, g.D.klucz, cel.cel, cel.strefa, kont()) : null; plynWszystko(); }
      const D1 = g.podglad && g.podglad.dzielnice.find((d) => d.klucz === g.D.klucz); g.cien = D1 ? (lupaTeraz() ? M.lupa(new Map([[0, D1.prostokat]]), lupaTeraz(), 1).get(0) : D1.prostokat) : null;
      popros(); return;
    }
    if (!g.niesie) {
      if (g.dotyk && !g.uzbrojony) { if (Math.hypot(dx, dy) > 9) { clearTimeout(dotykTimer); mGest = { rodzaj: 'lupa', start: g.start, l0: { ...lupa } }; } return; }
      if (Math.hypot(dx, dy) < 4) return;
      g.niesie = true; P.busy(true);
      if (!zaznaczone.has(g.id)) zaznaczone = new Set([g.id]);
    }
    const czas = teraz(), dt = Math.max(1, czas - g.ostatni.czas);
    const vx = ((p.x - g.ostatni.x) / dt) * 1000, vy = ((p.y - g.ostatni.y) / dt) * 1000;
    g.v = { vx, vy }; g.ostatni = { ...p, czas };
    od.niesienie({ id: g.id, vx, vy, czas });
    // Duży kafel niesiony w mozaice maleje pod ręką, bo w pełnej wielkości zasłaniał miejsce, w które się celuje (obca ręka, 24 XII); chwycony punkt zostaje pod kursorem
    const mk = g.rodzaj === 'mozaika' ? 1 - (1 - Math.min(1, 300 / g.r0.w, 200 / g.r0.h)) * Math.min(1, Math.hypot(dx, dy) / 70) : 1;
    g.pod = { x: p.x - (g.start.x - g.r0.x) * mk, y: p.y - (g.start.y - g.r0.y) * mk, w: g.r0.w * mk, h: g.r0.h * mk };
    // R16: nad innym oknem rzecz nie szuka miejsca w Przestrzeni; przy ręce stoi, co zrobi tamto okno
    g.poza = !!(P.nadOknem && P.nadOknem(nazwaRepo(g.id), e.clientX, e.clientY));
    if (g.poza) {
      if (g.cel || g.podglad || g.cien) { g.cel = null; g.rodzina = null; g.celKlucz = ''; g.podglad = null; g.cien = null; plynWszystko(); }
      pokazDokad(''); popros(); return;
    }
    if (g.rodzaj === 'mozaika') {
      const q = lupaNaOkno(p);
      const cel = celDla(g.zamrozony, g.id, M.celUpuszczenia(g.zamrozony, q, g.id, regula), q), rodzina = cel ? null : M.celNazwy(g.zamrozony, q, g.id); // na nazwie rodziny kafel idzie do niej
      const k = cel ? cel.cel + '|' + cel.strefa : rodzina !== null ? 'rodzina|' + rodzina : '';
      if (k !== g.celKlucz) {
        g.celKlucz = k; g.cel = cel; g.rodzina = rodzina;
        g.podglad = cel && cel.strefa === 'T' ? null : cel ? M.podgladUpuszczenia(regula, g.id, cel.cel, cel.strefa, kont()) : rodzina !== null ? M.podgladRodziny(regula, [...zaznaczone], rodzina, { ...kont(), miejsca: zapis.miejsca(), rodziny }) : null;
        plynWszystko();
      }
      pokazDokad(opisCelu(g), p); nadTeczka(g.cel && g.cel.strefa === 'T' ? g.cel.cel : null);
      const pole = g.podglad ? g.podglad.prostokaty.get(g.id) : null;
      g.cien = pole ? (lupaTeraz() ? M.lupa(new Map([[0, pole]]), lupaTeraz(), 1).get(0) : pole) : null;
    } else {
      // mieszanka: cień lądowania z modelu (to, co pokaże przejście po puszczeniu)
      const kam = reka.kam;
      const zm = M.miejsceZUpuszczenia({ pokazane: new Map([[g.id, g.pod]]), staly, kamera: kam, widok: P.widokId || null });
      const os = M.osiadzie({ rzeczy, miejsca: zapis.miejsca(), nowe: zm.miejsca, rodziny, miara: miara(), regula, okno, kamera: kam, t, lupa: lupaTeraz(), poprzedniaPostura: postura });
      g.cien = os.pokazane.get(g.id) || null;
      g.zmiany = zm.zmiany;
    }
    popros();
  }
  // --- dokąd to pójdzie: rodzina idzie za miejscem, ale tylko tam, gdzie widać tacę ---------------------------------------------
  const rodz = (r) => (!r || r.luzem ? '' : r.rodzina || ''), tacaZ = (U, id) => (U.dzielnice.find((d) => d.czlonkowie.includes(id)) || { klucz: '' }), znaTace = (d) => /^(?:r|luzem):/.test(d.klucz);
  // Skrót, karteczka i obrazek nie są projektem: same nie wchodzą do rodziny ani nie wyrzucają z niej kafla. Przy kaflu rodziny stają obok całej tacy, z najbliższej strony;
  // do środka daje je menu „Rodzina” albo upuszczenie na nazwę (obca ręka, 24 XII 20:40: „karteczka wpadła do »Gry ze znajomymi«”).
  function celDla(U, id, cel, q) {
    if (!cel || cel.strefa.includes(':')) return cel; if (cel.strefa === 'srodek' && ((czyTeczka(cel.cel) && !czyTeczka(id)) || czyPulpitW(cel.cel))) return { ...cel, strefa: 'T' }; const A = jestPolozona(id), B = jestPolozona(cel.cel), D = tacaZ(U, cel.cel), rA = rodz(poId.get(id)), rB = rodz(poId.get(cel.cel)); if ((!A && !B) || !znaTace(D) || rA === rB) return cel;
    const bok = (k) => { const dx = (q.x - k.x) / k.w - 0.5, dy = (q.y - k.y) / k.h - 0.5; return Math.abs(dx) * k.w >= Math.abs(dy) * k.h ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's'; };
    if (A && rB) return { ...cel, strefa: 'D:' + bok(D.prostokat) };
    return cel.strefa === 'srodek' ? { ...cel, strefa: bok(U.komorki.get(cel.cel)) } : cel;
  }
  function najblizszyCel(p) {
    let naj = null; for (const [cel, k] of ck.komorki) { const d = Math.hypot(Math.max(k.x - p.x, 0, p.x - k.x - k.w), Math.max(k.y - p.y, 0, p.y - k.y - k.h)); if (!naj || d < naj.d) naj = { cel, d, k }; } if (!naj) return null;
    const dx = (p.x - naj.k.x) / naj.k.w - 0.5, dy = (p.y - naj.k.y) / naj.k.h - 0.5; return { cel: naj.cel, strefa: Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's' };
  }
  function rodzinyPo(g) { // kto po puszczeniu zmieni rodzinę: id -> klucz ('' = żadna). W „drobnych” i w jednej mozaice tacy nie ma, więc rodzina zostaje, jaka była
    const idzie = new Map(), c = g.cel; if (!c || c.strefa === 'T') return idzie; const Dc = tacaZ(g.zamrozony, c.cel), rn = rodz(poId.get(g.id)), rc = rodz(poId.get(c.cel)); if (!znaTace(Dc)) return idzie;
    if (c.strefa === 'srodek') { if (rn !== rc && znaTace(tacaZ(g.zamrozony, g.id))) idzie.set(g.id, rc).set(c.cel, rn); return idzie; }
    const nowa = c.strefa.includes(':') ? '' : rc; if (nowa !== rn) idzie.set(g.id, nowa); return idzie;
  }
  // Napis przy ręce mówi, co się stanie po puszczeniu; do 24 XII mówiła to dopiero wieść po fakcie
  const dokad = h('div', { class: 'prz-dokad', hidden: true, 'aria-hidden': 'true' }); root.append(dokad);
  function opisCelu(g) {
    const n = (i) => (poId.get(i) || {}).nazwa || String(i); if (!g.cel) return typeof g.rodzina === 'string' ? t_('do rodziny „{0}”', nazwaRodziny(g.rodzina)) : '';
    if (g.cel.strefa === 'T') return dokadW(g.cel.cel);
    const c = g.cel, idzie = rodzinyPo(g), D = tacaZ(g.zamrozony, c.cel);
    if (c.strefa === 'srodek') return idzie.size ? t_('zamiana z „{0}”, razem z rodzinami', n(c.cel)) : t_('zamiana z „{0}”', n(c.cel));
    if (c.strefa[0] === 'K') return t_('przy krawędzi, obok wszystkiego'); if (c.strefa[0] === 'D') return t_('obok rodziny „{0}”', nazwaRodziny(D.klucz.slice(2)));
    return idzie.get(g.id) ? t_('obok „{0}”, do rodziny „{1}”', n(c.cel), nazwaRodziny(idzie.get(g.id))) : idzie.size ? t_('obok „{0}”, poza rodzinami', n(c.cel)) : t_('obok „{0}”', n(c.cel));
  }
  function pokazDokad(tx, p = null) {
    if (!tx || !p) { dokad.hidden = true; return; } if (dokad.textContent !== tx) dokad.textContent = tx; dokad.hidden = false;
    const w = dokad.offsetWidth, x = tnij(p.x - w / 2, 6, Math.max(6, okno.w - w - 6)), y = p.y > 76 ? p.y - 44 : p.y + 30; dokad.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  function gora(e) {
    palce.delete(e.pointerId); pokazDokad('');
    clearTimeout(dotykTimer);
    if (!mGest) return;
    e.stopPropagation();
    const g = mGest;
    const p = lokalnie(e);
    if (g.rodzaj === 'szczyp') { if (palce.size < 2) { mGest = null; P.busy(false); setTimeout(poGescie, 0); } return; }
    mGest = null; P.busy(false); setTimeout(poGescie, 0);
    if (g.rodzaj === 'lupa') { P.ustawWidok({ ...(P.widok() || {}), lupa }); kursor(p); return; }
    if (g.rodzaj === 'linia') {
      if (g.ruszyl) poZmianieUkladu(g.linie.length > 1 ? t_('róg kafla') : t_('linia mozaiki'), { reguleJuzMam: true });
      kursor(p); popros(); return;
    }
    if (g.rodzaj === 'pusto') {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 4) {
        if (g.D && g.D.drobne) lupaNaDrobne(g.D);
        else if (!e.shiftKey) { zaznaczone = new Set(); odswiezKarty(); }
      }
      kursor(p); popros(); return;
    }
    if (g.rodzaj === 'dzielnica') {
      if (!g.niesie) { // klik w nazwę zaznacza całą rodzinę
        const ids = [...g.D.czlonkowie]; ustawZaznaczone(g.shift ? [...new Set([...zaznaczenie(), ...ids])] : ids); kursor(p); return;
      }
      for (const i of g.ids) plyna.add(i);
      if (g.cel) {
        const w = M.ruchMozaiki(regula, g.cel.strefa === 'srodek' ? { co: 'zamienDzielnice', a: g.D.klucz, b: g.cel.cel } : { co: 'wstawDzielnice', id: g.D.klucz, cel: g.cel.cel, strona: g.cel.strefa }, kont());
        const naz = (k) => (g.zamrozony.dzielnice.find((d) => d.klucz === k) || {}).nazwa || t_('drobne'), STR = { n: 'nad {0}', s: 'pod {0}', e: 'z prawej od {0}', w: 'z lewej od {0}' };
        regula = w.regula; przeliczCiekly(); poZmianieUkladu(g.cel.strefa === 'srodek' ? t_('zamiana rodzin') : t_('rodzina obok'), { reguleJuzMam: true });
        powiedzWOknie(g.cel.strefa === 'srodek' ? t_('Zamienione miejscami: {0} ↔ {1}. Ctrl+Z cofa.', naz(g.D.klucz), naz(g.cel.cel)) : t_('{0} stoi teraz {1}. Ctrl+Z cofa.', naz(g.D.klucz), t_(STR[g.cel.strefa], naz(g.cel.cel))));
      } else plynWszystko();
      kursor(p); popros(); return;
    }
    const czas = teraz();
    od.puszczenie({ id: g.id, vx: g.v ? g.v.vx : 0, vy: g.v ? g.v.vy : 0, czas });
    if (!g.niesie) { // klik: zaznacza rzecz i projekt dla okien idących za zaznaczeniem
      if (g.shift) { if (zaznaczone.has(g.id)) zaznaczone.delete(g.id); else zaznaczone.add(g.id); }
      else zaznaczone = new Set([g.id]);
      const r = poId.get(g.id);
      if (r && r.repo && !g.shift) P.zaznacz(r.repo.name);
      odswiezKarty(); kursor(p); popros(); return;
    }
    plyna.add(g.id);
    if (g.poza) { // R16: puszczone nad innym oknem robi swoje tam, a tu rzecz wraca na miejsce sprzed niesienia
      if (P.nadOknem) P.nadOknem(null, 0, 0);
      const zrobil = !!(P.upusc && P.upusc(nazwaRepo(g.id), e.clientX, e.clientY));
      plynWszystko(); kursor(p); popros();
      if (!zrobil) (P.powiedz || powiedzWOknie)(t_('Tamto okno nie bierze tej rzeczy, więc wróciła na miejsce.'));
      return;
    }
    if (g.rodzaj === 'mozaika') {
      if (!g.cel && typeof g.rodzina === 'string') {
        const ids = [...zaznaczone], ile = ids.length; dajRodzine(ids, g.rodzina, t_('zmiana rodziny na: {0}', nazwaRodziny(g.rodzina)));
        powiedzWOknie(ile > 1 ? t_('{0} zaznaczone są teraz w rodzinie „{1}”. Ctrl+Z cofa.', ile, nazwaRodziny(g.rodzina)) : t_('{0} jest teraz w rodzinie „{1}”. Ctrl+Z cofa.', (poId.get(g.id) || {}).nazwa || String(g.id), nazwaRodziny(g.rodzina)));
        popros(); return;
      }
      if (g.cel && g.cel.strefa === 'T') { nadTeczka(null); wlozDoTeczki(zaznaczone.has(g.id) ? [...zaznaczone] : [g.id], g.cel.cel); popros(); return; }
      if (!g.cel) { plynWszystko(); popros(); return; } // nad własną komórką albo poza: wraca na miejsce
      const ruchM = g.cel.strefa === 'srodek' ? { co: 'zamien', a: g.id, b: g.cel.cel } : { co: 'wstawObok', id: g.id, cel: g.cel.cel, strona: g.cel.strefa };
      // Jak w stanie stałym: kto staje między kaflami rodziny, należy do niej, a kto staje obok niej, obok wszystkiego albo przy kimś bez rodziny, należy do siebie.
      // Do 24 XII „Jaskinia” puszczona między kafle Feniksa stała w jego tacy i podnosiła jego licznik, a rodziny nie zmieniała (obca ręka).
      // Najpierw ruch na planszy, którą widać, a rodzina zaraz po nim: kafel stoi już w jej tacy. Odwrotna kolejność wkładała go najpierw do nowej rodziny według wagi i ruszała wszystkich.
      const idzie = rodzinyPo(g), w = M.ruchMozaiki(regula, ruchM, kont());
      regula = w.regula; if (idzie.size) { regula = zRodzinami(new Map([...idzie].map(([id, k]) => [id, k || bezRodziny])), null, null, true); odswiezDane(); przeliczStaly(); }
      if (w.zmiany.length) zapis.aktReki(w.zmiany);
      przeliczCiekly();
      poZmianieUkladu(ruchM.co === 'zamien' ? t_('zamiana w mozaice') : t_('wstawienie obok'), { reguleJuzMam: true });
      const na = (i) => (poId.get(i) || {}).nazwa || String(i), KRAWEDZ = { n: 'przy górnej krawędzi, obok wszystkiego', s: 'przy dolnej krawędzi, obok wszystkiego', e: 'przy prawej krawędzi, obok wszystkiego', w: 'przy lewej krawędzi, obok wszystkiego' };
      const STR = { n: 'nad {0}', s: 'pod {0}', e: 'z prawej od {0}', w: 'z lewej od {0}' };
      const S = g.cel.strefa, wR = idzie.get(g.id), tacka = (g.zamrozony.dzielnice.find((d) => d.czlonkowie.includes(g.cel.cel)) || { klucz: 'r:' }).klucz.slice(2);
      const gdzie = S[0] === 'K' ? t_(KRAWEDZ[S[2]]) : S[0] === 'D' ? t_(STR[S[2]], t_('rodziny „{0}”', nazwaRodziny(tacka))) : t_(STR[S] || 'obok {0}', na(g.cel.cel));
      powiedzWOknie(ruchM.co === 'zamien' ? t_(idzie.size ? 'Zamienione miejscami i rodzinami: {0} ↔ {1}. Ctrl+Z cofa.' : 'Zamienione miejscami: {0} ↔ {1}. Ctrl+Z cofa.', na(g.id), na(g.cel.cel))
        : wR ? t_('{0} stoi teraz {1}, w rodzinie „{2}”. Ctrl+Z cofa.', na(g.id), gdzie, nazwaRodziny(wR)) : t_(idzie.size ? '{0} stoi teraz {1}, poza rodzinami. Ctrl+Z cofa.' : '{0} stoi teraz {1}. Ctrl+Z cofa.', na(g.id), gdzie));
    } else {
      if (g.zmiany && g.zmiany.length) zapis.aktReki(g.zmiany);
      poZmianieUkladu(t_('położenie'));
    }
    popros();
  }
  function anulujGest() { pokazDokad(''); nadTeczka(null); if (mGest) { if (mGest.poza && P.nadOknem) P.nadOknem(null, 0, 0); mGest = null; P.busy(false); plynWszystko(); popros(); setTimeout(poGescie, 0); } }
  // nazwa projektu rzeczy (R16: inne okno bierze projekt po nazwie, tak jak karta ze Ściany)
  function nazwaRepo(id) { const r = poId.get(id); return r && r.repo ? r.repo.name : null; }
  function przerwij(e) { palce.delete(e.pointerId); if (mGest && mGest.rodzaj === 'linia') regula = mGest.r0, przeliczCiekly(); anulujGest(); }
  function ustawLupe(l) {
    const k = tnij(l.k, 1, 8);
    const x = tnij(l.x, 0, Math.max(0, okno.w - okno.w / k)), y = tnij(l.y, 0, Math.max(0, okno.h - okno.h / k));
    lupa = { k, x: k === 1 ? 0 : x, y: k === 1 ? 0 : y };
    for (const id of poId.keys()) plyna.delete(id);
    popros();
  }
  function zoomLupy(c, k1, l0 = lupa) {
    const q = { x: c.x / l0.k + l0.x, y: c.y / l0.k + l0.y };
    const k = tnij(k1, 1, 8);
    ustawLupe({ k, x: q.x - c.x / k, y: q.y - c.y / k });
  }
  function lupaNaDrobne(D) {
    if (lupaDrobnych === D.klucz) { lupaDrobnych = null; ustawLupeAnim({ k: 1, x: 0, y: 0 }); return; }
    const r = D.prostokat;
    const k = tnij(Math.min(okno.w / r.w, okno.h / r.h) * 0.94, 1, 8);
    lupaDrobnych = D.klucz;
    ustawLupeAnim({ k, x: r.x + r.w / 2 - okno.w / (2 * k), y: r.y + r.h / 2 - okno.h / (2 * k) });
  }
  function ustawLupeAnim(l) { plynWszystko(); const a = { ...lupa }; ustawLupe(l); plynWszystko(); void a; P.ustawWidok({ ...(P.widok() || {}), lupa }); }
  function kolko(e) {
    if (t === 0 && !tAnim) return; // kamera silnika
    e.preventDefault(); e.stopPropagation();
    const p = lokalnie(e);
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    if (t < progReki()) { reka.kolko({ sx: p.x, sy: p.y, dy }); popros(); return; }
    zoomLupy(p, lupa.k * Math.exp(-dy * 0.0015));
    clearTimeout(kolko.tm); kolko.tm = setTimeout(() => P.ustawWidok({ ...(P.widok() || {}), lupa }), 300);
  }
  function dwuklik(e) {
    if (e.target.closest('a[href], button, input, select')) return;
    e.stopPropagation();
    const rn = e.target.closest('.prz-mr-g'); if (rn) { nazwijRame(rn.parentElement.dataset.id); return; }
    const id = rzeczPod(lokalnie(e));
    const r = id != null && poId.get(id);
    if (r && r.repo) P.karta(r.repo.name);
    else if (r && r.dodane) { if (!P.telefon) otworzPolozona(id); }
    else if (id == null) nowaKarteczka({ x: e.clientX, y: e.clientY });
  }
  function menu(e) {
    if (e.target.closest('.prz-ok')) return; // guzik okna w pasku ma menu tego okna, nie pulpitu (54b-na-starcie.js)
    e.preventDefault(); e.stopPropagation();
    if (reka && reka.gest) return;
    if (prawy) { prawy.menu = true; return; } // Linux pokazuje menu już przy wciśnięciu: czekamy, czy nie rozciąga ramki
    if (performance.now() - poRamce < 500) return;
    menuPod(e);
  }
  function menuPod(e) {
    const p = lokalnie(e), at = { x: e.clientX, y: e.clientY };
    punktMenu = at;
    const id = rzeczPod(p);
    // nazwa rodziny leży nad kartami: najpierw ona (R2: w stanie stałym prawy klik na nazwie dawał menu rzeczy pod nią)
    // (wciśnięcie łapie wskaźnik dla sceny, a Linux pokazuje menu już przy wciśnięciu: nazwę znajduje wtedy to, co leży pod kursorem, nie cel zdarzenia)
    const podReka = (s) => e.target.closest(s) || document.elementsFromPoint(e.clientX, e.clientY).map((x) => (scena.contains(x) ? x.closest(s) : null)).find(Boolean) || null;
    const rama = podReka('.prz-rama'), dz = podReka('.prz-dz');
    if (rama) return P.menu(menuGrupy(rama.dataset.klucz), at);
    if (id != null) return P.menu(menuRzeczy(id, czescPod(e.clientX, e.clientY)), at);
    const mr = podReka('.prz-mr-g'), R = mr ? ramy().find((g) => g.id === mr.parentElement.dataset.id) : ramaPod(p);
    if (R) return P.menu(menuRamy(R.id), at);
    if (rama || dz) return P.menu(menuGrupy((rama || dz).dataset.klucz), at);
    P.menu(menuPustego(), at);
  }
  // podgląd układu kończy się, zanim ręka czegokolwiek dotknie: gest zawsze rusza prawdziwy układ, nie cudzy z obrazka. Układ z linku (uklady.mjs, `pokaz`) pierwszy dotyk bierze:
  // sięgnął po to, co widzi, więc to staje się jego; kółko tylko przybliża
  for (const n of ['pointerdown', 'wheel', 'dblclick', 'contextmenu']) root.addEventListener(n, () => { if (!podglad) return; if (!pasU || !pasU.wskazany) podejrzyj(null, 0); else if (n !== 'wheel') pasU.wezWskazany(); }, { capture: true, passive: true });
  // Palec przytrzymany bez ruchu otwiera menu, jak na ekranie telefonu: na rzeczy jej menu, w pustym menu pulpitu. Do 24 XII położyć coś albo zmienić tło dało się tylko prawym przyciskiem myszy
  // (obca ręka na telefonie: „przytrzymanie nic nie robi”). Ręka, która po otwarciu jedzie dalej, niesie jak zwykle, a menu znika; podniesiona bez ruchu nie jest już stuknięciem.
  const PRZYTRZYMANIE = 560, DRGNIECIE = 9; let trzyma = null, poMenu = false; const pusc = () => { if (trzyma) clearTimeout(trzyma.czas); trzyma = null; };
  root.addEventListener('pointerdown', (e) => {
    const guzik = e.target.closest('a[href], button, input, select, textarea'); // mały kafel to prawie sam guzik „Zagraj”: przytrzymany też daje menu kafla
    if (e.pointerType !== 'touch' || trzyma || !e.isPrimary || (guzik && (!guzik.closest('.prz-k') || /^(INPUT|SELECT|TEXTAREA)$/.test(guzik.tagName))) || !scena.contains(e.target)) { pusc(); return; }
    const q = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: e.target, otwarte: false, od: performance.now() }; trzyma = q;
    q.czas = setTimeout(() => { if (trzyma !== q) return; q.otwarte = true; if (navigator.vibrate) navigator.vibrate(12); menuPod(q); }, PRZYTRZYMANIE);
  }, true);
  root.addEventListener('pointermove', (e) => { const q = trzyma; if (!q || e.pointerId !== q.id || Math.hypot(e.clientX - q.clientX, e.clientY - q.clientY) < DRGNIECIE) return; pusc(); if (q.otwarte && P.zamknijMenu) P.zamknijMenu(); }, true);
  for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, (e) => { const q = trzyma; if (!q || e.pointerId !== q.id) return; pusc();
    if (!q.otwarte) { const id = n === 'pointerup' && P.telefon && performance.now() - q.od < 340 ? rzeczPod(lokalnie(e)) : null; if (id != null && jestPolozona(id) && !podglad) setTimeout(() => otworzPolozona(id), 0); return; } // stuknięta otwiera się, jak ikona na telefonie
    poMenu = true; clearTimeout(dotykTimer); palce.delete(e.pointerId); anulujGest(); if (reka && reka.gest) reka.anulowanie(); popros(); }, true);
  root.addEventListener('touchend', (e) => { if (!poMenu) return; poMenu = false; e.preventDefault(); }, { capture: true, passive: false }); // bez tego przeglądarka dokłada klik w miejscu palca i zamyka nim menu
  // otwarta teczka leży nad mozaiką i ma własną rękę; mozaika słyszy ją pierwsza, więc sama ją przepuszcza, chyba że już coś niesie
  const naScenie = (f) => (e) => { if (!mGest && e.target.closest && e.target.closest('.prz-tecz')) return; f(e); };
  for (const [n, f] of [['pointerdown', dol], ['pointermove', ruch], ['pointerup', gora], ['pointercancel', przerwij], ['dblclick', dwuklik], ['contextmenu', menu]]) root.addEventListener(n, naScenie(f), true);
  root.addEventListener('wheel', naScenie(kolko), { capture: true, passive: false });
  for (const n of ['pointermove', 'pointerup']) root.addEventListener(n, (e) => { ostatniAlt = e.altKey; }, true);
  // Ctrl + kółko nad zaznaczonym kaflem zmienia wielkość zaznaczonych; nad pustym przybliża jak dotąd
  let kolkoWielk = 0, kolkoSeria = 0;
  root.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey) || t !== 0 || tAnim || ekranTel || podglad) return; const p = lokalnie(e), id = reka.rzeczPod(p.x, p.y), z = zaznaczenie(); if (id == null || !z.includes(id)) return;
    e.preventDefault(); e.stopPropagation(); kolkoWielk += tnij(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), -100, 100); if (Math.abs(kolkoWielk) < 24) return;
    const f = Math.exp(-kolkoWielk * 0.0012); kolkoWielk = 0;
    const nowe = new Map(z.map((i) => [i, staly.prostokaty.get(i)]).filter(([, r]) => r).map(([i, r]) => { const g = tnij(f, Math.max(64 / r.w, 48 / r.h), Math.max(1, Math.min(520 / r.w, 420 / r.h))); return [i, [Math.round(r.w * g), Math.round(r.h * g)]]; }));
    const teraz1 = performance.now(), dolacz = teraz1 - kolkoSeria < 700; kolkoSeria = teraz1; ustawWielkosci(nowe, t_('wielkość zaznaczonych'), { dolacz });
  }, { capture: true, passive: false });
  root.addEventListener('pointerleave', () => { if (!mGest && najechana != null) { najechana = null; liniaPod = null; odswiezKarty(); } });
  scena.addEventListener('pointermove', (e) => { if (t === 0) { const n = reka.rzeczPod(lokalnie(e).x, lokalnie(e).y); if (n !== najechana) { najechana = n; odswiezKarty(); } } });
  // odczucie przy t = 0: wciśnięcie, niesienie, styk sąsiadów z kinematyki silnika
  scena.addEventListener('pointerdown', (e) => {
    if (t !== 0 || e.button !== 0) return;
    const p = lokalnie(e), id = reka.rzeczPod(p.x, p.y);
    if (id == null) return;
    const r = reka.naEkran(reka.rzeczy.get(id));
    od.wcisniecie({ id, u: (p.x - r.x) / r.w, v: (p.y - r.y) / r.h, czas: teraz() });
  });
  // klik w rzecz przy t = 0 (silnik ręki) też zaznacza projekt dla okien idących za zaznaczeniem
  let wcisnietoT0 = null;
  scena.addEventListener('pointerdown', (e) => { wcisnietoT0 = t === 0 && e.button === 0 && !e.shiftKey ? { ...lokalnie(e) } : null; });
  scena.addEventListener('pointerup', (e) => {
    const w = wcisnietoT0; wcisnietoT0 = null;
    if (!w || t !== 0) return;
    const q = lokalnie(e);
    if (Math.hypot(q.x - w.x, q.y - w.y) > 3) return;
    const id = reka.rzeczPod(q.x, q.y), r = id != null && poId.get(id);
    if (r && r.repo) P.zaznacz(r.repo.name);
  });
  scena.addEventListener('pointermove', (e) => {
    if (t !== 0 || !reka.gest || !reka.gest.niesione) return;
    const czas = teraz();
    for (const id of reka.gest.niesione) od.niesienie({ id, vx: reka.v.x * 1000, vy: reka.v.y * 1000, czas });
    const g = reka.gest;
    for (const [id, przed] of g.przed) {
      if (g.niesione.has(id)) continue;
      const r = reka.rzeczy.get(id);
      const dx = r.x - przed.x, dy = r.y - przed.y, d = Math.hypot(dx, dy);
      if (d > 0.01) od.styk({ id, nx: dx / d, ny: dy / d, glebokosc: d * reka.kam.k, v: Math.hypot(reka.v.x, reka.v.y) * 1000, czas });
    }
  });
  // R16 przy t = 0 (niesie silnik ręki; Opus czatu, 16 XII): nad innym oknem przy ręce stoi, co zrobi tamto okno.
  // Puszczenie tam oddaje projekt tamtemu oknu, a tu wszystko wraca na miejsca sprzed gestu (silnik: anulowanie), bo
  // silnik położyłby rzecz poza widokiem Przestrzeni. Niesie się projekt rzeczy chwyconej ręką, choćby niesionych było kilka.
  let chwyconeT0 = null, pozaT0 = false;
  scena.addEventListener('pointerdown', (e) => { chwyconeT0 = t === 0 && e.button === 0 ? reka.rzeczPod(lokalnie(e).x, lokalnie(e).y) : null; });
  const niesieT0 = () => t === 0 && !!reka && !!reka.gest && reka.gest.rodzaj === 'ruch' && !!reka.gest.niesione;
  const nazwaT0 = () => nazwaRepo(chwyconeT0 != null && reka.gest.niesione.has(chwyconeT0) ? chwyconeT0 : [...reka.gest.niesione][0]);
  const zgasT0 = () => { if (pozaT0) { pozaT0 = false; if (P.nadOknem) P.nadOknem(null, 0, 0); } };
  // odczucie dostaje puszczenie przed anulowaniem silnika; bez tego kafel zostawał uniesiony (druga linia, 16 XII; przy Esc
  // w stanie stałym było tak już wcześniej)
  const puscOdczucieT0 = () => { if (!niesieT0()) return; const czas = teraz(); for (const id of reka.gest.niesione) od.puszczenie({ id, vx: 0, vy: 0, czas }); };
  root.addEventListener('pointermove', (e) => {
    if (!niesieT0()) { zgasT0(); return; }
    pozaT0 = !!(P.nadOknem && P.nadOknem(nazwaT0(), e.clientX, e.clientY));
  }, true);
  root.addEventListener('pointerup', (e) => {
    if (!pozaT0) return;
    if (!niesieT0()) { zgasT0(); return; }
    const nazwa = nazwaT0();
    zgasT0();
    const zrobil = !!(P.upusc && P.upusc(nazwa, e.clientX, e.clientY));
    e.stopPropagation(); // silnik nie dostaje puszczenia: nie położy rzeczy poza widokiem
    puscOdczucieT0(); reka.anulowanie(); popros();
    if (!zrobil) (P.powiedz || powiedzWOknie)(t_('Tamto okno nie bierze tej rzeczy, więc wróciła na miejsce.'));
  }, true);
  root.addEventListener('pointercancel', () => { puscOdczucieT0(); zgasT0(); }, true);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') { puscOdczucieT0(); zgasT0(); } }, true);
  root.addEventListener('pointerdown', (e) => { if (!e.isPrimary) zgasT0(); }, true); // drugi palec: silnik przechodzi w szczyp
  // utrata okna: przed łącznikiem silnika (ten anuluje gest na „blur” bez przechwytywania), żeby odczucie zdążyło dostać puszczenie
  const utrataT0 = () => { puscOdczucieT0(); zgasT0(); };
  window.addEventListener('blur', utrataT0, true);
  function odswiezKarty() { for (const k of karty.values()) k.ostatnie = ''; popros(); }

  // klawiatura okna: K przełącza (drugie naciśnięcie wraca), Esc gasi gest i lupę drobnych
  root.addEventListener('pointerenter', () => { nad = true; });
  let punktMenu = null, punkt = null; // ekranowe: ostatni prawy klik (okno słowa z menu) i ostatnie położenie kursora (Ctrl+.)
  root.addEventListener('pointermove', (e) => { punkt = { x: e.clientX, y: e.clientY }; }, true);
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('input, select, textarea, a[href], button')) scena.focus({ preventScroll: true }); }, true);
  root.addEventListener('pointerleave', () => { nad = false; });
  function klawisz(e) {
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ''))) return;
    if (document.querySelector('.jk-menu')) return; // menu otwarte: litery i strzałki są jego
    if (pomoc && e.key === 'Escape') { e.preventDefault(); ustawPomoc(false); return; } // „?” gaśnie Esc skądkolwiek
    const tuK = !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'k' || e.key === 'K');
    // „Pokaż pulpit” działa skądkolwiek na stronie, dopóki klawiszy nie trzyma pole albo gra (obca ręka, 24 XII: „D raz działa, raz nie, zależnie od ostatniego kliknięcia”)
    if (P.pokazPulpit && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !e.repeat && !e.defaultPrevented && /^[dD]$/.test(e.key) && root.offsetParent && !(reka && reka.gest) && !mGest) { if (P.pokazPulpit()) e.preventDefault(); return; }
    if (!nad && !root.contains(document.activeElement)) {
      // K z fokusem gdzie indziej (np. na „Cofnij” w górnym pasku): działa, gdy ta Przestrzeń jest jedyną widoczną na stronie;
      // przy kilku mówi w pasku każdej, co zrobić (R2, 15 XII: K milczało)
      if (!tuK || e.repeat) return;
      const widoczne = [...document.querySelectorAll('.prz')].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 0);
      if (!root.offsetParent) return;
      if (widoczne.length !== 1) { powiedzWOknie(t_('K: najedź kursorem na Przestrzeń, którą przełączyć (na stronie są {0}).', widoczne.length)); return; }
    }
    if (tuK) { e.preventDefault(); przelacz(); return; }
    if (pasU && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && /^[uU]$/.test(e.key)) { e.preventDefault(); pasU.przelacz(); return; }
    if (pasU && e.key === 'Escape' && pasU.otwarty()) { e.preventDefault(); pasU.zamknij(); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '?') { e.preventDefault(); ustawPomoc(!pomoc); return; }
    if (pomoc && e.key === 'Escape') { e.preventDefault(); ustawPomoc(false); return; }
    if (document.activeElement === scena && klawiszRzeczy(e)) return;
    const sam = !e.ctrlKey && !e.metaKey && !e.altKey;
    if (sam && /^[+=_-]$/.test(e.key) && !(reka && reka.gest)) { e.preventDefault(); przyblizKlawiszem(e.key === '+' || e.key === '=' ? 1 : -1); return; }
    if (sam && t >= progReki() && /^[fF.]$/.test(e.key)) { e.preventDefault(); przyblizZaznaczone(); return; }
    // jak w Illustratorze: na wierzch i na spód
    if (t === 0 && !stykT() && !e.altKey && /^Bracket(Left|Right)$/.test(e.code) && (sam || ((e.ctrlKey || e.metaKey) && e.shiftKey)) && zaznaczenie().length) { e.preventDefault(); const g = e.code === 'BracketRight'; przeloz(zaznaczenie(), g); poZmianieUkladu(g ? t_('na wierzch') : t_('na spód'), { reguleJuzMam: true }); return; }
    // jak w Blenderze i na Ścianie: A zaznacza wszystko, a drugi raz odznacza; Ctrl+Shift+A (Illustrator) odznacza
    if ((sam && !e.shiftKey && /^[aA]$/.test(e.key)) || ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && /^[aA]$/.test(e.key))) { e.preventDefault(); const pelne = !sam || zaznaczenie().length === poId.size; ustawZaznaczone(pelne ? [] : [...poId.keys()]); return; }
    if (t !== 0) {
      if (e.key === 'Escape') { if (mGest) { e.preventDefault(); przerwij(e); } else if (zaznaczone.size) { zaznaczone = new Set(); odswiezKarty(); } else if (lupaDrobnych) { lupaNaDrobne({ klucz: lupaDrobnych }); } }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); zaznaczone = new Set(poId.keys()); odswiezKarty(); }
    }
    if (sam && (e.key === 'Delete' || e.key === 'Backspace') && !(reka && reka.gest) && !mGest && zaznaczenie().length) { e.preventDefault(); zdejmij(zaznaczenie()); return; }
    if (sam && e.key === 'Enter' && zaznaczenie().length === 1 && tg === scena) { e.preventDefault(); otworz(zaznaczenie()[0]); return; }
    // Home i 0 działają w obu stanach: lupa stanu ciekłego wraca do 1, kamera stanu stałego pokazuje wszystko
    if ((e.key === 'Home' || e.key === '0') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pokazWszystko(); }
  }
  window.addEventListener('keydown', klawisz);
  // Ctrl+A zaraz po wejściu zaznaczał tekst karty obok, a F2 zmieniało nazwę okna „Przestrzeń”, choć zaznaczony był skrót (obca ręka, 24 XII)
  const tuTeraz = () => { if (nad || root.contains(document.activeElement)) return true; if (!root.offsetParent || (document.activeElement && document.activeElement !== document.body)) return false; const w = document.querySelector('section.win:hover'); return !w || w.contains(root); };
  let pisaneLitery = '', literyOd = 0;
  function klawiszPulpitu(e) {
    // Pisanie liter skacze do nazwy, ale dopiero po pierwszej strzałce (albo Tabie): wcześniej litery są skrótami (K, D, A, U, F). Esc oddaje skróty.
    if (fokusKlaw && document.activeElement === scena && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !document.querySelector('.jk-menu')) {
      if (e.key === 'Escape') { fokusKlaw = false; pisaneLitery = ''; odswiezKarty(); }
      else if (/^[\p{L}\p{N}]$/u.test(e.key)) {
        const c = performance.now(); pisaneLitery = (c - literyOd < 900 ? pisaneLitery : '') + e.key.toLowerCase(); literyOd = c; e.preventDefault(); e.stopPropagation();
        const id = U.skokPoLiterach([...wyswietlane.keys()].map((i) => ({ id: i, nazwa: (poId.get(i) || {}).nazwa || String(i) })), fokus, pisaneLitery); if (id != null) idzDo(id); return;
      }
    }
    const tg = e.target; if (e.defaultPrevented || pisana || (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ''))) || document.querySelector('.jk-menu') || !tuTeraz()) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^d$/i.test(e.key)) { const q = kopiaZaznaczonych(); if (q) { e.preventDefault(); e.stopPropagation(); polozWiele(q, { x: q.x + 24, y: q.y + 24 }, 'powielone'); } return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && /^a$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); ustawZaznaczone([...poId.keys()]); scena.focus({ preventScroll: true }); return; }
    if (t === 0 && (e.ctrlKey || e.metaKey) && !e.altKey && /^g$/i.test(e.key)) { // ramka zamiast sklejonej grupy silnika
      const R = ramy(), z0 = zaznaczenie(), cz = czlonkowie(), g = e.shiftKey ? R.find((x) => x.id === ramaWybrana) || R.find((x) => (cz.get(x.id) || []).some((i) => z0.includes(i))) : null;
      e.preventDefault(); e.stopPropagation(); if (g) rozwiazRame(g.id); else if (!e.shiftKey && !ramkaZZaznaczonych()) powiedzWOknie(t_('Zaznacz najpierw kafle, z których zrobić ramkę.')); return;
    }
    const wyb = ramaWybrana && !e.ctrlKey && !e.metaKey && !e.altKey && ramy().find((x) => x.id === ramaWybrana);
    if (wyb && (e.key === 'F2' || e.key === 'Delete' || e.key === 'Backspace') && !zaznaczenie().length) { e.preventDefault(); e.stopPropagation(); if (e.key === 'F2') nazwijRame(wyb.id); else rozwiazRame(wyb.id); return; }
    if (e.key !== 'F2' || e.ctrlKey || e.metaKey || e.altKey) return; const z = zaznaczenie(), r = z.length === 1 && poId.get(z[0]); if (!r) return; e.preventDefault(); e.stopPropagation(); nazwijRzecz(z[0]);
  }
  window.addEventListener('keydown', klawiszPulpitu, true);
  // --- klawiatura do rzeczy ------------------------------------------------------------------------------------------
  root.addEventListener('pointerdown', () => { ostatniaMysz = performance.now(); if (fokusKlaw) { fokusKlaw = false; odswiezKarty(); } }, true);
  scena.addEventListener('focus', () => { if (performance.now() - ostatniaMysz < 400) return; fokusKlaw = true; if (fokus == null || !wyswietlane.has(fokus)) fokus = pierwszaRzecz(); ogloszRzecz(); odswiezKarty(); });
  scena.addEventListener('blur', () => { if (fokusKlaw) { fokusKlaw = false; odswiezKarty(); } });
  function pierwszaRzecz() {
    let naj = null, nd = Infinity;
    for (const [id, q] of wyswietlane) { if (q.x + q.w < 0 || q.y + q.h < 0 || q.x > okno.w || q.y > okno.h) continue; const d = q.y * 3 + q.x; if (d < nd) { nd = d; naj = id; } }
    return naj ?? [...wyswietlane.keys()][0] ?? null;
  }
  function ogloszRzecz() {
    const r = fokus != null && poId.get(fokus);
    if (!r) return;
    const k = karty.get(fokus);
    ogloszenie.textContent = `${r.nazwa}${k && k.zyT ? ': ' + k.zyT.textContent : ''}${k && k.ust && k.ust.czeka ? ', ' + t_('{0} do decyzji', k.ust.czeka) : ''}`;
  }
  function pokazFokus() {
    // rzecz z fokusem poza oknem: stan stały podjeżdża kamerą, ciekły ma wszystko w oknie (lupa wraca)
    const q = wyswietlane.get(fokus); if (!q) return;
    if (q.x >= 0 && q.y >= 0 && q.x + q.w <= okno.w && q.y + q.h <= okno.h) return;
    if (t < 0.5 && reka) { const r = reka.rzeczy.get(fokus); if (r) { const kam = reka.kam; kameraDo({ k: kam.k, x: r.x + r.w / 2 - okno.w / 2 / kam.k, y: r.y + r.h / 2 - okno.h / 2 / kam.k }, 220); } }
    else if (lupa.k > 1) ustawLupeAnim({ k: 1, x: 0, y: 0 });
  }
  function idzDo(id, z = []) {
    if (id == null) return; fokus = id; ustawZaznaczone([...new Set([...z, id])]); const r = poId.get(id); if (r && r.repo && !z.length) P.zaznacz(r.repo.name);
    pokazFokus(); ogloszRzecz(); odswiezKarty();
  }
  const otworz = (id) => { const r = poId.get(id); if (!r) return; if (r.dodane) otworzPolozona(id); else if (r.repo) P.karta(r.repo.name); };
  function klawiszRzeczy(e) {
    const str = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (str && !e.altKey) {
      // jak w systemie: strzałka idzie do najbliższego kafla i go zaznacza, z Shiftem dokłada, z Ctrl przesuwa zaznaczone (silnik ręki; z Shiftem szybciej)
      if (e.ctrlKey || e.metaKey) { if (t === 0 && zaznaczenie().length) strzalka = performance.now(); else { e.preventDefault(); e.stopPropagation(); } return false; }
      e.preventDefault(); e.stopPropagation();
      const z = zaznaczenie(), od0 = fokusKlaw && wyswietlane.has(fokus) ? fokus : z.filter((i) => wyswietlane.has(i)).at(-1);
      fokusKlaw = true; fokus = od0 == null ? pierwszaRzecz() : U.najblizszy(wyswietlane, od0, str[0], str[1]) ?? od0;
      idzDo(fokus, e.shiftKey ? [...z, ...(od0 != null ? [od0] : [])] : []); return true;
    }
    if (!fokusKlaw || fokus == null) return false;
    const r = poId.get(fokus);
    if (e.key === 'Enter' && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); otworz(fokus); return true; }
    if (e.key === ' ' && !e.ctrlKey && !e.altKey) {
      e.preventDefault(); e.stopPropagation();
      const teraz0 = new Set(t === 0 && reka ? reka.stan().zaznaczone : zaznaczone);
      if (teraz0.has(fokus)) teraz0.delete(fokus); else teraz0.add(fokus);
      zaznaczone = teraz0; if (t === 0 && reka) reka.zaznacz([...teraz0]);
      odswiezKarty(); return true;
    }
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault(); e.stopPropagation();
      const q = wyswietlane.get(fokus), b = scena.getBoundingClientRect(), s = skalaSceny(b);
      if (q) P.menu(menuRzeczy(fokus), { x: b.left + s * (q.x + Math.min(q.w / 2, 40)), y: b.top + s * (q.y + Math.min(q.h / 2, 30)) });
      return true;
    }
    return false;
  }
  // klawisz menu: keydown już otworzył menu rzeczy; zdarzenie contextmenu z klawiatury (bez współrzędnych) nie otwiera drugiego
  scena.addEventListener('contextmenu', (e) => { if (fokusKlaw && !e.clientX && !e.clientY) { e.preventDefault(); e.stopPropagation(); } }, true);

  // --- „?”: element pod kursorem mówi, czym jest i jakim gestem się go rusza ----------------------------------------
  function ustawPomoc(on) {
    pomoc = !!on;
    root.classList.toggle('pomoc', pomoc);
    guzikPomoc.setAttribute('aria-pressed', String(pomoc));
    if (!pomoc) pomocEl.hidden = true;
    else { pomocEl.hidden = false; pomocEl.textContent = t_('Tryb „?”: najedź na cokolwiek w Przestrzeni albo w jej pasku. Esc albo „?” wyłącza.'); Object.assign(pomocEl.style, { left: '12px', top: '12px' }); }
  }
  function opisPod(e) {
    const tg = e.target;
    const d = tg && tg.closest && tg.closest('[data-pomoc]');
    if (d) return d.dataset.pomoc;
    if (tg.closest('.prz-u')) return t_('Ustalenia do Twojej decyzji: liczba w kółku. Pomarańcz zwykle, czerwień, gdy któreś jest wysokie. Podpowiedź mówi też, ile już zdecydowanych.');
    if (tg.closest('.prz-nowe')) return t_('Kropka w barwie ręki: w tym projekcie coś przybyło od Twojej ostatniej wizyty.');
    if (tg.closest('.prz-zagraj')) return t_('Zagraj: klik gra w oknie Jaskini, Shift w nowym oknie obok, Ctrl w karcie przeglądarki. Przekreślone: link nie odpowiada.');
    if (tg.closest('.prz-rama')) return t_('Rodzina (stan stały): złap za nazwę, żeby nieść całą rodzinę. Prawy klik: zaznacz ją, przybliż, wróć pod regułę.');
    if (tg.closest('.prz-dz')) return tg.closest('.prz-dz.drobne') ? t_('Dzielnica drobnych: rzeczy za małe na tekst w tym oknie. Klik przybliża, drugi klik wraca.') : t_('Rodzina (stan ciekły): złap za nazwę i przenieś ją całą; na środek innej rodziny: zamiana, na brzeg: obok. Klik zaznacza jej projekty, prawy klik: menu.');
    const p = lokalnie(e);
    if (liniaPod && t >= progReki()) return liniaPod.length > 1 ? t_('Róg kafla: ciągnij, żeby zmienić szerokość i wysokość naraz; sąsiedzi rosną i maleją razem, kolejność zostaje.') : t_('Linia mozaiki: ciągnij, żeby przesunąć granicę; sąsiedzi rosną i maleją razem, kolejność zostaje.');
    const id = t === 0 && reka ? reka.rzeczPod(p.x, p.y) : rzeczPod(p);
    if (id != null) {
      const r = poId.get(id), nazwa = r ? r.nazwa : '';
      if (t === 0 && reka && /resize/.test(String(reka.kursor(p.x, p.y) || ''))) return t_('Krawędź rzeczy „{0}”: ciągnij, żeby zmienić rozmiar (każdy bok i róg). Rozmiar z ręki zostaje, aż wybierzesz „Rozmiar znów z miary”.', nazwa);
      return t_('Rzecz „{0}”: klik zaznacza i prowadzi Kartę, ciągnięcie niesie, dwuklik otwiera kartę na 90%, prawy klik menu. Barwa: życie, kółko: ustalenia, ▶: da się zagrać.', nazwa) +
        (t >= progReki() ? ' ' + t_('W mozaice: upuść na środek innej, żeby się zamienić, na brzeg, żeby wstawić obok.') : ' ' + (stykT() ? t_('W stanie stałym: kładziesz ją, gdzie chcesz; karta, na którą ją położysz, odsuwa się na wolne miejsce (przełącznik w pasku).') : t_('W stanie stałym: kładziesz ją, gdzie chcesz; karty mogą na siebie nachodzić (przełącznik w pasku).')));
    }
    if (scena.contains(tg)) return t < 0.5 ? t_('Puste miejsce: środkowy przycisk przesuwa widok, kółko przybliża, lewy ciągnięty zaznacza ramką, prawy klik: pokaż wszystko i układy. Home: wszystko w oknie.') : t_('Puste miejsce w mozaice: prawy klik daje Pokaż wszystko, Nadmuchaj od nowa, Ułóż od nowa. Kółko przybliża jak lupa, Home wraca.');
    return null;
  }
  function pomocRuch(e) {
    if (!pomoc) return;
    const tx = opisPod(e);
    if (!tx) return;
    if (pomocEl.textContent !== tx) pomocEl.textContent = tx;
    const b = root.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const w = Math.min(340, b.width - 16);
    pomocEl.style.maxWidth = w + 'px';
    pomocEl.style.left = Math.max(8, Math.min(b.width - w - 8, x + 16)) + 'px';
    pomocEl.style.top = (y + 22 + 90 > b.height ? Math.max(8, y - 100) : y + 22) + 'px';
    pomocEl.hidden = false;
  }
  root.addEventListener('pointermove', pomocRuch, true);
  pasek.addEventListener('pointermove', pomocRuch, true);
  // Ctrl+Z po przeładowaniu: gdy powłoka nie ma już czego cofnąć (jej historia żyje w karcie), a ręka była tu, cofa się
  // wersja widoku w domu (stan.cofnijWersje: przodek niewysłanej zmiany albo poprzednia wersja zapisana). Tylko właściciel.
  function cofnijPoPrzeladowaniu(e) {
    if (!((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z'))) return;
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ''))) return;
    if (!nad && !root.contains(document.activeElement)) return;
    if (P.mozeCofnac && P.mozeCofnac()) return; // powłoka cofa swoje (także kroki tej sesji Przestrzeni)
    if (!zapis.cofnijWersje) return;
    e.preventDefault(); e.stopPropagation(); cofnijZDomu();
  }
  // to samo z guzika i z Ctrl+Z powłoki, gdy jej ostatni krok sprzed przeładowania był tutaj (50-shell.js: cofnijNaStarcie); oddaje wynik domu
  function cofnijZDomu() {
    return zapis.cofnijWersje().then((w) => {
      if (!w || !w.ok) { if (P.powiedz) P.powiedz(w && w.powod === 'gosc' ? t_('Gość nie cofa wersji domu.') : w && w.powod === 'pusto' ? t_('Nie ma wcześniejszego zapisu układu w tej przeglądarce') : t_('Nie ma wcześniejszej wersji układu do cofnięcia.')); return w; }
      // wersja sprzed pierwszego zapisu nie ma reguły: wraca ta sama reguła wyjściowa co przy otwarciu karty (inaczej na ekranie zostawała reguła z cofniętych ruchów)
      regula = zapis.obraz().regula || { v: 1, miara: regula.miara || 'a28', grupuj: 'rodzina', z: 'miejsca' };
      odswiezDane(); przeliczStaly(); przeliczCiekly(); budujReke(); plynWszystko(); zapamietajOdcisk(); popros(); rysujPasek();
      if (P.powiedz) P.powiedz(zapis.zdanieCofniecia ? zapis.zdanieCofniecia(w, t_) : t_('Cofnięte: poprzednia wersja układu (z domu)'));
      return w;
    }).catch(() => null);
  }
  window.addEventListener('keydown', cofnijPoPrzeladowaniu, true);
  const utrata = () => { if (mGest) { if (mGest.rodzaj === 'linia') { regula = mGest.r0; przeliczCiekly(); } anulujGest(); } };
  window.addEventListener('blur', utrata);

  // --- ramki z jego ręki (ukladanie.mjs): leżą pod kaflami, należy do nich to, co w nich leży --------------------------
  const TONY_RAMEK = [['szara', 'var(--ink-soft, #8b8f98)'], ['bursztyn', '#d9992e'], ['zieleń', '#47a06a'], ['morska', '#3394ad'], ['róż', '#c45f86']];
  const ramyEl = new Map(); let ramaGest = null, ramaWybrana = null, prawy = null, poRamce = -1e9;
  const gumka = h('div', { class: 'prz-mr-nowa', hidden: true, 'aria-hidden': 'true' }); scena.append(gumka);
  const prostRamy = (g) => { const R = ramaGest && ramaGest.id === g.id && ramaGest.teraz ? ramaGest.teraz : g.rama; return g.zwinieta ? { x: R.x, y: R.y, w: R.w, h: U.NAGLOWEK } : R; };
  const swiat = (p) => ({ x: reka.kam.x + p.x / reka.kam.k, y: reka.kam.y + p.y / reka.kam.k });
  const prostStaly = () => new Map([...stalyBaza.prostokaty]);
  const czlonkowie = () => U.czlonkowieRam(ramy(), prostStaly());
  function schowane() { const w = new Set(); if (P.telefon || !stalyBaza) return w; for (const g of ramy()) if (g.zwinieta) for (const id of g.czlonkowie || []) w.add(id); return w; }
  const ramaPod = (p) => { if (t !== 0 || !reka) return null; const q = swiat(p); return ramy().map((g) => [g, prostRamy(g)]).filter(([, r]) => zawiera(r, q)).sort((a, b) => a[1].w * a[1].h - b[1].w * b[1].h).map(([g]) => g)[0] || null; };
  const zapisRamy = (g, zm = {}) => { const { znak: _z, id, ...reszta } = g; return { co: 'poloz', rodzaj: 'grupa/1', znak: id, cechy: { ...reszta, czlonkowie: reszta.czlonkowie || [], zwinieta: !!reszta.zwinieta, ...zm, znak: id } }; };
  const zapisMiejsca = (id, r) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: r.x + r.w / 2, y: r.y + r.h / 2, szer: Math.round(r.w), wys: Math.round(r.h), zrodlo: 'reka' } });
  const nazwaRamy = (g) => (g && g.nazwa) || t_('Ramka');
  // rogi wybranej ramki leżą nad kaflami: w gęstym pulpicie sąsiad przykrywał róg i nie było za co złapać
  const rogi = h('div', { class: 'prz-mr-rogi', hidden: true }, ...['nw', 'ne', 'sw', 'se'].map((r) => h('i', { class: 'prz-mr-r ' + r, 'data-rog': r }))); warstwaKart.after(rogi);
  function rysujRogi() {
    const g = ramaWybrana && t === 0 && reka && ramy().find((x) => x.id === ramaWybrana); rogi.hidden = !g || !!g.zwinieta; if (rogi.hidden) return;
    const R = prostRamy(g), K = reka.kam; rogi.dataset.id = g.id; Object.assign(rogi.style, { transform: `translate(${Math.round((R.x - K.x) * K.k)}px, ${Math.round((R.y - K.y) * K.k)}px)`, width: Math.round(R.w * K.k) + 'px', height: Math.round(R.h * K.k) + 'px' });
  }
  function rysujRamy() {
    rysujRogi();
    const lista = t < 0.995 && reka ? ramy() : [], cz = lista.length ? czlonkowie() : new Map(), jest = new Set();
    for (const g of lista) {
      jest.add(g.id); let e = ramyEl.get(g.id);
      if (!e) {
        const nazwa = h('span', { class: 'prz-mr-n' }), ile = h('span', { class: 'prz-mr-i' });
        const zwin = h('button', { class: 'prz-mr-z', type: 'button', onclick: () => zwinRame(g.id) });
        e = { el: h('div', { class: 'prz-mr', 'data-id': g.id }, h('div', { class: 'prz-mr-g' }, nazwa, ile, zwin), ...['nw', 'ne', 'sw', 'se'].map((r) => h('i', { class: 'prz-mr-r ' + r, 'data-rog': r }))), nazwa, ile, zwin, kl: '' };
        warstwaRam.append(e.el); ramyEl.set(g.id, e);
      }
      const R = prostRamy(g), K = reka.kam, x = (R.x - K.x) * K.k, y = (R.y - K.y) * K.k, w = R.w * K.k, hh = R.h * K.k, n = g.zwinieta ? (g.czlonkowie || []).length : (cz.get(g.id) || []).length;
      const kl = [x, y, w, hh, n, g.nazwa, g.ton || 0, !!g.zwinieta, ramaWybrana === g.id, t].join();
      if (kl === e.kl) continue; e.kl = kl;
      Object.assign(e.el.style, { transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)`, width: Math.round(w) + 'px', height: Math.round(Math.max(24, hh)) + 'px', opacity: String(tnij(1 - 2 * t, 0, 1)) });
      e.el.style.setProperty('--ton', (TONY_RAMEK[g.ton || 0] || TONY_RAMEK[0])[1]); e.el.style.setProperty('--nag', tnij(U.NAGLOWEK * K.k, 24, 40) + 'px');
      e.el.classList.toggle('zw', !!g.zwinieta); e.el.classList.toggle('wyb', ramaWybrana === g.id);
      if (!e.pole) e.nazwa.textContent = nazwaRamy(g); e.ile.textContent = String(n);
      e.zwin.textContent = g.zwinieta ? '▸' : '▾'; e.zwin.title = g.zwinieta ? t_('Rozwiń ramkę') : t_('Zwiń ramkę do paska'); e.zwin.setAttribute('aria-label', e.zwin.title);
    }
    for (const [id, e] of ramyEl) if (!jest.has(id)) { e.el.remove(); ramyEl.delete(id); }
  }
  function nowaRama(rama, { nazywaj = true, etykieta = null } = {}) {
    const id = 'ramka-' + nowyKlucz().slice(2), g = { id, rama: { x: Math.round(rama.x), y: Math.round(rama.y), w: Math.round(Math.max(U.MIN_RAMKI.w, rama.w)), h: Math.round(Math.max(U.MIN_RAMKI.h, rama.h)) }, czlonkowie: [] };
    g.czlonkowie = U.czlonkowieRam([g], prostStaly()).get(id);
    ramaWybrana = id; zastosujZmiany([zapisRamy(g)], etykieta || t_('nowa ramka'));
    const K = reka.kam; if (g.rama.y < K.y || g.rama.x < K.x) kameraDo({ k: K.k, x: Math.min(K.x, g.rama.x - 6 / K.k), y: Math.min(K.y, g.rama.y - 6 / K.k) }, 260); // pasek z nazwą ma być widać: widok odsuwa się, kafle stoją
    if (nazywaj) requestAnimationFrame(() => requestAnimationFrame(() => nazwijRame(id)));
    return id;
  }
  function ramkaZZaznaczonych() {
    const ids = zaznaczenie(), rs = ids.map((i) => staly.prostokaty.get(i)).filter(Boolean); if (t !== 0 || P.telefon || !rs.length) return false;
    const rama = U.ramkaWokol(rs), obcy = [...staly.prostokaty].filter(([i, r]) => !ids.includes(i) && U.srodekW(r, rama)).map(([i]) => (poId.get(i) || {}).nazwa || i);
    nowaRama(rama); if (obcy.length) powiedzWOknie(t_('W ramce leży też: {0}. Wyciągnij, a przestanie do niej należeć.', obcy.slice(0, 3).join(', ')), 8000);
    return true;
  }
  function zmienRame(id, zm, etykieta) { const g = ramy().find((x) => x.id === id); if (g) zastosujZmiany([zapisRamy(g, zm)], etykieta); }
  function zwinRame(id) {
    const g = ramy().find((x) => x.id === id); if (!g || podglad) return; const zw = !g.zwinieta, ids = zw ? czlonkowie().get(id) || [] : g.czlonkowie || [];
    if (zw) { ustawZaznaczone([]); }
    zastosujZmiany([zapisRamy(g, { zwinieta: zw, czlonkowie: ids })], zw ? t_('zwinięta ramka') : t_('rozwinięta ramka'));
  }
  function rozwiazRame(id) {
    const g = ramy().find((x) => x.id === id); if (!g) return; ramaWybrana = null;
    zastosujZmiany([{ co: 'odloz', rodzaj: 'grupa/1', znak: id }], t_('rozwiązana ramka')); powiedzWOknie(t_('Ramka „{0}” rozwiązana; kafle zostały, gdzie były. Ctrl+Z oddaje.', nazwaRamy(g)));
  }
  function nazwijRame(id) {
    const e = ramyEl.get(id), g = ramy().find((x) => x.id === id); if (!e || !g || e.pole) return;
    const pole = h('input', { class: 'prz-mr-p', type: 'text', maxlength: '60', value: g.nazwa || '', placeholder: t_('Nazwa ramki'), 'aria-label': t_('Nazwa ramki') });
    e.pole = pole; e.nazwa.replaceChildren(pole); pole.focus(); pole.select();
    const koniec = (zapisz) => {
      if (e.pole !== pole) return; e.pole = null; const v = pole.value.trim(); e.nazwa.textContent = v || t_('Ramka'); e.kl = '';
      ostatniaMysz = performance.now(); if (!document.activeElement || document.activeElement === document.body || document.activeElement === pole) scena.focus({ preventScroll: true });
      if (zapisz && v !== (g.nazwa || '')) zmienRame(id, { nazwa: v }, t_('nazwa ramki')); popros();
    };
    pole.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.isComposing) return; if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); koniec(ev.key === 'Enter'); } });
    pole.addEventListener('blur', () => koniec(true));
    for (const n of ['pointerdown', 'dblclick']) pole.addEventListener(n, (ev) => ev.stopPropagation());
  }
  function dopasujRame(id) { const g = ramy().find((x) => x.id === id), ids = g && (czlonkowie().get(id) || []); if (!g) return; const rs = ids.map((i) => stalyBaza.prostokaty.get(i)).filter(Boolean); if (!rs.length) { powiedzWOknie(t_('W tej ramce nic nie leży.')); return; } zastosujZmiany([zapisRamy(g, { rama: U.ramkaWokol(rs) })], t_('ramka dopasowana')); }
  function menuRamy(id) {
    const g = ramy().find((x) => x.id === id); if (!g) return menuPustego(); ramaWybrana = id; popros(); const ids = g.zwinieta ? g.czlonkowie || [] : czlonkowie().get(id) || [];
    return [
      { head: nazwaRamy(g) + (ids.length ? ' · ' + ids.length : '') },
      { label: t_('Zmień nazwę'), hint: 'F2', icon: 'pencil', act: () => nazwijRame(id) },
      P.podmenu ? { label: t_('Kolor ramki'), icon: 'eye', sub: (b) => P.podmenu(b, TONY_RAMEK.map(([n, c], i) => ({ label: t_(n), probka: c, checked: (g.ton || 0) === i, act: () => zmienRame(id, { ton: i }, t_('kolor ramki')) }))) } : null,
      { label: g.zwinieta ? t_('Rozwiń') : t_('Zwiń do paska'), desc: g.zwinieta ? null : t_('zostaje sama nazwa i liczba; klik rozwija'), act: () => zwinRame(id) },
      !g.zwinieta && ids.length ? { label: t_('Zaznacz wszystko w ramce'), act: () => ustawZaznaczone(ids) } : null,
      !g.zwinieta && ids.length ? { label: t_('Dopasuj ramkę do zawartości'), act: () => dopasujRame(id) } : null,
      { label: t_('Rozwiąż ramkę'), hint: 'Delete', desc: t_('kafle zostają, gdzie są'), icon: 'trash', act: () => rozwiazRame(id) },
      { sep: true },
      !g.zwinieta ? { label: t_('Karteczka'), desc: t_('piszesz od razu tutaj'), icon: 'pencil', act: () => nowaKarteczka(punktMenu) } : null,
      !g.zwinieta && P.wybierzDoPolozenia ? { label: t_('Połóż tu…'), icon: 'plus', act: () => P.wybierzDoPolozenia(punktMenu, (w) => poloz(w, punktMenu), { zdjete: zdjeteProjekty(), oddaj: (i) => oddaj([i], punktMenu), karteczka: () => nowaKarteczka(punktMenu), teczka: () => nowaTeczka([], punktMenu) }) } : null,
    ].filter(Boolean);
  }
  // chwyt za nazwę niesie ramkę z tym, co w niej leży; róg zmienia jej wielkość; jeden krok cofania
  function ramaDol(e) {
    if (t !== 0 || tAnim || podglad || e.pointerType === 'touch' && !e.isPrimary) return false;
    const rog = e.target.closest('.prz-mr-r'), nag = e.target.closest('.prz-mr-g'); if (!rog && !nag) return false;
    if (e.target.closest('button, input') || !(rog || nag).parentElement.dataset.id) return false;
    const id = (rog || nag).parentElement.dataset.id, g = ramy().find((x) => x.id === id); if (!g) return false;
    if (e.button !== 0) return false;
    e.stopPropagation(); e.preventDefault(); scena.focus({ preventScroll: true }); ostatniaMysz = performance.now();
    const ids = g.zwinieta ? g.czlonkowie || [] : czlonkowie().get(id) || [], p = lokalnie(e);
    ramaGest = { id, pid: e.pointerId, rog: rog ? rog.dataset.rog : null, start: p, ids, r0: { ...g.rama }, teraz: null, p0: new Map(ids.map((i) => [i, stalyBaza.prostokaty.get(i)]).filter(([, r]) => r).map(([i, r]) => [i, { ...r }])), el: nag || rog };
    ramaWybrana = id; ustawZaznaczone([]); try { ramaGest.el.setPointerCapture(e.pointerId); } catch { /* wskaźnik mógł zniknąć */ } popros(); return true;
  }
  function ramaRuch(e) {
    const G = ramaGest; if (!G || e.pointerId !== G.pid) return false; e.stopPropagation(); const p = lokalnie(e), dx = (p.x - G.start.x) / reka.kam.k, dy = (p.y - G.start.y) / reka.kam.k;
    if (!G.teraz && Math.hypot(p.x - G.start.x, p.y - G.start.y) < 7) return true; if (!G.teraz) P.busy(true);
    if (!G.rog) {
      G.teraz = { ...G.r0, x: G.r0.x + dx, y: G.r0.y + dy }; G.d = { dx, dy };
      for (const [i, r] of G.p0) { const q = reka.rzeczy.get(i); if (q) { q.x = r.x + dx; q.y = r.y + dy; plyna.delete(i); } }
    } else {
      const R = G.r0; let { x, y, w, h: hh } = R; const c = G.rog;
      if (c.includes('e')) w = Math.max(U.MIN_RAMKI.w, R.w + dx); if (c.includes('w')) { w = Math.max(U.MIN_RAMKI.w, R.w - dx); x = R.x + R.w - w; }
      if (c.includes('s')) hh = Math.max(U.MIN_RAMKI.h, R.h + dy); if (c.includes('n')) { hh = Math.max(U.MIN_RAMKI.h, R.h - dy); y = R.y + R.h - hh; }
      G.teraz = { x, y, w, h: hh };
    }
    popros(); return true;
  }
  function ramaGora(e) {
    const G = ramaGest; if (!G || e.pointerId !== G.pid) return false; e.stopPropagation(); ramaGest = null; P.busy(false); setTimeout(poGescie, 0);
    const g = ramy().find((x) => x.id === G.id); if (!g) return true;
    if (!G.teraz) { if (g.zwinieta && !G.rog) zwinRame(g.id); popros(); return true; }
    const R = { x: Math.round(G.teraz.x), y: Math.round(G.teraz.y), w: Math.round(G.teraz.w), h: Math.round(G.teraz.h) };
    const zm = [zapisRamy(g, { rama: R })];
    if (!G.rog) for (const [i, r] of G.p0) zm.push(zapisMiejsca(i, { ...r, x: r.x + G.d.dx, y: r.y + G.d.dy }));
    zastosujZmiany(zm, G.rog ? t_('wielkość ramki') : t_('ramka przesunięta')); return true;
  }
  function ramaPorzuc() { if (!ramaGest) return false; const G = ramaGest; ramaGest = null; P.busy(false); if (G.teraz) { przekazStanDoReki(); plynWszystko(); } popros(); setTimeout(poGescie, 0); return true; }
  // prawym po pustym rozciąga pustą ramkę
  root.addEventListener('pointerdown', (e) => {
    if (ramaDol(e)) return;
    if (ramaWybrana && !e.target.closest('.prz-mr, .prz-mr-rogi') && e.button === 0) { ramaWybrana = null; popros(); }
    if (e.button !== 2 || e.pointerType !== 'mouse' || t !== 0 || tAnim || podglad || P.telefon || !scena.contains(e.target) || e.target.closest('.prz-k, .prz-mr-g, a, button, input')) return;
    const p = lokalnie(e); if (reka.rzeczPod(p.x, p.y) != null) return;
    prawy = { pid: e.pointerId, p, teraz: null, menu: false };
    try { scena.setPointerCapture(e.pointerId); } catch { /* bez przechwytu */ }
  }, true);
  root.addEventListener('pointermove', (e) => {
    if (ramaRuch(e)) return; if (!prawy || e.pointerId !== prawy.pid) return;
    if (!(e.buttons & 2)) { prawy = null; gumka.hidden = true; return; }
    const p = lokalnie(e); if (!prawy.teraz && Math.hypot(p.x - prawy.p.x, p.y - prawy.p.y) < 7) return; prawy.teraz = p;
    Object.assign(gumka.style, { transform: `translate(${Math.min(p.x, prawy.p.x)}px, ${Math.min(p.y, prawy.p.y)}px)`, width: Math.abs(p.x - prawy.p.x) + 'px', height: Math.abs(p.y - prawy.p.y) + 'px' }); gumka.hidden = false;
  }, true);
  root.addEventListener('pointerup', (e) => {
    if (ramaGora(e)) return; if (!prawy || e.pointerId !== prawy.pid) return; const q = prawy; prawy = null; gumka.hidden = true;
    if (q.teraz) { poRamce = performance.now(); if (P.zamknijMenu) P.zamknijMenu(); const a = swiat({ x: Math.min(q.p.x, q.teraz.x), y: Math.min(q.p.y, q.teraz.y) }); nowaRama({ x: a.x, y: a.y, w: Math.abs(q.teraz.x - q.p.x) / reka.kam.k, h: Math.abs(q.teraz.y - q.p.y) / reka.kam.k }); }
    else if (q.menu) menuPod(e);
  }, true);
  root.addEventListener('pointercancel', () => { ramaPorzuc(); prawy = null; gumka.hidden = true; }, true);

  // --- menu ------------------------------------------------------------------------------------------------------
  function zastosujZmiany(zmiany, etykieta) { if (zmiany.length) zapis.aktReki(zmiany); poZmianieUkladu(etykieta); }
  // Słowo prosto z serca: zaznaczenie liczy się tak samo w obu stanach (t = 0: prawdą jest silnik ręki).
  const zaznaczenie = () => (t === 0 && reka ? reka.stan().zaznaczone : [...zaznaczone]);
  function pozycjaSlowa(ids0, rodzaj) {
    const ids = ids0.filter((id) => !jestPolozona(id)); if (ids0.length && !ids.length) return null; // skrót i karteczka nie są rzeczą, przy której leży rozmowa
    if (!P.slowo || (!ids.length && rodzaj !== 'zaznaczone')) return null;
    const powod = P.slowoMozna ? P.slowoMozna(ids) : null; // zdanie, gdy się nie da: pozycja jest wtedy szara i mówi dlaczego
    // puste miejsce bez zaznaczenia: słowo o tym widoku (R2, 15 XII: Muse nie znalazł tu słowa)
    const label = !ids.length ? t_('Powiedz agentom o tym widoku') : rodzaj === 'rodzina' ? t_('Powiedz agentom o rodzinie ({0})', ids.length) : rodzaj === 'zaznaczone' ? t_('Powiedz agentom o zaznaczonych ({0})', ids.length) : t_('Powiedz agentom o tym');
    return { label, desc: powod || (P.slowoOpis ? P.slowoOpis() : t_('agenci dostaną je razem z tym, na co teraz patrzysz')), icon: 'flag', disabled: !!powod, act: () => P.slowo(ids, rodzaj, punktMenu) };
  }
  // Po wielu przestawieniach kafel ma pole miejsca, na które go puszczono, a nie swojej ważności (model.mjs, wstawLisc). Droga powrotna, która
  // nie burzy tego, co ułożył: wielkości z miary, sąsiedzi zostają. W stanie ciekłym kafle wypełniają okno, więc musi stać też w menu kafla.
  function pozycjaMiary() {
    const R = M.bezPoprawek(regula), { wagi, ...teraz } = regula || {};
    if (JSON.stringify(R) === JSON.stringify(wagi && Object.keys(wagi).length ? { ...teraz, wagi } : teraz)) return null;
    return { label: t_('Wszystkie wielkości z miary'), desc: t_('większe znowu znaczy ważniejsze; kafle zostają przy swoich sąsiadach, Ctrl+Z oddaje'), act: () => { regula = R; przeliczCiekly(); poZmianieUkladu(t_('wielkości z miary'), { reguleJuzMam: true }); } };
  }
  // Skład kafli (regula.sklad): jedna reguła dla całego widoku, w tym samym zapisie i cofaniu co układ. {część: 'zawsze' | 'nigdy' | inne = gdy się zmieści};
  // `odNowa`: reszta wraca do „gdy się zmieści” (gotowe składy z panelu).
  function ustawSklad(zmiana, etykieta, { odNowa = false } = {}) {
    const { sklad, ...R } = regula || {}, sk = odNowa ? {} : { ...(sklad || {}) };
    for (const [k, v] of Object.entries(zmiana || {})) if (v === 'zawsze' || v === 'nigdy') sk[k] = v; else delete sk[k];
    regula = Object.keys(sk).length ? { ...R, sklad: sk } : R;
    poZmianieUkladu(etykieta, { reguleJuzMam: true });
  }
  // Przełączniki wyglądu i ręki, które należą do układu (jadą z nim, zapisują się i cofają razem z nim): ramki rodzin, kafle pełną barwą, przyciąganie.
  const PRZELACZNIKI = [['ramki', 'Ramki rodzin', 'nazwa rodziny nad jej kartami; za nazwę niesie się całą rodzinę', (R) => R.ramki !== false, (v) => (v ? undefined : false)],
    ['twarz', 'Kafle pełną barwą', 'luźna karta wygląda jak kafel w mozaice; bez tego jest biała, a barwa życia zostaje w pasku', (R) => R.twarz === 'kafel', (v) => (v ? 'kafel' : undefined)],
    ['przyciaganie', 'Przyciąganie', 'krawędź i środek niesionej karty dosuwają się do sąsiadów; z Ctrl przy ruchu na chwilę nie', (R) => R.przyciaganie !== false, (v) => (v ? undefined : false)],
    ['styk', 'Sąsiad ustępuje', 'karta położona na innej odsuwa ją na wolne miejsce; bez tego leżą jedna na drugiej, mniejsza na wierzchu', () => stykT(), (v) => v]];
  function ustawRegule(klucz, v) {
    const p = PRZELACZNIKI.find((x) => x[0] === klucz); if (!p) return; const { [klucz]: _stare, ...R } = regula || {}, w = p[4](v); regula = w === undefined ? R : { ...R, [klucz]: w };
    if (reka) Object.assign(reka.u, nastawyReki()); poZmianieUkladu(t_(v ? '{0}: tak' : '{0}: nie', t_(p[1]).toLowerCase()), { reguleJuzMam: true });
  }
  // Tło należy do układu, więc idzie do reguły; kilka prób pod rząd to jeden krok cofania
  function ustawTlo(w, { dalej = false } = {}) { const { tlo: _t, ...R } = regula || {}, c = czysteTlo(w); regula = c ? { ...R, tlo: c } : R; poZmianieUkladu(t_('tło'), { reguleJuzMam: true, dolacz: dalej }); }
  const pozycjaTla = () => ({ label: t_('Tło…'), desc: t_('barwa, widok za oknem albo Twój obrazek; każdy układ ma swoje'), icon: 'eye', act: () => P.menu([{ head: t_('Tło tego układu') }, { wezel: tlo.wybierak({ mam: () => regula && regula.tlo, wez: ustawTlo }) }], punktMenu, () => tlo.pokaz(regula && regula.tlo)) });
  const wezSamWzor = (k) => wezUklad(zWzoru(k), null, t_('układ: {0}', t_(WZORY.find((x) => x[0] === k)[1])));
  const pozycjeUkladu = () => (pasU ? [{ label: t_('Układy…'), hint: 'U', icon: 'layers', desc: t_('Twoje ułożenia Startu i gotowe wzory, każdy z obrazkiem'), act: () => pasU.otworz() }]
    : P.podmenu ? [{ label: t_('Ułóż według wzoru…'), icon: 'layers', desc: t_('ikony, teczki, siatka, mozaika; jedno Ctrl+Z oddaje'), sub: (b) => P.podmenu(b, [{ head: t_('Gotowe wzory') }, ...WZORY.filter(([k]) => k !== 'pusty').map(([k, n, o]) => ({ label: t_(n), desc: t_(o), act: () => wezSamWzor(k) }))]) }] : []);
  const pozycjePrzelacznikow = () => PRZELACZNIKI.map(([k, n, d, jest]) => ({ label: t_(n), desc: t_(d), checked: jest(regula || {}), act: () => ustawRegule(k, !jest(regula || {})) }));
  const odswiezDane = () => { wczytajDane(); for (const [id, k] of karty) { const r = poId.get(id); if (r) { k.r = r; wypelnij(k); } } };
  // Rodzina z ręki: zaznaczone rzeczy idą do rodziny `klucz` (jego nowej albo jednej z tych, które są); null = każda wraca do swojej z danych.
  // Działa w obu stanach naraz, a w mozaice rusza się tylko to, co zmieniło rodzinę.
  function dajRodzine(ids, klucz, etykieta, nazwa = null) {
    regula = zRodzinami(new Map(ids.map((id) => [id, klucz])), klucz, nazwa);
    odswiezDane(); przeliczStaly(); przeliczCiekly();
    poZmianieUkladu(etykieta, { reguleJuzMam: true });
  }
  // reguła po zmianie rodzin: id -> klucz ('' = poza rodzinami, null = z powrotem do swojej z danych)
  function zRodzinami(zmiany, klucz = null, nazwa = null, stoja = false) { // stoja: na planszy każdy stoi już tam, gdzie ma stać
    const cel = (id) => (zmiany.get(id) === null ? zDanych.rzeczy.get(id) || '' : zmiany.get(id)), R = { ...(regula.rodziny || {}) }, N = { ...(regula.nazwy || {}) }, ruszone = [...zmiany.keys()].filter((id) => poId.has(id) && (poId.get(id).rodzina || '') !== cel(id));
    for (const id of zmiany.keys()) if (cel(id) === (zDanych.rzeczy.get(id) || '')) delete R[id]; else R[id] = cel(id);
    if (nazwa !== null) { if (nazwa) N[klucz] = nazwa; else delete N[klucz]; }
    for (const k of Object.keys(N)) if (/^moja:/.test(k) && !Object.values(R).includes(k)) delete N[k]; // rodziny, z której wszyscy wyszli, już nie ma
    const { rodziny: _r, nazwy: _n, ...reszta } = regula;
    const nowaR = { ...reszta, ...(Object.keys(R).length ? { rodziny: R } : {}), ...(Object.keys(N).length ? { nazwy: N } : {}) };
    return stoja ? nowaR : M.wyjmijZDrzew(nowaR, ruszone, t >= 0.5 ? kont() : null); // w mozaice rusza się tylko to, czego dotknęła ręka
  }
  const nazwaRodziny = (k) => nazwyRodzin.get(k) || k || t_('Bez rodziny');
  const nowaRodzina = (ids) => P.nazwij(t_('Nazwa nowej rodziny'), '', (n) => { if (n) dajRodzine(ids, 'moja:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t_('nowa rodzina: {0}', n), n); }, punktMenu);
  function pozycjaRodziny(ids) {
    if (!P.podmenu || !P.nazwij) return null;
    const jest = new Set(ids.map((i) => (poId.get(i) || {}).rodzina || '')), jedna = jest.size === 1 ? [...jest][0] : null, wyjete = ids.filter((i) => ((poId.get(i) || {}).rodzina || '') !== (zDanych.rzeczy.get(i) || ''));
    const klucze = [...new Set(rzeczy.map((r) => r.rodzina || ''))].sort((a, b) => (!a) - (!b) || nazwaRodziny(a).localeCompare(nazwaRodziny(b), 'pl'));
    return { label: ids.length > 1 ? t_('Rodzina zaznaczonych ({0})', ids.length) : t_('Rodzina: {0}', nazwaRodziny(jedna)), icon: 'frame', sub: (b) => P.podmenu(b, [
      { head: ids.length > 1 ? t_('Zaznaczone idą do rodziny') : t_('Ten projekt idzie do rodziny') },
      { label: t_('Nowa rodzina…'), desc: ids.length > 1 ? t_('z tych {0}; nazwę dajesz Ty', ids.length) : t_('nazwę dajesz Ty'), icon: 'plus', act: () => nowaRodzina(ids) },
      { sep: true }, ...klucze.map((k) => ({ label: nazwaRodziny(k), checked: k === jedna, act: () => { if (k !== jedna) dajRodzine(ids, k, t_('zmiana rodziny na: {0}', nazwaRodziny(k))); } })),
      ...(wyjete.length ? [{ sep: true }, { label: wyjete.length === 1 ? t_('Wróć do swojej: {0}', zDanych.rodziny.get(zDanych.rzeczy.get(wyjete[0])) || t_('Bez rodziny')) : t_('Wróć do swoich rodzin'), icon: 'reset', act: () => dajRodzine(wyjete, null, t_('do swojej rodziny')) }] : []),
    ]) };
  }
  // na którą część kafla wskazuje ręka: prawy klik na niej daje jej trzy wybory, jak na Ścianie
  const CZESCI_KAFLA = [['.prz-zagraj', 'granie'], ['.prz-u', 'ustalenia'], ['.prz-obraz', 'obraz'], ['.prz-znak', 'znak'], ['.prz-zy', 'zycie'], ['.prz-op', 'opis'], ['.prz-wk', 'wykres'],
    ['.prz-os', 'ostatni'], ['.prz-kk', 'krok'], ['.prz-pr', 'pr'], ['.prz-cz', 'czeka'], ['.prz-cy', 'cytat']];
  function czescPod(x, y) {
    const el = document.elementsFromPoint(x, y).find((e) => scena.contains(e) && e.closest('.prz-k'));
    return el ? (CZESCI_KAFLA.find(([s]) => el.closest(s)) || [])[1] || null : null;
  }
  // Większy i mniejszy bez szukania linii: w mozaice rośnie waga rzeczy, na pulpicie i w stanie stałym sama karta, od środka
  function zmienWielkosc(ids, kier) {
    const f = kier > 0 ? 1.45 : 1 / 1.45, et = kier > 0 ? t_('większy') : t_('mniejszy');
    if (t >= 0.5) {
      const W0 = { ...(regula.wagi || {}) }, po = { ...W0 }, L = M.liczby(regula); let ruszyl = false; for (const id of ids) { const a = ok(W0[id]) ? W0[id] : 1, b = tnij(a * f, L.wagaMin, L.wagaMax); if (Math.abs(b - a) > 1e-9) { po[id] = b; ruszyl = true; } }
      if (!ruszyl) { powiedzWOknie(kier > 0 ? t_('Większy już nie będzie.') : t_('Mniejszy już nie będzie.')); return; }
      regula = { ...regula, z: 'reka', wagi: po }; przeliczCiekly(); poZmianieUkladu(et, { reguleJuzMam: true }); return;
    }
    const g = Math.sqrt(f), zm = ids.map((id) => { const r = staly.prostokaty.get(id); return r && { co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: r.x + r.w / 2, y: r.y + r.h / 2, szer: Math.round(Math.max(Math.min(48, r.w), r.w * g)), wys: Math.round(Math.max(Math.min(32, r.h), r.h * g)), zrodlo: 'reka' } }; }).filter(Boolean);
    if (zm.length) zastosujZmiany(zm, et);
  }
  // --- rzeczy położone na Starcie (24 XII, polozone.mjs): kładzie, otwiera, pisze, zdejmuje ----------------------------------------
  const naEkranie = (at) => (at ? lokalnie({ clientX: at.x, clientY: at.y }) : { x: okno.w / 2, y: okno.h / 2 });
  // Jedna rzecz pod kursorem: na pulpicie środkiem tam, gdzie wskazał, w mozaice obok kafla, na który wskazał. Jeden krok cofania.
  // Nikt nie wskazał miejsca (plus na pasku, skrót z menu okna): staje jak ikona w Windowsie, w pierwszym wolnym polu od lewej, z góry na dół; do tego dnia lądowała na środku, na tym, co tam leżało
  function wolneNaPulpicie(w, hh) {
    const K = reka.kam, L0 = [...reka.rzeczy.values()], x1 = K.x + okno.w / K.k, y1 = K.y + okno.h / K.k;
    for (let x = K.x + 22; x + w <= x1; x += 24) for (let y = K.y + 22; y + hh <= y1; y += 24) if (!L0.some((r) => r.x < x + w + 12 && x < r.x + r.w + 12 && r.y < y + hh + 12 && y < r.y + r.h + 12)) return { x: x + w / 2, y: y + hh / 2 };
    return null;
  }
  // Położone z telefonu ma mieć porządne miejsce także na komputerze: pierwsze wolne pole jego układu od lewej, a gdy nie ma, pod wszystkim
  function wolneWBazie(w, hh) {
    const L0 = [...stalyBaza.prostokaty.values()], x0 = Math.min(0, ...L0.map((r) => r.x)), y0 = Math.min(0, ...L0.map((r) => r.y)), x1 = Math.max(1414, ...L0.map((r) => r.x + r.w)), y1 = Math.max(864, ...L0.map((r) => r.y + r.h));
    for (let x = x0 + 22; x + w <= x1; x += 24) for (let y = y0 + 22; y + hh <= y1; y += 24) if (!L0.some((r) => r.x < x + w + 12 && x < r.x + r.w + 12 && r.y < y + hh + 12 && y < r.y + r.h + 12)) return { x: x + w / 2, y: y + hh / 2 };
    return { x: x0 + 22 + w / 2, y: y1 + 20 + hh / 2 };
  }
  const swiatPod = (p) => ({ x: reka.kam.x + p.x / reka.kam.k, y: reka.kam.y + p.y / reka.kam.k });
  function pokazNaTelefonie(id) { const r = ekranTel && ekranTel.prostokaty.get(id), K = reka.kam; if (!r || t !== 0) return; const wys = okno.h / K.k; if (r.y < K.y + 4 || r.y + r.h > K.y + wys - 4) kameraDo(wEkranie({ ...K, y: r.y < K.y + 4 ? r.y - 14 : r.y + r.h - wys + 14 }), 300); }
  function poloz(wpis, at = null, { szer = null, wys = null } = {}) {
    if (podglad) podejrzyj(null, 0); if (mGest || (reka && reka.gest)) return null;
    const id = nowyKlucz(), R2 = polozW(regula, id, wpis); if (R2 === regula) return null;
    const p = naEkranie(at), k = reka.kam.k, celM = t >= progReki() && ck && ck.komorki.size ? celDla(ck, id, M.celUpuszczenia(ck, p, id, regula) || najblizszyCel(p), p) : null, [w0, h0] = wielkoscPolozonej(wpis), w = szer || w0, hh = wys || h0, wolne = ekranTel ? wolneWBazie(w, hh) : at ? null : wolneNaPulpicie(w, hh), x = wolne ? wolne.x : reka.kam.x + p.x / k, y = wolne ? wolne.y : reka.kam.y + p.y / k;
    regula = celM ? { ...R2, z: 'reka' } : R2; const poLuzem = t < progReki(); // w mozaice nowa rzecz dzieli pole wskazanej, a reszta stoi
    if (poLuzem) zapis.aktReki([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x, y, szer: w, wys: hh, zrodlo: 'reka' } }]);
    odswiezDane(); przeliczStaly(); przeliczCiekly(); if (ekranTel && poLuzem && at) regula = { ...regula, telefon: przestawNaTelefonie(ekranTel, [id], swiatPod(p)) };
    if (celM && poId.has(celM.cel)) { // w mozaice: obok tego, na co wskazał, z tej strony, przy której był bliżej; cel liczy się z układu sprzed położenia
      const q = celM.prostokat || ostatnieCele.get(celM.cel) || { x: 0, y: 0, w: okno.w, h: okno.h }, dx = (p.x - q.x) / q.w - 0.5, dy = (p.y - q.y) / q.h - 0.5, strona = celM.strefa !== 'srodek' ? celM.strefa : Math.abs(dx) * q.w >= Math.abs(dy) * q.h ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's';
      regula = M.ruchMozaiki(regula, { co: 'wstawObok', id, cel: celM.cel, strona }, kont()).regula; przeliczCiekly();
    }
    if (poLuzem && !stykT()) przeloz([id]);
    poZmianieUkladu(t_('położone: {0}', (poId.get(id) || {}).nazwa || ''), { reguleJuzMam: true }); ustawZaznaczone([id]); if (ekranTel) pokazNaTelefonie(id);
    return id;
  }
  function zdejmij(ids) {
    const L0 = ids.filter((id) => poId.has(id)); if (!L0.length) return;
    const zT = L0.length === 1 && czyTeczka(L0[0]) ? (poId.get(L0[0]).zawartosc || []).length : 0; teczka.zamknij();
    const nz = L0.length === 1 ? poId.get(L0[0]).nazwa : '', projekty = L0.filter((id) => !jestPolozona(id)).length, polozone = L0.filter((id) => jestPolozona(id) && zapis.miejsca().has(id));
    if (polozone.length) zapis.aktReki(polozone.map((id) => ({ co: 'odloz', rodzaj: 'miejsce/1', rzecz: id })));
    regula = zdejmijZ(regula, L0); zaznaczone = new Set(); if (t === 0 && reka) reka.zaznacz([]);
    odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('zdjęte ze Startu'), { reguleJuzMam: true });
    powiedzWOknie(zT ? t_('Zdjęta teczka „{0}” razem z tym, co w niej było ({1}). Ctrl+Z oddaje.', nz || t_('Teczka'), zT) : L0.length > 1 ? t_('Zdjęte ze Startu: {0}. Ctrl+Z oddaje.', L0.length) : projekty ? t_('„{0}” nie leży już na tym układzie; projekt jest cały. Ctrl+Z oddaje.', nz) : t_('Zdjęte: „{0}”. Ctrl+Z oddaje.', nz));
  }
  const zdjeteProjekty = () => (maTylko(regula) ? [...zDanych.nazwy.keys()].filter((id) => !widacProjekt(regula, id) && !wSrodku.has(id)) : Object.keys((regula && regula.ukryte) || {}).filter((id) => zDanych.nazwy.has(id))).map((id) => ({ id, nazwa: zDanych.nazwy.get(id) })).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'));
  function oddaj(ids, at = null) { // wraca tam, skąd zszedł, a gdy wskazał miejsce na pulpicie, to w to miejsce
    if (!ids.length) return; regula = oddajW(regula, ids);
    if (at && t < progReki() && !ekranTel) { const p = naEkranie(at), k = reka.kam.k, m = zapis.miejsca().get(ids[0]); zapis.aktReki(ids.map((id, i) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: reka.kam.x + p.x / k + i * 24, y: reka.kam.y + p.y / k + i * 24, ...(m && m.szer != null ? { szer: m.szer, wys: m.wys } : { szer: 200, wys: 150 }), zrodlo: 'reka' } }))); }
    odswiezDane(); przeliczStaly(); przeliczCiekly(); if (at && ekranTel && t < progReki()) regula = { ...regula, telefon: przestawNaTelefonie(ekranTel, ids, swiatPod(naEkranie(at))) }; poZmianieUkladu(t_('z powrotem na Starcie: {0}', ids.length === 1 ? zDanych.nazwy.get(ids[0]) || '' : ids.length), { reguleJuzMam: true }); ustawZaznaczone(ids);
  }
  // --- teczka: trzyma to, co on do niej włoży (24 XII, polozone.mjs i teczka.mjs) ---------------------------------------------------
  const czyTeczka = (id) => { const r = poId.get(id); return !!(r && r.dodane && r.dodane.r === 'teczka'); }, teczki = () => rzeczy.filter((r) => r.dodane && r.dodane.r === 'teczka'), nazwaT = (id) => (poId.get(id) || wSrodku.get(id) || {}).nazwa || '';
  const teczka = utworzTeczke({ h, root, scena, P, t_, Z: {
    teczka: (id) => (czyTeczka(id) ? poId.get(id) : null), prostokat: (id) => ostatnieCele.get(id) || null, okno: () => okno, barwa: (r) => wyg.barwaRzeczy(r),
    otworz: (id) => { const r = wSrodku.get(id); if (!r) return; if (r.repo) P.karta(r.repo.name); else if (r.dodane.r === 'notatka') piszKarteczke(id); else if (P.otworzPolozona) P.otworzPolozona(r.dodane); },
    zagraj: (r) => (r.repo && r.repo.pages && r.repo.life !== 'zakończone' ? () => P.zagraj(r.repo) : null), menu: (id, at) => P.menu(menuWTeczce(id), at), wyjmij: (id, e) => wyjmijWRece(id, e), nazwij: (id, at) => nazwijRzecz(id, at) } });
  // Nad którą teczką stoi niesiony kafel: na pulpicie liczy się palec albo kursor, na telefonie środkowa część teczki, bo jej brzeg znaczy „obok”
  // To samo dotyczy obrazu innego pulpitu (P.doPulpitu, twarz/jaskinia/59g-glebia.js): tam wchodzi wszystko, także teczka z tym, co w niej leży
  const czyPulpitW = (id) => { const r = poId.get(id); return !!(P.doPulpitu && r && r.dodane && r.dodane.r === 'pulpit'); }, dokadW = (T) => (czyPulpitW(T) ? t_('na pulpit „{0}”', nazwaT(T)) : t_('do teczki „{0}”', nazwaT(T)));
  function teczkaPodReka(ids) {
    const wT = ids.filter((id) => !czyTeczka(id)), p = reka && reka.ostatni; if (!p) return null; const m = ekranTel ? 0.2 : 0;
    for (const r of rzeczy) { if (!czyTeczka(r.id) && !czyPulpitW(r.id)) continue; const wchodza = czyPulpitW(r.id) ? ids : wT; if (!wchodza.length) continue; const q = ids.includes(r.id) ? null : ostatnieCele.get(r.id); if (q && p.sx > q.x + q.w * m && p.sx < q.x + q.w * (1 - m) && p.sy > q.y + q.h * m && p.sy < q.y + q.h * (1 - m)) return { teczka: r.id, ids: wchodza }; } return null;
  }
  let podTeczka = null; function nadTeczka(id) { if (podTeczka === id) return; for (const [x, tak] of [[podTeczka, false], [id, true]]) { const k = x && karty.get(x); if (k) k.el.classList.toggle('bierze', tak); } podTeczka = id; }
  function podniesionaNadTeczka() { const g = reka && reka.gest, T = g && g.rodzaj === 'ruch' && g.niesione ? teczkaPodReka([...g.niesione]) : null; if (T) pokazDokad(dokadW(T.teczka), { x: reka.ostatni.sx, y: reka.ostatni.sy }); else if (podTeczka) pokazDokad(''); nadTeczka(T ? T.teczka : null); }
  function wlozDoPulpitu(ids, T, dolacz) {
    const ida = ids.filter((id) => id !== T && poId.has(id)); if (!ida.length || (reka && reka.gest)) { plynWszystko(); popros(); return; } const n = nazwaT(T), jeden = ida.length === 1 ? nazwaT(ida[0]) : '', w = poId.get(T).dodane, M1 = zapis.miejsca();
    const co = (id, wSr) => { const r = poId.get(id) || wSrodku.get(id), m = M1.get(id), [w0, h0] = r && r.dodane ? wielkoscPolozonej(r.dodane) : [132, 92]; return { id, dodane: (r && r.dodane) || null, w: (m && m.szer) || w0, h: (m && m.wys) || h0, ...(wSr ? { wSrodku: 1 } : {}) }; };
    const z = ida.flatMap((id) => [co(id), ...(czyTeczka(id) ? (poId.get(id).zawartosc || []).map((x) => co(x.id, true)) : [])]);
    if (P.przyjmie && !P.przyjmie(w, z)) { plynWszystko(); popros(); return; }
    regula = zdejmijZ(regula, ida); odswiezDane(); przeliczStaly(); przeliczCiekly(); ustawZaznaczone([]); poZmianieUkladu(jeden ? t_('„{0}” na pulpit „{1}”', jeden, n) : t_('{0} na pulpit „{1}”', ida.length, n), { reguleJuzMam: true, dolacz }); P.doPulpitu(w, z);
    powiedzWOknie(jeden ? t_('„{0}” leży na pulpicie „{1}”. Ctrl+Z oddaje.', jeden, n) : t_('Na pulpicie „{1}”: +{0}. Ctrl+Z oddaje.', ida.length, n));
  }
  function wlozDoTeczki(ids, T, dolacz = false) {
    if (czyPulpitW(T)) return wlozDoPulpitu(ids, T, dolacz);
    const wchodza = ids.filter((id) => !czyTeczka(id)); if (!wchodza.length || !czyTeczka(T)) { plynWszystko(); popros(); return; } const n = nazwaT(T), jeden = wchodza.length === 1 ? nazwaT(wchodza[0]) : '';
    regula = doTeczki(regula, wchodza, T); odswiezDane(); przeliczStaly(); przeliczCiekly(); ustawZaznaczone([]); poZmianieUkladu(jeden ? t_('„{0}” do teczki „{1}”', jeden, n) : t_('{0} do teczki „{1}”', wchodza.length, n), { reguleJuzMam: true, dolacz });
    powiedzWOknie(jeden ? t_('„{0}” jest w teczce „{1}”. Ctrl+Z oddaje.', jeden, n) : t_('W teczce „{1}”: +{0}. Ctrl+Z oddaje.', wchodza.length, n));
  }
  function nowaTeczka(ids = [], at = null, nazwa = '') {
    const wchodza = ids.filter((id) => !czyTeczka(id)), r0 = wchodza.length && ostatnieCele.get(wchodza[0]), b = scena.getBoundingClientRect(), s = skalaSceny(b), pod = at || (r0 ? { x: b.left + (r0.x + r0.w / 2) * s, y: b.top + (r0.y + r0.h / 2) * s } : null), rodz1 = new Set(wchodza.map((id) => (poId.get(id) || {}).rodzina || ''));
    const id = poloz({ r: 'teczka', n: nazwa || (rodz1.size === 1 && wchodza.length > 1 && [...rodz1][0] ? nazwaRodziny([...rodz1][0]) : t_('Teczka')), w: [] }, pod); if (!id) return null;
    if (wchodza.length) { regula = doTeczki(regula, wchodza, id); odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('nowa teczka'), { reguleJuzMam: true, dolacz: true }); ustawZaznaczone([id]); }
    if (!nazwa) setTimeout(() => nazwijRzecz(id), 60); return id;
  }
  // Wyjęte staje przy teczce, w najbliższym wolnym miejscu: widać, że wyszło stąd. W mozaice wraca do swojej rodziny.
  function wyjmij(ids, etykieta = null) {
    const L0 = ids.filter((id) => wSrodku.has(id)); if (!L0.length) return; const T = wSrodku.get(L0[0]).teczka, b = stalyBaza.prostokaty.get(T), n = L0.length === 1 ? nazwaT(L0[0]) : ''; regula = zTeczki(regula, L0);
    if (t < progReki() && !ekranTel && b) { const zaj = [...stalyBaza.prostokaty.values()].map((r) => ({ ...r })), L = M.liczby(regula), zm = []; for (const id of L0) { const m = zapis.miejsca().get(id), w = (m && m.szer) || 132, hh = (m && m.wys) || 92, q = M.wolneMiejsce({ x: b.x + b.w + 10, y: b.y, w, h: hh }, zaj, L); zaj.push({ x: q.x, y: q.y, w, h: hh }); zm.push({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: q.x + w / 2, y: q.y + hh / 2, szer: w, wys: hh, zrodlo: 'reka' } }); } zapis.aktReki(zm); }
    if (ekranTel) { const K = ekranTel.porzadek, i = K.indexOf(T); regula = { ...regula, telefon: [...K.slice(0, i + 1), ...L0, ...K.slice(i + 1)] }; }
    odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(etykieta || t_('wyjęte z teczki'), { reguleJuzMam: true }); ustawZaznaczone(L0); if (ekranTel) pokazNaTelefonie(L0[0]);
    powiedzWOknie(n ? t_('„{0}” leży znowu na Starcie. Ctrl+Z oddaje.', n) : t_('Wyjęte z teczki: {0}. Ctrl+Z oddaje.', L0.length));
  }
  function rozpakuj(T) { const z = (poId.get(T) || {}).zawartosc || [], n = nazwaT(T); if (z.length) wyjmij(z.map((x) => x.id), t_('rozpakowana teczka: {0}', n)); regula = zdejmijZ(regula, [T]); odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('rozpakowana teczka: {0}', n), { reguleJuzMam: true, dolacz: z.length > 0 }); powiedzWOknie(t_('Teczka „{0}” rozpakowana. Ctrl+Z oddaje.', n)); }
  // Teczka staje się pulpitem: to, co w niej leżało, leży odtąd na nim, a tu, w jej miejscu, stoi jego obraz. Jeden krok: Ctrl+Z oddaje teczkę ze wszystkim
  function teczkaWPulpit(T) {
    const r = poId.get(T), b = stalyBaza.prostokaty.get(T); if (!r || !b || (reka && reka.gest)) return; const n = nazwaT(T), z = (r.zawartosc || []).map((x) => { const m = zapis.miejsca().get(x.id); return { id: x.id, dodane: x.dodane || null, w: (m && m.szer) || 132, h: (m && m.wys) || 92 }; });
    const wpis = P.teczkaWPulpit(n), [w, h0] = wielkoscPolozonej(wpis || {}), id = nowyKlucz(); if (!wpis) return;
    regula = polozW(zdejmijZ(regula, [T]), id, wpis); zapis.aktReki([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: b.x + w / 2, y: b.y + h0 / 2, szer: w, wys: h0, zrodlo: 'reka' } }]);
    odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('pulpit z teczki „{0}”', n), { reguleJuzMam: true }); P.doPulpitu(wpis, z); ustawZaznaczone([id]); powiedzWOknie(t_('„{0}” to teraz pulpit: dwuklik wchodzi, Esc wychodzi.', n));
  }
  // Ta sama ręka, która wyciągnęła kafel z teczki, niesie go dalej po pulpicie
  function wyjmijWRece(id, e) {
    if (t !== 0 || tAnim || !wSrodku.has(id) || !reka || reka.gest) { wyjmij([id]); return; } const p = lokalnie(e), q = swiatPod(p), m = zapis.miejsca().get(id), w = (m && m.szer) || 132, hh = (m && m.wys) || 92, n = nazwaT(id); regula = zTeczki(regula, [id]);
    if (!ekranTel) zapis.aktReki([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: q.x, y: q.y, szer: w, wys: hh, zrodlo: 'reka' } }]);
    odswiezDane(); przeliczStaly(); if (ekranTel) { regula = { ...regula, telefon: przestawNaTelefonie(ekranTel, [id], q) }; przeliczStaly(); } przeliczCiekly(); poZmianieUkladu(t_('„{0}” z teczki', n), { reguleJuzMam: true });
    const r = reka.rzeczy.get(id); if (r) { r.x = q.x - r.w / 2; r.y = q.y - r.h / 2; } plyna.delete(id); dolaczNastepny = performance.now();
    if (!reka.chwycRzeczy([id], { sx: p.x, sy: p.y, przycisk: 0, dotyk: e.pointerType === 'touch', t: e.timeStamp })) dolaczNastepny = 0;
  }
  const doTeczkiMenu = (ids) => { const cele = teczki().filter((r) => !ids.includes(r.id)), obecna = ids.length === 1 && wSrodku.has(ids[0]) ? wSrodku.get(ids[0]).teczka : null; return P.podmenu ? { label: ids.length > 1 ? t_('Zaznaczone do teczki ({0})', ids.length) : t_('Do teczki'), icon: 'teczka', sub: (b) => P.podmenu(b, [{ label: t_('Nowa teczka'), desc: ids.length > 1 ? t_('z tych {0}', ids.length) : null, icon: 'plus', act: () => { if (obecna) { const x = ids[0]; wyjmij([x]); nowaTeczka([x]); } else nowaTeczka(ids); } }, ...(cele.length ? [{ sep: true }] : []), ...cele.map((r) => ({ label: r.nazwa, desc: String((r.zawartosc || []).length), checked: r.id === obecna, act: () => { if (r.id !== obecna) wlozDoTeczki(ids, r.id); } }))]) } : null; };
  const menuWTeczce = (id) => { const r = wSrodku.get(id); if (!r) return []; const rp = r.repo, gra = rp && rp.pages && rp.life !== 'zakończone'; return [{ head: r.nazwa }, rp ? { label: t_('Karta projektu'), icon: 't_karta', act: () => P.karta(rp.name) } : { label: r.dodane.r === 'notatka' ? t_('Pisz na karteczce') : t_('Otwórz'), icon: r.dodane.r === 'notatka' ? 'pencil' : 'play', act: () => (r.dodane.r === 'notatka' ? piszKarteczke(id) : P.otworzPolozona(r.dodane)) },
    gra ? { label: t_('Zagraj'), icon: 'play', act: () => P.zagraj(rp) } : null, { sep: true }, { label: t_('Wyjmij na pulpit'), icon: 'ext', act: () => wyjmij([id]) }, doTeczkiMenu([id])].filter(Boolean); };
  function otworzPolozona(id) { const r = poId.get(id); if (!r || !r.dodane) return; P.kafelOtwarty?.(id); if (r.dodane.r === 'teczka') teczka.otworz(id); else if (r.dodane.r === 'notatka') piszKarteczke(id); else if (P.otworzPolozona) P.otworzPolozona(r.dodane); }
  const zmienWpis = (id, zm, etykieta) => { const r = poId.get(id) || wSrodku.get(id); if (!r || !r.dodane) return; regula = polozW(regula, id, { ...r.dodane, ...zm }); odswiezDane(); poZmianieUkladu(etykieta, { reguleJuzMam: true }); };
  // Karteczka: pisze się na niej, nie w okienku. Klik obok, Esc i Ctrl+Enter kończą i zostawiają tekst (do 24 XII Esc go wyrzucał, a Ctrl+Z nie miał czego oddać); pusta znika.
  let pisana = null;
  function piszKarteczke(id = null, at = null) {
    if (pisana) pisana.zostaw(); const r = id ? poId.get(id) || wSrodku.get(id) : null, q = r && (wyswietlane.get(id) || ostatnieCele.get(r.teczka)), p = naEkranie(at), W = Math.min(okno.w - 12, Math.max(240, q ? q.w : 240)), H = Math.min(okno.h - 12, Math.max(150, q ? q.h : 150));
    const pole = h('textarea', { class: 'prz-kar-t', maxlength: String(NAJDLUZSZA_KARTECZKA), 'aria-label': t_('Karteczka'), placeholder: t_('Napisz…') }), kto = h('span', { class: 'prz-kar-w', text: P.ktoWidzi ? P.ktoWidzi() : '' }), el = h('div', { class: 'prz-kar', 'data-ton': r ? r.dodane.ton || 0 : 0 }, pole, kto);
    Object.assign(el.style, { left: tnij(q ? q.x : p.x - W / 2, 6, Math.max(6, okno.w - W - 6)) + 'px', top: tnij(q ? q.y : p.y - H / 2, 6, Math.max(6, okno.h - H - 6)) + 'px', width: W + 'px', height: H + 'px' });
    const k = id && karty.get(id); if (k) { const s = getComputedStyle(k.kb); el.style.background = s.backgroundColor; el.style.color = s.color; } pole.value = r ? r.dodane.tekst : '';
    let po = false; const zamknij = () => { po = true; pisana = null; el.remove(); ostatniaMysz = performance.now(); if (!document.activeElement || document.activeElement === document.body) scena.focus({ preventScroll: true }); };
    const zostaw = () => { if (po) return; el.dataset.h = String(Math.min(360, el.offsetHeight)); const tekst = pole.value, b = el.getBoundingClientRect(), k0 = reka.kam.k; zamknij(); if (!r) { if (tekst.trim()) poloz({ r: 'notatka', tekst }, { x: b.left + b.width / 2, y: b.top + b.height / 2 }, { szer: Math.round(W / k0), wys: Math.round(Math.max(H, el.dataset.h ? +el.dataset.h : 0) / k0) }); return; } if (tekst === r.dodane.tekst) return; if (tekst.trim()) zmienWpis(id, { tekst }, t_('karteczka')); else zdejmij([id]); };
    pole.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); zostaw(); } });
    const rosnij = () => { const chce = Math.min(okno.h - 12, Math.max(H, pole.scrollHeight + kto.offsetHeight + 4)); if (chce > el.offsetHeight) { el.style.height = chce + 'px'; el.style.top = tnij(parseFloat(el.style.top), 6, Math.max(6, okno.h - chce - 6)) + 'px'; } }; pole.addEventListener('input', rosnij);
    pole.addEventListener('blur', zostaw); for (const n of ['pointerdown', 'pointermove', 'pointerup', 'dblclick', 'contextmenu', 'wheel', 'paste']) el.addEventListener(n, (e) => e.stopPropagation());
    root.append(el); pole.focus(); rosnij(); pole.setSelectionRange(pole.value.length, pole.value.length); pisana = { zostaw, el }; return el;
  }
  const nowaKarteczka = (at) => piszKarteczke(null, at);
  function pozycjePolozenia(at) {
    const Z = zdjeteProjekty();
    return [P.nadPolozeniem ? P.nadPolozeniem(at) : null, P.wybierzDoPolozenia ? { label: at ? t_('Połóż tu…') : t_('Połóż…'), desc: t_('okno, grę, pracę, narzędzie, rozmowę; dwuklik na tym otwiera'), icon: 'plus', act: () => P.wybierzDoPolozenia(at, (w) => poloz(w, at), { zdjete: Z, oddaj: (id) => oddaj([id], at), karteczka: () => nowaKarteczka(at), teczka: () => nowaTeczka([], at) }) } : null,
      { label: t_('Karteczka'), hint: t_('dwuklik'), desc: t_('piszesz od razu tutaj'), icon: 'pencil', act: () => nowaKarteczka(at) },
      { label: t_('Nowa teczka'), desc: t_('wkładasz do niej, co chcesz: upuść kafel na teczce'), icon: 'teczka', act: () => nowaTeczka([], at) },
      P.nowyPulpit ? { label: t_('Nowy pulpit w środku'), desc: t_('dwuklik wchodzi, a tam znów okna, ikony i karteczki; Esc wychodzi'), icon: 't_przestrzen', act: () => { const id = P.nowyPulpit((w) => poloz(w, at)); if (id) setTimeout(() => nazwijRzecz(id), 60); } } : null,
      Z.length && !maTylko(regula) ? { label: t_('Oddaj zdjęte projekty ({0})', Z.length), desc: t_('każdy wraca tam, skąd zszedł'), icon: 'reset', act: () => oddaj(Z.map((z) => z.id)) } : null].filter(Boolean);
  }
  const TONY = ['bursztyn', 'zieleń', 'morska', 'róż', 'papier'].slice(0, TONY_KARTECZKI);
  function nazwijRzecz(id, at = null) {
    const r = poId.get(id) || wSrodku.get(id), k = karty.get(id), b = k && k.el.isConnected ? k.el.getBoundingClientRect() : null; if (!r) return;
    if (!r.dodane) { powiedzWOknie(t_('„{0}” to projekt, a jego nazwa jest wspólna dla całej Jaskini. Własną nazwę mają skróty, okna i rodziny.', r.nazwa)); return; } if (r.dodane.r === 'notatka') { piszKarteczke(id); return; }
    const gdzie = at || (b ? { x: b.left, y: b.bottom + 4 } : null); if (r.dodane.r === 'pulpit' && P.nazwaPulpitu) { P.nazwij(t_('Nazwa pulpitu'), r.nazwa, (n) => { if (n && n !== r.nazwa) { P.nazwaPulpitu(r.dodane, n); odswiezDane(); popros(); } }, gdzie); return; } // nazwa należy do pulpitu, nie do ikony
    if (P.nazwij) P.nazwij(t_('Nazwa na Starcie'), r.nazwa, (n) => { if (n != null && n !== r.nazwa) zmienWpis(id, { moja: n }, t_('nazwa: {0}', n)); }, at || (b ? { x: b.left, y: b.bottom + 4 } : null));
  }
  function menuPolozonej(id, r) {
    const w = r.dodane, moze = P.zywyMozliwy && P.zywyMozliwy(w), zyw = moze && t < 0.5;
    // w mozaice wielkość to waga: „Większy” daje tyle pola, ile trzeba, żeby ożył, „Tylko ikona” najmniej, ile mozaika daje
    const wMozaice = (waga, et) => { const L = M.liczby(regula); regula = { ...regula, z: 'reka', wagi: { ...(regula.wagi || {}), [id]: tnij(waga, L.wagaMin, L.wagaMax) } }; przeliczCiekly(); poZmianieUkladu(et, { reguleJuzMam: true }); };
    const zyje = () => karty.get(id)?.kb.classList.contains('zk-zywy');
    const mozaika = moze && t >= 0.5 ? [zyje() ? { label: t_('Tylko ikona'), icon: 'reset', act: () => wMozaice(0.01, t_('tylko ikona')) } : { label: t_('Większy: pokaże, co jest w środku'), icon: 'plus', act: () => wMozaice(Math.max(4, ((regula.wagi || {})[id] || 1) * 3), t_('żywy kafel')) }] : [];
    const jest = zyw && karty.get(id)?.kb.classList.contains('zk-zywy'), tu = zyw && staly.prostokaty.get(id), k0 = zyw ? reka.kam.k : 1;
    // the corner he sees stays where it is, the tile grows to the right and down, as far as the window has room
    const naWielkosc = (szer, wys, etykieta) => { const x = Math.max(reka.kam.x + 8 / k0, Math.min(tu.x, reka.kam.x + (okno.w - 8) / k0 - szer)), y = Math.max(reka.kam.y + 8 / k0, Math.min(tu.y, reka.kam.y + (okno.h - 8) / k0 - wys)); zastosujZmiany([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x: x + szer / 2, y: y + wys / 2, szer: Math.round(szer), wys: Math.round(wys), zrodlo: 'reka' } }], etykieta); if (!stykT()) przeloz([id]); };
    const zywe = !tu ? [] : [jest ? { label: t_('Tylko ikona'), icon: 'reset', act: () => { const [a, b] = wielkoscPolozonej(w); naWielkosc(a, b, t_('tylko ikona')); } } : { label: t_('Większy: pokaże, co jest w środku'), icon: 'plus', act: () => naWielkosc(380 / k0, 300 / k0, t_('żywy kafel')) }];
    return zywe.concat(mozaika, w.r === 'notatka' ? [{ label: t_('Pisz na karteczce'), hint: t_('dwuklik'), icon: 'pencil', act: () => piszKarteczke(id) }, P.podmenu ? { label: t_('Kolor karteczki'), icon: 'eye', sub: (b) => P.podmenu(b, TONY.map((n, i) => ({ label: t_(n), probka: wyg.barwaKarteczki(i), checked: (w.ton || 0) === i, act: () => zmienWpis(id, { ton: i }, t_('kolor karteczki')) }))) } : null].filter(Boolean)
      : [{ label: t_('Otwórz'), hint: t_('dwuklik'), icon: 'play', act: () => otworzPolozona(id) }, P.nazwij ? { label: t_('Zmień nazwę…'), hint: 'F2', desc: t_('tylko tutaj, na Starcie'), icon: 'pencil', act: () => nazwijRzecz(id, punktMenu) } : null,
        w.r === 'teczka' && P.teczkaWPulpit && t < progReki() ? { label: t_('Zrób z niej pulpit'), desc: t_('to samo w środku, ale z miejscem na okna'), icon: 't_przestrzen', act: () => teczkaWPulpit(id) } : null,
        w.r === 'teczka' ? { label: t_('Rozpakuj teczkę'), desc: t_('wszystko z niej wraca na Start, teczka znika'), icon: 'ext', act: () => rozpakuj(id) } : null,
        w.r === 'rzecz' && w.k === 'plik' && t < 0.5 ? { label: t_('Zrób z tego tło'), icon: 'eye', act: () => ustawTlo({ r: 'rzecz', id: w.id, p: 0.1 }) } : null].filter(Boolean));
  }
  // Schowek jak w systemie: Ctrl+C / X / V i Ctrl+D dla tego, co sam położył (skróty, karteczki, obrazki), także między dwoma pulpitami i dwiema kartami przeglądarki
  const SCHOWEK = 'application/x-jaskinia';
  function kopiaZaznaczonych() {
    const L = zaznaczenie().map((id) => ({ id, r: poId.get(id), q: stalyBaza.prostokaty.get(id) })).filter((x) => x.r && x.r.dodane && x.r.dodane.r !== 'teczka' && x.q); if (!L.length) return null;
    const o = U.obrys(L.map((x) => x.q));
    return Object.assign(L.map((x) => ({ wpis: { ...x.r.dodane }, dx: x.q.x - o.x, dy: x.q.y - o.y, w: x.q.w, h: x.q.h })), { x: o.x, y: o.y, ids: L.map((x) => x.id) });
  }
  function polozWiele(L, rog, jak) {
    if (podglad || mGest || (reka && reka.gest)) return; if (t >= progReki()) { for (const x of L) poloz(x.wpis); return; }
    let R = regula; const zm = [], ids = [];
    for (const x of L) { const id = nowyKlucz() + ids.length, R2 = polozW(R, id, x.wpis); if (R2 === R) continue; R = R2; ids.push(id); zm.push(zapisMiejsca(id, { x: rog.x + x.dx, y: rog.y + x.dy, w: x.w, h: x.h })); }
    if (!ids.length) return; regula = R; zapis.aktReki(zm); odswiezDane(); przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('{0}: {1}', t_(jak), ids.length), { reguleJuzMam: true }); ustawZaznaczone(ids);
    powiedzWOknie(t_(jak === 'wklejone' ? 'Wklejone: {0}. Ctrl+Z oddaje.' : 'Powielone: {0}. Ctrl+Z oddaje.', ids.length));
  }
  function doSchowka(e) {
    const tg = e.target; if (e.defaultPrevented || pisana || (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ''))) || String(window.getSelection() || '') || !tuTeraz()) return;
    const q = kopiaZaznaczonych(); if (!q || !e.clipboardData) return; e.preventDefault();
    const tekst = q.map((x) => x.wpis.tekst || x.wpis.url || x.wpis.moja || x.wpis.n || '').filter(Boolean).join('\n');
    e.clipboardData.setData('text/plain', tekst); e.clipboardData.setData(SCHOWEK, JSON.stringify({ v: 1, x: q.x, y: q.y, rzeczy: [...q] }));
    if (e.type === 'cut') { zdejmij(q.ids); powiedzWOknie(t_('Wycięte: {0}. Ctrl+V kładzie, Ctrl+Z oddaje.', q.length)); } else powiedzWOknie(t_('Skopiowane: {0}. Ctrl+V kładzie, także na innym pulpicie.', q.length));
  }
  document.addEventListener('copy', doSchowka); document.addEventListener('cut', doSchowka);
  function zeSchowka(tekst) {
    let d; try { d = JSON.parse(tekst); } catch { return false; } if (!d || d.v !== 1 || !Array.isArray(d.rzeczy)) return false;
    const L = d.rzeczy.filter((x) => x && x.wpis && [x.dx, x.dy, x.w, x.h].every(ok)); if (!L.length) return false;
    let rog = nad && ostatniPunkt.jest ? swiat(lokalnie({ clientX: ostatniPunkt.x, clientY: ostatniPunkt.y })) : { x: ok(d.x) ? d.x : 40, y: ok(d.y) ? d.y : 40 };
    // gdzie już coś leży dokładnie tak samo, staje obok, żeby było widać, że przyszło
    while ([...stalyBaza.prostokaty.values()].some((r) => Math.abs(r.x - rog.x - L[0].dx) < 6 && Math.abs(r.y - rog.y - L[0].dy) < 6)) rog = { x: rog.x + 24, y: rog.y + 24 };
    polozWiele(L, rog, 'wklejone'); return true;
  }
  // Wklejone i upuszczone: obrazek, adres, tekst. Do 24 XII tekst wklejony nad Startem nie robił nic, a upuszczony plik otwierał „Materiały”.
  const ostatniPunkt = { x: 0, y: 0, jest: false }; scena.addEventListener('pointermove', (e) => { ostatniPunkt.x = e.clientX; ostatniPunkt.y = e.clientY; ostatniPunkt.jest = true; }, { passive: true });
  async function przyjmij(dt, at) {
    const pliki = [...(dt.files || [])], obrazy = pliki.filter((f) => /^image\/(png|jpe?g|webp|gif|avif)$/.test(f.type));
    if (obrazy.length && P.plikNaStart) { let i = 0; for (const f of obrazy.slice(0, 8)) { const w = await P.plikNaStart(f, at); if (w) { const { szer, wys, ...wpis } = w; poloz(wpis, { x: at.x + 22 * i, y: at.y + 22 * i }, { szer, wys }); i++; } } return; }
    const tekst = (dt.uri || dt.tekst || '').trim(), wpis = wpisZTekstu(tekst); if (!wpis) return;
    const w = wpis.r === 'link' && P.zAdresu ? await P.zAdresu(wpis.url).catch(() => null) : null; poloz(w || wpis, at);
  }
  function wklejone(e) {
    const tg = e.target; if (e.defaultPrevented || pisana || (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || '')))) return; if (!nad && !root.contains(document.activeElement)) return;
    const d = e.clipboardData; if (!d) return; const swoje = d.getData(SCHOWEK); if (swoje && zeSchowka(swoje)) { e.preventDefault(); return; }
    const dt = { files: [...d.files], tekst: d.getData('text/plain') }; if (!dt.files.length && !dt.tekst.trim()) return;
    e.preventDefault(); const b = scena.getBoundingClientRect(); przyjmij(dt, nad && ostatniPunkt.jest ? { x: ostatniPunkt.x, y: ostatniPunkt.y } : { x: b.left + b.width / 2, y: b.top + b.height / 2 });
  }
  document.addEventListener('paste', wklejone);
  const doWziecia = (e) => { const T = [...((e.dataTransfer && e.dataTransfer.types) || [])]; return T.includes('Files') || T.includes('text/uri-list') || T.includes('text/plain') || T.includes('text/html'); };
  const zHtml = (s) => { if (!s) return {}; const d = new DOMParser().parseFromString(s, 'text/html'), a = d.querySelector('a[href^="http"]'); return { uri: a ? a.getAttribute('href') : '', tekst: (d.body.textContent || '').trim() }; }; // zaznaczenie przeciągnięte ze strony bywa samym HTML-em
  const samObrazy = (e) => { const I = [...((e.dataTransfer && e.dataTransfer.items) || [])].filter((i) => i.kind === 'file'); return !I.length || I.every((i) => /^image\//.test(i.type)); }; // modele 3D dalej idą do „Materiałów”
  scena.addEventListener('dragover', (e) => { if (!doWziecia(e) || !samObrazy(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; root.classList.add('bierze'); });
  scena.addEventListener('dragleave', () => root.classList.remove('bierze'));
  scena.addEventListener('drop', (e) => { root.classList.remove('bierze'); if (!doWziecia(e) || !samObrazy(e)) return; e.preventDefault(); e.stopPropagation(); const d = e.dataTransfer; const uri = (d.getData('text/uri-list') || '').split('\n').map((x) => x.trim()).find((x) => x && x[0] !== '#') || '', tekst = d.getData('text/plain'), h2 = uri || tekst ? {} : zHtml(d.getData('text/html')); przyjmij({ files: [...d.files], uri: uri || h2.uri || '', tekst: tekst || h2.tekst || '' }, { x: e.clientX, y: e.clientY }); });
  // „Obraz: zawsze · gdy się zmieści · nigdy” w jednym rzędzie: cztery wiersze na górze menu spychały „Otwórz” i ucinały dół (obca ręka, 24 XII)
  function rzadCzesci(L) {
    const gl = L.find((x) => x && x.head), poz = L.filter((x) => x && x.act); if (!poz.length) return null;
    return { wezel: h('div', { class: 'mi-seg', role: 'group', 'aria-label': gl ? gl.head : '' }, h('span', { text: gl ? gl.head : '' }), h('span', { class: 'mi-seg-k' }, ...poz.map((x) => h('button', { class: 'mi mi-seg-b' + (x.checked ? ' on' : ''), type: 'button', role: 'menuitemradio', 'aria-checked': String(!!x.checked), text: x.label, onclick: () => { if (P.zamknijMenu) P.zamknijMenu(); x.act(); } })))) };
  }
  // Mozaika → pulpit jednym kliknięciem: kafle zostają, gdzie są, i od tej chwili każdy jeździ osobno. To nowy układ, więc mozaika czeka obok nietknięta.
  const pozycjaLuzem = () => (t >= 0.5 && !pasU ? { label: t_('Puść kafle luzem'), desc: t_('zostają, gdzie są, a od teraz każdy jeździ osobno'), icon: 'restore', act: () => wezSamWzor('pulpit') } : t >= 0.5 && pasU ? { label: t_('Puść kafle luzem'), desc: t_('zostają, gdzie są, a od teraz każdy jeździ osobno; ten układ czeka obok'), icon: 'restore', act: () => pasU.puscLuzem() } : null);
  // Wyrównanie i układanie zaznaczonych na pulpicie, jak w programie graficznym; odstęp ten sam co przy przyciąganiu
  const WYROWNAJ = [['lewo', 'Do lewej'], ['prawo', 'Do prawej'], ['gora', 'Do góry'], ['dol', 'Do dołu'], null, ['kolumna', 'W kolumnę'], ['rzad', 'W rząd'], ['siatka', 'W siatkę']];
  function wyrownaj(ids, jak, etykieta) {
    const R = ids.map((id) => ({ id, ...(staly.prostokaty.get(id) || {}) })).filter((r) => r.w > 0); if (R.length < 2) return; const G = 14, x0 = Math.min(...R.map((r) => r.x)), y0 = Math.min(...R.map((r) => r.y)), x1 = Math.max(...R.map((r) => r.x + r.w)), y1 = Math.max(...R.map((r) => r.y + r.h)), po = new Map();
    if (jak === 'lewo') for (const r of R) po.set(r, [x0, r.y]); if (jak === 'prawo') for (const r of R) po.set(r, [x1 - r.w, r.y]); if (jak === 'gora') for (const r of R) po.set(r, [r.x, y0]); if (jak === 'dol') for (const r of R) po.set(r, [r.x, y1 - r.h]);
    if (jak === 'kolumna') { let y = y0; for (const r of R.slice().sort((a, b) => a.y - b.y || a.x - b.x)) { po.set(r, [x0, y]); y += r.h + G; } } if (jak === 'rzad') { let x = x0; for (const r of R.slice().sort((a, b) => a.x - b.x || a.y - b.y)) { po.set(r, [x, y0]); x += r.w + G; } }
    if (jak === 'siatka') { const w = Math.max(...R.map((r) => r.w)), hh = Math.max(...R.map((r) => r.h)), kol = Math.max(1, Math.round(Math.sqrt((R.length * hh) / w * 1.5))); R.sort((a, b) => a.y - b.y || a.x - b.x).forEach((r, i) => po.set(r, [x0 + (i % kol) * (w + G), y0 + Math.floor(i / kol) * (hh + G)])); }
    zastosujZmiany([...po].map(([r, [x, y]]) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: r.id, cechy: { rzecz: r.id, x: x + r.w / 2, y: y + r.h / 2, szer: Math.round(r.w), wys: Math.round(r.h), zrodlo: 'reka' } })), etykieta); ustawZaznaczone(ids);
  }
  const pozycjaWyrownania = (ids) => (P.podmenu ? { label: t_('Wyrównaj i ułóż'), icon: 't_karta', sub: (b) => P.podmenu(b, [...WYROWNAJ.map((x) => (x ? { label: t_(x[1]), act: () => wyrownaj(ids, x[0], t_(x[1]).toLowerCase()) } : { sep: true })), { sep: true }, ...pozycjeUlozenia(ids)]) } : null);
  // Skróty w kolumny od lewej, jak ikony w Windowsie; karteczki, obrazki i projekty zostają, gdzie leżą
  function ulozSkroty() {
    const K = reka.kam, ids = rzeczy.filter((r) => r.dodane && r.dodane.r !== 'notatka' && !(r.dodane.r === 'rzecz' && r.dodane.k === 'plik')).map((r) => r.id), R = ids.map((id) => ({ id, ...(staly.prostokaty.get(id) || {}) })).filter((r) => r.w > 0).sort((a, b) => Math.round(a.x / 90) - Math.round(b.x / 90) || a.y - b.y); if (!R.length) return;
    const G = 14, y1 = K.y + okno.h / K.k - 18; let x = K.x + 20, y = K.y + 20, szer = 0; const zm = R.map((r) => { if (y + r.h > y1 && y > K.y + 21) { x += szer + G; y = K.y + 20; szer = 0; } const z = { co: 'poloz', rodzaj: 'miejsce/1', rzecz: r.id, cechy: { rzecz: r.id, x: x + r.w / 2, y: y + r.h / 2, szer: Math.round(r.w), wys: Math.round(r.h), zrodlo: 'reka' } }; y += r.h + G; szer = Math.max(szer, r.w); return z; });
    zastosujZmiany(zm, t_('skróty w kolumnie'));
  }
  // --- ułóż według, rozsuń, wielkość ikon, siatka (ukladanie.mjs); każde to jeden krok cofania, kafle płyną -----------------
  const czasRzeczy = (r) => Date.parse(r.zycie || '') || (r.dodane ? parseInt(String(r.id).slice(2, -5), 36) || 0 : 0);
  const polWz = (a) => (poId.get(a.id) || {}), imieA = (a) => String(polWz(a).nazwa || a.id);
  const RODZAJE = { okno: '1', rzecz: '2', gra: '3', link: '4', teczka: '0', notatka: '5' };
  const WEDLUG = [['swiezosc', 'Świeżości', 'od ostatnio ruszanych, kolumnami od lewej', { porownaj: (a, b) => czasRzeczy(polWz(b)) - czasRzeczy(polWz(a)) || imieA(a).localeCompare(imieA(b), 'pl') }],
    ['nazwa', 'Nazwy', 'od A do Z, kolumnami od lewej', { porownaj: (a, b) => imieA(a).localeCompare(imieA(b), 'pl') }],
    ['rodzaj', 'Rodzaju i rodziny', 'każdy rodzaj i rodzina w osobnej kolumnie', { porownaj: (a, b) => imieA(a).localeCompare(imieA(b), 'pl'), grupa: (a) => { const r = polWz(a); return r.dodane ? '0' + (RODZAJE[r.dodane.r] || '9') : '1' + (nazwyRodzin.get(r.rodzina) || r.rodzina || ''); } }],
    ['wielkosc', 'Wielkości', 'od największych, kolumnami od lewej', { porownaj: (a, b) => b.w * b.h - a.w * a.h || imieA(a).localeCompare(imieA(b), 'pl') }]];
  const naPulpicie = () => [...staly.prostokaty].map(([id, r]) => ({ id, x: r.x, y: r.y, w: r.w, h: r.h }));
  const ramyProst = () => ramy().map((g) => prostRamy(g));
  const przyciagane = (p) => (regula.siatka ? U.doSiatki(p) : p);
  function przestaw(po, etykieta, wyb = null) {
    const zm = [...po].map(([id, p]) => { const r = staly.prostokaty.get(id); return r && (Math.abs(r.x - p.x) > 0.5 || Math.abs(r.y - p.y) > 0.5) && zapisMiejsca(id, { x: p.x, y: p.y, w: p.w || r.w, h: p.h || r.h }); }).filter(Boolean);
    if (!zm.length) { powiedzWOknie(t_('Nic nie trzeba przesuwać.')); return; }
    zastosujZmiany(zm, etykieta); if (wyb) ustawZaznaczone(wyb);
  }
  function ulozWedlug(klucz, zazn) {
    const w = WEDLUG.find((x) => x[0] === klucz), wyb = zazn.length > 1 ? zazn : null, cz = czlonkowie(), wRamkach = new Set([...cz.values()].flat()), wszystkie = naPulpicie();
    const L = wyb ? wszystkie.filter((r) => wyb.includes(r.id)) : wszystkie.filter((r) => !wRamkach.has(r.id)); if (L.length < 2) { powiedzWOknie(t_('Nie ma czego układać.')); return; }
    const K = reka.kam, o = wyb ? U.obrys(L) : { x: K.x + 22, y: K.y + 22 }, ids = new Set(L.map((r) => r.id));
    const przeszkody = [...ramy().filter((g) => !(cz.get(g.id) || []).some((i) => ids.has(i))).map((g) => prostRamy(g)), ...(wyb ? wszystkie.filter((r) => !ids.has(r.id)) : [])];
    const po = U.ulozWKolumny(L, { x: o.x, y: o.y, wys: Math.max(300, K.y + okno.h / K.k - o.y - 16), ...w[3], przeszkody });
    przestaw(new Map([...po].map(([id, p]) => [id, przyciagane(p)])), t_('ułożone według: {0}', t_(w[1]).toLowerCase()), wyb);
  }
  // nachodzące rozsuwa w swoim pojemniku: kafle ramki zostają w ramce, reszta nie wjeżdża w ramki
  function rozsunNachodzace(zazn) {
    const cz = czlonkowie(), wszystkie = naPulpicie(), wRamkach = new Set([...cz.values()].flat()), wyb = zazn.length > 1 ? new Set(zazn) : null, po = new Map();
    for (const [L, stale] of [[wszystkie.filter((r) => !wRamkach.has(r.id)), ramyProst()], ...[...cz.values()].map((ids) => [wszystkie.filter((r) => ids.includes(r.id)), []])]) {
      const rusz = wyb ? L.filter((r) => wyb.has(r.id)) : L, st = wyb ? [...stale, ...L.filter((r) => !wyb.has(r.id))] : stale;
      for (const [id, p] of U.rozsun(rusz, { stale: st })) po.set(id, p);
    }
    if (!po.size) { powiedzWOknie(t_('Nic na siebie nie nachodzi.')); return; }
    przestaw(po, t_('rozsunięte')); powiedzWOknie(t_('Rozsunięte: {0}. Reszta stoi. Ctrl+Z oddaje.', po.size));
  }
  function przelaczSiatke() { const { siatka: s0, ...R } = regula || {}; regula = s0 ? R : { ...R, siatka: 1 }; if (reka) Object.assign(reka.u, nastawyReki()); poZmianieUkladu(s0 ? t_('siatka: nie') : t_('siatka: tak'), { reguleJuzMam: true }); }
  const jestIkona = (id) => { const r = poId.get(id), d = r && r.dodane; return !!r && !(d && (d.r === 'notatka' || (d.r === 'rzecz' && d.k === 'plik'))); };
  // nowe wielkości wokół środka; kto przez to na coś wszedł, odsuwa się o tyle, o ile musi
  function ustawWielkosci(nowe, etykieta, { dolacz = false } = {}) {
    const L = naPulpicie().map((r) => { const n = nowe.get(r.id); if (!n) return r; const x = r.x + (r.w - n[0]) / 2, y = r.y + (r.h - n[1]) / 2; return { id: r.id, x, y, w: n[0], h: n[1] }; });
    const wRamkach = new Set([...czlonkowie().values()].flat()), po = U.rozsun(L.filter((r) => nowe.has(r.id) && !wRamkach.has(r.id)), { stale: [...L.filter((r) => !nowe.has(r.id) && !wRamkach.has(r.id)), ...ramyProst()], odstep: 6 });
    const zm = L.filter((r) => nowe.has(r.id)).map((r) => zapisMiejsca(r.id, { ...r, ...(po.get(r.id) || {}) })); if (!zm.length) return;
    zapis.aktReki(zm); przeliczStaly(); poZmianieUkladu(etykieta, { reguleJuzMam: true, dolacz });
  }
  function wielkoscIkon(klucz, zazn) {
    const [w, hh] = U.ROZMIARY[klucz], ids = (zazn.length ? zazn : [...staly.prostokaty.keys()]).filter((id) => staly.prostokaty.has(id) && (zazn.length || jestIkona(id)));
    ustawWielkosci(new Map(ids.map((id) => [id, [w, hh]])), t_(klucz === 'male' ? 'małe ikony' : klucz === 'srednie' ? 'średnie ikony' : 'duże ikony')); ustawZaznaczone(zazn);
  }
  const pozycjaWielkosciIkon = (zazn, { iKrok = false } = {}) => (P.podmenu && !ekranTel ? { label: zazn.length ? t_('Wielkość zaznaczonych') : t_('Wielkość ikon'), desc: zazn.length ? t_('albo Ctrl + kółko nad nimi') : t_('wszystkich ikon na tym pulpicie'), icon: 'plus', sub: (b) => P.podmenu(b, [
    ...[['male', 'Małe'], ['srednie', 'Średnie'], ['duze', 'Duże']].map(([k, n]) => ({ label: t_(n), desc: U.ROZMIARY[k].join(' × '), act: () => wielkoscIkon(k, zazn) })),
    ...(iKrok ? [{ sep: true }, { label: t_('Większy'), icon: 'plus', act: () => zmienWielkosc(zazn, 1) }, { label: t_('Mniejszy'), icon: 'minus', act: () => zmienWielkosc(zazn, -1) }] : [])]) } : null);
  const pozycjeUlozenia = (zazn) => [...WEDLUG.map(([k, n, d]) => ({ label: t_('Według {0}', t_(n).toLowerCase()), desc: t_(d), act: () => ulozWedlug(k, zazn) })),
    { sep: true }, { label: t_('Rozsuń nachodzące'), desc: t_('rusza tylko te, które na siebie wchodzą'), act: () => rozsunNachodzace(zazn) },
    ...(zazn.length > 1 ? [] : [{ label: t_('Przyciągaj do siatki'), desc: t_('puszczony kafel siada w kratce'), checked: !!regula.siatka, act: przelaczSiatke }, rzeczy.filter((r) => r.dodane).length > 1 ? { label: t_('Skróty w kolumnie'), desc: t_('same skróty; karteczki i projekty zostają'), act: ulozSkroty } : null])].filter(Boolean);
  const pozycjaUloz = () => (P.podmenu && !ekranTel ? { label: t_('Ułóż…'), desc: zaznaczenie().length > 1 ? t_('zaznaczone: kolumnami albo bez nachodzenia') : t_('kafle kolumnami albo bez nachodzenia'), icon: 't_karta', sub: (b) => P.podmenu(b, pozycjeUlozenia(zaznaczenie())) } : null);
  function menuRzeczy(id, czesc = null) {
    const r = poId.get(id), rp = r && r.repo;
    const m = zapis.miejsca().get(id);
    const skad = staly && staly.skad.get(id);
    const zdanie = M.lezyTuBo(r, m || null, regula, { stan: t >= 0.5 ? 'ciekly' : 'staly', nazwa: (k) => k, ja: P.wlasciciel ? 'właściciel' : null, odsunieta: !!(skad && skad.odsunieta) });
    const graSie = rp && rp.pages && rp.life !== 'zakończone';
    const zazn = zaznaczenie();
    const kontekst = { id, rzecz: r, repo: rp, t, zaznaczone: zazn };
    const wielu = zazn.length > 1 && zazn.includes(id); // prawy klik w zaznaczonej rzeczy mówi o całym zaznaczeniu
    const wiecej = [
      m && !r.dodane ? { label: t_('Niech Start ułoży to sam'), desc: t_('miejsce i wielkość jak sprzed Twojej ręki'), act: () => zastosujZmiany([M.podRegule(id)], t_('pod regułę')) } : null,
      t >= 0.5 ? pozycjaMiary() : null,
      m && m.szer != null && !r.dodane ? { label: t_('Wielkość znów według ruchu w projekcie'), desc: t_('miejsce zostaje'), act: () => zastosujZmiany([M.rozmiarZnowZMiary(id, m, { widok: P.widokId || null })], t_('rozmiar z miary')) } : null,
      ...(t < 0.5 ? [
        graSie && P.zagrajObok && (!P.graWOknie || P.graWOknie()) ? { label: t_('Zagraj w nowym oknie obok'), icon: 'play', act: () => P.zagrajObok(rp) } : null,
        pozycjaRodziny(wielu ? zazn : [id]), ...pozycjeUkladu(),
        ...(!stykT() && !ekranTel ? [{ label: t_('Na wierzch'), hint: 'Ctrl+Shift+]', act: () => { przeloz(wielu ? zazn : [id]); poZmianieUkladu(t_('na wierzch'), { reguleJuzMam: true }); } }, { label: t_('Na spód'), hint: 'Ctrl+Shift+[', act: () => { przeloz(wielu ? zazn : [id], false); poZmianieUkladu(t_('na spód'), { reguleJuzMam: true }); } }] : [])] : []),
      rp && rp.url ? { label: t_('Otwórz na GitHubie'), icon: 'ext', act: () => window.open(rp.url, '_blank', 'noopener') } : null,
      // ten sam „nowy projekt” co w menu pustego miejsca: pustego tła bywa tu mało (Neon, 16 XII 01:44: ok. 17% okna)
      P.mozeNowyProjekt && P.mozeNowyProjekt() ? { label: t_('Nowy projekt…'), desc: t_('nazwa i jedno zdanie; stanie między pozostałymi'), act: () => P.nowyProjekt(punktMenu) } : null,
      ...POZYCJE_MENU.rzecz.map((f) => { try { return f(kontekst); } catch { return null; } }),
      r.dodane || wielu ? null : { note: zdanie },
    ].filter(Boolean);
    return [
      { head: wielu ? t_('Zaznaczone ({0})', zazn.length) : r.nazwa },
      ...(r.dodane ? menuPolozonej(id, r) : []),
      rp ? { label: t_('Karta projektu'), desc: t_('na 90% okna'), icon: 't_karta', act: () => P.karta(rp.name) } : null,
      graSie ? { label: t_('Zagraj'), icon: 'play', act: () => P.zagraj(rp) } : null,
      t >= 0.5 && graSie && P.zagrajObok && (!P.graWOknie || P.graWOknie()) ? { label: t_('Zagraj w nowym oknie obok'), icon: 'play', act: () => P.zagrajObok(rp) } : null,
      wielu ? pozycjaSlowa(zazn, 'zaznaczone') : r.dodane ? null : pozycjaSlowa([id], 'rzecz'),
      czyTeczka(id) && !wielu ? null : doTeczkiMenu((wielu ? zazn : [id]).filter((x) => !czyTeczka(x))),
      t >= 0.5 ? pozycjaRodziny(wielu ? zazn : [id]) : null, t < 0.5 && !ekranTel ? { label: wielu ? t_('Zrób ramkę z zaznaczonych') : t_('Zrób ramkę'), hint: 'Ctrl+G', desc: t_('płyta pod kaflami; za nazwę niesiesz razem'), icon: 'frame', act: () => { if (!wielu) ustawZaznaczone([id]); ramkaZZaznaczonych(); } } : null,
      wielu && t < 0.5 && !ekranTel ? pozycjaWyrownania(zazn) : null, t >= 0.5 ? pozycjaLuzem() : null, ...(t >= 0.5 ? pozycjeUkladu() : []),
      czesc && P.skladMenu ? rzadCzesci(P.skladMenu(czesc, regula.sklad, (k, v, etykieta) => ustawSklad({ [k]: v }, etykieta))) : null,
      { sep: true },
      ...(t >= 0.5 ? [{ label: t_('Większy'), desc: t_('zabiera miejsce sąsiadom'), icon: 'plus', act: () => zmienWielkosc(wielu ? zazn : [id], 1) }, { label: t_('Mniejszy'), icon: 'minus', act: () => zmienWielkosc(wielu ? zazn : [id], -1) }] : [pozycjaWielkosciIkon(wielu ? zazn : [id], { iKrok: true })]),
      { label: wielu ? t_('Zdejmij zaznaczone ze Startu ({0})', zazn.length) : t_('Zdejmij ze Startu'), hint: 'Del', desc: r.dodane && !wielu ? t_('Ctrl+Z oddaje') : t_('projekt zostaje; wraca przez „Połóż tu…”'), icon: 'close', act: () => zdejmij(wielu ? zazn : [id]) },
      ...(P.podmenu ? [{ sep: true }, { label: t_('Więcej…'), desc: t < 0.5 ? t_('rodzina, układy, na wierzch, GitHub') : t_('ułożenie od Startu, wielkości z miary, GitHub, nowy projekt'), icon: 'more', sub: (b) => P.podmenu(b, wiecej) }] : wiecej),
    ].filter(Boolean);
  }
  function menuGrupy(klucz) {
    const ids = rzeczy.filter((r) => r.rodzina === klucz || (ck && ck.dzielnice.some((D) => D.klucz === klucz && D.czlonkowie.includes(r.id)))).map((r) => r.id);
    // klucz dzielnicy w stanie ciekłym to „r:<rodzina>”: nagłówek bierze nazwę rodziny, nie klucz (R2: „R:CIALO”)
    const rodzina = String(klucz || '').replace(/^r:/, ''), D0 = ck && ck.dzielnice.find((D) => D.klucz === klucz);
    const nazwaGrupy = nazwyRodzin.get(rodzina) || (D0 && D0.nazwa) || (klucz === 'drobne' ? t_('drobne') : rodzina || t_('Bez rodziny'));
    const kontekst = { klucz, ids };
    const zReki = ids.filter((i) => zapis.miejsca().has(i));
    return [
      { head: nazwaGrupy + ' · ' + ids.length },
      { label: t_('Zaznacz całą rodzinę'), desc: t_('potem ciągnięcie niesie je razem, a prawy klik na jednej daje słowo przy wszystkich'), act: () => { zaznaczone = new Set(ids); if (t === 0) reka.zaznacz(ids); odswiezKarty(); } },
      { label: t_('Przybliż tę rodzinę'), desc: t_('Home wraca do całości'), act: () => przyblizRodzine(ids, klucz) },
      ...(klucz === 'drobne' || !P.nazwij ? [] : [
        { label: t_('Zmień nazwę rodziny…'), icon: 'pencil', act: () => P.nazwij(t_('Nazwa rodziny'), nazwyRodzin.get(rodzina) || nazwaGrupy, (n) => { if (n && n !== nazwaGrupy) dajRodzine([], rodzina, t_('nazwa rodziny: {0}', n), n === zDanych.rodziny.get(rodzina) ? '' : n); }, punktMenu) },
        /^moja:/.test(rodzina) ? { label: t_('Rozwiąż tę rodzinę'), desc: t_('każdy projekt wraca do swojej'), icon: 'reset', act: () => dajRodzine(rzeczy.filter((r) => r.rodzina === rodzina).map((r) => r.id), null, t_('rozwiązana rodzina: {0}', nazwaGrupy)) } : null,
      ]),
      klucz !== 'drobne' && ids.length > 1 ? { label: t_('Zrób z niej teczkę'), desc: t_('jeden kafel zamiast {0}; dwuklik otwiera', ids.length), icon: 'teczka', act: () => nowaTeczka(ids, null, nazwaGrupy) } : null,
      pozycjaSlowa(ids, 'rodzina'),
      t >= 0.5 ? pozycjaMiary() : null,
      zReki.length ? { label: t_('Wróć pod regułę: cała rodzina'), act: () => zastosujZmiany(zReki.map((i) => M.podRegule(i)), t_('rodzina pod regułę')) } : null,
      { label: t_('Pokaż wszystko'), hint: 'Home', act: () => pokazWszystko() },
      ...POZYCJE_MENU.grupa.map((f) => { try { return f(kontekst); } catch { return null; } }),
    ].filter(Boolean);
  }
  function przyblizRodzine(ids, klucz) {
    if (t >= 0.5 && ck) {
      const D = ck.dzielnice.find((d) => d.klucz === klucz);
      if (D) { const r = D.prostokat, k = tnij(Math.min(okno.w / r.w, okno.h / r.h) * 0.96, 1, 8); ustawLupeAnim({ k, x: r.x + r.w / 2 - okno.w / (2 * k), y: r.y + r.h / 2 - okno.h / (2 * k) }); }
      return;
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) { const r = reka.rzeczy.get(id); if (!r) continue; x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
    if (!(x1 > x0)) return;
    const k = tnij(Math.min((okno.w - 48) / (x1 - x0), (okno.h - 72) / (y1 - y0)), reka.u.kMin || 0.05, 4);
    kameraDo({ k, x: (x0 + x1) / 2 - okno.w / 2 / k, y: (y0 + y1) / 2 - okno.h / 2 / k + 10 / k });
  }
  // „Pokaż, gdzie to stoi” (15 XII: nowy projekt, rozmowa o rzeczy): widok jedzie do rzeczy i rzecz błyska ramką.
  // false, gdy tej rzeczy tu nie ma; wołający pokazuje ją wtedy inaczej (karta projektu).
  function pokazRzecz(id) {
    if (!poId.has(id) || !(okno.w > 0)) return false;
    if (t >= 0.5 && ck) {
      const q = ck.prostokaty.get(id);
      if (!q) return false;
      const k = q.w < 140 || q.h < 80 ? tnij(Math.max(180 / q.w, 110 / q.h), 1, 5) : lupa.k; // drobny kafel podjeżdża bliżej
      if (k > 1) ustawLupeAnim({ k, x: q.x + q.w / 2 - okno.w / (2 * k), y: q.y + q.h / 2 - okno.h / (2 * k) });
    } else {
      const r = reka && reka.rzeczy.get(id);
      if (!r) return false;
      const k = tnij(Math.max(reka.kam.k, 0.9), 0.05, Math.min(okno.w / r.w, okno.h / r.h) * 0.6);
      kameraDo({ k, x: r.x + r.w / 2 - okno.w / 2 / k, y: r.y + r.h / 2 - okno.h / 2 / k });
    }
    setTimeout(() => {
      const el = karty.get(id)?.el;
      if (!el || !el.isConnected) return;
      const ramka = h('span', { class: 'prz-wskaz', 'aria-hidden': 'true' });
      ramka.style.cssText = 'position:absolute;inset:0;border:4px solid var(--hand,#ffb02e);border-radius:inherit;pointer-events:none;z-index:9';
      el.append(ramka);
      const ruchStrony = document.documentElement.dataset.motion; // Jaskinia rozstrzyga sama (00-base.js, ruchMniej)
      const spokojnie = ruchStrony ? ruchStrony === 'less' : matchMedia('(prefers-reduced-motion: reduce)').matches;
      const a = ramka.animate(spokojnie ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }, { opacity: 0 }], { duration: 2400, easing: 'ease-in-out' });
      a.onfinish = a.oncancel = () => ramka.remove();
    }, 360);
    return true;
  }
  function menuPustego() {
    const zazn = zaznaczenie(), sameSkroty = !rzeczy.some((r) => r.repo), ramkowe = t === 0 && !P.telefon;
    // Pierwszy ekran menu to to, po co się tu klika; reszta stoi pod „Więcej” (obca ręka, 24 XII: „zasłania górę ekranu i ucina się na dole”)
    const wiecej = [
      pozycjaMiary(),
      sameSkroty ? null : { label: t_('Mozaika od nowa z moich miejsc'), desc: t_('kafle ułożą się tak, jak leżą karty w stanie stałym; Ctrl+Z oddaje mozaikę'), act: () => { regula = M.nadmuchajOdNowa(regula, kont()); przeliczCiekly(); poZmianieUkladu(t_('nadmuchanie od nowa'), { reguleJuzMam: true }); } },
      sameSkroty ? null : { label: t_('Niech Start ułoży wszystko od nowa'), desc: t_('wszystko, co ułożyła ręka, wraca na miejsca od Startu; Ctrl+Z oddaje układ'), act: () => {
        const zm = [...zapis.miejsca().keys()].map((i) => M.podRegule(i));
        if (zm.length) zapis.aktReki(zm);
        przeliczStaly();
        regula = M.nadmuchajOdNowa(M.bezPoprawek(regula), kont());
        przeliczCiekly();
        poZmianieUkladu(t_('ułożenie od nowa'), { reguleJuzMam: true });
      } },
      ...(t < 0.5 ? [sameSkroty ? null : { sep: true }, ...pozycjePrzelacznikow()] : []),
      { sep: true },
      P.otworz ? { label: t_('Strojenie: mięsistość i wygląd (okno obok)'), act: () => P.otworz('strojenie') } : null,
      P.mozeStart ? { label: P.startTutaj() ? t_('Jaskinia otwiera się na „Start” (kliknij: tam, gdzie ją zostawię)') : t_('Otwieraj Jaskinię na zakładce „Start”'), desc: P.startTutaj() ? null : t_('po wejściu na stronę od razu ta zakładka, nie ostatnio oglądana'), icon: P.startTutaj() ? 'check' : null, act: () => { P.startTutaj(!P.startTutaj()); rysujPasek(); } } : null,
      ...POZYCJE_MENU.puste.map((f) => { try { return f({ t }); } catch { return null; } }),
    ].filter(Boolean);
    const pol = pozycjePolozenia(punktMenu), oddajZ = pol.find((x) => x.icon === 'reset'), polozenie = pol.filter((x) => x !== oddajZ), nowyP = P.mozeNowyProjekt && P.mozeNowyProjekt() ? { label: t_('Zacznij tu nowy projekt…'), desc: t_('nazwa i jedno zdanie; stanie między pozostałymi'), act: () => P.nowyProjekt(punktMenu) } : null;
    // Z6: projekt zaczyna się tu, gdzie kliknął; okno daje powłoka (55d-nowy-projekt.js), bez niej pozycji nie ma
    const reszta = [oddajZ, pozycjaSlowa(zazn, 'zaznaczone'), zazn.length > 1 ? pozycjaRodziny(zazn) : null, nowyP, { label: t_('Pokaż wszystko'), hint: 'Home', act: () => pokazWszystko() }].filter(Boolean);
    const dalej = [...(ramkowe ? reszta : []), ...(ramkowe && reszta.length && wiecej.length ? [{ sep: true }] : []), ...wiecej];
    return [
      ...polozenie,
      ramkowe ? { label: t_('Nowa ramka tutaj'), desc: t_('albo przeciągnij prawym po pustym'), icon: 'frame', act: () => { const q = swiat(naEkranie(punktMenu)); nowaRama({ x: q.x, y: q.y, w: 320, h: 220 }); } } : null,
      { sep: true },
      ...(t < 0.5 && !ekranTel ? [pozycjaUloz(), pozycjaWielkosciIkon(zazn)] : []),
      t < 0.5 ? pozycjaTla() : pozycjaLuzem(), // tło widać tylko na pulpicie: w mozaice kafle przykrywają je całe
      ...pozycjeUkladu(),
      ekranTel && t < 0.5 && regula.telefon ? { label: t_('Kolejność od nowa'), desc: t_('na górze to, co położyłeś, niżej rodzina po rodzinie'), icon: 'reset', act: () => { const { telefon: _t, ...R } = regula; regula = R; poZmianieUkladu(t_('kolejność na telefonie'), { reguleJuzMam: true }); } } : null,
      ...(ramkowe ? [] : reszta),
      ...(P.podmenu ? [{ label: t_('Więcej…'), desc: t < 0.5 ? t_('pokaż wszystko, ramki rodzin, strojenie') : t_('ułożenie od nowa, strojenie'), icon: 'more', sub: (b) => P.podmenu(b, dalej) }] : [{ sep: true }, ...dalej]),
    ].filter(Boolean);
  }

  // --- pasek okna (mały i ściśnięty) --------------------------------------------------------------------------------
  const guzikTryb = h('button', { class: 'jk-tb prz-g prz-tryb', type: 'button', title: t_('Stały | ciekły (K); drugie naciśnięcie wraca'), onclick: (e) => przelacz(e.clientX, e.clientY) });
  const suwak = h('input', { class: 'prz-suwak', type: 'range', min: '0', max: '1000', step: '1', value: String(Math.round(t * 1000)), 'aria-label': t_('Przejście stały ↔ ciekły'), title: t_('Przejście: każdy punkt da się zatrzymać. Kreska: od niej ręka układa mozaikę.') });
  // Klik w suwak jedzie do bliższego końca. Zatrzymać w połowie drogi można, ciągnąc; zwykły klik zostawiał kafle jedne na drugich (obca ręka, 24 XII), a Ctrl+Z milczał, bo klawisze trzymał suwak.
  let suwOd = null; suwak.addEventListener('pointerdown', (e) => { suwOd = e.clientX; });
  suwak.addEventListener('pointerup', (e) => { const klik = suwOd !== null && Math.abs(e.clientX - suwOd) < 5; suwOd = null; if (klik) naStan(Number(suwak.value) >= 500 ? 1 : 0, 360); ostatniaMysz = performance.now(); setTimeout(() => scena.focus({ preventScroll: true }), 0); });
  suwak.addEventListener('input', () => ustawT(Number(suwak.value) / 1000));
  const prog = h('i', { class: 'prz-prog', 'aria-hidden': 'true' });
  const suwakBox = h('span', { class: 'prz-suwak-box' }, suwak, prog);
  const MIARY = [['a28', 'aktywność 28 dni'], ['a90', 'aktywność 90 dni'], ['c', 'wszystkie commity'], ['br', 'liczba gałęzi'], ['eq', 'równo']];
  const wybMiary = h('select', { class: 'jk-sel-in prz-miara', 'aria-label': t_('Rozmiar') }, MIARY.map(([v, tx]) => h('option', { value: v, text: t_(tx) })));
  wybMiary.addEventListener('change', () => {
    regula = { ...regula, miara: wybMiary.value };
    P.zapiszOko({ miara: wybMiary.value });
    przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('rozmiar według: {0}', wybMiary.selectedOptions[0].text), { reguleJuzMam: true });
  });
  const pole = h('input', { class: 'prz-szukaj', type: 'search', placeholder: t_('szukaj'), 'aria-label': t_('Szukaj: niepasujące gasną w miejscu') });
  pole.addEventListener('input', () => { szukaj = pole.value; odswiezKarty(); });
  // Esc czyści i oddaje klawiaturę przestrzeni, Enter zaznacza to, co pasuje. Do 24 XII pole trzymało klawisze po Esc i następne skróty wpadały do niego (obca ręka: „+-0fghnt”)
  pole.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.isComposing || (e.key !== 'Escape' && e.key !== 'Enter')) return;
    e.preventDefault(); const ids = e.key === 'Enter' && szukaj.trim() ? rzeczy.filter((r) => M.pasuje(r, szukaj)).map((r) => r.id) : null;
    pole.value = ''; szukaj = ''; ostatniaMysz = performance.now(); scena.focus({ preventScroll: true });
    if (ids) { ustawZaznaczone(ids); powiedzWOknie(ids.length ? t_('Zaznaczone: {0}. Ciągnięcie niesie je razem.', ids.length) : t_('Nic takiego tu nie ma.')); } else odswiezKarty();
  });
  const ikona = (d) => { const s0 = document.createElementNS(SVGNS, 'svg'); s0.setAttribute('viewBox', '0 0 16 16'); s0.setAttribute('aria-hidden', 'true'); const p0 = document.createElementNS(SVGNS, 'path'); p0.setAttribute('d', d); s0.append(p0); return s0; };
  const IK = { uklady: 'M1.5 2.5h7v6h-7zM10.5 2.5h4v3h-4zM10.5 7.5h4v6h-4zM1.5 10.5h7v3h-7z', osobno: 'M2 3h5v5H2zM9 8h5v5H9z', razem: 'M2 3h5v5H2zM9 8h5v5H9zM7 5.5h2.5V8', ustepuje: 'M1.5 5h6v6h-6zM10 6.5l3 1.5-3 1.5M9 8h4', stoi: 'M1.5 5h6v6h-6zM9.5 5h5v6h-5z' };
  const guzikWiaz = h('button', { class: 'jk-tb prz-g prz-ik', type: 'button', onclick: () => { regula = { ...regula, wiazanie: regula.wiazanie === 'razem' ? 'osobno' : 'razem' }; poZmianieUkladu(t_('tryb mozaiki'), { reguleJuzMam: true }); } });
  const guzikStyk = h('button', { class: 'jk-tb prz-g prz-ik', type: 'button', onclick: () => ustawRegule('styk', !stykT()) });
  const zdanieZapisu = h('span', { class: 'prz-zapis', role: 'status' });
  // „gość: tylko w tej przeglądarce” prowadzi do drzwi właściciela (te same co w oknie słowa; R2, 15 XII)
  zdanieZapisu.addEventListener('click', () => { if (zdanieZapisu.classList.contains('drzwi') && P.wejdz) P.wejdz(); });
  // wieść: jedno krótkie zdanie w pasku okna o tym, co się właśnie stało (zamiana, nowe dane, K bez celu); gaśnie samo,
  // nie wyskakuje w rogu ekranu (R2, 15 XII: po zamianie nic na ekranie nie mówiło, co się stało)
  const wiesc = h('span', { class: 'prz-wiesc', role: 'status', 'aria-live': 'polite', hidden: true });
  // ta sama wieść cała, pod paskiem, gdy w nim się nie mieści („Ctrl+Z co…”, obca ręka 24 XII); w pasku nie stoi wtedy jej kawałek
  const wiescCala = h('div', { class: 'prz-wiesc prz-wiesc-cala', hidden: true, 'aria-hidden': 'true' }); root.append(wiescCala);
  let wiescT = 0;
  function powiedzWOknie(tx, ms = 6000) {
    clearTimeout(wiescT); if (P.telefon) tx = tx.replace(/Ctrl\+Z (oddaje|cofa)/, t_('„Cofnij” u góry $1')); // na telefonie nie ma klawiszy
    wiesc.textContent = tx; wiesc.title = tx; wiesc.hidden = false; wiesc.classList.remove('gasnie', 'cala'); wiescCala.hidden = true;
    requestAnimationFrame(() => { if (wiesc.hidden || !wiesc.isConnected || (wiesc.offsetWidth > 0 && wiesc.scrollWidth <= wiesc.clientWidth + 1)) return; wiescCala.textContent = tx; wiescCala.hidden = false; wiescCala.classList.remove('gasnie'); wiesc.classList.add('cala'); });
    wiescT = setTimeout(() => { wiesc.classList.add('gasnie'); wiescCala.classList.add('gasnie'); wiescT = setTimeout(() => { wiesc.hidden = wiescCala.hidden = true; }, 400); }, ms);
  }
  const guzikPomoc = h('button', { class: 'jk-tb prz-g prz-pyt', type: 'button', text: '?', 'aria-pressed': 'false', 'aria-label': t_('Tryb „?”: co jest czym i jakim gestem się to rusza'), title: t_('Co jest czym? Najedź na element (klawisz ?)'), onclick: () => ustawPomoc(!pomoc) });
  for (const [e, tx] of [[guzikTryb, 'Przełącznik stały | ciekły (K). Drugie naciśnięcie wraca.'], [suwakBox, 'Suwak przejścia: każdy punkt między stałym a ciekłym da się zatrzymać. Kreska: od niej ręka układa mozaikę.'],
    [wybMiary, 'Rozmiar: co robi rzecz większą w obu stanach (aktywność, commity, gałęzie albo po równo).'], [pole, 'Szukaj: niepasujące gasną w miejscu, nic się nie przestawia. Esc czyści.'],
    [guzikWiaz, 'Mozaika osobno albo razem z miejscami stałymi: czy zamiana w mozaice przestawia też Twoje miejsca w stanie stałym.'], [guzikStyk, 'Sąsiad ustępuje (karta położona na innej odsuwa ją na wolne miejsce) albo stoi (karty mogą na siebie nachodzić).'],
    [zdanieZapisu, 'Stan zapisu jednym zdaniem; pełne zdanie w podpowiedzi.'], [guzikPomoc, 'Ten tryb: najedź na element, żeby zobaczyć, czym jest. Esc albo ? wyłącza.']]) e.dataset.pomoc = t_(tx);
  // „Układy”: imię tego, który widać; klik albo U otwiera pas z obrazkami (uklady.mjs)
  const guzikUklad = h('button', { class: 'jk-tb prz-g prz-ukl', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: () => pasU && pasU.przelacz() });
  guzikUklad.dataset.pomoc = t_('Układy: Twoje ułożenia Startu obok siebie i gotowe wzory. Najedź na obrazek, a zobaczysz go na swoich projektach; klik go bierze. Klawisz U.');
  const pasU = uklady ? utworzPasUkladow({ h, box, P, t_, uklady, guzik: guzikUklad, powiedz: (tx) => powiedzWOknie(tx), ikona: () => ikona(IK.uklady),
    okno: () => okno, oknoPulpitu, teraz: () => ({ ...(podglad ? { miejsca: Object.fromEntries(zapis.miejsca()), grupy: [...zapis.grupy().values()], regula: kopia(podglad.regula), t: podglad.t } : migawka()) }), znak: () => { const R = podglad ? podglad.regula : regula; return R && R.uklad && R.uklad.id ? R.uklad : null; },
    podejrzyj, wez: wezUklad, nazwij: nazwijUklad, prostokaty: prostokatyUkladu, zWzoru, barwa: (id) => { const k = karty.get(id); return (k && k.zyOst) || 'var(--rule-2)'; }, poPodgladzie: () => { ostatniaMysz = performance.now(); scena.focus({ preventScroll: true }); }, naWysokosc: cofnijScene }) : null;
  if (!pasU) guzikUklad.hidden = true;
  const guzikPoloz = h('button', { class: 'jk-tb prz-g prz-ik prz-pol-g', type: 'button', 'aria-label': t_('Połóż coś na Starcie'), title: t_('Połóż na Starcie: okno, grę, pracę, narzędzie, rozmowę, karteczkę (to samo daje prawy klik w pustym miejscu)'), onclick: (e) => { const b = e.currentTarget.getBoundingClientRect(); P.menu(pozycjePolozenia(null), { x: b.left, y: b.bottom + 4 }); } }, ikona('M8 3v10 M3 8h10'));
  guzikPoloz.dataset.pomoc = t_('Połóż coś na Starcie: okno, grę, pracę, narzędzie, rozmowę, karteczkę. Obrazek, link albo tekst możesz też wkleić (Ctrl+V) albo upuścić.');
  const guzikLuzem = h('button', { class: 'jk-tb prz-g prz-luz', type: 'button', onclick: () => { if (!pasU) return; if (guzikLuzem.dataset.tryb === 'mozaika') pasU.doZrodla(); else pasU.puscLuzem(); } });
  guzikLuzem.dataset.pomoc = t_('Mozaika staje się pulpitem: kafle zostają, gdzie są, ale odtąd kładziesz każdy, gdzie chcesz, i między nimi, co chcesz.');
  pasek.replaceChildren(guzikUklad, guzikPoloz, guzikLuzem, guzikTryb, suwakBox, wybMiary, pole, guzikWiaz, guzikStyk, guzikPomoc, zdanieZapisu, wiesc);
  wiesc.dataset.pomoc = t_('Wieść: jednym zdaniem, co się właśnie stało w Przestrzeni (zamiana, nowe dane). Gaśnie sama; Ctrl+Z cofa ruch ręki.');
  // pusty pulpit mówi, co z nim zrobić; znika z pierwszą rzeczą
  let pustoEl = null;
  function rysujPusto() {
    const puste = !rzeczy.length; if (puste === !!pustoEl) return; if (!puste) { pustoEl.remove(); pustoEl = null; return; }
    if (P.pusto) { pustoEl = h('div', { class: 'prz-pusto cicho' }, h('p', { text: P.pusto() })); root.append(pustoEl); return; }
    pustoEl = h('div', { class: 'prz-pusto' }, h('div', null, h('b', { text: t_('Pusty pulpit') }), h('span', { text: t_('Leży na nim tylko to, co położysz: okno, gra, praca, rozmowa, karteczka. Prawy klik kładzie, dwuklik w pustym miejscu pisze, a obrazek, link i tekst możesz wkleić.') }), h('br'), h('button', { class: 'btn', type: 'button', text: t_('Połóż coś…'), onclick: (e) => { e.stopPropagation(); const b = scena.getBoundingClientRect(), at = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; if (P.wybierzDoPolozenia) P.wybierzDoPolozenia(at, (w) => poloz(w, at), { zdjete: zdjeteProjekty(), oddaj: (id) => oddaj([id], at) }); } })));
    root.append(pustoEl);
  }
  function rysujLuzem(cel) {
    const s = pasU && cel < 0.5 ? pasU.zrodlo() : null, tr = !pasU ? '' : cel >= 0.5 ? 'luzem' : s ? 'mozaika' : ''; guzikLuzem.hidden = !tr; const kl = tr + '|' + (s ? s.nazwa : ''); if (guzikLuzem.dataset.kl === kl) return; guzikLuzem.dataset.kl = kl; guzikLuzem.dataset.tryb = tr;
    guzikLuzem.replaceChildren(ikona(tr === 'mozaika' ? 'M2 2.5h5.5v11H2zM9 2.5h5v5H9zM9 9h5v4.5H9z' : 'M2 2.5h5v5H2zM9.5 4h4.5v4.5H9.5zM4 9.5h5v4.5H4z'), h('span', { text: tr === 'mozaika' ? t_('Mozaika') : t_('Puść luzem') }));
    guzikLuzem.title = tr === 'mozaika' ? t_('Wróć do mozaiki „{0}”; ten pulpit zostaje tak, jak leży, i wraca tym samym guzikiem.', s.nazwa) : t_('Puść kafle luzem: zostają, gdzie są, a od teraz każdy jeździ osobno, jak okna na pulpicie. To nowy układ, ten czeka obok.');
  }
  function rysujPasek() {
    rysujPusto(); tlo.pokaz(regula && regula.tlo);
    if (P.poRegule) P.poRegule(); // panel „Skład kafli” mówi to samo co kafle, także po Ctrl+Z i po zmianie z innego urządzenia
    const cel = tAnim ? tAnim.do : t, RU = podglad ? podglad.regula : regula, imieU = (RU && RU.uklad && RU.uklad.nazwa) || t_('Mój Start');
    if (guzikUklad.dataset.imie !== imieU) { guzikUklad.dataset.imie = imieU; guzikUklad.replaceChildren(ikona(IK.uklady), h('span', { class: 'prz-ukl-n', text: t_('Układ') }), h('span', { text: imieU })); guzikUklad.title = t_('Układ: {0}. Klik albo U: Twoje układy i gotowe wzory.', imieU); guzikUklad.setAttribute('aria-label', guzikUklad.title); }
    if (pasU) pasU.odswiez(); rysujLuzem(cel);
    guzikTryb.textContent = cel >= 0.5 ? t_('ciekły') : t_('stały');
    guzikTryb.setAttribute('aria-pressed', String(cel >= 0.5));
    if (!tAnim) suwak.value = String(Math.round(t * 1000));
    prog.style.left = `calc(${progReki() * 100}% - 1px)`;
    wybMiary.value = miara();
    guzikWiaz.replaceChildren(ikona(regula.wiazanie === 'razem' ? IK.razem : IK.osobno));
    guzikWiaz.setAttribute('aria-label', regula.wiazanie === 'razem' ? t_('mozaika: razem z miejscami') : t_('mozaika: osobno'));
    guzikWiaz.title = regula.wiazanie === 'razem' ? t_('Zamiana w mozaice przestawia też miejsca stałe. Kliknij: osobno.') : t_('Mozaika ma własną pamięć, miejsca stałe nietknięte. Kliknij: razem z miejscami.');
    guzikWiaz.setAttribute('aria-pressed', String(regula.wiazanie === 'razem'));
    guzikStyk.replaceChildren(ikona(stykT() ? IK.ustepuje : IK.stoi));
    guzikStyk.setAttribute('aria-label', stykT() ? t_('sąsiad ustępuje') : t_('sąsiad stoi'));
    guzikStyk.title = stykT() ? t_('Sąsiad ustępuje: niesiona karta odpycha te, w które trąca, a położona na innej odsuwa ją na najbliższe wolne miejsce. Kliknij: karty mogą na siebie nachodzić.') : t_('Sąsiad stoi: karty mogą na siebie nachodzić. Kliknij: sąsiad ustępuje (karta położona na innej odsuwa ją).');
    guzikStyk.setAttribute('aria-pressed', String(stykT()));
    // na pulpicie wielkości są z ręki, a mozaiki nie ma: miara i wiązanie mozaiki oddają miejsce temu, co pasek mówi (obie dalej stoją w menu okna „…”)
    wybMiary.hidden = guzikWiaz.hidden = cel === 0 && RU && RU.twarz === 'kafel';
    const s = zapis.stan();
    let z = s.zdanie || '';
    if (P.bezDomu) z = t_('bez domu: układ żyje tylko w tej karcie');
    else if (!z) z = s.wKolejce ? t_('zapisze się w domu po chwili ciszy') : s.zapisano ? t_('zapisane w domu') : s.tryb === 'dom' ? t_('w domu') : String(s.tryb || '');
    if (s.ustapioneZdanie) z = s.ustapioneZdanie;
    // w pasku krótko (pełne zdanie w podpowiedzi): pasek ma być mały, a przy 1366 nic nie może być ucięte
    const KROTKO = { gosc: t_('gość: tylko w tej przeglądarce'), 'tylko-odczyt': t_('tylko do odczytu'), 'czeka-na-wejscie': t_('wejdź, żeby zapisać') };
    const krotko = s.ustapioneZdanie ? t_('ustąpiło: zobacz pas na dole') : P.bezDomu ? t_('bez domu: tylko w tej karcie') : KROTKO[s.tryb] || (/^oszczędnie/.test(z) ? t_('oszczędnie: co 5 minut') : z);
    zdanieZapisu.textContent = krotko;
    const doDrzwi = s.tryb === 'gosc' && !P.bezDomu && !!P.wejdz;
    zdanieZapisu.classList.toggle('drzwi', doDrzwi);
    zdanieZapisu.title = z + (s.powod ? ' · ' + t_('powód: {0}', s.powod) : '') + (doDrzwi ? ' · ' + t_('Kliknij: wejdź jako właściciel') : '');
    // spór dwóch urządzeń: pełne zdanie w wąskim pasie na dole okna z guzikiem „przywróć moje”
    spor.hidden = !s.ustapioneZdanie;
    sporZdanie.textContent = s.ustapioneZdanie || '';
  }
  // Kilka okien Przestrzeni naraz (emergencja, 10 XII): zapis jest wspólny dla strony, więc zmiana z drugiego okna
  // (albo z domu po doganianiu) przychodzi tu jako „cudza”: odcisk dokumentu po własnej zmianie odróżnia jedno od drugiego.
  let odcisk = '';
  const odciskTeraz = () => JSON.stringify(zapis.dokument || null);
  const zapamietajOdcisk = () => { odcisk = odciskTeraz(); };
  // Zmiana z innego urządzenia albo cofnięcie po przeładowaniu: reguła, stan i kamera wchodzą razem, i nigdy pod ręką, która coś niesie
  let odmowiono = false; // pulpit nie przyjął zmiany (jest pełny): to, co na ekranie, wraca do zapisanego, choć zapisany dokument ani drgnął
  function zDomu() {
    if (odciskTeraz() === odcisk && !odmowiono) return; if (!podglad && (mGest || (reka && (reka.gest || reka.szczyp)))) { setTimeout(zDomu, 160); return; } odmowiono = false;
    const R0 = zapis.obraz().regula, inny = !!R0 && znakUkladu(R0) !== znakUkladu(podglad ? podglad.regula : regula); if (R0) { if (podglad) podglad.regula = R0; else regula = R0; } naDane();
    if (inny && !podglad && R0.uklad && ok(R0.uklad.t)) { naStan(R0.uklad.t); if (R0.uklad.t === 0) kameraUkladu(); }
    if (P.stanWDokumencie && !podglad) { const tU = (zapis.obraz().uklad || {}).t; if (ok(tU) && tU !== (tAnim ? tAnim.do : t)) naStan(tU); }
  }
  const odZapisu = zapis.naZmiane ? zapis.naZmiane((s) => { if (s && s.odmowa) odmowiono = true; rysujPasek(); queueMicrotask(zDomu); }) : null;
  zapamietajOdcisk();

  // --- rozmiar okna -----------------------------------------------------------------------------------------------
  // Stan stały po zmianie kształtu okna (jego nagranie, 24 XII: po każdym przestawieniu Rozmowy Start zostawał ucięty i poprawiał go ręką): jeśli przedtem widać było wszystko,
  // kamera dobiera się sama, w obie strony, dopóki jej nie ruszy. Przybliżony kawałek zostaje, jaki był.
  let kamSama = null, kamPrzed = null; const taKamera = (a, b) => !!a && !!b && Math.abs(a.k - b.k) < 1e-4 && Math.abs(a.x - b.x) * a.k < 1 && Math.abs(a.y - b.y) * a.k < 1;
  const widacWszystko = (o) => { const c = reka.kam; return [...reka.rzeczy.values()].every((r) => (r.x - c.x) * c.k >= -2 && (r.y - c.y) * c.k >= -2 && (r.x + r.w - c.x) * c.k <= o.w + 2 && (r.y + r.h - c.y) * c.k <= o.h + 2); };
  function zmierzOkno() {
    // miary układu, nie oka: okno w drodze (jaskinia/58d-cialo.js) jest przez chwilę przeskalowane, a pytamy tylko raz, na początku drogi
    if (root.offsetWidth > 0) root.classList.toggle('z-pasem', !P.pasPowloki && root.offsetWidth >= 640 && root.offsetHeight >= 340); // przed pomiarem sceny: pas zabiera jej dół
    const n = { w: scena.offsetWidth, h: scena.offsetHeight };
    if (cofniete) cofnijScene(cofniete);
    if (P.pasPowloki && !(n.w > 0)) return false; // pulpit innej zakładki na ekranie: tego nie widać, więc nic się nie przelicza i kamera czeka
    if (n.w === okno.w && n.h === okno.h) return false;
    const pierwszy = !okno.w, spokoj = !pierwszy && !podglad && reka && !reka.gest, zNas = spokoj && taKamera(reka.kam, kamSama), sama = zNas || (spokoj && widacWszystko(okno));
    if (sama && !zNas) kamPrzed = { w: okno.w, h: okno.h, kam: { ...reka.kam } }; // ten sam kształt okna oddaje ten sam widok, co do piksela
    okno = n; if (P.telefon) { przeliczStaly(); przekazStanDoReki(); }
    wyg.ustawKroj(getComputedStyle(root).getPropertyValue('--prz-kroj').trim() || getComputedStyle(root).fontFamily);
    przeliczCiekly();
    if (pierwszy) { if (!reka) budujReke(); if (!kam0 || kamObca()) dopasujKamere(); }
    granicaOddalenia();
    if (sama && (zNas || !widacWszystko(okno))) { kamAnim = null; const c = kamPrzed && kamPrzed.w === okno.w && kamPrzed.h === okno.h ? { ...kamPrzed.kam } : celPokazWszystko(); if (c) reka.kam = c; kamSama = { ...reka.kam }; }
    if (lupa.k > 1) ustawLupe(lupa);
    for (const id of poId.keys()) plyna.delete(id);
    popros(); teczka.ustaw();
    return true;
  }
  // pas na dole (legenda i przybliżenie) tylko w oknie, które go udźwignie; scena kończy się nad nim
  const ro = new ResizeObserver(() => zmierzOkno());
  ro.observe(scena); ro.observe(root);
  budujReke();
  zmierzOkno();
  rysujPasek();
  // kamera stanu stałego wraca po odświeżeniu (store.views okna)
  const zapiszKamere = () => { if (reka) P.ustawWidok({ ...(P.widok() || {}), kam: { ...reka.kam, o: [okno.w, okno.h] }, lupa }); };
  let kamCzas = 0;
  const kamPetla = setInterval(() => { if (!reka || podglad) return; const k = JSON.stringify(reka.kam); if (k !== kamCzas) { kamCzas = k; zapiszKamere(); } }, 1500);

  // --- dane od nowa (53-dane-zywe.js: dokument domu zmienił się na żywo) --------------------------------------------
  function naDane() {
    if (podglad || mGest || (reka && (reka.gest || reka.szczyp))) { daneCzekaja = true; return; } // nic nie przerywa ruchu ręki ani podglądu układu
    // R2 (15 XII): w nagraniu Jozza kafel Coopege urósł bez gestu (t 36–39, 238 → 297 commitów): to dane żywe przeliczyły
    // mozaikę. Zostaje płynne przejście, ale okno mówi w pasku, co urosło albo zmalało i dlaczego.
    const przed = new Map(rzeczy.map((r) => [r.id, r.miary ? r.miary[miara()] : null])), celePrzed = new Map(ostatnieCele);
    odswiezDane();
    pamiecImion.clear();
    przeliczStaly(); przeliczCiekly();
    przekazStanDoReki();
    plynWszystko(); zapamietajOdcisk(); popros();
    granicaOddalenia(); teczka.odswiez();
    // co zmieniło wielkość na ekranie (po przeliczeniu: cele po następnej klatce); mówimy o największej zmianie
    requestAnimationFrame(() => requestAnimationFrame(() => {
      let naj = null;
      for (const [id, a] of celePrzed) { const b = ostatnieCele.get(id); if (!b || !(a.w * a.h > 0)) continue; const z = (b.w * b.h) / (a.w * a.h); if (Math.abs(Math.log(z)) > 0.12 && (!naj || Math.abs(Math.log(z)) > Math.abs(Math.log(naj.z)))) naj = { id, z }; }
      if (!naj) return;
      const r = poId.get(naj.id), m0 = przed.get(naj.id), m1 = r && r.miary ? r.miary[miara()] : null;
      if (!(ok(m0) && ok(m1) && m0 !== m1)) return; // zmiana z innego okna albo urządzenia, nie z danych: o niej mówi pas sporu
      const ile = ` (${Math.round(m0)} → ${Math.round(m1)})`;
      powiedzWOknie(naj.z > 1 ? t_('Przyszły nowe dane: „{0}” ma teraz większy kafel (miara {1}).', r ? r.nazwa : naj.id, ile.trim().slice(1, -1)) : t_('Przyszły nowe dane: „{0}” ma teraz mniejszy kafel (miara {1}).', r ? r.nazwa : naj.id, ile.trim().slice(1, -1)), 8000);
    }));
  }

  // --- ten sam silnik pod inną zakładką (54c-podloga.js) --------------------------------------------------------------
  // `odloz` domyka na starym dokumencie to, co ręka ma jeszcze otwarte; `innyDokument` czyta nowy. Nic nie płynie z jednego pulpitu na drugi: inna zakładka to inne miejsce
  function odloz() {
    if (pisana) pisana.zostaw(); if (pasU && pasU.otwarty()) pasU.zamknij(); podejrzyj(null, 0); teczka.zamknij(false); ustawPomoc(false);
    if (mGest) { if (mGest.rodzaj === 'linia') { regula = mGest.r0; przeliczCiekly(); } anulujGest(); } if (reka && (reka.gest || reka.szczyp)) reka.anulowanie();
    if (tAnim) { t = tAnim.do; tAnim = null; zapiszT(); } kamAnim = null; if (okno.w > 0) zapiszKamere();
  }
  function innyDokument() {
    const o = zapis.obraz(), w = P.widok() || {}, K = w.kam && ok(w.kam.k) ? w.kam : null; regula = o.regula || { v: 1, miara: 'a28', grupuj: 'rodzina', z: 'miejsca' };
    zaznaczone = new Set(); najechana = fokus = lupaDrobnych = liniaPod = niesTel = null; fokusKlaw = nad = false; daneCzekaja = czekaNaReke = false; wRece = new Map(); szukaj = pole.value = '';
    clearTimeout(wiescT); wiesc.hidden = wiescCala.hidden = true; kamAnim = tAnim = kamSama = kamPrzed = null; lupa = { k: 1, x: 0, y: 0 }; postura = null; t = o.uklad && ok(o.uklad.t) ? tnij(o.uklad.t, 0, 1) : 0; bylStaly = t === 0; suwak.value = String(Math.round(t * 1000));
    for (const k of karty.values()) k.el.remove(); karty.clear(); wyswietlane.clear(); plyna.clear(); ostatnieCele = new Map(); pamiecImion.clear();
    wczytajDane(); przeliczStaly(); zmierzOkno(); przeliczCiekly(); budujReke();
    if (okno.w > 0) { if (K && !(Array.isArray(K.o) && (Math.abs(K.o[0] - okno.w) > okno.w * 0.12 || Math.abs(K.o[1] - okno.h) > okno.h * 0.12))) reka.kam = { k: K.k, x: K.x, y: K.y }; else kameraUkladu(); granicaOddalenia(); }
    zapamietajOdcisk(); rysujPasek(); if (zaplanowana) { cancelAnimationFrame(zaplanowana); zaplanowana = 0; } if (okno.w > 0) klatka(performance.now()); else popros(); // od razu, w tej samej klatce co okna: bez mgnienia pustego pulpitu
  }
  // --- pomiar dla scen (przyrząd ręki) -----------------------------------------------------------------------------
  const api = {
    get t() { return t; }, get tAnim() { return !!tAnim; }, get lupa() { return { ...lupa }; }, get okno() { return { ...okno }; }, get regula() { return kopia(regula); },
    get krok() { return krok; }, get punkt() { return punkt ? { ...punkt } : null; }, wiesc: () => (wiesc.hidden ? null : wiesc.textContent), get fokus() { return fokusKlaw ? fokus : null; }, get pomoc() { return pomoc; }, get zaznaczone() { return t === 0 ? reka.stan().zaznaczone : [...zaznaczone]; }, get styk() { return stykT(); },
    rodziny: () => Object.fromEntries([...poId.keys()].map((id) => [id, rodzinaRzeczy(id)])),
    pokazane: () => Object.fromEntries([...wyswietlane].map(([id, r]) => [id, { ...r }])),
    cele: () => Object.fromEntries([...ostatnieCele].map(([id, r]) => [id, { ...r }])),
    ciekly: () => (ck ? { ciecia: ck.ciecia.map((c) => ({ sciezka: c.sciezka, d: c.d, pozycja: c.pozycja, region: c.region })), komorki: Object.fromEntries(ck.komorki), dzielnice: ck.dzielnice.map((D) => ({ klucz: D.klucz, nazwa: D.nazwa, drobne: !!D.drobne, prostokat: D.prostokat, naglowek: D.naglowek, czlonkowie: D.czlonkowie })) } : null),
    staly: () => Object.fromEntries(staly.prostokaty),
    miejsca: () => Object.fromEntries(zapis.miejsca()),
    kamera: () => ({ ...reka.kam }), reka: () => reka, zapis: () => zapis.stan(), licznik: () => zapis.licznik,
    klatki: () => klatki.slice(), czysc: () => { klatki.length = 0; },
    // to, na co w wąskim pasku nie ma miejsca, stoi w menu okna („…”): te same przełączniki, jedna droga (24 XII: na telefonie pół wyboru i cztery guziki za brzegiem)
    menuOkna: () => ({ miara: { teraz: t_(MIARY.find((x) => x[0] === miara())?.[1] || ''), wybor: MIARY.map(([v, tx]) => ({ label: t_(tx), checked: miara() === v, act: () => { wybMiary.value = v; wybMiary.dispatchEvent(new Event('change')); } })) },
      polozenie: pozycjePolozenia(null), uklady: pozycjeUkladu(), tlo: t < 0.5 ? pozycjaTla() : null, luzem: pozycjaLuzem(), mozaika: t < 0.5 && rzeczy.length > 1 ? { label: t_('Mozaika'), hint: 'K', desc: t_('kafle wypełniają cały pulpit; drugie K wraca'), icon: 'grid4', act: () => przelacz() } : null, calosc: { label: t_('Pokaż wszystko'), hint: 'Home', icon: 'fit', act: () => pokazWszystko() }, przelaczniki: [...pozycjePrzelacznikow(), { label: t_('Mozaika razem z miejscami stałymi'), checked: regula.wiazanie === 'razem', act: () => guzikWiaz.click() }, { label: t_('Co jest czym?'), icon: 'info', act: () => guzikPomoc.click() }] }),
    // dla jednej ręki (jaskinia/58c-niesienie.js): teczka pod punktem na ekranie, wkładanie do niej i gdzie na tym pulpicie jest projekt
    teczkaW: (at) => { const p = naEkranie(at); for (const r of rzeczy) { if (!czyTeczka(r.id) && !czyPulpitW(r.id)) continue; const q = ostatnieCele.get(r.id); if (q && p.x > q.x && p.x < q.x + q.w && p.y > q.y && p.y < q.y + q.h) return { id: r.id, nazwa: r.nazwa, ...(czyPulpitW(r.id) ? { pulpit: 1 } : {}) }; } return null; },
    teczkaOtwarta: () => (czyTeczka(teczka.otwarta) ? { id: teczka.otwarta, nazwa: nazwaT(teczka.otwarta) } : null), nadTeczka, wlozDoTeczki,
    projektNaPulpicie: (nazwa) => { const r = rzeczy.find((x) => x.repo && x.repo.name === nazwa) || [...wSrodku.values()].find((x) => x.repo && x.repo.name === nazwa); if (r) return { id: r.id, jest: true }; const z = daneZReguly(regula).d0.rzeczy.find((x) => x.repo && x.repo.name === nazwa); return z && regula && regula.ukryte && regula.ukryte[z.id] ? { id: z.id, jest: false } : null; },
    zaznacz: ustawZaznaczone, szukaj: () => pole.focus(), poloz, zdejmij, oddaj, otworzPolozona, piszKarteczke, rzeczyStartu: () => rzeczy.map((r) => ({ id: r.id, nazwa: r.nazwa, dodane: r.dodane || null, ...(r.zawartosc ? { zawartosc: r.zawartosc.map((x) => ({ id: x.id, nazwa: x.nazwa, dodane: x.dodane || null })) } : {}) })),
    przelacz, ustawT, pokazRzecz, ustawSklad, ustawRegule, podejrzyj, wezUklad, zWzoru, uklady: () => pasU, pokazUklad: (co, o) => (pasU ? pasU.pokaz(co, o) : Promise.resolve(false)), przelacznikiUkladu: () => PRZELACZNIKI.map(([k, n, d, jest]) => ({ klucz: k, nazwa: n, opis: d, jest: jest(regula || {}) })), get skalaSceny() { return skalaSceny(scena.getBoundingClientRect()); }, nowyProjekt: P.mozeNowyProjekt && P.mozeNowyProjekt() ? () => P.nowyProjekt(null) : null, ustawStyk: (v) => { if (v !== stykT()) ustawRegule('styk', v); }, odczucie: od, nazwy: () => Object.fromEntries(rzeczy.map((r) => [r.id, r.nazwa])),
    wezly: () => karty.size, pokazWszystko, nadmuchajOdNowa: () => { regula = M.nadmuchajOdNowa(regula, kont()); przeliczCiekly(); poZmianieUkladu(t_('nadmuchanie od nowa'), { reguleJuzMam: true }); }, kameraDo: (c) => kameraDo(c, 1),
    paryNachodzace: () => { const L0 = [...wyswietlane]; let n = 0; for (let i = 0; i < L0.length; i++) for (let j = i + 1; j < L0.length; j++) { const a0 = L0[i][1], b0 = L0[j][1]; if (Math.min(a0.x + a0.w, b0.x + b0.w) - Math.max(a0.x, b0.x) > 1 && Math.min(a0.y + a0.h, b0.y + b0.h) - Math.max(a0.y, b0.y) > 1) n++; } return n; },
    // sąsiedztwo kafli (komórki stykające się bokiem) przy wszystkich wagach ×(0,8–1,2): czy topologia stoi
    testWag: (ziarno = 1) => {
      let z = ziarno; const los = () => ((z = (z * 16807) % 2147483647) / 2147483647);
      const W = { ...(regula.wagi || {}) };
      for (const r of rzeczy) W[r.id] = (W[r.id] || 1) * (0.8 + 0.4 * los());
      const u2 = M.ukladCiekly({ ...kont(), drzewo: regula.drzewa[postura], wagi: W, liczby: M.liczby(regula, null, okno), postura });
      const sas = (u) => { const K2 = [...u.komorki], S2 = new Set(); for (let i = 0; i < K2.length; i++) for (let j = i + 1; j < K2.length; j++) { const [a, A2] = K2[i], [b, B2] = K2[j];
        const px = Math.min(A2.x + A2.w, B2.x + B2.w) - Math.max(A2.x, B2.x), py = Math.min(A2.y + A2.h, B2.y + B2.h) - Math.max(A2.y, B2.y);
        if ((px > 1 && Math.abs(py) < 1.5) || (py > 1 && Math.abs(px) < 1.5)) S2.add(a < b ? a + '|' + b : b + '|' + a); } return S2; };
      const s1 = sas(ck), s2 = sas(u2);
      let maxSr = 0; for (const [id, q] of ck.prostokaty) { const q2 = u2.prostokaty.get(id); if (q2) maxSr = Math.max(maxSr, Math.hypot(q.x + q.w / 2 - q2.x - q2.w / 2, q.y + q.h / 2 - q2.y - q2.h / 2)); }
      return { par: s1.size, zniklo: [...s1].filter((x) => !s2.has(x)).length, doszlo: [...s2].filter((x) => !s1.has(x)).length, maxRuchSrodka: Math.round(maxSr) };
    },
  };
  popros();
  return {
    api, naSt, naDane, odloz, innyDokument, ...(zapis.cofnijWersje ? { cofnijZDomu } : {}), paleta: () => { paleta(); odswiezKarty(); }, przeladuj: () => { if (od.przeladuj) od.przeladuj(); odswiezKarty(); },
    zniszcz() { for (const k of karty.values()) k.zk?.zniszcz(); window.removeEventListener('keydown', klawiszPulpitu, true);
      if (P.nadOknem) P.nadOknem(null, 0, 0); if (pasU) pasU.zniszcz(); tlo.zniszcz(); // podpowiedź i podświetlenie innego okna nie zostają po tym oknie
      cancelAnimationFrame(zaplanowana); clearInterval(kamPetla); zapiszKamere();
      if (odlacz) odlacz(); ro.disconnect(); document.removeEventListener('paste', wklejone); document.removeEventListener('copy', doSchowka); document.removeEventListener('cut', doSchowka); window.removeEventListener('keydown', klawisz); window.removeEventListener('keydown', cofnijPoPrzeladowaniu, true); window.removeEventListener('blur', utrata); window.removeEventListener('blur', utrataT0, true); if (odZapisu) odZapisu();
      root.remove();
    },
  };
}
