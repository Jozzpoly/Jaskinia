// Stan twarzy w domu (8 XII 2026 wieczorem, pomocnik Fable): układy, notatki i kopie właściciela żyją w rzeczy
// stan-jaskini/1 domu, a localStorage zostaje szybką pamięcią tej przeglądarki i trybem gościa.
//
// Czysta logika bez DOM i bez sieci: wszystko, co dotyka świata, przychodzi wstrzyknięte (sprawdzian:
// worker/jaskinia-stan-w-domu.test.mjs). Kod okien (twarz/jaskinia/55-feedback.js) podaje:
//   czytaj()                    -> Promise<rzecz stan-jaskini/1 tej osoby albo null>   (spis z gdzie.czyje)
//   zapisz(cialo, { keepalive }) -> Promise<{ status, odp }>; rzuca przy błędzie sieci     (POST /api/srodowisko/ruch)
//   lokalny()                   -> { stan, kopie }: bieżące jaskinia:v3 i jaskinia:kopie jako obiekty
//   przyjmij(stan, kopie, { pierwszy, przed }) scala stan z domu z lokalnym (jak zapis innej karty) i zapisuje go lokalnie
//   przodek()                   co ta przeglądarka i dom miały wspólne; wzięte przed prośbą o odczyt wraca w przyjmij jako `przed`
//   wysylam(stan)               stan właśnie wychodzi do domu (odpowiedź może już nie zastać tej strony)
//   teraz(), zaplanuj(fn, ms) -> uchwyt, odwolaj(uchwyt), powiedz(kod, szczegoly), nowyOp()
//
// Zasady (pomiar z 8 XII, styk/raport-pomiar.md: jeden zapis rzeczy ok. 23 wiersze bazy, a strona zapisuje stan przy
// każdym ruchu, 34 razy w 4,5 min zwykłej sesji):
// - do domu idzie RZADKO: po OPOZNIENIE_MS ciszy od ostatniej lokalnej zmiany albo od razu przy schowaniu karty;
// - naraz najwyżej jeden zapis w locie, kolejne się łączą; treść identyczna z ostatnio wymienioną nie idzie wcale;
// - 409 (inne urządzenie zapisało): doczytaj rzecz, scal, zapisz z nową wersją i NOWYM op (treść jest już inna);
//   najwyżej PONOWIEN_409 razy;
// - błąd sieci: ta sama treść idzie potem z TYM SAMYM op (dom zna op i nie zapisze drugi raz);
// - 401, 403, 429, inne odmowy i błąd sieci: bez pętli; przerwa rośnie (15 s, 30 s, … do 5 min) i próba wraca dopiero
//   przy następnej zmianie albo schowaniu karty. Po utracie sieci lub niepełnym zapisie także przy powrocie;
// - `wersja` to numer aktu całego domu: porównujemy tylko równość, nigdy nie liczymy na nim.

// 24 XII 2026 z 25 s na 8 s (Opus czatu): ręka Fable przestawiła Start na jednym urządzeniu, a drugie po pierwszym odświeżeniu pokazało
// stary układ, bo pierwsze jeszcze czekało. Tyle trwa odłożenie myszy i wzięcie telefonu; zapis to dalej ok. 23 wiersze, najwyżej jeden na 8 s.
export const OPOZNIENIE_MS = 8000;
// Limit każdej z cech stan i kopie. Osobno liczymy całe żądanie wysyłane przy zamykaniu karty.
export const GRANICA_B = 256 * 1024;
export const naWyjscie = (body) => bajtow(body) < 60000;
export const PONOWIEN_409 = 2;
export const PRZERWA_MS = 15000;
export const PRZERWA_NAJWYZEJ_MS = 5 * 60000;
export const RODZAJ = 'stan-jaskini/1';
export const FORMAT = 'jaskinia:v3';

