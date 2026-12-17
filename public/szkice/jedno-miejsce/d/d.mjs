// Wersja D: hybryda A z C, jego wybór (Opus czatu, 17 XII 2026; próba, TYMCZASOWE.md).
// Jego słowa (przez Muse w domu, 17 XII 16:42): „ja wybieram hybrydę a z c :p Bo potrzebuje mieć możliwość innych okien
// i gdy mam potrzebę organizowania sobie ich. Ale w tej opcji C jest coś co mnie zaintrygowało i poruszyło, choć ma wiele
// problemów, to myślę zw gdyby to rozwinąć bardziej dać opcje użytkownikowi na dostosowanie pod siebie”.
// Więc: z A okna obok (Kataster, Karta, Puls), których szwy układa ręka i które patrzą na to samo co powierzchnia;
// z C głębia w oknie powierzchni (Jaskinia jako pola → pole rodziny → projekt z gałęziami), okruchy i „kto tu układa”.
// Trzy problemy C, które nazwał szkic, łata A: porównanie rodzin i filtr życia są w Katastrze, Puls stoi obok, a przelot
// przy wchodzeniu można wyłączyć. Reszta to „Dostosuj”: co jest na wierzchu, które okna stoją, czy idą za polem, czym
// wchodzisz w głąb, co robi dwuklik i jak wygląda podgląd pola. Każde ustawienie działa od razu i zostaje w przeglądarce.
import { wczytaj, utworzPowierzchnie, rzeczyProjektow, rzeczyGalezi, grupyGalezi, przelacznik, kartaHTML, chipyZycia, pasujeDoSzukania, utworzPuls, klasaZycia, wiekSlowami, squarify, dopasujImie, esc, pl } from '../rdzen.mjs';
import { rama, blad, poKrojach } from '../strona.mjs';

const { miejsce } = rama({ litera: 'D', nazwa: 'hybryda A z C, pod siebie', dodatkiPomocy: [
  ['dwuklik na polu', 'wchodzi w rodzinę; na projekcie: w projekt albo karta (Dostosuj)'], ['okruchy w oknie', 'skok na dowolny poziom; Esc: poziom wyżej'],
  ['szczeliny', 'przesuwasz je jak w Jaskini: między oknami'], ['Dostosuj', 'co na wierzchu, które okna, czy idą za polem, przelot, kółko']] });
const ekran = document.getElementById('ekran');
const KLUCZ = 'szkic-jedno:';
const czytaj = (k) => { try { return JSON.parse(localStorage.getItem(KLUCZ + k) || 'null'); } catch { return null; } };
const pisz = (k, v) => { try { localStorage.setItem(KLUCZ + k, JSON.stringify(v)); } catch { /* bez pamięci: do odświeżenia */ } };

// ---------------------------------------------------------------------------------------------------------- dostosuj
const MIEJSCA = { glowne: 'pow', prawaGora: 'kat', prawaDol: 'karta', dol: 'puls' };
const DOMYSLNE = { wierzch: 'pola', kat: true, karta: true, puls: true, zaPolem: true, przelot: true, kolko: true, dwuklik: 'wejdz', podglad: 'imiona', kartaGdzie: 'okno', miejsca: MIEJSCA };
const opcje = { ...DOMYSLNE, ...(czytaj('d:opcje') || {}) };
// miejsca okien: które okno stoi w którym miejscu; ręka zamienia je, przeciągając okno za pasek na inne okno
if (!opcje.miejsca || Object.values(opcje.miejsca).sort().join() !== Object.values(MIEJSCA).sort().join()) opcje.miejsca = { ...MIEJSCA };
const USTAWIENIA = [
  ['wierzch', 'Na wierzchu', [['pola', 'rodziny jako pola'], ['wszystkie', 'wszystkie projekty']]],
  ['okna', 'Okna obok', null],
  ['zaPolem', 'Kataster i Puls pokazują', [[true, 'pole, w którym jesteś'], [false, 'całą Jaskinię']]],
  ['kartaGdzie', 'Karta projektu, gdy w niego wejdziesz', [['okno', 'w oknie Karty'], ['pole', 'duża, obok gałęzi (jak w C)']]],
  ['przelot', 'Wejście w głąb', [[true, 'z przelotem'], [false, 'od razu']]],
  ['kolko', 'Kółko wchodzi i wychodzi', [[true, 'tak'], [false, 'nie, tylko dwuklik']]],
  ['dwuklik', 'Dwuklik na projekcie', [['wejdz', 'wejdź w gałęzie'], ['karta', 'karta na 90%']]],
  ['podglad', 'Pola na wierzchu pokazują', [['imiona', 'imiona projektów'], ['kolory', 'same kolory życia']]],
];

