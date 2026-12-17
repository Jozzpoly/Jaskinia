// Pamięć pracy narzędzia w oknie (16 XII 2026, pomocnik Opusa Code). Status: próba (TYMCZASOWE.md).
// Narzędzie w oknie Jaskini żyje w piaskownicy bez localStorage, więc po zamknięciu karty jego praca ginęła. Tu gospodarz
// (strona Jaskini) trzyma ją w tej przeglądarce: IndexedDB, bez bazy domu i bez kosztu. To nie jest save_state (siedlisko
// w domu, okno/3, klucz): nic stąd nie wychodzi z urządzenia.
//
// Umowa (gospodarz-okna.mjs, wiadomości remember i restore):
// 1. Kluczem jest rzecz narzędzia (gosc.id), nie nazwa i nie kod wersji: nowa wersja dostaje starą pracę, a narzędzie o tej
//    samej nazwie nigdy cudzej.
// 2. Każde okno ma swój zapis, a nowe okno tego samego narzędzia dostaje ostatni. Dwie karty z tym samym oknem też sobie nie
//    nadpisują: każde uruchomienie strony pisze pod własnym kluczem i dopiero wtedy zdejmuje zapis, z którego wyszło.
// 3. Zapis jest "na ślepo" (same put, bez czytania): zlecenie i commit() idą w tym samym kroku, więc splucz() wystarczy zawołać,
//    gdy strona znika. Twarz woła go już w beforeunload: w pagehide stan z Blobami nie zdążał przy przeładowaniu (ręka 16 XII).
//    Granica: przeładowanie w trakcie zapisu dużego stanu (24 MiB w Blobie) przerywa ten zapis; wraca wtedy stan poprzedni, cały.
// 5. Znak (okno.znak, od 16 XII 2026 po południu): z której wersji pracy domu wyrosła ta treść, {id, w, s}. Leży w tym samym
//    zapisie co treść, więc druga karta albo drugie urządzenie nie podłoży tej treści cudzego pochodzenia (atak: 52b-prace.js).
// 6. Kod (okno.kod, 17 XII 2026): która wersja narzędzia napisała zapis. Zapisu innej wersji nowa wersja nie zdejmuje, tylko pisze
//    obok, a okno najpierw dostaje zapis swojej wersji. Do 17 XII nowa wersja, która inaczej zapisuje pracę, przy pierwszym
//    dotknięciu zdejmowała starą (znikała po dobie), a cofnięcie narzędzia już jej nie oddawało (niezależny atak, 17 XII).
// 4. Stan przychodzi z piaskownicy: rozmiar liczymy sami (Bloby, bufory, teksty), a kształt z limitem części, nim cokolwiek
//    zapiszemy. Ostatni stan wygrywa; większy stan zapisuje się rzadziej, a reszta czeka w pamięci strony do spłukania.

export const LIMIT_STANU = 64 * 1024 * 1024;
export const LIMIT_RAZEM = 512 * 1024 * 1024;
export const LIMIT_CZESCI = 1_000_000;
const KOSZ_MS = 24 * 3600e3; // zapis zdjęty ("Zacznij od czysta", zastąpiony) leży jeszcze dobę
// Tempo zapisu jednego okna. Odstęp liczy się od początku poprzedniego zapisu i nie przekracza sekundy, więc narzędzie, które
// trzyma się umowy (raz na sekundę), ma każdy stan pisany od razu: stan czekający w kolejce to stan, który może zginąć.
const NA_SEKUNDE = 48 * 1024 * 1024, ODSTEP_MIN = 60, ODSTEP_MAX = 1000, CZEKAJACYCH = 64, NAJWIEKSZA_LICZBA = 2n ** 4096n;

const mib = (b) => String(Math.round((b / 1024 / 1024) * 10) / 10).replace('.', ',');
const iso = (ms) => new Date(ms).toISOString();

