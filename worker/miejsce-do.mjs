// Durable Object Miejsca: jedna instancja na przestrzeń, z własną bazą SQLite. Status: próba (TYMCZASOWE.md).
// Wzięte z dawcy `claude/miejsce-wspolne-2026-11-11` (11 XI 2026) do kroku 1 rdzenia (15 XI 2026).
// Względem dawcy wypadł most do repozytorium agentów (alarm i `most.mjs`): krok 1 ma stały budżet czterech
// punktów i most do niego nie należy. W `miejsce.mjs` zostały po nim metody i zamknięta ścieżka `most/…`;
// nikt ich stąd nie woła. Zostają do decyzji, czy most wraca, czy znika (wpis w TYMCZASOWE.md).
// Zwykła klasa z fetch(), bez importu cloudflare:workers, żeby testy w Node mogły ładować moduł główny.
// Cloudflare trzyma tę bazę po stronie serwera, z odtworzeniem do dowolnej chwili z ostatnich 30 dni
// (point-in-time recovery dla Durable Objects z SQLite).
import { Rdzen, obsluzMiejsce, WLASCICIEL as WLASCICIEL_DOMU } from './miejsce.mjs';
import { Srodowisko, AUTOMAT, CZYTELNIK_PODGLADU } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { obejdz, PROBA } from './obserwator.mjs';
import { przebiegWersji, poraNaWersje, wersjePoPushu } from './wersje.mjs';
import { WLASCICIEL as WLASCICIEL_GITHUBA } from './fakty.mjs';
import { liczacySql, Budzet, naglowekKosztu, drogaZadania } from './budzet.mjs';
import { stanGniazda, ADRES_ZYWEGO, przyjmijGniazdo, przyjmijWiadomosc, poZamknieciu, rozglos, rozglosWszystkim, zadzwon, zrobMiejsce } from './zywe.mjs';
import { rzutOka, KLUCZ_PCHNIEC } from './rzut.mjs';
import { ADRES_DRZWI, obsluzDrzwi, poswiadczeniaDrzwi, ADRES_SESJI_WEWN, sesjaZZetonow } from './drzwi-http.mjs';
import { ADRES_AGENTOW, ADRES_AGENTA_WEWN, obsluzAgentow, agentZTokenu } from './agenci.mjs';
const GNIAZD_NA_IMIE = 8;
import { czytajPosSesji } from './drzwi.mjs';
import { ADRES_JASKINI, DaneJaskini, KLUCZ_SPRAWDZONE } from './jaskinia-dane.mjs';
import { PokojPracy, idPokoju, nazwaDomu, PRZEDROSTEK as POKOJ, ADRES_PRACY_WEWN } from './pokoj.mjs';
import { ADRES_ROZMOWY, dociagnij, rozmowa, przyjmijZAkcji } from './rozmowa.mjs';
import { wydajNarzedzia, wydanieCzeka } from './wydania.mjs';
import { ADRES_CZASU, ZASIEG_MS, KLUCZ_WERSJI, JAK as JAK_CZASU, punkty, dopiszPunkt, celOdtworzenia, sladOdtworzenia, powodBrakuChwili, staryNumer } from './czas.mjs';

