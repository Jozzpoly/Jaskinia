// Gospodarz umowy okna (5 XII 2026): jeden modul rozmowy ze swiatem w ramce dla strony gospodarza (/srodowisko/) i Startu (/start/).
// Status: proba (TYMCZASOWE.md). Modul nie zalezy od DOM, wiec cala umowa okna (pokolenia 1, 2 i 3, mowy, czytania,
// siedlisko/1 przez siedlisko-most.mjs oraz jawne odmowy bez wiszenia na timeoucie) daje sie sprawdzac w node --test.
//
// Dlaczego jeden modul zamiast kopii w kazdej twarzy (komentarze pod #107: Neon, Fable, Opus czatu):
// 1. Pokolenie od strony: twarz mowi, co wystawia (pokolenie 1: tylko slucha mowy; 2: okno/2 czytanie; 3: okno/2 i okno/3),
//    a dla zwyklego adresu zagraj bez rzeczy goscia moze ustawic tylkoSluchajBezGoscia: true (wtedy hi idzie z v: 1).
// 2. Jawna odmowa od razu: kazda wiadomosc z polem id (read, move, save_state, emit_event), ktorej dana twarz albo okno
//    nie daje, dostaje natychmiast { type: 'result', id, ok: false, error }, zeby swiat nie wisial na timeoucie.
// 3. Mowa jako zdarzenia gospodarza (state, signals, event, flag): ucinana przed skladaniem bialych znakow (ochrona przed
//    100 MB tekstu ze swiata, #112/#122), a samo rysowanie paska i pasa pod oknem zostaje po stronie twarzy.
// 4. Jeden most siedlisk (utworzMostSiedliska): importowany statycznie (koniec wyscigu "most siedliska jeszcze sie laduje",
//    szew RB0 Neona) i dzielacy nazwe BroadcastChannel po gosc.id, wiec otwarcie tego samego swiata na /start/ i na
//    /srodowisko/ synchronizuje zdarzenia i stany na zywo w obrebie urzadzenia przy zerowym koszcie bazy.

import { utworzMostSiedliska } from './siedlisko-most.mjs';

const ZNANE_CZYTANIA = ['spis', 'rzecz', 'ksztalty', 'ja', 'ustawienia', 'siedlisko'];
const DOZWOLONE_CO = ['poloz', 'odloz', 'przywroc', 'cofnij'];
const POLA_RUCHU = ['rodzaj', 'cechy', 'rzecz', 'wersja', 'obszar', 'powod', 'do'];
const POZIOMY = { info: 'info', uwaga: 'warn', warn: 'warn', blad: 'error', error: 'error', flag: 'flag' };
const WZOR_PROGRAMU = /^[a-z0-9_-]{1,40}\/[0-9]{1,4}$/;
const WZOR_POKRETLA = /^[a-z0-9_.]{3,250}$/;
const WZOR_ID = /^[0-9a-z]{26}$/;
const WZOR_OP = /^[A-Za-z0-9_-]{8,80}$/;

// Ciecie przed skladaniem bialych znakow: 100 MB tekstu od swiata nie zatrzyma watku strony w wyrazeniu regularnym.
export function bezpiecznyTekstMowy(x, maxWynik = 240, maxWejscie = 960) {
  if (typeof x !== 'string') return '';
  return x.slice(0, maxWejscie).replace(/\s+/g, ' ').trim().slice(0, maxWynik);
}

const losowyOp = () => 'okno-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

