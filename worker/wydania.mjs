// Wydania narzędzi z repozytorium (16 XII 2026, pomocnik Opusa Code). Status: próba (TYMCZASOWE.md).
//
// Po co. Jozz 16 XII 17:01, w Jaskini: agenci mają „równe prawo poprawiać same kody”. Do tego dnia agent bez klucza do domu mógł
// poprawić plik narzędzia w repozytorium i go scalić, a w domu dalej działała stara wersja, dopóki ktoś z kluczem nie wgrał pliku
// ręcznie: poprawiony Edytor mapy i Bryła czekały tak od popołudnia. Teraz scalony plik sam staje się nową wersją narzędzia.
//
// Jak. Spis public/narzedzia/wydania.json mówi, które narzędzie domu (rzecz gosc/1) bierze kod z którego pliku i od jakiego kodu
// ta linia się zaczęła (od). Po każdym wdrożeniu dom raz czyta spis i pliki ze swojego wdrożenia (env.ASSETS), a kod, który się
// zmienił, kładzie zwykłą drogą: srod.kod, potem srod.ruch ręką obserwatora. Prawa, propozycje, historia i cofanie są te same co
// przy każdej zmianie. Rusza tylko z alarmu (miejsce-do.mjs), więc nikt, kto wchodzi, na to nie czeka.
//
// Nowe narzędzie (25 XII 2026). Do tego dnia wpis chciał rzeczy, która już w domu leży, więc każde nowe narzędzie czekało na kogoś
// z kluczem. Wpis z polem nowe (krótki stały klucz, np. outliner) zamiast rzecz i od każe domowi założyć narzędzie raz: tą samą drogą
// i ręką, w obszarze, w którym leżą pozostałe. Potem to zwykłe narzędzie ze spisu. Dom poznaje je po własnym dzienniku (zalozone),
// a op zakładania jest stały, więc drugie nie powstaje ani po ponowionym alarmie, ani po awarii, ani po przeprowadzce.
//
// Czego ta droga nie robi (poznaje to po historii narzędzia w domu, więc przeprowadzka domu tego nie gubi; reguła przy wydajJedno):
//   - nie nadpisuje wersji, której linia nie zna, a która stoi po jej ostatniej wersji (cudza);
//   - nie idzie dalej po cofnięciu ręką właściciela ani po cofnięciu całego domu maszyną czasu, dopóki wpis w spisie nie powie,
//     że o tym wie (cofniete); cofnięcie przez agenta zdejmuje tylko tę jedną wersję;
//   - nie wyciąga narzędzia odłożonego: nowa wersja wchodzi do niego, a ono zostaje odłożone (tak samo jak przy zmianie ręką);
//   - nie przemianowuje narzędzia przy każdej poprawce: nazwę i opis ze spisu kładzie tylko wtedy, gdy zmieniły się w spisie;
//   - nie robi bliźniaka: gdy w domu leży już narzędzie o nazwie z nowego wpisu, mówi, że trzeba zwykłego wpisu z rzecz i od;
//   - złego pliku (nie ma go, jest pusty, za duży, nie w UTF-8) nie próbuje w kółko: znowu za godzinę albo po następnym wdrożeniu.
// Co weszło, co nie i dlaczego, stoi w jednym wpisie meta i w opisie domu (stanWydan): agent widzi to bez dostępu do dzienników.
import { OBSERWATOR } from './obserwator.mjs';
import { ODPOWIEDZI_DO, podpisAgenta } from './rozmowa.mjs';
import { punkty } from './czas.mjs';

export const ADRES_SPISU = '/narzedzia/wydania.json';
// „pochodne:”: nie idzie do wywozu (miejsce.mjs), bo po przeprowadzce to samo mówi historia narzędzi
export const KLUCZ_WYDAN = 'pochodne:wydania';
const KATALOG = '/narzedzia/';
const PLIK = /^[a-z0-9][a-z0-9-]{0,59}\/[a-z0-9][a-z0-9._-]{0,59}\.html$/;
const ID = /^[0-9a-z]{26}$/, KOD = /^[0-9a-f]{64}$/, NOWE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const NAJWIECEJ_WPISOW = 60;
const WERSJI_WSTECZ = 200;
const CZEKAJ_MS = 15000;
const DOBA_MS = 24 * 60 * 60 * 1000;
// Rozstrzygnięte na dobre, dopóki plik się nie zmieni: następne wdrożenie nie pyta o nie bazy.
const ROZSTRZYGNIETE = ['weszla', 'stoi', 'zdjeta', 'propozycja'];

const iso = (ms) => new Date(ms).toISOString();
const chwila = (kiedy) => String(kiedy).slice(0, 16).replace('T', ' ') + ' UTC';
const napis = (x, ile) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, ile) : '');
const zCzasem = (obietnica) => {
  let zegar;
  const koniec = new Promise((_, nie) => { zegar = setTimeout(() => nie(new Error(`brak odpowiedzi przez ${CZEKAJ_MS / 1000} s`)), CZEKAJ_MS); });
  return Promise.race([obietnica, koniec]).finally(() => clearTimeout(zegar));
};