// ---------------------------------------------------------------------------------------------------------- okna i szwy (z A)
const KS = 'd:szwy';
const podzial = { x: 0.67, y1: 0.8, y2: 0.46, ...(czytaj(KS) || {}) };
const M = 6;
const okno = (tytul, kl) => {
  const o = document.createElement('section'); o.className = 'a-okno ' + (kl || '');
  o.innerHTML = '<div class="a-nag"><b></b></div><div class="a-cialo"></div>';
  o.querySelector('b').textContent = tytul;
  ekran.appendChild(o);
  return { el: o, nag: o.firstChild, cialo: o.lastChild };
};
const oPow = okno('', 'd-glowne'), oPuls = okno('Puls'), oKat = okno('Kataster'), oKarta = okno('Karta projektu');
oPow.nag.querySelector('b').remove();
const OKNA = { pow: oPow, kat: oKat, karta: oKarta, puls: oPuls };
const widac = (k) => k === 'pow' || !!opcje[k];
// telefon: okna nie mieszczą się obok siebie, więc stoją jedno na raz, a pasek na dole przełącza (ślepa ręka, 17 XII)
let telOkno = 'pow';
const telPasek = document.createElement('nav'); telPasek.className = 'd-tel'; telPasek.setAttribute('aria-label', 'Okna');
ekran.appendChild(telPasek);
const NAZWY_OKIEN = { pow: 'Jaskinia', kat: 'Kataster', karta: 'Karta', puls: 'Puls' };
function rysujTel() {
  telPasek.innerHTML = '';
  if (!widac(telOkno)) telOkno = 'pow';
  for (const k of ['pow', 'kat', 'karta', 'puls']) {
    if (!widac(k)) continue;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = NAZWY_OKIEN[k]; b.setAttribute('aria-pressed', String(k === telOkno));
    b.onclick = () => { telOkno = k; rozloz(); };
    telPasek.appendChild(b);
  }
}
const tlo = document.createElement('div'); tlo.className = 'a-tlo'; ekran.appendChild(tlo);
const szwy = ['x', 'y1', 'y2'].map((k) => { const s = document.createElement('div'); s.className = 'a-szew ' + (k === 'x' ? 'pion' : 'poz'); s.dataset.k = k; ekran.appendChild(s); return s; });
let maxKarta = false;
function rozloz() {
  const W = ekran.clientWidth, H = ekran.clientHeight, waski = W < 700, m = opcje.miejsca;
  // schowane okno nie trzyma głównego miejsca: wtedy wraca tam powierzchnia
  if (!widac(m.glowne)) { const k = Object.keys(m).find((x) => m[x] === 'pow'); [m.glowne, m[k]] = ['pow', m.glowne]; }
  const jest = (slot) => !waski && widac(m[slot]);
  const prawa = jest('prawaGora') || jest('prawaDol'), dol = jest('dol'), obie = jest('prawaGora') && jest('prawaDol');
  const ust = (o, l, t, w, h) => Object.assign(o.el.style, { display: '', left: l + 'px', top: t + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' });
  const x = prawa ? Math.round(W * podzial.x) : W, y1 = dol ? Math.round(H * podzial.y1) : H, y2 = obie ? Math.round(H * podzial.y2) : jest('prawaGora') ? H : 0;
  const rect = {
    glowne: [M, M, x - M * (prawa ? 1.5 : 2), y1 - M * (dol ? 1.5 : 2)],
    dol: [M, y1 + M / 2, x - M * (prawa ? 1.5 : 2), H - y1 - M * 1.5],
    prawaGora: [x + M / 2, M, W - x - M * 1.5, y2 - M * (obie ? 1.5 : 2)],
    prawaDol: [x + M / 2, obie ? y2 + M / 2 : M, W - x - M * 1.5, H - (obie ? y2 + M / 2 : M) - M],
  };
  for (const [slot, k] of Object.entries(m)) {
    const o = OKNA[k];
    if (waski) { if (k === telOkno && widac(k)) ust(o, 4, 4, W - 8, H - 52); else o.el.style.display = 'none'; }
    else if (slot === 'glowne' || jest(slot)) ust(o, ...rect[slot]); else o.el.style.display = 'none';
    o.el.dataset.miejsce = slot;
  }
  telPasek.style.display = waski ? '' : 'none'; if (waski) rysujTel();
  // Karta: na 90% ekranu na życzenie (dwuklik, Enter), także gdy okno Karty jest schowane albo ekran jest wąski
  if (maxKarta) ust(oKarta, W * 0.05, H * 0.05, W * 0.9, H * 0.9);
  szwy[0].style.display = prawa ? '' : 'none'; szwy[1].style.display = dol ? '' : 'none'; szwy[2].style.display = obie ? '' : 'none';
  Object.assign(szwy[0].style, { left: x - 4 + 'px', top: 0, height: H + 'px' });
  Object.assign(szwy[1].style, { left: 0, top: y1 - 4 + 'px', width: x + 'px' });
  Object.assign(szwy[2].style, { left: x + 'px', top: y2 - 4 + 'px', width: W - x + 'px' });
}
for (const s of szwy) {
  s.addEventListener('pointerdown', (ev) => {
    s.setPointerCapture(ev.pointerId);
    const b = ekran.getBoundingClientRect(), k = s.dataset.k;
    // szew dociągnięty do brzegu chowa okna za nim (jego 15 XII: „nie mogę przesunąć okna całkowicie aż zniknie”); wracają
    // guzikiem „+” w pasku na górze albo w „Dostosuj”, w tym miejscu, w którym stały
    const m = opcje.miejsca, za = k === 'x' ? ['prawaGora', 'prawaDol'] : k === 'y1' ? ['dol'] : null;
    let schowane = null;
    const ruch = (e) => {
      const v = k === 'x' ? (e.clientX - b.left) / b.width : (e.clientY - b.top) / b.height;
      if (k === 'y2' && (v < 0.06 || v > 0.94)) schowane = [m[v < 0.06 ? 'prawaGora' : 'prawaDol']];
      else if (za && v > 0.97) schowane = za.map((x) => m[x]);
      else schowane = null;
      if (schowane) { koniec(); return; }
      podzial[k] = Math.max(0.15, Math.min(0.9, v)); rozloz();
    };
    const koniec = () => {
      s.removeEventListener('pointermove', ruch); s.removeEventListener('pointerup', koniec); pisz(KS, podzial);
      if (!schowane) return;
      for (const w of schowane) if (w !== 'pow') opcje[w] = false;
      pisz('d:opcje', opcje); rozloz(); poZmianieOkien('Schowane. Wracają guzikiem „+” w pasku na górze');
    };
    s.addEventListener('pointermove', ruch); s.addEventListener('pointerup', koniec);
  });
}
new ResizeObserver(rozloz).observe(ekran);
rozloz();
function pokazKarte(on) { maxKarta = on; oKarta.el.classList.toggle('max', on); tlo.classList.toggle('jest', on); rozloz(); }

// organizowanie okien ręką (jego „możliwość innych okien i gdy mam potrzebę organizowania sobie ich”): okno przeciągnięte
// za pasek na inne okno zamienia się z nim miejscem; × chowa okno obok, a „Dostosuj” je przywraca
let poZmianieOkien = () => {};
for (const [k, o] of Object.entries(OKNA)) {
  if (k !== 'pow') {
    const x = document.createElement('button'); x.type = 'button'; x.className = 'd-schowaj'; x.textContent = '×';
    x.title = 'Schowaj to okno (wraca w „Dostosuj”)'; x.setAttribute('aria-label', 'Schowaj okno');
    x.onclick = () => { opcje[k] = false; pisz('d:opcje', opcje); rozloz(); poZmianieOkien('Schowane. Wraca w „Dostosuj” → Okna obok'); };
    o.nag.appendChild(x);
  }
  o.nag.title = 'Przeciągnij za pasek na inne okno, żeby zamienić je miejscami';
  o.nag.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || ev.target.closest('button, input, a, label, .sz-suwak, .c-okruchy, .c-kto')) return;
    const x0 = ev.clientX, y0 = ev.clientY; let cel = null, niesie = false;
    const pod = (e) => Object.entries(OKNA).find(([k2, o2]) => k2 !== k && o2.el.style.display !== 'none' && (() => { const b = o2.el.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; })());
    const ruch = (e) => {
      if (!niesie && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return;
      if (!niesie) { niesie = true; o.el.classList.add('d-niesie'); }
      const p2 = pod(e); if (cel && (!p2 || p2[1] !== cel)) cel.el.classList.remove('d-cel');
      cel = p2 ? p2[1] : null; if (cel) cel.el.classList.add('d-cel');
    };
    const koniec = (e) => {
      removeEventListener('pointermove', ruch, true); removeEventListener('pointerup', koniec, true);
      o.el.classList.remove('d-niesie'); if (cel) cel.el.classList.remove('d-cel');
      if (!niesie || !cel) return;
      const k2 = Object.keys(OKNA).find((x) => OKNA[x] === cel), m = opcje.miejsca;
      const sa = Object.keys(m).find((s) => m[s] === k), sb = Object.keys(m).find((s) => m[s] === k2);
      [m[sa], m[sb]] = [k2, k]; pisz('d:opcje', opcje); rozloz(); poZmianieOkien('Zamienione miejscami. Domyślne miejsca: „Dostosuj” → Wróć do domyślnych');
    };
    addEventListener('pointermove', ruch, true); addEventListener('pointerup', koniec, true);
  });
}
tlo.addEventListener('click', () => pokazKarte(false));