export function utworzGospodarzaOkna({
  czytajSciezke,
  zapiszRuch,
  ktoCzyta = () => ({ uczestnik: null, maKlucz: false }),
  pokolenie = 3,
  umie = [],
  czytania = ZNANE_CZYTANIA,
  wolnoRuch = true,
  wolnoSiedlisko = pokolenie >= 3,
  tylkoSluchajBezGoscia = false,
  limitPytan = null, // np. { ile: 20, oknoMs: 2000 } na Starcie (#123)
  teraz = () => Date.now(),
  nowyOp = losowyOp,
  naPrzedstawienie = () => {},
  naMowe = () => {},
  naUstawienia = () => {},
  naOdpowiedzProgramu = () => {},
  poZapisie = () => {},
  opcjeSiedliska = {},
} = {}) {
  const zbiorCzytan = new Set(czytania);
  const kubelki = new Map(); // idOkna -> { od, ile }

  const czyWolnoRuch = (okno) => (typeof wolnoRuch === 'function' ? !!wolnoRuch(okno) : !!wolnoRuch);
  const czyWolnoSiedlisko = (okno) => (typeof wolnoSiedlisko === 'function' ? !!wolnoSiedlisko(okno) : !!wolnoSiedlisko) && pokolenie >= 3;

  const mostSiedliska = wolnoSiedlisko && pokolenie >= 3
    ? utworzMostSiedliska({
        czytajRzecz: (o, id) => czytajSciezke(o, '/api/srodowisko/rzecz?id=' + encodeURIComponent(String(id || ''))),
        czytajSpis: (o, f) => {
          const p = new URLSearchParams();
          if (f.rodzaj) p.set('rodzaj', f.rodzaj);
          if (f.gdzie) for (const [k, v] of Object.entries(f.gdzie)) p.set('gdzie.' + k, String(v));
          return czytajSciezke(o, '/api/srodowisko/spis?' + p);
        },
        zapiszRuch: (o, r, opPodany) => {
          const op = typeof opPodany === 'string' && WZOR_OP.test(opPodany) ? opPodany : nowyOp();
          return zapiszRuch(o, { op, ...r }, { op, zSiedliska: true });
        },
        teraz,
        ...opcjeSiedliska,
      })
    : null;

  function domyslneWyslij(okno) {
    return (w) => {
      const cw = okno && okno.ramka && okno.ramka.contentWindow;
      if (cw) cw.postMessage({ jaskinia: 1, ...w }, '*');
    };
  }

  function pokolenieOkna(okno) {
    if (tylkoSluchajBezGoscia && (!okno || !okno.gosc)) return 1;
    return pokolenie;
  }

  function powitaj(okno) {
    const p = pokolenieOkna(okno);
    if (p <= 1) return { jaskinia: 1, type: 'hi', v: 1 };
    const umowy = p >= 3 ? ['okno/2', 'okno/3'] : ['okno/2'];
    return {
      jaskinia: 1,
      type: 'hi',
      v: 2,
      umowy,
      ...(Array.isArray(umie) && umie.length ? { umie: [...umie] } : {}),
    };
  }

  function podlaczOkno(okno, wyslij) {
    if (!okno || !mostSiedliska || !czyWolnoSiedlisko(okno)) return null;
    return mostSiedliska.podlaczOkno(okno, wyslij || domyslneWyslij(okno));
  }

  function sprawdzKubelek(okno) {
    if (!limitPytan || !Number.isInteger(limitPytan.ile) || limitPytan.ile < 1) return true;
    const oknoMs = Number.isInteger(limitPytan.oknoMs) && limitPytan.oknoMs > 0 ? limitPytan.oknoMs : 2000;
    const t = teraz();
    const klucz = okno && okno.id ? okno.id : okno;
    let k = kubelki.get(klucz);
    if (!k || t - k.od >= oknoMs) {
      k = { od: t, ile: 0 };
      kubelki.set(klucz, k);
    }
    if (k.ile >= limitPytan.ile) return false;
    k.ile++;
    return true;
  }

  async function obsluzWiadomosc(okno, m, wyslij) {
    if (!okno || !m || typeof m !== 'object' || m.jaskinia !== 1 || typeof m.type !== 'string') return false;
    const odp = wyslij || domyslneWyslij(okno);

    if (m.type === 'hello') {
      const nazwa = typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 60) : null;
      const chce = Array.isArray(m.wants) ? m.wants.filter((x) => typeof x === 'string').slice(0, 8) : [];
      const umieSwiat = Array.isArray(m.umie) ? m.umie.filter((x) => typeof x === 'string').slice(0, 16) : [];
      const programy = Array.isArray(m.programy)
        ? m.programy.filter((x) => typeof x === 'string' && x.length <= 46 && WZOR_PROGRAMU.test(x)).slice(0, 16)
        : [];
      naPrzedstawienie(okno, { nazwa, chce, umie: umieSwiat, programy });
      return true;
    }

    if (m.type === 'played' || m.type === 'recorded') {
      naOdpowiedzProgramu(okno, m);
      return true;
    }

    if (m.type === 'state') {
      naMowe(okno, { type: 'state', tekst: bezpiecznyTekstMowy(m.text, 240, 960) });
      return true;
    }
    if (m.type === 'signals') {
      naMowe(okno, { type: 'signals', values: m.values });
      return true;
    }
    if (m.type === 'event') {
      const tekst = bezpiecznyTekstMowy(m.text, 160, 960);
      if (tekst) naMowe(okno, { type: 'event', tekst, poziom: POZIOMY[m.level] || 'info' });
      return true;
    }
    if (m.type === 'flag') {
      const surowe = (typeof m.text === 'string' && m.text.trim() ? m.text : null)
        || (typeof m.label === 'string' && m.label.trim() ? m.label : null)
        || 'znacznik';
      const tekst = bezpiecznyTekstMowy(surowe, 160, 960);
      if (tekst) naMowe(okno, { type: 'flag', tekst, poziom: 'flag' });
      return true;
    }

    const pOkna = pokolenieOkna(okno);

    if (m.type === 'read' || m.type === 'save_state' || m.type === 'emit_event' || m.type === 'move') {
      if (!sprawdzKubelek(okno)) {
        if (m.id !== undefined) odp({ type: 'result', id: m.id, ok: false, error: 'za dużo pytań z okna naraz; spróbuj za chwilę' });
        return true;
      }
    }

    if (m.type === 'read') {
      if (pOkna < 2) {
        odp({ type: 'result', id: m.id, ok: false, error: 'to okno jest otwarte w trybie samego słuchania (pokolenie 1) i nie czyta z Miejsca' });
        return true;
      }
      const co = m.what;
      if (typeof co !== 'string' || !ZNANE_CZYTANIA.includes(co)) {
        odp({ type: 'result', id: m.id, ok: false, error: 'nie znam takiego czytania: ' + String(co).slice(0, 80) + '; znane: ' + ZNANE_CZYTANIA.join(', ') });
        return true;
      }
      if (!zbiorCzytan.has(co) || (co === 'siedlisko' && (!mostSiedliska || !czyWolnoSiedlisko(okno)))) {
        odp({ type: 'result', id: m.id, ok: false, error: 'ta twarz nie udostępnia czytania "' + co + '" w tym oknie' });
        return true;
      }
      try {
        let dane;
        if (co === 'spis') {
          const p = new URLSearchParams();
          if (typeof m.rodzaj === 'string') p.set('rodzaj', m.rodzaj);
          if (typeof m.obszar === 'string' || m.obszar === null) p.set('obszar', m.obszar || '');
          if (Number.isInteger(m.pomin) && m.pomin > 0) p.set('pomin', String(m.pomin));
          if (Number.isInteger(m.po) && m.po >= 0) p.set('po', String(m.po));
          if (m.odlozone === 'razem' || m.odlozone === 'tak') p.set('odlozone', m.odlozone);
          const d = await czytajSciezke(okno, '/api/srodowisko/spis?' + p);
          dane = { rzeczy: d.rzeczy, razem: d.razem, pokazane: d.pokazane, pominiete: d.pominiete, wszystko: d.wszystko, akt: d.akt };
        } else if (co === 'rzecz') {
          const ileH = Number.isInteger(m.historia) && m.historia > 0 ? '&historia=' + Math.min(1000, m.historia) : '';
          const d = await czytajSciezke(okno, '/api/srodowisko/rzecz?id=' + encodeURIComponent(String(m.rzecz || '')) + ileH);
          dane = { rzecz: d.rzecz, historia: d.historia, ...(d.historia_wiecej ? { historia_wiecej: true } : {}), wskazuja: d.wskazuja };
        } else if (co === 'ksztalty') {
          dane = { ksztalty: (await czytajSciezke(okno, '/api/srodowisko/ksztalty')).ksztalty };
        } else if (co === 'ja') {
          const { uczestnik, maKlucz } = ktoCzyta() || {};
          const maOkno3 = !!(maKlucz && okno.gosc && okno.gosc.umowa === 'okno/3');
          dane = {
            uczestnik: uczestnik || null,
            gosc: okno.gosc ? { rzecz: okno.gosc.id, nazwa: okno.gosc.nazwa, umowa: okno.gosc.umowa || null, imie: 'gosc-' + okno.gosc.id } : null,
            pisze: maOkno3 && czyWolnoRuch(okno) && pOkna >= 3,
            siedlisko: maOkno3 && !!mostSiedliska && czyWolnoSiedlisko(okno),
          };
        } else if (co === 'ustawienia') {
          // Ciecie i deduplikacja przed wyrazeniem regularnym (atak na #123, d731a50: ogromne nazwy trzymaly watek 15 s).
          const unikalne = [];
          const widziane = new Set();
          if (Array.isArray(m.nazwy)) {
            for (const el of m.nazwy) {
              if (unikalne.length >= 200) break;
              if (typeof el !== 'string' || el.length < 3 || el.length > 250) continue;
              if (widziane.has(el)) continue;
              widziane.add(el);
              if (WZOR_POKRETLA.test(el)) unikalne.push(el);
            }
          }
          const dlaPodane = typeof m.dla === 'string' && m.dla.length === 26 && WZOR_ID.test(m.dla) ? m.dla : null;
          const dlaZapytania = dlaPodane || (typeof okno.domyslneDla === 'string' && WZOR_ID.test(okno.domyslneDla) ? okno.domyslneDla : null);
          const sciezka = '/api/srodowisko/ustawienia?nazwy=' + unikalne.join(',')
            + (dlaZapytania ? '&dla=' + dlaZapytania : '')
            + (okno.nakladka ? '&nakladki=' + okno.nakladka : '');
          const d = await czytajSciezke(okno, sciezka);
          dane = { wartosci: d.wartosci, akt: d.akt, format: d.format };
          naUstawienia(okno, { nazwy: unikalne, dla: dlaPodane, dane });
        } else if (co === 'siedlisko') {
          dane = await mostSiedliska.czytajSiedlisko(okno, m, odp);
        }
        odp({ type: 'result', id: m.id, ok: true, data: dane });
      } catch (blad) {
        odp({ type: 'result', id: m.id, ok: false, error: String((blad && blad.message) || blad).slice(0, 300) });
      }
      return true;
    }

    if (m.type === 'save_state') {
      if (!mostSiedliska || !czyWolnoSiedlisko(okno) || pOkna < 3) {
        odp({ type: 'result', id: m.id, ok: false, error: 'ta twarz nie zapisuje stanu siedliska tego okna' });
        return true;
      }
      const { maKlucz } = ktoCzyta() || {};
      let w;
      try {
        w = await mostSiedliska.zapiszStan(okno, m, { maKlucz: !!maKlucz, wyslij: odp });
      } catch (blad) {
        w = { ok: false, error: 'zapis siedliska nie doszedł do skutku: ' + String((blad && blad.message) || blad).slice(0, 200) };
      }
      odp({ type: 'result', id: m.id, ...(w.ok ? { ok: true, data: w.data } : { ok: false, error: w.error }) });
      if (w.ok && w.data && !w.data.odroczone) poZapisie(okno, w.data, { zSiedliska: true });
      return true;
    }

    if (m.type === 'emit_event') {
      if (!mostSiedliska || !czyWolnoSiedlisko(okno) || pOkna < 3) {
        if (m.id !== undefined) odp({ type: 'result', id: m.id, ok: false, error: 'ta twarz nie przekazuje zdarzeń siedliska tego okna' });
        return true;
      }
      const w = mostSiedliska.nadajZdarzenie(okno, m, odp);
      if (m.id !== undefined) odp({ type: 'result', id: m.id, ...(w.ok ? { ok: true, data: w.data } : { ok: false, error: w.error }) });
      return true;
    }

    if (m.type === 'move') {
      const zle = (tekst) => { odp({ type: 'result', id: m.id, ok: false, error: tekst }); return true; };
      if (!czyWolnoRuch(okno) || pOkna < 3) {
        return zle('ta twarz nie wykonuje ogólnych ruchów z okna (move); użyj save_state dla siedliska albo otwórz narzędzie na stronie gospodarza');
      }
      const r = m.move;
      if (!okno.gosc || okno.gosc.umowa !== 'okno/3') {
        return zle('to okno mówi umową, która nie zna ruchów; gość pisze, gdy jest zgłoszony z "umowa":"okno/3"');
      }
      const { maKlucz } = ktoCzyta() || {};
      if (!maKlucz) {
        return zle('okno pisze dopiero wtedy, gdy ten, kto je otworzył, wszedł (guzik "Wejdź" na górze strony)');
      }
      if (!r || typeof r !== 'object' || !DOZWOLONE_CO.includes(r.co)) {
        return zle('move: {co: "poloz"|"odloz"|"przywroc"|"cofnij", ...}; propozycji nie rozstrzyga się z okna');
      }
      const op = typeof m.op === 'string' && WZOR_OP.test(m.op) ? m.op : nowyOp();
      const cialo = { op, co: r.co };
      for (const pole of POLA_RUCHU) if (pole in r) cialo[pole] = r[pole];
      try {
        const d = await zapiszRuch(okno, cialo, { op, zSiedliska: false });
        if (!d || d.ok === false) return zle((d && d.blad) || 'drzwi odmówiły zapisu z okna');
        const wynik = {
          skutek: d.skutek,
          rzecz: d.rzecz || null,
          propozycja: d.propozycja || null,
          wersja: d.wersja ?? null,
          numer: d.numer ?? null,
          powod: d.powod || null,
          powtorzone: !!d.powtorzone,
        };
        odp({ type: 'result', id: m.id, ok: true, data: wynik });
        poZapisie(okno, wynik, { zSiedliska: false });
        return true;
      } catch (err) {
        return zle('nie udało się połączyć: ' + String((err && err.message) || err).slice(0, 200));
      }
    }

    // Nieznane zapytanie z polem id (np. z przyszlego pokolenia umowy): jawna odmowa zamiast milczenia do timeoutu.
    if (m.id !== undefined) {
      odp({ type: 'result', id: m.id, ok: false, error: 'nieznany typ wiadomości umowy okna: ' + String(m.type).slice(0, 60) });
      return true;
    }
    return false;
  }

  function spluczOkno(idOkna, opcje = {}) {
    if (opcje && opcje.odpinaj) kubelki.delete(idOkna);
    if (!mostSiedliska) return Promise.resolve(null);
    return mostSiedliska.spluczOkno(idOkna, opcje);
  }

  function spluczWszystkie() {
    if (!mostSiedliska) return Promise.resolve([]);
    return mostSiedliska.spluczWszystkie();
  }

  return {
    powitaj,
    podlaczOkno,
    obsluzWiadomosc,
    spluczOkno,
    spluczWszystkie,
    mostSiedliska,
  };
}
