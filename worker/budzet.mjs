// Budżet wierszy: licznik tego, ile wierszy bazy to Miejsce przeczytało i zapisało, oraz dobowy bezpiecznik zapisów
// (17 XI 2026). Status: próba (TYMCZASOWE.md).
// Po co: darmowy plan liczy wiersze na dobę WSPÓLNIE dla całego konta (100 000 zapisanych, 5 000 000 czytanych).
// Jedno Miejsce, w którym agent zapętli ruchy albo obserwator przyniesie setki rzeczy naraz, zatrzymałoby zapis we
// wszystkich pozostałych aż do północy czasu UTC. Dlatego każde Miejsce mierzy swoje wiersze u źródła (baza sama
// podaje przy każdym zapytaniu, ile wierszy przeczytało i zapisało) i może mieć własny dobowy limit zapisów.
// Liczba bez polecenia, którym da się ją powtórzyć, nie jest pomiarem: koszt każdego żądania wychodzi w nagłówku
// odpowiedzi (x-koszt), a suma doby stoi w /co-tu-jest.
// Czego ten licznik NIE wie: ile zapisały inne Miejsca na tym samym koncie. Zna tylko siebie.
// Ten plik nie zna Cloudflare: dostaje obiekt sql z metodą exec, jak jądro.

export const LIMIT_KONTA = { zapisane: 100000, czytane: 5000000 };
// Udział automatu (obserwatora faktów) w dobowym limicie zapisów Miejsca. Limit jest jeden dla wszystkich piszących,
// więc sama fala faktów mogła do niego dojść (7 XII 2026: po zmianie tego, co obserwator przynosi, 16 582 z 25 000
// wierszy jednej doby), a wtedy Miejsce odmawiało zapisu także właścicielowi, do północy UTC. Automat przestaje więc
// zaczynać koła, gdy Miejsce zapisało tę część limitu; reszta zostaje dla ręki i dla uczestników. Jedno koło to dziś
// najwyżej kilka tysięcy wierszy (pięć repozytoriów naraz; zmierzone koło: 3 217), więc koło zaczęte tuż pod progiem
// też zostawia zapas.
export const UDZIAL_AUTOMATU = 0.6;
// Sufity darmowego planu, których dobowy licznik wierszy nie widzi (dokumentacja Cloudflare, Durable Objects, Limits i FAQ,
// stan z 13 XI 2026): baza jednego Miejsca (SQLite Durable Object) ma 1 GB, a wszystkie Miejsca konta razem, także
// podglądy, 5 GB. Po dojściu do sufitu każdy zapis pada błędem SQLITE_FULL, a czytanie i kasowanie działają dalej.
// Liczby są danymi: inny plan zmienia tylko je. GB liczymy jako 10^9 bajtów, bo dokumentacja nie mówi, czy to 10^9, czy 2^30,
// a mniejsza liczba daje wcześniejsze ostrzeżenie (10 XII 2026, rejestr 195: sufity konta w jednym miejscu).
export const SUFIT_BAZY = Object.freeze({ miejsce: 1e9, konto: 5e9 });
// Rozmiar bazy podaje sama baza (ctx.storage.sql.databaseSize); odczyt nie kosztuje wierszy. W Node go nie ma: wtedy null.
export function rozmiarBazy(rdzen) {
  try { const n = Number(rdzen && rdzen.sql && rdzen.sql.databaseSize); return Number.isFinite(n) && n > 0 ? n : null; } catch { return null; }
}
const PRZEDROSTEK = 'budzet:';
const DROG_NAJWIECEJ = 60, DROGICH_NAJWIECEJ = 40;
// Pytanie od tylu wierszy w górę jest drogie i dom zapisuje przy nim także, kto je zadał: 25 XII 2026 goły spis zjadł 41% doby, a z samej drogi nie było wiadomo, czyje narzędzie poprawić.
const DROGIE_OD = 1000;
// Odczyty, po których nikt niczego nie zapisał, też idą do trwałej sumy, gdy uzbiera się ich tyle. Bez tego przepadały, gdy obiekt zasypiał, i licznik pokazywał mniej, niż dom naprawdę wziął
// (25 XII 2026: pytania za 7 400 wierszy podniosły sumę o 4 900). Zapis to jeden wiersz, czyli tyle z puli co 50 czytanych.
const UTRWAL_CO_CZYTANYCH = 400;
// Droga żądania bez identyfikatorów, żeby tysiąc pytań o różne rzeczy było jedną pozycją: metoda, ścieżka, a przy spisie i opisie to, o co pytano
export function drogaZadania(method, url) {
  const p = url.pathname.replace(/\/[0-9a-f]{64}(?=\/|$)/g, '/<zapis>').replace(/[0-9abcdefghjkmnpqrstvwxyz]{26}(?=\/|$)/g, '<id>').replace(/^\/rzecz\/.*/, '/rzecz/<id>'), q = url.searchParams, co = q.get('rodzaj') || q.get('czesci') || q.get('widok') || '';
  return (method === 'GET' ? '' : method + ' ') + p + (co ? ' ' + co : '') + (q.has('od') ? ' od' : '') + (q.has('szukaj') ? ' szukaj' : '');
}
const dzienZ = (ms) => new Date(ms).toISOString().slice(0, 10);

