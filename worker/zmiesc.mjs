// Odpowiedź, która mieści się w granicy i dalej jest całym JSON-em (16 XII 2026, pomocnik Opusa Code, po audycie Muse).
//
// Do tego dnia narzędzia agentów cięły tekst odpowiedzi w połowie: opis domu (91 tysięcy znaków) urywał się w środku listy
// narzędzi i nie był już JSON-em, a spis słów mówił „wszystko: true” o rzeczach, których agent nigdy nie dostał. Tu skraca się
// dane, nie tekst: co małe, zostaje w całości, a długie listy i napisy dzielą resztę miejsca po równo i tracą koniec. Pole
// uciete stoi na początku i mówi, ile czego jest naprawdę, jak nazywa się to, co się nie zmieściło, i jak to wziąć.
//
// Liczy to dom (drzwi z ?znakow=<granica>, srodowisko-http.mjs), a nie wtyczka: spis całego domu to ponad 1 MB, a Worker na
// darmowym planie ma 10 ms procesora na żądanie (lokalnie samo wczytanie i skrócenie 1,5 MB zajęło 17 ms). Wtyczka ma tę samą
// funkcję jako zapas dla odpowiedzi, których dom nie skrócił. Czyste funkcje, bez bazy i bez sieci.

const NA_BRAKI = 4000; // tyle z granicy zostaje na powiedzenie, czego brakuje
const dlugosc = (v) => JSON.stringify(v).length;
// Początek napisu bez rozciętej pary zastępczej (emotka na granicy).
const poczatek = (s, n) => { const t = s.slice(0, Math.max(0, n)); return /[\uD800-\uDBFF]$/.test(t) ? t.slice(0, -1) : t; };

// Czym jest element, którego nie ma w wyniku: identyfikator i nazwa, żeby dało się o niego zapytać. O rodzaj pyta się nazwą.
function etykieta(x) {
  if (!x || typeof x !== 'object') return null;
  if (typeof x.dla === 'string') return x.dla;
  const id = [x.id, x.rzecz].find((w) => typeof w === 'string' && /^[0-9a-z]{26}$/.test(w));
  const nazwa = [x.nazwa, x.imie, x.tytul, x.temat, x.tresc].find((w) => typeof w === 'string' && w.trim());
  const krotka = nazwa ? nazwa.slice(0, 300).replace(/\s+/g, ' ').trim() : null;
  return [id, krotka && krotka.length > 48 ? poczatek(krotka, 47) + '…' : krotka].filter(Boolean).join(' ') || null;
}

// `znana`: długość zapisu v, gdy wołający już ją policzył (duża lista liczy się wtedy raz).
function przytnij(v, miejsce, gdzie, braki, znana = dlugosc(v)) {
  if (znana <= miejsce) return v;
  if (typeof v === 'string') {
    // napis w JSON-ie bywa dłuższy niż on sam (cudzysłowy, nowe wiersze), więc skracamy, aż zmieści się jego zapis
    let t = poczatek(v, miejsce - 3);
    for (let d = dlugosc(t); t && d >= miejsce; d = dlugosc(t)) t = poczatek(t, Math.min(t.length - 1, Math.floor((t.length * (miejsce - 1)) / d)));
    braki.push({ gdzie, pokazane: t.length, razem: v.length, znaki: true });
    return t + '…';
  }
  if (Array.isArray(v)) {
    const wynik = [], brak = { gdzie, pokazane: 0, razem: v.length, reszta: v };
    braki.push(brak);
    let zostalo = miejsce - 2;
    for (const x of v) { const d = dlugosc(x) + 1; if (d > zostalo) break; wynik.push(x); zostalo -= d; }
    // pierwszy element dłuższy niż całe miejsce: lepszy jego początek niż pusta lista
    if (!wynik.length && v[0] && typeof v[0] === 'object' && zostalo > 200) wynik.push(przytnij(v[0], zostalo, `${gdzie}[0]`, braki));
    brak.pokazane = wynik.length;
    brak.reszta = v.slice(wynik.length);
    return wynik;
  }
  if (v && typeof v === 'object') {
    const pola = Object.entries(v).map(([k, w]) => ({ k, w, nazwa: dlugosc(k) + 2, znana: dlugosc(w) }));
    let zostalo = miejsce - 2, ile = pola.length;
    for (const p of [...pola].sort((a, b) => a.nazwa + a.znana - b.nazwa - b.znana)) {
      const daj = Math.min(p.nazwa + p.znana, Math.floor(zostalo / ile));
      p.miejsce = daj - p.nazwa;
      zostalo -= daj; ile--;
    }
    return Object.fromEntries(pola.map((p) => [p.k, przytnij(p.w, p.miejsce, gdzie ? `${gdzie}.${p.k}` : p.k, braki, p.znana)]));
  }
  return v;
}

