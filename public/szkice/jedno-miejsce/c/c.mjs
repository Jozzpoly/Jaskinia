// Wersja C: głębia, czyli pola w polach (Opus czatu, 17 XII 2026; próba do wyboru, TYMCZASOWE.md).
// Na wierzchu cała Jaskinia jako pola (rodziny), każde z podglądem swoich projektów. Dwuklik albo kółko w głąb wchodzi
// w pole: tam ta sama powierzchnia z własną Ścianą i własnym Przeglądem. Dwuklik na projekcie wchodzi w projekt: jego
// karta i gałęzie, pogrupowane według linii. Każde pole ma własne „kto tu układa” (jego 2 XI i 17 XI: Pola, w których
// agenci prowadzą sami albo tylko proponują, przestawiane w locie). W umowie Przestrzeni to warstwa 4 („Pole to widok
// w widoku”, PROJEKT § 5). Ryzyka nazwane 16 XI (żywy dokument Ściany, § 5 pkt 3): przybliżanie sugeruje hierarchię
// i męczy przy dużych przejazdach, a przestrzeń przybliżana nie powinna zastępować okien.
import { wczytaj, utworzPowierzchnie, rzeczyProjektow, rzeczyGalezi, grupyGalezi, przelacznik, kartaHTML, pasujeDoSzukania, squarify, dopasujImie, esc, pl } from '../rdzen.mjs';
import { rama, blad, poKrojach } from '../strona.mjs';

const { miejsce } = rama({ litera: 'C', nazwa: 'głębia: pola w polach', dodatkiPomocy: [['dwuklik na polu', 'wchodzi w rodzinę; na projekcie: w projekt'], ['kółko w głąb', 'nad polem albo projektem: wejście; z dala: wyjście'], ['Esc', 'gdy nic nie jest zaznaczone: poziom wyżej'], ['okruchy w pasku', 'skok na dowolny poziom']] });
const scena = document.getElementById('scena');
const KLUCZ = 'szkic-jedno:';
const czytaj = (k) => { try { return JSON.parse(localStorage.getItem(KLUCZ + k) || 'null'); } catch { return null; } };
const pisz = (k, v) => { try { localStorage.setItem(KLUCZ + k, JSON.stringify(v)); } catch { /* nic */ } };
const KTO = [['ty', 'Ty'], ['proponuja', 'agenci proponują'], ['prowadza', 'agenci prowadzą']];

