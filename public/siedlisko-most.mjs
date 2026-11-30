// Most siedliska świata (30 XI 2026, tor 2: warstwa trwała 2A + lokalny przekaz 2B dla jednego urządzenia).
// Status: próba (TYMCZASOWE.md). Osobny moduł bez zależności od DOM, żeby dławik budżetu zapisów, strażnik akt_swiata
// i przekaz zdarzeń między dwoma oknami tego samego świata dało się sprawdzać w node --test i atakować mutacjami.
//
// Co robi ten moduł:
// 1. Warstwa 2A (trwałe siedlisko/1 w Miejscu):
//    - czytajSiedlisko(okno, m): oddaje wskazane siedlisko (m.siedlisko albo okno.zCzym, gdy jest siedliskiem) albo
//      najnowsze siedlisko tego gościa widoczne dla czytającego.
//    - zapiszStan(okno, m): zapisuje stan świata jako rzecz siedlisko/1 (tylko okno/3 z kluczem), z dławikiem budżetu
//      zapisów (rosnący odstęp 60 s -> 120 s -> 300 s i sufit zapisów na okno, zgodnie z § 13 pkt 4 i Fala 4), żeby
//      świat wołający save_state w pętli nie zjadł dobowej puli 100 000 zapisów konta. Przy zamknięciu okna albo
//      schowaniu karty (spluczOkno / spluczWszystkie) albo przy pilne: true oczekujący zrzut zapisuje się od razu.
// 2. Warstwa 2B-lokalna (synchronizacja między oknami na jednym urządzeniu bez kosztu bazy):
//    - dwa okna tego samego świata/siedliska w tej samej karcie (przez lokalną tablicę okien) oraz w osobnych kartach
//      tej samej przeglądarki (przez BroadcastChannel) dostają od razu zdarzenia na żywo (emit_event -> world_event)
//      oraz świeże zrzuty stanu (save_state -> load_state), nigdy z echem do nadawcy. Serwerowe 2B (zywe.mjs między
//      urządzeniami) wraca w kolejnym kroku (TYMCZASOWE.md).
// Po niezależnym ataku (Fable, 1 XII 2026; przyrządy we wspólnej pamięci, narzedzia/druga-linia-100/atak-siedlisko-2a*.mjs):
//    - przekaz między kartami niesie tożsamość strony (odStrony), bo numer okna powtarza się w każdej karcie (D1);
//    - zapis, który gospodarz odroczył, kończy się wiadomością state_saved do okna: wszedł albo nie i dlaczego (D2);
//    - błąd sieci jest odpowiedzią {ok: false}, nie wyjątkiem, i nie zjada odstępu dławika (D3);
//    - granice stanu i zdarzenia liczą bajty JSON (UTF-8), nie znaki (D6).