/* Ile waży stan, bez wiary w to, co mówi narzędzie. Liczy najwyżej `czesci` części i przerywa przy pierwszym przekroczeniu,
   więc tablica o długości 4 miliardów albo głęboki łańcuch nie zatrzyma strony (bez rekurencji, z pętlami w danych). */
export function zmierzStan(stan, { limit = LIMIT_STANU, czesci = LIMIT_CZESCI } = {}) {
  const STOP = {};
  let bajty = 0, ile = 0, powod = null;
  const widziane = new Set(), stos = [];
  const dodaj = (b) => { bajty += b; if (bajty > limit) { powod = 'rozmiar'; throw STOP; } };
  const miejsca = (n) => { if (ile + n > czesci) { powod = 'czesci'; throw STOP; } };
  const tekst = (s) => { dodaj(s.length); if (/[^\u0000-\u00ff]/.test(s)) dodaj(s.length); };
  const wez = (x) => {
    if (++ile > czesci) { powod = 'czesci'; throw STOP; }
    if (typeof x === 'string') tekst(x);
    else if (x !== null && typeof x === 'object') { if (!widziane.has(x)) { widziane.add(x); stos.push(x); } }
    else if (typeof x === 'bigint') { if (x > NAJWIEKSZA_LICZBA || x < -NAJWIEKSZA_LICZBA) { powod = 'rozmiar'; throw STOP; } dodaj(512); }
    else dodaj(8);
  };
  const pola = (x, nazwy) => { miejsca(nazwy.length); for (const n of nazwy) { tekst(n); wez(x[n]); } };
  const jest = (x, nazwa) => typeof globalThis[nazwa] === 'function' && x instanceof globalThis[nazwa];
  try {
    wez(stan);
    while (stos.length) {
      const x = stos.pop();
      dodaj(16);
      if (jest(x, 'Blob')) dodaj(Number.isSafeInteger(x.size) && x.size >= 0 ? x.size : Infinity);
      else if (x instanceof ArrayBuffer) dodaj(x.byteLength);
      else if (ArrayBuffer.isView(x)) wez(x.buffer); // klon niesie cały bufor, nie tylko widok
      else if (Array.isArray(x)) {
        miejsca(x.length);
        for (let i = 0; i < x.length; i++) wez(x[i]);
        // pola z nazwą na tablicy też się klonują; stoją po indeksach
        const k = Object.keys(x); let od = k.length;
        while (od > 0 && !/^\d+$/.test(k[od - 1])) od--;
        if (od < k.length) pola(x, k.slice(od));
      } else if (x instanceof Map) { miejsca(x.size * 2); for (const [k, v] of x) { wez(k); wez(v); } }
      else if (x instanceof Set) { miejsca(x.size); for (const v of x) wez(v); }
      else if (x instanceof Date) dodaj(8);
      else if (x instanceof RegExp) tekst(x.source);
      else if (x instanceof String) tekst(x.valueOf());
      else if (x instanceof Error) { tekst(String(x.message)); tekst(String(x.stack || '')); if (x.cause !== undefined) wez(x.cause); }
      else if (jest(x, 'ImageData')) wez(x.data);
      else if (jest(x, 'FileList')) { miejsca(x.length); for (const p of x) wez(p); }
      else pola(x, Object.keys(x));
    }
    return { ok: true, bajty, ile };
  } catch (blad) {
    if (blad !== STOP) return { ok: false, powod: 'ksztalt', error: 'tego stanu nie da się policzyć: ' + String((blad && blad.message) || blad).slice(0, 120) };
    return powod === 'czesci'
      ? { ok: false, powod, error: `stan ma ponad ${czesci.toLocaleString('pl-PL')} części; spakuj drobne dane w Blob albo ArrayBuffer (poprzedni zapis zostaje)` }
      : { ok: false, powod, error: `stan przekracza ${mib(limit)} MiB, a tyle najwyżej pamięta ta przeglądarka dla jednego okna (poprzedni zapis zostaje)` };
  }
}

