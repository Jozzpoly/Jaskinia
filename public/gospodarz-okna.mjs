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
// 5. Praca narzędzia w tej przeglądarce (remember, restore; 16 XII 2026): twarz podaje pamięć z pamiec-okna.mjs, a moduł pilnuje
//    umowy: kto może, co odpowiedzieć i że restore idzie raz na uruchomienie strony.

import { utworzMostSiedliska } from './siedlisko-most.mjs';

const ZNANE_CZYTANIA = ['spis', 'rzecz', 'ksztalty', 'ja', 'ustawienia', 'siedlisko'];
const DOZWOLONE_CO = ['poloz', 'odloz', 'przywroc', 'cofnij'];
const POLA_RUCHU = ['rodzaj', 'cechy', 'zmiany', 'rzecz', 'wersja', 'obszar', 'powod', 'do'];
const POZIOMY = Object.assign(Object.create(null), { info: 'info', uwaga: 'warn', warn: 'warn', blad: 'error', error: 'error', flag: 'flag' });
const WZOR_PROGRAMU = /^[a-z0-9_-]{1,40}\/[0-9]{1,4}$/;
const WZOR_POKRETLA = /^[a-z0-9_.]{3,250}$/;
const WZOR_ID = /^[0-9a-z]{26}$/;
const WZOR_OP = /^[A-Za-z0-9_-]{8,80}$/;

const LIMIT_EKSPORTU_DOMYSLNY = 64 * 1024 * 1024;
const ZAKAZANE_ROZSZERZENIA_EKSPORTU = new Set([
  'html', 'htm', 'xhtml', 'shtml', 'xht', 'svg', 'svgz', 'xml', 'xsl', 'xslt', 'mht', 'mhtml',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'jse',
  'exe', 'dll', 'ocx', 'com', 'bat', 'cmd', 'scr', 'pif', 'ps1', 'psm1', 'psd1',
  'vbs', 'vbe', 'wsf', 'wsh', 'sh', 'bash', 'zsh', 'fish',
  'hta', 'msi', 'msp', 'mst', 'dmg', 'app', 'lnk', 'url', 'webloc', 'desktop', 'appref-ms',
  'jar', 'crx', 'chm', 'cpl', 'msc', 'gadget', 'reg', 'wasm',
]);
const ZAKAZANE_NAZWY_URZADZEN_EKSPORTU = new Set([
  'CON', 'PRN', 'AUX', 'NUL',
  ...Array.from({ length: 9 }, (_, i) => 'COM' + (i + 1)),
  ...Array.from({ length: 9 }, (_, i) => 'LPT' + (i + 1)),
]);
const ZAKAZANE_TYPY_EKSPORTU = new Set([
  'text/html', 'application/xhtml+xml', 'image/svg+xml', 'image/svg+xml-compressed',
  'text/javascript', 'application/javascript', 'application/x-javascript',
  'text/ecmascript', 'application/ecmascript', 'application/wasm',
  'application/hta', 'application/x-msdownload', 'application/x-executable',
  'application/x-sh', 'application/x-bat', 'application/x-dosexec',
  'application/vnd.microsoft.portable-executable', 'text/x-shellscript',
]);

