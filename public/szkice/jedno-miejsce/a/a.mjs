// Wersja A: powierzchnia z oknami obok (Opus czatu, 17 XII 2026; próba do wyboru, TYMCZASOWE.md).
// Jedna powierzchnia zamiast Mapy działek, Ściany i Startu, a obok niej oczy Przeglądu jako okna: Kataster, Karta, Puls.
// Tak opisuje Start umowa Przestrzeni (twarz/przestrzen/PROJEKT.md § 7, Fable 10 XII) i tak stoi dziś zakładka Start;
// nowe jest to, że zakładki Przegląd, Ściana i Start stają się jedną, a oczy patrzą na tę samą rzecz (filtr Katastru
// przygasza kafle na powierzchni, najechanie na wiersz zapala kafel, dzień w Pulsie zapala projekty z tego dnia).
import { wczytaj, utworzPowierzchnie, rzeczyProjektow, przelacznik, kartaHTML, chipyZycia, pasujeDoSzukania, utworzPuls, klasaZycia, wiekSlowami, esc, pl } from '../rdzen.mjs';
import { rama, blad, poKrojach } from '../strona.mjs';

const { miejsce } = rama({ litera: 'A', nazwa: 'powierzchnia z oknami obok', dodatkiPomocy: [['szczeliny', 'przesuwasz je jak w Jaskini: między oknami'], ['dwuklik', 'Karta projektu na 90% ekranu; Esc wraca']] });
const ekran = document.getElementById('ekran');