const MINUTA_MS = 60 * 1000;
// Plik starej Jaskini zmienia się zwykle dwa razy na dobę: gdy koło gałęzi jest domknięte i nic się nie zmieniło,
// zaglądamy do niego co godzinę, a nie co kilka minut.
const SPOKOJNE_KOLO_MIN = 60;
// Gdy dom liczy commity pierwszy raz (ok. 180 zapytań, a jedno koło ma 50 podżądań), następne koło przychodzi po 2 minutach,
// a nie po 30: pierwsze przeliczenie trwa wtedy kilkanaście minut zamiast kilku godzin. Potem zwykły rytm.
const KOLO_LICZENIA_MIN = 2;
// Gdy automat zużył swój udział w dobie, fakty czekają do północy UTC, a z nimi wiadomość o pushu. Wersje gier pytają wtedy same: przebieg bez zmian
// zapisuje jeden wiersz, z nową wersją najwyżej SUFIT_WIERSZY. Bez tego gra wydana wieczorem, po dniu pełnym pisania, nie dochodziła do „Zagraj”
// (23 XII 2026: Jozz grał w wersję sprzed godziny, choć nowa stała pod adresem; znalazł Opus czatu).
const WERSJE_BEZ_RZUTU_MIN = 20;
const SEN_OBSERWATORA_MS = 24 * 60 * MINUTA_MS; // po dobie bez żadnego żądania i otwartego gniazda budzik zasypia do następnego wejścia (poz. 201)
// Rytm żywego domu (A1, 10 XII 2026, Opus Code na prośbę Fable: „dane nie starsze niż próg wyliczony z budżetu”). Działa tylko
// pod jego adresem (nie na podglądzie), z tokenem GitHuba i z OBSERWATOR_RZUT_MIN w ustawieniach; gdzie indziej wszystko po
// staremu. Co RZUT minut rzut oka (rzut.mjs: jedno zapytanie GraphQL, ok. 3 zapisane wiersze z budzikiem i sumą doby); pełne
// obejście (ok. 2 200 czytanych, 23 zapisane) co pół godziny, po wykrytym pushu najwyżej co 5 minut i raz jeszcze 5 minut po
// zmianie, bo CI kończy się zwykle chwilę po pushu. Dom pod jego adresem nie zasypia: poz. 201 to brak płatnych usług i brak
// psucia w ciszy, a darmowy plan nie kosztuje nic; koszt ciszy to ok. 2,2% dobowej puli zapisów konta i 1,2% odczytów
// (rachunek w docs/dane-jaskini.md). Gdy to Miejsce przeczyta w dobie ponad CIASNO_CZYTANYCH wierszy, rytm zwalnia.
const RZUT_MIN = 2;
const OKRES_PELNY_MIN = 30;
const ODSTEP_PELNYCH_MIN = 5;
const DOGON_MIN = 5;
const CIASNO_CZYTANYCH = 400000;
const CIASNO_RZUT_MIN = 5;
const CIASNO_ODSTEP_MIN = 15;
const OSTATNIE_PELNE = 'obserwator:pelne';
const DOGON = 'obserwator:dogon';
const POTWIERDZONE = 'obserwator:potwierdzone';
const ADRES_MIEJSCA = 'miejsce:adres';
const OSTATNIA_OBECNOSC = 'miejsce:ostatnia_obecnosc';
const odmowa = (o) => new Response(JSON.stringify(o), { status: o.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const odpowiedz = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const iso = (ms) => new Date(ms).toISOString();

export class Miejsce {
  constructor(ctx, env = {}) {
    this.ctx = ctx;
    this.env = env;
    // Ta sama klasa pod nazwą „praca:<id>” to pokój jednej pracy (pokoj.mjs), nie dom: nie zasiewa, nie ma obserwatora ani drzwi.
    const praca = idPokoju(ctx.id && ctx.id.name);
    if (praca) {
      // Pokój ma własną bazę z tej samej puli konta, a licznik domu jej nie widzi: ile przeczytał i zapisał, mówi przy każdym pytaniu do domu (budzet.mjs, dolicz)
      const sql = liczacySql(ctx.storage.sql); let bylo = { czytane: 0, zapisane: 0 }; const zuzyl = () => { const l = sql.licznik, o = [l.czytane - bylo.czytane, l.zapisane - bylo.zapisane]; bylo = { ...l }; return o.join(','); };
      this.pokoj = new PokojPracy({ id: praca, sql, ...(typeof ctx.storage.transactionSync === 'function' ? { naraz: (f) => ctx.storage.transactionSync(f) } : {}), gniazda: () => (typeof ctx.getWebSockets === 'function' ? ctx.getWebSockets() : []), przyjmijGniazdo: typeof ctx.acceptWebSocket === 'function' ? (ws) => ctx.acceptWebSocket(ws) : null, ping: typeof ctx.getWebSocketAutoResponseTimestamp === 'function' ? (ws) => ctx.getWebSocketAutoResponseTimestamp(ws) : null,
        wlasciciel: env.WLASCICIEL || WLASCICIEL_DOMU, budzik: async (t) => ctx.storage.setAlarm(t), wTle: (p) => { if (typeof ctx.waitUntil === 'function') ctx.waitUntil(p); },
        dom: (sciezka, { kto, cialo = null, bajty = null, typ = null, wewn = false }) => env.MIEJSCE.get(env.MIEJSCE.idFromName(nazwaDomu(env))).fetch(new Request('https://miejsce' + sciezka, { method: bajty !== null || cialo !== null ? 'POST' : 'GET', headers: { 'x-kto': kto, 'x-pokoj-koszt': zuzyl(), ...(wewn ? { 'x-wewnetrzne': 'tak' } : {}), ...(bajty !== null ? { 'content-type': typ || 'application/octet-stream' } : cialo !== null ? { 'content-type': 'application/json' } : {}) }, body: bajty !== null ? bajty : cialo !== null ? JSON.stringify(cialo) : undefined })) });
      try { if (typeof WebSocketRequestResponsePair === 'function' && typeof ctx.setWebSocketAutoResponse === 'function') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch { /* bez tej wygody kanał działa dalej */ }
      return;
    }
    // Maszyna czasu (czas.mjs): zakładka sprzed migracji, które robi konstruktor Rdzenia. Punkt "przed pierwszym ruchem
    // wersji kodu" ma obejmować także migrację schematu (druga linia Fable, F1, 7 XII 2026). Na Cloudflare start czeka pod
    // blockConcurrencyWhile, więc żadne żądanie nie wejdzie przed nim; bez tej możliwości (Node) start jest jak dotąd.
    const st = ctx.storage;
    if (st && typeof st.getCurrentBookmark === 'function' && typeof ctx.blockConcurrencyWhile === 'function') {
      this._gotowe = ctx.blockConcurrencyWhile(async () => {
        try { this._zakladkaStartu = await st.getCurrentBookmark(); } catch { /* punkt wersji weźmie zakładkę później */ }
        this._poczatek(ctx, env);
      });
    } else this._poczatek(ctx, env);
  }

  _poczatek(ctx, env) {
    // Każde zapytanie do bazy dolicza swoje wiersze do licznika: z niego jest koszt żądania i suma doby (budzet.mjs).
    this.sql = liczacySql(ctx.storage.sql);
    // Kto jest właścicielem, mówi ustawienie Workera (WLASCICIEL), nie kod.
    // Czynność pisząca wiele wierszy idzie w transakcji obiektu: wyjątek w połowie cofa całą (jądro, wTransakcji).
    this.rdzen = new Rdzen(this.sql, { wlasciciel: env.WLASCICIEL, transakcja: typeof ctx.storage.transactionSync === 'function' ? (fn) => ctx.storage.transactionSync(fn) : null });
    this.srod = new Srodowisko(this.rdzen, { podglad: this._podglad });
    this.daneJaskini = new DaneJaskini(env.WERSJA_KODU && env.WERSJA_KODU.id);
    // Dobowy limit zapisów tego Miejsca (BUDZET_ZAPISOW_NA_DOBE); bez ustawienia Miejsce tylko liczy.
    this.budzet = new Budzet(this.rdzen, this.sql.licznik, { limit: env.BUDZET_ZAPISOW_NA_DOBE });
    this.budzet.dolicz('rozruch obiektu', this.sql.licznik); // co kosztuje samo obudzenie domu, zanim ktokolwiek o coś zapyta
    this.zasiane = null;
    this.alarmSprawdzony = false;
    this.host = null;
    // Samo "ping" dostaje "pong" bez budzenia obiektu: strona sprawdza tak, czy połączenie na żywo jeszcze stoi.
    try {
      if (typeof WebSocketRequestResponsePair === 'function' && typeof ctx.setWebSocketAutoResponse === 'function') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    } catch { /* bez tej wygody kanał działa dalej */ }
    this.gotowy = true;
  }

  get _podglad() { return this.env.PODGLAD === 'tak'; }

  // Imiona z kluczy wchodzą do danych, zanim ktokolwiek zrobi pierwszy ruch. Dwa powody, oba znalezione w pracy:
  // czytający nie ma widzieć w historii imienia, którego nie ma wśród uczestników (uwaga sędziego, 17 XI), a od
  // 17 XI prawa bierze się z rzeczy uczestnika, więc BEZ tego zasiewu uczestnik z poprawnym kluczem nie miałby
  // praw wcale. Dlatego zasiew stoi też na otwarciu kanału na żywo, które wcześniej omijało tę ścieżkę w całości.
  async _poznaj(request) {
    const zKluczy = (request.headers.get('x-imiona') || '').split(',');
    // Na podglądzie czytający bez klucza jest uczestnikiem, bo klucz uczestnika stoi tam jawnie na stronie. Do 17 XI
    // brało się to z tego, że KAŻDE imię dostawało rolę agenta; teraz prawa są z danych, więc ten wyjątek musi być
    // zapisany jako dana - imieniem `podglad`, które poza podglądem nie powstaje.
    if (this._podglad) zKluczy.push(CZYTELNIK_PODGLADU);
    const imiona = zKluczy.filter((i) => /^[a-z][a-z0-9_-]{0,39}$/.test(i) && i !== this.rdzen.wlasciciel && i !== AUTOMAT);
    this.znani ??= new Set();
    const nowi = imiona.filter((i) => !this.znani.has(i));
    if (!nowi.length) return;
    await this.srod.zasiej(nowi.map((imie) => ({ nazwa: 'uczestnik-' + imie, rodzaj: 'uczestnik/1', cechy: { imie, rola: 'agent',
      opis: imie === CZYTELNIK_PODGLADU ? 'Czytający bez klucza na podglądzie. Jest uczestnikiem, bo klucz uczestnika stoi na podglądzie jawnie na stronie; w Miejscu właściciela ta rzecz nie powstaje.' : 'Uczestnik znany z klucza ustawionego przez właściciela.' } })));
    nowi.forEach((i) => this.znani.add(i));
  }

  // Czym kanał na żywo patrzy na rzecz: dokładnie tymi okularami co spis i adres rzeczy. Obecność niesie
  // identyfikator rzeczy, przy której ktoś siedzi, więc musi pytać o prawa tam, gdzie one stoją — w środowisku.
  get _widac() { return (kto, id) => this.srod.rzecz(id, { dla: kto || null }) !== null; }
  // Czy imię z klucza ma tu wstęp: klucz dowodzi, kim ktoś jest, a prawa stoją w danych (rzecz uczestnika).
  // Gniazdo otwarte ciastkiem drzwi niesie też poświadczenie sesji: wstęp ma tylko tak długo jak ono (znalezisko 5).
  get _maWstep() { return (kto, s) => this.srod.rola(kto) !== 'zwiedzajacy' && (!s || !s.pos || this._poswiadczenieZyje(s.pos)); }

  // Zasiew środowiska: jeden na instancję, kolejne wejścia czekają na ten sam.
  _zasiew() {
    this.zasiane ??= this.srod.zasiej(ziarna({ wlasciciel: this.rdzen.wlasciciel })).catch((e) => { this.zasiane = null; throw e; });
    return this.zasiane;
  }

  // Pod jakim adresem stoi to Miejsce. Alarm nie ma żądania, z którego dałoby się to odczytać, więc adres z ostatniego
  // wejścia zostaje w zapisie (jeden zapis, gdy się zmieni).
  _zapamietajAdres(request) {
    let host = null;
    try { host = new URL(request.headers.get('x-origin') || request.url).host.toLowerCase(); } catch { /* bez adresu zostaje poprzedni */ }
    if (!host || host === this.host) return;
    this.host = host;
    try { if (this.rdzen.meta(ADRES_MIEJSCA) !== host) this.rdzen.ustawMeta(ADRES_MIEJSCA, host); } catch { /* adres to wygoda dla alarmu */ }
  }

  // Ślad ostatniego ważnego wejścia (co najwyżej raz na 15 minut): używany wyłącznie do uśpienia budzika obserwatora
  // po 24h ciszy. Pisany tylko tam, gdzie obserwator ma wstęp, po sprawdzeniu sesji i gdy budżet zapisów nie jest
  // przekroczony (druga linia Neona, 27 XI 2026).
  _odnotujObecnosc() {
    if (!this._wolnoObserwatorowi()) return; // obecność służy wyłącznie uśpieniu budzika
    const teraz = this.rdzen.teraz();
    if (this.ostatniaObecnosc && teraz - this.ostatniaObecnosc < 15 * MINUTA_MS) return;
    if (this.budzet.przekroczony()) return;
    this.ostatniaObecnosc = teraz;
    try {
      const wMeta = Number(this.rdzen.meta(OSTATNIA_OBECNOSC)) || 0;
      if (teraz - wMeta >= 15 * MINUTA_MS) this.rdzen.ustawMeta(OSTATNIA_OBECNOSC, String(teraz));
    } catch { /* obecność to wygoda dla uśpienia alarmu */ }
  }

  _host() {
    if (!this.host) { try { this.host = this.rdzen.meta(ADRES_MIEJSCA) || null; } catch { /* nieznany */ } }
    return this.host;
  }

  // Obserwator chodzi tylko tam, gdzie go wpuszczono. Każdy podgląd gałęzi ma własną bazę, a pierwsze koło faktów to
  // kilkanaście tysięcy zapisanych wierszy ze wspólnego dobowego limitu konta: gdyby chodził na każdym podglądzie,
  // kilka gałęzi jednego dnia zatrzymałoby zapis wszędzie. OBSERWATOR_ADRESY to początki nazw hosta po przecinku
  // (np. "fable-srodowisko-"); bez tego ustawienia obserwator chodzi wszędzie, gdzie OBSERWATOR=tak.
  _wolnoObserwatorowi() {
    if (this.env.OBSERWATOR !== 'tak') return false;
    const lista = String(this.env.OBSERWATOR_ADRESY || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!lista.length) return true;
    const host = this._host();
    return !!host && lista.some((poczatek) => host.startsWith(poczatek));
  }

  // Obejście obserwatora faktów z ustawieniami Workera. Token tylko z env, nigdy z danych. Adres pliku faktów starej
  // Jaskini (drugie źródło, gdy API GitHuba odmawia) też z env; `dodatkowe` to to, co podały drzwi ręczne (np. ileRepoNaRaz).
  _obejdz(dodatkowe = {}) {
    return obejdz(this.srod, { owner: this.env.OBSERWATOR_WLASCICIEL || WLASCICIEL_GITHUBA, token: this.env.GITHUB_DANE_TOKEN || null, biblioteka: this.env.OBSERWATOR_BIBLIOTEKA || null, licznik: this.sql.licznik, ...dodatkowe });
  }

  // Wersje do zagrania (N5, wersje.mjs): osobne obudzenie co kilka godzin i po pushu, tylko z ustawieniem WERSJE=tak (wrangler.jsonc). Idzie zamiast
  // obejścia faktów w tym jednym obudzeniu (każde wywołanie ma 50 podżądań, obejście bierze je prawie wszystkie), a następne
  // obudzenie przychodzi po minucie, więc fakty nie czekają. Token tylko z env, jak u obserwatora.
  _wersjeNaCzasie(bezRzutu = false) {
    if (this.env.WERSJE !== 'tak') return false;
    // bezpiecznik w pamięci instancji: przebieg, który nie zapisał bramki, nie wraca przy każdym obudzeniu (co minutę), tylko po godzinie
    if (this._wersjeBlokadaDo && this.rdzen.teraz() < this._wersjeBlokadaDo) return false;
    // świeży dom zbiera najpierw fakty: bez repozytorium wersja nie ma przy czym leżeć, a przebieg, który go nie znalazł, czekałby sześć godzin
    try { return poraNaWersje(this.rdzen, this.rdzen.teraz(), bezRzutu ? WERSJE_BEZ_RZUTU_MIN * MINUTA_MS : undefined) && this.rdzen.meta(PROBA) != null; } catch { return false; }
  }

  async _wersje() {
    const teraz = this.rdzen.teraz();
    let w = null;
    try { w = await przebiegWersji(this.srod, { fetchFn: (...a) => fetch(...a), token: this.env.GITHUB_DANE_TOKEN || null, teraz, licznik: this.sql.licznik }); }
    finally { if (!w || !w.stan_zapisany) this._wersjeBlokadaDo = teraz + 60 * MINUTA_MS; }
    return w;
  }

  // Co ile minut budzi się obserwator: domyślnie 30, nie rzadziej niż raz na dobę i nie częściej niż co 5 minut.
  _coMinut() {
    const n = Number(this.env.OBSERWATOR_CO_MIN);
    return Number.isFinite(n) && n > 0 ? Math.min(1440, Math.max(5, n)) : 30;
  }

  // Żywy dom: pod jego adresem, z tokenem i z rytmem rzutu w ustawieniach (zob. RZUT_MIN). Podgląd nigdy: każdy ma własną bazę,
  // a budzik bez snu na kilku podglądach zjadałby wspólną pulę konta (AGENTS.md, pkt 13).
  _zywyDom() {
    return !this._podglad && !!this.env.GITHUB_DANE_TOKEN && this.env.OBSERWATOR_RZUT_MIN != null && String(this.env.OBSERWATOR_RZUT_MIN).trim() !== '';
  }

  _coMinutRzutu() {
    const n = Number(this.env.OBSERWATOR_RZUT_MIN);
    return Number.isFinite(n) && n > 0 ? Math.min(30, Math.max(1, n)) : RZUT_MIN;
  }

  // Dom potwierdził z GitHuba, że ma bieżące commity: chwila w meta (jeden wiersz) i w pamięci dokumentu Jaskini.
  _potwierdz(teraz) {
    const iso = new Date(teraz).toISOString();
    try { this.rdzen.ustawMeta(KLUCZ_SPRAWDZONE, iso); } catch { /* chwila potwierdzenia to miara, nie warunek */ }
    this.daneJaskini.potwierdzone(iso);
  }

  // Jedno obudzenie żywego domu: rzut oka albo pełne obejście. Zwraca, za ile milisekund ma przyjść następne.
  async _rytmZywy() {
    const teraz = this.rdzen.teraz();
    const ciasno = (Number(this.budzet.dzis().czytane) || 0) > CIASNO_CZYTANYCH;
    const rzutMs = (ciasno ? Math.max(CIASNO_RZUT_MIN, this._coMinutRzutu()) : this._coMinutRzutu()) * MINUTA_MS;
    const odstepMs = (ciasno ? CIASNO_ODSTEP_MIN : ODSTEP_PELNYCH_MIN) * MINUTA_MS;
    const ostatnie = Number(this.rdzen.meta(OSTATNIE_PELNE)) || 0;
    const dogon = Number(this.rdzen.meta(DOGON)) || 0;
    const bylaMapa = !!this.rdzen.meta(KLUCZ_PCHNIEC);
    const r = await rzutOka({ fetchFn: (...a) => fetch(...a), token: this.env.GITHUB_DANE_TOKEN, owner: this.env.OBSERWATOR_WLASCICIEL || WLASCICIEL_GITHUBA, czytaj: (k) => this.rdzen.meta(k) });
    const zmiana = r.ok && r.zmiany.length > 0;
    const pora = teraz - ostatnie >= OKRES_PELNY_MIN * MINUTA_MS || (dogon > 0 && teraz >= dogon);
    if (!pora && !zmiana) {
      // nic nie wypchnięto od pełnego obejścia, które policzyło wszystko: stan z GitHuba jest potwierdzony na tę chwilę
      if (r.ok && this.rdzen.meta(POTWIERDZONE) === '1') this._potwierdz(teraz);
      return rzutMs;
    }
    // seria pushów to jedno obejście: zmiana poczeka na odstęp (mapa pushów zostaje stara, więc następny rzut ją zobaczy)
    if (!pora && teraz - ostatnie < odstepMs) return Math.max(MINUTA_MS, Math.min(rzutMs, ostatnie + odstepMs - teraz));
    const w = await this._obejdz();
    this.rdzen.ustawMeta(OSTATNIE_PELNE, String(teraz));
    const c = w && w.commity;
    const pewne = !!(w && w.ok && c && Array.isArray(c.luki) && !c.luki.length && !c.w_toku);
    // mapa pushów idzie do domu po każdym udanym obejściu, także niepełnym: inaczej jedna uparta luka budziłaby pełne obejście
    // co 5 minut przez całą dobę; to, czego nie policzono, łapie następne pełne obejście, a pasek pokazuje rosnący wiek
    if (r.ok && w && w.ok) this.rdzen.ustawMeta(KLUCZ_PCHNIEC, JSON.stringify(r.mapa));
    if ((this.rdzen.meta(POTWIERDZONE) === '1') !== pewne) this.rdzen.ustawMeta(POTWIERDZONE, pewne ? '1' : '0');
    if (pewne) this._potwierdz(teraz);
    // dogonienie tylko po prawdziwym pushu: pierwszy rzut oka po starcie („wszystko nowe”, bo mapy jeszcze nie było) go nie robi
    if (zmiana && bylaMapa) {
      this.rdzen.ustawMeta(DOGON, String(teraz + DOGON_MIN * MINUTA_MS));
      if (this.env.WERSJE === 'tak') wersjePoPushu(this.srod, r.zmiany, teraz); // nowa wersja do zagrania w kilka minut
    } else if (dogon) this.rdzen.ustawMeta(DOGON, '0');
    const liczy = !!(c && c.w_toku > 0 && c.nowe > 0);
    return liczy ? KOLO_LICZENIA_MIN * MINUTA_MS : rzutMs;
  }

  // Dzwonek danych Jaskini: odcisk dokumentu i chwila potwierdzenia do każdego otwartego połączenia, tylko gdy coś z tego się
  // zmieniło. Dokument składa się tu tylko wtedy, gdy ktoś słucha (bez połączeń nic nie czyta bazy). `ws`: jedno połączenie,
  // które właśnie weszło (dostaje stan od razu, żeby nie przegapić zmiany między pobraniem dokumentu a otwarciem kanału).
  _dzwonekJaskini(ws = null) {
    const gniazda = ws ? [ws] : this._gniazda();
    if (!gniazda.length) return 0;
    const o = this.daneJaskini.stan(this.rdzen, this.srod);
    if (o.status !== 200) return 0;
    const w = { t: 'jaskinia', odcisk: o.odcisk, sprawdzone: o.sprawdzone || null };
    if (!ws) {
      const klucz = w.odcisk + '|' + w.sprawdzone;
      if (klucz === this._ostatniDzwonek) return 0;
      this._ostatniDzwonek = klucz;
    }
    return rozglosWszystkim(gniazda, w);
  }

  // Pierwszy alarm: po zasiewie, gdy obserwator ma tu wstęp i nikt jeszcze nie ustawił alarmu. Wszystko, co dotyka
  // alarmów, jest opcjonalne: w sprawdzianach ctx.storage ma tylko sql.
  async _pierwszyAlarm() {
    if (this.alarmSprawdzony || !this._wolnoObserwatorowi()) return;
    const st = this.ctx.storage;
    if (typeof st.getAlarm !== 'function' || typeof st.setAlarm !== 'function') return;
    try {
      // po wdrożeniu dom ma co sprawdzić (narzędzia, wersje gier), choćby następny budzik stał dopiero za godzinę
      const jest = await st.getAlarm(), za = Date.now() + MINUTA_MS, w = this.env.WERSJA_KODU;
      if (jest == null || (jest > za && this.env.ASSETS && wydanieCzeka(this.rdzen, w && typeof w.id === 'string' ? w.id : null))) await st.setAlarm(za);
      this.alarmSprawdzony = true;
    } catch { /* alarm to wygoda: bez niego dalej działa ręczne obejście */ }
  }

  // Otwarte połączenia na żywo. W sprawdzianach ctx ma tylko bazę, więc brak tej zdolności znaczy: żadnych połączeń.
  _gniazda() {
    try { return typeof this.ctx.getWebSockets === 'function' ? this.ctx.getWebSockets() : []; } catch { return []; }
  }

  // Każda zmiana w Miejscu idzie do otwartych połączeń jako sam numer ostatniego aktu. Treść każdy czyta potem
  // swoimi drzwiami i ze swoimi prawami, więc kanał nie jest drugą drogą do danych. `calosc` mówi stronie, że
  // Miejsce zostało podmienione w całości (wwóz) i trzeba przeczytać wszystko od nowa.
  _rozglosZmiane(przed, dodatkowe = {}) {
    const teraz = this.srod.ostatniNr();
    // Gdy za przeniesioną rzeczą poszły rzeczy, które z natury z nią leżą, ich zapisy się nie zmieniły, więc strona
    // czytająca same zmiany by ich nie dostała: mówimy jej, żeby przeczytała całość.
    if (this.srod.pociagniete) { dodatkowe = { ...dodatkowe, calosc: true }; this.srod.pociagniete = 0; }
    if (teraz === przed && !dodatkowe.calosc) return 0;
    const gniazda = this._gniazda();
    if (!gniazda.length) return 0;
    const ile = rozglos(gniazda, { t: 'akt', akt: teraz, ...dodatkowe }, { podglad: this._podglad, maWstep: this._maWstep });
    // ruch mógł zmienić dokument Jaskini (rzecz repo/1, odpowiedź pod uwagą): dzwonek, gdy zmieniła się jego treść
    try { this._dzwonekJaskini(); } catch { /* dzwonek to wygoda */ }
    return ile;
  }

  // Narzędzia, których kod leży w repozytorium (wydania.mjs, 16 XII 2026): po każdym wdrożeniu dom raz porównuje ich pliki z tym,
  // co w nim stoi, i kładzie te, które się zmieniły. Bez wiązania z wersją kodu albo z plikami wdrożenia nic się nie dzieje.
  // Zwraca true, gdy naprawdę sprawdzał. Żaden błąd stąd nie zatrzymuje obserwatora ani budzika.
  async _wydania() {
    const w = this.env.WERSJA_KODU, wersja = w && typeof w.id === 'string' && w.id ? w.id : null;
    if (!wersja || !this.env.ASSETS) return false;
    try { return !!(await wydajNarzedzia(this, { assets: this.env.ASSETS, wersja })); }
    catch (e) { console.error('wydania narzędzi: ' + String((e && e.message) || e).slice(0, 200)); return false; }
  }

  // Budzenie obserwatora faktów. Błąd obejścia nie zatrzymuje budzenia: następny alarm ustawia się zawsze.
  // Tam, gdzie obserwator nie ma wstępu, alarm gaśnie sam (nie ustawia następnego).
  async alarm() {
    if (this.pokoj) return this.pokoj.obudzony();
    if (this._gotowe) await this._gotowe;
    if (!this._wolnoObserwatorowi()) return;
    // Dom za chwilę wraca do wcześniejszej chwili (maszyna czasu): to, co obserwator by teraz zapisał, i tak by zniknęło.
    if (this._odtwarzanie) return;
    await this._punktWersji();
    let rzadko = false, liczy = false, zaMs = null, coRobil = 'rzut oka'; const dosc = this.budzet.automatMaDosc();
    const znacznik = this.budzet.otworz();
    const przed = this.srod.ostatniNr();
    const zywy = this._zywyDom();
    try {
      await this._zasiew();
      // Po sprawdzeniu wydań obserwator idzie dopiero następnym obudzeniem, za minutę: podżądania jednego wywołania są policzone
      // (NAJWIECEJ_PODZADAN w obserwator.mjs), a pliki narzędzi też nimi są.
      if (await this._wydania()) { zaMs = MINUTA_MS; coRobil = 'wydania narzędzi'; }
      // Obserwator ma w dobowym limicie zapisów swój udział (budzet.mjs, UDZIAL_AUTOMATU): po nim czeka do jutra,
      // a reszta limitu zostaje dla ręki właściciela i dla uczestników. Fakty poczekają; ręka nie ma dostawać odmowy
      // dlatego, że automat zapisał swoje.
      // Wersje do zagrania mają własne obudzenie, tak samo jak wydania narzędzi wyżej: obserwator wraca za minutę. Chwila stoi
      // przed przebiegiem, żeby jego błąd nie zostawił domu bez następnego obudzenia o czasie. Idą także po udziale automatu.
      else if (!this.budzet.przekroczony() && this._wersjeNaCzasie(dosc)) {
        zaMs = (dosc ? WERSJE_BEZ_RZUTU_MIN : 1) * MINUTA_MS; coRobil = 'wersje gier';
        const w = await this._wersje();
        if (!w.ok) console.error('wersje: ' + JSON.stringify(w.luki).slice(0, 300));
      } else if (!dosc) {
        if (zywy) { const bylo = this.rdzen.meta(OSTATNIE_PELNE); zaMs = await this._rytmZywy(); if (this.rdzen.meta(OSTATNIE_PELNE) !== bylo) coRobil = 'pełne obejście'; }
        else {
          coRobil = 'pełne obejście'; const w = await this._obejdz();
          rzadko = !!(w && w.zrodlo === 'plik' && w.kolo_spokojne === true);
          // tylko gdy to koło coś policzyło: odmowa albo limit GitHuba nie może budzić domu co 2 minuty przez całą dobę (każde
          // obudzenie czyta tysiące wierszy wspólnego dobowego limitu konta, AGENTS.md pkt 13)
          liczy = !!(w && w.commity && w.commity.w_toku > 0 && w.commity.nowe > 0);
        }
      } else if (this.env.WERSJE === 'tak') zaMs = WERSJE_BEZ_RZUTU_MIN * MINUTA_MS;
      else rzadko = true;
    } catch (e) {
      console.error('obserwator: obejście nie wyszło: ' + String((e && e.message) || e).slice(0, 200));
    } finally {
      // to, co obserwator przyniósł, otwarte strony widzą od razu, tak jak ruch ręki albo agenta
      try { this._rozglosZmiane(przed); } catch { /* rozgłoszenie to wygoda */ }
      // dzwonek danych Jaskini także bez nowego aktu: liczby commitów leżą w meta, a chwila potwierdzenia idzie co rzut oka
      try { this._dzwonekJaskini(); } catch { /* dzwonek to wygoda */ }
      // Doba ciszy usypia budzik (poz. 201). Miejsce bez zapisu obecności (nikt nie wszedł od wdrożenia tej zasady) liczy
      // dobę od pierwszego alarmu: inaczej nie zasnąłby budzik właśnie tego Miejsca, którego nikt nie odwiedza (uwaga
      // Fable, 27 XI 2026). Błąd przy obecności zostawia budzik na chodzie, bo następny alarm ma się ustawić zawsze.
      // Zapis obecności stoi przed zamknięciem budżetu, żeby wliczył się do kosztu tego obudzenia. Żywy dom nie zasypia.
      let spi = false;
      if (!zywy) {
        try {
          const teraz = this.rdzen.teraz();
          let ost = this.ostatniaObecnosc || Number(this.rdzen.meta(OSTATNIA_OBECNOSC)) || 0;
          if (!ost) { ost = teraz; this.ostatniaObecnosc = teraz; this.rdzen.ustawMeta(OSTATNIA_OBECNOSC, String(teraz)); }
          spi = teraz - ost > SEN_OBSERWATORA_MS && this._gniazda().length === 0;
        } catch { /* budzik zostaje na chodzie */ }
      }
      this.budzet.zamknij(znacznik, 'budzik: ' + coRobil);
      if (spi) {
        this.alarmSprawdzony = false;
      } else {
        const coMs = zaMs != null && !rzadko ? zaMs
          : (liczy ? KOLO_LICZENIA_MIN : rzadko ? Math.max(this._coMinut(), SPOKOJNE_KOLO_MIN) : zywy ? this._coMinutRzutu() : this._coMinut()) * MINUTA_MS;
        try { await this.ctx.storage?.setAlarm?.(Date.now() + coMs); } catch { /* następne wejście ustawi alarm od nowa */ }
      }
    }
  }

  // Każde żądanie wychodzi z miarą: ile wierszy bazy przeczytało i zapisało (nagłówek x-koszt).
  // Żądanie do pokoju pracy. Kto to jest i co mu wolno, ustalił dom, a przyniósł Worker (index.mjs: praca).
  async _wPokoju(request) {
    const u = new URL(request.url), h = (n) => request.headers.get(n) || '';
    try {
      if (u.pathname === '/slyszy') return await this.pokoj.slyszy(await request.json());
      if (u.pathname === '/prawa') { await this.pokoj.prawaInne(); return odpowiedz({ ok: true }); }
      const kim = { kto: h('x-kto') || null, imie: decodeURIComponent(h('x-imie')) || null, pisze: h('x-pisze') === 'tak', wlasciciel: h('x-wlasciciel') === 'tak', agenci: h('x-agenci') === 'tak', wersja: Number(h('x-wersja')) || null, pos: h('x-pos') || null };
      this.pokoj.agenci = kim.agenci; if (h('upgrade').toLowerCase() === 'websocket') return await this.pokoj.otworz(request, kim);
      return await this.pokoj.http(request, { ...kim, origin: h('x-origin'), sciezka: u.pathname.replace(/^\/czesc\/?/, '') });
    } catch (e) { console.error('pokój: ' + String((e && e.stack) || e).slice(0, 600)); return odmowa({ ok: false, status: 503, blad: 'pokój tej pracy nie odpowiedział: ' + String((e && e.message) || e).slice(0, 160) }); }
  }

  async fetch(request) {
    if (this.pokoj) return this._wPokoju(request);
    if (this._gotowe) await this._gotowe;
    const znacznik = this.budzet.otworz(), pokoj = /^(\d+),(\d+)$/.exec(request.headers.get('x-pokoj-koszt') || ''); // tylko od pokoju: Worker buduje nagłówki do domu od zera
    if (pokoj) this.budzet.dolicz('pokoje prac, ich osobne bazy', { czytane: +pokoj[1], zapisane: +pokoj[2] });
    const odp = await this._obsluz(request);
    const okno = request.headers.get('x-gosc'), koszt = this.budzet.zamknij(znacznik, drogaZadania(request.method, new URL(request.url)), (request.headers.get('x-kto') || 'gość') + (okno ? ' (okno narzędzia)' : ''));
    if (odp.status !== 101) {
      try { odp.headers.set('x-koszt', naglowekKosztu(koszt)); } catch { /* odpowiedź, której nagłówków nie da się zmienić, zostaje bez miary */ }
    }
    return odp;
  }

  // Wejście z ciastka drzwi żyje tylko tak długo, jak poświadczenie, którym je otwarto. Worker sprawdził podpis
  // ciastka i podał poświadczenie w `x-sesja-pos`; tylko Miejsce wie, czy ta rzecz jeszcze leży i czy nie jest
  // odłożona. Sprawdzamy to RAZ, na wejściu, i odbieramy tożsamość całemu żądaniu — inaczej każda z czterech
  // tras (drzwi, środowisko, stare drzwi, kanał) musiałaby o tym pamiętać osobno, a jedna by zapomniała.
  // Od 19 XI sesja niesie skrót poświadczenia i pokolenie wyjść (drzwi.mjs: posSesji), a liczy się tylko poświadczenie
  // z obszaru Drzwi z imieniem właściciela (drzwi-http.mjs: poswiadczeniaDrzwi). Wynik pamiętamy do następnego aktu:
  // kanał na żywo pyta o to przy każdym rozgłoszeniu, a poświadczenia zmieniają się tylko aktem.
  _poswiadczenieZyje(pos) {
    const p = czytajPosSesji(pos);
    if (!p) return false;
    const nr = this.srod.ostatniNr();
    if (!this._zyjace || this._zyjace.nr !== nr) {
      // Skrót, który niesie więcej niż jedna żywa rzecz w Drzwiach, nie otwiera nic (8 XII 2026, atak na wejście z linku,
      // D1): bliźniak z tym samym skrótem trzymał przy życiu skradzione ciastko po odłożeniu oryginału, a wyjście podbijało
      // pokolenie innej rzeczy niż ta, którą czytało Miejsce. Od 8 XII bliźniaka nie położy nikt poza drzwiami (Z_DRZWI
      // w srodowisko.mjs), a tu stoi druga zapora na dane sprzed tej zmiany.
      const mapa = new Map(), dwa = new Set();
      for (const r of poswiadczeniaDrzwi(this)) {
        if (typeof r.cechy.skrot !== 'string') continue;
        if (mapa.has(r.cechy.skrot)) dwa.add(r.cechy.skrot);
        mapa.set(r.cechy.skrot, Number(r.cechy.pokolenie) || 0);
      }
      for (const s of dwa) mapa.delete(s);
      this._zyjace = { nr, mapa };
    }
    return this._zyjace.mapa.get(p.skrot) === p.pokolenie;
  }

  // Czy to żądanie jest odłożeniem żywego urządzenia ręką właściciela (wyjątek od bezpiecznika budżetu, zob. _obsluz).
  // Tożsamość jest już ustalona: martwa sesja straciła ją na wejściu żądania. Ciało czytamy z kopii, więc trasa ruchu
  // dostaje je nietknięte.
  async _odkladaUrzadzenie(request, sciezka) {
    if (request.method !== 'POST' || sciezka !== '/api/srodowisko/ruch') return false;
    const kto = request.headers.get('x-kto');
    if (!kto || kto !== this.rdzen.wlasciciel || request.headers.get('x-gosc') !== null) return false;
    let c = null;
    try { const t = await request.clone().text(); if (t.length <= 4096) c = JSON.parse(t); } catch { return false; }
    if (!c || typeof c !== 'object' || c.co !== 'odloz' || typeof c.rzecz !== 'string') return false;
    await this._zasiew();
    const r = this.srod.rzecz(c.rzecz);
    return !!r && r.rodzaj === 'poswiadczenie/1' && !r.odlozone;
  }

  async _obsluz(request) {
    const sciezka = new URL(request.url).pathname;
    // Sesja z ciastka drzwi, gdy sekret sesji leży tylko w tym obiekcie (drzwi-http.mjs: sekretDrzwi). Pyta Worker, zanim
    // ustali, kto przyszedł; oddajemy samo imię i poświadczenie, nigdy sekret. Z zewnątrz tu nie wejść: Worker nie
    // przekazuje tej ścieżki i buduje nagłówki do Miejsca od zera, więc x-wewnetrzne nie przyjdzie od przeglądarki.
    // Ta prośba niczego nie zapisuje poza jednorazowym wylosowaniem sekretu i nie liczy się jako żądanie gościa.
    if (sciezka === ADRES_SESJI_WEWN) {
      if (request.method !== 'POST' || request.headers.get('x-wewnetrzne') !== 'tak') return odmowa({ ok: false, status: 404, blad: 'nie ma takiej ścieżki w Miejscu' });
      let c = null;
      try { c = await request.json(); } catch { c = null; }
      const s = await sesjaZZetonow(this, c && Array.isArray(c.zetony) ? c.zetony : []);
      return new Response(JSON.stringify(s ? { ok: true, ...s } : { ok: false }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    // Klucz agenta wpuszczonego dotknięciem (9 XII 2026, agenci.mjs): Worker podaje sam skrót klucza i dostaje imię albo nic.
    // Ta sama ochrona co przy sesji: ścieżki nie ma z zewnątrz, a x-wewnetrzne ustawia tylko Worker. Nic nie zapisuje.
    if (sciezka === ADRES_AGENTA_WEWN) {
      if (request.method !== 'POST' || request.headers.get('x-wewnetrzne') !== 'tak') return odmowa({ ok: false, status: 404, blad: 'nie ma takiej ścieżki w Miejscu' });
      let c = null;
      try { c = await request.json(); } catch { c = null; }
      const a = await agentZTokenu(this, c && typeof c === 'object' ? c : {}).catch(() => null);
      return new Response(JSON.stringify(a ? { ok: true, ...a } : { ok: false }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    // Punkt maszyny czasu przed pierwszym ruchem nowej wersji kodu: zanim to żądanie cokolwiek zapisze.
    await this._punktWersji();
    this._zapamietajAdres(request);
    const pos = request.headers.get('x-sesja-pos');
    if (pos) {
      await this._zasiew();
      if (!this._poswiadczenieZyje(pos)) {
        // Martwa sesja czyta jak każdy bez klucza, czyli jako zwiedzający (6 XII 2026: czytanie bez klucza jest otwarte
        // wszędzie, więc uwaga U2 z 19 XI, że martwe ciastko widziało więcej niż żądanie bez niczego, przestała dotyczyć
        // czytania). Ruch z martwą sesją poza podglądem dalej dostaje odmowę wprost, żeby strona powiedziała "wejdź
        // jeszcze raz", a nie "brak klucza". Drzwi zostają otwarte, bo tędy wraca się po nowe wejście.
        if (!this._podglad && request.method !== 'GET' && !sciezka.startsWith(ADRES_DRZWI) && !sciezka.startsWith(ADRES_AGENTOW)) return odmowa({ ok: false, status: 401, blad: 'wejście z tego urządzenia wygasło albo urządzenie odłożono: wejdź jeszcze raz' });
        const h = new Headers(request.headers);
        h.set('x-kto', '');
        h.delete('x-sesja-pos');
        request = new Request(request, { headers: h });
      }
    }
    // Kto przyszedł do pokoju pracy i co mu wolno (pokoj.mjs). Pyta Worker, jak o sesję: ścieżki nie ma z zewnątrz.
    if (sciezka === ADRES_PRACY_WEWN) {
      if (request.headers.get('x-wewnetrzne') !== 'tak') return odmowa({ ok: false, status: 404, blad: 'nie ma takiej ścieżki w Miejscu' });
      await this._zasiew(); const id = new URL(request.url).searchParams.get('id') || '';
      if (request.method === 'POST') { // pokój pyta jeszcze raz o wszystkich, którzy w nim są: urządzenie mogło zostać odłożone, a obszar zamknięty
        const c = await request.json().catch(() => null), o = c && Array.isArray(c.osoby) ? c.osoby.slice(0, 200) : []; return odpowiedz({ ok: true, prawa: o.map((x) => { const { r: _r, ...p } = this._prawaDoPracy(id, x && x.kto, x && x.pos); return p; }) });
      }
      const { r, kto, wlasciciel: wl, pisze, agenci } = this._prawaDoPracy(id, request.headers.get('x-kto'), null);
      if (!r) return odmowa({ ok: false, status: 404, blad: 'nie ma takiej pracy (siedlisko/1)' });
      // kiedy ktoś tu ostatnio wchodził (co do godziny, więc najwyżej jeden zapis na godzinę): po zmianie praw dom wie, które pokoje zapytać, choć sam w międzyczasie spał
      const klucz = 'pokoj:' + id, godz = Math.floor(Date.now() / 3600000); if (Number(this.rdzen.meta(klucz)) !== godz) { try { this.rdzen.ustawMeta(klucz, String(godz)); } catch { /* bez tego dom nie powie pokojowi o zmianach obok */ } }
      return odpowiedz({ ok: true, kto, wlasciciel: wl, pisze, agenci, wersja: r.wersja, imie: kto ? this._imie(kto) : null });
    }
    this._odnotujObecnosc();
    // Maszyna czasu stoi przed bezpiecznikiem budżetu: cofnięcie domu jest drogą wyjścia właśnie wtedy, gdy coś zjadło
    // dobowy limit zapisów. Gdy odtworzenie czeka na restart obiektu, zmiany czekają: i tak by zniknęły.
    if (sciezka === ADRES_CZASU || sciezka.startsWith(ADRES_CZASU + '/')) return this._czas(request, sciezka);
    if (this._odtwarzanie && request.method !== 'GET') return odmowa({ ok: false, status: 503, blad: 'dom właśnie wraca do wcześniejszej chwili (maszyna czasu); spróbuj za sekundę i przeładuj stronę' });
    if (sciezka === ADRES_ZYWEGO) return this._zywe(request);
    if (sciezka.startsWith(ADRES_DRZWI)) {
      await this._zasiew();
      await this._poznaj(request);
      const przedD = this.srod.ostatniNr();
      const odp = await obsluzDrzwi(this, request);
      if (this.srod.ostatniNr() !== przedD) { try { this._rozglosZmiane(przedD); } catch { /* rozgłoszenie to wygoda */ } }
      if (request.method !== 'GET') this._prawaSieZmienily(); // odłożone urządzenie nie pisze dalej w otwartej pracy
      return odp;
    }
    // Wejście agentów (9 XII 2026): rejestracja programu, prośba, zgoda właściciela dotknięciem i klucze (agenci.mjs).
    // Jak drzwi: same rozstrzygają, który krok wymaga właściciela, a ich zapisy liczą się w bezpieczniku na miejscu.
    if (sciezka.startsWith(ADRES_AGENTOW)) {
      await this._zasiew();
      await this._poznaj(request);
      const przedA = this.srod.ostatniNr();
      const odp = await obsluzAgentow(this, request);
      if (this.srod.ostatniNr() !== przedA) { try { this._rozglosZmiane(przedA); } catch { /* rozgłoszenie to wygoda */ } }
      return odp;
    }
    // Tylko żądania, które mogą coś zmienić, płacą za sprawdzenie numeru aktu przed i po.
    const zmienia = request.method !== 'GET';
    // Bezpiecznik: po dojściu do dobowego limitu zapisów Miejsce tylko czyta (budzet.mjs). Jeden wyjątek: właściciel
    // odkłada urządzenie (poswiadczenie/1). Inaczej złodziej z jego sesją wyczerpałby limit zwykłymi zapisami i do północy
    // UTC nie dałoby się go odciąć (8 XII 2026, atak na wejście z linku, D4). Odłożenie piszą się raz na urządzenie.
    if (zmienia && this.budzet.przekroczony() && !(await this._odkladaUrzadzenie(request, sciezka))) return odmowa(this.budzet.odmowa());
    const przed = zmienia ? this.srod.ostatniNr() : 0;
    if (sciezka === '/api/miejsce' || sciezka.startsWith('/api/miejsce/')) {
      const odp = await obsluzMiejsce(this.rdzen, request);
      // Po wwozie całości spis środowiska liczy się od nowa z głów i dziennika, a zasiew sprawdza się jeszcze raz:
      // bez tego wwiezione Miejsce miało pusty spis i odrzucało każde żądanie (znalezisko ataku, 17 XI 2026).
      const wwoz = request.method === 'POST' && sciezka === '/api/miejsce/import' && odp.status === 200;
      if (wwoz) { this.srod.przebuduj(); this.zasiane = null; this.znani = null; }
      if (zmienia) this._rozglosZmiane(przed, wwoz ? { calosc: true } : {});
      return odp;
    }
    // Środowisko zasiewa swoje rzeczy przy pierwszym wejściu; kolejne wejścia czekają na ten sam zasiew.
    await this._zasiew();
    await this._pierwszyAlarm();
    await this._poznaj(request);
    // Doganianie numerem aktu sprzed odtworzenia domu (maszyna czasu): sama różnica pokazałaby stan, którego nie ma, więc
    // mówimy wprost, że całości nie ma w tej odpowiedzi (wszystko: false); strony i agenci czytają wtedy całość.
    if (request.method === 'GET' && sciezka === '/api/srodowisko/spis') {
      const po = new URL(request.url).searchParams.get('po');
      if (po !== null && /^\d{1,15}$/.test(po)) {
        this._odtworzenia ??= punkty(this.rdzen).filter((x) => x.rodzaj === 'odtworzenie');
        const z = staryNumer(this._odtworzenia, Number(po));
        if (z) return odpowiedz({ ok: true, rzeczy: [], razem: 0, pokazane: 0, pominiete: 0, wszystko: false, akt: this.srod.ostatniNr(), po_odtworzeniu: { kiedy: z.kiedy, do: z.do || null, akt_granica: z.akt_granica ?? z.akt_przed },
          czemu: 'numer aktu ' + po + ' pochodzi sprzed odtworzenia domu (' + z.kiedy + '): po nim numery do ' + (z.akt_granica ?? z.akt_przed) + ' mogą znaczyć co innego; przeczytaj spis bez po' });
      }
    }
    // Rozmowa pod uwagą (rozmowa.mjs): jego uwagi z odpowiedziami agentów. Zanim odpowie, dom najwyżej raz na 2 minuty dociąga
    // nowe odpowiedzi z Commons; to GET, który może zapisać, więc otwarte strony dostają rozgłoszenie jak po każdym ruchu.
    if (request.method === 'GET' && sciezka === ADRES_ROZMOWY) {
      const przedR = this.srod.ostatniNr();
      try { await dociagnij(this, { token: this.env.GITHUB_DANE_TOKEN || null }); } catch { /* odpowiedź mówi, kiedy ostatnio się udało */ }
      if (this.srod.ostatniNr() !== przedR) { try { this._rozglosZmiane(przedR); } catch { /* rozgłoszenie to wygoda */ } }
      return odpowiedz(rozmowa(this, request.headers.get('x-kto') || null));
    }
    // Pliki odpowiedzi wysłane przez workflow prywatnego Commons z tokenem OIDC GitHuba (oidc.mjs). Front przepuszcza tu
    // POST bez klucza (index.mjs): tożsamością jest podpisany token, nie klucz domu. Ciało najwyżej 1 MB.
    if (request.method === 'POST' && sciezka === ADRES_ROZMOWY) {
      // granica ciała stoi już we froncie (index.mjs: cialoZGranica); tu druga, zanim cokolwiek zostanie przeczytane
      const dl = Number(request.headers.get('content-length'));
      if (Number.isFinite(dl) && dl > 1024 * 1024) return odmowa({ ok: false, status: 413, blad: 'ciało: najwyżej 1 MB' });
      let c = null;
      try { const t = await request.text(); if (t.length <= 1024 * 1024) c = JSON.parse(t); } catch { c = null; }
      if (!c) return odmowa({ ok: false, status: 400, blad: 'ciało: JSON do 1 MB' });
      const przedA = this.srod.ostatniNr();
      const w = await przyjmijZAkcji(this, c, { odbiorca: request.headers.get('x-origin') || null });
      if (this.srod.ostatniNr() !== przedA) { try { this._rozglosZmiane(przedA); } catch { /* rozgłoszenie to wygoda */ } }
      const { status, ...reszta } = w;
      return status === 200 ? odpowiedz(reszta) : odmowa({ ...reszta, status });
    }
    // Dane twarzy Jaskini złożone w domu (jaskinia-dane.mjs): czytanie otwarte jak reszta domu, okularami gościa.
    if (request.method === 'GET' && sciezka === ADRES_JASKINI) {
      const o = this.daneJaskini.odpowiedz(this.rdzen, this.srod);
      if (o.status !== 200) return odmowa({ ok: false, status: o.status, blad: o.blad });
      // x-wdrozenie: które wydanie kodu to oddało (identyfikator i chwila wgrania). W nagłówku, nie w dokumencie: inaczej każde
      // wydanie zmieniałoby odcisk danych i wszystkie otwarte strony ściągałyby je od nowa bez powodu
      const w = this.env.WERSJA_KODU, wydanie = w && typeof w.id === 'string' && w.id ? w.id.slice(0, 8) + (w.timestamp ? ' ' + w.timestamp : '') : null;
      return new Response(o.tekst, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-dane-jaskini': o.znak, 'x-jaskinia-odcisk': o.odcisk, ...(wydanie ? { 'x-wdrozenie': wydanie } : {}) } });
    }
    const odp = await obsluzSrodowisko(this.srod, request, {
      podglad: this._podglad, kluczProbny: this.env.KLUCZ_PROBNY_AGENTA || null, kluczProbnyWlasciciela: this.env.KLUCZ_PROBNY_WLASCICIELA || null,
      obejdz: this._wolnoObserwatorowi() ? (dodatkowe) => this._obejdz(dodatkowe) : null, budzet: this.budzet.opis({ mieszkaniec: !!request.headers.get('x-kto') && request.headers.get('x-gosc') === null && this.srod.rola(request.headers.get('x-kto')) !== 'zwiedzajacy' }),
      dzwon: (komu, slowo) => zadzwon(this._gniazda(), komu, slowo, { widac: this._widac, maWstep: this._maWstep }),
    });
    if (zmienia) { this._rozglosZmiane(przed); this._powiedzPokojom(przed); }
    return odp;
  }

  _prawaDoPracy(id, kto, pos) {
    if (pos && !this._poswiadczenieZyje(pos)) kto = null; kto = kto || null; const r = this.srod.dla(kto).rzecz(id); if (!r || r.rodzaj !== 'siedlisko/1') return { r: null, widzi: false, kto, wlasciciel: false, pisze: false };
    const wlasciciel = !!kto && kto === this.rdzen.wlasciciel, agenci = this.srod._prawoWObszarze(r.rodzaj, r.obszar).tryb === 'skutek'; // agenci: w tym obszarze mieszkańcy budują od razu i bez zgody przy samej pracy, więc okno o nią nie pyta
    return { r, widzi: true, kto, wlasciciel, agenci, pisze: !r.odlozone && (wlasciciel || (!!kto && this.srod.rola(kto) === 'agent' && ((tryb) => tryb === 'skutek' || (tryb === 'propozycja' && r.cechy.razem === true))(this.srod._prawoWObszarze(r.rodzaj, r.obszar, kto).tryb))) }; // razem: srodowisko.mjs, _budujaRazem
  }
  // Zmieniło się coś, od czego zależą prawa (obszar, urządzenie, uczestnik): pokoje, w których ktoś mógł zostać, pytają o nie od razu
  _prawaSieZmienily() {
    let l = []; try { l = this.rdzen.metaZ('pokoj:'); } catch { /* baza milczy: pokoje i tak pytają same */ } const godz = Math.floor(Date.now() / 3600000);
    for (const [klucz, t] of l) {
      const id = klucz.slice(6); if (godz - Number(t) > 48) continue; // połączenie nie żyje dwóch dni
      const p = this.env.MIEJSCE.get(this.env.MIEJSCE.idFromName(POKOJ + id)).fetch(new Request('https://pokoj/prawa', { method: 'POST' })).catch(() => {}); if (typeof this.ctx.waitUntil === 'function') this.ctx.waitUntil(p);
    }
  }
  _imie(kto) { try { const u = this.srod.wszystkie({ rodzaj: 'uczestnik/1' }).find((x) => x.cechy.imie === kto); return (u && typeof u.cechy.nazwa === 'string' && u.cechy.nazwa) || kto; } catch { return kto; } }
  // Praca zmieniona w domu obok swojego pokoju (starsza strona, ruch agenta, kopia z cechą z): pokój dowiaduje się o tym i wprowadza to, co
  // naprawdę się zmieniło. Budzimy tylko pokoje, które istnieją.
  _powiedzPokojom(przed) {
    try {
      if (this.srod.spis({ po: przed, odlozone: 'razem', limit: 50 }).some((r) => /^(obszar|uczestnik|poswiadczenie)\//.test(r.rodzaj))) this._prawaSieZmienily();
      for (const r of this.srod.spis({ rodzaj: 'siedlisko/1', po: przed, odlozone: 'razem', limit: 20 })) for (const cel of new Set([r.id, r.cechy.z])) {
        if (typeof cel !== 'string' || !/^[0-9a-z]{26}$/.test(cel) || this.rdzen.meta('pokoj:' + cel) == null) continue;
        const p = this.env.MIEJSCE.get(this.env.MIEJSCE.idFromName(POKOJ + cel)).fetch(new Request('https://pokoj/slyszy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: r.id, wersja: r.wersja, z: r.cechy.z || null, odlozone: !!r.odlozone }) })).catch(() => {});
        if (typeof this.ctx.waitUntil === 'function') this.ctx.waitUntil(p);
      }
    } catch (e) { console.error('pokoje: ' + String((e && e.message) || e).slice(0, 200)); }
  }

  _obiekt() {
    try { return this.ctx.id ? String(this.ctx.id) : null; } catch { return null; }
  }

  // Punkt maszyny czasu przed pierwszym ruchem nowej wersji kodu (czas.mjs). Zakładkę bierzemy, zanim żądanie cokolwiek
  // zapisze, więc odtworzenie do niej cofa wszystko, co zrobiła nowa wersja. Bez wiązania wersji albo bez dziennika
  // zmian bazy (lokalnie) nic się nie dzieje. Pamięć instancji sprawia, że kosztuje to jeden odczyt meta na instancję.
  async _punktWersji() {
    const w = this.env.WERSJA_KODU;
    const id = w && typeof w.id === 'string' ? w.id : null;
    if (!id || this._wersjaZapisana === id) return;
    this._wersjaZapisana = id;
    const st = this.ctx.storage;
    if (!st || typeof st.getCurrentBookmark !== 'function') return;
    try {
      if (this.rdzen.meta(KLUCZ_WERSJI) === id) return;
      // zakładka startu obiektu (sprzed migracji konstruktora), a bez niej: teraz, przed pierwszym zapisem tego żądania
      const zakladka = this._zakladkaStartu || await st.getCurrentBookmark();
      dopiszPunkt(this.rdzen, { rodzaj: 'wersja', nazwa: 'przed pierwszym ruchem wersji kodu ' + (typeof w.tag === 'string' && w.tag ? w.tag : id.slice(0, 8)), zakladka, akt: this.srod.ostatniNr(), obiekt: this._obiekt() }, this.rdzen.teraz());
      this.rdzen.ustawMeta(KLUCZ_WERSJI, id);
    } catch { this._wersjaZapisana = null; /* punkt to wygoda: bez niego dom działa dalej, spróbujemy przy następnym żądaniu */ }
  }

  // Maszyna czasu (czas.mjs): tylko właściciel, bo cofa cały dom razem z cudzą pracą.
  async _czas(request, sciezka) {
    const kto = request.headers.get('x-kto');
    const reszta = sciezka.slice(ADRES_CZASU.length).replace(/^\//, '');
    if (kto !== this.rdzen.wlasciciel) return odmowa({ ok: false, status: 403, blad: 'maszyna czasu jest tylko dla właściciela: cofa cały dom, razem z cudzą pracą' });
    const cialo = async () => { try { return await request.json(); } catch { return null; } };
    const st = this.ctx.storage;
    const teraz = this.rdzen.teraz();
    const blad = (e) => String((e && e.message) || e).slice(0, 200);
    // Ślad odtworzenia: Worker przynosi go już do odtworzonej bazy (stara by go zgubiła). Z zewnątrz tu nie wejść:
    // Worker buduje nagłówki do Miejsca od zera, więc x-wewnetrzne nie przyjdzie od przeglądarki ani od agenta.
    if (reszta === 'zapisz-odtworzenie') {
      if (request.method !== 'POST' || request.headers.get('x-wewnetrzne') !== 'tak') return odmowa({ ok: false, status: 404, blad: 'nie ma takiej ścieżki w Miejscu' });
      if (this._odtwarzanie) return odmowa({ ok: false, status: 409, blad: 'odtworzenie jeszcze nie zaszło: ten obiekt żyje w starym stanie' });
      const c = await cialo();
      const s = sladOdtworzenia(c);
      if (s.blad) return odmowa({ ok: false, status: 400, blad: s.blad });
      // akt_po: ostatni akt odtworzonej historii (akty nowej sesji mają chwilę późniejszą niż odtworzenie); tylko do opisu
      const kiedyMs = Date.parse(c.kiedy);
      const aktPo = Number((this.rdzen.q(`SELECT MAX(nr) AS n FROM akty WHERE kiedy <= ?`, kiedyMs)[0] || {}).n) || 0;
      const aktPrzed = Number.isSafeInteger(c.akt_przed) ? c.akt_przed : null;
      // Granica: każdy numer nie większy niż ona jest po tym odtworzeniu niepewny (dogon dostaje wszystko: false), a następny
      // akt dostaje numer wyższy. Wspólnego początku historii nie liczymy wcale: akt zapisany po restarcie, a przed tym
      // śladem, dostał numer z dawnej historii, i po cofnięciu odtworzenia zakres "od akt_po" był pusty (druga linia Fable,
      // F4, 7 XII 2026). Koszt: jedno pełne czytanie na stronę po rzadkim zdarzeniu.
      const najwyzszy = Number((this.rdzen.q(`SELECT MAX(nr) AS n FROM akty`)[0] || {}).n) || 0;
      const granica = Math.max(aktPrzed ?? 0, najwyzszy);
      let numeracja = false;
      try {
        this.rdzen.q(`INSERT INTO sqlite_sequence (name, seq) SELECT 'akty', ? WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'akty')`, granica);
        this.rdzen.q(`UPDATE sqlite_sequence SET seq = ? WHERE name = 'akty' AND seq < ?`, granica, granica);
        numeracja = true;
      } catch { /* bez tego dogon i tak dostaje wszystko: false dla numerów do granicy */ }
      let suma = false;
      try { suma = this.budzet.podnies(c.budzet); } catch { /* suma to miara */ }
      const punkt = dopiszPunkt(this.rdzen, { rodzaj: 'odtworzenie', nazwa: 'odtworzono: ' + (c.do || ''), zakladka: c.zakladka, zakladka_cofniecia: c.zakladka_cofniecia, do: c.do, kto, obiekt: this._obiekt(), akt_po: aktPo, akt_granica: granica, ...(aktPrzed !== null ? { akt_przed: aktPrzed } : {}) }, kiedyMs);
      this._odtworzenia = null;
      return odpowiedz({ ok: true, punkt, numeracja, suma_doby_podniesiona: suma });
    }
    const umie = !!st && typeof st.getCurrentBookmark === 'function' && typeof st.getBookmarkForTime === 'function' && typeof st.onNextSessionRestoreBookmark === 'function';
    if (request.method === 'GET' && reszta === '') {
      let zakladka = null, czemuNie = umie ? null : 'tu nie ma dziennika zmian bazy (lokalnie albo poza Cloudflare)';
      if (umie) { try { zakladka = await st.getCurrentBookmark(); } catch (e) { czemuNie = blad(e); } }
      // ?chwila=<ISO albo ms>: którą zakładkę platforma da dla tej chwili, BEZ cofania (podgląd dla twarzy i sprawdzian,
      // czy historia tej bazy sięga tej chwili; świeża baza odpowiadała 7 XII 'This database has no history').
      let chwila;
      const pytanie = new URL(request.url).searchParams.get('chwila');
      if (pytanie !== null) {
        const cel = celOdtworzenia({ do: /^\d+$/.test(pytanie) ? Number(pytanie) : pytanie }, { teraz });
        if (cel.blad) chwila = { blad: cel.blad };
        else if (!umie) chwila = { blad: czemuNie };
        else { try { chwila = { kiedy: iso(cel.kiedy), zakladka: await st.getBookmarkForTime(cel.kiedy) }; } catch (e) { chwila = { kiedy: iso(cel.kiedy), blad: 'platforma nie znalazła zakładki dla tej chwili: ' + blad(e), ...(powodBrakuChwili(blad(e)) ? { co_zrobic: powodBrakuChwili(blad(e)) } : {}) }; } }
      }
      return odpowiedz({ ok: true, umie: !!zakladka, ...(czemuNie ? { czemu_nie: czemuNie } : {}), teraz: { kiedy: iso(teraz), zakladka, akt: this.srod.ostatniNr() },
        ...(chwila ? { chwila } : {}), najdalej: iso(teraz - ZASIEG_MS), odtwarzanie: this._odtwarzanie || null, punkty: punkty(this.rdzen), jak: JAK_CZASU });
    }
    if (!umie) return odmowa({ ok: false, status: 501, blad: 'maszyna czasu działa tylko na Cloudflare: lokalnie nie ma dziennika zmian bazy' });
    if (request.method === 'POST' && reszta === 'punkt') {
      if (this._odtwarzanie) return odmowa({ ok: false, status: 409, blad: 'odtworzenie czeka na restart obiektu: punkt zapisany teraz zniknąłby razem z resztą' });
      const c = (await cialo()) || {};
      let zakladka;
      try { zakladka = await st.getCurrentBookmark(); } catch (e) { return odmowa({ ok: false, status: 503, blad: 'platforma nie dała zakładki: ' + blad(e) }); }
      const nazwa = typeof c.nazwa === 'string' && c.nazwa.trim() ? c.nazwa : 'punkt właściciela';
      return odpowiedz({ ok: true, punkt: dopiszPunkt(this.rdzen, { rodzaj: 'reczny', nazwa, zakladka, akt: this.srod.ostatniNr(), kto, obiekt: this._obiekt() }, teraz) });
    }
    if (request.method === 'POST' && reszta === 'cofnij') {
      if (this._odtwarzanie) return odmowa({ ok: false, status: 409, blad: 'odtworzenie już czeka na restart obiektu: za chwilę dom będzie w nowym stanie' });
      // Zamek od razu, przed pierwszym await: dwa cofnięcia naraz dawały oba 200, a dom szedł do jednego celu (druga linia, 7 XII).
      this._odtwarzanie = { w_toku: true };
      let zaszlo = false;
      try {
        const cel = celOdtworzenia(await cialo(), { teraz, listaPunktow: punkty(this.rdzen), obiekt: this._obiekt() });
        if (cel.blad) return odmowa({ ok: false, status: 400, blad: cel.blad });
        let zakladka = cel.zakladka;
        try { if (!zakladka) zakladka = await st.getBookmarkForTime(cel.kiedy); } catch (e) { return odmowa({ ok: false, status: 400, blad: 'platforma nie znalazła zakładki dla tej chwili: ' + blad(e), ...(powodBrakuChwili(blad(e)) ? { co_zrobic: powodBrakuChwili(blad(e)) } : {}) }); }
        let cofniecie;
        try { cofniecie = await st.onNextSessionRestoreBookmark(zakladka); } catch (e) { return odmowa({ ok: false, status: 400, blad: 'platforma odmówiła odtworzenia: ' + blad(e) }); }
        // akt_przed i dzisiejsza suma idą do śladu w odtworzonej bazie: numeracja bez powtórek i bezpiecznik doby bez wyzerowania
        const d = this.budzet.dzis();
        this._odtwarzanie = { kiedy: iso(teraz), do: cel.opis, zakladka, zakladka_cofniecia: cofniecie, akt_przed: this.srod.ostatniNr(), budzet: { dzien: d.dzien, czytane: d.czytane, zapisane: d.zapisane } };
        zaszlo = true;
        // Odpowiedź ma wyjść, zanim obiekt się zrestartuje: abort przerywa wszystko, co trwa, i nie da się go złapać.
        // Gdyby obiekt zasnął wcześniej, odtworzenie i tak zajdzie przy jego następnym starcie.
        setTimeout(() => { try { if (typeof this.ctx.abort === 'function') this.ctx.abort('maszyna czasu: dom wraca do ' + cel.opis); } catch { /* restart i tak przyjdzie */ } }, 250);
        return odpowiedz({ ok: true, ...this._odtwarzanie,
          jak_cofnac: 'POST ' + ADRES_CZASU + '/cofnij {"zakladka": "' + cofniecie + '"}',
          uwaga: 'Dom wraca do tej chwili przy restarcie obiektu, za mniej niż sekundę. Połączenia na żywo zostaną zerwane: przeładuj otwarte strony.' });
      } finally {
        if (!zaszlo) this._odtwarzanie = null;
      }
    }
    return odmowa({ ok: false, status: 404, blad: 'maszyna czasu zna: GET ' + ADRES_CZASU + ', POST ' + ADRES_CZASU + '/punkt i POST ' + ADRES_CZASU + '/cofnij' });
  }

  // Drzwi kanału na żywo. Zwraca albo odmowę, albo gniazdo dla łączącego; samo przyjęcie jest osobno, żeby dało się
  // je sprawdzić bez środowiska Cloudflare.
  async _otworzZywe(request) {
    if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return { ok: false, status: 426, blad: 'to są drzwi kanału na żywo: potrzebne połączenie WebSocket (nagłówek Upgrade: websocket)' };
    if (typeof WebSocketPair !== 'function' || typeof this.ctx.acceptWebSocket !== 'function') return { ok: false, status: 501, blad: 'to środowisko nie umie połączeń na żywo' };
    await this._zasiew();
    await this._poznaj(request);
    // Jedno imię (poza właścicielem) ma najwyżej kilka połączeń naraz: po ataku z 9 XII (Z5) jeden wpuszczony agent zajmował
    // wszystkie miejsca i zamykał kanał właścicielowi, także po odebraniu klucza.
    const ktoGniazda = request.headers.get('x-kto') || null;
    if (ktoGniazda && ktoGniazda !== this.rdzen.wlasciciel && this._gniazda().filter((ws) => stanGniazda(ws).kto === ktoGniazda).length >= GNIAZD_NA_IMIE) {
      return { ok: false, status: 429, blad: `jeden uczestnik ma najwyżej ${GNIAZD_NA_IMIE} połączeń na żywo naraz` };
    }
    if (!zrobMiejsce(this._gniazda())) return { ok: false, status: 503, blad: 'za dużo połączeń na żywo naraz; spróbuj za chwilę' };
    const para = new WebSocketPair();
    const klient = para[0], serwer = para[1];
    // Przyjęcie w sposób, który pozwala obiektowi zasnąć między wiadomościami: połączenie stoi, a czas nie biegnie.
    this.ctx.acceptWebSocket(serwer);
    przyjmijGniazdo(serwer, { kto: request.headers.get('x-kto') || null, pos: request.headers.get('x-sesja-pos') || null, podglad: this._podglad, akt: this.srod.ostatniNr(), gniazda: this._gniazda(), widac: this._widac, maWstep: this._maWstep });
    // stan danych Jaskini od razu (A1): strona porównuje odcisk z tym, który dostała razem z dokumentem
    try { this._dzwonekJaskini(serwer); } catch { /* dzwonek to wygoda */ }
    return { klient };
  }

  async _zywe(request) {
    const w = await this._otworzZywe(request);
    return w.klient ? new Response(null, { status: 101, webSocket: w.klient }) : odmowa(w);
  }

  // Wiadomość od połączenia budzi obiekt; pamięć instancji mogła zniknąć, więc wszystko, co potrzebne, jest w gnieździe.
  async webSocketMessage(ws, wiadomosc) {
    if (this.pokoj) return this.pokoj.wiadomosc(ws, wiadomosc);
    await przyjmijWiadomosc(ws, wiadomosc, { env: this.env, gniazda: () => this._gniazda(), podglad: this._podglad, akt: () => this.srod.ostatniNr(), widac: this._widac, maWstep: this._maWstep });
  }

  async webSocketClose(ws) {
    if (this.pokoj) return this.pokoj.wyszedl(ws);
    try { ws.close(1000, 'do zobaczenia'); } catch { /* druga strona już zamknęła */ }
    poZamknieciu(ws, this._gniazda(), { podglad: this._podglad, widac: this._widac, maWstep: this._maWstep });
  }

  async webSocketError(ws) {
    if (this.pokoj) return this.pokoj.wyszedl(ws);
    poZamknieciu(ws, this._gniazda(), { podglad: this._podglad, widac: this._widac, maWstep: this._maWstep });
  }
}