// Ile bajtów JSON (UTF-8) może mieć jedno zdarzenie na żywo i stan podany wprost w save_state (64 KB).
export const NAJWIEKSZE_ZDARZENIE_BAJTOW = 65536;
// Czego nie da się zapisać jako JSON (BigInt, pętla w obiekcie), to nie ma rozmiaru: odmowa, nie wyjątek w stronie.
const bajtowJson = (v) => { try { const s = JSON.stringify(v); return s === undefined ? 0 : new TextEncoder().encode(s).length; } catch { return Infinity; } };
const losowyId = () => (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function' ? globalThis.crypto.randomUUID() : 's' + Math.random().toString(36).slice(2) + Date.now().toString(36));
export const ODSTEPY_ZAPISU_MS = [60000, 120000, 300000];
export const MAX_ZAPISOW_SIEDLISKA_OKNA = 120;

export function utworzMostSiedliska({
  zapiszRuch,
  czytajSpis,
  czytajRzecz,
  teraz = () => Date.now(),
  ustawTimer = (fn, ms) => setTimeout(fn, ms),
  czyscTimer = (id) => clearTimeout(id),
  Kanal = typeof BroadcastChannel === 'function' ? BroadcastChannel : null,
  odstepyMs = ODSTEPY_ZAPISU_MS,
  maxZapisowOkna = MAX_ZAPISOW_SIEDLISKA_OKNA,
  idStrony = losowyId(),
} = {}) {
  // Podłączone okna na tej stronie: idOkna -> { okno, wyslij, zapisow, ostatniMs, oczekuje, timer, siedliskoId, wersjaSiedliska }
  const podlaczone = new Map();
  // Jeden BroadcastChannel na klucz na całą stronę (kartę przeglądarki): okna w tej samej karcie dostają przekaz
  // bezpośrednio w pamięci, a okna w innych kartach przez swój kanał strony (bez podwójnego doręczenia w tej samej karcie!).
  const kanalyStrony = new Map();

  const kluczKanalu = (goscId) => (goscId ? `gosc:${goscId}` : null);

  function stanOkna(okno, wyslij) {
    let st = podlaczone.get(okno.id);
    if (!st) {
      st = {
        id: okno.id,
        okno,
        wyslij: wyslij || ((w) => okno.ramka?.contentWindow?.postMessage({ jaskinia: 1, ...w }, '*')),
        zapisow: 0,
        ostatniMs: -Infinity,
        oczekuje: null,
        timer: null,
        siedliskoId: typeof okno.siedlisko === 'string' ? okno.siedlisko : null,
        wersjaSiedliska: null,
        aktSwiata: null,
      };
      podlaczone.set(okno.id, st);
    } else {
      st.okno = okno;
      if (wyslij) st.wyslij = wyslij;
    }
    return st;
  }

  function doreczDoOkienStrony(pakiet, pominIdOkna = null) {
    const goscId = pakiet.gosc || null;
    const siedliskoId = pakiet.siedlisko || null;
    for (const st of podlaczone.values()) {
      if (st.id === pominIdOkna) continue;
      const tenSamGosc = goscId && st.okno.gosc?.id === goscId;
      const toSamoSiedlisko = siedliskoId && st.siedliskoId && st.siedliskoId === siedliskoId;
      if (!toSamoSiedlisko && !(tenSamGosc && (!siedliskoId || !st.siedliskoId || st.siedliskoId === siedliskoId))) continue;
      if (pakiet.rodzaj === 'world_event') {
        st.wyslij({ type: 'world_event', siedlisko: siedliskoId, gosc: goscId, rola: pakiet.rola || null, event: pakiet.event, kiedy: pakiet.kiedy });
      } else if (pakiet.rodzaj === 'load_state') {
        if (siedliskoId) { st.siedliskoId = siedliskoId; if (Number.isInteger(pakiet.wersja)) st.wersjaSiedliska = pakiet.wersja; }
        if (Number.isSafeInteger(pakiet.akt_swiata)) st.aktSwiata = pakiet.akt_swiata;
        st.wyslij({ type: 'load_state', siedlisko: siedliskoId, nazwa: pakiet.nazwa || null, stan: pakiet.stan, ...(pakiet.plik ? { plik: pakiet.plik } : {}), ...(pakiet.akt_swiata !== undefined ? { akt_swiata: pakiet.akt_swiata } : {}), ...(pakiet.wersja !== undefined ? { wersja: pakiet.wersja } : {}) });
      }
    }
  }

  function zapewnijKanal(klucz) {
    if (!Kanal || !klucz) return null;
    if (!kanalyStrony.has(klucz)) {
      const ch = new Kanal('jaskinia:siedlisko:' + klucz);
      ch.onmessage = (ev) => {
        const d = ev && ev.data;
        // Pakiet z innej karty idzie do każdego pasującego okna tej strony: numer okna nadawcy (odOkna) jest numerem
        // z TAMTEJ karty, a strona numeruje okna od okno-1 w każdej karcie, więc nie wolno nim tu niczego pomijać.
        if (!d || typeof d !== 'object' || d.odStrony === idStrony) return;
        doreczDoOkienStrony(d, null);
      };
      kanalyStrony.set(klucz, ch);
    }
    return kanalyStrony.get(klucz);
  }

  function rozglosLokalnie(nadawcaSt, klucz, pakiet) {
    const goscId = nadawcaSt.okno.gosc?.id || null;
    const siedliskoId = pakiet.siedlisko || nadawcaSt.siedliskoId || null;
    const pelny = { ...pakiet, odOkna: nadawcaSt.id, odStrony: idStrony, gosc: goscId, siedlisko: siedliskoId };
    // 1. Inne otwarte okna tego samego świata/siedliska na tej samej stronie
    doreczDoOkienStrony(pelny, nadawcaSt.id);
    // 2. Osobne karty / okna przeglądarki na tym samym urządzeniu przez BroadcastChannel
    const ch = zapewnijKanal(klucz);
    if (ch) {
      try { ch.postMessage(pelny); } catch { /* zamknięty lub niedostępny kanał */ }
    }
  }

  function podlaczOkno(okno, wyslij) {
    const st = stanOkna(okno, wyslij);
    const goscId = okno.gosc?.id;
    if (goscId) zapewnijKanal(kluczKanalu(goscId, null));
    if (st.siedliskoId) zapewnijKanal(kluczKanalu(goscId, st.siedliskoId));
    return st;
  }

  async function czytajSiedlisko(okno, m = {}, wyslij) {
    const st = podlaczOkno(okno, wyslij);
    if (!okno.gosc || !okno.gosc.id) throw new Error('to okno nie ma rzeczy gościa, więc nie ma siedliska w Miejscu');
    const wskazane = (typeof m.siedlisko === 'string' && m.siedlisko) || st.siedliskoId || (typeof okno.zCzym === 'string' ? okno.zCzym : null);
    let rz = null;
    if (wskazane && czytajRzecz) {
      const d = await czytajRzecz(okno, wskazane).catch(() => null);
      if (d && d.rzecz && d.rzecz.rodzaj === 'siedlisko/1' && !d.rzecz.odlozone && d.rzecz.cechy?.gosc === okno.gosc.id) rz = d.rzecz;
      else if (typeof m.siedlisko === 'string' && m.siedlisko) throw new Error(`nie ma siedliska ${m.siedlisko} dla tego świata`);
    }
    if (!rz && czytajSpis) {
      const sp = await czytajSpis(okno, { rodzaj: 'siedlisko/1', gdzie: { gosc: okno.gosc.id } });
      const lista = (sp && Array.isArray(sp.rzeczy) ? sp.rzeczy : []).filter((x) => x.rodzaj === 'siedlisko/1' && !x.odlozone && x.cechy?.gosc === okno.gosc.id);
      rz = lista[0] || null;
    }
    if (rz) {
      st.siedliskoId = rz.id;
      st.wersjaSiedliska = rz.wersja;
      if (Number.isSafeInteger(rz.cechy?.akt_swiata)) st.aktSwiata = rz.cechy.akt_swiata;
      zapewnijKanal(kluczKanalu(okno.gosc.id, rz.id));
    }
    return { siedlisko: rz };
  }

  function aktualnyOdstep(zapisow) {
    if (!odstepyMs || !odstepyMs.length) return 0;
    if (zapisow < 10) return odstepyMs[0];
    if (zapisow < 40) return odstepyMs[Math.min(1, odstepyMs.length - 1)];
    return odstepyMs[odstepyMs.length - 1];
  }

  async function wykonajZapisTrwaly(st, pakiet) {
    const { okno } = st;
    if (st.zapisow >= maxZapisowOkna) {
      return { ok: false, error: `to okno zapisało już stan siedliska ${st.zapisow} razy w tej sesji (granica ${maxZapisowOkna} chroni wspólny dobowy budżet zapisów konta); stan na żywo między oknami dalej działa` };
    }
    const siedliskoId = pakiet.siedlisko || st.siedliskoId || null;
    const nazwa = (typeof pakiet.nazwa === 'string' && pakiet.nazwa.trim().slice(0, 160)) || (okno.nazwa ? `${okno.nazwa} — siedlisko` : 'Siedlisko');
    const cechy = {
      nazwa,
      gosc: okno.gosc.id,
      ...(pakiet.stan !== undefined ? { stan: pakiet.stan } : {}),
      ...(typeof pakiet.plik === 'string' ? { plik: pakiet.plik } : {}),
      ...(pakiet.akt_swiata !== undefined ? { akt_swiata: pakiet.akt_swiata } : {}),
      ...(typeof pakiet.opis === 'string' ? { opis: pakiet.opis.slice(0, 600) } : {}),
    };
    const ruch = {
      co: 'poloz',
      rodzaj: 'siedlisko/1',
      cechy,
      ...(siedliskoId ? { rzecz: siedliskoId, wersja: pakiet.wersja ?? st.wersjaSiedliska ?? 'dowolna' } : {}),
      ...(pakiet.obszar !== undefined ? { obszar: pakiet.obszar } : {}),
    };
    const poprzedniMs = st.ostatniMs;
    st.ostatniMs = teraz();
    st.zapisow++;
    let d;
    try { d = await zapiszRuch(okno, ruch, pakiet.op); } catch (e) {
      // Sieć padła, zanim drzwi odpowiedziały: nic nie weszło, więc ta próba nie zjada odstępu dławika ani sufitu okna.
      st.ostatniMs = poprzedniMs;
      st.zapisow--;
      return { ok: false, error: 'nie udało się połączyć: ' + String((e && e.message) || e).slice(0, 200) };
    }
    if (!d || d.ok === false) return { ok: false, error: (d && d.blad) || 'nie udało się zapisać siedliska' };
    if (d.rzecz) {
      st.siedliskoId = d.rzecz;
      if (Number.isInteger(d.wersja)) st.wersjaSiedliska = d.wersja;
      zapewnijKanal(kluczKanalu(okno.gosc.id, d.rzecz));
    }
    if (Number.isSafeInteger(pakiet.akt_swiata)) st.aktSwiata = pakiet.akt_swiata;
    const klucz = kluczKanalu(okno.gosc.id, st.siedliskoId);
    rozglosLokalnie(st, klucz, {
      rodzaj: 'load_state',
      siedlisko: st.siedliskoId,
      nazwa,
      stan: pakiet.stan,
      plik: pakiet.plik,
      akt_swiata: pakiet.akt_swiata,
      wersja: d.wersja ?? st.wersjaSiedliska,
    });
    return {
      ok: true,
      data: {
        skutek: d.skutek,
        siedlisko: d.rzecz || st.siedliskoId,
        propozycja: d.propozycja || null,
        wersja: d.wersja ?? null,
        numer: d.numer ?? null,
        akt_swiata: pakiet.akt_swiata ?? null,
        odroczone: false,
      },
    };
  }

  // Los zapisu, który gospodarz odroczył: świat dostał wtedy "ok, odroczone" i bez tej wiadomości nie dowiedziałby się,
  // że drzwi odmówiły (409 z uśpionej karty, 429 z budżetu, sufit okna) albo że sieć padła.
  function powiedzOLosie(st, pakiet, w) {
    const ok = !!(w && w.ok);
    try {
      st.wyslij({ type: 'state_saved', siedlisko: (ok && w.data && w.data.siedlisko) || pakiet.siedlisko || st.siedliskoId || null, akt_swiata: pakiet.akt_swiata ?? null, ok,
        ...(ok ? { skutek: w.data.skutek, wersja: w.data.wersja ?? null } : { error: (w && w.error) || 'nie udało się zapisać siedliska' }) });
    } catch { /* okno już zamknięte */ }
  }

  async function zapiszStan(okno, m = {}, { maKlucz = true, wyslij } = {}) {
    const st = podlaczOkno(okno, wyslij);
    if (!okno.gosc || okno.gosc.umowa !== 'okno/3') return { ok: false, error: 'to okno mówi umową, która nie zapisuje siedliska; zgłoś gościa z "umowa":"okno/3"' };
    if (!maKlucz) return { ok: false, error: 'siedlisko zapisuje się dopiero wtedy, gdy ten, kto otworzył okno, wszedł kluczem' };
    if (m.stan === undefined && typeof m.plik !== 'string') return { ok: false, error: 'save_state wymaga pola stan (JSON do 64 KB) albo plik (id rzeczy plik/1)' };
    if (m.stan !== undefined && bajtowJson(m.stan) > NAJWIEKSZE_ZDARZENIE_BAJTOW)
      return { ok: false, error: bajtowJson(m.stan) === Infinity ? 'save_state: pole stan musi dać się zapisać jako JSON' : `save_state: pole stan mieści najwyżej ${NAJWIEKSZE_ZDARZENIE_BAJTOW} bajtów JSON (64 KB); większy stan wgraj jako plik/1` };
    if (m.akt_swiata !== undefined && (!Number.isSafeInteger(m.akt_swiata) || m.akt_swiata < 0))
      return { ok: false, error: 'save_state: akt_swiata ma być liczbą całkowitą nieujemną (0, 1, 2…)' };
    if (Number.isSafeInteger(st.aktSwiata) && Number.isSafeInteger(m.akt_swiata) && m.akt_swiata < st.aktSwiata)
      return { ok: false, error: `siedlisko w tym oknie ma już nowszy akt_swiata (${st.aktSwiata} > ${m.akt_swiata})` };

    const pakiet = {
      siedlisko: typeof m.siedlisko === 'string' ? m.siedlisko : st.siedliskoId,
      nazwa: m.nazwa,
      stan: m.stan,
      plik: m.plik,
      akt_swiata: m.akt_swiata,
      opis: m.opis,
      obszar: m.obszar,
      wersja: m.wersja,
      op: m.op,
    };

    const t = teraz();
    const odstep = aktualnyOdstep(st.zapisow);
    const moznaOdRazu = m.pilne === true || t - st.ostatniMs >= odstep;
    if (moznaOdRazu) {
      if (st.timer !== null) { czyscTimer(st.timer); st.timer = null; }
      st.oczekuje = null;
      return wykonajZapisTrwaly(st, pakiet);
    }

    // Dławik budżetu: zapamiętujemy najnowszy stan do spłukania po upływie odstępu (albo przy zamknięciu okna),
    // a bliźniaczym oknom na tym samym urządzeniu przekazujemy go od razu przez BroadcastChannel / pamięć karty.
    if (Number.isSafeInteger(pakiet.akt_swiata)) st.aktSwiata = pakiet.akt_swiata;
    st.oczekuje = pakiet;
    const klucz = kluczKanalu(okno.gosc.id, pakiet.siedlisko);
    rozglosLokalnie(st, klucz, {
      rodzaj: 'load_state',
      siedlisko: pakiet.siedlisko,
      nazwa: pakiet.nazwa || null,
      stan: pakiet.stan,
      plik: pakiet.plik,
      akt_swiata: pakiet.akt_swiata,
      wersja: st.wersjaSiedliska,
    });
    if (st.timer === null) {
      const zaIle = Math.max(1, odstep - (t - st.ostatniMs));
      st.timer = ustawTimer(() => {
        st.timer = null;
        const p = st.oczekuje;
        st.oczekuje = null;
        if (p) wykonajZapisTrwaly(st, p).then((w) => powiedzOLosie(st, p, w), (e) => powiedzOLosie(st, p, { ok: false, error: String((e && e.message) || e).slice(0, 200) }));
      }, zaIle);
    }
    return {
      ok: true,
      data: {
        skutek: 'odroczone',
        siedlisko: pakiet.siedlisko || st.siedliskoId || null,
        akt_swiata: pakiet.akt_swiata ?? null,
        odroczone: true,
      },
    };
  }

  function nadajZdarzenie(okno, m = {}, wyslij) {
    const st = podlaczOkno(okno, wyslij);
    if (!okno.gosc || !okno.gosc.id) return { ok: false, error: 'to okno nie ma rzeczy gościa' };
    if (m.event === undefined) return { ok: false, error: 'emit_event wymaga pola event' };
    const dl = bajtowJson(m.event);
    if (dl === Infinity) return { ok: false, error: 'emit_event: zdarzenie musi dać się zapisać jako JSON' };
    if (dl > NAJWIEKSZE_ZDARZENIE_BAJTOW) return { ok: false, error: `emit_event: zdarzenie ma ${dl} bajtów JSON, a może mieć najwyżej ${NAJWIEKSZE_ZDARZENIE_BAJTOW}` };
    const siedliskoId = (typeof m.siedlisko === 'string' && m.siedlisko) || st.siedliskoId || null;
    if (siedliskoId && !st.siedliskoId) st.siedliskoId = siedliskoId;
    const klucz = kluczKanalu(okno.gosc.id, siedliskoId);
    const kiedy = teraz();
    rozglosLokalnie(st, klucz, {
      rodzaj: 'world_event',
      siedlisko: siedliskoId,
      rola: okno.rola || null,
      event: m.event,
      kiedy,
    });
    return { ok: true, data: { rozgloszone: true, siedlisko: siedliskoId, kiedy } };
  }

  async function spluczOkno(idOkna, { odpinaj = false } = {}) {
    const st = podlaczone.get(idOkna);
    if (!st) return null;
    if (st.timer !== null) { czyscTimer(st.timer); st.timer = null; }
    let wynik = null;
    if (st.oczekuje) {
      const p = st.oczekuje;
      st.oczekuje = null;
      wynik = await wykonajZapisTrwaly(st, p).catch((e) => ({ ok: false, error: String((e && e.message) || e).slice(0, 200) }));
      // Karta schowana, okno żyje dalej: świat ma wiedzieć, czy oczekujący stan wszedł. Przy zamykaniu okna nie ma komu mówić.
      if (!odpinaj) powiedzOLosie(st, p, wynik);
    }
    if (odpinaj) {
      podlaczone.delete(idOkna);
      if (!podlaczone.size) {
        for (const ch of kanalyStrony.values()) { try { ch.close(); } catch { /* ignoruj */ } }
        kanalyStrony.clear();
      }
    }
    return wynik;
  }

  async function spluczWszystkie() {
    const wyniki = [];
    for (const id of [...podlaczone.keys()]) {
      const w = await spluczOkno(id, { odpinaj: false });
      if (w) wyniki.push(w);
    }
    return wyniki;
  }

  return { podlaczOkno, czytajSiedlisko, zapiszStan, nadajZdarzenie, spluczOkno, spluczWszystkie };
}
