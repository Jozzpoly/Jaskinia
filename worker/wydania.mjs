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
// Czego ta droga nie robi (poznaje to po historii narzędzia w domu, więc przeprowadzka domu tego nie gubi):
//   - nie nadpisuje cudzej nowszej wersji. Cudza jest wersja, której ta linia nie zna, a która stanęła po ostatniej znanej.
//     Powrót do dawnej wersji nie jest cudzą nowszą: po cofnięciu następna wersja pliku wchodzi;
//   - nie kładzie drugi raz wersji, którą zdjęła ręka (cofnięcie albo zastąpienie). Wersja zdjęta przez samą tę drogę wrócić może:
//     tak działa wycofanie zmiany w repozytorium;
//   - nie wyciąga narzędzia odłożonego: nowa wersja wchodzi do niego, a ono zostaje odłożone (tak samo jak przy zmianie ręką);
//   - złego pliku (nie ma go, jest pusty, za duży, nie w UTF-8) nie próbuje w kółko: czeka na następne wdrożenie.
// Co weszło, co nie i dlaczego, stoi w jednym wpisie meta i w opisie domu (stanWydan): agent widzi to bez dostępu do dzienników.
import { OBSERWATOR } from './obserwator.mjs';
import { ODPOWIEDZI_DO } from './rozmowa.mjs';