// podział ekranu: x — powierzchnia | prawa kolumna; y1 — powierzchnia / Puls; y2 — Kataster / Karta
const KL = 'szkic-jedno:a:szwy';
let podzial = { x: 0.67, y1: 0.8, y2: 0.46 };
try { Object.assign(podzial, JSON.parse(localStorage.getItem(KL) || '{}')); } catch { /* domyślne */ }
const M = 6;
const okno = (tytul) => {
  const o = document.createElement('section'); o.className = 'a-okno';
  o.innerHTML = '<div class="a-nag"><b></b></div><div class="a-cialo"></div>';
  o.querySelector('b').textContent = tytul;
  ekran.appendChild(o);
  return { el: o, nag: o.firstChild, cialo: o.lastChild };
};
const oPow = okno('Przegląd i Ściana'), oPuls = okno('Puls'), oKat = okno('Kataster'), oKarta = okno('Karta projektu');
const tlo = document.createElement('div'); tlo.className = 'a-tlo'; ekran.appendChild(tlo);
const szwy = ['x', 'y1', 'y2'].map((k) => { const s = document.createElement('div'); s.className = 'a-szew ' + (k === 'x' ? 'pion' : 'poz'); s.dataset.k = k; ekran.appendChild(s); return s; });
let maxKarta = false;
function rozloz() {
  const W = ekran.clientWidth, H = ekran.clientHeight;
  // telefon: okna obok nie mieszczą się czytelnie (ślepa ręka 17 XII), więc powierzchnia bierze ekran, a reszta czeka
  const waski = W < 700;
  for (const o of [oPuls, oKat, ...szwy.map((el) => ({ el }))]) o.el.style.display = waski ? 'none' : '';
  oKarta.el.style.display = waski && !maxKarta ? 'none' : '';
  if (waski) { Object.assign(oPow.el.style, { left: '4px', top: '4px', width: W - 8 + 'px', height: H - 8 + 'px' }); if (maxKarta) Object.assign(oKarta.el.style, { left: '4px', top: '4px', width: W - 8 + 'px', height: H - 8 + 'px' }); return; }
  const x = Math.round(W * podzial.x), y1 = Math.round(H * podzial.y1), y2 = Math.round(H * podzial.y2);
  const ust = (o, l, t, w, h) => Object.assign(o.el.style, { left: l + 'px', top: t + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' });
  ust(oPow, M, M, x - M * 1.5, y1 - M * 1.5);
  ust(oPuls, M, y1 + M / 2, x - M * 1.5, H - y1 - M * 1.5);
  ust(oKat, x + M / 2, M, W - x - M * 1.5, y2 - M * 1.5);
  if (maxKarta) ust(oKarta, W * 0.05, H * 0.05, W * 0.9, H * 0.9);
  else ust(oKarta, x + M / 2, y2 + M / 2, W - x - M * 1.5, H - y2 - M * 1.5);
  Object.assign(szwy[0].style, { left: x - 4 + 'px', top: 0, height: H + 'px' });
  Object.assign(szwy[1].style, { left: 0, top: y1 - 4 + 'px', width: x + 'px' });
  Object.assign(szwy[2].style, { left: x + 'px', top: y2 - 4 + 'px', width: W - x + 'px' });
}
for (const s of szwy) {
  s.addEventListener('pointerdown', (ev) => {
    s.setPointerCapture(ev.pointerId);
    const b = ekran.getBoundingClientRect(), k = s.dataset.k;
    const ruch = (e) => { podzial[k] = Math.max(0.15, Math.min(0.9, k === 'x' ? (e.clientX - b.left) / b.width : (e.clientY - b.top) / b.height)); rozloz(); };
    const koniec = () => { s.removeEventListener('pointermove', ruch); s.removeEventListener('pointerup', koniec); try { localStorage.setItem(KL, JSON.stringify(podzial)); } catch { /* nic */ } };
    s.addEventListener('pointermove', ruch); s.addEventListener('pointerup', koniec);
  });
}
new ResizeObserver(rozloz).observe(ekran);
rozloz();

function pokazKarte(on) {
  maxKarta = on; oKarta.el.classList.toggle('max', on); tlo.classList.toggle('jest', on); rozloz();
}
tlo.addEventListener('click', () => pokazKarte(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && maxKarta) pokazKarte(false); });

(async () => {
  let dane;
  try { dane = await wczytaj(); } catch (e) { blad(oPow.cialo, e); return; }
  const rz = rzeczyProjektow(dane);
  const P = new Map(rz.map((r) => [r.id, r]));
  let wybrany = null;
  const karta = document.createElement('div'); karta.className = 'a-karta'; oKarta.cialo.appendChild(karta);
  const pokazWybrany = () => { karta.innerHTML = kartaHTML(P.get(wybrany), { teraz: dane.teraz }); oKarta.nag.querySelector('b').textContent = wybrany ? 'Karta projektu · ' + P.get(wybrany).imie : 'Karta projektu'; };

  const przel = przelacznik(() => pow);
  oPow.nag.appendChild(przel.el);
  let pow = null;
  const zbuduj = () => {
    if (pow) pow.zniszcz();
    pow = utworzPowierzchnie(oPow.cialo, {
      klucz: 'a:pow', rzeczy: rz, grupy: dane.rodziny, teraz: dane.teraz, rodzaj: 'projekt', tStart: 1,
      naWybor: (id) => { if (id) { wybrany = id; pokazWybrany(); zaznaczWiersz(id); } },
      naOtworz: (id) => { wybrany = id; pokazWybrany(); pokazKarte(true); },
      tekstOtworz: 'Karta na 90%',
      wnetrze: (r) => kartaHTML(r, { teraz: dane.teraz, bezImienia: true }),
      naNajechanie: (id) => puls.pokazProjekt(id ? P.get(id) : null),
      naT: (t) => przel.odswiez(t),
    });
    odswiezFiltr(); if (wybrany) pow.wybierz(wybrany);
  };

  // Kataster: te same rzeczy jako lista; filtr i szukanie przygaszają też kafle na powierzchni
  const szukaj = document.createElement('input'); szukaj.className = 'sz-szukaj'; szukaj.type = 'search'; szukaj.placeholder = 'szukaj: nazwa, gałąź, opis'; szukaj.setAttribute('aria-label', 'Szukaj w Katastrze');
  oKat.nag.appendChild(szukaj);
  const kat = document.createElement('div'); kat.className = 'a-kat'; oKat.cialo.appendChild(kat);
  const ch = document.createElement('div'); ch.className = 'a-kat-ch'; kat.appendChild(ch);
  const lista = document.createElement('div'); lista.className = 'a-lista'; kat.appendChild(lista);
  let wlaczone = new Set();
  const filtr = (r) => (!wlaczone.size || wlaczone.has(r.zycie)) && pasujeDoSzukania(r, szukaj.value.trim());
  const odswiezFiltr = () => {
    const on = wlaczone.size || szukaj.value.trim();
    pow && pow.soczewka(on ? filtr : null);
    for (const w of lista.querySelectorAll('.a-w')) w.classList.toggle('ukryty', !!on && !filtr(P.get(w.dataset.id)));
  };
  wlaczone = chipyZycia(ch, rz, (s) => { wlaczone = s; odswiezFiltr(); });
  szukaj.addEventListener('input', odswiezFiltr);
  for (const f of dane.rodziny) {
    const h = document.createElement('h4'); h.textContent = f.nazwa + ' · ' + f.ids.length; lista.appendChild(h);
    for (const id of f.ids.slice().sort((a, b) => (P.get(a).wiek ?? 9999) - (P.get(b).wiek ?? 9999))) {
      const r = P.get(id);
      const w = document.createElement('div'); w.className = 'a-w'; w.dataset.id = id; w.tabIndex = 0;
      const kl = klasaZycia(r.wiek, r.pusty, r.zycie).split(' ')[0];
      w.innerHTML = `<i style="background:var(--${kl === 'pusto' ? 'plate-2' : kl.replace('z', 'g')});box-shadow:inset 0 0 0 1px var(--rule)"></i><b>${esc(r.imie)}</b><span>${esc(wiekSlowami(r.wiek))}</span><span>${r.commity}</span><span>${r.gra ? '▶' : ''}</span>`;
      w.title = r.imie + ': ' + (r.zycie || '') + ', ' + r.commity + ' ' + pl(r.commity, 'commit', 'commity', 'commitów');
      w.addEventListener('pointerenter', () => { pow.podswietl([id]); puls.pokazProjekt(r); });
      w.addEventListener('pointerleave', () => { pow.podswietl(null); puls.pokazProjekt(null); });
      w.addEventListener('click', () => { wybrany = id; pow.wybierz(id); pokazWybrany(); zaznaczWiersz(id); });
      w.addEventListener('dblclick', () => { wybrany = id; pokazWybrany(); pokazKarte(true); });
      w.addEventListener('keydown', (e) => { if (e.key === 'Enter') w.click(); });
      lista.appendChild(w);
    }
  }
  function zaznaczWiersz(id) {
    for (const w of lista.querySelectorAll('.a-w')) w.classList.toggle('wyb', w.dataset.id === id);
    const w = lista.querySelector(`.a-w[data-id="${CSS.escape(id)}"]`); if (w) w.scrollIntoView({ block: 'nearest' });
  }

  // Puls: dzień zapala projekty, które wtedy żyły
  const op = document.createElement('div'); op.className = 'a-puls-op'; op.textContent = 'Wszystkie projekty razem, dzień po dniu od maja. Najedź na dzień.'; oPuls.cialo.appendChild(op);
  const puls = utworzPuls(oPuls.cialo, dane, {
    naDzien: (d, ids, n) => { pow.podswietl(ids); op.textContent = d ? d + ': ' + n + ' ' + pl(n, 'commit', 'commity', 'commitów') + ' w ' + ids.length + ' ' + pl(ids.length, 'projekcie', 'projektach', 'projektach') : 'Wszystkie projekty razem, dzień po dniu od maja. Najedź na dzień.'; },
  });

  wybrany = (rz.find((r) => r.gra && r.zycie !== 'zakończone') || rz[0]).id;
  zbuduj();
  pow.wybierz(wybrany); pokazWybrany(); zaznaczWiersz(wybrany);
  poKrojach(zbuduj);
})();
