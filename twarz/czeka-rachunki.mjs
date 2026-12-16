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
  return { id: r.id, od: podpis ? `${podpis} (podpis z pliku)` : kto, ...(podpis ? { podpis, kto } : {}), co: napis(c.co, 20) || 'poloz', rodzaj: napis(c.rodzaj, 40),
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

/* Dokąd poprowadzi „Zagraj” po przyjęciu projektu. Atak na nowy projekt (16 XII 2026): agent mógł podmienić adres gry, a okno
   mówiło tylko „dostanie nową wersję”, więc właściciel przyjmował w ciemno. Adres idzie przez URL, żeby był cały w ASCII
   (host z obcymi literami widać jako xn--…), a host stoi zawsze na początku, także gdy reszta jest długa. */
export function dokadZagraj(p, dom = typeof location === 'object' ? location.origin : '') {
  if (p.rodzaj !== 'projekt/1' || p.co === 'odloz' || p.co === 'cofnij' || typeof p.cechy.zagraj !== 'string' || !p.cechy.zagraj) return '';
  let u; try { u = new URL(p.cechy.zagraj); } catch { return ' „Zagraj” nie zadziała: adres gry jest nieczytelny.'; }
  if (dom && u.origin === dom && /^\/gosc\/[0-9a-f]{64}$/.test(u.pathname)) return ` „Zagraj” uruchomi grę zapisaną w tym domu, w piaskownicy bez sieci (kod ${u.pathname.slice(6, 18)}).`;
  // bez loginu z adresu (https://jaskinia…@obca/): długi login wypychał prawdziwy host za ucięcie (drugi atak, 16 XII 2026)
  const a = u.origin + u.pathname + u.search + u.hash;
  return ` „Zagraj” otworzy ${dom && u.origin === dom ? 'stronę tego domu' : 'stronę spoza Jaskini'}: ${a.length > 200 ? a.slice(0, 200) + `… (adres ma ${a.length} znaków)` : a}`;
}

/* co przyjęcie zmieni, słowami człowieka (on nie jest programistą: surowe dane stoją obok, nie zamiast) */
export function coZmieni(p, obszary = {}, dom = undefined) {
  return coZmieniRzecz(p, obszary) + dokadZagraj(p, dom);
}
function coZmieniRzecz(p, obszary) {
  const r = nazwaRodzaju(p), g = gdzie(p, obszary);
  if (p.rodzaj === 'slowo/1' && !p.rzecz) return `Słowo pojawi się ${g}, podpisane imieniem ${p.od}; zobaczy je każdy, kto widzi ten obszar.`;
  if (p.rodzaj === 'gosc/1' && !p.rzecz) return `Narzędzie pojawi się ${g} i w menu okien („Narzędzia od agentów”); uruchamia się w piaskownicy, bez sieci.`;
  if (p.co === 'odloz') return `Rzecz (${r}) zostanie odłożona ${g}; dom trzyma jej historię i da się ją przywrócić.`;
  if (p.co === 'cofnij') return `Rzecz (${r}) wróci do wcześniejszej wersji; obecna zostaje w historii.`;
  if (p.rzecz) return `Rzecz (${r}) dostanie nową wersję ${g}; poprzednia zostaje w historii i da się do niej wrócić.`;
  return `Nowa rzecz (${r}) pojawi się ${g}.`;
}

/* dlaczego to czeka akurat na niego i co się stanie, jeśli nic nie zrobi (stara lista „Czeka na Ciebie” wymuszała oba) */
// wlasciciel: false, gdy okno czyta gość (sumienie i ręka 10 XII: gość czytał „Czeka na Ciebie”, choć czeka na właściciela)
export const czemuTy = (p, obszary = {}, wlasciciel = true) => `${wlasciciel ? 'Czeka na Ciebie' : 'Czeka na właściciela'}, bo ${gdzie(p, obszary)} agent ${p.od} może tylko proponować, a rozstrzyga właściciel.`;
export const coJesliNic = () => 'Jeśli nic nie zrobisz, w domu nic się nie zmieni: propozycja leży, a agent widzi, że czeka.';

/* pełna treść do wglądu: słowo całe, inny rodzaj jako jego cechy; dłuższe niż granica mówi, że jest ucięte. Krótkie cechy idą
   pierwsze, żeby długi opis nie wypchnął za granicę adresu (atak z 16 XII 2026) */
const krotkieNaprzod = (c) => (c && typeof c === 'object' && !Array.isArray(c) ? Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v, (JSON.stringify(v) || '').length]).sort((a, b) => (a[2] > 300) - (b[2] > 300) || (a[2] > 300 ? a[2] - b[2] : 0)).map(([k, v]) => [k, v])) : c);
export function dane(p, granica = 6000) {
  const pelne = p.rodzaj === 'slowo/1' || p.rodzaj === 'wiadomosc/1' ? String(p.cechy.tresc || '') : JSON.stringify(krotkieNaprzod(p.cechy), null, 1);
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