// Spis z tekstu pliku: { narzedzia, odrzucone } albo { blad }. Zły wpis odpada sam, z powodem, i nie zabiera ze sobą reszty.
// Kształt prac idzie razem z kodem: nowa wersja narzędzia może umieć otworzyć więcej (format, czyta na karcie gosc/1)
const FORMAT = /^[a-z0-9][a-z0-9-]{0,48}\/\d{1,3}$/;
const ksztaltPrac = (w) => { const czyta = (Array.isArray(w.czyta) ? w.czyta : []).filter((x) => FORMAT.test(x)).slice(0, 20); return { ...(FORMAT.test(w.format || '') ? { format: w.format } : {}), ...(czyta.length ? { czyta } : {}) }; };
// Okno, którym narzędzie staje w Jaskini (cecha okno na karcie gosc/1): tylko pola, które zna twarz.
const oknoWpisu = (o) => (o && typeof o === 'object' && napis(o.nazwa, 40) ? { nazwa: napis(o.nazwa, 40), ...Object.fromEntries([['opis', 160], ['grupa', 20], ['znak', 600]].map(([k, ile]) => [k, napis(o[k], ile)]).filter(([, x]) => x)), ...(o.zaznaczony === true ? { zaznaczony: true } : {}) } : null);
// Karta, z jaką powstaje narzędzie ze spisu; kod dochodzi osobno. Jedna dla tego domu (wpis nowe) i dla domu u siebie (każdy wpis).
// Narzędzie z oknem mówi umową okno/3 (czyta i pisze pod własnym imieniem, nigdy więcej niż ten, kto je otworzył), reszta tylko czyta.
export function kartaNarzedzia(w) {
  const okno = oknoWpisu(w.okno);
  return { nazwa: napis(w.nazwa_w_domu, 80) || napis(w.nazwa, 80), opis: napis(w.opis_w_domu, 300) || napis(w.opis, 300), umowa: okno ? 'okno/3' : 'okno/2', ...ksztaltPrac(w), ...(okno ? { okno } : {}) };
}
const wadaNowego = (w) => (typeof w.nowe !== 'string' || !NOWE.test(w.nowe) ? 'nowe: krótki stały klucz z małych liter, cyfr i kresek, np. outliner'
  : w.rzecz !== undefined || w.od !== undefined ? 'nowe albo rzecz i od, nie jedno i drugie: nowe mówi, że narzędzia w domu jeszcze nie ma'
    : ['nazwa', 'opis', 'kto', 'co'].filter((k) => !napis(w[k], 10)).map((k) => k + ': bez tego nowe narzędzie nie powstanie')[0] || (w.okno !== undefined && !oknoWpisu(w.okno) ? 'okno: potrzebuje nazwy' : null));
export function czytajSpis(tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch (e) { return { blad: 'spis wydań nie jest poprawnym JSON-em: ' + String((e && e.message) || e).slice(0, 120) }; }
  if (!d || !Array.isArray(d.narzedzia)) return { blad: 'spis wydań nie ma listy narzedzia' };
  const narzedzia = [], odrzucone = [], byly = new Set(), noweZ = new Set();
  for (const x of d.narzedzia.slice(0, NAJWIECEJ_WPISOW)) {
    const w = x && typeof x === 'object' ? x : {};
    const nowe = w.nowe !== undefined, klucz = nowe ? 'nowe:' + w.nowe : w.rzecz, wadaKlucza = nowe ? wadaNowego(w) : ID.test(w.rzecz || '') ? null : 'rzecz: identyfikator narzędzia w domu (26 znaków)';
    const czemu = wadaKlucza ? wadaKlucza
      : byly.has(klucz) ? 'to narzędzie stoi już w spisie wyżej'
        : !PLIK.test(w.plik || '') ? 'plik: ścieżka od public/narzedzia/, np. edytor-mapy/guest.html'
          : nowe && noweZ.has(w.plik) ? 'plik: z tego samego pliku zakłada już narzędzie inny wpis z nowe'
          : !nowe && !KOD.test(w.od || '') ? 'od: kod, od którego zaczęła się ta linia (64 znaki z cechy kod narzędzia w domu)' : null;
    if (czemu) { odrzucone.push({ nazwa: napis(w.nazwa, 60) || napis(w.plik, 60) || 'wpis bez nazwy', czemu }); continue; }
    byly.add(klucz); if (nowe) noweZ.add(w.plik);
    // cofniete: wersje, które właściciel cofnął, a ta linia o tym wie (co najmniej 12 pierwszych znaków kodu); te nigdy same nie wracają
    const cofniete = (Array.isArray(w.cofniete) ? w.cofniete : []).filter((x) => typeof x === 'string' && /^[0-9a-f]{12,64}$/.test(x)).slice(0, 50).map((x) => x.slice(0, 12));
    narzedzia.push({ ...(nowe ? { nowe: w.nowe, karta: kartaNarzedzia(w) } : { rzecz: w.rzecz, od: w.od }), plik: w.plik, co: napis(w.co, 1000), kto: napis(w.kto, 40), wSpisie: napis(w.nazwa, 80), nazwa: napis(w.nazwa_w_domu, 80), opis: napis(w.opis_w_domu, 300), cofniete, ksztalt: ksztaltPrac(w) });
  }
  if (d.narzedzia.length > NAJWIECEJ_WPISOW) odrzucone.push({ nazwa: `${d.narzedzia.length - NAJWIECEJ_WPISOW} dalszych`, czemu: `dom czyta najwyżej ${NAJWIECEJ_WPISOW} wpisów` });
  return { narzedzia, odrzucone };
}

// Plik z wdrożenia, na którym działa ten dom. Cloudflare skraca adresy stron: guest.html odpowiada 307 na …/guest (tak mówi żywy
// adres), a wiązanie ASSETS na workerd idzie za tym samo i oddaje 200. Nie zakładamy żadnego z tych dwóch: za przekierowaniem w tej
// samej domenie idziemy sami, najwyżej dwa razy, a poza nią nigdy. Tekst dekodujemy ściśle, tak jak drzwi /api/srodowisko/kod, więc
// ten sam plik ma ten sam kod.
async function pobierz(assets, sciezka) {
  try {
    let adres = new URL(sciezka, 'https://dom'), o = null;
    for (let krok = 0; ; krok++) {
      o = await zCzasem(assets.fetch(new Request(adres)));
      const dokad = [301, 302, 303, 307, 308].includes(o.status) ? o.headers.get('location') : null;
      if (!dokad) break;
      const nowy = new URL(dokad, adres);
      if (krok >= 2 || nowy.origin !== adres.origin) return { blad: krok >= 2 ? 'przekierowuje w kółko' : 'przekierowuje poza dom' };
      adres = nowy;
    }
    if (o.status !== 200) return { blad: o.status === 404 ? 'nie ma go we wdrożeniu' : `wdrożenie odpowiedziało ${o.status}` };
    const bajty = await zCzasem(o.arrayBuffer());
    let tekst;
    try { tekst = new TextDecoder('utf-8', { fatal: true }).decode(bajty); } catch { return { blad: 'nie jest w UTF-8' }; }
    return tekst.trim() ? { tekst } : { blad: 'jest pusty' };
  } catch (e) { return { blad: 'nie dał się przeczytać: ' + String((e && e.message) || e).slice(0, 120) }; }
}