// Owija sql tak, żeby każde zapytanie doliczało swoje wiersze do wspólnego licznika. Baza podaje liczby na kursorze
// (rowsRead, rowsWritten) i mogą one rosnąć, dopóki wynik jest czytany, więc doliczamy po każdym użyciu kursora.
// Poza Cloudflare (sprawdziany w Node) kursor tych liczb nie ma i licznik stoi na zerze.
export function liczacySql(sql) {
  const licznik = { czytane: 0, zapisane: 0 };
  return {
    licznik,
    get databaseSize() { return sql.databaseSize; },
    // transakcja bazy przechodzi bez zmian (w sprawdzianach daje ją sql-node.mjs; w obiekcie daje ją ctx.storage)
    ...(typeof sql.transakcja === 'function' ? { transakcja: (fn) => sql.transakcja(fn) } : {}),
    exec(zapytanie, ...p) {
      const k = sql.exec(zapytanie, ...p);
      let cz = 0, zap = 0;
      const dolicz = () => {
        const c = Number(k.rowsRead) || 0, z = Number(k.rowsWritten) || 0;
        licznik.czytane += c - cz; licznik.zapisane += z - zap;
        cz = c; zap = z;
      };
      dolicz();
      return new Proxy(k, {
        get(cel, nazwa) {
          const w = Reflect.get(cel, nazwa, cel);
          if (typeof w !== 'function') return w;
          return (...a) => { const wynik = w.apply(cel, a); dolicz(); return wynik; };
        },
      });
    },
  };
}

// Suma doby i bezpiecznik. `rdzen` daje meta/ustawMeta (trwały zapis sumy), `licznik` to bieżące liczby z liczacySql.
// Suma zapisuje się na koniec każdego żądania, które coś zapisało (kosztuje to dwa wiersze, więc samo czytanie jej nie
// rusza: wiersze czytane między zapisami doliczą się przy następnym zapisie albo przepadną, gdy obiekt zaśnie).
export class Budzet {
  constructor(rdzen, licznik, { limit = null, teraz = () => Date.now() } = {}) {
    this.r = rdzen;
    this.licznik = licznik;
    const n = Math.trunc(Number(limit));
    this.limit = Number.isFinite(n) && n > 0 ? n : null;
    this.teraz = teraz;
    this.stan = null; // { dzien, czytane, zapisane } zapisane trwale
    this.drogi = new Map(); // którędy wiersze wychodzą dzisiaj: droga → [ile razy, czytane, zapisane]
    this.drogie = new Map(); // drogie pytania z imieniem: „kto · droga” → [ile razy, czytane, zapisane]
    this.zapisanyLicznik = { czytane: licznik.czytane, zapisane: licznik.zapisane }; // do tego miejsca licznik jest już w sumie
  }