/* Który zapis dostaje okno: to, co ta karta pisała ostatnio, potem najnowszy zapis tego okna, potem najnowszy tego narzędzia.
   Pusty znaczy "zaczęte od czysta" i też jest odpowiedzią: starsza praca spod niego nie wraca. tylkoOkno: okno, które pokazuje
   wskazaną pracę z domu (twarz, 52b-prace.js), nie bierze ostatniej pracy innego okna. */
export function wybierzZapis(opisy, { rzecz, okno, klucze = [], tylkoOkno = false, kod = null }) {
  const zywe = opisy.filter((o) => o && o.rzecz === rzecz && !o.zdjety).sort((a, b) => b.kiedy - a.kiedy);
  const swoje = zywe.filter((o) => o.okno === okno), tejWersji = (o) => !kod || !o.kod || o.kod === kod;
  // zapis innej wersji narzędzia ustępuje zapisowi tej, która właśnie działa (pkt 6); bez takiego dostaje go jak dotąd
  const jestTejWersji = swoje.some((o) => kod && o.kod === kod);
  for (const k of klucze) { const o = k && swoje.find((x) => x.klucz === k); if (o && (tejWersji(o) || !jestTejWersji)) return o; }
  return (jestTejWersji && swoje.find((o) => o.kod === kod)) || swoje[0] || (tylkoOkno ? null : (kod && zywe.find((o) => o.kod === kod)) || zywe[0]) || null;
}

/* Treść, której nie ma nigdzie indziej: nie wyrosła z pracy w domu albo zmieniła się od jej wersji. `slad` to odcisk tej treści
   liczony przez twarz (52b-prace.js), `znak.s` odcisk wersji z domu. */
export const tylkoTu = (o) => !o.znak || !o.slad || o.znak.s !== o.slad;

/* Co można usunąć. Nigdy: najnowszy zapis narzędzia i rzecz w użyciu. Zapisy okien, których już nie ma, zostają trzy najnowsze
   na narzędzie (treść, która leży w domu, ustępuje od razu); okno, które jest w jakimś układzie, trzyma swoje (najwyżej trzy: dwie karty i jeden zapas). */
export function doUsuniecia(opisy, { teraz, zyje = () => false, wUzyciu = () => false, limitRazem = LIMIT_RAZEM, ostro = false }) {
  const usun = new Set(), rzeczy = new Map();
  for (const o of opisy) {
    if (wUzyciu(o.klucz)) continue;
    if (o.zdjety) { if (ostro || teraz - o.zdjety > KOSZ_MS) usun.add(o.klucz); continue; }
    if (!rzeczy.has(o.rzecz)) rzeczy.set(o.rzecz, []);
    rzeczy.get(o.rzecz).push(o);
  }
  const doOddania = [];
  for (const lista of rzeczy.values()) {
    lista.sort((a, b) => b.kiedy - a.kiedy);
    const naOkno = new Map();
    let jedyne = 0;
    lista.forEach((o, i) => {
      const n = (naOkno.get(o.okno) || 0) + 1; naOkno.set(o.okno, n);
      if (tylkoTu(o)) jedyne++;
      if (i === 0) return;
      if (zyje(o.okno)) { if (n > 3) usun.add(o.klucz); } else if (!tylkoTu(o) || jedyne > 3 || ostro) usun.add(o.klucz); else doOddania.push(o);
    });
  }
  let razem = opisy.reduce((s, o) => s + (usun.has(o.klucz) ? 0 : o.rozmiar || 0), 0);
  for (const o of doOddania.sort((a, b) => a.kiedy - b.kiedy)) { if (razem <= limitRazem) break; usun.add(o.klucz); razem -= o.rozmiar || 0; }
  return [...usun];
}

/* Skład w IndexedDB: opisy (małe, czytane przy wyborze) osobno od stanów (duże, czytany zawsze jeden). Trzy polecenia; testy
   podstawiają własny skład o tych samych. `zapisz` przy otwartej bazie zleca wszystko od razu, bez jednego await. */