export const ADRES_SPISU = '/narzedzia/wydania.json';
// „pochodne:”: nie idzie do wywozu (miejsce.mjs), bo po przeprowadzce to samo mówi historia narzędzi
export const KLUCZ_WYDAN = 'pochodne:wydania';
const KATALOG = '/narzedzia/';
const PLIK = /^[a-z0-9][a-z0-9-]{0,59}\/[a-z0-9][a-z0-9._-]{0,59}\.html$/;
const ID = /^[0-9a-z]{26}$/, KOD = /^[0-9a-f]{64}$/;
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
export function czytajSpis(tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch (e) { return { blad: 'spis wydań nie jest poprawnym JSON-em: ' + String((e && e.message) || e).slice(0, 120) }; }
  if (!d || !Array.isArray(d.narzedzia)) return { blad: 'spis wydań nie ma listy narzedzia' };
  const narzedzia = [], odrzucone = [], byly = new Set();
  for (const x of d.narzedzia.slice(0, NAJWIECEJ_WPISOW)) {
    const w = x && typeof x === 'object' ? x : {};
    const czemu = !ID.test(w.rzecz || '') ? 'rzecz: identyfikator narzędzia w domu (26 znaków)'
      : byly.has(w.rzecz) ? 'to narzędzie stoi już w spisie wyżej'
        : !PLIK.test(w.plik || '') ? 'plik: ścieżka od public/narzedzia/, np. edytor-mapy/guest.html'
          : !KOD.test(w.od || '') ? 'od: kod, od którego zaczęła się ta linia (64 znaki z cechy kod narzędzia w domu)' : null;
    if (czemu) { odrzucone.push({ nazwa: napis(w.nazwa, 60) || napis(w.plik, 60) || 'wpis bez nazwy', czemu }); continue; }
    byly.add(w.rzecz);
    narzedzia.push({ rzecz: w.rzecz, plik: w.plik, od: w.od, co: napis(w.co, 1000), kto: napis(w.kto, 40), nazwa: napis(w.nazwa_w_domu, 80), opis: napis(w.opis_w_domu, 300) });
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

// Historia narzędzia jako ciąg kodów, od najstarszej wersji: kto ją położył i jaki kod niosła.
const historiaKodu = (s, id) => s.q(`SELECT a.kto, json_extract(z.tresc, '$.cechy.kod') AS kod FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.co = 'przesun' ORDER BY a.nr DESC LIMIT ?`, 'rzecz:' + id, WERSJI_WSTECZ).reverse();

// Co ta droga już z tym narzędziem zrobiła: skrót kodu -> czy weszła wprost, czy stanęła jako propozycja. Op niesie rzecz, kod
// i wersję, z której wychodziliśmy: ponowiony ruch niczego nie dubluje, a powrót do dawnej treści nie trafia w stary op.
const skrotKodu = (kod) => String(kod || '').slice(0, 40);
const opWydania = (rz, kod) => `wyd-${rz.id}-${skrotKodu(kod)}-${rz.wersja}`;
function wydane(s, id) {
  const m = new Map(), poczatek = `wyd-${id}-`;
  for (const a of s.q(`SELECT op, glowa FROM akty WHERE kto = ? AND op >= ? AND op < ? AND co = 'przesun'`, OBSERWATOR, poczatek, `wyd-${id}.`)) m.set(a.op.slice(poczatek.length, poczatek.length + 40), a.glowa === 'rzecz:' + id ? 'weszla' : 'propozycja');
  return m;
}

const polacz = (kod) => `połącz ją z plikiem (jej kod: /gosc/${kod}?surowy=1) i wpisz w spisie od: ${kod}`;

// Podpis autora zmiany przy słowie o nowej wersji: sam ASCII i nigdy podobny do właściciela (jak w rozmowa.mjs).
const podpis = (kto, wlasciciel) => (/^[A-Za-z0-9 ._-]{2,40}$/.test(kto) && !kto.toLowerCase().replace(/[^a-z0-9]/g, '').includes(wlasciciel) ? kto : null);

// Co wiemy o narzędziu po tym wdrożeniu: stan, kod pliku i powód, a z poprzednich to, co ma przetrwać: ostatni kod, który stał i tu,
// i w repozytorium (ktoś z kluczem wgrał plik sam; następna wersja pliku go zna), i ostatnie powiedziane zdanie.
const wpis = (plik, bylo, teraz) => (stan, czemu = null, reszta = {}) => {
  const znany = stan === 'stoi' ? plik.kod : bylo && bylo.znany;
  return { stan, ...(plik.kod ? { kod: plik.kod } : {}), kiedy: iso(teraz), ...(czemu ? { czemu } : {}), ...(znany ? { znany } : {}), ...(bylo && bylo.co ? { co: bylo.co } : {}), ...reszta };
};

// Jedno narzędzie ze spisu. `plik`: jego kod z wdrożenia; `bylo`: co wiedzieliśmy o nim po poprzednim wdrożeniu.
async function wydajJedno(m, w, plik, bylo, wynik) {
  const s = m.srod, slad = ('wydanie z repo: ' + w.plik).slice(0, 80);
  if (plik.kod && bylo && bylo.kod === plik.kod && ROZSTRZYGNIETE.includes(bylo.stan)) return bylo;
  for (let proba = 1; ; proba++) {
    const rz = s.rzecz(w.rzecz);
    if (!rz) return wynik('nie-ma', 'w tym domu nie ma takiej rzeczy');
    if (rz.rodzaj !== 'gosc/1' || typeof rz.cechy.kod !== 'string') return wynik('inna-rzecz', 'ta rzecz nie jest narzędziem z kodem w domu (gosc/1 z cechą kod)');
    if (plik.blad) return wynik('plik', plik.blad + '; następna próba po następnym wdrożeniu');
    if (rz.cechy.kod === plik.kod) return wynik('stoi');
    const h = historiaKodu(s, rz.id), tedy = wydane(s, rz.id);
    const zna = (kod) => !!kod && (kod === w.od || (!!bylo && kod === bylo.znany) || tedy.has(skrotKodu(kod)));
    if (!zna(rz.cechy.kod) && h.findLastIndex((v) => zna(v.kod)) <= h.findIndex((v) => v.kod === rz.cechy.kod)) {
      return wynik('cudza', `w domu stoi nowsza wersja, której ten plik nie zna (ostatnio zmienił ${rz.zmienil}, ${chwila(rz.zmieniono)}), więc nic nie nadpisano; ${polacz(rz.cechy.kod)}`);
    }
    const stala = h.findLastIndex((v) => v.kod === plik.kod), zdjal = stala >= 0 && h[stala + 1] ? h[stala + 1].kto : null;
    if (zdjal && zdjal !== OBSERWATOR) return wynik('zdjeta', `ta wersja pliku już tu stała, a ${zdjal} ją cofnął, więc sama nie wraca; wejdzie następna wersja pliku`);
    if (tedy.get(skrotKodu(plik.kod)) === 'propozycja') return wynik('propozycja', 'ta wersja była już tu zaproponowana: czeka na przyjęcie albo ją odrzucono');
    const k = await s.kod(OBSERWATOR, plik.tekst, { op: 'wyd-kod-' + skrotKodu(plik.kod), slad });
    if (!k.ok) return wynik(k.status === 429 ? 'czeka' : 'odmowa', k.blad);
    const r = await s.ruch(OBSERWATOR, { op: opWydania(rz, plik.kod), co: 'poloz', rodzaj: rz.rodzaj, rzecz: rz.id, wersja: rz.wersja, cechy: { ...rz.cechy, ...(w.nazwa ? { nazwa: w.nazwa } : {}), ...(w.opis ? { opis: w.opis } : {}), kod: plik.kod } }, { slad });
    if (r.ok && r.skutek === 'propozycja') return wynik('propozycja', 'w obszarze tego narzędzia automat tylko proponuje: wejdzie, gdy ktoś z prawem ją przyjmie');
    if (r.ok) {
      // Dom nie zmienia się po cichu (16 XII 2026, szew nazwany przez Neona i Muse): zdanie ze spisu leży przy narzędziu jako słowo
      // tego, kto je napisał. To samo zdanie drugi raz znaczyłoby, że ktoś zapomniał napisać nowe: wtedy dom milczy.
      const powie = !!w.co && w.co !== (bylo && bylo.co) && !rz.odlozone, od = podpis(w.kto, s.wlasciciel);
      if (powie) await s.ruch(OBSERWATOR, { op: 'wyd-slowo-' + opWydania(rz, plik.kod).slice(4), co: 'poloz', rodzaj: 'slowo/1', obszar: rz.obszar, cechy: { tresc: 'Nowa wersja: ' + w.co, dotyczy: [rz.id], ...(od ? { od } : {}) } }, { slad });
      return wynik('weszla', null, { przed: rz.cechy.kod, ...(powie ? { co: w.co } : {}) });
    }
    // Ktoś zmienił narzędzie w tej samej chwili albo na przyjęcie czeka starsza wersja z tej drogi: od nowa, na tym, co stoi teraz.
    if (r.status === 409 && proba < 3) {
      if (r.propozycja) await s.ruch(OBSERWATOR, { op: 'wyd-wycofaj-' + r.propozycja, co: 'odrzuc', propozycja: r.propozycja, powod: 'zastąpiona nowszą wersją pliku z repozytorium' }, { slad });
      continue;
    }
    return wynik(r.status === 429 ? 'czeka' : 'odmowa', r.blad);
  }
}

const czytajStan = (rdzen) => { try { const o = JSON.parse(rdzen.meta(KLUCZ_WYDAN) || 'null'); return o && typeof o === 'object' ? o : null; } catch { return null; } };
// Jak odpowiedzi pod uwagami (rozmowa.mjs): nie czekają, gdy obserwator zużył swój udział w dobie, ale ostatnia piąta limitu zostaje ręce.
const pelnaDoba = (b) => b.przekroczony() || (b.limit !== null && b.dzis().zapisane >= Math.floor(b.limit * ODPOWIEDZI_DO));

// Jedno sprawdzenie na wdrożenie (`wersja`: identyfikator wersji Workera). Null: nie było po co albo doba jest pełna; wtedy kosztuje
// to najwyżej jeden odczyt meta na instancję. `m`: Miejsce (rdzen, srod, budzet, sql.licznik).
export async function wydajNarzedzia(m, { assets, wersja, teraz = m.rdzen.teraz() }) {
  const bylo = czytajStan(m.rdzen);
  if (bylo && bylo.wersja === wersja && !(bylo.ponow_po && teraz >= bylo.ponow_po)) return null;
  if (pelnaDoba(m.budzet)) return null;
  const przed = { ...m.sql.licznik }, dawne = (bylo && bylo.narzedzia) || {};
  const p = await pobierz(assets, ADRES_SPISU);
  const spis = p.blad ? { blad: 'spis wydań ' + p.blad } : czytajSpis(p.tekst);
  const stan = { wersja, kiedy: iso(teraz), ...(spis.blad ? { blad: spis.blad } : {}), ...(spis.odrzucone && spis.odrzucone.length ? { odrzucone: spis.odrzucone } : {}), narzedzia: spis.blad ? dawne : {} };
  // pliki naraz, więc wdrożenie, które nie odpowiada, kosztuje alarm jedno czekanie, a nie tyle, ile jest narzędzi
  const pliki = await Promise.all((spis.narzedzia || []).map((w) => wersjaPliku(m.srod, assets, w.plik)));
  for (const [i, w] of (spis.narzedzia || []).entries()) {
    const d = dawne[w.rzecz] || null, wynik = wpis(pliki[i], d, teraz);
    let o;
    try { o = await wydajJedno(m, w, pliki[i], d, wynik); } catch (e) { o = wynik('blad', String((e && e.message) || e).slice(0, 200)); }
    stan.narzedzia[w.rzecz] = { ...o, plik: w.plik };
  }
  // dobowa granica bajtów i limity bazy wracają o północy UTC: wtedy próbujemy jeszcze raz na tym samym wdrożeniu, nie wcześniej
  if (Object.values(stan.narzedzia).some((o) => ['czeka', 'blad'].includes(o.stan))) stan.ponow_po = (Math.floor(teraz / DOBA_MS) + 1) * DOBA_MS;
  stan.wiersze = { czytane: m.sql.licznik.czytane - przed.czytane, zapisane: m.sql.licznik.zapisane - przed.zapisane };
  m.rdzen.ustawMeta(KLUCZ_WYDAN, JSON.stringify(stan));
  return stan;
}

// Dla opisu domu (opis.mjs), oczami czytającego: narzędzie, którego on nie widzi, jest tu tym samym, czym narzędzie, którego nie ma.
// Null: ten dom jeszcze nie sprawdzał spisu (nie ma alarmu albo wiązania z wersją kodu).
export function stanWydan(s) {
  const st = czytajStan(s.r);
  if (!st) return null;
  const wpisy = Object.entries(st.narzedzia || {}), rzeczy = s.rzeczyWiele(wpisy.map(([id]) => id));
  const widac = wpisy.filter(([id]) => rzeczy.has(id));
  return { spis: ADRES_SPISU, sprawdzono: st.kiedy || null, ...(st.blad ? { blad: st.blad } : {}), ...(st.odrzucone ? { odrzucone: st.odrzucone } : {}), ...(st.wiersze ? { wiersze: st.wiersze } : {}),
    narzedzia: widac.map(([id, o]) => {
      // wpis jest z ostatniego wdrożenia, a narzędzie mogło się od niego zmienić: o tym, co stoi, mówi ono samo
      const rz = rzeczy.get(id), stoi = !!o.kod && rz.cechy.kod === o.kod, zdjeta = !stoi && ['weszla', 'stoi'].includes(o.stan);
      const czemu = stoi ? null : !zdjeta ? o.czemu : `wersja z repozytorium tu stała, a ${rz.zmienil} ` + (rz.cechy.kod === o.przed ? `ją cofnął (${chwila(rz.zmieniono)}); sama nie wraca, wejdzie następna wersja pliku`
        : `położył na niej inną (${chwila(rz.zmieniono)}); zanim wyjdzie następna, ${polacz(rz.cechy.kod)}`);
      return { rzecz: id, nazwa: s.tytul(rz), plik: 'public' + KATALOG + o.plik, stan: stoi && o.stan !== 'weszla' ? 'stoi' : zdjeta ? 'zdjeta' : o.stan, kiedy: o.kiedy, kod: rz.cechy.kod || null,
        ...(o.kod && !stoi ? { kod_z_repo: o.kod } : {}), ...(czemu ? { czemu } : {}) };
    }),
    ...(widac.length < wpisy.length ? { nie_ma_tu: wpisy.length - widac.length } : {}) };
}