// Kod pliku liczy ta sama funkcja, która liczy identyfikator zapisu, więc porównujemy dokładnie to, co dom by zapisał.
async function wersjaPliku(s, assets, plik) {
  const p = await pobierz(assets, KATALOG + plik);
  if (p.blad) return { blad: 'plik ' + p.blad };
  const z = await s.r.przygotujZapis({ rodzaj: 'kod/1', tresc: p.tekst });
  return z.ok ? { kod: z.id, tekst: p.tekst } : { blad: 'dom nie przyjmie pliku: ' + z.blad };
}

// Historia narzędzia jako ciąg kodów, od najstarszej wersji: kto ją położył, jaki kod niosła i kiedy.
const historiaKodu = (s, id) => s.q(`SELECT a.kto, a.kiedy, json_extract(z.tresc, '$.cechy.kod') AS kod FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.co = 'przesun' ORDER BY a.nr DESC LIMIT ?`, 'rzecz:' + id, WERSJI_WSTECZ).reverse();

// Co ta droga już z tym narzędziem zrobiła: skrót kodu -> czy weszła wprost, czy stanęła jako propozycja. Op niesie rzecz, kod
// i wersję, z której wychodziliśmy: ponowiony ruch niczego nie dubluje, a powrót do dawnej treści nie trafia w stary op.
const skrotKodu = (kod) => String(kod || '').slice(0, 40);
const opWydania = (rz, kod) => `wyd-${rz.id}-${skrotKodu(kod)}-${rz.wersja}`;
function wydane(s, id) {
  const m = new Map(), poczatek = `wyd-${id}-`;
  for (const a of s.q(`SELECT op, glowa FROM akty WHERE kto = ? AND op >= ? AND op < ? AND co = 'przesun'`, OBSERWATOR, poczatek, `wyd-${id}.`)) m.set(a.op.slice(poczatek.length, poczatek.length + 40), a.glowa === 'rzecz:' + id ? 'weszla' : 'propozycja');
  return m;
}

// Propozycje tej drogi przy tym narzędziu, które niosą ten kod (najnowsza pierwsza): rozstrzyga je sama propozycja, nie pamięć.
const propozycjaKodu = (s, id, kod) => s.spis({ rodzaj: 'propozycja/1', gdzie: { od: OBSERWATOR, rzecz: id }, odlozone: 'razem', limit: 100 })
  .filter((p) => p.cechy.tresc && p.cechy.tresc.cechy && p.cechy.tresc.cechy.kod === kod).sort((a, b) => b.wersja - a.wersja)[0] || null;
const ZNOWU = '; następna próba za godzinę albo po następnym wdrożeniu';
const polacz = (kod, nowe = null) => `połącz ją z plikiem (jej kod: /gosc/${kod}?surowy=1) i ${nowe ? `zamień w jego wpisie nowe na rzecz: ${nowe} i od: ${kod}` : `wpisz w spisie od: ${kod}`}`;
const krotko = (kod) => String(kod || '').slice(0, 12);
// Wersje, o których linia w spisie mówi, że właściciel je cofnął i ona to wie (pole cofniete): nie wchodzą i nie zatrzymują.
const wie = (w, kod) => !!kod && (w.cofniete || []).some((p) => String(kod).startsWith(p));
const zatrzymanie = (z) => `${z.kto} ${z.jak === 'maszyna' ? `cofnął cały dom maszyną czasu (${chwila(z.kiedy)})` : `cofnął wersję ${krotko(z.kod)} (${chwila(z.kiedy)})`}, więc następne wersje z repozytorium same nie wchodzą: jego cofnięcie waży więcej niż następny commit. Linia rusza dalej, gdy jej wpis w spisie powie, że o tym wie: "cofniete": ["${krotko(z.kod)}"] (ta wersja już nigdy sama nie wróci)`;

// Podpis autora zmiany przy słowie o nowej wersji: sam ASCII i nigdy podobny do właściciela ani domu (ta sama zasada co w rozmowie).
const podpis = (kto, wlasciciel) => (/^[A-Za-z0-9 ._-]{2,40}$/.test(kto) && podpisAgenta(kto, wlasciciel) ? kto : null);

// Co wiemy o narzędziu po tym wdrożeniu: stan, kod pliku i powód, a z poprzednich to, co ma przetrwać: ostatni kod, który stał i tu,
// i w repozytorium (ktoś z kluczem wgrał plik sam; następna wersja pliku go zna), ostatnie powiedziane zdanie, nazwa i opis położone
// ze spisu (tylko ich zmiana w spisie kładzie je znowu: nazwy nadanej ręką następna poprawka pliku nie zdejmuje) i zatrzymanie linii.
const wpis = (plik, bylo, teraz) => (stan, czemu = null, reszta = {}) => {
  const znany = stan === 'stoi' ? plik.kod : bylo && bylo.znany;
  const zostaje = Object.fromEntries(['co', 'nazwa', 'opis', 'zatrzymal'].filter((k) => bylo && bylo[k] !== undefined).map((k) => [k, bylo[k]]));
  return { stan, ...(plik.kod ? { kod: plik.kod } : {}), kiedy: iso(teraz), ...(czemu ? { czemu } : {}), ...(znany ? { znany } : {}), ...zostaje, ...reszta };
};

