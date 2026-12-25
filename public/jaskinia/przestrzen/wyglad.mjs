// Wygląd Przestrzeni: jak wygląda rzecz (barwa, pismo, części kafla i karty i ich skład), rodziny, powierzchnia, mapka.
// Wycięte z `dom.mjs` 11 XII 2026 przez Opusa czatu jako czysty ruch kodu (wygląd i zachowanie bez zmian), żeby linia
// wyglądu (Opus czatu) i linia ręki (Fable) nie pisały tych samych wierszy: szew z listu Fable z 11 XII 00:15.
// Tu rysowanie. W `dom.mjs` zostaje ręka, model, zapis, klej, kamera, pętla klatek i pasek okna (guziki z działaniem).
// Stałe (węzły DOM, mapy, wstrzyknięte moduły) przychodzą w kontekście; stan ręki, który `dom.mjs` przestawia, przez
// `stan()`: migawka na wejściu funkcji rysującej (w czasie jednego jej wywołania nic go nie zmienia).
// Status: próba, jak `dom.mjs` (TYMCZASOWE.md).

// pomocnicze: kopie z `dom.mjs`, żeby wygląd nie importował ręki
const ok = (n) => typeof n === 'number' && Number.isFinite(n);
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
export function h(tag, a = null, ...dzieci) {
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


export function utworzWyglad({ IDENT, karty, kolor, legenda, lupaTeraz, M, mapka, mieszajHex, od, P, pok, popros, powrot, pyl, root, siatka, swiatRzeczy, t_, warstwa = null, warstwaDz, warstwaKart, warstwaPol, wyswietlane, zoom, zoomIle, stan }) {
  // --- barwa: rampa życia motywu (ta sama co stara mapa działek: --h5…--h0, tusze --hk5…--hk0) -------------------------
  // Twarz kafla (t → 1): płyta w barwie wieku, między progami starej mapy ciągle (heatOf: 1, 3, 7, 14, 30 dni). Twarz karty
  // (t → 0): ciemna płyta motywu i jasny tusz, życie w pasie, kropce i wykresie. Pomiędzy barwa płyty miesza się funkcją t.
  // Tusz to ten z kandydatów (tusz stopnia, tusz motywu, tło), który daje największy kontrast; cichy tusz to najdalej
  // przesunięty ku płycie, przy którym zostaje 4,5:1.
  const KOTWICE = [[1, 5], [3, 4], [7, 3], [14, 2], [30, 1], [45, 0]];
  const stopienZ = (dni) => {
    if (!ok(dni)) return null;
    if (dni <= KOTWICE[0][0]) return 5;
    for (let i = 1; i < KOTWICE.length; i++) { const [d1, s1] = KOTWICE[i], [d0, s0] = KOTWICE[i - 1]; if (dni <= d1) { const u = (Math.log1p(dni) - Math.log1p(d0)) / (Math.log1p(d1) - Math.log1p(d0)); return s0 + (s1 - s0) * u; } }
    return 0;
  };
  const kanwaBarw = document.createElement('canvas').getContext('2d');
  const doHex = (c, zap = '#808080') => { if (!c) return zap; kanwaBarw.fillStyle = zap; kanwaBarw.fillStyle = c; const v = kanwaBarw.fillStyle; return /^#[0-9a-f]{6}$/i.test(v) ? v : zap; };
  const mies = (a, b, k) => (kolor && kolor.mieszajHex ? kolor.mieszajHex(a, b, k) : mieszajHex(a, b, k));
  const kontr = (a, b) => (kolor && kolor.kontrast ? kolor.kontrast(a, b) : 4.5);
  const luminancja = (a) => (kolor && kolor.luminancja ? kolor.luminancja(a) : 0.5);
  let K = null; const pamiecBarw = new Map();
  function paleta() {
    const p = P.paleta();
    const hx = (c, z) => doHex(c, z);
    K = { ...p, plyta: hx(p.plyta, '#171c2e'), plyta2: hx(p.plyta2 || p.plyta, '#1f2539'), tekst: hx(p.tekst, '#e9ebf3'), tekst2: hx(p.tekst2 || p.tekst, '#aeb4cb'),
      tlo: hx(p.tlo, '#0e111c'), reka: hx(p.reka, '#f2b14b'), zimny: hx(p.zimny || p.dawne, '#34476d'),
      rampa: (p.rampa || []).map((c, i) => hx(c, i ? '#2bcf63' : '#34476d')), tusze: (p.tusze || []).map((c) => hx(c, '#e9ebf3')) };
    if (K.rampa.length < 6) K.rampa = [K.zimny, '#4f9e57', '#4f9e57', '#4f9e57', '#2bcf63', '#3bff7a'];
    if (K.tusze.length < 6) K.tusze = [K.tekst, K.tekst, K.tekst, K.tekst, K.tlo, K.tlo];
    pamiecBarw.clear();
    root.style.setProperty('--prz-zimny', K.zimny);
  }
  paleta();
  const barwaRampy = (s) => { if (s == null) return K.zimny; const i = Math.floor(s), f = s - i; return i >= 5 ? K.rampa[5] : mies(K.rampa[i], K.rampa[i + 1], f); };
  // barwy jednej rzeczy: s = stopień życia (0–5, null = bez daty), wk = waga twarzy karty (0 kafel, 1 karta), stan = '' | 'n' (najechana) | 'z' (zaznaczona)
  function barwy(s, wk, stan, ash) {
    const k = (s == null ? 'x' : Math.round(s * 20)) + '|' + Math.round(wk * 50) + '|' + stan + '|' + (ash ? 1 : 0);
    let b = pamiecBarw.get(k);
    if (b) return b;
    const zycie = ash ? K.zimny : barwaRampy(s);
    // płyta kafla: stopień ≥ 1 ma barwę rampy (żywe jasne), stopień 0 i niżej ciemny granat rampy, zakończone i puste płyta motywu
    const kafel = ash || s == null ? K.plyta : zycie;
    const kandydaci = [K.tekst, K.tlo];
    if (s != null && !ash) { const i = Math.floor(s); kandydaci.push(K.tusze[i], K.tusze[Math.min(5, i + 1)]); }
    const u = wk * wk * (3 - 2 * wk);
    let plyta = mies(kafel, K.plyta, u);
    if (stan) plyta = mies(plyta, kontr(plyta, K.tekst) > kontr(plyta, K.tlo) ? K.tekst : K.tlo, stan === 'z' ? 0.1 : 0.06);
    let tusz = kandydaci[0];
    for (const c of kandydaci) if (kontr(c, plyta) > kontr(tusz, plyta)) tusz = c;
    // środek rampy (turkus) bywa za blisko obu tuszy: płyta odsuwa się od tuszu po 4%, aż imię ma 4,5:1 (jak barwyZycia)
    const odTuszu = luminancja(tusz) > 0.4 ? '#000000' : '#ffffff';
    const plyta0 = plyta;
    for (let i = 1; i <= 25 && kontr(tusz, plyta) < 4.6; i++) plyta = mies(plyta0, odTuszu, i * 0.04);
    let cichy = tusz;
    for (let i = 1; i <= 10; i++) { const c = mies(tusz, plyta, i * 0.05); if (kontr(c, plyta) < 4.5) break; cichy = c; }
    b = { plyta, tusz, cichy, zycie };
    if (pamiecBarw.size > 4000) pamiecBarw.clear();
    pamiecBarw.set(k, b);
    return b;
  }

  // pomiar imienia: płótno, krój tytułów okna (dwie szerokości kroju: zwykła i wąska)
  const plotno = document.createElement('canvas').getContext('2d');
  const pamiecMiar = new Map();
  let krojImion = '';
  const mierz = (tekst, sz) => { // 0,4 px na znak przy 100 px: odstęp liter z arkusza (.prz-imie, .004em), którego płótno nie zna
    const k = sz + '|' + tekst;
    let w = pamiecMiar.get(k);
    if (w === undefined) { const zapas = zapasEkranu(); plotno.font = `760 100px ${krojImion}`; plotno.fontStretch = sz === 100 ? 'normal' : sz === 87.5 ? 'semi-condensed' : sz === 62.5 ? 'extra-condensed' : 'condensed'; w = (plotno.measureText(tekst).width + tekst.length * 0.4) * zapas; if (pamiecMiar.size > 6000) pamiecMiar.clear(); pamiecMiar.set(k, w); }
    return w;
  };
  // Ekran, który stawia litery na całych pikselach, poszerza drobne pismo o parę procent wobec dużego (maszyna GitHuba, 24 XII: „MiniFeniks” 70 px zamiast 68,6), a model skaluje
  // miarę ze 100 px: dostaje więc zapas zmierzony na tym ekranie. Gdzie litery stoją między pikselami, zapas jest zerem.
  const zapasEkranu = () => {
    if (pamiecMiar.has('zapas')) return pamiecMiar.get('zapas'); let z = 1; plotno.fontStretch = 'normal'; const szer = (x, px) => { plotno.font = `760 ${px}px ${krojImion}`; return plotno.measureText(x).width / px; };
    for (const x of ['planet-matter-lab', 'MiniFeniks', 'MinecraftLike', 'Companion', 'Workshop']) { const w = szer(x, 100); for (const px of [11, 12, 13, 15]) z = Math.max(z, szer(x, px) / w); }
    z = Math.min(1.04, z < 1.002 ? 1 : z); pamiecMiar.set('zapas', z); return z;
  };
  const pamiecImion = new Map();
  // krój imion dochodzi po wejściu: pomiar sprzed jego załadowania mierzył krój zastępczy (imię ucięte o literę)
  const poKrojach = () => { pamiecMiar.clear(); pamiecImion.clear(); for (const e of dzEl.values()) delete e.dataset.mk; for (const k of karty.values()) { k.ostatnie = ''; k.linie = '#'; } popros(); };
  if (document.fonts) { document.fonts.ready.then(poKrojach).catch(() => {}); document.fonts.addEventListener?.('loadingdone', poKrojach); }
  function imieDla(r, szer, wys, karta, sImie, szerPion = szer, wysPion = wys, utnij = false) {
    // kubełki po 4 px pola; rozmiar pisma idzie potem ciągle za polem (mnożnik), więc nic nie skacze
    const q = (x) => Math.max(4, Math.round(x / 4) * 4);
    const bw = q(szer), bh = q(wys), pw = szerPion < 24 ? Math.max(4, Math.round(szerPion)) : q(szerPion), ph = q(wysPion); // wąski pas co do piksela: 14 px mieści najmniejsze pismo (13 px), a zaokrąglone do 12 zostawiało „FrameMatter” 24 × 248 bez nazwy
    const kw = Math.round(karta.w / 4) * 4, kh = Math.round(karta.h / 4) * 4;
    const k = r.id + '|' + bw + '|' + bh + '|' + kw + '|' + kh + '|' + pw + '|' + ph + '|' + Math.round(sImie.rozmiar.do * 2) + (utnij ? '|u' : '');
    let u = pamiecImion.get(k);
    if (u === undefined) {
      u = M.ulozImieRzeczy(r.nazwa, sImie, { w: kw, h: kh }, { szer: bw, wys: bh, szerPion: pw, wysPion: ph }, mierz, utnij ? { utnij } : {}) || null;
      if (pamiecImion.size > 6000) pamiecImion.clear();
      pamiecImion.set(k, u);
    }
    if (!u) return null;
    const s = u.pionowo ? Math.min(1, szerPion / pw, wysPion / ph) : Math.min(1, szer / bw, wys / bh);
    const chce = u.rozmiar * Math.min(1, s), od = sImie.rozmiar.od;
    // tam, gdzie rachunek ze 100 px nie jest ścisły (litery na całych pikselach) albo najmniejsze pismo trzyma się mimo ciaśniejszego pola, rozstrzyga pomiar w prawdziwym rozmiarze
    return { ...u, rozmiar: zapasEkranu() > 1 || chce <= od ? naPole(u, Math.max(od, chce), u.pionowo ? wysPion : szer) : chce };
  }
  // imię stoi całe: zmierzone w tym rozmiarze, w którym stanie, i w razie czego o ułamek mniejsze (na całych pikselach szerokość idzie skokami, stąd kilka kroków)
  function naPole(u, rozmiar, miejsce) {
    const st = u.szerokosc === 100 ? 'normal' : u.szerokosc === 87.5 ? 'semi-condensed' : u.szerokosc === 62.5 ? 'extra-condensed' : 'condensed';
    let r = rozmiar;
    for (let i = 0; i < 8; i++) {
      plotno.font = `760 ${r.toFixed(2)}px ${krojImion}`; plotno.fontStretch = st;
      const w = Math.max(...u.linie.map((l) => plotno.measureText(l).width + l.length * 0.004 * r));
      if (w <= miejsce + 0.3) break;
      r *= Math.max(0.97, Math.min(0.995, miejsce / w));
    }
    return r;
  }

  // --- jedna rzecz: części z przepisu składu (model.SKLAD_DOMYSLNY albo regula.drabina) --------------------------------
  const SVGNS = 'http://www.w3.org/2000/svg';
  // Wykres aktywności: 28 dni w zwykłej rzeczy, do 91 w dużej (więcej miejsca = dłuższa historia, nie większe słupki).
  // SVG ma wszystkie 91 dni; okno viewBox pokazuje ostatnie N (N rośnie ciągle z szerokością).
  const DNI_WYKRESU = 91, DNI_MIN = 28;
  // Wykres rytmu (11 XII, Opus czatu): linia z cichym polem pod nią, w tuszu płyty, jak iskra na starej Ścianie.
  // Wcześniej słupki dnia: na zielonej płycie wyglądały jak kod kreskowy, a dwa dni pracy jak dwie zabłąkane kropki
  // w środku kafla. Dzień waży tyle co sąsiedzi po połowie (1-2-1), żeby było widać rytm, a nie szum; wysokość
  // z pierwiastka, żeby jeden szczyt nie gasił reszty. Dni bez commitów leżą na osi, więc cisza też jest widoczna.
  function wykres(r) {
    const v = P.aktywnosc ? P.aktywnosc(r.repo, DNI_WYKRESU) : [];
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${DNI_WYKRESU} 20`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('prz-wks');
    const g = (i) => (i < 0 || i >= v.length ? 0 : Number(v[i]) || 0);
    const w = Array.from({ length: DNI_WYKRESU }, (_, i) => (g(i - 1) + 2 * g(i) + g(i + 1)) / 4);
    const mx = Math.max(1e-6, ...w);
    const y = (x) => (19.4 - 17.6 * Math.sqrt(x / mx)).toFixed(2);
    let d = '';
    for (let i = 0; i < DNI_WYKRESU; i++) d += (i ? 'L' : 'M') + (i + 0.5) + ' ' + y(w[i]);
    const nowy = (n, a) => { const e = document.createElementNS(SVGNS, n); for (const [k0, v0] of Object.entries(a)) e.setAttribute(k0, v0); return e; };
    svg.append(nowy('rect', { x: '0', y: '19.6', width: String(DNI_WYKRESU), height: '0.4', class: 'os' }),
      nowy('path', { d: d + `L${DNI_WYKRESU - 0.5} 20L0.5 20Z`, class: 'a' }), nowy('path', { d, class: 'l' }));
    const suma = v.slice(-DNI_MIN).reduce((a, b) => a + b, 0), sumaWsz = v.reduce((a, b) => a + b, 0);
    return { svg, suma, sumaWsz, v };
  }
  // --- rzecz położona na Starcie (polozone.mjs): znak albo obraz z nazwą, jak na pulpicie; karteczka to sam tekst ------------------
  // Nie udaje projektu: nie ma wieku, commitów ani wykresu, więc nie idzie przez przepis składu. Pola wspólne z kartą projektu (kb, pas, blask, kropka…) zostają, bo pętla rysowania i odczucie są jedne.
  function nowaPolozona(r) {
    const el = h('div', { class: 'prz-k prz-pol', 'data-id': r.id, 'data-repo': '' }), pas = h('i', { class: 'prz-pas', 'aria-hidden': 'true' }), blask = h('i', { class: 'prz-blask', 'aria-hidden': 'true' }), kropka = h('i', { hidden: true });
    const ob = h('div', { class: 'prz-pol-ob', hidden: true, 'aria-hidden': 'true' }), ik = h('span', { class: 'prz-pol-ik', 'aria-hidden': 'true' }), im = h('b', { class: 'prz-pol-im' }), op = h('span', { class: 'prz-pol-op' }), tx = h('div', { class: 'prz-pol-tx' });
    const otw = P.otworzPolozona ? h('button', { class: 'prz-pol-ot', type: 'button', onclick: (e) => { e.stopPropagation(); P.otworzPolozona(k.r.dodane); } }, P.ikona ? P.ikona('ext', 12) : '↗') : null;
    const kb = h('div', { class: 'prz-kb' }, blask, pas, kropka, ob, h('div', { class: 'prz-pol-in' }, ik, h('span', { class: 'prz-pol-na' }, im, op)), tx, otw);
    el.append(kb);
    const k = { el, kb, pas, blask, kropka, pol: { ob, ik, im, op, tx, otw }, ostatnie: '', r, ust: { czeka: 0 }, stopien: null, ash: false };
    wypelnijPolozona(k); k.zk = P.zywyKafel ? P.zywyKafel(r.dodane, kb, { id: r.id }) : null; return k;
  }
  const barwaRzeczy = (r) => { if (r.dodane) return barwyPolozonej({ not: r.dodane.r === 'notatka', ton: r.dodane.ton || 0 }, ''); const ash = !!(r.repo && r.repo.life === 'zakończone'); return barwy(ash ? null : stopienZ(r.repo && P.wiekDni ? P.wiekDni(r.repo) : null), 0, '', ash); };
  function obrazekTeczki(z) {
    const kw = (r) => { const src = r && (typeof r.obraz === 'string' ? r.obraz : r.obraz && r.obraz.src) || '', b = r && barwaRzeczy(r); return h('i', { style: r ? `background:${b.plyta}` : '' }, src && /^(https?:\/\/|\/|data:image\/)/.test(src) ? h('img', { src, alt: '', draggable: 'false', loading: 'lazy', decoding: 'async' }) : null); };
    return h('span', { class: 'prz-pol-tk' }, ...Array.from({ length: z.length > 4 ? 9 : 4 }, (_, i) => kw(z[i])));
  }
  function wypelnijPolozona(k) {
    const r = k.r, w = r.dodane, q = k.pol, not = w.r === 'notatka', src = !not && typeof r.obraz === 'string' && /^(https?:\/\/|\/|data:image\/)/.test(r.obraz) ? r.obraz : '';
    k.not = not; k.ton = not ? w.ton || 0 : null; k.el.dataset.ton = not ? 'not' : r.ton || ''; k.el.classList.toggle('not', not); k.el.classList.toggle('zob', !!src);
    if (q.im.textContent !== r.nazwa) q.im.textContent = r.nazwa; q.op.textContent = not ? '' : r.opis || ''; if (q.tx.textContent !== (not ? w.tekst : '')) q.tx.textContent = not ? w.tekst : '';
    k.kb.title = not ? '' : r.nazwa + (r.opis ? '\n' + r.opis : '');
    const tecz = w.r === 'teczka'; k.el.classList.toggle('tecz', tecz); if (tecz) { const z = r.zawartosc || [], zn = 't' + z.length + '|' + z.slice(0, 9).map((x) => x.id + (x.zycie || '') + (x.obraz ? 1 : 0)).join(); if (q.ik.dataset.g !== zn) { q.ik.dataset.g = zn; q.ik.replaceChildren(obrazekTeczki(z)); q.ik.classList.toggle('dziewiec', z.length > 4); } }
    else if (!not && q.ik.dataset.g !== (r.glif || '')) { q.ik.dataset.g = r.glif || ''; q.ik.replaceChildren(P.ikona ? P.ikona(r.glif, 40) : ''); }
    if (q.ob.dataset.src !== src) { q.ob.dataset.src = src; q.ob.replaceChildren(...(src ? [h('img', { src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' })] : [])); }
    q.ob.hidden = !src; if (q.otw) { q.otw.hidden = not; q.otw.title = q.otw.ariaLabel = t_('Otwórz: {0}', r.nazwa); }
    if (!src && !not && P.obrazPolozonej && k.pytano !== r.id + JSON.stringify(w)) { k.pytano = r.id + JSON.stringify(w); P.obrazPolozonej(w).then((o) => { if (o && karty.get(r.id) === k) { k.r = { ...k.r, obraz: o }; k.wlasnyObraz = o; wypelnijPolozona(k); popros(); } }).catch(() => {}); }
    k.ostatnie = ''; k.zk?.wpis(w);
  }
  // Karteczka: największe pismo (11–26 px), przy którym cały tekst stoi w środku; gdy i najmniejsze nie wystarcza, widać początek.
  const pamiecKarteczek = new Map();
  function pismoKarteczki(tekst, w, hh) {
    const kl = Math.round(w / 4) + '|' + Math.round(hh / 4) + '|' + tekst; let f = pamiecKarteczek.get(kl); if (f) return f;
    plotno.font = `560 100px ${getComputedStyle(root).fontFamily}`; plotno.fontStretch = 'normal'; const szer = new Map(), m = (s) => { let x = szer.get(s); if (x === undefined) szer.set(s, x = plotno.measureText(s).width / 100); return x; };
    const wierszy = (px) => { let n = 0; for (const l of tekst.split('\n')) { let x = 0, ile = 1; for (const s of l.split(/(?<=\s)/)) { const q = m(s) * px; if (x > 0 && x + m(s.trimEnd()) * px > w) { ile++; x = 0; } if (q > w) { ile += Math.floor(q / w); x = q % w; } else x += q; } n += ile; } return n; };
    f = 26; while (f > 11 && (wierszy(f) * f * 1.32 > hh || tekst.split(/\s+/).some((s) => m(s) * f > w && f > 13))) f -= f > 16 ? 1 : 0.5;
    if (pamiecKarteczek.size > 600) pamiecKarteczek.clear(); pamiecKarteczek.set(kl, f); return f;
  }
  function ulozPolozona(k, sw, sh, wk) {
    k.zk?.rozmiar(sw, sh);
    const q = k.pol, m = Math.min(sw, sh), bez = m < 26 || sw < 34; k.el.classList.toggle('kropka', m < 14); k.kb.style.borderRadius = (3 + 7 * wk).toFixed(1) + 'px';
    if (k.not) { const p = tnij(m * 0.07, 4, 14); k.kb.style.padding = `${p.toFixed(1)}px ${(p * 1.15).toFixed(1)}px`; q.tx.style.fontSize = pismoKarteczki(k.r.dodane.tekst, Math.max(8, sw - 2 - 2.3 * p), Math.max(8, sh - 2 - 2 * p)) + 'px'; q.tx.hidden = bez; return; }
    k.kb.style.padding = '0'; const zOb = !q.ob.hidden, obok = !zOb && (sw > sh * 2.1 || sh < 62), pion = !zOb && !obok && sw < 58 && sh > sw * 1.8;
    k.el.classList.toggle('obok', obok); k.el.classList.toggle('waska', pion);
    const tk = k.r.dodane.r === 'teczka', ik = zOb ? 0 : obok ? tnij(sh * (tk ? 0.66 : 0.5), 14, tk ? 60 : 40) : tnij(Math.min(sw * (tk ? 0.6 : 0.46), sh * (tk ? 0.58 : 0.4)), 14, tk ? 130 : 84), f = tnij(Math.min(obok ? sh * 0.3 : m * 0.14, 20), 11, 20);
    q.ik.hidden = zOb; q.ik.style.width = q.ik.style.height = ik.toFixed(1) + 'px'; q.im.style.fontSize = f.toFixed(1) + 'px'; q.im.hidden = bez || (!obok && !zOb && sh < ik + f * 1.3 + 8);
    const miejsce = obok ? sh - 6 : sh - (zOb ? sh * 0.45 : ik) - 16, wier = Math.max(1, Math.min(3, Math.floor(miejsce / (f * 1.2)))); q.im.style.webkitLineClamp = String(wier);
    q.op.hidden = bez || !k.r.opis || miejsce < wier * f * 1.2 + 30 || sw < 120; if (q.otw) q.otw.hidden = m < 34;
  }
  // Karteczka jest z papieru, który widać z daleka: barwa ręki albo jedna z czterech; reszta stoi na cichej płycie, żeby nie krzyczała obok barw życia projektów.
  function barwyPolozonej(k, st) {
    const kl = 'pol|' + (k.ton ?? 'x') + '|' + st; let b = pamiecBarw.get(kl); if (b) return b;
    let plyta = k.not ? [mies(K.reka, K.plyta, 0.14), mies(K.rampa[4], K.plyta, 0.3), mies(K.rampa[2], K.plyta, 0.25), mies('#d9718a', K.plyta, 0.18), mies(K.tekst, K.plyta, 0.12)][k.ton || 0] : K.plyta2;
    if (st) plyta = mies(plyta, kontr(plyta, K.tekst) > kontr(plyta, K.tlo) ? K.tekst : K.tlo, st === 'z' ? 0.12 : 0.07);
    const tusz = kontr(K.tlo, plyta) > kontr(K.tekst, plyta) ? K.tlo : K.tekst; let cichy = tusz; for (let i = 1; i <= 10; i++) { const c = mies(tusz, plyta, i * 0.05); if (kontr(c, plyta) < 4.5) break; cichy = c; }
    b = { plyta, tusz, cichy, zycie: k.not ? plyta : mies(K.tekst2, K.plyta, 0.45) }; pamiecBarw.set(kl, b); return b;
  }
  const barwaKarteczki = (ton) => barwyPolozonej({ not: true, ton }, '').plyta;
  function nowaKarta(r) {
    if (r.dodane) return nowaPolozona(r);
    const { nazwyRodzin } = stan();
    const el = h('div', { class: 'prz-k', 'data-id': r.id, 'data-repo': r.repo ? r.repo.name : '' });
    const kb = h('div', { class: 'prz-kb' });
    const pas = h('i', { class: 'prz-pas', 'aria-hidden': 'true' });
    const imieA = h('div', { class: 'prz-imie' }), imieB = h('div', { class: 'prz-imie', style: 'opacity:0' }), imieBox = h('div', { class: 'prz-imiebox' }, imieA, imieB);
    const rp = r.repo;
    const znak = h('div', { class: 'prz-znak', 'aria-hidden': 'true' });
    // znak (płótno) i wykres (SVG) powstają dopiero, gdy rzecz pierwszy raz ma na nie miejsce: przy 300 rzeczach
    // większość to drobne bez tekstu, a 300 płócien i 27 000 słupków w DOM kosztowało każdą klatkę
    const kropka = h('i', { class: 'prz-kropka', 'aria-hidden': 'true' });
    const zyT = h('span', { class: 'prz-zyt' });
    const czesci = {
      zycie: h('div', { class: 'prz-c prz-zy' }, kropka, zyT),
      opis: h('div', { class: 'prz-c prz-op' }),
      cytat: h('div', { class: 'prz-c prz-cy' }),
      wykres: h('div', { class: 'prz-c prz-wk' }),
      czeka: h('div', { class: 'prz-c prz-cz' }),
      krok: h('div', { class: 'prz-c prz-kk' }),
      ostatni: h('div', { class: 'prz-c prz-os' }),
      autorzy: h('div', { class: 'prz-c prz-au' }),
      pr: h('div', { class: 'prz-c prz-pr' }),
      rodzina: h('div', { class: 'prz-c prz-rod', text: nazwyRodzin.get(r.rodzina) || '' }),
    };
    const kol = h('div', { class: 'prz-kol' }, imieBox, czesci.zycie);
    const glowa = h('div', { class: 'prz-glowa' }, znak, kol);
    const liczby = h('span', { class: 'prz-lb' });
    const nr = h('span', { class: 'prz-nr' });
    const graSie = rp && rp.pages && rp.life !== 'zakończone';
    const martwy = graSie && rp.zagraj && rp.zagraj.ok === false;
    let zagraj = null, zagrajNapis = null;
    if (graSie) {
      zagraj = P.zagrajA(rp);
      zagraj.classList.add('prz-zagraj');
      zagrajNapis = zagraj.querySelector('span');
      if (zagrajNapis) zagrajNapis.classList.add('prz-zl');
      if (martwy) { zagraj.classList.add('martwy'); zagraj.title = t_('Link „Zagraj” nie odpowiada (status {0} przy ostatnim sprawdzeniu)', rp.zagraj.status ?? '?'); }
      else zagraj.title = t_('Zagraj (Shift: w nowym oknie obok)');
    }
    const stopka = h('div', { class: 'prz-stopka' }, liczby, zagraj, nr);
    const u = h('span', { class: 'prz-u' }), nowe = h('i', { class: 'prz-nowe', title: t_('nowe od ostatniej wizyty') });
    const syg = h('div', { class: 'prz-syg' }, nowe, u);
    const blask = h('i', { class: 'prz-blask', 'aria-hidden': 'true' });
    // obraz najnowszej wersji (15 XII): okno do jego świata w wolnym miejscu rzeczy, nad rytmem i stopką
    const obraz = h('div', { class: 'prz-obraz', hidden: true, 'aria-hidden': 'true' });
    kb.append(blask, pas, glowa, czesci.opis, czesci.cytat, czesci.czeka, czesci.ostatni, czesci.krok, czesci.pr, czesci.autorzy, czesci.rodzina, obraz, czesci.wykres, stopka);
    // sygnały leżą poza płytą (w rzeczy): w kaflu w rogu płyty, w karcie na jej narożniku jak na starej Ścianie
    el.append(kb, syg);
    const k = { el, kb, pas, blask, glowa, kol, znak, kropka, zyT, imieBox, imie: [imieA, imieB], ia: 0, linie: '', czesci, liczby, nr, stopka, syg, u, nowe, zagraj, zagrajNapis, obraz, obrazSrc: '', ostatnie: '', r };
    wypelnij(k);
    return k;
  }
  // Kafel mówi po ludzku (16 XII, Fable ST5): duży kafel to pierwszy ekran Jozza, który nie jest programistą. Reguła dla
  // wszystkich projektów, nie ręczne opisy: z tytułu zmiany bierzemy ludzką część (zwykle to, co w nawiasie), a zdanie, w
  // którym zostaje technika (numer zgłoszenia, plik, gałąź, scalenie, commit), znika z kafla. Puste miejsce jest lepsze
  // niż żargon; pełny tekst zostaje w podpowiedzi i w karcie projektu.
  const TECH = /#\d|\b(main|master|merge[ds]?|commit\w*|PR|pull request|branch\w*|remote|revert|rebase|README|AGENTS|CI|workflow|gh-pages|HEAD)\b|scal\w*|gałę\w*|gałąź|\b[\w-]+\.(md|mjs|js|ts|json|yml|yaml|py|html|css)\b|\w\/\w|`|\[!/i;
  function poLudzku(s0) {
    let s = String(s0 || '').trim();
    if (!s) return '';
    const naw = s.match(/\(([^()]{12,})\)\s*$/);
    if (naw && (TECH.test(s.slice(0, naw.index)) || /^\s*(scalenie|merge)/i.test(s))) s = naw[1].trim();
    s = s.replace(/^[a-z]+(\([^)]*\))?!?:\s*/i, (m0) => (/^(feat|fix|chore|docs|refactor|style|test|perf|build)\b/i.test(m0) ? '' : m0));
    if (TECH.test(s)) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function pierwszeZdanie(s0) {
    const s = String(s0 || '').trim();
    const m = s.match(/^.{20,}?[.!?](\s|$)/);
    return m ? m[0].trim() : s;
  }
  // treść rzeczy z danych (przy wejściu i przy danych żywych); rysowanie zmienia tylko alfę i miejsce
  function wypelnij(k) {
    if (k.pol) { if (!k.r.obraz && k.wlasnyObraz) k.r = { ...k.r, obraz: k.wlasnyObraz }; return wypelnijPolozona(k); }
    const { wizyta } = stan();
    const r = k.r, rp = r.repo;
    k.ust = P.ustalenia && rp ? P.ustalenia(rp) : { czeka: 0, wysokie: false, zdecydowane: 0, zdania: [] };
    k.nowa = !!(rp && wizyta && rp.last_ts > wizyta);
    k.ash = !!(rp && rp.life === 'zakończone');
    k.dni = rp && P.wiekDni ? P.wiekDni(rp) : null;
    k.stopien = k.ash ? null : stopienZ(k.dni);
    // obraz najnowszej wersji: adres w polu `obraz` rzeczy albo jej repo (napis albo { src }); tylko http(s) albo ścieżka
    // domu. Kto kładzie zdjęcia wersji (linia wersji z obrazem), kładzie tam adres; bez niego rzecz zostaje bez okna, nie udaje
    const ob = (r.obraz && (r.obraz.src || r.obraz)) || (rp && rp.obraz && (rp.obraz.src || rp.obraz)) || '';
    const src = typeof ob === 'string' && /^(https?:\/\/|\/)/.test(ob) ? ob : '';
    if (src !== k.obrazSrc) { k.obrazSrc = src; k.obraz.replaceChildren(); k.obraz.hidden = true; }
    k.czesci.rodzina.textContent = stan().nazwyRodzin.get(r.rodzina) || '';
    if (!rp) return;
    const kiedy = P.kiedy ? P.kiedy(rp.last_ts) : '';
    const ile = P.ile ? P.ile(rp.commits || 0, 'commit', 'commity', 'commitów') : `${rp.commits || 0} ${t_('commitów')}`;
    const zyA = k.ash ? t_('zakończone') : rp.last_ts ? kiedy : rp.projekt ? t_('nowy projekt') : t_('pusto: bez commitów'), zyB = k.ash || rp.last_ts ? ile : '';
    // całymi kawałkami: gdzie „4 godz. temu” albo „2045 commitów” się nie mieści, zostaje „4 godz.” i „2045”, a nie „4 godz. te…” i „2045 com…” (obca ręka na 1366 px, 24 XII)
    const kawalki = (x, przed) => { const d = x.indexOf(': '), i = x.lastIndexOf(' '), l = d > 0 ? [x.slice(0, d), x.slice(d)] : i > 0 && x.split(' ').length <= 3 ? [x.slice(0, i), ' ' + x.slice(i + 1)] : [x]; return l.map((y, j) => h('span', null, !j && przed ? h('span', { class: 'prz-zy-s', text: przed }) : null, y)); };
    k.zyT.replaceChildren(h('span', { class: 'prz-zy-a' }, ...kawalki(zyA)), ...(zyB ? [h('span', { class: 'prz-zy-b' }, h('span', null, h('span', { class: 'prz-zy-s', text: ' · ' }), zyB))] : []));
    k.dlZycia = [zyA.length, zyB.length];
    k.najZycia = Math.max(...[...k.zyT.querySelectorAll('.prz-zy-a > :first-child')].map((x) => x.lastChild.textContent.length), 0); // najdłuższy kawałek, bez którego wiersz nic nie mówi
    // co to jest: zdanie po ludzku (P.zdanie: jego albo zaproponowane), potem opis z repo, a pierwsze zdanie README tylko wtedy, gdy samo nie jest techniką (notatki „[!IMPORTANT]” itp.)
    const lead0 = rp.readme && rp.readme.lead ? pierwszeZdanie(rp.readme.lead) : '';
    const lead = lead0 && !TECH.test(lead0) ? lead0 : '';
    k.czesci.opis.textContent = (P.zdanie && P.zdanie(rp)) || (rp.desc && lead && !lead.toLowerCase().startsWith(String(rp.desc).toLowerCase()) && rp.desc.length < 40 ? `${rp.desc}: ${lead}` : rp.desc || lead);
    k.czesci.opis.title = rp.readme && rp.readme.lead && rp.readme.lead !== lead ? String(rp.readme.lead).slice(0, 600) : '';
    // co się ostatnio zmieniło: ludzka część tytułu zmiany; technika (gałąź, autorzy, zgłoszenia) w podpowiedzi
    const gd = (rp.branches || []).find((b) => b && b.n === rp.default) || (rp.branches || [])[0];
    const au = (rp.authors || []).filter((x) => Array.isArray(x) && x[0]);
    const prs = (rp.prs && rp.prs.open_list) || [];
    const zmiana = gd && gd.s ? poLudzku(gd.s) : '';
    k.czesci.ostatni.textContent = zmiana ? `${t_('Ostatnio:')} ${zmiana}` : '';
    k.czesci.ostatni.title = gd && gd.s ? [t_('Ostatni commit na {0}', gd.n) + ': ' + gd.s, ...(au.length ? ['', ...au.map((x) => `${x[0]}: ${x[1]}`)] : [])].join('\n') : '';
    k.czesci.autorzy.textContent = '';
    k.czesci.autorzy.title = au.length ? au.map((x) => `${x[0]}: ${x[1]}`).join('\n') : '';
    const prL = prs.map((x) => poLudzku(x.t)).filter(Boolean).slice(0, 3);
    k.czesci.pr.replaceChildren(...prL.map((x) => h('div', { class: 'prz-prz', text: `${t_('W drodze:')} ${x}` })));
    k.czesci.pr.title = prs.length ? prs.map((x) => `#${x.n} ${x.t || ''}`).join('\n') : '';
    const st = rp.state || {};
    const stL = poLudzku(st.status);
    k.czesci.cytat.textContent = stL ? `„${stL}”` : '';
    k.czesci.cytat.title = st.status ? t_('Stan według notatki w repo') + (stL ? '' : ': ' + st.status) : '';
    const krokL = st.next && st.next.length && st.next[0].t ? poLudzku(st.next[0].t) : '';
    k.czesci.krok.textContent = krokL ? '→ ' + krokL : '';
    const br = Array.isArray(rp.branches) ? rp.branches.length : 0;
    const pr = rp.api === false ? '?' : rp.prs ? rp.prs.open || 0 : 0;
    k.liczby.textContent = '';
    k.liczby.title = `${P.ile ? P.ile(br, 'gałąź', 'gałęzie', 'gałęzi') : br + ' ' + t_('gałęzi')} · ${pr} PR`;
    // numer kolejności założenia stoi w dymku nazwy, nie na karcie: jego słowo 17 XII 16:44 (przez Muse w domu):
    // „Dla mnie nie przekszuje to istotnej informacji powinno być ukryte”; agenci wołają nim projekty, więc nie znika całkiem
    k.nr.textContent = '';
    k.imieBox.title = rp.no != null ? 'nr ' + rp.no : '';
    const U = k.ust;
    k.u.textContent = U.czeka ? String(U.czeka) : '';
    k.u.classList.toggle('hi', !!U.wysokie);
    k.u.title = U.czeka ? t_('{0} do Twojej decyzji', P.ile ? P.ile(U.czeka, 'ustalenie', 'ustalenia', 'ustaleń') : U.czeka) + (U.zdecydowane ? ' · ' + t_('{0} zdecydowanych', U.zdecydowane) : '') : '';
    // co na mnie czeka: ustalenia, które da się powiedzieć po ludzku; techniczne liczą się w znaczku i stoją w podpowiedzi
    const zdL = (U.zdania || []).map((z) => ({ ...z, tekst: poLudzku(z.tekst) })).filter((z) => z.tekst);
    k.czesci.czeka.replaceChildren(...zdL.slice(0, 4).map((z) => h('div', { class: 'prz-czz' + (z.wysokie ? ' hi' : ''), text: z.tekst })));
    k.czesci.czeka.title = (U.zdania || []).map((z) => z.tekst).join('\n');
    const v = P.aktywnosc ? P.aktywnosc(rp, DNI_WYKRESU) : [];
    const w = { suma: v.slice(-DNI_MIN).reduce((a0, b0) => a0 + b0, 0), sumaWsz: v.reduce((a0, b0) => a0 + b0, 0) };
    if (k.wykresSvg) { k.wykresSvg.remove(); k.wykresSvg = null; if (k.wykresPodpis) { k.wykresPodpis.remove(); k.wykresPodpis = null; } }
    k.czesci.wykres.title = t_('Aktywność z {0} dni: {1}', DNI_MIN, P.ile ? P.ile(w.suma, 'commit', 'commity', 'commitów') : w.suma);
    k.pusty = { ostatni: !k.czesci.ostatni.textContent, autorzy: !k.czesci.autorzy.textContent, pr: !prL.length, opis: !k.czesci.opis.textContent, cytat: !k.czesci.cytat.textContent, krok: !k.czesci.krok.textContent, czeka: !zdL.length, wykres: !w.sumaWsz, rodzina: !k.czesci.rodzina.textContent };
    k.ileZdan = Math.min(4, zdL.length);
    k.ilePr = Math.min(3, prL.length);
    k.dlOpisu = k.czesci.opis.textContent.length; k.dlCytatu = k.czesci.cytat.textContent.length;
    k.ostatnie = '';
  }
  // wysokości części (px przy pełnej alfie), z odstępem nad częścią; wykres rośnie z rzeczą
  let brudnych = 0, znakiBudzet = 6; // znak (płótno) rysuje się najwyżej po 6 na klatkę
  const WYS = { stopka: 20, zycie: 15, opis: 49, cytat: 34, czeka: 34, krok: 19, ostatni: 19, autorzy: 19, pr: 34, rodzina: 18 };
  const SZER_ZNAKU = 46;
  // Twarz karty ma własną drabinę (11 XII, Opus czatu, po sumieniu kroku 1): karta stanu stałego jest dużo mniejsza niż
  // kafel, a ma nieść to, co karta starej Ściany: rytm i liczby już na zwykłej dużej karcie, opis z bliska. Szczeble
  // kafla zostają jak w SKLAD_DOMYSLNY, a alfa części płynie między twarzami z wagą twarzy karty. Imię w twarzy karty ma
  // najwyżej 17 px: z bliska więcej treści, nie większe pismo (O4). Reguła z własną drabiną rządzi w obu twarzach (O9).
  const zam = Object.freeze;
  const PRZEPIS_KARTY = zam({ v: 1, szczeble: zam([
    zam({ co: 'wykres', miara: zam({ szer: 1, wys: 2 }), od: 140, do: 160 }),
    zam({ co: 'liczby', miara: zam({ szer: 1, wys: 1.6 }), od: 150, do: 170 }),
    zam({ co: 'opis', miara: zam({ szer: 1, wys: 1.3 }), od: 165, do: 195 }),
  ]) });
  const IMIE_KARTY_DO = 17;
  // Wcięcie rodziny w stanie ciekłym (15 XII, Opus czatu): kafel, który stoi na brzegu swojej dzielnicy, jest rysowany
  // o WCIECIE px dalej od tego brzegu. Odstęp między rodzinami robi się większy niż między kaflami jednej rodziny, a taca
  // rodziny (rysujDzielnice) czyta się jak pudełko rodziny na starej mapie działek. To wygląd, nie układ: komórki modelu,
  // z których korzysta ręka (chwyt, upuszczanie), zostają bez zmian. Brzeg poznajemy po prostokącie modelu, nie po
  // pozycji na ekranie, więc w przejściu wcięcie rośnie płynnie z t.
  const WCIECIE = 4;
  let brzegiDla = null, brzegiMapa = null;
  function brzegiRodzin(ck) {
    if (!ck) return null;
    if (brzegiDla === ck) return brzegiMapa;
    const m = new Map(), tol = 3.6;
    for (const D of ck.dzielnice || []) {
      const P0 = D.prostokat; if (!P0) continue;
      const x0 = P0.x, x1 = P0.x + P0.w, y0 = P0.y + (D.naglowek ? D.naglowek.h : 0), y1 = P0.y + P0.h;
      for (const id of D.czlonkowie || []) {
        const q = ck.prostokaty && ck.prostokaty.get(id); if (!q) continue;
        const e = { l: Math.abs(q.x - x0) <= tol ? 1 : 0, p: Math.abs(x1 - (q.x + q.w)) <= tol ? 1 : 0,
          g: !D.naglowek && Math.abs(q.y - y0) <= tol ? 1 : 0, d: Math.abs(y1 - (q.y + q.h)) <= tol ? 1 : 0 };
        if (e.l || e.p || e.g || e.d) m.set(id, e);
      }
    }
    brzegiDla = ck; brzegiMapa = m;
    return m;
  }

  function rysujKarty(czas) {
    const { reka, t, zaznaczone, mGest, regula, szukaj, tAnim, suwakCzas, poId, najechana, fokusKlaw, fokus, okno, uklad } = stan();
    const brzegi = t > 0 ? brzegiRodzin(uklad) : null;
    const rs = reka.stan();
    const stanR = new Map(rs.rzeczy.map((r) => [r.id, r]));
    const zazn = t === 0 ? new Set(rs.zaznaczone) : zaznaczone;
    const niesione = new Set(rs.rzeczy.filter((r) => r.niesiona).map((r) => r.id));
    if (mGest && mGest.niesie) for (const i of mGest.ids || [mGest.id]) niesione.add(i);
    const przepis = M.przepisSkladu(regula);
    const sImie = M.szczebelSkladu(przepis, 'imie');
    const fraza = szukaj.trim().toLowerCase();
    const wk = regula && regula.twarz === 'kafel' ? 0 : 1 - t; // waga twarzy karty; na pulpicie (uklady.mjs) kafel zostaje kaflem także puszczony luzem
    const wola = M.wolaSkladu(regula), tk = Math.round(t * 100) + JSON.stringify((regula && regula.sklad) || 0); // inny skład układa każdy kafel od nowa
    // przy wielu rzeczach w czasie przejścia treść zostaje z ostatniego ułożenia (tylko płyta zmienia rozmiar i barwę);
    // pełne ułożenie wraca w pierwszej klatce po przejściu
    const tanio = (!!tAnim || performance.now() - suwakCzas < 160) && wyswietlane.size > 80;
    let budzet = wyswietlane.size > 80 ? 36 : Infinity; // po tanim przejściu pełne ułożenie wraca po kawałku, nie jedną długą klatką
    brudnych = 0; znakiBudzet = 6;
    // punkt pośredni: mniejsze leży na wierzchu; rzecz zakryta w ponad połowie traci tekst (zostaje barwa)
    const zakryte = new Map();
    if (t > 0 && t < 1 && wyswietlane.size <= 150) {
      const L0 = [...wyswietlane];
      for (let i = 0; i < L0.length; i++) for (let j = i + 1; j < L0.length; j++) {
        const [ia, a0] = L0[i], [ib, b0] = L0[j];
        const ix = Math.min(a0.x + a0.w, b0.x + b0.w) - Math.max(a0.x, b0.x), iy = Math.min(a0.y + a0.h, b0.y + b0.h) - Math.max(a0.y, b0.y);
        if (ix <= 0 || iy <= 0) continue;
        const pod = a0.w * a0.h >= b0.w * b0.h ? ia : ib;
        zakryte.set(pod, (zakryte.get(pod) || 0) + ix * iy);
      }
    }
    for (const [id, p0] of wyswietlane) {
      const r = poId.get(id);
      if (!r) continue;
      // wąski pas nie oddaje wcięciu szerokości, której potrzebuje jego nazwa: na telefonie „FrameMatter” miał 18 px, a po wcięciu 10 px i ani litery
      const e0 = brzegi && brzegi.get(id), wc = (x) => t * tnij((x - 18) / 4, 0, WCIECIE), dX = wc(p0.w), dY = wc(p0.h);
      const p = e0 ? { x: p0.x + dX * e0.l, y: p0.y + dY * e0.g, w: p0.w - dX * (e0.l + e0.p), h: p0.h - dY * (e0.g + e0.d) } : p0;
      let k = karty.get(id);
      if (!k) { k = nowaKarta(r); karty.set(id, k); warstwaKart.append(k.el); }
      const sw = Math.max(1, p.w), sh = Math.max(1, p.h);
      const sr = stanR.get(id);
      const czyZazn = zazn.has(id) || (sr && zazn.has(sr.grupa));
      const stan = czyZazn ? 'z' : najechana === id || niesione.has(id) || (sr && sr.potracona) ? 'n' : '';
      const gasnie = fraza && !M.pasuje(r, fraza);
      k.el.classList.toggle('fokus', fokusKlaw && fokus === id);
      const zak = (zakryte.get(id) || 0) / Math.max(1, sw * sh) > 0.5;
      k.kb.classList.toggle('zakryta', zak);
      const klucz = `${Math.round(p.x * 10)},${Math.round(p.y * 10)},${Math.round(sw * 10)},${Math.round(sh * 10)}|${stan}|${gasnie ? 1 : 0}|${niesione.has(id) ? 1 : 0}|${warstwa ? warstwa(id) : 0}|${tk}`;
      if (klucz !== k.ostatnie) {
        const zmianaRozmiaru = !k.ostatnie || k.ostatnie.split('|')[0].split(',').slice(2).join() !== klucz.split('|')[0].split(',').slice(2).join() || k.tkOst !== tk;
        k.ostatnie = klucz; k.tkOst = tk;
        if (tanio && k.baza) {
          // przejście przy wielu rzeczach: rzecz zostaje w rozmiarze ostatniego ułożenia, a zmianę rozmiaru robi transformacja
          // (bez przeliczania układu wnętrza w każdej klatce); pełne ułożenie wraca w pierwszej klatce po przejściu
          k.el.style.transform = `translate(${p.x}px, ${p.y}px) scale(${(sw / k.baza.w).toFixed(4)}, ${(sh / k.baza.h).toFixed(4)})`;
        } else {
          k.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
          k.el.style.width = sw + 'px'; k.el.style.height = sh + 'px';
          k.baza = { w: sw, h: sh };
        }
        k.el.style.zIndex = niesione.has(id) ? '20000' : String(((q) => (q > 0 ? 9100 + q : q < 0 ? Math.max(1, 200 + q) : 201 + Math.min(8800, Math.round(9e6 / Math.max(1, sw * sh)))))(warstwa ? warstwa(id) : 0));
        k.el.classList.toggle('zazn', !!czyZazn);
        k.el.classList.toggle('niesiona', niesione.has(id));
        k.el.classList.toggle('gasnie', !!gasnie);
        const b = k.pol ? barwyPolozonej(k, stan) : barwy(k.stopien, wk, stan, k.ash);
        const kb = k.kb;
        kb.style.backgroundColor = b.plyta; // sam kolor: skrót „background” kasował kreskowanie pustych i zakończonych, które legenda obiecuje (26 XII)
        // tanie przejście: tusz i cichy tusz dziedziczy cała treść rzeczy (przeliczenie stylu wszystkich potomków), więc
        // zmieniają się raz, po przejściu; płyta płynie w każdej klatce
        if (!tanio || !k.tuszOst) { kb.style.color = b.tusz; kb.style.setProperty('--cichy', b.cichy); k.tuszOst = true; }
        else if (tanio) k.brudna = true;
        if (!tanio || !k.wkUstawione) { kb.style.setProperty('--wk', wk.toFixed(3)); k.wkUstawione = true; } // barwa słupków: poza tanim przejściem
        kb.classList.toggle('ash', k.ash);
        kb.classList.toggle('pusty', !k.pol && !k.ash && k.stopien == null);
        k.pas.style.background = czyZazn ? K.reka : b.zycie;
        k.pas.style.width = (czyZazn ? Math.max(4, 4 * wk) : k.pol ? 0 : 4 * wk) + 'px';
        k.kropka.style.background = b.zycie;
        if (k.zyOst !== b.zycie) { k.zyOst = b.zycie; kb.style.setProperty('--zy', b.zycie); }
        k.blask.style.opacity = !k.ash && k.stopien != null && k.stopien >= 0.5 ? (t * t * tnij(pok('wyglad.przestrzen.blask', 1), 0, 2)).toFixed(3) : '0';
        if (zmianaRozmiaru) { if (tanio || budzet <= 0) { k.brudna = true; if (!tanio) brudnych++; } else { budzet--; ulozRzecz(k, r, sw, sh, wk, przepis, sImie, wola); } }
      }
      if (k.brudna && !tanio && budzet <= 0) brudnych++;
      else if (k.brudna && !tanio && budzet-- > 0) { k.brudna = false; k.ostatnie = ''; k.el.style.transform = `translate(${p.x}px, ${p.y}px)`; k.el.style.width = sw + 'px'; k.el.style.height = sh + 'px'; k.baza = { w: sw, h: sh }; ulozRzecz(k, r, sw, sh, wk, przepis, sImie, wola); }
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
      // Cień uniesienia. Jednostki (uzgodnione z odczucie.mjs): odczucie.dla().cien to ROZMYCIE cienia w px (pokrętło
      // odczucie.uniesienie.cien × mięsistość × wejście gestu), nie poziom. Tu: rozmycie = cien × 1,25 (najwyżej 40 px),
      // przesunięcie w dół = cien × 0,5 (najwyżej 16 px); krycie rośnie z rozmyciem. Do 10 XII dom mnożył cien × 10 i × 26.
      const cn = tnij(e.cien || 0, 0, 48);
      const cs = cn > 0.05 ? `0 ${Math.min(16, cn * 0.5).toFixed(1)}px ${Math.min(40, cn * 1.25).toFixed(1)}px rgba(0,0,0,${tnij(0.16 + cn * 0.012, 0, 0.45).toFixed(2)})` : '';
      const bl = e.blysk && e.blysk.alfa > 0.01 ? { n: '0 -2px', s: '0 2px', e: '2px 0', w: '-2px 0' }[e.blysk.krawedz] : null;
      const krawedz = tanio ? (k.krawedzOst || '') : wk > 0.02 ? `inset 0 0 0 1px color-mix(in srgb, var(--rule-2) ${Math.round(wk * 100)}%, transparent), 0 ${(14 * wk).toFixed(1)}px ${(30 * wk).toFixed(1)}px -${(18 * wk).toFixed(1)}px rgba(0,0,0,${(0.55 * wk).toFixed(2)})` : '';
      const lezy = !tanio && wk <= 0.02 && t < 0.5 ? `0 0 0 1.5px ${K.tlo || 'transparent'}, 0 8px 18px -10px rgba(0,0,0,.55)` : ''; // pulpit: brzeg i cień, żeby było widać, gdzie kończy się jedna, a zaczyna druga
      const sh2 = [cs, lezy, bl ? `inset ${bl} 0 color-mix(in srgb, var(--hand) ${Math.round(e.blysk.alfa * 100)}%, transparent)` : '', krawedz].filter(Boolean).join(', ');
      if (!tanio) k.krawedzOst = krawedz;
      if (sh2 !== k.cien) { k.cien = sh2; k.kb.style.boxShadow = sh2; }
    }
    for (const [id, k] of karty) if (!wyswietlane.has(id)) { k.zk?.zniszcz(); k.el.remove(); karty.delete(id); }
    // pył (tylko gdy odczucie go daje)
    const drobiny = od.pyl(czas);
    if (drobiny.length || pyl.dataset.bylo) {
      pyl.width = okno.w; pyl.height = okno.h;
      const g = pyl.getContext('2d'); g.clearRect(0, 0, okno.w, okno.h); g.fillStyle = K.tekst;
      for (const d of drobiny) { g.globalAlpha = tnij(d.zycie, 0, 1) * 0.6; g.fillRect(d.x, d.y, 2, 2); }
      pyl.dataset.bylo = drobiny.length ? '1' : '';
    }
  }
  // Skład jednej rzeczy przy rozmiarze sw × sh na ekranie i wadze twarzy karty wk: alfa z przepisu, wysokość z przydziału,
  // więc żadna część nie wychodzi poza rzecz i nie wchodzi na inną; imię najpierw, sygnały w zarezerwowanym rogu.
  function ulozRzecz(k, r, sw, sh, wk, przepis, sImie, wola) {
    if (k.pol) return ulozPolozona(k, sw, sh, wk);
    const wsz = wk * wk * (3 - 2 * wk);
    const wlasnaKarty = wsz > 0.001 && przepis === M.SKLAD_DOMYSLNY;
    const czK = wlasnaKarty ? new Map(M.skladRzeczy(PRZEPIS_KARTY, sw, sh).map((c) => [c.co, c.alfa])) : null;
    const cz = new Map(M.skladRzeczy(przepis, sw, sh).map((c) => [c.co, czK ? c.alfa + ((czK.get(c.co) ?? c.alfa) - c.alfa) * wsz : c.alfa]));
    if (wlasnaKarty) sImie = { ...sImie, rozmiar: { ...sImie.rozmiar, do: sImie.rozmiar.do + (IMIE_KARTY_DO - sImie.rozmiar.do) * wsz } };
    // kafel mniejszy niż 64×40 nie niesie znaków ani liczb (zostaje barwa życia), chyba że to pas długi na 64 px. O samym imieniu nie decyduje próg,
    // tylko to, czy się mieści (ulozImieRzeczy, od 11 px): do 24 XII pas 380×30 px i kafel 59×46 px na telefonie były szare i bez nazwy
    const zaMaly = (sw < 64 || sh < 40) && !(sw >= 22 && sh >= 1.6 * sw) && !(Math.min(sw, sh) >= 22 && Math.max(sw, sh) >= 64), waski = sw >= 17 && sw < 24 && sh >= 1.6 * sw, bezImienia = !waski && (Math.min(sw, sh) < 20 || Math.max(sw, sh) < 34);
    let bezStopki = false, podSyg = 0, utnij = false; // gdy razem się nie mieszczą: ▶ i numer ustępują imieniu, imię schodzi pod sygnały, na końcu zostaje jego początek
    // alfa części stromiej niż w przepisie: część jest albo jej nie ma, a przejście zostaje płynne, tylko krótsze
    // (11 XII, sumienie kroku 1: półprzezroczysty opis i półprzezroczysty znak wyglądały jak usterka)
    // imię ma próg niżej: jest pierwsze, więc wolimy je całe niż blade (blade imię w wąskim kaflu wyglądało jak usterka)
    // jego wybór (regula.sklad) jest przed miarą: „nigdy” to nigdy, „zawsze” od najmniejszego kafla, który niesie cokolwiek poza nazwą
    // ▶ jest albo go nie ma: blady na telefonie wyglądał jak wyłączony guzik (24 XII)
    const zMiary = (co) => { const v = tnij(((cz.get(co) || 0) - (co === 'imie' ? 0.1 : 0.3)) / 0.4, 0, 1); return co === 'granie' ? (v > 0.35 ? 1 : 0) : v; };
    const a = (co) => ((co === 'imie' ? bezImienia : zaMaly) || wola(co) === 'nigdy' || (bezStopki && (co === 'granie' || co === 'kolejnosc')) || (k.pusty && k.pusty[co]) ? 0 : wola(co) || (co === 'imie' && waski) ? 1 : zMiary(co));
    const kb = k.kb;
    k.el.classList.toggle('kropka', !waski && (sw < 18 || sh < 14));
    // marginesy rosną z rzeczą: mała karta oddaje je imieniu (karta 100 px: 6 px zamiast 11)
    const fP = tnij((Math.min(sw, sh * 1.6) - 60) / 100, 0.55, 1);
    const padT = (5 + 4 * wk) * fP, padX = waski ? (sw - 15.4) / 2 : (7 + 4 * wk) * fP, padL = padX + (waski ? 0 : 4 * wk); // pas 17–24 px oddaje margines nazwie wzdłuż boku
    kb.style.padding = `${padT.toFixed(1)}px ${padX.toFixed(1)}px ${padT.toFixed(1)}px ${padL.toFixed(1)}px`;
    kb.style.borderRadius = (3 + 7 * wk).toFixed(1) + 'px';
    // sygnały w rogu: liczba ustaleń do decyzji i kropka „nowe”
    const aU = k.ust.czeka ? a('ustalenia') : 0, aN = k.nowa && !zaMaly ? zMiary('ustalenia') : 0;
    k.u.style.opacity = String(aU); k.u.hidden = aU < 0.01;
    k.nowe.style.opacity = String(aN); k.nowe.hidden = aN < 0.01;
    // w kaflu w rogu płyty (imię ustępuje mu miejsca), w karcie na narożniku poza płytą (imię ma całą szerokość)
    k.syg.style.top = (padT + 1 + (-8 - padT - 1) * wsz).toFixed(1) + 'px'; k.syg.style.right = (padX + 1 + (-8 - padX - 1) * wsz).toFixed(1) + 'px';
    // w kaflu sygnały zajmują róg płyty; w karcie wchodzą na płytę tylko o 9 px narożnika, więc imię oddaje tyle, ile trzeba
    const sygW = ((aU >= 0.01 ? 21 : 0) + (aN >= 0.01 ? 10 : 0)) * (1 - wsz) + (aU >= 0.01 || aN >= 0.01 ? Math.max(0, 11 - padX) * wsz : 0);
    // znak projektu: twarz karty, rośnie z rzeczą. Imię jest pierwsze: gdy przy znaku nie zmieściłoby się wcale, znak
    // ustępuje tej jednej karcie; poza tym znak jest na każdej karcie od progu, żeby karty były spójne (11 XII)
    let aZ = wola('znak') ? a('znak') : tnij((a('znak') * wsz - 0.35) / 0.3, 0, 1); // prawie zero-jedynkowo: półprzezroczysty znak wyglądał jak widmo; „zawsze” stawia go też na kaflu
    const zs = tnij(Math.min(sh * 0.3, sw * 0.2), 22, SZER_ZNAKU);
    k.kol.style.paddingRight = sygW + 'px';
    // imię
    const aI = a('imie');
    const sygPion = aU > 0.01 || aN > 0.01 ? 20 : 0;
    const poleBez = sw - padL - padX - sygW - 2; // 2 px zapasu na zaokrąglenie kubełka
    // mała karta (niższa niż 72 px albo za wąska na znak obok imienia) nosi znak jako stempel w lewym dolnym rogu, obok ▶ i numeru, a imię ma całą szerokość;
    // większa karta nosi go w głowie obok imienia. Tak każda karta od progu ma znak, a układ zależy od rozmiaru, nie od
    // długości imienia (11 XII, po drugim sumieniu: przy 1366 połowa kart miała znak, połowa nie)
    let stempel = aZ >= 0.01 && (sh < 72 || sw - padL - padX - zs - 9 < 86); // obok znaku musi się zmieścić wiersz życia, inaczej pół karty stoi puste (Cave Workbench, 24 XII)
    const poleSzer = poleBez - (stempel ? 0 : (zs + 9) * aZ);
    // stempel zajmuje dolny wiersz (16 px i odstęp), więc imię i części kończą się nad nim, jak nad stopką
    const imieW = (pole) => {
      const dol = stempel ? 18 : 0;
      const stopkaMin = Math.max(a('granie') * (k.zagraj ? 1 : 0), k.nr.textContent ? a('kolejnosc') : 0, stempel ? 1 : 0) * WYS.stopka;
      const poleWys = Math.min(Math.max(0, (sh - 2 * padT - dol - podSyg) * 0.62), 2 * sImie.rozmiar.do * 1.18 + 2);
      const szerPion = sw - padL - padX - 2, wysPion = sh - 2 * padT - sygPion - stopkaMin - 3;
      let u0 = aI > 0.001 && (pole > 10 || szerPion > 10) && poleWys > 10 ? imieDla(r, pole, poleWys, { w: sw, h: sh }, sImie, szerPion, wysPion, utnij) : null;
      // imię jest pierwsze: gdy nie mieści się w 62% wysokości, bierze całą wysokość nad stopką (reszta części ustąpi)
      if (!u0 && aI > 0.001 && pole > 10) { const pw2 = sh - 2 * padT - dol - podSyg; if (pw2 > poleWys + 2) u0 = imieDla(r, pole, pw2, { w: sw, h: sh }, sImie, szerPion, wysPion, utnij); }
      return u0;
    };
    let u = imieW(poleSzer);
    // kółko w rogu zabierało szerokość i krótka nazwa kładła się wzdłuż boku („JURE”, „Coopege” na telefonie, 24 XII): najpierw pod kółkiem, na całą szerokość, poziomo
    if (u && u.pionowo && sygW > 0 && aI > 0.001) { podSyg = 20; const v = imieW(sw - padL - padX - 2); if (v && !v.pionowo) u = v; else podSyg = 0; }
    // imię jest pierwsze: gdy przy znaku w głowie się nie mieści, znak idzie na stempel; gdy i nad stemplem się nie mieści,
    // znak tej karcie ustępuje całkiem (karta bez imienia jest gorsza niż karta bez znaku)
    if (aZ >= 0.01 && aI > 0.001 && !u && !stempel) { stempel = true; u = imieW(poleBez); }
    if (aZ >= 0.01 && aI > 0.001 && !u && stempel) { stempel = false; aZ = 0; u = imieW(poleBez); }
    // tak samo ▶ i numer: w małym kaflu zostaje samo imię, a zagrać da się z menu i z karty
    if (aI > 0.001 && !u && (a('granie') > 0.01 || a('kolejnosc') > 0.01)) { bezStopki = true; u = imieW(stempel || aZ < 0.01 ? poleBez : poleSzer); if (!u) bezStopki = false; }
    if (aI > 0.001 && !u) {
      const pelne = sw - padL - padX - 2; bezStopki = true;
      for (const [syg, ut] of [[20, false], [0, true], [20, true]]) { if (syg && !(sygW > 0)) continue; podSyg = syg; utnij = ut; u = imieW(syg ? pelne : poleBez); if (u && !(syg && u.pionowo)) break; u = null; }
      if (!u) { bezStopki = false; podSyg = 0; }
    }
    const stopkaMin = Math.max(a('granie') * (k.zagraj ? 1 : 0), k.nr.textContent ? a('kolejnosc') : 0, stempel ? 1 : 0) * WYS.stopka;
    const wysPion = sh - 2 * padT - sygPion - stopkaMin - 3;
    const zsZ = stempel ? 16 : zs; // stempel ma stałe 16 px
    k.znak.classList.toggle('stempel', stempel);
    if (stempel) { k.znak.style.left = padL.toFixed(1) + 'px'; k.znak.style.bottom = (padT + 1).toFixed(1) + 'px'; }
    k.znak.style.width = ((stempel ? zsZ : zs + 9) * aZ).toFixed(1) + 'px'; k.znak.style.height = (zsZ * aZ).toFixed(1) + 'px';
    k.znak.style.opacity = String(aZ);
    k.znak.hidden = aZ < 0.01;
    if (aZ >= 0.01 && !k.znak.firstChild && r.repo && P.znak) {
      if (znakiBudzet > 0) { znakiBudzet--; try { k.znak.append(P.znak(r.repo, SZER_ZNAKU)); } catch { /* znak to ozdoba prawdy, nie warunek */ } }
      else { k.brudna = true; brudnych++; } // ta klatka ma dość: dorysuje go następna. Do 24 XII karty, na które nie starczyło ostatniej klatki przejścia, zostawały bez znaku, z pustym miejscem po nim
    }
    if (k.znak.firstChild) k.znak.firstChild.style.transform = `scale(${((zsZ * aZ) / SZER_ZNAKU).toFixed(3)})`; // rośnie razem z miejscem, nie pod imieniem
    const pion = !!(u && u.pionowo);
    if (pion || podSyg) k.kol.style.paddingRight = '0px'; // imię wzdłuż boku zaczyna się pod sygnałami, więc nie oddaje im szerokości
    const wejscie = Math.min(1, aI * 2);
    const imieH = u ? (u.pionowo ? wysPion : u.linie.length * u.rozmiar * 1.18) * wejscie : 0;
    k.imieBox.style.height = imieH.toFixed(1) + 'px';
    k.imieBox.style.marginTop = pion && sygPion ? sygPion + 'px' : podSyg + 'px';
    const tekst = u ? u.linie.join('\n') + (u.pionowo ? '|p' : '') + '|' + u.szerokosc : '';
    if (tekst !== k.linie) {
      const stara = k.imie[k.ia], nowa = k.imie[1 - k.ia];
      nowa.textContent = u ? u.linie.join('\n') : '';
      nowa.classList.toggle('pion', !!(u && u.pionowo));
      k.ia = 1 - k.ia; k.linie = tekst;
      stara.style.opacity = '0';
    }
    const cur = k.imie[k.ia];
    if (u) { cur.style.fontSize = u.rozmiar.toFixed(2) + 'px'; cur.style.fontStretch = u.szerokosc + '%'; }
    cur.style.opacity = String(u ? aI : 0);
    // części pod imieniem: przydział wysokości w kolejności przepisu
    const aStopka = Math.max(k.zagraj ? a('granie') : 0, k.nr.textContent ? a('kolejnosc') : 0, a('liczby'), stempel ? 1 : 0); // stempel trzyma dolny wiersz
    // duża rzecz dostaje więcej prawdy, nie większe pismo: dłuższy opis, więcej zdań ustaleń, wyższy i dłuższy wykres
    // linie liczone z długości tekstu przy tej szerokości (6,3 px na znak), więc krótki opis nie rezerwuje pustych wierszy
    const szerTekstu = Math.max(40, sw - padL - padX);
    const linie = (dl, px, max) => Math.max(1, Math.min(max, Math.ceil((dl * px) / szerTekstu)));
    const linieOpisu = linie(k.dlOpisu || 0, 6.3, Math.round(tnij(3 + (sh - 300) / 70, 3, 6)));
    const linieCytatu = linie(k.dlCytatu || 0, 6.7, Math.round(tnij(2 + (sh - 360) / 80, 2, 4)));
    k.czesci.opis.style.webkitLineClamp = String(linieOpisu);
    k.czesci.cytat.style.webkitLineClamp = String(linieCytatu);
    // wiersz życia: jeden („21 dni temu · 2627 commitów”), a gdy się nie mieści, dwa (kiedy, ile), jak na starej mapie,
    // zamiast wielokropka w środku liczby („2627 c…”); 6,4 px na znak i kropka życia w twarzy karty (11 XII)
    const zW = stempel ? 0 : (zs + 9) * aZ; // szerokość znaku w głowie (stempel jej nie zabiera)
    // kółko ustaleń stoi obok imienia, więc wiersz życia pod imieniem ma już całą szerokość
    const sygZy = pion || podSyg || imieH < 17 ? sygW : 0; k.czesci.zycie.style.marginRight = sygZy === sygW ? '' : -sygW + 'px';
    const kolW0 = sw - padL - padX - zW - sygZy, [dA, dB] = k.dlZycia || [0, 0];
    // dwa wiersze tylko wtedy, gdy pod imieniem zmieszczą się oba razem ze stopką; inaczej jeden (wielokropek na końcu),
    // żeby liczba commitów nie znikała tam, gdzie wszedłby tylko pierwszy wiersz (sumienie kroku 2: Box3D Native i inne)
    const dostepne = sh - 2 * padT - imieH - 2 - (pion ? sygPion : podSyg);
    const zyRaz = (dA + dB + 3) * 6.9 + 12 * wk <= kolW0;
    const zyDwa = dB > 0 && !pion && !zyRaz && dB * 6.9 + 12 * wk <= kolW0 && dostepne - aStopka * WYS.stopka >= 29;
    if (k.zyDwa !== zyDwa) { k.zyDwa = zyDwa; k.czesci.zycie.classList.toggle('dwa', zyDwa); }
    // liczba idzie razem ze swoim słowem: goła „1087” obok „2007 commitów” nic nie mówiła (24 XII); gdzie obie nie wejdą, zostaje samo „kiedy”
    const bezB = dB > 0 && !zyDwa && !zyRaz;
    if (k.zyBezB !== bezB) { k.zyBezB = bezB; k.czesci.zycie.classList.toggle('bezb', bezB); }
    const wys = { ...WYS, zycie: zyDwa ? 30 : WYS.zycie, opis: 4 + 15 * linieOpisu, cytat: 4 + 15 * linieCytatu, czeka: 4 + 15 * Math.max(1, Math.min(k.ileZdan || 1, Math.round(tnij(2 + (sh - 320) / 60, 2, 4)))),
      pr: 4 + 15 * Math.max(1, Math.min(k.ilePr || 1, Math.round(tnij(1 + (sh - 340) / 60, 1, 3)))), wykres: tnij(sh * 0.12, 18, 48) + 5 };
    const czesci = [
      { co: 'stopka', alfa: aStopka }, { co: 'zycie', alfa: pion ? 0 : a('zycie') }, { co: 'wykres', alfa: a('wykres') }, { co: 'opis', alfa: a('opis') },
      { co: 'cytat', alfa: a('cytat') }, { co: 'czeka', alfa: a('czeka') }, { co: 'krok', alfa: a('krok') }, { co: 'ostatni', alfa: a('ostatni') },
      { co: 'pr', alfa: a('pr') }, { co: 'autorzy', alfa: a('autorzy') }, { co: 'rodzina', alfa: a('rodzina') * wk },
    ];
    const kolW = kolW0;
    // wiersz życia tylko tam, gdzie zmieści sens; próg stromy, bo blady wiek w kolorze prawie tła wyglądał jak usterka
    // „zakończone” to jedno słowo: gdzie nie wchodzi całe, wiersza nie ma
    czesci[1].alfa *= zyDwa ? tnij((kolW - 46) / 8, 0, 1) : tnij((kolW - 70) / 10, 0, 1); czesci[1].alfa *= tnij((kolW - (k.najZycia || 0) * 6.9 - 12 * wk) / 2 + 1, 0, 1);
    // obraz „zawsze” bierze swoje przed wszystkim, co stoi tylko, gdy się zmieści; ustępuje temu, co też ma być zawsze
    // projekt bez obrazu ma w tym miejscu swoje słoje: są tylko jego, a pusta płyta obok obrazów innych wyglądała jak brak
    let obrazH = 0; const wOb = wola('obraz'), szOb = sw - padL - padX, sloje = !k.obrazSrc && !!r.repo && !!P.znak;
    if (wOb === 'zawsze' && (k.obrazSrc || sloje) && !zaMaly && !pion && szOb >= 40) {
      const q = Math.min(szOb * 0.75, dostepne - 4 - czesci.reduce((s0, c) => s0 + (c.co === 'stopka' || wola(c.co) === 'zawsze' ? c.alfa * (wys[c.co] || 0) : 0), 0));
      if (q >= 24) obrazH = q;
    }
    const podObraz = obrazH ? obrazH + 4 : 0, P2 = M.przydzialMiejsca(czesci, wys, dostepne - podObraz, M.kolejnoscSkladu(wola));
    // wykres jest sprężysty: miejsce, którego nic już nie wzięło, idzie w jego wysokość (do 30% rzeczy), więc duży kafel
    // nie zostaje pustą płytą, a wykres w dużym ma rozdzielczość, nie większy krój
    // wolne miejsce, którego nic nie wzięło: gdy rzecz ma obraz najnowszej wersji, idzie najpierw w obraz (okno do jej świata
    // w brzuchu dużego kafla i dużej karty, najwyżej 4:3 szerokości), a rytm zostaje w swojej wysokości; bez obrazu rytm jest
    // sprężysty jak dotąd (15 XII)
    let wolne = dostepne - podObraz - Object.values(P2).reduce((s0, q) => s0 + q.wys, 0);
    if (!obrazH && wOb !== 'nigdy' && (k.obrazSrc || (sloje && !zaMaly && !pion)) && wolne >= 48 && szOb >= 64) { obrazH = Math.min(wolne - 4, szOb * 0.75); wolne -= obrazH + 4; }
    if (!obrazH && P2.wykres.alfa > 0.99 && wolne > 0) P2.wykres.wys += Math.min(wolne, Math.max(0, sh * 0.3 - P2.wykres.wys));
    k.obraz.classList.toggle('zn', sloje);
    if (obrazH && sloje && !k.obraz.firstChild) { if (znakiBudzet > 0) { znakiBudzet--; try { k.obraz.append(P.znak(r.repo, 240)); } catch { /* jak przy znaku */ } } else { k.brudna = true; brudnych++; } }
    if (obrazH && !sloje && !k.obraz.firstChild) k.obraz.append(h('img', { src: k.obrazSrc, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }));
    if (obrazH && !k.filmGotow && k.r.obraz && k.r.obraz.film && P.ruchKadru) { k.filmGotow = true; k.obraz.dataset.film = k.r.obraz.film; P.ruchKadru(k.el, k.obraz); } // pod myszą obraz gry się rusza (24 XII)
    k.obraz.hidden = !obrazH;
    if (obrazH) k.obraz.style.height = obrazH.toFixed(1) + 'px';
    // wykres: ostatnie N dni z 91
    if (P2.wykres.wys > 0.5 && !k.wykresSvg) { const w0 = wykres(r); k.wykresSvg = w0.svg; k.wykresV = w0.v; k.wykresPodpis = h('span', { class: 'prz-wkp' }); k.czesci.wykres.replaceChildren(k.wykresSvg, k.wykresPodpis); }
    if (k.wykresSvg) {
      const N = sw - padL - padX >= 4 * 60 ? DNI_WYKRESU : DNI_MIN; // miesiąc albo kwartał; do 24 XII N rosło z każdym pikselem i ten sam kafel mówił „91 dni: 60 commitów”, a po oddaleniu „74 dni: 45”
      k.wykresSvg.setAttribute('viewBox', `${DNI_WYKRESU - N} 0 ${N} 20`);
      // skala słowami (11 XII, drugie sumienie: „wykres bez skali, w płaskich przypadkach włos”): ile dni pokazuje i ile
      // w nich było commitów; tylko gdy wykres jest dość wysoki, żeby podpis nie zasłaniał linii
      const sN = (k.wykresV || []).slice(-N).reduce((s0, x) => s0 + (Number(x) || 0), 0);
      const pt = P2.wykres.wys >= 34 ? `${t_('ostatnie {0} dni', N)}: ${P.ile ? P.ile(sN, 'commit', 'commity', 'commitów') : sN}` : '';
      if (k.wykresPodpis && k.wykresPodpis.textContent !== pt) { k.wykresPodpis.textContent = pt; k.czesci.wykres.classList.toggle('zpod', !!pt); } // linia zaczyna się pod podpisem, nie na nim
    }
    for (const co of ['zycie', 'wykres', 'opis', 'cytat', 'czeka', 'krok', 'ostatni', 'pr', 'autorzy', 'rodzina']) {
      const e = k.czesci[co], q = P2[co];
      e.style.height = q.wys.toFixed(1) + 'px';
      // tekst tylko całymi wierszami (11 XII): przydział, który nie mieści pełnego wiersza, nie pokazuje go przeciętego
      // w pół („↳ Scalenie…” w Jaskini przy 1366); pudełko zostaje tej wysokości, ucinane jest tylko to, co pod wierszem
      let alfa = q.alfa, ciecie = '';
      if (co !== 'wykres' && q.wys >= 0.5) {
        const pod = co === 'zycie' ? 0 : 4, wiersze = Math.floor((q.wys - pod + (co === 'zycie' ? 3 : 0.5)) / 15), reszta = Math.max(0, q.wys - pod - 15 * wiersze);
        if (wiersze < 1) alfa = 0;
        else if (reszta > 0.5) ciecie = `inset(0 0 ${reszta.toFixed(1)}px 0)`;
      }
      e.style.opacity = String(alfa);
      if (e.style.clipPath !== ciecie) e.style.clipPath = ciecie;
      e.hidden = q.wys < 0.5;
    }
    k.kropka.style.opacity = String(wk);
    k.kropka.style.width = (7 * wk).toFixed(1) + 'px'; k.kropka.style.marginRight = (5 * wk).toFixed(1) + 'px';
    const qs = P2.stopka;
    k.stopka.style.height = qs.wys.toFixed(1) + 'px';
    k.stopka.hidden = qs.wys < 0.5;
    const ws = qs.wys >= 16 ? 1 : 0; // wiersz stopki pokazuje się dopiero, gdy mieści się cały (żadnego uciętego „nr” ani bladego ▶)
    k.liczby.style.opacity = String(a('liczby') * ws);
    k.nr.style.opacity = String(a('kolejnosc') * ws);
    if (k.zagraj) {
      const ag = a('granie') * ws;
      k.zagraj.style.opacity = String(ag);
      k.zagraj.style.pointerEvents = ag > 0.5 ? '' : 'none';
      k.zagraj.tabIndex = ag > 0.5 ? 0 : -1;
      // ▶ rozwija się w „Zagraj” przy większym rozmiarze (jeden guzik): albo cały napis, albo sam znak w rogu; płynność daje przejście z arkusza (.prz-zl).
      // Miejsce rosnące razem z kaflem (od 160 do 210 px) zostawiało spoczywający kafel ze znakiem w połowie wiersza, obok pustki na niewidoczny napis.
      const aL = sw >= 195 ? ag : 0;
      if (k.zagrajNapis) { k.zagrajNapis.style.maxWidth = (52 * aL).toFixed(1) + 'px'; k.zagrajNapis.style.paddingLeft = (4 * aL).toFixed(1) + 'px'; k.zagrajNapis.style.opacity = aL > 0.5 ? '1' : '0'; }
    }
  }
  // dzielnice (stan ciekły): nazwa rodziny w nagłówku, z alfą t; półki rodzin (stan stały): nazwa nad półką, chwyt niesie rodzinę
  const dzEl = new Map();
  // nazwa rodziny cała: najpierw węższa, potem bez liczby światów, potem mniejsza, i dopiero potem urwana (24 XII: „Gry ze…”, „Pierws…” na telefonie i „Materia i ś…” w stanie stałym)
  // gdy i to za mało, a pas jest dość wysoki, staje w dwóch wierszach (telefon, „Pierwsze próby” nad kaflem szerokim na 57 px)
  function wpiszNazwe(e, nz, liczba, miejsce, fs0, wys = 0) {
    const mk = `${Math.round(miejsce)}|${fs0}|${nz}|${liczba}|${krojImion}|${wys >= 17 ? 2 : 1}`; if (e.dataset.mk === mk) return;
    e.dataset.mk = mk; const ile = 9 + liczba.length * fs0 * 0.62; let u = null;
    for (const [bez, fs] of [[0, fs0], [1, fs0], [1, Math.max(9.5, fs0 * 0.8)]]) { const st = [100, 87.5, 75, 62.5].find((x) => mierz(nz, x) * fs / 100 <= miejsce - 1 - (bez ? 0 : ile)); if (st) { u = [bez, fs, st]; break; } }
    const slowa = nz.split(' '), wejdzie = (x, tx) => mierz(tx, x) * 9.5 / 100 <= miejsce - 1, dwaSt = u || wys < 17 || slowa.length < 2 ? 0 : [100, 87.5, 75, 62.5].find((x) => slowa.some((_, i) => i > 0 && wejdzie(x, slowa.slice(0, i).join(' ')) && wejdzie(x, slowa.slice(i).join(' '))));
    if (dwaSt) u = [1, 9.5, dwaSt];
    e.classList.toggle('dwie', !!dwaSt);
    const [bez, fs, st] = u || [1, Math.max(9.5, fs0 * 0.8), 62.5]; e.classList.toggle('ciasna', !!bez); e.style.fontSize = fs + 'px'; e.stSam = st; e.nadaje = fs === fs0 && !dwaSt;
  }
  // nazwy rodzin jednym głosem: tak szerokie, jak pozwala najciaśniejsza z nich, a węższa zostaje tylko ta, która inaczej nie wejdzie (24 XII: „Medium” szeroko, a obok
  // „Gry ze znajomymi” ściśnięte wyglądały jak dwa różne kroje)
  function jednymGlosem(nazwy) { // ton nadają tylko nazwy w pełnej wielkości: zmniejszona albo złożona na dwa wiersze i tak stoi osobno
    const wsp = Math.min(100, ...nazwy.filter((e) => e.nadaje).map((e) => e.stSam).filter((x) => x >= 75));
    for (const e of nazwy) { const st = Math.min(e.stSam || 100, wsp), tx = st === 100 ? '' : st + '%', n = e.firstChild; if (n.stTeraz !== tx) { n.stTeraz = tx; n.style.fontStretch = tx; } } // pamięć siedzi na samej nazwie: gdy zmienia się liczba światów, nazwa powstaje od nowa i jest znów szeroka
  }
  // gdzie taca i nazwa stoją teraz na ekranie: gdy mozaika się zmienia, doganiają swoje miejsce w tempie kafli, zamiast przeskakiwać (24 XII)
  const dzWidac = new Map();
  function rysujDzielnice() {
    const { uklad: ck, t, lupaDrobnych, staly, reka, mGest, dogon, regula } = stan();
    const uzyte = new Set();
    const l = lupaTeraz(), zLupa = (r) => (l ? M.lupa(new Map([[0, r]]), l, 1).get(0) : r);
    const plynnie = (k, c) => { const w = dzWidac.get(k), n = !w || dogon >= 1 ? c : { x: w.x + (c.x - w.x) * dogon, y: w.y + (c.y - w.y) * dogon, w: w.w + (c.w - w.w) * dogon, h: w.h + (c.h - w.h) * dogon }; dzWidac.set(k, n); return n; };
    // rodzina w ręce: jej taca i nazwa idą za ręką tak, jak leżały przed chwytem, a pozostałe układają się pod nią
    const nies = mGest && mGest.niesie && mGest.rodzaj === 'dzielnica' ? mGest : null, wRece = (k, r) => { const q = zLupa(r), n = { ...q, x: q.x + nies.dx, y: q.y + nies.dy }; dzWidac.set(k, n); return n; };
    if (ck && t > 0) {
      for (const D of ck.dzielnice) {
        if (!D.naglowek && !D.drobne) continue;
        const klucz = 'd:' + D.klucz;
        uzyte.add(klucz);
        let e = dzEl.get(klucz);
        if (!e) { e = h('div', { class: 'prz-dz' + (D.drobne ? ' drobne' : ''), 'data-klucz': D.klucz }); dzEl.set(klucz, e); warstwaDz.append(e); }
        const n = D.naglowek || { x: D.prostokat.x, y: D.prostokat.y, w: D.prostokat.w, h: 18 };
        const wR = !!nies && nies.D.klucz === D.klucz, q = wR ? wRece(klucz, nies.D.naglowek) : plynnie(klucz, zLupa(n));
        e.classList.toggle('niesiona', wR);
        const tekst = D.drobne ? `${D.nazwa || t_('drobne')}|${D.czlonkowie.length}${lupaDrobnych === D.klucz ? ' ↩' : ''}` : `${D.nazwa}|${D.czlonkowie.length}`;
        if (e.dataset.t !== tekst) { const [a0, b0] = tekst.split('|'); e.dataset.t = tekst; e.replaceChildren(h('span', { class: 'prz-dz-n', text: a0 }), h('span', { class: 'prz-dz-q', text: b0 })); e.title = D.drobne ? t_('Drobne: kliknij, żeby przybliżyć; drugie kliknięcie wraca') : t_('{0}: {1}', D.nazwa, P.ile ? P.ile(D.czlonkowie.length, 'świat', 'światy', 'światów') : D.czlonkowie.length); }
        e.style.transform = `translate(${q.x}px, ${q.y}px)`; e.style.width = q.w + 'px'; e.style.height = q.h + (D.drobne ? 0 : 4) + 'px'; // pas nazwy sięga górnej krawędzi kafli
        wpiszNazwe(e, tekst.split('|')[0], tekst.split('|')[1], q.w - 16, Math.max(9, Math.min(16, q.h * 0.62)), D.drobne ? 0 : q.h);
        // pas niższy niż litery nazwy jej nie pokazuje: na telefonie „Ciało i ruch” w pasie wysokim na 2 px stało ucięte od góry na krawędzi tacy
        const aN = D.drobne ? 1 : tnij((q.h - 9) / 4, 0, 1);
        e.style.opacity = String(tnij((t - 0.5) * 2, 0, 1) * aN);
        e.style.pointerEvents = t >= 0.5 && aN > 0.5 ? '' : 'none';
      }
    }
    if (staly) {
      // pole rodziny: obrys tego, gdzie jej rzeczy SĄ na ekranie (półka mogła się rozjechać ręką), z miejscem na nazwę;
      // wypełnienie zamiast przerywanej obwódki; nazwa z liczbą w lewym górnym rogu pola, chwyt za nią niesie rodzinę.
      // W stanie ciekłym to samo pole staje się tacą dzielnicy rodziny razem z nagłówkiem, jak ramka rodziny na starej
      // mapie działek; w przejściu płynie między jednym a drugim (11 XII: rodziny bez ramek i ciasno to była różnica)
      const bezRamek = !!staly.bezRamek, ramkiW = bezRamek || (regula && regula.ramki === false) ? 0 : tnij(1 - t * 2, 0, 1), { wRece: niesieDo = new Map(), bezRodziny = '' } = stan(); // kafel w ręce -> rodzina, do której teraz należy
      const dzR = new Map();
      // klucz dzielnicy rodziny w stanie ciekłym to „r:<rodzina>”, klucz półki w stałym to sama rodzina
      if (ck && t > 0) for (const D of ck.dzielnice) if (!D.drobne) { const wR = !!nies && nies.D.klucz === D.klucz; dzR.set(String(D.klucz).replace(/^r:/, ''), wR ? { ...wRece('t:' + D.klucz, nies.D.prostokat), wR } : plynnie('t:' + D.klucz, zLupa(D.prostokat))); }
      for (const ram of staly.ramki || []) {
        const klucz = 'r:' + ram.klucz, aP = ram.klucz && ram.klucz !== bezRodziny ? ramkiW : 0; // kto nie ma rodziny, leży luzem: ramka wokół takich przecinała cudze (jego nagranie, 24 XII)
        uzyte.add(klucz);
        let e = dzEl.get(klucz), f = dzEl.get('f:' + ram.klucz);
        if (!e) { e = h('div', { class: 'prz-rama', 'data-klucz': ram.klucz, title: t_('Złap za nazwę, żeby nieść całą rodzinę') }, h('span', { class: 'prz-dz-n' }), h('span', { class: 'prz-dz-q' })); dzEl.set(klucz, e); warstwaKart.prepend(e); }
        if (!f) { f = h('div', { class: 'prz-pole' }); dzEl.set('f:' + ram.klucz, f); warstwaPol.append(f); }
        uzyte.add('f:' + ram.klucz);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const swoi = niesieDo.size && t < 0.5 ? [...ram.czlonkowie.filter((id) => !niesieDo.has(id) || niesieDo.get(id) === ram.klucz), ...[...niesieDo].filter(([id, k]) => k === ram.klucz && !ram.czlonkowie.includes(id)).map(([id]) => id)] : ram.czlonkowie;
        f.classList.toggle('bierze', swoi !== ram.czlonkowie && swoi.length > ram.czlonkowie.length);
        for (const id of swoi) { const q = wyswietlane.get(id); if (!q) continue; x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h); }
        if (!(x1 > x0)) { e.hidden = true; f.hidden = true; continue; }
        const m = tnij(8 * reka.kam.k, 4, 12), nag = 20;
        const R = dzR.get(ram.klucz); f.classList.toggle('niesiona', !!(R && R.wR));
        e.hidden = aP < 0.01; f.hidden = !R && aP < 0.01;
        e.firstChild.textContent = ram.nazwa; e.lastChild.textContent = String(swoi.length);
        // nazwa zostaje w oknie, dopóki widać rodzinę (Fable, 15 XII 22:14: karta wypchnięta do góry wynosiła nazwę rodziny
        // nad okno); przyklejona do brzegu stoi nad kartami i ma płytkę, żeby dało się ją czytać
        const nx0 = x0 - m, ny0 = y0 - m - nag;
        const nx = x1 - 40 < 2 ? nx0 : Math.max(nx0, 2), ny = y1 - nag - 2 < 2 ? ny0 : Math.max(ny0, 2);
        // płytka i miejsce nad kartami dopiero wtedy, gdy nazwa wchodzi na karty; drobne przesunięcie przy brzegu jest ciche
        const przyklejona = ny > ny0 + m;
        e.classList.toggle('przyklejona', przyklejona); // jaskinia.css: płytka i miejsce nad leżącymi kartami
        e.style.transform = `translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`;
        const szerR = Math.max(40, x1 + m - nx); e.style.maxWidth = szerR + 'px'; wpiszNazwe(e, ram.nazwa, String(swoi.length), szerR - 12, 13);
        e.style.opacity = String(aP);
        e.style.pointerEvents = t === 0 ? '' : 'none';
        let fx = x0 - m, fy = y0 - m - nag, fw = x1 - x0 + 2 * m, fh = y1 - y0 + 2 * m + nag;
        // taca leży 2 px w głąb dzielnicy: między tacami sąsiednich rodzin zostaje szczelina, a kafle stoją od jej brzegu
        // o wcięcie i pół odstępu (rysujKarty)
        if (R) { const g = -2; fx += (R.x - g - fx) * t; fy += (R.y - g - fy) * t; fw += (R.w + 2 * g - fw) * t; fh += (R.h + 2 * g - fh) * t; }
        f.style.transform = `translate(${fx.toFixed(1)}px, ${fy.toFixed(1)}px)`;
        f.style.width = fw.toFixed(1) + 'px'; f.style.height = fh.toFixed(1) + 'px';
        f.style.opacity = R ? (bezRamek ? t.toFixed(3) : '1') : String(aP); // na telefonie ikony nie mają ramek, więc taca wchodzi dopiero z mozaiką; bez dzielnicy w stanie ciekłym (cała rodzina w drobnych) pole gaśnie jak dawniej
        f.style.borderRadius = (10 - 5 * t).toFixed(1) + 'px';
        // w stanie ciekłym taca ma płytę motywu i kreskę, jak pudełko rodziny na starej mapie (szczeliny między kaflami
        // pokazują wtedy tacę, nie tło sceny); w stałym zostaje ciche pole
        const tp = Math.round((R ? t : 0) * 100), tk = `${tp}|${tp}`;
        if (f.dataset.tk !== tk) { f.dataset.tk = tk; f.style.background = tp ? `color-mix(in srgb, var(--plate) ${tp}%, color-mix(in srgb, var(--ink) 4%, transparent))` : ''; f.style.boxShadow = tp ? `inset 0 0 0 1px color-mix(in srgb, var(--rule) ${tp}%, color-mix(in srgb, var(--ink) 5%, transparent))` : ''; }
      }
    }
    for (const [k, e] of dzEl) if (!uzyte.has(k)) { e.remove(); dzEl.delete(k); }
    const nazwy = [...dzEl.values()].filter((e) => e.stSam && !e.hidden);
    jednymGlosem(nazwy.filter((e) => e.classList.contains('prz-dz'))); jednymGlosem(nazwy.filter((e) => e.classList.contains('prz-rama')));
  }
  // stan stały: siatka idzie z kamerą; mapka i znak powrotu, gdy nie wszystko widać; procent przybliżenia
  let mapkaKlucz = '';
  function rysujPowierzchnie() {
    const { reka, t, okno, staly } = stan();
    const kam = reka.kam, aS = tnij(1 - t * 2, 0, 1);
    const krok = 24 * kam.k;
    siatka.style.opacity = String(pok('wyglad.przestrzen.siatka', true) ? aS : 0);
    if (aS > 0) { siatka.style.backgroundSize = `${krok.toFixed(2)}px ${krok.toFixed(2)}px`; siatka.style.backgroundPosition = `${(-kam.x * kam.k).toFixed(1)}px ${(-kam.y * kam.k).toFixed(1)}px`; }
    zoom.style.opacity = String(aS); zoom.style.pointerEvents = aS > 0.5 ? '' : 'none';
    legenda.style.opacity = String(tnij((t - 0.5) * 2, 0, 1));
    zoomIle.textContent = Math.round(kam.k * 100) + '%';
    // ile rzeczy widać w oknie (stan stały: rzeczy silnika na ekranie)
    let widac = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of wyswietlane.values()) {
      if (q.x + q.w > 0 && q.y + q.h > 0 && q.x < okno.w && q.y < okno.h) widac++;
      x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h);
    }
    const wszystko = widac === wyswietlane.size;
    const zgubione = wyswietlane.size > 0 && widac === 0 && t < 0.5;
    powrot.hidden = !zgubione;
    if (zgubione) {
      // znak przy krawędzi w stronę środka rzeczy
      const cx = (x0 + x1) / 2 - okno.w / 2, cy = (y0 + y1) / 2 - okno.h / 2, kat = Math.atan2(cy, cx);
      const s0 = Math.min((okno.w / 2 - 80) / Math.max(1e-6, Math.abs(Math.cos(kat))), (okno.h / 2 - 24) / Math.max(1e-6, Math.abs(Math.sin(kat))));
      powrot.style.transform = `translate(${(okno.w / 2 + Math.cos(kat) * s0).toFixed(0)}px, ${(okno.h / 2 + Math.sin(kat) * s0).toFixed(0)}px) translate(-50%, -50%)`;
      powrot.firstChild.style.transform = `rotate(${(kat * 180 / Math.PI).toFixed(0)}deg)`;
    }
    const pokazMapke = !wszystko && t < 0.5 && okno.w >= 520 && staly && staly.granice && staly.granice.w > 0;
    mapka.hidden = !pokazMapke;
    if (pokazMapke) {
      const k = `${Math.round(kam.x)},${Math.round(kam.y)},${kam.k.toFixed(3)},${okno.w},${okno.h},${wyswietlane.size},${K && K.plyta}`;
      if (k !== mapkaKlucz) { mapkaKlucz = k; rysujMapke(); pokazMapkeNaChwile(); }
    }
  }
  // Mapka jest potrzebna, gdy się jedzie; potem zasłaniała róg kafla (jego nagranie, 24 XII, 4:15). Gaśnie po chwili, wraca z ruchem kamery i gdy ręka zbliża się do rogu.
  let mapkaT = 0;
  function pokazMapkeNaChwile(ms = 2200) { mapka.classList.remove('cicho'); clearTimeout(mapkaT); mapkaT = setTimeout(() => { if (!mapka.matches(':hover')) mapka.classList.add('cicho'); }, ms); }
  root.addEventListener('pointermove', (e) => { if (mapka.hidden) return; const b = root.getBoundingClientRect(); if (b.right - e.clientX < 60 && b.bottom - e.clientY < 60) pokazMapkeNaChwile(1200); }, { passive: true });
  const MAPKA = { w: 150, h: 96 };
  function mapkaSkala() {
    const { reka, okno } = stan();
    const g = swiatRzeczy(); if (!g) return null;
    const kam = reka.kam, wid = { x: kam.x, y: kam.y, w: okno.w / kam.k, h: okno.h / kam.k };
    const X0 = Math.min(g.x, wid.x), Y0 = Math.min(g.y, wid.y), X1 = Math.max(g.x + g.w, wid.x + wid.w), Y1 = Math.max(g.y + g.h, wid.y + wid.h);
    const s0 = Math.min((MAPKA.w - 8) / (X1 - X0), (MAPKA.h - 8) / (Y1 - Y0));
    return { s0, X0, Y0, ox: (MAPKA.w - (X1 - X0) * s0) / 2, oy: (MAPKA.h - (Y1 - Y0) * s0) / 2, wid };
  }
  function rysujMapke() {
    const { reka } = stan();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    mapka.width = MAPKA.w * dpr; mapka.height = MAPKA.h * dpr; mapka.style.width = MAPKA.w + 'px'; mapka.style.height = MAPKA.h + 'px';
    const g = mapka.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, MAPKA.w, MAPKA.h);
    const m = mapkaSkala(); if (!m) return;
    const X = (x) => m.ox + (x - m.X0) * m.s0, Y = (y) => m.oy + (y - m.Y0) * m.s0;
    for (const r of reka.rzeczy.values()) { const k0 = karty.get(r.id); g.fillStyle = k0 ? k0.pas.style.background || K.zimny : K.zimny; if (k0 && k0.stopien != null) g.fillStyle = barwaRampy(k0.stopien); g.fillRect(X(r.x), Y(r.y), Math.max(1.5, r.w * m.s0), Math.max(1.5, r.h * m.s0)); }
    g.strokeStyle = K.reka; g.lineWidth = 1.2; g.strokeRect(X(m.wid.x) + 0.5, Y(m.wid.y) + 0.5, m.wid.w * m.s0, m.wid.h * m.s0);
  }
  return { barwaKarteczki, barwaRzeczy, paleta, rysujKarty, rysujDzielnice, rysujPowierzchnie, wypelnij, mapkaSkala, pamiecImion, brudne: () => brudnych, ustawKroj: (v) => { krojImion = v; } };
}