// Liczniki i kursory w skróconym wyniku mówią o tym, co pytający naprawdę dostał. Inaczej następne pytanie („od ostatniego”)
// przeskoczyłoby rzeczy, których nie widział.
function liczniki(d, c) {
  const krocej = (k) => Array.isArray(d[k]) && c[k].length < d[k].length;
  if (krocej('rzeczy') && Number.isInteger(d.pokazane)) {
    c.pokazane = c.rzeczy.length; c.wszystko = false; c.dalej = { pomin: (d.pominiete || 0) + c.rzeczy.length };
  }
  if (Number.isInteger(d.ostatni)) for (const k of ['wiadomosci', 'slowa']) {
    if (!krocej(k)) continue;
    const akt = c[k].length ? c[k][c[k].length - 1].akt : null;
    c.wiecej = true;
    if (Number.isInteger(d.najstarszy)) c.najstarszy = Math.max(c.najstarszy, akt ?? d[k][0].akt + 1);
    else c.ostatni = Math.min(c.ostatni, akt ?? d.od ?? 0);
  }
}

// Oddaje te same dane, gdy ich zapis mieści się w granicy, a w innym wypadku krótsze, z polem uciete na początku.
// `jakDalej(wynik)`: zdanie, jak wziąć resztę (pola następnego pytania).
export function zmiesc(d, granica, jakDalej = null) {
  const ile = dlugosc(d);
  if (ile <= granica) return d;
  const czemu = `całość ma ${ile} znaków, a granica tej odpowiedzi to ${granica}; to nadal cały JSON, tylko krótszy`;
  const calosc = d && typeof d === 'object' && !Array.isArray(d) ? d : { wynik: d };
  const braki = [];
  const c = przytnij(calosc, granica - Math.min(NA_BRAKI, Math.floor(granica / 4)), '', braki, ile);
  liczniki(calosc, c);
  const lista = Object.fromEntries(braki.map((b) => [b.gdzie, b.znaki ? { pokazane_znaki: b.pokazane, wszystkich: b.razem } : { pokazane: b.pokazane, razem: b.razem }]));
  const uciete = { czemu, jak_dalej: (jakDalej && jakDalej(c)) || 'zawęź pytanie', czego_brakuje: lista };
  // Nazwy tego, co się nie zmieściło, dostają miejsce, które zostało: krótkie listy w całości, długie po równo.
  const zNazwami = braki.filter((b) => !b.znaki).map((b) => ({ b, nazwy: b.reszta.map(etykieta).filter(Boolean) })).filter((x) => x.nazwy.length).sort((x, y) => x.nazwy.length - y.nazwy.length);
  let zostalo = granica - dlugosc({ uciete, ...c }) - 40 * zNazwami.length, listy = zNazwami.length;
  for (const { b, nazwy } of zNazwami) {
    let miejsce = Math.floor(zostalo / listy--);
    const reszta = [];
    for (const n of nazwy) {
      const k = dlugosc(n) + 1;
      if (k + 24 > miejsce) { reszta.push(`i jeszcze ${nazwy.length - reszta.length}`); break; }
      reszta.push(n); miejsce -= k; zostalo -= k;
    }
    if (reszta.length > 1 || reszta.length === nazwy.length) lista[b.gdzie].reszta = reszta;
  }
  const wynik = { uciete, ...c };
  if (dlugosc(wynik) <= granica) return wynik;
  // Kształt, którego nie umiemy skrócić (np. tysiące drobnych pól): dalej cały JSON, z początkiem odpowiedzi jako napisem.
  return przytnij({ uciete: { czemu, jak_dalej: uciete.jak_dalej }, poczatek: JSON.stringify(d) }, granica, '', []);
}