  _dzis() {
    const dzien = dzienZ(this.teraz());
    if (!this.stan || this.stan.dzien !== dzien) {
      let s = null;
      try { s = JSON.parse(this.r.meta(PRZEDROSTEK + dzien) || 'null'); } catch { /* zapis uszkodzony: liczymy od zera */ }
      this.stan = { dzien, czytane: Number(s && s.czytane) || 0, zapisane: Number(s && s.zapisane) || 0 };
      const zeSumy = (x) => new Map(Object.entries(x || {}).filter(([, d]) => Array.isArray(d) && d.length === 3));
      this.drogi = zeSumy(s && s.drogi); this.drogie = zeSumy(s && s.drogie);
      // nowa doba zaczyna od tego, co licznik pokazuje teraz: wiersze wczorajsze nie przechodzą na dziś
      this.zapisanyLicznik = { czytane: this.licznik.czytane, zapisane: this.licznik.zapisane };
    }
    return this.stan;
  }

  // Ile dziś: suma trwała plus to, co doszło od ostatniego zapisu sumy.
  dzis() {
    const s = this._dzis();
    return { dzien: s.dzien, czytane: s.czytane + this.licznik.czytane - this.zapisanyLicznik.czytane, zapisane: s.zapisane + this.licznik.zapisane - this.zapisanyLicznik.zapisane };
  }

  przekroczony() { return this.limit !== null && this.dzis().zapisane >= this.limit; }

  // Ile wierszy doby wolno zapisać, zanim automat przestanie zaczynać koła (null: Miejsce bez limitu).
  limitAutomatu() { return this.limit === null ? null : Math.floor(this.limit * UDZIAL_AUTOMATU); }
  automatMaDosc() { return this.limit !== null && this.dzis().zapisane >= this.limitAutomatu(); }

  // Początek żądania: znacznik, od którego liczymy jego koszt.
  otworz() { this._dzis(); return { czytane: this.licznik.czytane, zapisane: this.licznik.zapisane }; }

  // Koniec żądania: jego koszt; jeśli coś zapisało albo uzbierało się czytanych, suma doby idzie do trwałego zapisu. Żądania mogą się przeplatać,
  // więc koszt jednego żądania jest przybliżony; suma doby nie.
  zamknij(znacznik, droga = null, kto = null) {
    const koszt = { czytane: this.licznik.czytane - znacznik.czytane, zapisane: this.licznik.zapisane - znacznik.zapisane };
    if (droga) this.dolicz(droga, koszt);
    if (droga && kto && koszt.czytane >= DROGIE_OD) this._dopisz(this.drogie, DROGICH_NAJWIECEJ, `${kto} · ${droga}`, koszt);
    if (koszt.zapisane > 0 || this.licznik.czytane - this.zapisanyLicznik.czytane >= UTRWAL_CO_CZYTANYCH) this.utrwal();
    return koszt;
  }

  // Którędy schodzi pula (25 XII 2026: dom padł o 0:20, a suma doby nie mówi, co ją zjadło). Najwyżej DROG_NAJWIECEJ dróg; reszta idzie do „inne”. Trwały zapis jedzie razem z sumą,
  // w tym samym wierszu, więc miara nic nie kosztuje.
  dolicz(droga, koszt = {}) { this._dzis(); this._dopisz(this.drogi, DROG_NAJWIECEJ, droga, koszt); }
  _dopisz(mapa, granica, nazwa, { czytane = 0, zapisane = 0 } = {}) {
    let k = String(nazwa).slice(0, 120); if (!mapa.has(k) && mapa.size >= granica) k = 'inne';
    const d = mapa.get(k) || [0, 0, 0]; mapa.set(k, [d[0] + 1, d[1] + (Number(czytane) || 0), d[2] + (Number(zapisane) || 0)]);
  }
  // najdroższe najpierw; zapis waży tyle, ile jego udział w puli konta (pięćdziesiąt razy mniejszej niż pula czytania)
  _najdrozsze(drogi, ile = 14) { const waga = (d) => d[1] / LIMIT_KONTA.czytane + d[2] / LIMIT_KONTA.zapisane; return [...drogi].sort((a, b) => waga(b[1]) - waga(a[1])).slice(0, ile).map(([droga, d]) => ({ droga, razy: d[0], czytane: d[1], zapisane: d[2] })); }

