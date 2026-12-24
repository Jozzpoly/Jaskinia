// Ręka w przeglądarce: łącznik zdarzeń DOM z silnikiem ręki (public/reka-silnik.mjs). 6 XII 2026, Opus czatu.
// Status: próba (TYMCZASOWE.md).
// Twarz daje element (płótno, scenę SVG albo kontener kart) i dostaje w `naZmiane` stan do narysowania, raz na klatkę.
// Łącznik nie rysuje i nie zapisuje: zapis aktów do Miejsca robi twarz przez `reka.naAkt(...)`.
// Zasady, których pilnuje (jego słowa z 16 XI 17:39, we wspólnej pamięci agentów):
//   - każdy gest kończy się zawsze: puszczenie, utrata wskaźnika, utrata okna i ruch bez przycisku kończą albo cofają
//     gest, więc nic nie zostaje "w ręce" i nic nie przestaje reagować;
//   - środkowy przycisk przesuwa przestrzeń (bez autoprzewijania przeglądarki), lewy zaznacza i niesie;
//   - Spacja z lewym też przesuwa przestrzeń (jak w Photoshopie), ale tylko nad elementem twarzy;
//   - klawisze ręki działają, gdy uwaga jest na twarzy (wskaźnik nad nią albo fokus w niej), nigdy w polu tekstowym.
// Czego tu nie ma (świadomie): menu pod prawym przyciskiem (to robi twarz).
// Dwa palce (8 XII 2026, wiersz M2 jego 100%): drugi palec na elemencie przerywa gest pierwszego i od tej chwili oba
// przybliżają i przesuwają widok (silnik: szczypStart/szczypRuch/szczypKoniec). Trzeci palec jest pomijany.
// Guzik na płótnie klika (8 XII 2026, Opus czatu; wiersz R6 jego 100%): lewy na guziku, odnośniku albo polu nie bierze
// się od razu za rzecz. Łącznik czeka: puszczenie bez ruchu zostawia klik guzikowi („Zagraj” działa), a dopiero ruch
// dalej niż PROG_GUZIKA (dotyk: PROG_GUZIKA_DOTYK) robi z wciśnięcia zwykłe przeciągnięcie rzeczy, liczone od miejsca
// wciśnięcia. Jego słowa z 8 XII: „nie moge nawet kliknac zagraj na panelu bo strona mysli ze chce zmienic obraz panelu”.
// Środkowy przycisk i Spacja przesuwają przestrzeń zawsze, także nad guzikiem.

export const PROG_GUZIKA = 5, PROG_GUZIKA_DOTYK = 10;
const KLIKALNE = 'button, a[href], input, select, textarea, label, summary, [role="button"], [data-klika]';
// Czy wciśnięcie padło na coś, co samo ma klikać (guzik, odnośnik, pole), wewnątrz elementu twarzy.
export function naKlikalnym(e, element) {
  const t = e && e.target;
  if (!t || typeof t.closest !== 'function') return false;
  const k = t.closest(KLIKALNE);
  return !!k && k !== element && (typeof element.contains !== 'function' || element.contains(k));
}

