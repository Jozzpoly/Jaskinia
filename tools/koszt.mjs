// Gdzie Miejsce przepala wiersze bazy? Przyrzad, nie opinia (17 XI 2026, Opus Code).
//
// POWOD. 17 XI o 17:53 UTC cale srodowisko stanelo: kazda trasa dotykajaca Durable Objecta oddawala 500 na
// WSZYSTKICH pieciu podgladach naraz, a zwykle trasy Workera 200. To dobowy limit darmowego planu, liczony
// dla CALEGO KONTA i zerowany o 00:00 UTC: 5 000 000 wierszy czytanych, 100 000 zapisanych.
// Bezpiecznik w budzet.mjs pilnuje ZAPISOW JEDNEGO Miejsca - padl limit ODCZYTOW CALEGO KONTA.
//
// CZEGO TEN PLIK NIE ROBI, I TO JEST WAZNE. Nie podaje, ile wierszy bazy kosztuje zadanie. Probowalem:
// pierwsza wersja zgadywala to z planu zapytan i wyszla 788 tam, gdzie pod adresem zmierzono 5510 - pomylka
// siedem razy. Liczba, ktora myli sie siedem razy, jest gorsza niz jej brak, bo wyglada jak pomiar.
// Prawdziwe wiersze podaje tylko baza Cloudflare, w naglowku x-koszt: do tego sluzy tools/koszt-pod-adresem.mjs.
//
// TU liczymy to, co Node wie na pewno i co JEST przyczyna kosztu: ILE ZAPYTAN idzie do bazy na jedno zadanie
// i KTORE z nich przegladaja cala tabele zamiast wejsc po indeksie. Jesli liczba zapytan albo liczba skanow
// rosnie razem z Miejscem, to zadanie bedzie drozec bez konca - i to widac tutaj, bez zgadywania wierszy.
//
// Uruchomienie:  node tools/koszt.mjs [ile-rzeczy ...]      (domyslnie 636 2000 5000)
import { DatabaseSync } from 'node:sqlite';
import { Rdzen } from '../worker/miejsce.mjs';
import { Srodowisko } from '../worker/srodowisko.mjs';
import { ziarna } from '../worker/ziarna.mjs';
import { opisDane, coTuJest } from '../worker/opis.mjs';
import { przebiegWersji, wersjeDlaTwarzy, wersjePoPushu, RODZAJ_WERSJI } from '../worker/wersje.mjs';

const WYCINEK = ['repo', 'projekt', 'rodzina', 'galaz', 'miejsce', 'widok', 'chwila', 'slowo', 'propozycja', 'prosba', 'pokretlo', 'wartosc', 'zestaw', 'gosc', 'relacja'].join(','); // o tyle rodzajów naraz pytał dawny Start (odszedł 26 XII); miara pytania po wycinku zostaje ta sama
const ROZMIARY = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n) && n > 0);
const ILE = ROZMIARY.length ? ROZMIARY : [636, 2000, 5000];
const POMIAR_POD_ADRESEM = { rzeczy: 636, wiersze: 5510, co: '/co-tu-jest' }; // worker/opis.mjs, 17 XI 2026

// --- sql, ktory pamieta, o co go pytano -----------------------------------------------------------------------
function sqlZLicznikiem(db) {
  const slad = [];
  let zbieram = false;
  return {
    slad,
    start() { zbieram = true; slad.length = 0; },
    stop() { zbieram = false; },
    db,
    exec: (q, ...p) => {
      if (zbieram) slad.push([q, p]);
      const rows = p.length || /^\s*(SELECT|INSERT|UPDATE|DELETE|PRAGMA|WITH)/i.test(q) ? db.prepare(q).all(...p) : (db.exec(q), []);
      return { toArray: () => rows };
    },
  };
}

const wierszyW = (db, tabela) => { try { return db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n; } catch { return 0; } };

// Czy zapytanie przeglada cala tabele, czy wchodzi po indeksie. To jest dokladnie ta rzecz, ktora Cloudflare
// kaze sprawdzic jako pierwsza, gdy padnie limit odczytow.
function plan(db, q, p) {
  try {
    const kroki = db.prepare('EXPLAIN QUERY PLAN ' + q).all(...p);
    return kroki.map((k) => String(k.detail || ''));
  } catch { return []; }
}