const enc = typeof TextEncoder === 'function' ? new TextEncoder() : null;
export const bajtow = (x) => { const s = typeof x === 'string' ? x : JSON.stringify(x); return enc ? enc.encode(s).length : s.length; };
// Treść do porównań: bez rev/par, które persistNow nadaje przy każdym zapisie, także gdy nic się nie zmieniło, i bez
// cur/sel (otwarta zakładka i zaznaczony projekt są każdej karty własne: scalanie zostawia je karcie, więc samo przełączenie
// zakładki nie jest powodem do zapisu w domu, a dwa urządzenia nie przerzucają się nimi przy każdym otwarciu).
// Kolejność pól też nie jest treścią: komputer i telefon zbierają te same mapy w różnej kolejności, i dopóki się liczyła, każde
// otwarcie na jednym nadpisywało w domu zapis drugiego (24 XII: 19 zapisów na 20 otwarć, w których nikt niczego nie ruszył).
const uloz = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])) : o);
export function tresc(stan, kopie) {
  const s = uloz(stan);
  if (s && typeof s === 'object') { delete s.rev; delete s.par; delete s.cur; delete s.sel; for (const k of ['notes', 'views', 'czytane', 'ust']) if (k in s) s[k] = uloz(s[k]); }
  return JSON.stringify({ s, k: kopie ?? null });
}
export function losowyOp() {
  const r = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return ('jks-' + Date.now().toString(36) + '-' + r).slice(0, 60);
}

