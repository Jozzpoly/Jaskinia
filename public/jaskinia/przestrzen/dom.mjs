// Przestrzeń: rysowanie i ręka w oknie twarzy /jaskinia/ (umowa: twarz/przestrzen/PROJEKT.md § 1, § 4–7, warstwa 1a).
// Status: próba (TYMCZASOWE.md). Napisał budowniczy linii Fable, 10 XII 2026.
//
// Moduł ES bez importów: wszystko przychodzi przez wstrzyknięcie (klej `twarz/jaskinia/54-przestrzen.js` zna powłokę,
// adresy dawców i dom). Tu: DOM okna, pętla klatek, ręka w trzech postaciach i pasek okna.
//   t = 0                 ręka stała = silnik `Reka` + łącznik `podepnijReke` (dawcy bez zmian), kamera silnika;
//   0 < t < progReki      ręka stała na mieszance: rzecz idzie za kursorem, `model.osiadzie` rysuje cień lądowania,
//                         puszczenie = `model.miejsceZUpuszczenia` (rzecz kładzie się w stanie stałym);
//   t ≥ progReki          ręka mozaiki: zamiana i wstawienie z celem z układu zamrożonego w chwili chwytu
//                         (`celUpuszczenia`), podgląd na żywo (`podgladUpuszczenia`), linie cięć za ręką (`przesunCiecie`).
// Układ (miejsca, grupy, reguła) żyje w zapisie (`stan.mjs`), stan oka (t, kamera, lupa) w oknie powłoki.
// Cofanie: każdy akt ręki zapisuje migawkę układu i numer kroku w `win.st.krok` przez `commit` powłoki, więc Ctrl+Z
// i guziki powłoki cofają też Przestrzeń (hak `onSt` w 50-shell.js mówi oknu o zmianie `st` bez przebudowy).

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

// Życie z daty ostatniej zmiany: 1 = dziś, 0 = rok i dawniej (krzywa logarytmiczna jak „stygnięcie” na starej mapie).
const zycieZ = (ts, teraz) => (ok(ts) && ts > 0 ? tnij(1 - Math.log1p(Math.max(0, teraz - ts) / 86400) / Math.log1p(365), 0, 1) : null);