export function skladIndexedDB({ idb = globalThis.indexedDB, baza = 'jaskinia-pamiec-narzedzi', czasMs = 15000 } = {}) {
  let db = null, otwieranie = null;
  const zCzasem = (p) => { let t; return Promise.race([p, new Promise((_, zle) => { t = setTimeout(() => zle(new Error('pamięć przeglądarki nie odpowiada')), czasMs); })]).finally(() => clearTimeout(t)); };
  function otworz() {
    if (db) return Promise.resolve(db);
    if (!otwieranie) otwieranie = new Promise((ok, zle) => {
      const r = idb.open(baza, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('opisy', { keyPath: 'klucz' }).createIndex('rzecz', 'rzecz'); r.result.createObjectStore('stany'); };
      r.onsuccess = () => { const d = db = r.result; d.onversionchange = () => { d.close(); if (db === d) db = null; }; d.onclose = () => { if (db === d) db = null; }; ok(d); };
      r.onerror = () => zle(r.error || new Error('pamięć przeglądarki się nie otworzyła'));
      r.onblocked = () => zle(new Error('pamięć przeglądarki jest zajęta przez inną kartę'));
    }).finally(() => { otwieranie = null; });
    return otwieranie;
  }
  const transakcja = (d, tryb, praca) => new Promise((ok, zle) => {
    const t = d.transaction(['opisy', 'stany'], tryb);
    let wynik;
    t.oncomplete = () => ok(wynik); t.onabort = () => zle(t.error || new Error('zapis przerwany'));
    try { praca(t, (w) => { wynik = w; }); } catch (blad) { try { t.abort(); } catch { /* już zamknięta */ } zle(blad); }
  });
  const zrob = (tryb, praca) => {
    if (!db) return zCzasem(otworz().then((d) => transakcja(d, tryb, praca)));
    return zCzasem(transakcja(db, tryb, praca).catch((blad) => {
      if (!blad || blad.name !== 'InvalidStateError') throw blad; // połączenie zamknięte pod nami: jeszcze raz na nowym
      db = null; return otworz().then((d) => transakcja(d, tryb, praca));
    }));
  };
  return {
    zapisz: ({ stany = [], opisy = [], usun = [], usunStany = [] }) => zrob('readwrite', (t) => {
      const O = t.objectStore('opisy'), S = t.objectStore('stany');
      for (const [klucz, stan] of stany) S.put(stan, klucz);
      for (const o of opisy) O.put(o);
      for (const k of usun) { O.delete(k); S.delete(k); }
      for (const k of usunStany) S.delete(k);
      t.commit?.(); // bez czekania na odpowiedzi: zapis zlecony w pagehide dochodzi, choć strona już znika
    }),
    opisy: (rzecz) => zrob('readonly', (t, daj) => { const O = t.objectStore('opisy'), r = rzecz ? O.index('rzecz').getAll(rzecz) : O.getAll(); r.onsuccess = () => daj(r.result); }),
    stan: (klucz) => zrob('readonly', (t, daj) => { const r = t.objectStore('stany').get(klucz); r.onsuccess = () => daj(r.result); }),
  };
}

const losowyKlucz = () => Date.now().toString(36) + '-' + (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));