// Czy to, co wiemy, wystarcza bez pytania bazy: ten sam plik, rozstrzygnięty na dobre. Propozycję tej drogi rozstrzyga ona sama, nie
// pamięć (odrzucona nie wisi jako „czeka na przyjęcie”).
function rozstrzygniete(s, rzecz, plik, bylo) {
  if (!plik.kod || !bylo || bylo.kod !== plik.kod) return false;
  if (bylo.stan !== 'propozycja' || !bylo.propozycja) return ROZSTRZYGNIETE.includes(bylo.stan);
  const p = s.rzecz(bylo.propozycja), rz = s.rzecz(rzecz);
  return !!p && p.cechy.stan === 'czeka' && (!rz || p.cechy.wersja === rz.wersja);
}
// Czy ręka właściciela trzyma tę linię: cofnął wersję albo cały dom, a wpis w spisie jeszcze nie mówi, że o tym wie (cofniete).
function trzyma(s, w, F, bylo, wynik, odtworzenia) {
  // Maszyna czasu: wersja pliku, którą zastaje pierwsze sprawdzenie po cofnięciu domu, to najpewniej ta, przed którą uciekał.
  // Ślad czytamy dopiero tutaj, gdy plik różni się od tego, co stoi: zwykłe wdrożenie go nie płaci.
  const odtworzenie = odtworzenia();
  const zatrzymal = odtworzenie ? { kod: F, kto: odtworzenie.kto || s.wlasciciel, kiedy: odtworzenie.kiedy, jak: 'maszyna' } : (bylo && bylo.zatrzymal) || null;
  if (zatrzymal && !wie(w, zatrzymal.kod)) return wynik('zatrzymana', zatrzymanie(zatrzymal), { zatrzymal });
  if (wie(w, F)) return wynik('zdjeta', 'ta wersja pliku stoi w spisie jako cofnięta (cofniete), więc dom jej nie kładzie', { zatrzymal: undefined });
  return null;
}

// Jedno narzędzie ze spisu. `plik`: jego kod z wdrożenia; `bylo`: co wiedzieliśmy o nim po poprzednim wdrożeniu; `odtworzenie`:
// ślad maszyny czasu nowszy niż ostatnie sprawdzenie (null, gdy go nie ma).
//
// Reguła (17 XII 2026, po niezależnym ataku; wersja z 16 XII przegrywała z ręką w siedmiu miejscach):
//   - ręka właściciela po ostatniej wersji tej linii, która przywraca wersję znaną (cofnięcie), albo cofnięcie całego domu maszyną
//     czasu ZATRZYMUJE linię, dopóki wpis w spisie nie powie, że o tym wie (cofniete); do 17 XII następny commit zrobiony na wersji,
//     którą cofnął, wnosił ją z powrotem, a cofnięcie domu przegrywało z pierwszym budzikiem;
//   - wersja, której linia nie zna, a która stoi po jej ostatniej wersji, blokuje plik (cudza), ile razy by ją kładziono;
//   - cofnięcie przez agenta zdejmuje tylko tę jedną wersję; następna wchodzi;
//   - ręka sprzed ostatniej wersji tej linii już się nie liczy: linia poszła dalej, więc wycofanie commita w repozytorium działa.
async function wydajJedno(m, w, plik, bylo, wynik, odtworzenia) {
  const s = m.srod, slad = ('wydanie z repo: ' + w.plik).slice(0, 80), wl = s.wlasciciel;
  if (rozstrzygniete(s, w.rzecz, plik, bylo)) return bylo;
  for (let proba = 1; ; proba++) {
    const rz = s.rzecz(w.rzecz);
    if (!rz) return wynik('nie-ma', 'w tym domu nie ma takiej rzeczy (literówka w rzecz albo inny dom)');
    if (rz.rodzaj !== 'gosc/1' || typeof rz.cechy.kod !== 'string') return wynik('inna-rzecz', 'ta rzecz nie jest narzędziem z kodem w domu (gosc/1 z cechą kod)');
    if (plik.blad) return wynik('plik', plik.blad + ZNOWU);
    const C = rz.cechy.kod, F = plik.kod;
    if (C === F) return wynik('stoi', null, w.co ? { co: w.co } : {});
    const stop = trzyma(s, w, F, bylo, wynik, odtworzenia);
    if (stop) return stop;
    const h = historiaKodu(s, rz.id), tedy = wydane(s, rz.id);
    if (tedy.get(skrotKodu(F)) === 'propozycja') {
      const p = propozycjaKodu(s, rz.id, F);
      // narzędzie zmieniło się od propozycji (ktoś je przemianował): starej nie da się przyjąć (409), więc stawiamy ją od nowa
      if (p && p.cechy.stan === 'czeka' && p.cechy.wersja !== rz.wersja) await s.ruch(OBSERWATOR, { op: 'wyd-wycofaj-' + p.id + '-' + rz.wersja, co: 'odrzuc', propozycja: p.id, powod: 'narzędzie zmieniło się od tej propozycji: stoi nowa, na jego dzisiejszej wersji' }, { slad });
      else if (!p || p.cechy.stan === 'czeka') return wynik('propozycja', 'ta wersja jest zaproponowana i czeka na przyjęcie', p ? { propozycja: p.id } : {});
      if (p.cechy.stan === 'odrzucona') return wynik('zdjeta', `tę wersję zaproponowaliśmy, a ${p.zmienil} ją odrzucił (${chwila(p.zmieniono)}); wejdzie następna wersja pliku`);
    }
    const zna = (kod) => !!kod && (kod === w.od || (!!bylo && kod === bylo.znany) || tedy.has(skrotKodu(kod)));
    // wersje tej linii: położone przez nią albo jej propozycja przyjęta ręką (pierwszy raz, a nie powrót do niej)
    const swoja = (i) => h[i].kto === OBSERWATOR || (tedy.get(skrotKodu(h[i].kod)) === 'propozycja' && h.findIndex((v) => v.kod === h[i].kod) === i);
    let ost = -1;
    for (let i = h.length - 1; i >= 0; i--) if (swoja(i)) { ost = i; break; }
    let reka = null; // ostatnia ręka, która po wersji tej linii zmieniła kod
    for (let i = Math.max(ost, 0) + (ost >= 0 ? 1 : 0); i < h.length; i++) if (i > 0 && h[i].kod !== h[i - 1].kod) reka = h[i];
    // wersje sprzed początku tej linii (do pierwszego wystąpienia od) to dawne wersje, nie cudze: powrót do nich jest cofnięciem
    const start = h.findIndex((v) => v.kod === w.od), dawna = (kod) => start >= 0 && h.slice(0, start + 1).some((v) => v.kod === kod);
    if (!zna(C) && !dawna(C)) return wynik('cudza', `w domu stoi nowsza wersja, której ten plik nie zna (ostatnio zmienił ${rz.zmienil}, ${chwila(rz.zmieniono)}), więc nic nie nadpisano; ${polacz(C, w.nowe && rz.id)}`);
    const X = ost >= 0 ? h[ost].kod : null; // wersja tej linii, którą ręka zdjęła
    if (reka && X && X !== C) {
      if (reka.kto === wl) {
        const z = { kod: X, kto: wl, kiedy: iso(reka.kiedy), jak: 'cofnal' };
        if (!wie(w, X)) return wynik('zatrzymana', zatrzymanie(z), { zatrzymal: z });
      } else if (F === X) return wynik('zdjeta', `ta wersja pliku już tu stała, a ${reka.kto} ją cofnął (${chwila(iso(reka.kiedy))}), więc sama nie wraca; wejdzie następna wersja pliku`);
    }
    const wraca = h.some((v) => v.kod === F); // ta treść już tu stała: wycofany commit, nie nowa wersja
    const k = await s.kod(OBSERWATOR, plik.tekst, { op: 'wyd-kod-' + skrotKodu(F), slad });
    if (!k.ok) return wynik(k.status === 429 ? 'czeka' : 'odmowa', k.blad);
    const nowaNazwa = w.nazwa && w.nazwa !== (bylo && bylo.nazwa) ? w.nazwa : null, nowyOpis = w.opis && w.opis !== (bylo && bylo.opis) ? w.opis : null;
    const r = await s.ruch(OBSERWATOR, { op: opWydania(rz, F), co: 'poloz', rodzaj: rz.rodzaj, rzecz: rz.id, wersja: rz.wersja, cechy: { ...rz.cechy, ...(nowaNazwa ? { nazwa: nowaNazwa } : {}), ...(nowyOpis ? { opis: nowyOpis } : {}), ...w.ksztalt, kod: F } }, { slad });
    const polozone = { ...(w.nazwa ? { nazwa: w.nazwa } : {}), ...(w.opis ? { opis: w.opis } : {}), zatrzymal: undefined };
    if (r.ok && r.skutek === 'propozycja') return wynik('propozycja', 'w obszarze tego narzędzia automat tylko proponuje: wejdzie, gdy ktoś z prawem ją przyjmie', { ...polozone, propozycja: r.propozycja });
    if (r.ok) {
      // Dom nie zmienia się po cichu (16 XII 2026, szew nazwany przez Neona i Muse): zdanie ze spisu leży przy narzędziu jako słowo
      // tego, kto je napisał. To samo zdanie drugi raz znaczyłoby, że ktoś zapomniał napisać nowe: wtedy dom milczy. Wycofany
      // commit nie jest nową wersją: dom mówi wtedy, co się stało, bez cudzego podpisu i bez starego zdania.
      const od = podpis(w.kto, wl), powie = !rz.odlozone && (wraca || (!!w.co && w.co !== (bylo && bylo.co)));
      if (powie) await s.ruch(OBSERWATOR, { op: 'wyd-slowo-' + opWydania(rz, F).slice(4), co: 'poloz', rodzaj: 'slowo/1', obszar: rz.obszar, cechy: { tresc: wraca ? 'Wróciła wcześniejsza wersja z repozytorium (ktoś wycofał zmianę).' : 'Nowa wersja: ' + w.co, dotyczy: [rz.id], ...(!wraca && od ? { od } : {}) } }, { slad });
      return wynik('weszla', null, { przed: C, ...polozone, ...(powie && !wraca ? { co: w.co } : {}) });
    }
    // Ktoś zmienił narzędzie w tej samej chwili albo na przyjęcie czeka starsza wersja z tej drogi: od nowa, na tym, co stoi teraz.
    if (r.status === 409 && proba < 3) {
      if (r.propozycja) await s.ruch(OBSERWATOR, { op: 'wyd-wycofaj-' + r.propozycja, co: 'odrzuc', propozycja: r.propozycja, powod: 'zastąpiona nowszą wersją pliku z repozytorium' }, { slad });
      continue;
    }
    return wynik(r.status === 429 ? 'czeka' : 'odmowa', r.blad);
  }
}