export function utworzPrzestrzen({ box, model: M, Reka, podepnijReke, drabina, barwyZycia, mieszajHex, odczucie = null, zapis, powloka: P, pasek, winId }) {
  const t_ = (s, ...a) => (P.t ? P.t(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  const od = odczucie || atrapaOdczucia();
  const teraz = () => performance.now();
  const hist = HISTORIA.get(winId) || new Map(); HISTORIA.set(winId, hist);

  // --- DOM okna ---------------------------------------------------------------------------------------------------
  const root = h('div', { class: 'prz', tabindex: '0', 'aria-label': t_('Przestrzeń: Twoje projekty. K przełącza stały i ciekły.') });
  const scena = h('div', { class: 'prz-scena', tabindex: '-1' });
  const warstwaDz = h('div', { class: 'prz-dzielnice', 'aria-hidden': 'true' });
  const warstwaKart = h('div', { class: 'prz-karty' });
  const cien = h('div', { class: 'prz-cien', hidden: true });
  const ramka = h('div', { class: 'prz-ramka', hidden: true });
  const linia = h('div', { class: 'prz-linia', hidden: true });
  const pyl = h('canvas', { class: 'prz-pyl', 'aria-hidden': 'true' });
  const budowa = h('div', { class: 'prz-budowa', title: t_('Przestrzeń jest w budowie: warstwa 1a. Mów, co nie gra.'), text: t_('w budowie') });
  scena.append(warstwaDz, cien, warstwaKart, linia, ramka, pyl);
  root.append(scena, budowa);
  box.append(root);

  // --- dane ------------------------------------------------------------------------------------------------------
  let rzeczy = [], poId = new Map(), rodziny = [], nazwyRodzin = new Map(), wizyta = 0;
  try { wizyta = Number(localStorage.getItem('jaskinia:przestrzen:wizyta')) || 0; localStorage.setItem('jaskinia:przestrzen:wizyta', String(Math.floor(Date.now() / 1000))); } catch { /* bez pamięci: wszystko „nowe” nie, nic */ }
  function wczytajDane() {
    const d = P.dane();
    rzeczy = d.rzeczy; rodziny = d.rodziny;
    poId = new Map(rzeczy.map((r) => [r.id, r]));
    nazwyRodzin = new Map(rodziny.map((f) => [f.id, f.nazwa]));
  }
  wczytajDane();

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
  let styk = st0.styk !== false;
  let nad = false; // wskaźnik nad oknem albo fokus w nim: klawisze należą do Przestrzeni
  let okno = { w: 0, h: 0 };
  let staly = null, ck = null, postura = null;
  const miara = () => regula.miara || 'a28';
  const kont = () => ({ rzeczy, staly, okno, miara: miara(), nazwyRodzin, poprzedniaPostura: postura });

  function przeliczStaly() {
    staly = M.ukladStaly({ rzeczy, miejsca: zapis.miejsca(), rodziny, miara: miara(), regula });
  }
  function przeliczCiekly() {
    if (!(okno.w > 0 && okno.h > 0)) { ck = null; return; }
    const r = M.stanCiekly(regula, kont());
    regula = r.regula; postura = r.postura; ck = r.uklad;
  }

  // --- silnik ręki (t = 0) ----------------------------------------------------------------------------------------
  przeliczStaly();
  let reka = null, odlacz = null;
  const kam0 = widok0.kam && ok(widok0.kam.k) ? widok0.kam : null;
  // klawiatura dla łącznika bez Ctrl+Z/Y: te idą do powłoki (jedno cofanie dla całej Jaskini)
  const klawiatura = {
    wrap: new Map(),
    addEventListener(n, f) { const g = n === 'keydown' ? (e) => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) return; if (!rekaCzynna()) return; f(e); } : f; this.wrap.set(f, g); window.addEventListener(n, g); },
    removeEventListener(n, f) { window.removeEventListener(n, this.wrap.get(f) || f); },
  };
  const rekaCzynna = () => t === 0 && !mGest;
  function budujReke() {
    if (odlacz) { odlacz(); odlacz = null; }
    const kam = reka ? { ...reka.kam } : kam0;
    reka = new Reka(M.stanDlaReki(staly, [...zapis.grupy().values()], { kamera: kam, ustawienia: { styk, przechyl: !!od.atrapa } }));
    if (!kam && okno.w) dopasujKamere();
    reka.naAkt(poAkcieReki);
    // nowy łącznik nie wie, że wskaźnik już jest nad sceną (pointerenter nie przyjdzie): fokus w scenie daje mu klawisze
    if (nad && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) scena.focus({ preventScroll: true });
    odlacz = podepnijReke(scena, reka, { naZmiane: () => { rekaWRuchu(); popros(); }, naDwuklik: () => {}, chwyt: chwytRodziny, klawiatura });
  }
  // „okno w ręku” (jak Ściana): każdy gest silnika trzyma okno, powłoka nie przebudowuje go do końca gestu,
  // a dane żywe czekają; anulowanie (Esc, pointercancel, utrata okna) też zdejmuje, bo silnik wraca wtedy do spoczynku
  let rekaBusy = false;
  function rekaWRuchu() {
    const w = !!(reka && (reka.gest || reka.szczyp));
    if (w !== rekaBusy) { rekaBusy = w; P.busy(w || !!mGest); if (!w) poGescie(); }
  }
  function poGescie() { if (daneCzekaja && !mGest && !(reka && reka.gest)) { daneCzekaja = false; naDane(); } }
  let daneCzekaja = false;
  function dopasujKamere() {
    const g = staly && staly.granice;
    if (g && g.w > 0 && okno.w > 0) reka.dopasuj(g, okno.w, okno.h, 24);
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
    const s = M.stanDlaReki(staly, [...zapis.grupy().values()]);
    reka.ustawRzeczy(s.rzeczy);
  }
  let czekaNaReke = false;
  function poAkcieReki(akt) {
    const zmiany = M.zAktuReki(akt, { widok: P.widokId || null, miejsca: zapis.miejsca(), grupy: [...zapis.grupy().values()] });
    if (zmiany.length) zapis.aktReki(zmiany);
    // odczucie: puszczenie z prędkością ręki; przyleganie krawędzi do sąsiada
    const czas = teraz(), v = reka.v || { x: 0, y: 0 };
    for (const z of akt.zmiany || []) od.puszczenie({ id: z.id, vx: v.x * 1000, vy: v.y * 1000, czas });
    if (akt.zmiany && akt.zmiany.length === 1) przyleganie(akt.zmiany[0].id, czas);
    poZmianieUkladu(akt.co === 'rozmiar' ? t_('rozmiar rzeczy') : akt.co === 'grupuj' || akt.co === 'rozgrupuj' ? t_('grupa') : t_('przesunięcie'));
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
  const migawka = () => ({ miejsca: Object.fromEntries(zapis.miejsca()), grupy: [...zapis.grupy().values()], regula: kopia(regula) });
  if (!hist.has(krok)) hist.set(krok, migawka());
  function poZmianieUkladu(etykieta, { reguleJuzMam = false } = {}) {
    przeliczStaly();
    if (!reguleJuzMam) {
      // drzewo w trybie `miejsca` przyjmuje nowe położenia sam (stanCiekly); reguła idzie do zapisu razem z aktem
      przeliczCiekly();
    }
    zapis.regula(regula);
    przekazStanDoReki();
    krok = Math.max(krok, ...hist.keys()) + 1;
    hist.set(krok, migawka());
    P.krok(etykieta, krok);
    plynWszystko(); zapamietajOdcisk();
    popros(); rysujPasek();
  }
  // Ctrl+Z powłoki: st.krok wrócił do innej liczby; układ wraca do migawki tego kroku (nowa zmiana ręki w zapisie)
  function naSt(st) {
    if (!st) return;
    if (st.styk !== undefined && (st.styk !== false) !== styk) { styk = st.styk !== false; if (reka) reka.u.styk = styk; rysujPasek(); }
    const k = ok(st.krok) ? st.krok : 0;
    if (k === krok || !hist.has(k)) return;
    przywroc(hist.get(k));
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
    for (const [id, g] of gM) if (JSON.stringify(gTeraz.get(id)) !== JSON.stringify(g)) zmiany.push({ co: 'poloz', rodzaj: 'grupa/1', znak: id, cechy: { znak: id, czlonkowie: g.czlonkowie, ...(g.gniazda ? { gniazda: g.gniazda } : {}) } });
    for (const id of gTeraz.keys()) if (!gM.has(id)) zmiany.push({ co: 'odloz', rodzaj: 'grupa/1', znak: id });
    if (zmiany.length) zapis.aktReki(zmiany);
    regula = kopia(m.regula);
    zapis.regula(regula);
    przeliczStaly(); przeliczCiekly();
    budujReke();
    plynWszystko(); zapamietajOdcisk(); popros(); rysujPasek();
  }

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
  let poprzedniaKlatka = 0;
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
      if (u >= 1 && czas - tAnim.od >= tAnim.ile + zapas) { t = tAnim.do; tAnim = null; P.zapiszOko({ t }); rysujPasek(); } else dalej = true;
      suwak.value = String(Math.round(t * 1000));
    }
    if (!reka) return;
    const cel = cele();
    ostatnieCele = cel;
    const a = 1 - Math.exp(-dt / tau());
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
    rysujKarty(czas);
    rysujDzielnice();
    rysujNakladki();
    if (od.czynne(czas)) dalej = true;
    if (reka.wLocie()) dalej = true;
    klatki.push(performance.now() - t0); if (klatki.length > 600) klatki.shift();
    if (dalej) popros();
  }
  let zaplanowana = 0;
  function popros() { if (!zaplanowana) zaplanowana = requestAnimationFrame(klatka); }

  // paleta z motywu (zmienne CSS), barwy życia z dawcy
  let K = null; const pamiecBarw = new Map();
  function paleta() { K = P.paleta(); pamiecBarw.clear(); }
  paleta();
  const barwy = (z) => { const k = z === null ? 'x' : Math.round(z * 40); let b = pamiecBarw.get(k); if (!b) { b = barwyZycia(z === null ? null : k / 40, K); b.spokoj = mieszajHex(b.plyta, K.plyta, 0.3); b.spokojPas = mieszajHex(b.pas, K.plyta, 0.15); pamiecBarw.set(k, b); } return b; };

  // pomiar imienia: płótno, krój tytułów okna
  const plotno = document.createElement('canvas').getContext('2d');
  const pamiecMiar = new Map();
  let krojImion = '';
  const mierz = (tekst, sz) => {
    const k = sz + '|' + tekst;
    let w = pamiecMiar.get(k);
    if (w === undefined) { plotno.font = `600 100px ${krojImion}`; plotno.fontStretch = sz === 100 ? 'normal' : sz === 87.5 ? 'semi-condensed' : 'condensed'; w = plotno.measureText(tekst).width; if (pamiecMiar.size > 6000) pamiecMiar.clear(); pamiecMiar.set(k, w); }
    return w;
  };
  const pamiecImion = new Map();
  function imieDla(r, sw, sh, sImie, sygnaly = 0) {
    // kubełki po 6 px; rozmiar pisma idzie potem ciągle za kartą (mnożnik), więc nic nie skacze
    const bw = Math.max(4, Math.round(sw / 4) * 4), bh = Math.max(4, Math.round(sh / 4) * 4);
    const k = r.id + '|' + bw + '|' + bh + '|' + sygnaly;
    let u = pamiecImion.get(k);
    if (u === undefined) {
      const pad = Math.max(4, Math.min(12, bw * 0.06));
      u = M.ulozImiePlynnie(r.nazwa, sImie, { w: bw, h: bh }, { szer: bw - pad * 2 - 4 - (sygnaly && bw >= 90 ? 8 + 16 * sygnaly : 0), wys: Math.max(8, bh * 0.62 - pad) }, mierz) || null;
      if (pamiecImion.size > 4000) pamiecImion.clear();
      pamiecImion.set(k, u);
    }
    if (!u) return null;
    const s = Math.min(sw / bw, sh / bh);
    return { ...u, rozmiar: u.rozmiar * s };
  }

  function nowaKarta(r) {
    const el = h('div', { class: 'prz-k', 'data-id': r.id, 'data-repo': r.repo ? r.repo.name : '' });
    const kb = h('div', { class: 'prz-kb' });
    const pas = h('i', { class: 'prz-pas', 'aria-hidden': 'true' });
    const imieA = h('div', { class: 'prz-imie' }), imieB = h('div', { class: 'prz-imie', style: 'opacity:0' }), imieBox = h('div', { class: 'prz-imiebox' }, imieA, imieB);
    const czesci = {
      podpis_rodziny: h('div', { class: 'prz-c prz-rod', text: nazwyRodzin.get(r.rodzina) || '' }),
      zycie: h('div', { class: 'prz-c prz-zy' }),
      opis: h('div', { class: 'prz-c prz-op', text: (r.repo && r.repo.desc) || '' }),
      galezie: h('div', { class: 'prz-c prz-gal' }),
    };
    const syg = h('div', { class: 'prz-syg' });
    const rp = r.repo;
    const graSie = rp && rp.pages && rp.life !== 'zakończone';
    const martwy = graSie && rp.zagraj && rp.zagraj.ok === false;
    let zagraj = null;
    if (graSie) {
      zagraj = P.zagrajA(rp);
      zagraj.classList.add('prz-zagraj');
      if (martwy) { zagraj.classList.add('martwy'); zagraj.title = t_('Link „Zagraj” nie odpowiada (status {0} przy ostatnim sprawdzeniu)', rp.zagraj.status ?? '?'); }
    }
    const czeka = rp && (rp.findings || []).some((f) => (f.sev === 'high' || f.sev === 'mid') && /ty/.test(f.who || ''));
    const nowe = rp && wizyta && rp.last_ts > wizyta;
    if (czeka) syg.append(h('span', { class: 'prz-s czeka', title: t_('czeka na Ciebie: ustalenie do Twojej decyzji'), text: '!' }));
    if (nowe) syg.append(h('span', { class: 'prz-s nowe', title: t_('nowe od ostatniej wizyty'), text: '•' }));
    if (graSie) syg.append(h('span', { class: 'prz-s gra' + (martwy ? ' martwy' : ''), title: martwy ? t_('martwy link „Zagraj”') : t_('da się zagrać'), text: martwy ? '×' : '▶' }));
    kb.append(pas, imieBox, czesci.podpis_rodziny, czesci.zycie, czesci.opis, czesci.galezie, syg);
    if (zagraj) kb.append(zagraj);
    el.append(kb);
    const k = { el, kb, pas, imieBox, imie: [imieA, imieB], sygnaly: syg.childElementCount, ia: 0, linie: '', czesci, syg, zagraj, ostatnie: '', r };
    wypelnijZycie(k);
    return k;
  }
  function wypelnijZycie(k) {
    const rp = k.r.repo;
    if (!rp) return;
    const dni = rp.last_ts ? Math.max(0, Math.round((Date.now() / 1000 - rp.last_ts) / 86400)) : null;
    const kiedy = dni == null ? '—' : dni === 0 ? t_('dziś') : dni === 1 ? t_('wczoraj') : t_('{0} dni temu', dni);
    k.czesci.zycie.textContent = `${rp.life || ''} · ${kiedy} · ${rp.commits || 0} ${t_('commitów')}`;
    const br = Array.isArray(rp.branches) ? rp.branches.length : 0;
    k.czesci.galezie.textContent = `${br} ${t_('gałęzi')}${rp.prs && rp.prs.open ? ' · ' + rp.prs.open + ' PR' : ''}`;
  }
  const WYS = { podpis_rodziny: 15, zycie: 16, opis: 46, galezie: 16 };
  function rysujKarty(czas) {
    const tSek = Date.now() / 1000;
    const rs = reka.stan();
    const stanR = new Map(rs.rzeczy.map((r) => [r.id, r]));
    const zazn = t === 0 ? new Set(rs.zaznaczone) : zaznaczone;
    const niesione = new Set(rs.rzeczy.filter((r) => r.niesiona).map((r) => r.id));
    if (mGest && mGest.niesie) niesione.add(mGest.id);
    const sImie = drabina.szczebel(M.drabinaZ(regula), 'imie');
    const fraza = szukaj.trim().toLowerCase();
    for (const [id, p] of wyswietlane) {
      const r = poId.get(id);
      if (!r) continue;
      let k = karty.get(id);
      if (!k) { k = nowaKarta(r); karty.set(id, k); warstwaKart.append(k.el); }
      const sw = Math.max(1, p.w), sh = Math.max(1, p.h);
      const sr = stanR.get(id);
      const zywa = zazn.has(id) || niesione.has(id) || najechana === id || (sr && sr.potracona) || (sr && zazn.has(sr.grupa));
      const z = zycieZ(r.repo && r.repo.last_ts, tSek);
      const b = barwy(r.repo && r.repo.life === 'zakończone' ? null : z);
      const gasnie = fraza && !(`${r.nazwa} ${r.repo ? r.repo.name + ' ' + (r.repo.desc || '') : ''}`.toLowerCase().includes(fraza));
      // układ: położenie i rozmiar (transform), osobno od odczucia (karta wewnątrz)
      const klucz = `${Math.round(p.x * 10)},${Math.round(p.y * 10)},${Math.round(sw * 10)},${Math.round(sh * 10)}|${zywa ? 1 : 0}|${gasnie ? 1 : 0}|${niesione.has(id) ? 1 : 0}`;
      if (klucz !== k.ostatnie) {
        k.ostatnie = klucz;
        k.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        k.el.style.width = sw + 'px'; k.el.style.height = sh + 'px';
        k.el.classList.toggle('zywa', !!zywa);
        k.el.classList.toggle('zazn', zazn.has(id));
        k.el.classList.toggle('niesiona', niesione.has(id));
        k.el.classList.toggle('gasnie', !!gasnie);
        k.el.classList.toggle('kropka', sw < 16 || sh < 16 || (sw < 36 && sh < 36));
        k.kb.style.background = zywa ? b.plyta : b.spokoj;
        k.kb.style.color = b.tusz;
        k.kb.style.setProperty('--cichy', b.cichy || b.tusz);
        k.pas.style.background = zywa ? b.pas : b.spokojPas;
        // części karty: alfa i miejsce rosną ciągle (model.czesciKarty, krzywa gładka)
        const cz = M.czesciKarty(regula, sw, sh, { krzywa: 'gladka' });
        let aImie = 0;
        for (const c of cz) {
          if (c.co === 'imie') { aImie = c.alfa; continue; }
          const e = k.czesci[c.co];
          if (!e) continue;
          e.style.opacity = String(c.alfa);
          e.style.height = (WYS[c.co] || 16) * c.miejsce + 'px';
        }
        const syg = sw >= 22 && sh >= 18;
        k.syg.style.opacity = syg ? '1' : '0';
        if (k.zagraj) { const az = tnij((Math.min(sw, sh * 1.6) - 70) / 50, 0, 1); k.zagraj.style.opacity = String(az); k.zagraj.style.pointerEvents = az > 0.5 ? '' : 'none'; }
        // imię: rozmiar ciągły; zmiana liczby linii przenika między dwiema warstwami
        const u = aImie > 0.001 && sImie ? imieDla(r, sw, sh, sImie, k.sygnaly) : null;
        k.imieBox.style.height = u ? (u.pionowo ? Math.max(0, sh * 0.62) : u.linie.length * u.rozmiar * 1.18) * Math.min(1, aImie * 2) + 'px' : '0px';
        const tekst = u ? u.linie.join('\n') + (u.pionowo ? '|p' : '') : '';
        const ia = k.imie[k.ia];
        if (tekst !== k.linie) {
          const nowa = k.imie[1 - k.ia];
          nowa.textContent = u ? u.linie.join('\n') : '';
          nowa.classList.toggle('pion', !!(u && u.pionowo));
          k.ia = 1 - k.ia; k.linie = tekst;
          nowa.style.opacity = String(aImie); ia.style.opacity = '0';
        }
        const cur = k.imie[k.ia];
        if (u) { cur.style.fontSize = u.rozmiar + 'px'; cur.style.fontStretch = u.szerokosc + '%'; }
        cur.style.opacity = String(aImie);
      }
      // odczucie: transform wnętrza karty (osobno od układu)
      const e = od.dla(id, czas);
      const obrot = e.obrot || 0; // jeden obrót: z odczucia (silnik ma swój wyłączony, ustawienia przechyl: false)
      const rc = e.rozciagniecie, ri = rc && rc.ile ? rc.ile : 0;
      const roz = ri ? `matrix(${1 + ri * rc.nx * rc.nx}, ${ri * rc.nx * rc.ny}, ${ri * rc.nx * rc.ny}, ${1 + ri * rc.ny * rc.ny}, 0, 0) ` : '';
      const ug = e.ugiecie || IDENT.ugiecie;
      const dx = (e.dx || 0) + (ug.nx || 0) * (ug.ile || 0), dy = (e.dy || 0) + (ug.ny || 0) * (ug.ile || 0);
      const tr = (dx || dy ? `translate(${dx}px, ${dy}px) ` : '') + (e.skala !== 1 ? `scale(${e.skala}) ` : '') +
        (e.przechylX || e.przechylY ? `perspective(700px) rotateX(${e.przechylX}deg) rotateY(${e.przechylY}deg) ` : '') + (obrot ? `rotate(${obrot}deg) ` : '') + roz;
      if (tr !== k.tr) { k.tr = tr; k.kb.style.transform = tr; }
      const cs = e.cien ? `0 ${(e.cien * 10).toFixed(1)}px ${(e.cien * 26).toFixed(1)}px rgba(0,0,0,${tnij(0.12 + e.cien * 0.25, 0, 0.5).toFixed(2)})` : '';
      const bl = e.blysk && e.blysk.alfa > 0.01 ? { n: '0 -2px', s: '0 2px', e: '2px 0', w: '-2px 0' }[e.blysk.krawedz] : null;
      const sh2 = [cs, bl ? `inset ${bl} 0 color-mix(in srgb, var(--hand) ${Math.round(e.blysk.alfa * 100)}%, transparent)` : ''].filter(Boolean).join(', ');
      if (sh2 !== k.cien) { k.cien = sh2; k.kb.style.boxShadow = sh2; }
    }
    for (const [id, k] of karty) if (!wyswietlane.has(id)) { k.el.remove(); karty.delete(id); }
    // pył (tylko gdy odczucie go daje)
    const drobiny = od.pyl(czas);
    if (drobiny.length || pyl.dataset.bylo) {
      pyl.width = okno.w; pyl.height = okno.h;
      const g = pyl.getContext('2d'); g.clearRect(0, 0, okno.w, okno.h); g.fillStyle = K.tekst;
      for (const d of drobiny) { g.globalAlpha = tnij(d.zycie, 0, 1) * 0.6; g.fillRect(d.x, d.y, 2, 2); }
      pyl.dataset.bylo = drobiny.length ? '1' : '';
    }
  }
  // dzielnice (stan ciekły): nazwa rodziny w nagłówku, z alfą t; półki rodzin (stan stały): nazwa nad półką, chwyt niesie rodzinę
  const dzEl = new Map();
  function rysujDzielnice() {
    const uzyte = new Set();
    const l = lupaTeraz();
    if (ck && t > 0) {
      for (const D of ck.dzielnice) {
        if (!D.naglowek && !D.drobne) continue;
        const klucz = 'd:' + D.klucz;
        uzyte.add(klucz);
        let e = dzEl.get(klucz);
        if (!e) { e = h('div', { class: 'prz-dz' + (D.drobne ? ' drobne' : ''), 'data-klucz': D.klucz }); dzEl.set(klucz, e); warstwaDz.append(e); }
        const n = D.naglowek || { x: D.prostokat.x, y: D.prostokat.y, w: D.prostokat.w, h: 18 };
        const q = l ? M.lupa(new Map([[0, n]]), l, 1).get(0) : n;
        e.textContent = D.drobne ? `${D.nazwa || t_('drobne')} · ${D.czlonkowie.length}${lupaDrobnych === D.klucz ? ' ↩' : ''}` : D.nazwa;
        e.style.transform = `translate(${q.x}px, ${q.y}px)`; e.style.width = q.w + 'px'; e.style.height = q.h + 'px';
        e.style.fontSize = Math.max(9, Math.min(16, q.h * 0.62)) + 'px';
        e.style.opacity = String(tnij((t - 0.5) * 2, 0, 1));
        e.style.pointerEvents = t >= 0.5 ? '' : 'none';
      }
    }
    if (t < 1 && staly) {
      const kam = reka.kam;
      for (const ram of staly.ramki || []) {
        const klucz = 'r:' + ram.klucz;
        uzyte.add(klucz);
        let e = dzEl.get(klucz);
        if (!e) { e = h('div', { class: 'prz-rama', 'data-klucz': ram.klucz, title: t_('Złap za nazwę, żeby nieść całą rodzinę') }); dzEl.set(klucz, e); warstwaKart.prepend(e); }
        // nazwa idzie za pierwszym członkiem (półka mogła się rozjechać ręką): nad najwyżej leżącym członkiem
        let g = null;
        for (const id of ram.czlonkowie) { const r0 = reka.rzeczy.get(id); if (r0 && (!g || r0.y < g.y || (r0.y === g.y && r0.x < g.x))) g = r0; }
        if (!g) continue;
        e.textContent = ram.nazwa;
        e.style.transform = `translate(${(g.x - kam.x) * kam.k}px, ${(g.y - kam.y) * kam.k - 22}px)`;
        e.style.opacity = String(tnij(1 - t * 2, 0, 1));
        e.style.pointerEvents = t === 0 ? '' : 'none';
      }
    }
    for (const [k, e] of dzEl) if (!uzyte.has(k)) { e.remove(); dzEl.delete(k); }
  }
  function rysujNakladki() {
    const rs = reka.stan();
    if (t === 0 && rs.ramka) { const r = rs.ramka; Object.assign(ramka.style, { transform: `translate(${r.x}px, ${r.y}px)`, width: r.w + 'px', height: r.h + 'px' }); ramka.hidden = false; }
    else ramka.hidden = true;
    const c = mGest && mGest.cien;
    if (c) { Object.assign(cien.style, { transform: `translate(${c.x}px, ${c.y}px)`, width: c.w + 'px', height: c.h + 'px' }); cien.hidden = false; }
    else cien.hidden = true;
    const ln = (mGest && mGest.rodzaj === 'linia') ? mGest.c : liniaPod;
    if (ln && t >= progReki()) {
      const R = ln.region;
      const pos = mGest && mGest.rodzaj === 'linia' ? mGest.pozycja : ln.pozycja;
      if (ln.d === 'x') Object.assign(linia.style, { transform: `translate(${pos - 1}px, ${R.y}px)`, width: '2px', height: R.h + 'px' });
      else Object.assign(linia.style, { transform: `translate(${R.x}px, ${pos - 1}px)`, width: R.w + 'px', height: '2px' });
      linia.hidden = false;
    } else linia.hidden = true;
  }

  // --- przejście: przełącznik i suwak -------------------------------------------------------------------------------
  const progReki = () => M.liczby(regula).progReki;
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
    popros(); rysujPasek();
  }
  function ustawT(v) {
    tAnim = null;
    const n = tnij(v, 0, 1);
    przedZmianaT(n);
    t = n;
    od.przejscie({ t: 'suwak', x: null, y: null, czas: teraz() });
    P.zapiszOko({ t });
    popros(); rysujPasek();
  }
  function przedZmianaT(n) {
    // silnik ręki działa tylko przy t = 0: przed odejściem od zera kończy gest (nic nie zostaje w ręce)
    if (n !== 0 && reka && reka.gest) reka.anulowanie();
    for (const id of poId.keys()) plyna.delete(id);
  }

  // --- ręka poza silnikiem: mozaika (t ≥ próg) i mieszanka (0 < t < próg) --------------------------------------------
  let liniaPod = null;
  const lokalnie = (e) => { const b = scena.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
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
      const q = lupaNaOkno(p);
      const ln = M.ciecieW(ck, q, null, regula);
      if (ln) { liniaPod = ln; c = ln.kursor; }
    }
    if (c === 'default') { const id = rzeczPod(p); if (id != null) c = 'grab'; else if (dzielnicaPod(p)) c = 'pointer'; }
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
    if (tAnim) { tAnim = null; P.zapiszOko({ t }); } // ręka zatrzymuje przejście tam, gdzie jest
    const q = lupaNaOkno(p);
    if (t >= progReki() && ck) {
      const ln = M.ciecieW(ck, q, null, regula);
      if (ln) { mGest = { rodzaj: 'linia', c: ln, r0: regula, pozycja: ln.pozycja, l: lupaTeraz() }; P.busy(true); scena.setPointerCapture(e.pointerId); return; }
    }
    const id = rzeczPod(p);
    if (id == null) {
      const D = dzielnicaPod(p);
      mGest = { rodzaj: 'pusto', start: p, D }; P.busy(true);
      scena.setPointerCapture(e.pointerId);
      return;
    }
    const r = wyswietlane.get(id);
    od.wcisniecie({ id, u: (p.x - r.x) / r.w, v: (p.y - r.y) / r.h, czas: teraz() });
    mGest = { rodzaj: t >= progReki() ? 'mozaika' : 'mieszanka', id, start: p, ostatni: { ...p, czas: teraz() }, r0: { ...r }, niesie: false, shift: e.shiftKey,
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
      const q = lupaNaOkno(p);
      const u = M.udzialZPunktu(g.c, q);
      const R2 = M.przesunCiecie(g.r0, g.c.sciezka, u, kont());
      regula = R2;
      ck = M.ukladCiekly({ ...kont(), regula, drzewo: regula.drzewa[postura], miara: miara(), wagi: regula.wagi, liczby: M.liczby(regula), postura });
      g.pozycja = (() => { const c2 = ck.ciecia.find((c) => c.sciezka === g.c.sciezka); return c2 ? c2.pozycja : g.pozycja; })();
      if (g.l) g.pozycja = g.c.d === 'x' ? (g.pozycja - g.l.x) * g.l.k : (g.pozycja - g.l.y) * g.l.k;
      g.ruszyl = true;
      popros(); return;
    }
    if (g.rodzaj === 'pusto') return;
    const dx = p.x - g.start.x, dy = p.y - g.start.y;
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
    g.pod = { x: g.r0.x + dx, y: g.r0.y + dy, w: g.r0.w, h: g.r0.h };
    if (g.rodzaj === 'mozaika') {
      const q = lupaNaOkno(p);
      const cel = M.celUpuszczenia(g.zamrozony, q, g.id, regula);
      const k = cel ? cel.cel + '|' + cel.strefa : '';
      if (k !== g.celKlucz) {
        g.celKlucz = k; g.cel = cel;
        g.podglad = cel ? M.podgladUpuszczenia(regula, g.id, cel.cel, cel.strefa, kont()) : null;
        plynWszystko();
      }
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
  function gora(e) {
    palce.delete(e.pointerId);
    clearTimeout(dotykTimer);
    if (!mGest) return;
    e.stopPropagation();
    const g = mGest;
    const p = lokalnie(e);
    if (g.rodzaj === 'szczyp') { if (palce.size < 2) { mGest = null; P.busy(false); setTimeout(poGescie, 0); } return; }
    mGest = null; P.busy(false); setTimeout(poGescie, 0);
    if (g.rodzaj === 'lupa') { P.ustawWidok({ ...(P.widok() || {}), lupa }); kursor(p); return; }
    if (g.rodzaj === 'linia') {
      if (g.ruszyl) poZmianieUkladu(t_('linia mozaiki'), { reguleJuzMam: true });
      kursor(p); popros(); return;
    }
    if (g.rodzaj === 'pusto') {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 4) {
        if (g.D && g.D.drobne) lupaNaDrobne(g.D);
        else if (!e.shiftKey) { zaznaczone = new Set(); odswiezKarty(); }
      }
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
    if (g.rodzaj === 'mozaika') {
      if (!g.cel) { plynWszystko(); popros(); return; } // nad własną komórką albo poza: wraca na miejsce
      const ruchM = g.cel.strefa === 'srodek' ? { co: 'zamien', a: g.id, b: g.cel.cel } : { co: 'wstawObok', id: g.id, cel: g.cel.cel, strona: g.cel.strefa };
      const w = M.ruchMozaiki(regula, ruchM, kont());
      regula = w.regula;
      if (w.zmiany.length) zapis.aktReki(w.zmiany);
      przeliczCiekly();
      poZmianieUkladu(ruchM.co === 'zamien' ? t_('zamiana w mozaice') : t_('wstawienie obok'), { reguleJuzMam: true });
    } else {
      if (g.zmiany && g.zmiany.length) zapis.aktReki(g.zmiany);
      poZmianieUkladu(t_('położenie'));
    }
    popros();
  }
  function anulujGest() { if (mGest) { mGest = null; P.busy(false); plynWszystko(); popros(); setTimeout(poGescie, 0); } }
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
    if (e.ctrlKey && false) return;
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
    const id = rzeczPod(lokalnie(e));
    const r = id != null && poId.get(id);
    if (r && r.repo) P.karta(r.repo.name);
  }
  function menu(e) {
    e.preventDefault(); e.stopPropagation();
    if (reka && reka.gest) return;
    const p = lokalnie(e), at = { x: e.clientX, y: e.clientY };
    const id = rzeczPod(p);
    const rama = e.target.closest('.prz-rama'), dz = e.target.closest('.prz-dz');
    if (id != null) return P.menu(menuRzeczy(id), at);
    if (rama || dz) return P.menu(menuGrupy((rama || dz).dataset.klucz), at);
    P.menu(menuPustego(), at);
  }
  for (const [n, f] of [['pointerdown', dol], ['pointermove', ruch], ['pointerup', gora], ['pointercancel', przerwij], ['dblclick', dwuklik], ['contextmenu', menu]]) root.addEventListener(n, f, true);
  root.addEventListener('wheel', kolko, { capture: true, passive: false });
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
  function odswiezKarty() { for (const k of karty.values()) k.ostatnie = ''; popros(); }

  // klawiatura okna: K przełącza (drugie naciśnięcie wraca), Esc gasi gest i lupę drobnych
  root.addEventListener('pointerenter', () => { nad = true; });
  root.addEventListener('pointerdown', (e) => { if (!e.target.closest('input, select, textarea, a[href], button')) scena.focus({ preventScroll: true }); }, true);
  root.addEventListener('pointerleave', () => { nad = false; });
  function klawisz(e) {
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName || ''))) return;
    if (!nad && !root.contains(document.activeElement)) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); przelacz(); return; }
    if (t !== 0) {
      if (e.key === 'Escape') { if (mGest) { e.preventDefault(); przerwij(e); } else if (zaznaczone.size) { zaznaczone = new Set(); odswiezKarty(); } else if (lupaDrobnych) { lupaNaDrobne({ klucz: lupaDrobnych }); } }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); zaznaczone = new Set(poId.keys()); odswiezKarty(); }
      if ((e.key === 'Home' || e.key === '0') && !e.ctrlKey) { e.preventDefault(); lupaDrobnych = null; ustawLupeAnim({ k: 1, x: 0, y: 0 }); }
    }
  }
  window.addEventListener('keydown', klawisz);
  const utrata = () => { if (mGest) { if (mGest.rodzaj === 'linia') { regula = mGest.r0; przeliczCiekly(); } anulujGest(); } };
  window.addEventListener('blur', utrata);

  // --- menu ------------------------------------------------------------------------------------------------------
  function zastosujZmiany(zmiany, etykieta) { if (zmiany.length) zapis.aktReki(zmiany); poZmianieUkladu(etykieta); }
  function menuRzeczy(id) {
    const r = poId.get(id), rp = r && r.repo;
    const m = zapis.miejsca().get(id);
    const skad = staly && staly.skad.get(id);
    const zdanie = M.lezyTuBo(r, m || null, regula, { stan: t >= 0.5 ? 'ciekly' : 'staly', nazwa: (k) => k, odsunieta: !!(skad && skad.odsunieta) });
    const graSie = rp && rp.pages && rp.life !== 'zakończone';
    const kontekst = { id, rzecz: r, repo: rp, t, zaznaczone: [...zaznaczone] };
    return [
      rp ? { label: t_('Karta projektu'), desc: t_('na 90% okna'), icon: 't_karta', act: () => P.karta(rp.name) } : null,
      graSie ? { label: t_('Zagraj'), icon: 'play', act: () => P.zagraj(rp) } : null,
      { note: t_('Leży tu, bo: {0}', zdanie) },
      { sep: true },
      m ? { label: t_('Wróć pod regułę'), desc: t_('miejsce i rozmiar znów daje reguła'), act: () => zastosujZmiany([M.podRegule(id)], t_('pod regułę')) } : null,
      m && m.szer != null ? { label: t_('Rozmiar znów z miary'), desc: t_('miejsce zostaje'), act: () => zastosujZmiany([M.rozmiarZnowZMiary(id, m, { widok: P.widokId || null })], t_('rozmiar z miary')) } : null,
      rp && rp.url ? { label: t_('Otwórz na GitHubie'), icon: 'ext', act: () => window.open(rp.url, '_blank', 'noopener') } : null,
      ...POZYCJE_MENU.rzecz.map((f) => { try { return f(kontekst); } catch { return null; } }),
    ].filter(Boolean);
  }
  function menuGrupy(klucz) {
    const ids = rzeczy.filter((r) => r.rodzina === klucz || (ck && ck.dzielnice.some((D) => D.klucz === klucz && D.czlonkowie.includes(r.id)))).map((r) => r.id);
    const kontekst = { klucz, ids };
    const zReki = ids.filter((i) => zapis.miejsca().has(i));
    return [
      { label: t_('Zaznacz całą rodzinę'), act: () => { zaznaczone = new Set(ids); if (t === 0) reka.zaznacz(ids); odswiezKarty(); } },
      zReki.length ? { label: t_('Wróć pod regułę: cała rodzina'), act: () => zastosujZmiany(zReki.map((i) => M.podRegule(i)), t_('rodzina pod regułę')) } : null,
      ...POZYCJE_MENU.grupa.map((f) => { try { return f(kontekst); } catch { return null; } }),
    ].filter(Boolean);
  }
  function menuPustego() {
    return [
      { label: t_('Pokaż wszystko'), act: () => { if (t === 0) { dopasujKamere(); P.ustawWidok({ ...(P.widok() || {}), kam: { ...reka.kam } }); } lupaDrobnych = null; ustawLupeAnim({ k: 1, x: 0, y: 0 }); popros(); } },
      { label: t_('Nadmuchaj od nowa z mojego układu'), desc: t_('mozaika liczona od nowa z miejsc stanu stałego'), act: () => { regula = M.nadmuchajOdNowa(regula, kont()); przeliczCiekly(); poZmianieUkladu(t_('nadmuchanie od nowa'), { reguleJuzMam: true }); } },
      { label: t_('Ułóż od nowa według reguły'), desc: t_('wszystkie miejsca z ręki wracają pod regułę; Ctrl+Z oddaje układ'), act: () => {
        const zm = [...zapis.miejsca().keys()].map((i) => M.podRegule(i));
        if (zm.length) zapis.aktReki(zm);
        przeliczStaly();
        regula = M.nadmuchajOdNowa(M.bezPoprawek(regula), kont());
        przeliczCiekly();
        poZmianieUkladu(t_('ułożenie od nowa'), { reguleJuzMam: true });
      } },
      ...POZYCJE_MENU.puste.map((f) => { try { return f({ t }); } catch { return null; } }),
    ].filter(Boolean);
  }

  // --- pasek okna (mały i ściśnięty) --------------------------------------------------------------------------------
  const guzikTryb = h('button', { class: 'jk-tb prz-g prz-tryb', type: 'button', title: t_('Stały | ciekły (K); drugie naciśnięcie wraca'), onclick: (e) => przelacz(e.clientX, e.clientY) });
  const suwak = h('input', { class: 'prz-suwak', type: 'range', min: '0', max: '1000', step: '1', value: String(Math.round(t * 1000)), 'aria-label': t_('Przejście stały ↔ ciekły'), title: t_('Przejście: każdy punkt da się zatrzymać. Kreska: od niej ręka układa mozaikę.') });
  suwak.addEventListener('input', () => ustawT(Number(suwak.value) / 1000));
  const prog = h('i', { class: 'prz-prog', 'aria-hidden': 'true' });
  const suwakBox = h('span', { class: 'prz-suwak-box' }, suwak, prog);
  const MIARY = [['a28', 'aktywność 28 dni'], ['a90', 'aktywność 90 dni'], ['c', 'wszystkie commity'], ['br', 'liczba gałęzi'], ['eq', 'równo']];
  const wybMiary = h('select', { class: 'jk-sel-in prz-miara', 'aria-label': t_('Rozmiar według') }, MIARY.map(([v, tx]) => h('option', { value: v, text: t_(tx) })));
  wybMiary.addEventListener('change', () => {
    regula = { ...regula, miara: wybMiary.value };
    P.zapiszOko({ miara: wybMiary.value });
    przeliczStaly(); przeliczCiekly(); poZmianieUkladu(t_('rozmiar według: {0}', wybMiary.selectedOptions[0].text), { reguleJuzMam: true });
  });
  const pole = h('input', { class: 'prz-szukaj', type: 'search', placeholder: t_('szukaj'), 'aria-label': t_('Szukaj: niepasujące gasną w miejscu') });
  pole.addEventListener('input', () => { szukaj = pole.value; odswiezKarty(); });
  pole.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { pole.value = ''; szukaj = ''; odswiezKarty(); } });
  const guzikWiaz = h('button', { class: 'jk-tb prz-g', type: 'button', onclick: () => { regula = { ...regula, wiazanie: regula.wiazanie === 'razem' ? 'osobno' : 'razem' }; poZmianieUkladu(t_('tryb mozaiki'), { reguleJuzMam: true }); } });
  const guzikStyk = h('button', { class: 'jk-tb prz-g', type: 'button', onclick: () => { styk = !styk; if (reka) reka.u.styk = styk; P.zapiszOko({ styk }); rysujPasek(); } });
  const zdanieZapisu = h('span', { class: 'prz-zapis', role: 'status' });
  const przywrocGuzik = h('button', { class: 'jk-tb prz-g prz-przywroc', type: 'button', hidden: true, text: t_('przywróć moje'), onclick: () => { zapis.przywrocMoje(); przeliczStaly(); przeliczCiekly(); budujReke(); plynWszystko(); popros(); rysujPasek(); } });
  const guzikStart = h('button', { class: 'jk-tb prz-g prz-start', type: 'button', onclick: () => { P.startTutaj(!P.startTutaj()); rysujPasek(); } });
  pasek.replaceChildren(guzikTryb, suwakBox, wybMiary, pole, guzikWiaz, guzikStyk, zdanieZapisu, przywrocGuzik, guzikStart);
  function rysujPasek() {
    const cel = tAnim ? tAnim.do : t;
    guzikTryb.textContent = cel >= 0.5 ? t_('ciekły') : t_('stały');
    guzikTryb.setAttribute('aria-pressed', String(cel >= 0.5));
    if (!tAnim) suwak.value = String(Math.round(t * 1000));
    prog.style.left = `calc(${progReki() * 100}% - 1px)`;
    wybMiary.value = miara();
    guzikWiaz.textContent = regula.wiazanie === 'razem' ? t_('mozaika: razem z miejscami') : t_('mozaika: osobno');
    guzikWiaz.title = regula.wiazanie === 'razem' ? t_('Zamiana w mozaice przestawia też miejsca stałe. Kliknij: osobno.') : t_('Mozaika ma własną pamięć, miejsca stałe nietknięte. Kliknij: razem z miejscami.');
    guzikWiaz.setAttribute('aria-pressed', String(regula.wiazanie === 'razem'));
    guzikStyk.textContent = styk ? t_('sąsiad ustępuje') : t_('sąsiad stoi');
    guzikStyk.setAttribute('aria-pressed', String(styk));
    const on = P.startTutaj();
    guzikStart.textContent = on ? t_('Jaskinia otwiera się tutaj') : t_('Otwieraj Jaskinię tutaj');
    guzikStart.setAttribute('aria-pressed', String(on));
    guzikStart.hidden = !P.mozeStart;
    const s = zapis.stan();
    let z = s.zdanie || '';
    if (P.bezDomu) z = t_('bez domu: układ żyje tylko w tej karcie');
    else if (!z) z = s.wKolejce ? t_('zapisze się w domu po chwili ciszy') : s.zapisano ? t_('zapisane w domu') : s.tryb === 'dom' ? t_('w domu') : String(s.tryb || '');
    if (s.ustapioneZdanie) z = s.ustapioneZdanie;
    zdanieZapisu.textContent = z;
    zdanieZapisu.title = s.powod ? t_('powód: {0}', s.powod) : '';
    przywrocGuzik.hidden = !s.ustapioneZdanie;
  }
  // Kilka okien Przestrzeni naraz (emergencja, 10 XII): zapis jest wspólny dla strony, więc zmiana z drugiego okna
  // (albo z domu po doganianiu) przychodzi tu jako „cudza”: odcisk dokumentu po własnej zmianie odróżnia jedno od drugiego.
  let odcisk = '';
  const odciskTeraz = () => JSON.stringify(zapis.dokument || null);
  const zapamietajOdcisk = () => { odcisk = odciskTeraz(); };
  const odZapisu = zapis.naZmiane ? zapis.naZmiane(() => { rysujPasek(); queueMicrotask(() => { if (odciskTeraz() !== odcisk) { const R0 = zapis.obraz().regula; if (R0) regula = R0; naDane(); } }); }) : null;
  zapamietajOdcisk();

  // --- rozmiar okna -----------------------------------------------------------------------------------------------
  function zmierzOkno() {
    const b = scena.getBoundingClientRect();
    const n = { w: Math.round(b.width), h: Math.round(b.height) };
    if (n.w === okno.w && n.h === okno.h) return false;
    const pierwszy = !okno.w;
    okno = n;
    krojImion = getComputedStyle(root).getPropertyValue('--prz-kroj').trim() || getComputedStyle(root).fontFamily;
    przeliczCiekly();
    if (pierwszy) { if (!reka) budujReke(); if (!kam0) dopasujKamere(); }
    if (lupa.k > 1) ustawLupe(lupa);
    for (const id of poId.keys()) plyna.delete(id);
    popros();
    return true;
  }
  const ro = new ResizeObserver(() => zmierzOkno());
  ro.observe(scena);
  budujReke();
  zmierzOkno();
  rysujPasek();
  // kamera stanu stałego wraca po odświeżeniu (store.views okna)
  const zapiszKamere = () => { if (reka) P.ustawWidok({ ...(P.widok() || {}), kam: { ...reka.kam }, lupa }); };
  let kamCzas = 0;
  const kamPetla = setInterval(() => { if (!reka) return; const k = JSON.stringify(reka.kam); if (k !== kamCzas) { kamCzas = k; zapiszKamere(); } }, 1500);

  // --- dane od nowa (53-dane-zywe.js: dokument domu zmienił się na żywo) --------------------------------------------
  function naDane() {
    if (mGest || (reka && (reka.gest || reka.szczyp))) { daneCzekaja = true; return; } // nic nie przerywa ruchu ręki
    wczytajDane();
    for (const [id, k] of karty) { const r = poId.get(id); if (!r) continue; k.r = r; wypelnijZycie(k); k.czesci.opis.textContent = (r.repo && r.repo.desc) || ''; k.ostatnie = ''; }
    pamiecImion.clear();
    przeliczStaly(); przeliczCiekly();
    przekazStanDoReki();
    plynWszystko(); zapamietajOdcisk(); popros();
  }

  // --- pomiar dla scen (przyrząd ręki) -----------------------------------------------------------------------------
  const api = {
    get t() { return t; }, get tAnim() { return !!tAnim; }, get lupa() { return { ...lupa }; }, get okno() { return { ...okno }; }, get regula() { return kopia(regula); },
    get krok() { return krok; }, get zaznaczone() { return t === 0 ? reka.stan().zaznaczone : [...zaznaczone]; }, get styk() { return styk; },
    pokazane: () => Object.fromEntries([...wyswietlane].map(([id, r]) => [id, { ...r }])),
    cele: () => Object.fromEntries([...ostatnieCele].map(([id, r]) => [id, { ...r }])),
    ciekly: () => (ck ? { ciecia: ck.ciecia.map((c) => ({ sciezka: c.sciezka, d: c.d, pozycja: c.pozycja, region: c.region })), komorki: Object.fromEntries(ck.komorki), dzielnice: ck.dzielnice.map((D) => ({ klucz: D.klucz, nazwa: D.nazwa, drobne: !!D.drobne, prostokat: D.prostokat, naglowek: D.naglowek, czlonkowie: D.czlonkowie })) } : null),
    staly: () => Object.fromEntries(staly.prostokaty),
    miejsca: () => Object.fromEntries(zapis.miejsca()),
    kamera: () => ({ ...reka.kam }), reka: () => reka, zapis: () => zapis.stan(), licznik: () => zapis.licznik,
    klatki: () => klatki.slice(), czysc: () => { klatki.length = 0; },
    przelacz, ustawT, odczucie: od, nazwy: () => Object.fromEntries(rzeczy.map((r) => [r.id, r.nazwa])),
    wezly: () => karty.size,
    // sąsiedztwo kafli (komórki stykające się bokiem) przy wszystkich wagach ×(0,8–1,2): czy topologia stoi
    testWag: (ziarno = 1) => {
      let z = ziarno; const los = () => ((z = (z * 16807) % 2147483647) / 2147483647);
      const W = { ...(regula.wagi || {}) };
      for (const r of rzeczy) W[r.id] = (W[r.id] || 1) * (0.8 + 0.4 * los());
      const u2 = M.ukladCiekly({ ...kont(), drzewo: regula.drzewa[postura], wagi: W, liczby: M.liczby(regula), postura });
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
    api, naSt, naDane, paleta: () => { paleta(); odswiezKarty(); }, przeladuj: () => { if (od.przeladuj) od.przeladuj(); odswiezKarty(); },
    zniszcz() {
      cancelAnimationFrame(zaplanowana); clearInterval(kamPetla); zapiszKamere();
      if (odlacz) odlacz(); ro.disconnect(); window.removeEventListener('keydown', klawisz); window.removeEventListener('blur', utrata); if (odZapisu) odZapisu();
      root.remove();
    },
  };
}