// ---------------------------------------------------------------------------------------------------------- głębia (z C)
const scena = document.createElement('div'); scena.className = 'd-scena'; oPow.cialo.appendChild(scena);
const okruchy = document.createElement('nav'); okruchy.className = 'c-okruchy'; okruchy.setAttribute('aria-label', 'Gdzie jestem');
const kto = document.createElement('div'); kto.className = 'c-kto';
const dost = document.createElement('button'); dost.type = 'button'; dost.className = 'd-dost-b'; dost.setAttribute('aria-expanded', 'false'); dost.textContent = 'Dostosuj';
dost.title = 'Ustaw tę Jaskinię pod siebie: co na wierzchu, które okna obok, czy idą za polem, jak wchodzisz w głąb';
const szukaj = document.createElement('input'); szukaj.className = 'sz-szukaj'; szukaj.type = 'search'; szukaj.placeholder = 'szukaj: nazwa, gałąź, opis'; szukaj.setAttribute('aria-label', 'Szukaj w Jaskini i w Katastrze');
const wracaj = document.createElement('span'); wracaj.className = 'd-wracaj';
miejsce.append(szukaj, wracaj, dost);
function rysujWracaj() {
  wracaj.innerHTML = '';
  for (const k of ['kat', 'karta', 'puls']) {
    if (opcje[k]) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'd-plus'; b.textContent = '+ ' + NAZWY_OKIEN[k];
    b.title = 'Przywróć okno ' + NAZWY_OKIEN[k] + ' na jego miejsce';
    b.onclick = () => { opcje[k] = true; pisz('d:opcje', opcje); rozloz(); poZmianieOkien(NAZWY_OKIEN[k] + ' wraca'); };
    wracaj.appendChild(b);
  }
}
const KTO = [['ty', 'Ty'], ['proponuja', 'agenci proponują'], ['prowadza', 'agenci prowadzą']];