// Co ta droga już założyła pod tym kluczem, z dziennika domu: { rzecz, od } (narzędzie i kod, z którym powstało) albo { proby }: same
// propozycje, od najstarszej, z których narzędzie jeszcze nie powstało. Dziennik jedzie z domem w przeprowadzce, a cofnięcie całego
// domu cofa i jego. Znaku _ klucz nie ma, więc mapa nie trafia w op narzędzia mapa-swiata.
// Klucz, którego dziennik nie zna, mógł zostać w spisie zmieniony (znalazł Grok Bot, 25 XII 2026): wtedy to samo założenie poznaje się po
// śladzie z nazwą pliku. Inaczej obok przemianowanego narzędzia stanęło drugie, a odłożone wracało jako nowe.
const opZalozenia = (klucz, ktora) => `wyd-nowe_${klucz}_${ktora}`;
function zalozone(s, klucz, slad) {
  const szukaj = (poczatek, koniec, zeSladu) => {
    const proby = [];
    for (const a of s.q(`SELECT a.op, a.glowa, z.rodzaj, json_extract(z.tresc, '$.cechy.kod') AS kod FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.kto = ? AND a.op >= ? AND a.op < ? AND a.co = 'przesun'${zeSladu ? ' AND a.cialo = ?' : ''} ORDER BY a.nr`, OBSERWATOR, poczatek, koniec, ...(zeSladu ? [slad] : []))) {
      const id = String(a.glowa).slice(6);
      if (a.rodzaj !== 'propozycja/1') return { rzecz: id, od: a.kod, op: a.op.replace(/\.p$/, '') }; // dziennik dopisuje przesunięciu .p
      const p = s.rzecz(id);
      if (!p) continue;
      const kod = p.cechy.tresc && p.cechy.tresc.cechy ? p.cechy.tresc.cechy.kod : null;
      if (p.cechy.stan === 'przyjeta') return { rzecz: p.cechy.wynik || p.cechy.nowa, od: kod };
      proby.push({ id, kod, stan: p.cechy.stan, kto: p.zmienil, kiedy: p.zmieniono });
    }
    return { proby };
  };
  const z = szukaj(`wyd-nowe_${klucz}_`, `wyd-nowe_${klucz}\``, false);
  return z.rzecz || z.proby.length ? z : szukaj('wyd-nowe_', 'wyd-nowe`', true);
}
const sladPliku = (plik) => ('wydanie z repo: ' + plik).slice(0, 80);
// Zdanie o nowym narzędziu ma stały op, więc pada raz, także gdy dom padł między założeniem a słowem i wraca do tego później.
async function przedstaw(s, w, op, rzecz) {
  const r = s.rzecz(rzecz), od = podpis(w.kto, s.wlasciciel);
  if (r && !r.odlozone) await s.ruch(OBSERWATOR, { op: 'wyd-slowo-' + op.slice(4), co: 'poloz', rodzaj: 'slowo/1', obszar: r.obszar, cechy: { tresc: 'Nowe narzędzie: ' + w.co, dotyczy: [rzecz], ...(od ? { od } : {}) } }, { slad: sladPliku(w.plik) });
}
const odrzucone = (kto, kiedy) => `to narzędzie zaproponowaliśmy, a ${kto} je odrzucił (${chwila(kiedy)}); zapytamy znowu dopiero z następną wersją pliku`;
const bezOzdob = (t) => napis(t, 200).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
// Obszar, w którym leży najwięcej narzędzi z tego spisu; undefined (nie ma ani jednego): tam, gdzie dom kładzie nowe rzeczy (Nowe).
function obszarNarzedzi(s, ids) {
  const ile = new Map();
  for (const r of s.rzeczyWiele(ids).values()) if (!r.odlozone) ile.set(r.obszar, (ile.get(r.obszar) || 0) + 1);
  return [...ile].sort((a, b) => b[1] - a[1]).map(([o]) => o)[0];
}

