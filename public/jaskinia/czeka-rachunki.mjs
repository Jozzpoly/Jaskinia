// Rachunki okna „Czeka na Ciebie” (twarz/jaskinia/55b-czeka.js): czyste funkcje bez DOM i bez sieci, żeby dało się je
// sprawdzić w Node (worker/czeka-rachunki.test.mjs) i żeby agent mógł policzyć dokładnie to, co widzi właściciel.
// 10 XII 2026, Opus Code: druga iteracja okna po przejściu sumienia (Commons rundy/2026-12-10-tydzien-fable/sumienie/
// n2-w1-czeka-na-ciebie.md): prawo do ignorowania bez nagabywania, nazwy zamiast identyfikatorów, zdanie „czemu Ty i co,
// jeśli nic” przy każdej sprawie, czytelne „co to zmieni” zamiast surowych danych.

export const RODZAJE = Object.freeze({
  'slowo/1': 'słowo', 'gosc/1': 'narzędzie', 'projekt/1': 'projekt', 'obszar/1': 'obszar', 'widok/1': 'układ widoku',
  'zestaw/1': 'zestaw ustawień', 'grupa/1': 'grupę', 'kod/1': 'kod', 'wiadomosc/1': 'wiadomość', 'notatka/1': 'notatkę',
});
const CZYN = Object.freeze({ poloz: 'położyć', odloz: 'odłożyć', przywroc: 'przywrócić', cofnij: 'cofnąć do wcześniejszej wersji', kopiuj: 'skopiować' });
const ID = /^[0-9a-z]{26}$/;
const napis = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const obiekt = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

/* jedna czekająca propozycja z odpowiedzi spisu; coś, co nie ma kształtu propozycji, odpada, nigdy nie zgadujemy */
export function propozycjaZ(r) {
  if (!r || r.rodzaj !== 'propozycja/1' || typeof r.id !== 'string' || !ID.test(r.id)) return null;
  const c = obiekt(r.cechy);
  if (c.stan !== 'czeka') return null;
  const tr = obiekt(c.tresc), cechy = obiekt(tr.cechy);
  const podpis = napis(c.podpis, 60);
  const kto = napis(c.od, 60) || '?';
  return { id: r.id, od: podpis || kto, ...(podpis ? { podpis, kto } : {}), co: napis(c.co, 20) || 'poloz', rodzaj: napis(c.rodzaj, 40),
    rzecz: typeof c.rzecz === 'string' && ID.test(c.rzecz) ? c.rzecz : null,
    obszar: 'obszar' in tr ? (typeof tr.obszar === 'string' ? tr.obszar : null) : (typeof r.obszar === 'string' ? r.obszar : null),
    cechy, powod: napis(tr.powod, 400), kiedy: Date.parse(r.utworzono || r.zmieniono) || 0 };
}

export const nazwaRodzaju = (p) => RODZAJE[p.rodzaj] || p.rodzaj || 'rzecz';
const nazwaRzeczy = (p) => napis(p.cechy.nazwa || p.cechy.tytul || p.cechy.temat || p.cechy.imie || p.cechy.tresc || '', 140);

/* co propozycja chce, jednym zdaniem: czynność, rodzaj i nazwa nowej rzeczy albo pierwsze słowa jej treści */
export function coChce(p) {
  const r = nazwaRodzaju(p), n = nazwaRzeczy(p);
  if (p.rzecz) return `${CZYN[p.co] || p.co} (${r})` + (n ? `: „${n}”` : '');
  return `dołożyć ${r}` + (n ? `: „${n}”` : '');
}

/* gdzie, słowami: obszar null to główny obszar domu; inne z mapy {id: {nazwa}} przeczytanej spisem obszarów */
export function gdzie(p, obszary = {}) {
  if (p.obszar == null) return 'w głównym obszarze domu';
  const o = obszary[p.obszar];
  return o && o.nazwa ? `w obszarze „${napis(o.nazwa, 60)}”` : 'w obszarze, którego nazwy nie znam';
}

/* co przyjęcie zmieni, słowami człowieka (on nie jest programistą: surowe dane stoją obok, nie zamiast) */
export function coZmieni(p, obszary = {}) {
  const r = nazwaRodzaju(p), g = gdzie(p, obszary);
  if (p.rodzaj === 'slowo/1' && !p.rzecz) return `Słowo pojawi się ${g}, podpisane imieniem ${p.od}; zobaczy je każdy, kto widzi ten obszar.`;
  if (p.rodzaj === 'gosc/1' && !p.rzecz) return `Narzędzie pojawi się ${g} i w menu okien („Narzędzia od agentów”); uruchamia się w piaskownicy, bez sieci.`;
  if (p.co === 'odloz') return `Rzecz (${r}) zostanie odłożona ${g}; dom trzyma jej historię i da się ją przywrócić.`;
  if (p.co === 'cofnij') return `Rzecz (${r}) wróci do wcześniejszej wersji; obecna zostaje w historii.`;
  if (p.rodzaj === 'projekt/1' && p.rzecz && typeof p.cechy.zagraj === 'string' && p.cechy.zagraj.trim()) {
    return `Projekt dostanie adres do grania (${napis(p.cechy.zagraj, 160)}) ${g}; pojawi się przycisk „Zagraj”, a poprzednia wersja zostaje w historii.`;
  }
  if (p.rzecz) return `Rzecz (${r}) dostanie nową wersję ${g}; poprzednia zostaje w historii i da się do niej wrócić.`;
  return `Nowa rzecz (${r}) pojawi się ${g}.`;
}

/* dlaczego to czeka akurat na niego i co się stanie, jeśli nic nie zrobi (stara lista „Czeka na Ciebie” wymuszała oba) */
// wlasciciel: false, gdy okno czyta gość (sumienie i ręka 10 XII: gość czytał „Czeka na Ciebie”, choć czeka na właściciela)
export const czemuTy = (p, obszary = {}, wlasciciel = true) => `${wlasciciel ? 'Czeka na Ciebie' : 'Czeka na właściciela'}, bo ${gdzie(p, obszary)} agent ${p.od} może tylko proponować, a rozstrzyga właściciel.`;
export const coJesliNic = () => 'Jeśli nic nie zrobisz, w domu nic się nie zmieni: propozycja leży, a agent widzi, że czeka.';

/* pełna treść do wglądu: słowo całe, inny rodzaj jako jego cechy; dłuższe niż granica mówi, że jest ucięte */
export function dane(p, granica = 6000) {
  const pelne = p.rodzaj === 'slowo/1' || p.rodzaj === 'wiadomosc/1' ? String(p.cechy.tresc || '') : JSON.stringify(p.cechy, null, 1);
  return pelne.length > granica ? { tekst: pelne.slice(0, granica), uciete: true, znakow: pelne.length } : { tekst: pelne, uciete: false, znakow: pelne.length };
}

/* prawo do ignorowania (jego 15 XI: na część spraw nie musi odpowiadać wcale, albo zignoruje je na tygodnie): odłożone
   przez niego nie liczą się w pasku i stoją osobno; `pozniej` to zbiór identyfikatorów (z kilku okien naraz) */
export function podziel(lista, pozniej = new Set()) {
  const teraz = [], odlozone = [];
  for (const p of lista || []) (pozniej.has(p.id) ? odlozone : teraz).push(p);
  return { teraz, odlozone };
}
export const ileWPasku = (lista, pozniej) => podziel(lista, pozniej).teraz.length;