(async () => {
  let dane;
  try { dane = await wczytaj(); } catch (e) { blad(oPow.cialo, e); return; }
  const rz = rzeczyProjektow(dane);
  const P = new Map(rz.map((r) => [r.id, r]));
  const rodz = new Map(dane.rodziny.map((f) => [f.klucz, f]));
  const przeniesione = czytaj('d:rod') || {};
  for (const [id, k] of Object.entries(przeniesione)) if (P.has(id) && rodz.has(k)) P.get(id).rod = k;
  const czlonkowie = (k) => rz.filter((r) => r.rod === k).map((r) => r.id);
  const grupy = () => dane.rodziny.map((f) => ({ klucz: f.klucz, nazwa: f.nazwa, ids: czlonkowie(f.klucz) })).filter((g) => g.ids.length);
  const przel = przelacznik(() => poziom && poziom.pow);
  oPow.nag.append(okruchy, przel.el, kto);

  const korzen = () => ({ rodzaj: opcje.wierzch === 'wszystkie' ? 'wszystkie' : 'jaskinia' });
  let stos = [korzen()], poziom = null, przejscie = false, koniecPrzejscia = 0, ostatnieKolko = 0, poczatekRuchu = 0, wybrany = null;
  const kluczPola = (s) => (s.rodzaj === 'jaskinia' ? 'd:jaskinia' : s.rodzaj === 'wszystkie' ? 'd:wszystkie' : s.rodzaj === 'rodzina' ? 'd:pole:' + s.klucz : 'd:proj:' + s.id);
  const nazwa = (s) => (s.rodzaj === 'jaskinia' || s.rodzaj === 'wszystkie' ? 'Jaskinia' : s.rodzaj === 'rodzina' ? (rodz.get(s.klucz) || {}).nazwa || s.klucz : (P.get(s.id) || {}).imie || s.id);
  const ktoPola = (k) => (czytaj('d:kto:' + k) || 'ty');
  const tu = () => stos[stos.length - 1];
  // zakres okien obok: pole, w którym jesteś, albo cała Jaskinia (Dostosuj)
  const zakres = () => { const s = tu(); if (!opcje.zaPolem) return rz; const k = s.rodzaj === 'rodzina' ? s.klucz : s.rodzaj === 'projekt' ? P.get(s.id).rod : null; return k ? rz.filter((r) => r.rod === k) : rz; };

  function rysujOkruchy() {
    okruchy.innerHTML = '';
    stos.forEach((s, i) => {
      if (i) { const x = document.createElement('i'); x.textContent = '›'; okruchy.appendChild(x); }
      const b = document.createElement('button'); b.type = 'button'; b.textContent = nazwa(s);
      if (i === stos.length - 1) b.setAttribute('aria-current', 'location');
      b.onclick = () => { if (i < stos.length - 1) idzDo(stos.slice(0, i + 1), 'gora'); };
      okruchy.appendChild(b);
    });
    const s = tu(); kto.innerHTML = '';
    if (s.rodzaj === 'rodzina' || s.rodzaj === 'projekt') {
      const k = kluczPola(s);
      kto.append('Kto tu układa:');
      for (const [v, t] of KTO) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(ktoPola(k) === v));
        b.title = 'Szkic: w Jaskini to ustawienie obszaru w domu (agenci tylko proponują albo prowadzą sami). Tu nic nie idzie do domu.';
        b.onclick = () => { pisz('d:kto:' + k, v); rysujOkruchy(); poziom && poziom.pow.powiedz(v === 'ty' ? 'To pole układasz Ty' : v === 'proponuja' ? 'Agenci proponują; ruch agenta czeka na Twoje „przyjmij”' : 'Agenci prowadzą: ich ruch ma skutek od razu, z cofnięciem'); };
        kto.appendChild(b);
      }
    }
  }

  // podgląd pola na wierzchu (z C), z imionami albo same kolory (Dostosuj)
  function rysujPole(e, r, p) {
    let nag = e.querySelector('.pole-nag');
    if (!nag) { nag = document.createElement('div'); nag.className = 'pole-nag'; nag.innerHTML = '<b></b><span></span><em></em>'; e.appendChild(nag); }
    nag.children[0].textContent = r.imie;
    nag.children[1].textContent = r.czlonkowie.length + ' ' + pl(r.czlonkowie.length, 'świat', 'światy', 'światów');
    const kt = ktoPola('d:pole:' + r.id);
    nag.children[2].textContent = kt === 'ty' ? '' : kt === 'proponuja' ? 'agenci proponują' : 'agenci prowadzą';
    const zap = czytaj('d:pole:' + r.id);
    const porz = (zap && zap.porz && zap.porz.czl && zap.porz.czl._) || [];
    const ids = porz.filter((id) => r.czlonkowie.includes(id)).concat(r.czlonkowie.filter((id) => !porz.includes(id)).sort((a, b) => P.get(b).waga - P.get(a).waga));
    const uk = squarify(ids.map((id) => ({ id, w: P.get(id).waga })), { x: 4, y: 24, w: Math.max(0, p.w - 8), h: Math.max(0, p.h - 28) });
    const pula = e._mini || (e._mini = new Map());
    for (const [id, q] of uk) {
      let m = pula.get(id);
      if (!m) { m = document.createElement('div'); m.className = 'mini'; m.innerHTML = '<span></span>'; e.appendChild(m); pula.set(id, m); }
      const pr = P.get(id), kl = pr.klasa.split(' ')[0];
      const ww = Math.max(0, q.w - 3), hh = Math.max(0, q.h - 3);
      Object.assign(m.style, { left: q.x + 1.5 + 'px', top: q.y + 1.5 + 'px', width: ww + 'px', height: hh + 'px', background: kl === 'pusto' ? 'var(--plate-2)' : `var(--${kl.replace('z', 'g')})`, color: kl === 'pusto' ? 'var(--ink-3)' : `var(--${kl.replace('z', 'gk')})` });
      const f = opcje.podglad === 'imiona' ? dopasujImie(pr.imie, ww - 8, hh - 4, 28) : null;
      const sp = m.firstChild;
      if (!f || f.fs < 7) sp.style.display = 'none';
      else { sp.style.display = ''; if (sp.textContent !== f.tekst) sp.textContent = f.tekst; Object.assign(sp.style, { fontSize: f.fs + 'px', fontStretch: f.s + '%', lineHeight: '.98', whiteSpace: 'pre' }); }
    }
  }

  const otworzProjekt = (id) => {
    wybrany = id; pokazWybrany();
    if (opcje.dwuklik === 'karta') pokazKarte(true);
    else idzDo([...stos, { rodzaj: 'projekt', id }], 'dol', id);
  };
  function zbudujPoziom(s) {
    const kont = document.createElement('div'); kont.className = 'c-poziom';
    scena.appendChild(kont);
    let box = kont;
    // projekt: jego karta stoi w oknie Karty; gdy tego okna nie ma (Dostosuj albo wąski ekran), staje obok gałęzi jak w C
    if (s.rodzaj === 'projekt' && (!opcje.karta || opcje.kartaGdzie === 'pole' || ekran.clientWidth < 700)) {
      const karta = document.createElement('aside'); karta.className = 'c-karta'; karta.innerHTML = kartaHTML(P.get(s.id), { teraz: dane.teraz });
      box = document.createElement('div'); box.className = 'c-pole'; box.style.left = 'min(340px, 34%)';
      kont.append(karta, box);
    }
    let rzeczy, gr = null, rodzaj = 'projekt';
    if (s.rodzaj === 'jaskinia') {
      rzeczy = grupy().map((g) => ({ id: g.klucz, imie: g.nazwa, pelna: g.nazwa, opis: (rodz.get(g.klucz) || {}).pytanie || '', czlonkowie: g.ids, waga: Math.max(1, g.ids.reduce((a, id) => a + P.get(id).waga, 0)), klasa: 'pole', bezImienia: true, zycie: '', galezie: [] }));
      rodzaj = 'pole';
    } else if (s.rodzaj === 'wszystkie') { rzeczy = rz; gr = grupy(); }
    else if (s.rodzaj === 'rodzina') rzeczy = rz.filter((r) => r.rod === s.klucz);
    else { rzeczy = rzeczyGalezi(P.get(s.id), dane.teraz); gr = grupyGalezi(rzeczy); rodzaj = 'galaz'; }
    const pow = utworzPowierzchnie(box, {
      klucz: kluczPola(s), rzeczy, grupy: gr, teraz: dane.teraz, rodzaj, tStart: 1, wagaZero: rodzaj === 'galaz' ? 2 : 4,
      etykieta: 'Pole: ' + nazwa(s),
      rysujWnetrze: rodzaj === 'pole' ? rysujPole : null,
      wnetrze: rodzaj === 'projekt' ? (r) => kartaHTML(r, { teraz: dane.teraz, bezImienia: true })
        : rodzaj === 'galaz' ? (r) => `<div class="karta"><div class="k-znaki"><span>${esc(r.pelna)}</span><span>${esc(r.znaki)}</span></div><div class="k-et">Ostatni commit</div><p>${esc(r.opis)}</p></div>` : null,
      naWybor: (id) => { if (id && rodzaj === 'projekt') { wybrany = id; pokazWybrany(); zaznaczWiersz(id); } },
      naNajechanie: (id) => { if (rodzaj === 'projekt') puls && puls.pokazProjekt(id ? P.get(id) : stalyPuls()); },
      naOtworz: (id) => { if (rodzaj === 'pole') idzDo([...stos, { rodzaj: 'rodzina', klucz: id }], 'dol', id); else if (rodzaj === 'projekt') otworzProjekt(id); },
      tekstOtworz: rodzaj === 'pole' ? 'Wejdź' : rodzaj === 'projekt' ? (opcje.dwuklik === 'karta' ? 'Karta na 90%' : 'Wejdź') : null,
      otworzZWnetrza: rodzaj !== 'galaz',
      dodatkiMenu: rodzaj !== 'projekt' ? null : (id) => [{ tekst: 'Karta na 90%', skrot: 'Enter', akcja: () => { wybrany = id; pokazWybrany(); pokazKarte(true); } },
        ...(s.rodzaj !== 'rodzina' ? [] : [{ naglowek: 'Przenieś do rodziny' }, ...dane.rodziny.filter((f) => f.klucz !== P.get(id).rod).map((f) => ({ tekst: f.nazwa, akcja: () => {
        P.get(id).rod = f.klucz; przeniesione[id] = f.klucz; pisz('d:rod', przeniesione);
        przebuduj(); poziom.pow.powiedz('Przeniesione do rodziny ' + f.nazwa + '. Z powrotem: menu na projekcie w tamtym polu');
      } }))])],
      naT: (t) => przel.odswiez(t),
      przedKolkiem: () => { const t = performance.now(); if (t - ostatnieKolko > 250) poczatekRuchu = t; ostatnieKolko = t; return przejscie || poczatekRuchu < koniecPrzejscia; },
      naZoom: (k, p) => {
        if (!opcje.kolko || przejscie || poczatekRuchu < koniecPrzejscia) return;
        if (k > 2.3 && (rodzaj === 'pole' || (rodzaj === 'projekt' && opcje.dwuklik === 'wejdz'))) {
          for (const r of rzeczy) { const q = pow.prostokatNaEkranie(r.id); if (q && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h && q.w > box.clientWidth * 0.5) { if (rodzaj === 'pole') idzDo([...stos, { rodzaj: 'rodzina', klucz: r.id }], 'dol', r.id); else idzDo([...stos, { rodzaj: 'projekt', id: r.id }], 'dol', r.id); return; } }
        }
        if (k < 0.5 && stos.length > 1) idzDo(stos.slice(0, -1), 'gora');
      },
    });
    return { s, kont, pow, rzeczy, rodzaj };
  }
  function przebuduj() { if (!poziom || przejscie) return; const s = poziom.s; poziom.pow.zniszcz(); poziom.kont.remove(); poziom = zbudujPoziom(s); poOkno(); }

  function idzDo(nowy, kierunek, skad) {
    if (przejscie) return;
    const stary = poziom;
    let ox = scena.clientWidth / 2, oy = scena.clientHeight / 2;
    if (stary && skad) { const q = stary.pow.prostokatNaEkranie(skad); if (q) { ox = q.x + q.w / 2; oy = q.y + q.h / 2; } }
    stos = nowy;
    rysujOkruchy();
    poziom = zbudujPoziom(tu());
    poOkno();
    try { history.replaceState(null, '', '#' + stos.slice(1).map((s) => encodeURIComponent(s.klucz || s.id)).join('/')); } catch { /* nic */ }
    if (!stary) return;
    // „od razu” (Dostosuj): bez przelotu, który przy dużych przejazdach męczy (ostrzeżenie z badań 16 XI)
    if (!opcje.przelot) { stary.pow.zniszcz(); stary.kont.remove(); koniecPrzejscia = performance.now(); poziom.pow.el.focus({ preventScroll: true }); return; }
    przejscie = true;
    const n = poziom.kont, ms = 380, ez = 'cubic-bezier(.2,.7,.2,1)';
    n.style.transformOrigin = stary.kont.style.transformOrigin = `${ox}px ${oy}px`;
    if (kierunek === 'dol') {
      stary.kont.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0, offset: 0.5 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: ms, easing: ez, fill: 'forwards' });
      n.animate([{ transform: 'scale(.42)', opacity: 0 }, { transform: 'scale(.7)', opacity: 0, offset: 0.45 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, easing: ez });
    } else {
      stary.kont.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.6)', opacity: 0, offset: 0.5 }, { transform: 'scale(.42)', opacity: 0 }], { duration: ms, easing: ez, fill: 'forwards' });
      n.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 0, offset: 0.45 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, easing: ez });
    }
    setTimeout(() => { stary.pow.zniszcz(); stary.kont.remove(); przejscie = false; koniecPrzejscia = performance.now(); poziom.pow.el.focus({ preventScroll: true }); }, ms + 20);
  }

  // ---------------------------------------------------------------------------------------------------------- oczy (z A), za polem
  const karta = document.createElement('div'); karta.className = 'a-karta'; oKarta.cialo.appendChild(karta);
  function pokazWybrany() {
    const p = wybrany && P.get(wybrany);
    karta.innerHTML = p ? kartaHTML(p, { teraz: dane.teraz }) : '<p class="d-pusto">Zaznacz projekt na powierzchni albo w Katastrze.</p>';
    oKarta.nag.querySelector('b').textContent = p ? 'Karta projektu · ' + p.imie : 'Karta projektu';
  }
  const szukajOkna = document.createElement('span'); szukajOkna.className = 'd-zakres'; oKat.nag.insertBefore(szukajOkna, oKat.nag.querySelector('.d-schowaj'));
  const kat = document.createElement('div'); kat.className = 'a-kat'; oKat.cialo.appendChild(kat);
  const ch = document.createElement('div'); ch.className = 'a-kat-ch'; kat.appendChild(ch);
  const lista = document.createElement('div'); lista.className = 'a-lista'; kat.appendChild(lista);
  let wlaczone = new Set();
  const filtr = (r) => (!wlaczone.size || wlaczone.has(r.zycie || (r.pusty ? 'puste' : ''))) && pasujeDoSzukania(r, szukaj.value.trim());
  const swiatlo = (ids) => { if (!poziom) return; poziom.pow.podswietl(ids && poziom.rodzaj === 'pole' ? [...new Set(ids.map((id) => P.get(id) && P.get(id).rod))] : ids); };
  function odswiezFiltr() {
    const on = wlaczone.size || szukaj.value.trim();
    if (poziom && poziom.rodzaj !== 'galaz') poziom.pow.soczewka(!on ? null : poziom.rodzaj === 'pole' ? (r) => r.czlonkowie.some((id) => filtr(P.get(id))) : filtr);
    else if (poziom) poziom.pow.soczewka(szukaj.value.trim() ? (r) => pasujeDoSzukania(r, szukaj.value.trim()) : null);
    for (const w of lista.querySelectorAll('.a-w')) w.classList.toggle('ukryty', !!on && !filtr(P.get(w.dataset.id)));
  }
  function rysujKataster() {
    const zk = zakres(), s = tu();
    szukajOkna.textContent = opcje.zaPolem && zk.length !== rz.length ? '· ' + nazwa(s.rodzaj === 'projekt' ? { rodzaj: 'rodzina', klucz: P.get(s.id).rod } : s) : '· cała Jaskinia';
    ch.innerHTML = ''; wlaczone = chipyZycia(ch, zk, (st) => { wlaczone = st; odswiezFiltr(); });
    lista.innerHTML = '';
    for (const g of grupy()) {
      const ids = g.ids.filter((id) => zk.includes(P.get(id)));
      if (!ids.length) continue;
      const h = document.createElement('h4'); h.textContent = g.nazwa + ' · ' + ids.length; lista.appendChild(h);
      for (const id of ids.sort((a, b) => (P.get(a).wiek ?? 9999) - (P.get(b).wiek ?? 9999))) {
        const r = P.get(id), kl = klasaZycia(r.wiek, r.pusty, r.zycie).split(' ')[0];
        const w = document.createElement('div'); w.className = 'a-w'; w.dataset.id = id; w.tabIndex = 0;
        w.innerHTML = `<i style="background:var(--${kl === 'pusto' ? 'plate-2' : kl.replace('z', 'g')});box-shadow:inset 0 0 0 1px var(--rule)"></i><b>${esc(r.imie)}</b><span>${esc(wiekSlowami(r.wiek))}</span><span>${r.commity}</span><span>${r.gra ? '▶' : ''}</span>`;
        w.title = r.imie + ': ' + (r.zycie || '') + ', ' + r.commity + ' ' + pl(r.commity, 'commit', 'commity', 'commitów') + '. Dwuklik: ' + (opcje.dwuklik === 'karta' ? 'karta na 90%' : 'wejdź w projekt');
        w.addEventListener('pointerenter', () => { swiatlo([id]); puls && puls.pokazProjekt(r); });
        w.addEventListener('pointerleave', () => { swiatlo(null); puls && puls.pokazProjekt(stalyPuls()); });
        w.addEventListener('click', () => { wybrany = id; if (poziom && poziom.rodzaj === 'projekt') poziom.pow.wybierz(id); pokazWybrany(); zaznaczWiersz(id); });
        w.addEventListener('dblclick', () => wejdzZListy(id));
        w.addEventListener('keydown', (e) => { if (e.key === 'Enter') wejdzZListy(id); });
        lista.appendChild(w);
      }
    }
    if (wybrany) zaznaczWiersz(wybrany);
    odswiezFiltr();
  }
  // z listy: projekt z innego pola wchodzi przez swoją rodzinę, więc okruchy mówią, gdzie leży
  function wejdzZListy(id) {
    wybrany = id; pokazWybrany();
    if (opcje.dwuklik === 'karta') { pokazKarte(true); return; }
    const r0 = stos[0], p = P.get(id);
    idzDo(r0.rodzaj === 'jaskinia' ? [r0, { rodzaj: 'rodzina', klucz: p.rod }, { rodzaj: 'projekt', id }] : [r0, { rodzaj: 'projekt', id }], 'dol', poziom && poziom.rodzaj === 'pole' ? p.rod : id);
  }
  function zaznaczWiersz(id) {
    for (const w of lista.querySelectorAll('.a-w')) w.classList.toggle('wyb', w.dataset.id === id);
    const w = lista.querySelector(`.a-w[data-id="${CSS.escape(id)}"]`); if (w) w.scrollIntoView({ block: 'nearest' });
  }
  // Puls: zakres jak Kataster; w projekcie jego dni stoją bursztynem na stałe
  const op = document.createElement('div'); op.className = 'a-puls-op';
  let puls = null, pulsKlucz = '';
  const stalyPuls = () => (tu().rodzaj === 'projekt' ? P.get(tu().id) : null);
  function rysujPuls() {
    const zk = zakres(), k = zk.map((r) => r.id).join('|');
    if (k !== pulsKlucz) {
      pulsKlucz = k; oPuls.cialo.innerHTML = ''; oPuls.cialo.appendChild(op);
      puls = utworzPuls(oPuls.cialo, { ...dane, projekty: zk }, {
        naDzien: (d, ids, n) => { swiatlo(ids); op.textContent = d ? d + ': ' + n + ' ' + pl(n, 'commit', 'commity', 'commitów') + ' w ' + ids.length + ' ' + pl(ids.length, 'projekcie', 'projektach', 'projektach') : opisPulsu(); },
      });
    }
    op.textContent = opisPulsu();
    oPuls.nag.querySelector('b').textContent = 'Puls' + (opcje.zaPolem && zk.length !== rz.length ? ' · ' + (rodz.get(zk[0].rod) || {}).nazwa : '');
    puls.pokazProjekt(stalyPuls());
  }
  const opisPulsu = () => (stalyPuls() ? 'Bursztyn: dni tego projektu. ' : '') + 'Dzień po dniu od maja. Najedź na dzień.';
  function poOkno() { rysujKataster(); rysujPuls(); }

  // ---------------------------------------------------------------------------------------------------------- panel Dostosuj
  const panel = document.createElement('div'); panel.className = 'd-dost'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Dostosuj');
  document.body.appendChild(panel);
  function rysujPanel() {
    panel.innerHTML = '<h3>Dostosuj pod siebie</h3><p>Działa od razu i zostaje w tej przeglądarce.</p>';
    for (const [k, tytul, wybory] of USTAWIENIA) {
      const g = document.createElement('fieldset'); const lg = document.createElement('legend'); lg.textContent = tytul; g.appendChild(lg);
      if (k === 'okna') {
        for (const [ok, t] of [['kat', 'Kataster'], ['karta', 'Karta'], ['puls', 'Puls']]) {
          const l = document.createElement('label'); const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!opcje[ok];
          c.onchange = () => ustaw(ok, c.checked); l.append(c, ' ' + t); g.appendChild(l);
        }
      } else {
        for (const [v, t] of wybory) {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(opcje[k] === v));
          b.onclick = () => ustaw(k, v); g.appendChild(b);
        }
      }
      panel.appendChild(g);
    }
    const z = document.createElement('button'); z.type = 'button'; z.className = 'd-domyslne'; z.textContent = 'Wróć do domyślnych';
    z.onclick = () => { for (const k of Object.keys(DOMYSLNE)) opcje[k] = k === 'miejsca' ? { ...MIEJSCA } : DOMYSLNE[k]; pisz('d:opcje', opcje); zastosuj(true); };
    panel.appendChild(z);
  }
  function ustaw(k, v) { const bylo = opcje[k]; opcje[k] = v; pisz('d:opcje', opcje); zastosuj(k === 'wierzch' && bylo !== v); }
  function zastosuj(nowyKorzen) {
    rysujPanel(); rozloz(); rysujWracaj();
    if (nowyKorzen) { const s = tu(); const dalej = stos.slice(1).filter((x) => opcje.wierzch === 'pola' || x.rodzaj === 'projekt'); stos = [korzen(), ...(s.rodzaj === 'projekt' && !dalej.length ? [s] : dalej)]; if (poziom) { poziom.pow.zniszcz(); poziom.kont.remove(); poziom = null; } idzDo(stos, 'dol'); return; }
    przebuduj();
  }
  const ustawPanel = () => { const b = dost.getBoundingClientRect(); panel.style.top = b.bottom + 6 + 'px'; panel.style.left = Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, b.right - panel.offsetWidth)) + 'px'; };
  dost.addEventListener('click', () => { panel.hidden = !panel.hidden; dost.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) { rysujPanel(); ustawPanel(); } });
  document.addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && e.target !== dost) { panel.hidden = true; dost.setAttribute('aria-expanded', 'false'); } }, true);

  poZmianieOkien = (zd) => { rysujWracaj(); if (tu().rodzaj === 'projekt') przebuduj(); poziom && poziom.pow.powiedz(zd); if (!panel.hidden) rysujPanel(); };
  rysujWracaj();
  szukaj.addEventListener('input', odswiezFiltr);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; dost.setAttribute('aria-expanded', 'false'); return; }
    if (e.key === 'Escape' && maxKarta) { pokazKarte(false); return; }
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.key === 'Escape' || e.key === 'Backspace') && poziom && !poziom.pow.duza && !poziom.pow.ileWybranych && stos.length > 1) { e.preventDefault(); idzDo(stos.slice(0, -1), 'gora'); }
  });

  // adres: #rodzina, #rodzina/projekt albo (wszystkie na wierzchu) #projekt
  const hs = decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);
  const start = [korzen()];
  if (start[0].rodzaj === 'jaskinia' && hs[0] && rodz.has(hs[0])) { start.push({ rodzaj: 'rodzina', klucz: hs[0] }); if (hs[1] && P.has(hs[1]) && P.get(hs[1]).rod === hs[0]) start.push({ rodzaj: 'projekt', id: hs[1] }); }
  else if (start[0].rodzaj === 'wszystkie' && hs[0] && P.has(hs[0])) start.push({ rodzaj: 'projekt', id: hs[0] });
  wybrany = (start.find((s) => s.rodzaj === 'projekt') || {}).id || (rz.find((r) => r.gra && r.zycie !== 'zakończone') || rz[0]).id;
  pokazWybrany();
  idzDo(start, 'dol');
  poKrojach(przebuduj);
})();