// Zakłada narzędzie z wpisu nowe: raz, zwykłym ruchem obserwatora. Prawo daje mu obszar, jak przy każdej zmianie: gdzie automat prowadzi,
// narzędzie staje od razu; gdzie tylko proponuje, powstaje propozycja i dopiero przyjęta zakłada rzecz; gdzie nie wolno mu nic, nie
// powstaje nic. Op jest stały (klucz i która to próba), więc z dwóch alarmów naraz tylko jeden coś założy. Null: w tej samej chwili coś
// się tu zmieniło, trzeba przeczytać dziennik jeszcze raz. `przy`: rzecz, którą trzeba widzieć, żeby zobaczyć ten wpis w opisie.
async function zaloz(m, w, plik, bylo, wynik, odtworzenia, proby, sasiedzi) {
  const s = m.srod, slad = sladPliku(w.plik), F = plik.kod;
  if (plik.blad) return wynik('plik', plik.blad + ZNOWU);
  const stop = trzyma(s, w, F, bylo, wynik, odtworzenia);
  if (stop) return stop;
  const czeka = proby.find((p) => p.stan === 'czeka'), nie = proby.find((p) => p.stan === 'odrzucona' && p.kod === F);
  if (czeka && czeka.kod === F) return wynik('propozycja', 'narzędzie jest zaproponowane i czeka na przyjęcie', { propozycja: czeka.id, przy: czeka.id });
  if (czeka) { await s.ruch(OBSERWATOR, { op: 'wyd-wycofaj-' + czeka.id, co: 'odrzuc', propozycja: czeka.id, powod: 'zastąpiona nowszą wersją pliku z repozytorium' }, { slad }); return null; }
  if (nie) return wynik('zdjeta', odrzucone(nie.kto, nie.kiedy), { przy: nie.id });
  const nazwy = [w.karta.nazwa, w.wSpisie].filter(Boolean).map(bezOzdob), blizniak = s.wszystkie({ rodzaj: 'gosc/1', odlozone: 'razem' }).filter((r) => nazwy.includes(bezOzdob(r.cechy.nazwa))).sort((a, b) => !!a.odlozone - !!b.odlozone)[0];
  if (blizniak) return wynik('blizniak', null, { przy: blizniak.id }); // zdanie składa stanWydan z tego, co w tamtym stoi w chwili pytania
  const k = await s.kod(OBSERWATOR, plik.tekst, { op: 'wyd-kod-' + skrotKodu(F), slad });
  if (!k.ok) return wynik(k.status === 429 ? 'czeka' : 'odmowa', k.blad);
  const obszar = obszarNarzedzi(s, sasiedzi), op = opZalozenia(w.nowe, proby.length);
  const r = await s.ruch(OBSERWATOR, { op, co: 'poloz', rodzaj: 'gosc/1', ...(obszar !== undefined ? { obszar } : {}), cechy: { ...w.karta, kod: F } }, { slad });
  if (r.status === 409) return null;
  if (!r.ok) return wynik(r.status === 429 ? 'czeka' : 'odmowa', r.blad, obszar ? { przy: obszar } : {});
  const polozone = { ...(w.nazwa ? { nazwa: w.nazwa } : {}), ...(w.opis ? { opis: w.opis } : {}), zatrzymal: undefined };
  if (r.skutek === 'propozycja') return wynik('propozycja', 'tam, gdzie leżą narzędzia, automat tylko proponuje: narzędzie powstanie, gdy ktoś z prawem przyjmie propozycję', { ...polozone, propozycja: r.propozycja, przy: r.propozycja });
  await przedstaw(s, w, op, r.rzecz);
  return { ...wynik('weszla', null, { ...polozone, co: w.co }), rzecz: r.rzecz };
}