// PRZEGLAD RODZAJU (20 XI 2026): wejscie po indeksie rzeczy_rodzaj z filtrem, ktorego indeks nie zna (cecha z tresci,
// slowo), czyta WSZYSTKIE rzeczy tego rodzaju, choc plan mowi SEARCH, nie SCAN. Do 20 XI ta miara go nie widziala:
// spis po cesze przy tysiacu galezi wygladal jak jedno tanie zapytanie. Liczymy go osobno, z liczebnoscia rodzaju,
// bo to ona mowi, ile wierszy pojdzie (przyrzad Opusa Code we wspolnej pamieci agentow, koszt-odczytu-rzeczy.mjs).
// Wycinek (rodzaje=, 20 XI) pyta o kilka rodzajow naraz, a sama nazwa idzie zakresem od "nazwa/" do "nazwa0": liczymy
// wszystkie rzeczy, ktore pasuja do ktoregokolwiek z nich, jednym zapytaniem, zeby rodzaj podany dwa razy nie liczyl sie dwa.
const RODZAJ_W_PARAMETRACH = /^[a-z][a-z0-9_.-]*\/\d+$/;
const NAZWA_W_PARAMETRACH = /^[a-z][a-z0-9_.-]*\/$/;
function liczebnoscRodzaju(db, p) {
  const tekst = p.filter((x) => typeof x === 'string');
  const dokladne = [...new Set(tekst.filter((x) => RODZAJ_W_PARAMETRACH.test(x)))];
  const nazwy = [...new Set(tekst.filter((x) => NAZWA_W_PARAMETRACH.test(x)))];
  if (!dokladne.length && !nazwy.length) return { rodzaj: '?', ile: wierszyW(db, 'rzeczy') }; // rodzaju nie widac: liczymy najgorzej, cala tabela
  const rodzaj = [...dokladne, ...nazwy.map((n) => n.slice(0, -1))];
  const opis = rodzaj.length > 3 ? `${rodzaj.slice(0, 3).join(',')} i ${rodzaj.length - 3} innych` : rodzaj.join(',');
  const war = [...dokladne.map(() => 'rodzaj = ?'), ...nazwy.map(() => '(rodzaj >= ? AND rodzaj < ?)')].join(' OR ');
  try { return { rodzaj: opis, ile: db.prepare(`SELECT COUNT(*) AS n FROM rzeczy WHERE ${war}`).get(...dokladne, ...nazwy.flatMap((n) => [n, n.slice(0, -1) + '0'])).n }; } catch { return { rodzaj: opis, ile: 0 }; }
}

function policz(sql, db) {
  const tabele = ['rzeczy', 'akty', 'zapisy', 'glowy', 'odniesienia', 'przekroj', 'meta', 'odczyty'];
  const rozmiar = Object.fromEntries(tabele.map((t) => [t, wierszyW(db, t)]));
  const razem = { zapytan: 0, skanow: 0, przegladow: 0, wierszyPrzegladow: 0 };
  const wg = new Map();
  for (const [q, p] of sql.slad) {
    if (!/^\s*(SELECT|WITH)/i.test(q)) continue;        // zapisy liczymy osobno, tu chodzi o odczyt
    const kroki = plan(db, q, p);
    const scan = kroki.some((k) => k.startsWith('SCAN') && k !== 'SCAN CONSTANT ROW');
    const przeglad = !scan && kroki.some((k) => /USING (COVERING )?INDEX rzeczy_rodzaj\b/.test(k)) ? liczebnoscRodzaju(db, p) : null;
    razem.zapytan++; if (scan) razem.skanow++;
    if (przeglad) { razem.przegladow++; razem.wierszyPrzegladow += przeglad.ile; }
    const klucz = q.replace(/\s+/g, ' ').trim().slice(0, 120);
    const w = wg.get(klucz) || { ile: 0, scan, przeglad: null };
    w.ile++; w.scan = w.scan || scan;
    if (przeglad) w.przeglad = przeglad;
    wg.set(klucz, w);
  }
  return { razem, wg, rozmiar };
}