(async () => {
  let dane;
  try { dane = await wczytaj(); } catch (e) { blad(scena, e); return; }
  const rz = rzeczyProjektow(dane);
  const P = new Map(rz.map((r) => [r.id, r]));
  const rodz = new Map(dane.rodziny.map((f) => [f.klucz, f]));
  // projekt przeniesiony ręką do innej rodziny (menu pod prawym; jak w A i B, nigdy przez upuszczenie)
  const przeniesione = czytaj('c:rod') || {};
  for (const [id, k] of Object.entries(przeniesione)) if (P.has(id) && rodz.has(k)) P.get(id).rod = k;
  const czlonkowie = (k) => rz.filter((r) => r.rod === k).map((r) => r.id);

  // pasek: okruchy, przełącznik bieżącego pola, kto tu układa, szukanie
  const okruchy = document.createElement('nav'); okruchy.className = 'c-okruchy'; okruchy.setAttribute('aria-label', 'Gdzie jestem');
  const przel = przelacznik(() => poziom && poziom.pow);
  const kto = document.createElement('div'); kto.className = 'c-kto';
  const szukaj = document.createElement('input'); szukaj.className = 'sz-szukaj'; szukaj.type = 'search'; szukaj.placeholder = 'szukaj w tym polu'; szukaj.setAttribute('aria-label', 'Szukaj w tym polu');
  miejsce.append(okruchy, przel.el, kto, szukaj);

  let stos = [{ rodzaj: 'jaskinia' }];
  let poziom = null, przejscie = false, koniecPrzejscia = 0, ostatnieKolko = 0, poczatekRuchu = 0;
  const kluczPola = (s) => (s.rodzaj === 'jaskinia' ? 'c:jaskinia' : s.rodzaj === 'rodzina' ? 'c:pole:' + s.klucz : 'c:proj:' + s.id);
  const nazwa = (s) => (s.rodzaj === 'jaskinia' ? 'Jaskinia' : s.rodzaj === 'rodzina' ? (rodz.get(s.klucz) || {}).nazwa || s.klucz : (P.get(s.id) || {}).imie || s.id);
  const ktoPola = (k) => (czytaj('c:kto:' + k) || 'ty');

  function rysujOkruchy() {
    okruchy.innerHTML = '';
    stos.forEach((s, i) => {
      if (i) { const x = document.createElement('i'); x.textContent = '›'; okruchy.appendChild(x); }
      const b = document.createElement('button'); b.type = 'button'; b.textContent = nazwa(s);
      if (i === stos.length - 1) b.setAttribute('aria-current', 'location');
      b.onclick = () => { if (i < stos.length - 1) idzDo(stos.slice(0, i + 1), 'gora'); };
      okruchy.appendChild(b);
    });
    const s = stos[stos.length - 1];
    kto.innerHTML = '';
    if (s.rodzaj !== 'jaskinia') {
      const k = kluczPola(s);
      kto.append('Kto tu układa:');
      for (const [v, t] of KTO) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(ktoPola(k) === v));
        b.title = 'Szkic: w Jaskini to ustawienie obszaru w domu (agenci tylko proponują albo prowadzą sami). Tu nic nie idzie do domu.';
        b.onclick = () => { pisz('c:kto:' + k, v); rysujOkruchy(); poziom && poziom.pow.powiedz(v === 'ty' ? 'To pole układasz Ty' : v === 'proponuja' ? 'Agenci proponują; ruch agenta czeka na Twoje „przyjmij”' : 'Agenci prowadzą: ich ruch ma skutek od razu, z cofnięciem'); };
        kto.appendChild(b);
      }
    }
  }

  // podgląd pola na wierzchu: nagłówek i mozaika jego projektów w tym porządku, który ręka ułożyła w środku pola
  function rysujPole(e, r, p) {
    let nag = e.querySelector('.pole-nag');
    if (!nag) { nag = document.createElement('div'); nag.className = 'pole-nag'; nag.innerHTML = '<b></b><span></span><em></em>'; e.appendChild(nag); }
    nag.children[0].textContent = r.imie;
    nag.children[1].textContent = r.czlonkowie.length + ' ' + pl(r.czlonkowie.length, 'świat', 'światy', 'światów');
    const kt = ktoPola('c:pole:' + r.id);
    nag.children[2].textContent = kt === 'ty' ? '' : kt === 'proponuja' ? 'agenci proponują' : 'agenci prowadzą';
    const zap = czytaj('c:pole:' + r.id);
    const porz = (zap && zap.porz && zap.porz.czl && zap.porz.czl._) || [];
    const ids = porz.filter((id) => r.czlonkowie.includes(id)).concat(r.czlonkowie.filter((id) => !porz.includes(id)).sort((a, b) => P.get(b).waga - P.get(a).waga));
    const wn = { x: 4, y: 24, w: Math.max(0, p.w - 8), h: Math.max(0, p.h - 28) };
    const uk = squarify(ids.map((id) => ({ id, w: P.get(id).waga })), wn);
    let pula = e._mini || (e._mini = new Map());
    for (const [id, q] of uk) {
      let m = pula.get(id);
      if (!m) { m = document.createElement('div'); m.className = 'mini'; m.innerHTML = '<span></span>'; e.appendChild(m); pula.set(id, m); }
      const pr = P.get(id), kl = pr.klasa.split(' ')[0];
      const x = q.x + 1.5, y = q.y + 1.5, ww = Math.max(0, q.w - 3), hh = Math.max(0, q.h - 3);
      Object.assign(m.style, { left: x + 'px', top: y + 'px', width: ww + 'px', height: hh + 'px', background: kl === 'pusto' ? 'var(--plate-2)' : `var(--${kl.replace('z', 'g')})`, color: kl === 'pusto' ? 'var(--ink-3)' : `var(--${kl.replace('z', 'gk')})` });
      const f = dopasujImie(pr.imie, ww - 8, hh - 4, 28);
      const sp = m.firstChild;
      if (!f || f.fs < 7) sp.style.display = 'none';
      else { sp.style.display = ''; if (sp.textContent !== f.tekst) sp.textContent = f.tekst; Object.assign(sp.style, { fontSize: f.fs + 'px', fontStretch: f.s + '%', lineHeight: '.98', whiteSpace: 'pre' }); }
    }
  }

  function zbudujPoziom(s) {
    const kont = document.createElement('div'); kont.className = 'c-poziom';
    scena.appendChild(kont);
    let box = kont, karta = null;
    if (s.rodzaj === 'projekt') {
      karta = document.createElement('aside'); karta.className = 'c-karta'; karta.innerHTML = kartaHTML(P.get(s.id), { teraz: dane.teraz });
      box = document.createElement('div'); box.className = 'c-pole'; box.style.left = 'min(340px, 34%)';
      kont.append(karta, box);
    }
    let rzeczy, grupy = null, rodzaj = 'projekt';
    if (s.rodzaj === 'jaskinia') {
      rzeczy = dane.rodziny.map((f) => { const ids = czlonkowie(f.klucz); return { id: f.klucz, imie: f.nazwa, pelna: f.nazwa, opis: f.pytanie, czlonkowie: ids, waga: Math.max(1, ids.reduce((a, id) => a + P.get(id).waga, 0)), klasa: 'pole', bezImienia: true, zycie: '', galezie: [] }; });
      rodzaj = 'pole';
    } else if (s.rodzaj === 'rodzina') {
      rzeczy = rz.filter((r) => r.rod === s.klucz);
    } else {
      rzeczy = rzeczyGalezi(P.get(s.id), dane.teraz);
      grupy = grupyGalezi(rzeczy);
      rodzaj = 'galaz';
    }
    const pow = utworzPowierzchnie(box, {
      klucz: kluczPola(s), rzeczy, grupy, teraz: dane.teraz, rodzaj, tStart: 1, wagaZero: rodzaj === 'galaz' ? 2 : 4,
      etykieta: 'Pole: ' + nazwa(s),
      rysujWnetrze: rodzaj === 'pole' ? rysujPole : null,
      wnetrze: rodzaj === 'projekt' ? (r) => kartaHTML(r, { teraz: dane.teraz, bezImienia: true })
        : rodzaj === 'galaz' ? (r) => `<div class="karta"><div class="k-znaki"><span>${esc(r.pelna)}</span><span>${esc(r.znaki)}</span></div><div class="k-et">Ostatni commit</div><p>${esc(r.opis)}</p></div>` : null,
      naOtworz: (id) => { if (s.rodzaj === 'jaskinia') idzDo([...stos, { rodzaj: 'rodzina', klucz: id }], 'dol', id); else if (s.rodzaj === 'rodzina') idzDo([...stos, { rodzaj: 'projekt', id }], 'dol', id); },
      tekstOtworz: s.rodzaj === 'projekt' ? null : 'Wejdź', otworzZWnetrza: s.rodzaj !== 'projekt',
      dodatkiMenu: s.rodzaj !== 'rodzina' ? null : (id) => [{ naglowek: 'Przenieś do rodziny' }, ...dane.rodziny.filter((f) => f.klucz !== P.get(id).rod).map((f) => ({ tekst: f.nazwa, akcja: () => {
        P.get(id).rod = f.klucz; przeniesione[id] = f.klucz; pisz('c:rod', przeniesione);
        const sk = poziom.s; poziom.pow.zniszcz(); poziom.kont.remove(); poziom = zbudujPoziom(sk);
        poziom.pow.powiedz('Przeniesione do rodziny ' + f.nazwa + '. Z powrotem: menu na projekcie w tamtym polu');
      } }))],
      naT: (t) => przel.odswiez(t),
      // jeden ruch kółkiem przechodzi najwyżej jeden poziom: nowy ruch to przerwa dłuższa niż 250 ms, a reszta ruchu,
      // który właśnie wszedł głębiej, nie przybliża już nowego pola
      przedKolkiem: () => {
        const teraz = performance.now();
        if (teraz - ostatnieKolko > 250) poczatekRuchu = teraz;
        ostatnieKolko = teraz;
        return przejscie || poczatekRuchu < koniecPrzejscia;
      },
      naZoom: (k, p) => {
        if (przejscie || poczatekRuchu < koniecPrzejscia) return;
        if (k > 2.3 && s.rodzaj !== 'projekt') {
          for (const r of rzeczy) { const q = pow.prostokatNaEkranie(r.id); if (q && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h && q.w > box.clientWidth * 0.5) { pow.naOtworzTeraz(r.id); return; } }
        }
        if (k < 0.5 && stos.length > 1) idzDo(stos.slice(0, -1), 'gora');
      },
    });
    if (s.rodzaj === 'projekt') pow.naOtworzTeraz = () => {};
    else pow.naOtworzTeraz = (id) => { if (s.rodzaj === 'jaskinia') idzDo([...stos, { rodzaj: 'rodzina', klucz: id }], 'dol', id); else idzDo([...stos, { rodzaj: 'projekt', id }], 'dol', id); };
    const q = szukaj.value.trim();
    if (q) pow.soczewka((r) => (r.czlonkowie ? r.czlonkowie.some((id) => pasujeDoSzukania(P.get(id), q)) : pasujeDoSzukania(r, q)));
    return { s, kont, pow, rzeczy };
  }

  function idzDo(nowy, kierunek, skad) {
    if (przejscie) return;
    przejscie = true;
    const stary = poziom;
    // punkt, z którego się wchodzi albo do którego się wraca: środek pola, w które ręka weszła
    let ox = scena.clientWidth / 2, oy = scena.clientHeight / 2;
    if (stary && skad) { const q = stary.pow.prostokatNaEkranie(skad); if (q) { ox = q.x + q.w / 2; oy = q.y + q.h / 2; } }
    stos = nowy;
    rysujOkruchy();
    poziom = zbudujPoziom(stos[stos.length - 1]);
    const n = poziom.kont, ms = 380, ez = 'cubic-bezier(.2,.7,.2,1)';
    n.style.transformOrigin = stary ? `${ox}px ${oy}px` : '50% 50%';
    if (stary) {
      stary.kont.style.transformOrigin = `${ox}px ${oy}px`;
      if (kierunek === 'dol') {
        // stary gaśnie w pierwszej połowie, nowy wschodzi w drugiej: nigdy tekst na tekście (ślepa ręka 17 XII)
        stary.kont.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.9)', opacity: 0, offset: 0.5 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: ms, easing: ez, fill: 'forwards' });
        n.animate([{ transform: 'scale(.42)', opacity: 0 }, { transform: 'scale(.7)', opacity: 0, offset: 0.45 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, easing: ez });
      } else {
        stary.kont.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.6)', opacity: 0, offset: 0.5 }, { transform: 'scale(.42)', opacity: 0 }], { duration: ms, easing: ez, fill: 'forwards' });
        n.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 0, offset: 0.45 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, easing: ez });
      }
      setTimeout(() => { stary.pow.zniszcz(); stary.kont.remove(); przejscie = false; koniecPrzejscia = performance.now(); poziom.pow.el.focus({ preventScroll: true }); }, ms + 20);
    } else { przejscie = false; }
    try { history.replaceState(null, '', '#' + stos.slice(1).map((s) => encodeURIComponent(s.klucz || s.id)).join('/')); } catch { /* nic */ }
  }

  szukaj.addEventListener('input', () => {
    if (!poziom) return;
    const q = szukaj.value.trim();
    poziom.pow.soczewka(q ? (r) => (r.czlonkowie ? r.czlonkowie.some((id) => pasujeDoSzukania(P.get(id), q)) : pasujeDoSzukania(r, q)) : null);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.key === 'Escape' || e.key === 'Backspace') && poziom && !poziom.pow.duza && !poziom.pow.ileWybranych && stos.length > 1) { e.preventDefault(); idzDo(stos.slice(0, -1), 'gora'); }
  });

  // adres: #rodzina albo #rodzina/projekt (żeby odświeżenie zostawiało tam, gdzie był)
  const h = decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean);
  const start = [{ rodzaj: 'jaskinia' }];
  if (h[0] && rodz.has(h[0])) { start.push({ rodzaj: 'rodzina', klucz: h[0] }); if (h[1] && P.has(h[1]) && P.get(h[1]).rod === h[0]) start.push({ rodzaj: 'projekt', id: h[1] }); }
  idzDo(start, 'dol');
  poKrojach(() => { if (!poziom || przejscie) return; const s = poziom.s; poziom.pow.zniszcz(); poziom.kont.remove(); poziom = zbudujPoziom(s); });
})();