// Wpis nowe: [klucz w pamięci tej drogi, co o nim wiemy]. Kluczem jest narzędzie, gdy już jest, a do tej chwili nowe:<klucz>. Założone
// idzie dalej zwykłą drogą (wydajJedno) z rzeczą i pierwszym kodem z dziennika; pamięć tylko oszczędza to pytanie, gdy plik stoi.
async function wydajNowe(m, w, plik, dawne, teraz, odtworzenia, zwykle) {
  const s = m.srod, stary = Object.entries(dawne).find(([, o]) => o && o.nowe === w.nowe);
  let [klucz, bylo] = stary || ['nowe:' + w.nowe, null];
  try {
    if (!zwykle.includes(klucz) && rozstrzygniete(s, klucz, plik, bylo)) return [klucz, bylo];
    for (let proba = 1; proba <= 4; proba++) {
      const { op, ...z } = zalozone(s, w.nowe, sladPliku(w.plik));
      if (z.rzecz) {
        if (op && !ID.test(klucz) && !dawne[z.rzecz]) await przedstaw(s, w, op, z.rzecz); // założone, a pamięć tej drogi o tym nie wie
        klucz = z.rzecz; bylo = bylo || dawne[klucz] || null;
        if (zwykle.includes(klucz)) return [null, 'to narzędzie ma już w spisie zwykły wpis z rzecz: ' + klucz];
        return [klucz, await wydajJedno(m, { ...w, ...z }, plik, bylo, wpis(plik, bylo, teraz), odtworzenia)];
      }
      const sasiedzi = [...zwykle, ...Object.keys(dawne).filter((id) => ID.test(id))];
      const o = await zaloz(m, w, plik, bylo, wpis(plik, bylo, teraz), odtworzenia, z.proby, sasiedzi);
      if (o) { const { rzecz, ...reszta } = o; return [rzecz || 'nowe:' + w.nowe, reszta]; }
    }
    return [klucz, wpis(plik, bylo, teraz)('odmowa', 'dom zmieniał się w tej samej chwili' + ZNOWU)];
  } catch (e) { return [klucz, wpis(plik, bylo, teraz)('blad', String((e && e.message) || e).slice(0, 200))]; }
}