function bezpiecznaNazwaEksportu(wartosc) {
  if (typeof wartosc !== 'string') return null;
  let nazwa;
  try { nazwa = wartosc.normalize('NFC'); } catch { nazwa = wartosc; }
  nazwa = nazwa.split('/').pop().split(String.fromCharCode(92)).pop();
  // Remove control/format characters (including bidi overrides), then neutralize Windows path/ADS characters.
  nazwa = Array.from(nazwa).filter((znak) => !/[\p{Cc}\p{Cf}]/u.test(znak)).join('');
  nazwa = nazwa.replace(/[<>:"|?*]/g, '_').trim();
  // Windows drops trailing dots/spaces when saving; strip them before checking the final extension.
  nazwa = nazwa.replace(/[. ]+$/g, '');
  while (nazwa.startsWith('.')) nazwa = nazwa.slice(1);
  if (!nazwa) return null;
  const rozszerzenie = nazwa.includes('.') ? nazwa.split('.').pop().toLowerCase() : '';
  if (ZAKAZANE_ROZSZERZENIA_EKSPORTU.has(rozszerzenie)) return null;
  const podstawa = nazwa.split('.')[0].trim().toUpperCase();
  if (ZAKAZANE_NAZWY_URZADZEN_EKSPORTU.has(podstawa)) return null;
  const skrocona = Array.from(nazwa).slice(0, 160).join('').replace(/[. ]+$/g, '');
  if (!skrocona) return null;
  const koncoweRozszerzenie = skrocona.includes('.') ? skrocona.split('.').pop().toLowerCase() : '';
  if (ZAKAZANE_ROZSZERZENIA_EKSPORTU.has(koncoweRozszerzenie)) return null;
  return skrocona;
}

// This is the sender-declared Blob MIME type. It is not proof of the bytes' actual format.
function zadeklarowanyTypEksportu(blob) {
  const surowy = typeof blob?.type === 'string' ? blob.type.trim().toLowerCase() : '';
  // obcięcie po średniku: 'text/html ;' (ze spacją) omijał listę zakazanych typów i zapisywał się jako strona (atak 15 XII)
  const typ = (surowy.split(';', 1)[0].trim() || 'application/octet-stream').slice(0, 127).trim();
  if (ZAKAZANE_TYPY_EKSPORTU.has(typ) ||
      ['javascript', 'ecmascript', 'x-msdownload', 'x-executable', 'x-dosexec', 'portable-executable', 'shellscript'].some((fragment) => typ.includes(fragment))) return null;
  return typ || 'application/octet-stream';
}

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
  limitMowy = null, // osobny wyzszy sufit dla mowy/hello (domyslnie wyprowadzany z limitPytan, np. >=120 / 2 s dla 60 kl./s)
  teraz = () => Date.now(),
  nowyOp = losowyOp,
  naPrzedstawienie = () => {},
  naMowe = () => {},
  naUstawienia = () => {},
  naOdpowiedzProgramu = () => {},
  naEksportPliku = () => ({ ok: false, error: 'ta twarz nie przyjmuje plików z okien narzędzi' }),
  limitEksportu = LIMIT_EKSPORTU_DOMYSLNY,
  // praca narzędzia w tej przeglądarce (pamiec-okna.mjs): { zapisz(okno, stan), wczytaj(okno) }; twarz bez niej odmawia remember od razu
  pamiec = null,
  poZapisie: poZapisieSurowe = () => {},
  opcjeSiedliska = {},
} = {}) {
  const poZapisie = (o, d, info) => {
    try { poZapisieSurowe(o, d, info); } catch { /* blad odswiezenia twarzy po zapisie nie wysyla drugiej odpowiedzi do swiata */ }
  };
  const zbiorCzytan = new Set(czytania);
  const limitEksportuBajtow = Number.isSafeInteger(limitEksportu) && limitEksportu > 0
    ? Math.min(limitEksportu, LIMIT_EKSPORTU_DOMYSLNY)
    : LIMIT_EKSPORTU_DOMYSLNY;
  const kubelki = new Map(); // idOkna -> { od, ile, odmowy }
  const kubelkiMowy = new Map(); // idOkna -> { start, licznik }
  const biegi = new WeakMap(); // okno -> { bieg, ruszone }: jedno uruchomienie strony narzędzia
  // "remember" mówi tylko ten, kto pamięta: twarz nie zapowie go bez pamięci ani nie przemilczy, gdy ją ma
  const zdolnosci = [...(Array.isArray(umie) ? umie : []).filter((x) => x !== 'remember'), ...(pamiec ? ['remember'] : [])];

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
      ...(zdolnosci.length ? { umie: [...zdolnosci] } : {}),
    };
  }

  const maPamiec = (okno) => !!(pamiec && okno && okno.gosc && typeof okno.gosc.id === 'string' && pokolenieOkna(okno) >= 2);

  // Zaraz po hi: zapamiętana praca wraca do narzędzia jednym restore na uruchomienie strony. `bieg` to numer tego uruchomienia
  // (twarz liczy wczytania ramki); drugie powitanie w tym samym biegu nic nie wysyła. Nic nie wysyła też wtedy, gdy narzędzie
  // zdążyło już coś zapamiętać, zanim stan się wczytał: ręka była pierwsza.
  // Okno może pokazywać pracę z domu (16 XII 2026): twarz podaje wtedy okno.zDomu(kiedy) → { state, at } | null. „najpierw” pyta
  // przed pamięcią przeglądarki (dom ma nowszą wersję z innego urządzenia), „potem”, gdy ta przeglądarka nic o oknie nie wie.
  async function przypomnij(okno, bieg, wyslij) {
    const zDomu = okno && typeof okno.zDomu === 'function' ? async (kiedy) => { try { return await okno.zDomu(kiedy); } catch { return null; } } : null;
    if (!maPamiec(okno) && !zDomu) return false;
    const byl = biegi.get(okno);
    if (byl && bieg !== undefined && byl.bieg === bieg) return false;
    const ten = { bieg, ruszone: false };
    biegi.set(okno, ten);
    let w = null;
    if (zDomu) w = await zDomu('najpierw');
    if (!w && maPamiec(okno)) { try { w = await pamiec.wczytaj(okno); } catch { if (!zDomu) return false; } }
    if (!w && zDomu) w = await zDomu('potem');
    if (!w || ten.ruszone || biegi.get(okno) !== ten) return false;
    (wyslij || domyslneWyslij(okno))({ type: 'restore', state: w.state, at: w.at, ...(w.praca ? { praca: w.praca } : {}) });
    return true;
  }

  function podlaczOkno(okno, wyslij) {
    if (!okno || !mostSiedliska || !czyWolnoSiedlisko(okno)) return null;
    return mostSiedliska.podlaczOkno(okno, wyslij || domyslneWyslij(okno));
  }

  function sprawdzKubelek(okno) {
    if (!limitPytan || typeof limitPytan !== 'object') return true;
    const limitIle = typeof limitPytan.ile === 'number' && Number.isFinite(limitPytan.ile) ? Math.max(0, Math.floor(limitPytan.ile)) : 20;
    const oknoMs = typeof limitPytan.oknoMs === 'number' && Number.isFinite(limitPytan.oknoMs) && limitPytan.oknoMs > 0 ? Math.floor(limitPytan.oknoMs) : 2000;
    const t = teraz();
    const klucz = okno && okno.id ? okno.id : okno;
    let k = kubelki.get(klucz);
    if (!k || t - k.od >= oknoMs) {
      k = { od: t, ile: 0, odmowy: 0 };
      kubelki.set(klucz, k);
    }
    if (k.ile >= limitIle) {
      k.odmowy = (k.odmowy || 0) + 1;
      return false;
    }
    k.ile++;
    return true;
  }

  function czyWyslacOdmoweKubelka(okno) {
    const idK = okno && okno.id ? okno.id : okno;
    const k = kubelki.get(idK);
    return !k || (k.odmowy || 0) <= 3;
  }

  function sprawdzKubelekMowy(okno) {
    const cfg = limitMowy && typeof limitMowy === 'object'
      ? limitMowy
      : (limitPytan && typeof limitPytan === 'object'
          ? {
              ile: Math.max(120, (typeof limitPytan.ile === 'number' && Number.isFinite(limitPytan.ile) ? Math.max(1, Math.floor(limitPytan.ile)) : 20) * 6),
              oknoMs: typeof limitPytan.oknoMs === 'number' && Number.isFinite(limitPytan.oknoMs) && limitPytan.oknoMs > 0 ? Math.floor(limitPytan.oknoMs) : 2000,
            }
          : null);
    if (!cfg) return true;
    const mIle = typeof cfg.ile === 'number' && Number.isFinite(cfg.ile) ? Math.max(0, Math.floor(cfg.ile)) : 120;
    const mOknoMs = typeof cfg.oknoMs === 'number' && Number.isFinite(cfg.oknoMs) && cfg.oknoMs > 0 ? Math.floor(cfg.oknoMs) : 2000;
    const terazMs = teraz();
    const idK = okno && okno.id ? okno.id : okno;
    let km = kubelkiMowy.get(idK);
    if (!km || terazMs - km.start >= mOknoMs) {
      km = { start: terazMs, licznik: 0 };
      kubelkiMowy.set(idK, km);
    }
    if (km.licznik >= mIle) return false;
    km.licznik++;
    return true;
  }

  async function obsluzWiadomosc(okno, m, wyslij) {
    if (!okno || !m || typeof m !== 'object' || m.jaskinia !== 1 || typeof m.type !== 'string') return false;
    const odp = wyslij || domyslneWyslij(okno);

    if (m.type === 'hello') {
      if (!sprawdzKubelekMowy(okno)) return true;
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

    if (m.type === 'state' || m.type === 'signals' || m.type === 'event' || m.type === 'flag') {
      if (!sprawdzKubelekMowy(okno)) return true;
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

    // Poza kubełkiem pytań, bo ostatni stan ma dojść zawsze: pamięć sama łączy zapisy i pilnuje tempa, rozmiaru i kształtu.
    if (m.type === 'remember' && maPamiec(okno)) {
      let w;
      if (m.state === undefined) w = { ok: false, error: 'remember wymaga pola state: stan do zapamiętania albo null, który czyści zapis' };
      else {
        const b = biegi.get(okno); if (b) b.ruszone = true; else biegi.set(okno, { bieg: undefined, ruszone: true });
        try { w = await pamiec.zapisz(okno, m.state); } catch (blad) { w = { ok: false, error: 'zapis w tej przeglądarce nie doszedł do skutku: ' + String((blad && blad.message) || blad).slice(0, 200) }; }
      }
      if (m.id !== undefined) odp({ type: 'result', id: m.id, ...(w && w.ok ? { ok: true, data: { at: w.at } } : { ok: false, error: (w && w.error) || 'ta przeglądarka nie zapisała pracy narzędzia' }) });
      return true;
    }

    if (m.type === 'read' || m.type === 'save_state' || m.type === 'emit_event' || m.type === 'move' || m.type === 'export_file' || m.id !== undefined) {
      if (!sprawdzKubelek(okno)) {
        if (czyWyslacOdmoweKubelka(okno)) {
          if (m.id !== undefined) odp({ type: 'result', id: m.id, ok: false, error: 'za dużo pytań z okna naraz; spróbuj za chwilę' });
        }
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
          dane = { rzecz: d.rzecz, historia: d.historia, ...(d.historia_wiecej ? { historia_wiecej: true } : {}), wskazuja: d.wskazuja, ...(d.uzywa ? { uzywa: d.uzywa } : {}), ...(d.uzywa_wiecej ? { uzywa_wiecej: d.uzywa_wiecej } : {}) };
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

    if (m.type === 'export_file') {
      const zle = (tekst) => {
        if (m.id !== undefined && m.id !== null) odp({ type: 'result', id: m.id, ok: false, error: tekst });
        return true;
      };
      if (pOkna < 2 || !okno.gosc || typeof okno.gosc.id !== 'string') {
        return zle('to okno nie ma uprawnienia do przekazywania plików');
      }
      if (m.id === undefined || m.id === null) return true;
      if (typeof Blob === 'undefined' || !(m.blob instanceof Blob)) {
        return zle('eksport musi przekazywać prawdziwy plik Blob');
      }
      if (!Number.isSafeInteger(m.blob.size) || m.blob.size < 1) {
        return zle('plik jest pusty albo ma nieprawidłowy rozmiar');
      }
      if (m.blob.size > limitEksportuBajtow) {
        return zle('plik przekracza limit gospodarza (' + Math.round(limitEksportuBajtow / 1024 / 1024) + ' MiB)');
      }
      // nazwa 60 MB zamrażała stronę na ok. 7 s, zanim cokolwiek ją skróciło (atak 15 XII)
      if (typeof m.nazwa === 'string' && m.nazwa.length > 1000) return zle('nazwa pliku jest za długa (najwyżej 1000 znaków)');
      const nazwa = bezpiecznaNazwaEksportu(m.nazwa);
      if (!nazwa) return zle('nazwa pliku jest pusta albo ma niedozwolone rozszerzenie');
      const typ = zadeklarowanyTypEksportu(m.blob);
      if (!typ) return zle('ten rodzaj pliku może zawierać aktywną treść i nie jest przekazywany');
      let wynik;
      try {
        wynik = await naEksportPliku(okno, { blob: m.blob, nazwa, typ, rozmiar: m.blob.size });
      } catch (blad) {
        return zle('gospodarz nie przyjął pliku: ' + String((blad && blad.message) || blad).slice(0, 180));
      }
      if (!wynik || wynik.ok === false) {
        return zle((wynik && wynik.error) || 'gospodarz nie przyjął pliku');
      }
      odp({ type: 'result', id: m.id, ok: true, data: { nazwa, typ, rozmiar: m.blob.size } });
      return true;
    }

    if (m.type === 'remember') {
      if (m.id !== undefined) odp({ type: 'result', id: m.id, ok: false, error: pamiec ? 'to okno nie ma uprawnienia do zapamiętywania pracy' : 'ta twarz nie pamięta pracy narzędzi: po zamknięciu karty stan ginie' });
      return true;
    }

    if (m.type === 'save_state') {
      if (!mostSiedliska || !czyWolnoSiedlisko(okno) || pOkna < 3) {
        odp({ type: 'result', id: m.id, ok: false, error: 'ta twarz nie zapisuje stanu siedliska tego okna' });
        return true;
      }
      let w;
      try {
        const { maKlucz } = ktoCzyta() || {};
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
      let w;
      try {
        w = mostSiedliska.nadajZdarzenie(okno, m, odp);
      } catch (blad) {
        w = { ok: false, error: 'przekaz zdarzenia nie doszedł do skutku: ' + String((blad && blad.message) || blad).slice(0, 200) };
      }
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
      let maKlucz = false;
      try {
        maKlucz = !!(ktoCzyta() || {}).maKlucz;
      } catch (blad) {
        return zle('nie udało się sprawdzić wejścia: ' + String((blad && blad.message) || blad).slice(0, 200));
      }
      if (!maKlucz) {
        return zle('okno pisze dopiero wtedy, gdy ten, kto je otworzył, wszedł (guzik "Wejdź" na górze strony)');
      }
      if (!r || typeof r !== 'object' || !DOZWOLONE_CO.includes(r.co)) {
        return zle('move: {co: "poloz"|"odloz"|"przywroc"|"cofnij", ...}; propozycji nie rozstrzyga się z okna');
      }
      const op = typeof m.op === 'string' && WZOR_OP.test(m.op) ? m.op : nowyOp();
      const cialo = { op, co: r.co };
      for (const pole of POLA_RUCHU) if (pole in r) cialo[pole] = r[pole];
      let d;
      try {
        d = await zapiszRuch(okno, cialo, { op, zSiedliska: false });
      } catch (err) {
        return zle('nie udało się połączyć: ' + String((err && err.message) || err).slice(0, 200));
      }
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
    if (opcje && opcje.odpinaj) kubelkiMowy.delete(idOkna);
    if (!mostSiedliska) return Promise.resolve(null);
    return mostSiedliska.spluczOkno(idOkna, opcje);
  }

  function spluczWszystkie() {
    if (!mostSiedliska) return Promise.resolve([]);
    return mostSiedliska.spluczWszystkie();
  }

  return {
    powitaj,
    przypomnij,
    maPamiec,
    podlaczOkno,
    obsluzWiadomosc,
    spluczOkno,
    spluczWszystkie,
    mostSiedliska,
  };
}