export function utworzPamiecOkien({
  sklad = skladIndexedDB(),
  sesja = null, // sessionStorage karty: po przeładowaniu ta karta wraca do swojego zapisu, nie do zapisu drugiej karty
  teraz = () => Date.now(),
  zaChwile = (fn, ms) => setTimeout(fn, ms),
  odwolaj = (t) => clearTimeout(t),
  zyje = () => false, // czy okno o tym id stoi w którymś układzie
  nowyKlucz = losowyKlucz,
  limit = LIMIT_STANU,
  limitRazem = LIMIT_RAZEM,
} = {}) {
  const wpisy = new Map(); // rzecz/okno -> to, co ta strona pisze
  let sprzatane = false;
  const pamietajKlucz = (w) => { try { sesja?.setItem('jaskinia:pamiec:' + w.id, w.klucz); } catch { /* bez sesji wraca najnowszy zapis okna */ } };
  const kluczKarty = (w) => { try { return sesja?.getItem('jaskinia:pamiec:' + w.id) || null; } catch { return null; } };

  function wpis(okno) {
    const rzecz = okno.gosc.id, id = rzecz + '/' + okno.id;
    let w = wpisy.get(id);
    if (!w) { w = { id, rzecz, okno: okno.id, klucz: nowyKlucz(), przodek: null, czeka: null, pisze: 0, numer: 0, zegar: 0, start: 0, odstep: 0, gluchy: false, wTrakcie: Promise.resolve() }; wpisy.set(id, w); }
    return w;
  }

  function zapisz(okno, stan) {
    const w = wpis(okno);
    if (w.gluchy) return Promise.resolve({ ok: false, error: 'narzędzie właśnie zaczyna od nowa, więc stan sprzed tej chwili nie jest już zapisywany' });
    return new Promise((res) => {
      const kto = w.czeka ? w.czeka.kto : [];
      if (kto.length >= CZEKAJACYCH) kto.shift()({ ok: false, error: 'za dużo zapisów naraz; wystarczy raz na sekundę, ostatni stan wygrywa' });
      kto.push(res);
      w.czeka = { stan, kto, znak: okno.znak || null, slad: okno.slad || null, kod: okno.kod || null };
      rusz(w);
    });
  }
  function rusz(w) {
    if (!w.czeka || w.pisze || w.zegar) return;
    const zaIle = w.start + w.odstep - teraz();
    if (zaIle > 0 && zaIle <= ODSTEP_MAX) { w.zegar = zaChwile(() => { w.zegar = 0; rusz(w); }, zaIle); return; }
    pisz(w);
  }
  function pisz(w) { // do zlecenia transakcji bez jednego await (pagehide)
    const { stan, kto, znak, slad, kod } = w.czeka; w.czeka = null;
    const kiedy = teraz(), pusty = stan === null, numer = ++w.numer, klucz = w.klucz, przodek = w.przodek;
    const oddaj = (r) => { for (const f of kto) f(r); };
    const m = pusty ? { ok: true, bajty: 0 } : zmierzStan(stan, { limit });
    w.start = kiedy;
    if (!m.ok) { w.odstep = ODSTEP_MIN; oddaj({ ok: false, error: m.error }); return; }
    // przodek innej wersji narzędzia zostaje żywy: to jej praca, której ta wersja może nie umieć przeczytać (pkt 6)
    const zdejmij = przodek && (!przodek.kod || !kod || przodek.kod === kod);
    const zmiany = {
      stany: pusty ? [] : [[klucz, stan]],
      opisy: [{ klucz, rzecz: w.rzecz, okno: w.okno, kiedy, rozmiar: m.bajty, ...(kod ? { kod } : {}), ...(pusty ? { pusty: true } : { ...(znak ? { znak } : {}), ...(slad ? { slad } : {}) }) }, ...(zdejmij && !pusty ? [{ ...przodek, zdjety: kiedy }] : [])],
      usun: zdejmij && pusty ? [przodek.klucz] : [],
      usunStany: pusty ? [klucz] : [],
    };
    w.odstep = Math.min(ODSTEP_MAX, Math.max(ODSTEP_MIN, (m.bajty / NA_SEKUNDE) * 1000));
    w.pisze++; pamietajKlucz(w); // od razu: gdy strona znika, nikt już nie doczeka odpowiedzi bazy
    w.wTrakcie = sklad.zapisz(zmiany).catch(async (blad) => {
      if (!blad || blad.name !== 'QuotaExceededError' || numer !== w.numer) throw blad;
      if (!(await posprzataj(true)) || numer !== w.numer) throw blad; // nowszy stan już idzie: starego nie kładziemy na wierzch
      return sklad.zapisz(zmiany);
    }).then(() => {
      if (w.przodek === przodek) w.przodek = null;
      oddaj({ ok: true, at: iso(kiedy) });
      if (!sprzatane) { sprzatane = true; zaChwile(() => { posprzataj().catch(() => {}); }, 5000); }
    }, (blad) => oddaj({ ok: false, error: zdanie(blad) })).then(() => {
      w.pisze--;
      rusz(w);
    });
  }
  function zdanie(blad) {
    const n = blad && blad.name;
    if (n === 'QuotaExceededError') return 'w tej przeglądarce zabrakło miejsca na pracę narzędzia; narzędzie działa dalej, ale po zamknięciu karty ta praca zginie';
    if (n === 'DataCloneError') return 'w stanie jest coś, czego przeglądarka nie umie zapisać (np. ImageBitmap); zamień to na Blob albo ArrayBuffer';
    return 'ta przeglądarka nie zapisała pracy narzędzia: ' + String((blad && blad.message) || blad).slice(0, 160);
  }
  /* to, co czeka na swoją kolej, idzie do bazy teraz; IndexedDB trzyma kolejność zleceń, więc trwający zapis nie przykryje nowszego */
  function spluczWpis(w) {
    if (w.zegar) { odwolaj(w.zegar); w.zegar = 0; }
    if (w.czeka) pisz(w);
    return w.wTrakcie;
  }
  const splucz = (idOkna) => Promise.all([...wpisy.values()].filter((w) => idOkna === undefined || w.okno === idOkna).map(spluczWpis));

  async function wczytaj(okno) {
    const w = wpis(okno);
    w.gluchy = false; // nowa strona narzędzia
    await spluczWpis(w);
    const o = wybierzZapis(await sklad.opisy(w.rzecz), { rzecz: w.rzecz, okno: w.okno, klucze: [w.klucz, kluczKarty(w)], tylkoOkno: !!okno.tylkoSwoje, kod: okno.kod || null });
    if (!o) return null;
    if (o.okno === w.okno && o.klucz !== w.klucz) w.przodek = o;
    if (o.pusty) return null;
    const stan = await sklad.stan(o.klucz);
    return stan === undefined || stan === null ? null : { state: stan, at: iso(o.kiedy), znak: o.znak || null };
  }

  /* To, co to okno pokazuje: ostatni stan, który już leży albo właśnie idzie do bazy. Niczego nie rusza (praca zostawiana w domu). */
  async function ostatni(okno) {
    const w = wpis(okno);
    await spluczWpis(w);
    const o = wybierzZapis(await sklad.opisy(w.rzecz), { rzecz: w.rzecz, okno: w.okno, klucze: [w.klucz, kluczKarty(w)], tylkoOkno: !!okno.tylkoSwoje, kod: okno.kod || null });
    if (!o || o.pusty) return null;
    const stan = await sklad.stan(o.klucz);
    return stan === undefined || stan === null ? null : { state: stan, at: iso(o.kiedy), znak: o.znak || null, okno: o.okno };
  }

  /* Praca właśnie doszła do domu: zapis, który to okno ma teraz, dostaje znak tej wersji. Sama treść się nie rusza. */
  async function oznacz(okno, znak) {
    const w = wpis(okno);
    if (w.czeka) w.czeka.znak = znak;
    await spluczWpis(w);
    const o = wybierzZapis(await sklad.opisy(w.rzecz), { rzecz: w.rzecz, okno: w.okno, klucze: [w.klucz, kluczKarty(w)], tylkoOkno: true });
    if (!o || o.pusty) return false;
    await sklad.zapisz({ opisy: [{ ...o, znak }] });
    return true;
  }

  /* "Zacznij od czysta": zapis okna schodzi na bok (bez kopiowania stanu), a na jego miejscu staje pusty. Do następnego
     uruchomienia narzędzia jego spóźnione remember nie kładzie starej pracy z powrotem. */
  async function wyczysc(okno) {
    const w = wpis(okno);
    w.gluchy = true;
    try {
      await spluczWpis(w);
      const swoje = (await sklad.opisy(w.rzecz)).filter((o) => o.rzecz === w.rzecz && o.okno === w.okno && !o.zdjety);
      const kiedy = teraz(), czysty = nowyKlucz();
      await sklad.zapisz({ opisy: [{ klucz: czysty, rzecz: w.rzecz, okno: w.okno, kiedy, rozmiar: 0, pusty: true }, ...swoje.map((o) => ({ ...o, zdjety: kiedy }))] });
      const stary = w.klucz;
      w.klucz = czysty; w.przodek = null; pamietajKlucz(w);
      return { ok: true, cofnij: async () => {
        w.gluchy = true;
        try {
          await spluczWpis(w);
          await sklad.zapisz({ opisy: swoje, usun: [czysty] });
          w.klucz = swoje.some((o) => o.klucz === stary) ? stary : nowyKlucz(); w.przodek = null;
          const ostatni = wybierzZapis(swoje, { rzecz: w.rzecz, okno: w.okno, klucze: [stary] });
          if (ostatni) try { sesja?.setItem('jaskinia:pamiec:' + w.id, ostatni.klucz); } catch { /* jw. */ }
          return { ok: true };
        } catch (blad) { w.gluchy = false; return { ok: false, error: zdanie(blad) }; }
      } };
    } catch (blad) { w.gluchy = false; return { ok: false, error: zdanie(blad) }; }
  }

  async function posprzataj(ostro = false) {
    const uzywane = new Set();
    for (const w of wpisy.values()) { uzywane.add(w.klucz); if (w.przodek) uzywane.add(w.przodek.klucz); }
    const usun = doUsuniecia(await sklad.opisy(), { teraz: teraz(), zyje, wUzyciu: (k) => uzywane.has(k), limitRazem, ostro });
    if (usun.length) await sklad.zapisz({ usun });
    return usun.length;
  }

  /* Praca po oknie, którego nie ma już w żadnym układzie, a której nie ma też w domu: najnowsze pierwsze, jedna na okno. */
  async function niezapisane(wUkladzie = zyje) {
    await splucz();
    const okna = new Set();
    return (await sklad.opisy()).filter((o) => o && !o.zdjety).sort((a, b) => b.kiedy - a.kiedy)
      .filter((o) => { const k = o.rzecz + '/' + o.okno; if (okna.has(k)) return false; okna.add(k); return !o.pusty && !wUkladzie(o.okno, o.rzecz) && tylkoTu(o); });
  }
  /* Człowiek zaczął w tym oknie coś nowego: to, co w nim stało, dostaje własne miejsce, jak praca po zamkniętym oknie. Klucz zmienia
     się od razu, w tym samym kroku, więc stan, który właśnie nadchodzi, nie przykryje poprzedniego. */
  async function odloz(okno, jako) {
    const w = wpis(okno), klucze = [w.klucz, kluczKarty(w)], dopisane = spluczWpis(w);
    w.klucz = nowyKlucz(); w.przodek = null;
    await dopisane;
    const o = wybierzZapis(await sklad.opisy(w.rzecz), { rzecz: w.rzecz, okno: w.okno, klucze, tylkoOkno: true });
    if (!o || o.pusty || o.klucz === w.klucz) return false;
    await sklad.zapisz({ opisy: [{ ...o, okno: jako }] });
    return true;
  }
  /* Praca z półki otwiera się w nowym oknie: ten sam zapis, inny numer okna. */
  async function przenies(klucz, okno) {
    const o = (await sklad.opisy()).find((x) => x.klucz === klucz && !x.zdjety);
    if (o) await sklad.zapisz({ opisy: [{ ...o, okno }] });
    return !!o;
  }
  /* Człowiek sam zdjął ją z półki: leży jeszcze dobę jak każdy zdjęty zapis. */
  async function zapomnij(klucz) {
    const o = (await sklad.opisy()).find((x) => x.klucz === klucz);
    if (o) await sklad.zapisz({ opisy: [{ ...o, zdjety: teraz() }] });
  }

  return { zapisz, wczytaj, ostatni, oznacz, odloz, przenies, niezapisane, zapomnij, wyczysc, splucz, posprzataj };
}