const czytajStan = (rdzen) => { try { const o = JSON.parse(rdzen.meta(KLUCZ_WYDAN) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
// Jak odpowiedzi pod uwagami (rozmowa.mjs): nie czekają, gdy obserwator zużył swój udział w dobie, ale ostatnia piąta limitu zostaje ręce.
const pelnaDoba = (b) => b.przekroczony() || (b.limit !== null && b.dzis().zapisane >= Math.floor(b.limit * ODPOWIEDZI_DO));
// Przeszkoda, która może zniknąć bez wdrożenia (ktoś zdejmie cudzą wersję, plik odpowie, dom przyjmie): następna próba za godzinę.
// Pełna doba czeka do północy UTC, a zatrzymanie i cofnięta wersja czekają na zmianę w spisie, czyli na wdrożenie.
const ZA_GODZINE = ['cudza', 'blizniak', 'plik', 'odmowa', 'blad'];
const GODZINA_MS = 3600e3;

// Jedno sprawdzenie na wdrożenie (`wersja`: identyfikator wersji Workera). Null: nie było po co albo doba jest pełna; wtedy kosztuje
// to najwyżej jeden odczyt meta na instancję. `m`: Miejsce (rdzen, srod, budzet, sql.licznik).
export async function wydajNarzedzia(m, { assets, wersja, teraz = m.rdzen.teraz() }) {
  const bylo = czytajStan(m.rdzen);
  if (bylo && bylo.wersja === wersja && !(bylo.ponow_po && teraz >= bylo.ponow_po)) return null;
  if (pelnaDoba(m.budzet)) return null;
  const przed = { ...m.sql.licznik }, dawne = (bylo && bylo.narzedzia) || {};
  // Cofnięcie całego domu po ostatnim sprawdzeniu: pamięć tej drogi wróciła razem z domem do chwili sprzed niego, a ślad odtworzenia
  // dopisany po nim mówi, że to była jego ręka (czas.mjs). Bez tego pierwszy budzik kładł z powrotem to, przed czym uciekał.
  let odtw;
  const odtworzenia = () => (odtw === undefined ? (odtw = punkty(m.rdzen).find((p) => p.rodzaj === 'odtworzenie' && Date.parse(p.kiedy) > (bylo ? Date.parse(bylo.kiedy) || 0 : 0)) || null) : odtw);
  const p = await pobierz(assets, ADRES_SPISU);
  const spis = p.blad ? { blad: 'spis wydań ' + p.blad } : czytajSpis(p.tekst);
  // wpis, którego w tym spisie nie ma (zły konflikt, chwilowa literówka), zostaje w pamięci, tylko opis go nie pokazuje: inaczej po
  // jednym takim wdrożeniu wersja wgrana kiedyś ręką stawała się cudza, a stare zdanie padało drugi raz
  const w_spisie = new Set((spis.narzedzia || []).map((w) => w.rzecz || w.nowe)), zwykle = (spis.narzedzia || []).filter((w) => w.rzecz).map((w) => w.rzecz);
  const stan = { wersja, kiedy: iso(teraz), ...(spis.blad ? { blad: spis.blad } : {}), ...(spis.odrzucone && spis.odrzucone.length ? { odrzucone: spis.odrzucone } : {}),
    narzedzia: Object.fromEntries(Object.entries(dawne).filter(([id, o]) => spis.blad || !(w_spisie.has(id) || w_spisie.has(o.nowe))).map(([id, o]) => [id, spis.blad ? o : { ...o, poza_spisem: true }])) };
  // pliki naraz, więc wdrożenie, które nie odpowiada, kosztuje alarm jedno czekanie, a nie tyle, ile jest narzędzi
  const pliki = await Promise.all((spis.narzedzia || []).map((w) => wersjaPliku(m.srod, assets, w.plik)));
  for (const [i, w] of (spis.narzedzia || []).entries()) {
    if (w.nowe) {
      const [klucz, o] = await wydajNowe(m, w, pliki[i], dawne, teraz, odtworzenia, zwykle);
      if (klucz === null) { stan.odrzucone = [...(stan.odrzucone || []), { nazwa: w.karta.nazwa, czemu: o }]; continue; }
      const { poza_spisem, tytul, ...reszta } = o;
      stan.narzedzia[klucz] = { ...reszta, plik: w.plik, nowe: w.nowe, ...(ID.test(klucz) ? {} : { tytul: w.karta.nazwa }) };
      continue;
    }
    const d = dawne[w.rzecz] || null, wynik = wpis(pliki[i], d, teraz);
    let o;
    try { o = await wydajJedno(m, w, pliki[i], d, wynik, odtworzenia); } catch (e) { o = wynik('blad', String((e && e.message) || e).slice(0, 200)); }
    const { poza_spisem, nowe, ...reszta } = o;
    stan.narzedzia[w.rzecz] = { ...reszta, plik: w.plik };
  }
  const nastepna = [];
  if (spis.blad || Object.values(stan.narzedzia).some((o) => !o.poza_spisem && ZA_GODZINE.includes(o.stan))) nastepna.push(teraz + GODZINA_MS);
  // dobowa granica bajtów i limity bazy wracają o północy UTC: wtedy próbujemy jeszcze raz na tym samym wdrożeniu, nie wcześniej
  if (Object.values(stan.narzedzia).some((o) => !o.poza_spisem && o.stan === 'czeka')) nastepna.push((Math.floor(teraz / DOBA_MS) + 1) * DOBA_MS);
  if (nastepna.length) stan.ponow_po = Math.min(...nastepna);
  stan.wiersze = { czytane: m.sql.licznik.czytane - przed.czytane, zapisane: m.sql.licznik.zapisane - przed.zapisane };
  m.rdzen.ustawMeta(KLUCZ_WYDAN, JSON.stringify(stan));
  return stan;
}

// Czy to wdrożenie dom już sprawdził: po nowym budzik nie czeka na swoją godzinę (miejsce-do.mjs).
export const wydanieCzeka = (rdzen, wersja) => !!wersja && (czytajStan(rdzen) || {}).wersja !== wersja;

const bliznieta = (s, r) => `w domu leży już ${r.odlozone ? 'odłożone ' : ''}narzędzie „${s.tytul(r)}”, a dom nie robi bliźniaka. ${typeof r.cechy.kod === 'string' ? `Jeśli to ono, potrzebny jest zwykły wpis: zamiast nowe daj rzecz: ${r.id} i od: ${r.cechy.kod}. Jeśli inne, daj mu inną nazwę` : 'Nie ma ono kodu w domu, więc daj nowemu inną nazwę'}`;

// Dla opisu domu (opis.mjs), oczami czytającego: narzędzie, którego on nie widzi, jest tu tym samym, czym narzędzie, którego nie ma.
// Null: ten dom jeszcze nie sprawdzał spisu (nie ma alarmu albo wiązania z wersją kodu).
export function stanWydan(s) {
  const st = czytajStan(s.r);
  if (!st) return null;
  const zapisane = Object.entries(st.narzedzia || {}).filter(([, o]) => !o.poza_spisem);
  // nowe narzędzie, którego jeszcze nie ma, widzi ten, kto widzi to, o czym jego wpis mówi (przy: propozycja, bliźniak, obszar);
  // propozycja przyjęta od ostatniego sprawdzenia mówi już o rzeczy, którą założyła
  const obok = s.rzeczyWiele(zapisane.map(([, o]) => o.przy).filter(Boolean));
  const wpisy = zapisane.map(([id, o]) => { const p = o.przy && obok.get(o.przy); return p && p.rodzaj === 'propozycja/1' && p.cechy.stan === 'przyjeta' && p.cechy.wynik ? [p.cechy.wynik, o] : [id, o]; });
  const rzeczy = s.rzeczyWiele(wpisy.map(([id]) => id)), widac = wpisy.filter(([id, o]) => (ID.test(id) ? rzeczy.has(id) : !o.przy || obok.has(o.przy)));
  return { spis: ADRES_SPISU, sprawdzono: st.kiedy || null, ...(st.blad ? { blad: st.blad } : {}), ...(st.odrzucone ? { odrzucone: st.odrzucone } : {}), ...(st.wiersze ? { wiersze: st.wiersze } : {}),
    narzedzia: widac.map(([id, o]) => {
      if (!ID.test(id)) {
        const p = obok.get(o.przy), nie = o.stan === 'propozycja' && p.cechy.stan === 'odrzucona';
        return { rzecz: null, nowe: o.nowe, nazwa: o.tytul, plik: 'public' + KATALOG + o.plik, stan: nie ? 'zdjeta' : o.stan, kiedy: o.kiedy, kod: null, ...(o.kod ? { kod_z_repo: o.kod } : {}), czemu: nie ? odrzucone(p.zmienil, p.zmieniono) : o.stan === 'blizniak' ? bliznieta(s, p) : o.czemu || null };
      }
      // wpis jest z ostatniego wdrożenia, a narzędzie mogło się od niego zmienić: o tym, co stoi, mówi ono samo
      const rz = rzeczy.get(id), stoi = !!o.kod && rz.cechy.kod === o.kod, zdjeta = !stoi && ['weszla', 'stoi'].includes(o.stan);
      // cofnięcie ręką właściciela zatrzymuje linię już teraz, nie dopiero przy następnym wdrożeniu (wydajJedno mówi to samo)
      const jego = zdjeta && rz.cechy.kod === o.przed && rz.zmienil === s.wlasciciel;
      const czemu = stoi ? null : !zdjeta ? o.czemu : jego ? zatrzymanie({ kod: o.kod, kto: rz.zmienil, kiedy: rz.zmieniono, jak: 'cofnal' })
        : `wersja z repozytorium tu stała, a ${rz.zmienil} ` + (rz.cechy.kod === o.przed ? `ją cofnął (${chwila(rz.zmieniono)}); sama nie wraca, wejdzie następna wersja pliku`
          : `położył na niej inną (${chwila(rz.zmieniono)}); zanim wyjdzie następna, ${polacz(rz.cechy.kod, o.nowe && id)}`);
      return { rzecz: id, nazwa: s.tytul(rz), plik: 'public' + KATALOG + o.plik, stan: stoi && o.stan !== 'weszla' ? 'stoi' : jego ? 'zatrzymana' : zdjeta ? 'zdjeta' : o.stan, kiedy: o.kiedy, kod: rz.cechy.kod || null,
        ...(o.kod && !stoi ? { kod_z_repo: o.kod } : {}), ...(czemu ? { czemu } : {}) };
    }),
    ...(widac.length < wpisy.length ? { nie_ma_tu: wpisy.length - widac.length } : {}) };
}