export function podepnijReke(element, reka, { naZmiane = () => {}, naDwuklik = () => {}, chwyt = null, klawiatura = globalThis.window } = {}) {
  let klatka = 0, poprzedniaKlatka = 0, nad = false, zjedzMenu = false;
  let czeka = null; // wciśnięcie lewym na guziku: { pointerId, x, y, prog, wcisniecie } do pierwszego ruchu za progiem
  const palce = new Map(); // dotyk: pointerId → { x, y } w układzie okna, żeby dwa palce dały środek i odległość
  // element pokazany w skali (Start cofnięty pod pasem układów): punkt wraca do jego własnych pikseli; różnica do 1 px to zaokrąglenie, nie skala
  const skalaEl = (b) => { const W = element.offsetWidth; return W > 0 && b.width > 0 && Math.abs(b.width - W) > 1 ? b.width / W : 1; };
  const lokalnie = (e) => { const b = element.getBoundingClientRect(), s = skalaEl(b); return { sx: (e.clientX - b.left) / s, sy: (e.clientY - b.top) / s }; };
  const mod = (e) => ({ shift: !!e.shiftKey, ctrl: !!(e.ctrlKey || e.metaKey), alt: !!e.altKey });
  const raf = globalThis.requestAnimationFrame || ((f) => setTimeout(() => f(Date.now()), 16));
  const caf = globalThis.cancelAnimationFrame || clearTimeout;
  const pisze = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
  const uwagaTutaj = () => nad || (typeof document !== 'undefined' && element.contains(document.activeElement)) || reka.stan().tryb !== 'spoczynek';

  const petla = (t) => {
    klatka = 0;
    const dt = poprzedniaKlatka ? t - poprzedniaKlatka : 16;
    poprzedniaKlatka = t;
    reka.krok(dt);
    naZmiane(reka.stan());
    if (reka.wLocie()) klatka = raf(petla); else poprzedniaKlatka = 0;
  };
  const zaplanuj = () => { if (!klatka) klatka = raf(petla); };
  const kursor = (p) => { element.style.cursor = reka.kursor(p.sx, p.sy); };

  // Po przeciągnięciu zaczętym na guziku przeglądarka mogłaby jeszcze dać mu klik: zjadam jeden, zaraz po puszczeniu.
  const zjedzKlik = () => {
    if (typeof element.addEventListener !== 'function') return;
    const zjedz = (ev) => { ev.preventDefault?.(); ev.stopPropagation?.(); };
    element.addEventListener('click', zjedz, { capture: true, once: true });
    setTimeout(() => element.removeEventListener?.('click', zjedz, { capture: true }), 400);
  };
  const dwaPalce = () => {
    const [a, b] = [...palce.values()], r = element.getBoundingClientRect(), s = skalaEl(r);
    return { sx: ((a.x + b.x) / 2 - r.left) / s, sy: ((a.y + b.y) / 2 - r.top) / s, d: Math.hypot(a.x - b.x, a.y - b.y) / s };
  };
  const dol = (e) => {
    if (e.pointerType === 'touch') {
      if (e.isPrimary) palce.clear(); // pierwszy palec nowego dotyku: stare wpisy (zgubione puszczenia) nie liczą się
      palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (palce.size === 2) {
        czeka = null;
        try { element.setPointerCapture(e.pointerId); } catch { /* wskaźnik mógł zniknąć */ }
        reka.szczypStart(dwaPalce());
        zaplanuj();
        return;
      }
    }
    if (!e.isPrimary) return; // trzeci palec i dalsze: pomijane
    if (chwytTwarzy(e)) return; // uchwyt twarzy (np. nagłówek rodziny) wziął wciśnięcie: kilka rzeczy naraz
    if (e.button === 1) e.preventDefault(); // bez autoprzewijania środkowym przyciskiem
    const tryb = reka.stan().tryb;
    zjedzMenu = e.button === 2 && tryb === 'chwytG';
    const p = lokalnie(e);
    const wcisniecie = { ...p, przycisk: e.button, dotyk: e.pointerType === 'touch', ...mod(e), t: e.timeStamp };
    if (e.button === 0 && !reka.spacja && tryb === 'spoczynek' && naKlikalnym(e, element)) {
      czeka = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, prog: e.pointerType === 'touch' ? PROG_GUZIKA_DOTYK : PROG_GUZIKA, wcisniecie };
      return; // klik zostaje guzikowi, dopóki ręka się nie ruszy
    }
    czeka = null;
    try { element.setPointerCapture(e.pointerId); } catch { /* wskaźnik mógł zniknąć */ }
    reka.wcisniecie(wcisniecie);
    kursor(p); zaplanuj();
  };
  const ruch = (e) => {
    if (palce.has(e.pointerId)) palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (reka.szczyp) { if (palce.size >= 2) { reka.szczypRuch(dwaPalce()); zaplanuj(); } return; }
    if (!e.isPrimary) return;
    const p = lokalnie(e);
    if (czeka) {
      if (e.pointerId !== czeka.pointerId || !(e.buttons & 1)) { czeka = null; kursor(p); return; }
      if (Math.hypot(e.clientX - czeka.x, e.clientY - czeka.y) <= czeka.prog) return;
      const { wcisniecie } = czeka; czeka = null;
      try { element.setPointerCapture(e.pointerId); } catch { /* wskaźnik mógł zniknąć */ }
      reka.wcisniecie(wcisniecie); // gest zaczyna się tam, gdzie padło wciśnięcie, nie tam, gdzie minął próg
      zjedzKlik();
    }
    reka.ruch({ ...p, przyciski: e.buttons, ...mod(e), t: e.timeStamp });
    kursor(p); zaplanuj();
  };
  const gora = (e) => {
    palce.delete(e.pointerId);
    if (reka.szczyp) { if (palce.size < 2) reka.szczypKoniec(); zaplanuj(); return; } // drugi palec, który został, już nic nie niesie
    if (!e.isPrimary) return;
    const p = lokalnie(e);
    if (czeka) { czeka = null; kursor(p); return; } // puszczenie bez ruchu: klik należy do guzika
    reka.puszczenie({ ...p, przycisk: e.button, ...mod(e), t: e.timeStamp });
    kursor(p); zaplanuj();
  };
  const przerwij = (e) => {
    if (e && palce.delete(e.pointerId) && reka.szczyp && palce.size < 2) reka.szczypKoniec();
    czeka = null; const tryb = reka.stan().tryb; if (tryb !== 'spoczynek' && tryb !== 'chwytG') { reka.anulowanie(); zaplanuj(); } };
  const utrataOkna = () => { reka.spacja = false; if (reka.stan().tryb !== 'spoczynek') { reka.anulowanie(); zaplanuj(); } };
  const kolko = (e) => {
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    reka.kolko({ ...lokalnie(e), dy, ...mod(e) });
    zaplanuj();
  };
  const dwuklik = (e) => { if (naKlikalnym(e, element)) return; const p = lokalnie(e), id = reka.dwuklik(p.sx, p.sy); if (id != null) naDwuklik(id, e); };
  const menu = (e) => { if (zjedzMenu) { e.preventDefault(); zjedzMenu = false; } };
  const klawisz = (e) => {
    if (pisze(e.target) || !uwagaTutaj()) return;
    if (e.code === 'Space') { reka.spacja = true; e.preventDefault(); element.style.cursor = 'grab'; return; }
    const zrobil = reka.klawisz({ klawisz: e.key, ...mod(e), W: element.clientWidth, H: element.clientHeight });
    if (zrobil) { e.preventDefault(); zaplanuj(); }
  };
  const klawiszGora = (e) => { if (e.code === 'Space') { reka.spacja = false; element.style.cursor = ''; } };
  const wejscie = () => { nad = true; }, wyjscie = () => { nad = false; };
  // Uchwyt twarzy (8 XII 2026, wiersz R2 jego 100%): `chwyt(e)` mówi, że wciśnięcie lewym na tym miejscu twarzy (np. na
  // nagłówku rodziny) bierze od razu podane rzeczy. Wtedy łącznik łapie wskaźnik i daje silnikowi chwyt tych rzeczy
  // zamiast trafienia; dalej ruch i puszczenie idą zwykłą drogą. Zwraca null albo pustą listę, gdy to nie uchwyt.
  const chwytTwarzy = (e) => {
    if (typeof chwyt !== 'function' || e.button !== 0 || reka.spacja || reka.stan().tryb !== 'spoczynek') return false;
    const ids = chwyt(e);
    if (!Array.isArray(ids) || !ids.length) return false;
    const p = lokalnie(e);
    if (!reka.chwycRzeczy(ids, { ...p, przycisk: 0, dotyk: e.pointerType === 'touch', ...mod(e), t: e.timeStamp })) return false;
    try { element.setPointerCapture(e.pointerId); } catch { /* wskaźnik mógł zniknąć */ }
    kursor(p); zaplanuj();
    return true;
  };

  element.style.touchAction = 'none';
  // Bez natywnego zaznaczania tekstu i przeciągania przeglądarki na elemencie twarzy: zaznaczony tekst karty chwycony
  // lewym zaczynał przeciąganie przeglądarki, ta słała pointercancel, a gest ręki cofał się w pół ruchu (8 XII 2026,
  // co drugi przebieg sondy po kilku kliknięciach w Warsztacie).
  const zaznaczanie = { userSelect: element.style.userSelect, webkitUserSelect: element.style.webkitUserSelect };
  element.style.userSelect = 'none';
  element.style.webkitUserSelect = 'none';
  const bezPrzeciaganiaPrzegladarki = (e) => e.preventDefault();
  const naElemencie = [['pointerdown', dol], ['pointermove', ruch], ['pointerup', gora], ['pointercancel', przerwij],
    ['lostpointercapture', przerwij], ['dblclick', dwuklik], ['contextmenu', menu], ['pointerenter', wejscie], ['pointerleave', wyjscie],
    ['dragstart', bezPrzeciaganiaPrzegladarki]];
  for (const [n, f] of naElemencie) element.addEventListener(n, f);
  element.addEventListener('wheel', kolko, { passive: false });
  if (klawiatura) { klawiatura.addEventListener('keydown', klawisz); klawiatura.addEventListener('keyup', klawiszGora); klawiatura.addEventListener('blur', utrataOkna); }
  zaplanuj();

  return function odlacz() {
    czeka = null;
    palce.clear();
    reka.szczypKoniec();
    reka.spacja = false;
    reka.anulowanie();
    element.style.cursor = '';
    element.style.userSelect = zaznaczanie.userSelect || '';
    element.style.webkitUserSelect = zaznaczanie.webkitUserSelect || '';
    for (const [n, f] of naElemencie) element.removeEventListener(n, f);
    element.removeEventListener('wheel', kolko);
    if (klawiatura) { klawiatura.removeEventListener('keydown', klawisz); klawiatura.removeEventListener('keyup', klawiszGora); klawiatura.removeEventListener('blur', utrataOkna); }
    if (klatka) { caf(klatka); klatka = 0; }
  };
}
