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
    cechy, powod: napis(tr.powod, 400), kiedy: Date.parse(r.utworzono || r.zmieniono) || 0,
    wersja: Number.isSafeInteger(c.wersja) ? c.wersja : null };
}

/* Różnica wobec DZISIEJSZEGO stanu rzeczy (17 XII 2026, Opus Code; cios Neona i Muse w osądzie fundamentu Fable): do dziś
   okno pokazywało całe dane propozycji, a nie to, co „Przyjmij” zmieni w rzeczy, która leży w domu teraz. `dzis` to
   odczyt rzeczy z domu ({wersja, cechy, odlozone}). Pole po polu: co jest dziś i co będzie; zniknie, gdy propozycja go nie
   ma. `zmieniona`: od chwili propozycji ktoś zmienił rzecz, więc dom przy „Przyjmij” odmówi i trzeba poprosić o nową. */
const pokaz = (v, n = 160) => { if (v === undefined) return '—'; const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > n ? s.slice(0, n) + '…' : s; };
export function roznica(p, dzis) {
  if (!p || !p.rzecz || p.co !== 'poloz' || !dzis || typeof dzis !== 'object') return null;
  const teraz = obiekt(dzis.cechy), bedzie = obiekt(p.cechy);
  const pola = [...new Set([...Object.keys(teraz), ...Object.keys(bedzie)])].sort()
    .filter((k) => Object.hasOwn(teraz, k) !== Object.hasOwn(bedzie, k) || JSON.stringify(teraz[k]) !== JSON.stringify(bedzie[k]))
    .map((k) => ({ pole: k, dzis: Object.hasOwn(teraz, k) ? teraz[k] : undefined, bedzie: Object.hasOwn(bedzie, k) ? bedzie[k] : undefined }));
  return { pola, zmieniona: Number.isSafeInteger(dzis.wersja) && p.wersja !== null && dzis.wersja !== p.wersja, odlozona: dzis.odlozone === true };
}
export function roznicaSlowami(r) {
  if (!r) return [];
  const w = [];
  if (r.zmieniona) w.push('Od chwili propozycji ktoś zmienił tę rzecz: dom odmówi przyjęcia, żeby nie cofnąć nowszej pracy. Odrzuć albo poproś agenta o nową.');
  if (r.odlozona) w.push('Ta rzecz jest dziś odłożona.');
  if (!r.pola.length) w.push('Wobec dzisiejszego stanu nic się nie zmieni.');
  for (const x of r.pola) w.push(x.bedzie === undefined ? `${x.pole}: zniknie (dziś ${pokaz(x.dzis)})` : x.dzis === undefined ? `${x.pole}: dojdzie ${pokaz(x.bedzie)}` : `${x.pole}: dziś ${pokaz(x.dzis)} → będzie ${pokaz(x.bedzie)}`);
  return w;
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
  if (p.rodzaj === 'gosc/1' && !p.rzecz) return `Narzędzie pojawi się ${g} i w menu okien, pod „Tworzeniem”; uruchamia się w piaskownicy, bez sieci.`;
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

/* Prośby (prosba/1), 17 XII 2026, Opus czatu, na słowo Fable: dom miał ten rodzaj od początku, a okno czytało tylko
   propozycje, więc prośby agentów leżały w pliku public/do-obejrzenia/czeka.json, który wchodził wydaniem i którego nowa
   twarz nie czytała wcale. Prośba ze spisu: tylko czekająca; pola czemu Ty / co, jeśli nic / jak / gdzie to zobaczysz
   są te same, które plik miał od 15 XI (jego potrzeba 54b: prośba ma adres, nie wątek). */
export function prosbaZ(r) {
  if (!r || r.rodzaj !== 'prosba/1' || typeof r.id !== 'string' || !ID.test(r.id)) return null;
  const c = obiekt(r.cechy);
  if (c.stan !== 'czeka') return null;
  const tresc = napis(c.tresc, 400);
  if (!tresc) return null;
  return {
    id: r.id, prosba: true, tresc, od: napis(r.utworzyl, 60) || '?', kiedy: Date.parse(r.utworzono || r.zmieniono) || 0,
    pilne: c.tryb === 'budzi', dlaczego: napis(c.dlaczego_ty, 800), jesliNic: napis(c.jesli_nic, 600), jak: napis(c.jak, 800),
    adres: adresProsby(c.adres), dotyczy: Array.isArray(c.dotyczy) ? c.dotyczy.filter((x) => typeof x === 'string' && ID.test(x)) : [],
    wersja: Number.isInteger(r.wersja) ? r.wersja : null, obszar: typeof r.obszar === 'string' ? r.obszar : null, cechy: c,
  };
}
/* gdzie to zobaczy: ścieżka w tym domu albo https na jego własne strony (ta Jaskinia i jej podglądy, jego strony GitHub
   Pages, jego repozytoria na GitHubie), bez danych logowania w adresie; nic innego nie staje się guzikiem „Otwórz”. Druga
   linia 17 XII pokazała, że bez tej granicy agent mógł dać mu „Otwórz” na obcą stronę udającą Jaskinię
   (https://jaskinia.jozzpoly.workers.dev@obcy…). Bliźniak dla plików: tools/sito-jawnosci.mjs, adresDozwolony. Jedna różnica:
   tamto sito przepuszcza tylko publiczne repozytoria (REPO_JAWNE), a twarz ich listy nie zna. Nazwa prywatnego repozytorium
   w adresie prośby wycieka już w domu, który czytać może każdy, a nie dopiero w guziku; pilnuje tego piszący prośbę agent. */
const HOSTY_JEGO = /^(?:[a-z0-9-]+-)?jaskinia\.jozzpoly\.workers\.dev$|^jozzpoly\.github\.io$/;
export function adresProsby(a) {
  if (typeof a !== 'string') return null;
  const s = a.trim();
  // ścieżka zostaje ścieżką tylko wtedy, gdy przeglądarka rozwiąże ją w tym samym domu: „/\\obcy” to dla niej //obcy
  if (/^\/(?!\/)[^\s\\]*$/.test(s)) { try { return new URL(s, 'https://dom.invalid/').host === 'dom.invalid' ? s : null; } catch { return null; } }
  if (!/^https:\/\/[^\s\\]+$/i.test(s)) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    if (HOSTY_JEGO.test(u.hostname)) return u.href;
    if (u.hostname === 'github.com' && u.pathname.split('/')[1] === 'Jozzpoly') return u.href;
    return null;
  } catch { return null; }
}
/* gdzie prowadzi guzik, gdy nie do tego domu: nazwa strony obok słowa „Otwórz” */
export const hostObcy = (adres, dom) => { try { const u = new URL(adres, dom); return u.origin === new URL(dom).origin ? '' : u.hostname; } catch { return ''; } };
/* „Załatwione” to łatka na tej samej rzeczy (pole zmiany, od 17 XII): tylko stan zalatwiona i jego odpowiedź, jeśli coś
   napisał. Dom nakłada ją na stan z chwili zapisu, więc nie odsyła z powrotem cech, które twarz akurat przeczytała
   (całe cechy z odczytu nadpisałyby pole, którego twarz nie zna albo które agent właśnie poprawił) */
export function zalatwiona(p, odpowiedz = '') {
  const o = typeof odpowiedz === 'string' ? odpowiedz.trim().slice(0, 2000) : '';
  return { stan: 'zalatwiona', ...(o ? { odpowiedz: o } : {}) };
}