export function stanWDomu(o) {
  const { czytaj, zapisz, lokalny, przyjmij, przodek = () => null, teraz = () => Date.now(), zaplanuj = (f, ms) => setTimeout(f, ms), odwolaj = (u) => clearTimeout(u),
    powiedz = () => {}, nowyOp = losowyOp, waga = bajtow, lzejszy = null, czyje, nazwa = 'Jaskinia', urzadzenie = '', opoznienie = OPOZNIENIE_MS, granica = GRANICA_B } = o;
  if (typeof czyje !== 'string' || !czyje) throw new Error('stanWDomu: czyje (imię właściciela) jest wymagane');
  const s = {
    gotowy: false, id: null, wersja: null, ostatnia: null, brudne: false, timer: null, wLocie: null, ponow: false,
    czeka: null,            // { tresc, op }: treść, która nie doszła przez błąd sieci, i jej op (ponawiamy tym samym)
    przerwaDo: 0, porazek: 0, wznow: false, zaDuzo: null, licznik: { zapisow: 0, odczytow: 0, kolizji: 0, odmow: 0, bledowSieci: 0 },
  };

  // Odpowiedź wyrosła z tego, co było wspólne, gdy szła prośba. Przodek z chwili jej powrotu bywa nowszy od niej: druga karta tej samej
  // przeglądarki zdążyła w tym czasie zapisać w domu nową notatkę, więc odpowiedź, w której jej nie ma, wyglądała na „dom ją usunął” (25 XII).
  async function odczytaj() { const przed = przodek(); s.licznik.odczytow++; return { r: await czytaj(), przed }; }
  function odczytano(r, pierwszy, przed) {
    if (!r || typeof r !== 'object' || !r.cechy) return false;
    s.id = r.id; s.wersja = r.wersja;
    // `wspolny`: co mówi sam stan w domu, gdy do scalenia przyszło więcej, bo któryś pulpit poszedł dalej niż stan (pulpity-w-domu.mjs). Wspólne jest to, i to dom ma
    przyjmij(r.cechy.stan, r.cechy.kopie, { pierwszy: !!pierwszy, przed, ...(r.wspolny ? { wspolny: r.wspolny } : {}) });
    s.ostatnia = tresc(r.wspolny || r.cechy.stan, r.cechy.kopie);
    return true;
  }

  async function start() {
    try {
      const d = await odczytaj();
      odczytano(d.r, true, d.przed);
    } catch (e) {
      // dom nie odpowiedział: strona działa na stanie lokalnym, a zapis spróbuje przy następnej zmianie
      przerwij('siec', e);
    }
    s.gotowy = true;
    // Brak rzeczy w domu: pierwszy zapis ją założy (po ciszy jak każdy inny). Gdy lokalny stan różni się od domowego, też.
    if (tresc(lokalny().stan, lokalny().kopie) !== s.ostatnia) brudne();
    return { id: s.id, wersja: s.wersja };
  }

  function brudne() {
    s.brudne = true;
    if (s.timer) odwolaj(s.timer);
    s.timer = zaplanuj(() => { s.timer = null; wyslij(); }, s.wznow ? Math.max(opoznienie, s.przerwaDo - teraz()) : opoznienie);
  }
  function schowaj() {
    if (s.timer) { odwolaj(s.timer); s.timer = null; }
    return wyslij({ keepalive: true });
  }
  function przerwij(dlaczego, szczegoly) {
    s.wznow = dlaczego === 'siec' || dlaczego === 'pulpit-czeka';
    s.porazek++;
    s.przerwaDo = teraz() + Math.min(PRZERWA_NAJWYZEJ_MS, PRZERWA_MS * 2 ** (s.porazek - 1));
    powiedz(dlaczego, szczegoly);
  }

  function wyslij(opcje = {}) {
    if (!s.gotowy) return Promise.resolve('nie-gotowy');
    if (s.wLocie) { s.ponow = true; return s.wLocie; }
    s.wLocie = proba(opcje, 0).finally(() => {
      s.wLocie = null;
      if (s.ponow) { s.ponow = false; if (s.brudne) brudne(); }
    });
    return s.wLocie;
  }

  // Strona stoi otwarta, a on wraca do niej ręką po chwili ciszy: drugie urządzenie mogło w tym czasie coś zmienić. Dotąd dowiadywała się o tym dopiero przy własnym zapisie, więc okno zamknięte na
  // telefonie stało na komputerze, aż coś tam ruszył (Grok Bot, 25 XII 2026: „zamknięte okno wraca”). Jeden odczyt, nie częściej niż co `odstep`; gdy sami mamy coś do wysłania, zapis i tak się z tamtym zejdzie
  // Jedna okazja po powrocie. Gdy karta wraca jeszcze w trakcie zapisu, czekamy na jego wynik.
  function wznowPoPowrocie() {
    if (!s.gotowy || s.wLocie || !s.brudne || !s.wznow || s.timer) return Promise.resolve('nie-teraz');
    const ile = s.przerwaDo - teraz();
    if (ile <= 0) return wyslij();
    s.timer = zaplanuj(() => { s.timer = null; wyslij(); }, ile);
    return Promise.resolve('nie-teraz');
  }
  function dogladnij(odstep = 30000) {
    if (s.wLocie) return s.wLocie.then(wznowPoPowrocie);
    if (s.brudne) return wznowPoPowrocie();
    if (!s.gotowy || !s.id || teraz() < s.przerwaDo || teraz() - (s.dogladane || 0) < odstep) return Promise.resolve('nie-teraz');
    s.dogladane = teraz();
    s.wLocie = (async () => {
      let d; try { d = await odczytaj(); } catch (e) { przerwij('siec', e); return 'blad-sieci'; }
      if (d.r && d.r.id === s.id && d.r.wersja === s.wersja) return 'bez-zmian';
      if (!odczytano(d.r, false, d.przed)) return 'brak';
      if (tresc(lokalny().stan, lokalny().kopie) !== s.ostatnia) s.brudne = s.ponow = true;
      return 'przyjete';
    })().finally(() => { s.wLocie = null; if (s.ponow) { s.ponow = false; if (s.brudne) brudne(); } });
    return s.wLocie;
  }

  async function proba(opcje, kolizji) {
    if (teraz() < s.przerwaDo) return 'przerwa';
    const l = lokalny();
    // z pulpitami liczy się to, co naprawdę idzie; co się nie mieści, idzie bez tekstów notatek w zapisanych układach (pulpity-w-domu.mjs)
    const caly = l.stan, lekki = lzejszy && caly && waga(caly, l.kopie) > granica ? lzejszy(caly, granica, l.kopie) : null;
    if (lekki) l.stan = lekki.stan;
    const t = tresc(l.stan, l.kopie);
    if (t === s.ostatnia) { s.brudne = false; return 'bez-zmian'; }
    if (waga(l.stan, l.kopie) > granica) {
      if (s.zaDuzo !== t) { s.zaDuzo = t; powiedz('za-duzy', { bajtow: waga(l.stan, l.kopie), granica }); }
      return 'za-duzy';
    }
    if (lekki && lekki.bez.length && s.bezTekstow !== lekki.bez.join('\n')) { s.bezTekstow = lekki.bez.join('\n'); powiedz('bez-tekstow', { zapisy: lekki.bez }); }
    const cechy = { nazwa, czyje, format: FORMAT, stan: l.stan, urzadzenie, zapisano: new Date(teraz()).toISOString() };
    if (l.kopie !== undefined && l.kopie !== null) {
      if (waga(l.kopie) > granica) { if (s.zaDuzo !== 'k' + t) { s.zaDuzo = 'k' + t; powiedz('kopie-za-duze', { bajtow: waga(l.kopie), granica }); } }
      else cechy.kopie = l.kopie;
    }
    const op = s.czeka && s.czeka.tresc === t ? s.czeka.op : nowyOp();
    s.czeka = { tresc: t, op };
    const cialo = { op, co: 'poloz', rodzaj: RODZAJ, cechy, ...(s.id ? { rzecz: s.id, wersja: s.wersja } : {}) };
    s.brudne = false;
    let w;
    try {
      s.licznik.zapisow++;
      if (o.wysylam) o.wysylam(l.stan); // zanim dom odpowie: strona, którą człowiek właśnie odświeża, odpowiedzi już nie usłyszy, a następna ma poznać w domu swój własny stan
      w = await zapisz(cialo, { keepalive: !!opcje.keepalive });
    } catch (e) {
      s.licznik.bledowSieci++;
      s.brudne = true; // treść nie doszła: przy następnej okazji ta sama treść z tym samym op
      przerwij('siec', e);
      return 'blad-sieci';
    }
    const odp = (w && w.odp) || {};
    const status = (w && w.status) || 0;
    if (status >= 200 && status < 300 && odp.ok !== false) {
      if (typeof odp.rzecz === 'string') s.id = odp.rzecz;
      if (odp.wersja !== undefined) s.wersja = odp.wersja;
      s.ostatnia = t; s.czeka = null; s.porazek = 0; s.przerwaDo = 0;
      if (o.zapisano) o.zapisano(w.stanDomu || l.stan, l.kopie); // to, co dom ma teraz: przodek następnego scalenia
      if (w.niepelne) { s.ostatnia = null; s.brudne = true; przerwij('pulpit-czeka', null); } // jakiś pulpit nie doszedł: wraca przy następnej okazji
      return odp.powtorzone ? 'powtorzone' : 'zapisane';
    }
    if (status === 409) {
      s.licznik.kolizji++;
      s.czeka = null; // po scaleniu treść będzie inna: nowy op
      if (kolizji >= PONOWIEN_409) { s.brudne = true; przerwij('kolizja', odp); return 'kolizja'; }
      let d = null;
      try { d = await odczytaj(); } catch (e) { s.brudne = true; przerwij('siec', e); return 'blad-sieci'; }
      if (!odczytano(d.r, false, d.przed)) {
        // dom powiedział, że rzecz jest, ale spis jej nie oddał: bierzemy id i wersję z odpowiedzi 409
        if (typeof odp.rzecz === 'string') s.id = odp.rzecz;
        if (odp.wersja !== undefined) s.wersja = odp.wersja;
      }
      return proba(opcje, kolizji + 1);
    }
    s.licznik.odmow++;
    s.brudne = true;
    przerwij(status === 401 || status === 403 ? 'odmowa' : status === 429 ? 'za-czesto' : 'blad', { status, odp });
    return 'odmowa';
  }

  return { start, brudne, schowaj, wyslij, dogladnij, get stan() { return { ...s, czeka: s.czeka && { op: s.czeka.op } }; } };
}