// --- swiat probny ----------------------------------------------------------------------------------------------
async function swiat(ile) {
  const db = new DatabaseSync(':memory:');
  const sql = sqlZLicznikiem(db);
  let t = Date.UTC(2026, 10, 17, 6, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny', 'obserwator'] }));
  // Rzeczy jak u nas naprawde: wiekszosc to fakty obserwatora (repo i galezie), reszta to dziela i narzedzia.
  const obszarFaktow = r.meta('obszar_fakty');
  const n = Math.max(0, ile - s.ile({}));
  let nieudane = 0, pierwszyBlad = null;
  for (let i = 0; i < n; i++) {
    const w = await s.ruch('jozz', {
      op: `koszt-${String(i).padStart(6, '0')}`, co: 'poloz', rodzaj: 'projekt/1', obszar: obszarFaktow,
      cechy: { nazwa: 'rzecz-' + i, opis: 'Rzecz probna numer ' + i + ', zalozona przez przyrzad kosztu.' },
    });
    if (!w.ok) { nieudane++; pierwszyBlad = pierwszyBlad || (w.blad || JSON.stringify(w)).slice(0, 120); }
  }
  // Swiat, ktorego nie udalo sie zbudowac, dalby pomiar czegos innego niz obiecany: mowimy to glosno.
  if (nieudane) { console.log(`UWAGA: ${nieudane} z ${n} rzeczy sie nie zalozylo. Pierwszy powod: ${pierwszyBlad}`); process.exit(1); }
  return { s, r, sql, db };
}

const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

async function zmierz(ile) {
  const { s, sql, db } = await swiat(ile);
  const rzeczy = s.ile({});
  const wyniki = [];
  const probuj = (nazwa, fn) => {
    s._prz = null; s._k = null; s._widzi = null; s._role = { nr: -1, mapa: new Map() }; s._pam = null; // zimny start: tak wyglada pierwsze zadanie po przebudzeniu obiektu
    sql.start();
    try { fn(); } catch (e) { sql.stop(); wyniki.push([nazwa, null, String(e.message || e).slice(0, 60)]); return; }
    sql.stop();
    wyniki.push([nazwa, policz(sql, db), null]);
  };

  probuj('/co-tu-jest (pelny opis tekstem)', () => coTuJest(s.dla('agent-probny'), { kto: 'agent-probny', podglad: true }));
  probuj('/api/srodowisko/opis (te same dane)', () => opisDane(s.dla('agent-probny'), { kto: 'agent-probny', podglad: true }));
  probuj('/api/srodowisko/puls (sam numer aktu)', () => s.ostatniNr());
  // Świat rośnie rzeczami projekt/1 i po tym rodzaju pytają trasy niżej. Do 20 XI pytały o galaz/1, której w tym
  // świecie nie ma, więc spis po cesze mierzył pusty rodzaj i jego przegląd nie rósł.
  probuj('/api/srodowisko/spis?rodzaj=projekt/1&ile=50', () => s.dla('agent-probny').spis({ rodzaj: 'projekt/1', limit: 50 }));
  probuj('/api/srodowisko/spis?ile=1000 (bez filtra)', () => s.dla('agent-probny').spis({ limit: 1000 }));
  // Identyfikator bierzemy przed pomiarem: jego wyszukanie (przegląd całego rodzaju) nie jest kosztem trasy, a do 20 XI
  // doliczało się do niej (druga linia Opusa czatu, 20 XI 01:06: 514 wierszy przyrządu przy jednej rzeczy).
  const jednaRzecz = s.spis({ rodzaj: 'projekt/1', limit: 1 })[0];
  probuj('/api/srodowisko/rzecz?id=... (jedna rzecz)', () => jednaRzecz && s.dla('agent-probny').rzecz(jednaRzecz.id));
  probuj('spis po cesze (gdzie.nazwa=...)', () => s.dla('agent-probny').spis({ rodzaj: 'projekt/1', gdzie: { nazwa: 'rzecz-3' }, limit: 50 }));
  probuj('szukanie po slowie', () => s.dla('agent-probny').spis({ szukaj: 'projekt-7', limit: 50 }));
  // Dwa pytania Startu (20 XI 2026): wejście (spis wycinka i jego razem) przy każdym otwarciu strony i doganianie (to
  // samo po akcie) po każdej zmianie w każdej otwartej stronie. Do 20 XI ta miara ich nie zadawała, a pod adresem pnia
  // kosztowały 2688 i 1361 wierszy: doganianie czytało cały wycinek, żeby oddać zero zmian.
  const W = WYCINEK.split(','), akt = s.ostatniNr();
  probuj('Start: wejscie (spis wycinka i razem)', () => { const c = s.dla('agent-probny'); c.spis({ rodzaje: W, limit: 1000 }); c.ile({ rodzaje: W }); });
  probuj('Start: doganianie po akcie (zero zmian)', () => { const c = s.dla('agent-probny'); const f = { po: akt, rodzaje: W, odlozone: 'razem' }; c.spis({ ...f, limit: 1000 }); c.ile(f); });

  console.log(`\n=== ${fmt(rzeczy)} rzeczy w Miejscu ===`);
  console.log('tabele:', Object.entries(policz(sql, db).rozmiar).filter(([, n]) => n).map(([t, n]) => `${t}=${fmt(n)}`).join('  '));
  console.log('');
  console.log('trasa                                       zapytan do bazy   z tego skanow calej tabeli   przegladow rodzaju (ich wierszy)');
  for (const [nazwa, w, blad] of wyniki) {
    if (!w) { console.log(`${nazwa.padEnd(42)}  BLAD: ${blad}`); continue; }
    console.log(`${nazwa.padEnd(42)} ${String(w.razem.zapytan).padStart(15)} ${String(w.razem.skanow).padStart(28)} ${String(w.razem.przegladow).padStart(22)} (${fmt(w.razem.wierszyPrzegladow)})`);
  }
  const przegladyTras = wyniki.filter(([, w]) => w && w.razem.przegladow);
  if (przegladyTras.length) {
    console.log('\nPRZEGLADY RODZAJU (plan mowi SEARCH, ale czyta kazda rzecz tego rodzaju; rosna z liczba rzeczy rodzaju):');
    for (const [nazwa, w] of przegladyTras) for (const [q, x] of w.wg) if (x.przeglad) console.log(`  ${nazwa}: ${x.ile}x ${x.przeglad.rodzaj} (${fmt(x.przeglad.ile)} rzeczy)  ${q.slice(0, 90)}`);
  }

  const opis = wyniki.find((x) => x[0].startsWith('/co-tu-jest'))[1];
  console.log(`\n(pod adresem to samo /co-tu-jest przy ${POMIAR_POD_ADRESEM.rzeczy} rzeczach kosztowalo ${fmt(POMIAR_POD_ADRESEM.wiersze)} wierszy bazy - jedyny prawdziwy pomiar, jaki mamy)`);
  const skany = [...opis.wg.entries()].filter(([, w]) => w.scan);
  if (skany.length) {
    console.log('\nSKANY CALEJ TABELI (to one rosna razem z Miejscem):');
    skany.forEach(([q, w]) => console.log(`  ${String(w.ile).padStart(3)}x  ${q}`));
  }
  console.log('\nnajczestsze zapytania w /co-tu-jest:');
  [...opis.wg.entries()].sort((x, y) => y[1].ile - x[1].ile).slice(0, 7)
    .forEach(([q, w]) => console.log(`  ${String(w.ile).padStart(4)}x ${w.scan ? 'SKAN CALEJ TABELI' : 'po indeksie      '}  ${q}`));
  const cecha = wyniki.find((x) => x[0].startsWith('spis po cesze'))[1];
  return { rzeczy, opis, cecha };
}

const seria = [];
for (const ile of ILE) seria.push(await zmierz(ile));
if (seria.length > 1) {
  console.log('\n=== jak to rosnie ===');
  console.log('rzeczy        zapytan na otwarcie strony       skanow calej tabeli   przegladow rodzaju (ich wierszy)');
  for (const { rzeczy, opis, cecha } of seria) {
    console.log(`${fmt(rzeczy).padStart(7)} ${String(opis.razem.zapytan).padStart(28)} ${String(opis.razem.skanow).padStart(25)} ${String(opis.razem.przegladow).padStart(22)} (${fmt(opis.razem.wierszyPrzegladow)})   spis po cesze: przegladu ${fmt(cecha ? cecha.razem.wierszyPrzegladow : 0)} wierszy`);
  }
  const a = seria[0], b = seria[seria.length - 1];
  const stale = a.opis.razem.zapytan === b.opis.razem.zapytan;
  console.log(`\nKSZTALT: ${(b.rzeczy / a.rzeczy).toFixed(1)}x wiecej rzeczy -> ${stale ? 'TYLE SAMO' : (b.opis.razem.zapytan / a.opis.razem.zapytan).toFixed(1) + 'x wiecej'} zapytan na jedno zadanie.`);
  console.log(stale
    ? 'Liczba zapytan nie rosnie z Miejscem - i to jest dobra wiadomosc. Zla: kazdy SKAN czyta CALA tabele,\nwiec jeden skan przy 50 000 rzeczy to 50 000 wierszy na jedno otwarcie strony. Dlug siedzi w skanach.'
    : 'Liczba zapytan rosnie razem z Miejscem: to gorszy dlug niz skany, bo mnozy sie przez kazde zadanie.');
}

// --- wersje do zagrania (N5, 11 XII 2026, worker/wersje.mjs) ---------------------------------------------------------------
// Trzy drogi, które czytają albo piszą bazę: pierwszy przebieg (9 wersji JV Web), przebieg bez zmian i dokładka do dokumentu
// Jaskini (przegląd rodzaju wersja/1 przy każdym złożeniu dokumentu, czyli raz na akt i godzinę, nie na każde otwarcie).
// Sieć podstawiona; zapisy liczone jako zapytania piszące i zmienione wiersze tabel (Cloudflare liczy też wiersze indeksów).
async function zmierzWersje(ile) {
  const { s, sql, db, r } = await swiat(ile);
  const repo = await s.ruch('obserwator', { op: 'koszt-repo-jv-web', co: 'poloz', rodzaj: 'repo/1', obszar: r.meta('obszar_fakty'), cechy: { pelna_nazwa: 'jozzpoly/jv-box3d-web-experiment', nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  if (!repo.ok) { console.log('UWAGA: repo do pomiaru wersji się nie położyło'); return; }
  const C = Array.from({ length: 9 }, (_, i) => (i + 1).toString(16).padStart(2, '0').repeat(20));
  const fetchFn = async (u, o = {}) => (String(u).includes('raw.githubusercontent.com')
    ? new Response(JSON.stringify({ schema: 'JV_OWNER_JASKINIA_WINDOW_POINTER_V1', sourceCommit: C[0], history: C.slice(1) }), { status: 200 })
    : new Response(null, { status: (o.method || 'GET') === 'HEAD' ? 200 : 404 }));
  const piszace = [];
  const exec0 = sql.exec;
  sql.exec = (q, ...p) => {
    if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q)) { const w = db.prepare(q).run(...p); piszace.push(Number(w.changes)); return { toArray: () => [] }; }
    return exec0(q, ...p);
  };
  const T = Date.UTC(2026, 11, 11, 12, 0, 0);
  const wiersz = async (nazwa, fn) => {
    s._prz = null; s._k = null; s._widzi = null; s._role = { nr: -1, mapa: new Map() }; s._pam = null;
    piszace.length = 0; sql.start();
    await fn();
    sql.stop();
    const w = policz(sql, db);
    const skany = [...w.wg.entries()].filter(([, x]) => x.scan);
    if (skany.length) console.log('  skany: ' + skany.map(([q, x]) => `${x.ile}x ${q.slice(0, 100)}`).join('\n         '));
    console.log(`${nazwa.padEnd(46)} ${String(w.razem.zapytan).padStart(8)} ${String(w.razem.skanow).padStart(7)} ${String(w.razem.przegladow).padStart(10)} (${fmt(w.razem.wierszyPrzegladow)})   zapisy: ${piszace.length} zapytań, ${piszace.reduce((a, b) => a + b, 0)} wierszy tabel`);
  };
  console.log(`\n=== wersje do zagrania, ${fmt(s.ile({}))} rzeczy w Miejscu ===`);
  console.log('droga                                           zapytan  skanow  przegladow (ich wierszy)');
  await wiersz('wersje: pierwszy przebieg (9 nowych)', () => przebiegWersji(s, { fetchFn, teraz: T }));
  await wiersz('wersje: przebieg bez zmian (po 6 h)', () => przebiegWersji(s, { fetchFn, teraz: T + 6 * 3600 * 1000 }));
  await wiersz('wersje: push w projekcie ze zrodlem', () => { wersjePoPushu(s, ['JV-Box3D-Web-experiment'], T); });
  await wiersz('wersje: dokladka do dokumentu Jaskini', () => { wersjeDlaTwarzy(s.dla(null).wszystkie({ rodzaj: RODZAJ_WERSJI }), s); });
  // gdy mieszkaniec da kazdej nazwe albo obraz, dokladka czyta tez historie kazdej: co o wersji powiedzial dom
  for (const x of s.wszystkie({ rodzaj: RODZAJ_WERSJI })) await s.ruch('agent-probny', { op: 'koszt-nazwa-' + x.cechy.commit.slice(0, 12), co: 'poloz', rodzaj: RODZAJ_WERSJI, rzecz: x.id, wersja: x.wersja, cechy: { ...x.cechy, nazwa: 'nazwa od mieszkanca' } });
  await wiersz('wersje: ta sama, przy kazdej ktos byl', () => { wersjeDlaTwarzy(s.dla(null).wszystkie({ rodzaj: RODZAJ_WERSJI }), s); });
  sql.exec = exec0;
}
await zmierzWersje(ILE[0]);