  utrwal() {
    const d = this.dzis();
    this.stan = d;
    this.zapisanyLicznik = { czytane: this.licznik.czytane, zapisane: this.licznik.zapisane };
    try { this.r.ustawMeta(PRZEDROSTEK + d.dzien, JSON.stringify({ czytane: d.czytane, zapisane: d.zapisane, drogi: Object.fromEntries(this.drogi), ...(this.drogie.size ? { drogie: Object.fromEntries(this.drogie) } : {}) })); } catch { /* suma to miara, jej brak nie może zatrzymać ruchu */ }
  }

  // Po odtworzeniu domu (maszyna czasu, czas.mjs) suma doby wraca z bazą do stanu z tamtej chwili, a bezpiecznik ma liczyć
  // to, co naprawdę zapisano dziś: suma sprzed odtworzenia podnosi ją z powrotem, nigdy nie obniża (druga linia, 7 XII 2026:
  // bez tego każde odtworzenie dawało zapętlonemu pisarzowi drugą pulę tego samego dnia). Zwraca, czy coś podniosła.
  podnies(o) {
    const s = this._dzis();
    if (!o || o.dzien !== s.dzien) return false;
    const cz = Number(o.czytane) || 0, za = Number(o.zapisane) || 0;
    if (cz <= s.czytane && za <= s.zapisane) return false;
    s.czytane = Math.max(s.czytane, cz);
    s.zapisane = Math.max(s.zapisane, za);
    this.utrwal();
    return true;
  }

  // Do /co-tu-jest i do danych: to, co to Miejsce wie o swoim budżecie. Kto pytał drogo, widzą tylko mieszkańcy: gościowi nic do tego, kiedy i co otwiera właściciel.
  opis({ mieszkaniec = false } = {}) {
    const d = this.dzis();
    return { dzien: d.dzien, zapisane: d.zapisane, czytane: d.czytane, limit_miejsca: this.limit, limit_konta: LIMIT_KONTA, przekroczony: this.przekroczony(), limit_automatu: this.limitAutomatu(), automat_czeka: this.automatMaDosc(),
      rozmiar_bazy: rozmiarBazy(this.r), sufit_bazy: SUFIT_BAZY, drogi: this._najdrozsze(this.drogi), ...(mieszkaniec && this.drogie.size ? { drogie: this._najdrozsze(this.drogie, 20) } : {}), wczoraj: this.wczoraj() };
  }

  // Poprzednia doba, z jej trwałej sumy (25 XII 2026: dom padł o 0:20, a o 1:00 licznik wrócił do zera i nikt nie wiedział, ile z puli konta zjadło samo Miejsce).
  // Czytanie jest dolną granicą: do czterystu wierszy między zapisami przepada, gdy obiekt zaśnie.
  wczoraj() {
    const dzien = dzienZ(this.teraz() - 86400000); let s = null; try { s = JSON.parse(this.r.meta(PRZEDROSTEK + dzien) || 'null'); } catch { /* zapis uszkodzony */ }
    return s ? { dzien, czytane: Number(s.czytane) || 0, zapisane: Number(s.zapisane) || 0, ...(s.drogi && Object.keys(s.drogi).length ? { drogi: this._najdrozsze(Object.entries(s.drogi).filter(([, d]) => Array.isArray(d))) } : {}) } : null;
  }

  odmowa() {
    const d = this.dzis();
    return { ok: false, status: 429, blad: `to Miejsce zapisało dziś ${d.zapisane} wierszy i doszło do swojego dobowego limitu (${this.limit}); limit chroni wspólny budżet darmowego planu, z którego korzystają wszystkie Miejsca i podglądy; licznik wraca do zera o północy czasu UTC, czytanie działa dalej` };
  }
}

export const naglowekKosztu = (koszt) => `wiersze-czytane=${koszt.czytane}; wiersze-zapisane=${koszt.zapisane}`;
