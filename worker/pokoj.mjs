// Pokój: praca i jej kroki żyją w domu (23 XII 2026, Opus Code). Status: próba (TYMCZASOWE.md).
// Każda praca otwarta na żywo ma własny pokój: obiekt tej samej klasy Miejsce, tylko pod inną nazwą („praca:<id>”). Ta sama klasa, bo
// konto ma ograniczoną liczbę klas, a każdy podgląd gałęzi zużywa jedną (wrangler.jsonc). Dom (rzeczy, prawa, historia) i pokój (ruchy na
// żywo) są więc osobno: gra, która rusza się dziesięć razy na sekundę, nie budzi domu i nie pisze do jego bazy.
//
//   Worker      pyta dom, kto przyszedł i co mu wolno (ADRES_PRACY_WEWN), i dopiero z tą odpowiedzią wpuszcza do pokoju. Pokój nie zna kluczy.
//   pokój       układa kolejność ruchów (public/praca-wspolna.mjs), rozsyła je wszystkim i trzyma całość w swojej bazie, jednym wierszem na
//               zapis: po półtorej sekundy ciszy, najrzadziej co pięć sekund. Zegar świata sam nie zapisuje niczego częściej niż co kwadrans minuty.
//   rzecz       w domu zostaje siedlisko/1 z historią. Pokój kładzie jej nową wersję, gdy ręka ucichnie, gdy wszyscy wyjdą albo gdy ktoś poprosi.
//   agent       bez okna: GET i POST /api/praca/<id>[/<część>], część nazwana tak samo jak w linku. Jego zmiana jest krokiem z podpisem.
//
// Wiadomości (JSON). Od przeglądarki: wejdz {k}, zasiew {zapis, wersja}, ruch {co, n, w, …}, silnik {oddaje?}, opis {kod, opis}, gdzie {…},
// punkt {n}. Do niej: jestes {w, zapis, ost, trwale, ja, pisze, obecni, opis, punkt, swiezy?}, ruch {w, co, …, k, n, trwale}, nie {n, powod?,
// spor?}, obecni {lista, pokaz?}, silnik {tak}, punkt {wersja, w, n?}, gdzie {k, …}, odlozona {}.
import { pokoj, GRANICE } from '../public/praca-wspolna.mjs';
import { roznica, znajdz, rowne, polecenieZ } from '../public/praca-zywa.mjs';
import { NAJWIEKSZY_PLIK } from './pliki.mjs';

export const PRZEDROSTEK = 'praca:';
export const ADRES_PRACY = '/api/praca/', ADRES_PRACY_WEWN = '/wewn/praca';
// Praca nie należy do narzędzia, którym ją zrobiono: to scena, a narzędzia są jej oknami (Jozz, 22 XII: „na tych zasadach miała powstawać
// jaskinia od poczatku”). Dwie prace są tego samego kształtu, gdy mają ten sam format; praca bez formatu ma kształt swojego narzędzia.
export const tenSamFormat = (a, b) => (a.format || b.format ? a.format === b.format : a.gosc === b.gosc);
export const nazwaDomu = (env) => (env && typeof env.MIEJSCE_NAZWA === 'string' && /^[a-z0-9-]{1,40}$/.test(env.MIEJSCE_NAZWA) ? env.MIEJSCE_NAZWA : 'dom');
export const idPokoju = (nazwa) => { const m = /^praca:([0-9a-z]{26})$/.exec(typeof nazwa === 'string' ? nazwa : ''); return m ? m[1] : null; };

const GNIAZD = 96, GOSCI = 40, NIEMY = 10000, MILCZY = 90000, PRAWA_CO = 20000, RAMKA = 8000000, RAMKA_WIDZA = 900000, KAWALEK = 600000, NAJWIEKSZA = NAJWIEKSZY_PLIK, STAN_W_DOMU = 65536; // RAMKA: Cloudflare przyjmuje wiadomość do 32 MiB od 31 X 2025; do 27 XII 2026 trzymaliśmy tu próg z czasów, gdy był 1 MiB, i tekstura 1024 × 1024 znikała ze wspólnej pracy (Neon). Kto tylko patrzy, nie ma po co wysyłać dużo. KAWALEK: wiersz bazy mieści 2 MB, a znak bywa trzema bajtami.
// co mieści się w pokoju, mieści się też jako wersja w domu
const CISZA = 1500, NAJDLUZEJ = 5000, CISZA_MASZYNY = 15000, PUNKT_CISZA = 20000, PUNKT_CISZA_DUZEJ = 120000, DUZA_SCENA = 262144, PUNKT_CO = 300000;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const obiekt = (x) => Object.prototype.toString.call(x) === '[object Object]', bajtow = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
const tekst = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const dlugie = () => [...crypto.getRandomValues(new Uint8Array(26))].map((b) => (b % 36).toString(36)).join(''), skrot = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const losowe = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
// Łatka z zewnątrz: lista zmian o znanym kształcie. Czy pasuje do stanu, sprawdza samo zastosowanie.
const ZLE_KLUCZE = new Set(['__proto__', 'constructor', 'prototype']);
// Głębokość wartości: rozbiór i porównywanie idą w głąb, więc tysiąc pudełek w pudełku położyłoby pokój dla wszystkich
export function zaGleboko(x, ile = 48) { let l = [x]; for (let g = 0; l.length; g++) { if (g > ile) return true; const n = []; for (const y of l) if (y !== null && typeof y === 'object') for (const v of Array.isArray(y) ? y : Object.values(y)) if (v !== null && typeof v === 'object') n.push(v); l = n; } return false; }
export const dobraLatka = (l) => Array.isArray(l) && l.length <= 20000 && l.every((o) => obiekt(o) && Array.isArray(o.s) && o.s.length < 65 && o.s.every((k) => (typeof k === 'string' ? !ZLE_KLUCZE.has(k) : Number.isInteger(k) && k >= 0 && k <= 4e6)) && ('i' in o ? Number.isInteger(o.i) && o.i >= 0 && Array.isArray(o.u) && Array.isArray(o.w) : 'b' in o || 'j' in o)) && !zaGleboko(l);

// „drzewa/:d3/x” (jak w linku) albo gotowa lista ['drzewa', '#d3', 'x']
export function czescZ(x) {
  if (Array.isArray(x)) return x;
  return String(x ?? '').split('/').filter(Boolean).map((k) => { let t = k; try { t = decodeURIComponent(k[0] === ':' ? k.slice(1) : k); } catch { /* zostaje, jak przyszło */ } return k[0] === ':' ? '#' + t : t; });
}
// Miejsce w stanie po adresie; liczba w adresie jest numerem tylko wtedy, gdy stoimy na liście
export function gdzieJest(stan, adres) {
  let x = stan; const a = [];
  // sa (co tam naprawdę stoi) liczy się dopiero, gdy ktoś o to pyta: spisanie nazw grupy z 36 tys. kolumn trwa 4 ms, a agent, który dokłada do mapy
  // 8000 nowych kolumn, pytał o każdą i czekał dwie minuty na jedno żądanie (Fable, 24 XII 2026)
  for (const k of adres) { const q = Array.isArray(x) && typeof k === 'string' && /^\d+$/.test(k) ? Number(k) : k, z = znajdz({ x }, ['x', q]), tu = x; if (!z) return { brak: k, przy: a, get sa() { return tu !== null && typeof tu === 'object' ? (Array.isArray(tu) ? tu.slice(0, 12).map((e, i) => (e && e.id !== undefined ? ':' + e.id : String(i))) : Object.keys(tu).slice(0, 24)) : []; } }; a.push(q); x = z.wartosc; }
  return { s: znajdz(stan, a).s, wartosc: x };
}
// Nowa część na samej górze pracy zwykle jest literówką w ścieżce: „kolumny.18,17” zamiast „kolumny/18,17” zakłada obok mapy część o takiej nazwie, a mapa
// zostaje, jak była. Dom to przyjmuje, bo nowe części wolno zakładać, ale mówi, co się stało (Fable, 24 XII 2026: sam tak dwa razy „zmieniłem” mapę pod autem)
export function oNowych(stan, nowe) {
  if (!nowe || !nowe.length || !obiekt(stan)) return '';
  const byly = Object.keys(stan), k = nowe[0], m = /^(.+?)[.\\>[:]/.exec(k), nad = m && byly.includes(m[1]) && stan[m[1]] !== null && typeof stan[m[1]] === 'object' ? m[1] : null, reszta = nowe.length > 1 ? ` (i ${nowe.length - 1} ${nowe.length === 2 ? 'inna' : 'inne'})` : '';
  if (nad) return `Na górze pracy powstała nowa część „${k}”${reszta}, a „${nad}” już tu jest i się nie zmieniło. Część w środku innej pisze się ukośnikiem: „${nad}/${k.slice(nad.length + 1).replace(/\]$/, '')}”. Nową zabierzesz przez { czesc: ${JSON.stringify(k)}, usun: true }.`;
  return `Na górze pracy powstała nowa część „${k}”${reszta}. Dotąd były tu: ${byly.slice(0, 16).join(', ') || 'żadne'}.`;
}
// Zmiany, które pisze agent: { czesc, na } ustawia (część może jeszcze nie istnieć, gdy istnieje to, w czym leży), { czesc, dodaj } dokłada do
// listy (albo do grupy pod kluczem), { czesc, usun: true } zabiera. Oddaje nowy stan albo zdanie, co jest nie tak i co tam naprawdę stoi.
export function zeZmian(stan, zmiany) {
  let s = structuredClone(stan); const nowe = [];
  for (const [n, z] of zmiany.entries()) {
    const zle = (t) => ({ blad: `zmiana ${n + 1}: ${t}` }); if (!obiekt(z)) return zle('to ma być obiekt { czesc, na | dodaj | usun }');
    const adres = czescZ(z.czesc); if (adres.some((k) => ZLE_KLUCZE.has(k))) return zle('takiej nazwy części nie wolno użyć');
    if (!adres.length) { if (!('na' in z)) return zle('podaj czesc, np. "drzewa/:d3/x"'); s = structuredClone(z.na); continue; }
    const nad = gdzieJest(s, adres.slice(0, -1)), k = adres[adres.length - 1];
    if (nad.brak !== undefined) return zle(`nie ma części „${adres.join('/')}”: brakuje „${nad.brak}”; w tym miejscu jest: ${nad.sa.join(', ') || 'nic'}`);
    const w = nad.wartosc, jest = gdzieJest(w, [k]); if (w === null || typeof w !== 'object') return zle(`„${adres.slice(0, -1).join('/')}” nie ma części w środku`);
    if (z.usun === true) { if (jest.brak !== undefined) return zle(`nie ma czego usunąć: „${adres.join('/')}”; jest: ${jest.sa.join(', ')}`); if (Array.isArray(w)) w.splice(jest.s[0], 1); else delete w[k]; continue; }
    if ('dodaj' in z) { const l = jest.brak === undefined ? jest.wartosc : null; if (!Array.isArray(l)) return zle(`„${adres.join('/')}” nie jest listą, więc nie ma do czego dodać; użyj na`); const i = z.przed !== undefined ? l.findIndex((e) => e && String(e.id) === String(z.przed)) : -1; l.splice(i < 0 ? l.length : i, 0, structuredClone(z.dodaj)); continue; }
    if (!('na' in z)) return zle('podaj na (nowa wartość), dodaj albo usun: true');
    if (Array.isArray(w)) { if (jest.brak !== undefined) return zle(`na liście „${adres.slice(0, -1).join('/')}” nie ma „${k}”; jest: ${jest.sa.join(', ')}; nową rzecz dodaj przez dodaj`); w[jest.s[0]] = structuredClone(z.na); } else { if (adres.length === 1 && jest.brak !== undefined && !nowe.includes(k)) nowe.push(k); w[k] = structuredClone(z.na); }
  }
  return { stan: s, ...(nowe.length ? { nowe: nowe.filter((k) => k in s) } : {}) };
}

// Wersja wiąże decyzję z całym odczytem. „jesli” wiąże ją z wybranymi faktami,
// także spoza zmienianych pól. Sprawdzamy wszystko przed pierwszą zmianą.
/* Rozkaz, który ma wejść najwyżej raz (Astra, 24 XII 2026): agent daje mu własny znak (raz), a pokój pamięta dostarczone znaki obok świata, nie w nim. Cofnięcie zmienia świat,
   ale nie to, że rozkaz już dotarł, więc spóźniona kopia nie wskrzesi tego, co ręka wycofała, a zgubiona odpowiedź nie robi drugiego transportu */
const RAZ = /^[A-Za-z0-9_.:-]{8,100}$/, NAJWIECEJ_RAZOW = 300, uloz = (x) => (Array.isArray(x) ? x.map(uloz) : obiekt(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, uloz(x[k])])) : x);
const poCzesci = (c, sciezka) => ({ ...c, zmiany: [{ czesc: czescZ(sciezka), ...('na' in c ? { na: c.na } : {}), ...('dodaj' in c ? { dodaj: c.dodaj } : {}), ...(c.usun ? { usun: true } : {}) }] }); // POST na adres części zmienia tę część
function znakRozkazu(c, sciezka) { // co rozkaz robi, bez warunków i nazwy: ponowiony z nowszym numerem odczytu, innymi drzwiami albo innym zapisem adresu to dalej ten sam
  const cofa = c.cofnij !== undefined && c.cofnij !== false, ruch = (x) => (obiekt(x) ? [czescZ(x.czesc).map(String), x.usun === true ? 'usun' : 'dodaj' in x ? ['dodaj', x.dodaj, x.przed ?? null] : ['na', x.na ?? null]] : x), l = cofa ? null : (sciezka ? poCzesci(c, sciezka) : c).zmiany;
  const t = JSON.stringify(uloz(cofa ? ['cofnij', c.cofnij] : Array.isArray(l) ? l.map(ruch) : ['stan', c.stan ?? null])); let a = 5381, b = 52711;
  for (let i = 0; i < t.length; i++) { const z = t.charCodeAt(i); a = (a * 33 ^ z) >>> 0; b = (b * 31 + z) >>> 0; } return a.toString(36) + '-' + b.toString(36) + '-' + t.length.toString(36);
}
function sprawdzPodstawe({ w, stan }, c) {
  const zle = (blad) => json({ ok: false, blad, w }, 400);
  if ('czekaj_na_zapis' in c && typeof c.czekaj_na_zapis !== 'boolean') return zle('czekaj_na_zapis przyjmuje true albo false');
  if ('w' in c) {
    if (!Number.isSafeInteger(c.w) || c.w < 1) return zle('w to numer wersji pokoju z odczytu');
    if (c.w !== w) return json({ ok: false, w, blad: `ruch dotyczy wersji ${c.w}, a praca jest już na ${w}. Sprawdź aktualny stan. Gdy zegar lub ruch postaci stale zmienia numer, wyślij zmiany części z jesli zamiast w. Sprawdź wszystkie fakty, od których zależy decyzja.` }, 409);
  }
  if (!('jesli' in c)) return null;
  if (!Array.isArray(c.jesli) || !c.jesli.length) return zle('jesli wymaga niepustej listy warunków');
  for (const [i, warunek] of c.jesli.entries()) {
    const blad = () => zle(`warunek ${i + 1}: podaj {czesc, jest: wartość} albo {czesc, brak: true} względem całej pracy`);
    if (!obiekt(warunek) || typeof warunek.czesc !== 'string' || Object.keys(warunek).length !== 2 ||
        !('jest' in warunek || warunek.brak === true)) return blad();
    const adres = czescZ(warunek.czesc);
    if (!adres.length || adres.some(k => ZLE_KLUCZE.has(k))) return blad();
    const z = znajdz(stan, adres);
    if ('jest' in warunek) {
      if (z && rowne(z.wartosc, warunek.jest)) continue;
    } else if (!z) {
      // Gdy zniknęła cała osada, brak jej mostu nie oznacza, że można go budować.
      const nad = znajdz(stan, adres.slice(0, -1))?.wartosc;
      if (obiekt(nad) || Array.isArray(nad)) continue;
    }
    const czesc = warunek.czesc;
    return json({ ok: false, w, czesc, warunek: i + 1, blad: `warunek ${i + 1} nie zachodzi przy „${czesc}”. Nic nie zmieniono. Sprawdź tę część przed ponowieniem.` }, 409);
  }
  return null;
}

// Od kiedy każda część jest taka, jaka jest: klucze jak w linku („mieszkancy/:neon/cel”). Z tego i z godziny domu świat da się policzyć bez zegara,
// który ktoś musiałby trzymać. Mapa z setkami pól ma jedną chwilę na całość, a rzecz dołożona do listy własną
export function kluczeLatki(stan, latka) {
  const o = new Set(), wielkie = new Map(), wielka = (x) => { let w = wielkie.get(x); if (w === undefined) { let n = 0; for (const _ in x) if (++n > 60) break; wielkie.set(x, w = n > 60); } return w; }; // każdą grupę liczy się raz, i tylko do sześćdziesięciu
  for (const z of latka) {
    let x = stan; const k = []; for (const s of z.s.slice(0, 4)) { if (x === null || typeof x !== 'object' || (k.length && !Array.isArray(x) && wielka(x))) break; const e = x[s]; k.push(Array.isArray(x) && e && typeof e === 'object' && e.id !== undefined ? ':' + e.id : String(s)); x = e; }
    if (!('i' in z)) o.add(k.join('/').slice(0, 160)); else { o.add([...k, '#'].join('/').slice(0, 160)); for (const e of z.w.slice(0, 12)) if (e && typeof e === 'object' && e.id !== undefined) o.add([...k, ':' + e.id].join('/').slice(0, 160)); }
  }
  let l = [...o]; for (let g = 3; l.length > 24 && g > 0; g--) l = [...new Set(l.map((q) => q.split('/').slice(0, g).join('/')))]; return l.slice(0, 24);
}

export class PokojPracy {
  // sql: baza obiektu; gniazda(): połączenia; dom(sciezka, {kto, cialo}): odpowiedź domu; budzik(ms): obudź obiekt o tej porze
  constructor({ id, sql, naraz = (f) => f(), gniazda, przyjmijGniazdo = null, ping = null, dom, budzik = async () => {}, wlasciciel = 'jozz', teraz = () => Date.now(), czekaj = (f, ms) => setTimeout(f, ms), zdejmij = (t) => clearTimeout(t), wTle = () => {} }) {
    Object.assign(this, { id, sql, naraz, gniazda, przyjmijGniazdo, ping, dom, budzik, wlasciciel, teraz, czekaj, zdejmij, wTle });
    this.p = null; this.byl = null; this.start = null; this.zegar = null; this.brudnyOd = 0; this.trwale = 0; this.silniki = new Map(); this.budzikO = 0; this.robiPunkt = null; this.nieWyszlo = 0; this.milczT = 0; this.prawaT = 0; this.przybylo = 0; this.duza = false; this.tempo = new WeakMap(); this.swieze = new WeakMap(); this.zalegli = new Set(); this.pyta = null;
  }

  // --- baza pokoju: jeden wiersz na rzecz, bo doba ma ograniczoną liczbę zapisanych wierszy, nie bajtów ---
  _q(q, ...p) { return this.sql.exec(q, ...p).toArray(); }
  _czytaj(k) { const w = this._q('SELECT v FROM pokoj WHERE k = ?', k)[0]; return w ? w.v : null; }
  _pisz(k, v) { this.sql.exec('INSERT OR REPLACE INTO pokoj (k, v) VALUES (?, ?)', k, v); }
  gotowy() { return (this.start ||= this._wczytaj().catch((e) => { this.start = null; throw e; })); }
  async _wczytaj() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS pokoj (k TEXT PRIMARY KEY, v TEXT)');
    const meta = this._czytaj('meta');
    if (meta) {
      this.m = JSON.parse(meta); let t = ''; for (let i = 0; i < this.m.kawalkow; i++) t += this._czytaj('zapis:' + i) ?? '';
      this.p = pokoj({ zapis: JSON.parse(t), w: this.m.w }); this.byl = this.p.stan; this.trwale = this.m.w; return;
    }
    const r = await this._rzecz(); if (!r) throw new Error('dom nie oddał tej pracy');
    const stan = await this._stanZRzeczy(r, this.id); if (stan === null) throw new Error('dom nie oddał stanu tej pracy');
    this.m = { v: 1, w: 1, kawalkow: 0, punkt: { wersja: r.wersja, w: 1 }, stanRozmiar: Number.isInteger(r.cechy.stan_rozmiar) ? r.cechy.stan_rozmiar : 0, gosc: r.cechy.gosc || null, format: r.cechy.format || null, nazwa: r.cechy.nazwa || '', wzieto: obiekt(r.cechy.wzieto) ? r.cechy.wzieto : {}, samo: Array.isArray(r.cechy.samo) ? r.cechy.samo : [], razem: r.cechy.razem === true, ost: {}, opis: {}, kod: null, reka: 1, kto: [] };
    this.p = pokoj({ zapis: { stan }, w: 1 }); this.byl = this.p.stan; this.swiezy = true;
  }
  async _rzecz(wersja = null) { // rzecz w domu, dzisiejsza albo z dawnej wersji; null: nie ma jej albo dom milczy
    const o = await this.dom(wersja ? `/api/srodowisko/wersja?id=${this.id}&akt=${wersja}` : `/api/srodowisko/rzecz?historia=1&id=${this.id}`, { kto: this.wlasciciel }).catch(() => null);
    if (!o || !o.ok) return null; const d = await o.json().catch(() => null), r = d && (d.rzecz || d.wersja); return r && obiekt(r.cechy) ? r : null;
  }
  // Stan siedliska: wprost z cechy stan (do 64 KB — także lista lub inna niepusta wartość) albo z zapisu bajtów (stan_zapis / plik). Zwraca {} dla pustego siedliska i null przy błędzie odczytu.
  async _stanZRzeczy(r, id = r && r.id) {
    if (!r || !obiekt(r.cechy)) return null;
    if (r.cechy.stan !== undefined && r.cechy.stan !== null) return r.cechy.stan;
    if (typeof r.cechy.stan_zapis === 'string') {
      if (typeof id !== 'string') return null;
      const o = await this.dom(`/api/srodowisko/bajty?rzecz=${id}&odcisk=${r.cechy.stan_zapis}`, { kto: this.wlasciciel }).catch(() => null);
      if (!o || !o.ok) return null;
      const s = await o.json().catch(() => null);
      return s !== null && typeof s === 'object' ? s : null;
    }
    if (typeof r.cechy.plik === 'string') {
      const o = await this.dom(`/api/srodowisko/bajty?rzecz=${r.cechy.plik}`, { kto: this.wlasciciel }).catch(() => null);
      if (!o || !o.ok) return null;
      const s = await o.json().catch(() => null);
      return s !== null && typeof s === 'object' ? s : null;
    }
    return {};
  }
  zapisz() {
    this.zdejmij(this.zegar); this.zegar = null; if (!this.brudnyOd) return;
    const t = JSON.stringify(this.p.zapis()), ile = Math.ceil(t.length / KAWALEK) || 1;
    const m = { ...this.m, w: this.p.w, kawalkow: ile }; this.naraz(() => { for (let i = 0; i < ile; i++) this._pisz('zapis:' + i, t.slice(i * KAWALEK, (i + 1) * KAWALEK)); this._pisz('meta', JSON.stringify(m)); }); // wszystko albo nic
    this.m = m; this.brudnyOd = 0; this.trwale = this.p.w; this.swiezy = false; this.skonczCzekanie?.(); this._rozeslij({ t: 'punkt', ...this.m.punkt, trwale: this.trwale });
  }
  // Agent może odejść po odpowiedzi. Czeka na ten sam zapis co otwarte okna.
  // Jedna obietnica na partię. Kolejny ruch nie przyspiesza ani nie dubluje zapisu.
  async _odpowiedz(wynik, czekaj) {
    if (czekaj && this.brudnyOd && this.trwale < wynik.w) {
      if (!this.najblizszyZapis) {
        this.najblizszyZapis = new Promise((resolve) => {
          const koniec = () => {
            if (this.skonczCzekanie !== koniec) return;
            this.zdejmij(limit);
            this.skonczCzekanie = this.najblizszyZapis = null;
            resolve();
          };
          this.skonczCzekanie = koniec;
          const limit = this.czekaj(koniec, CISZA_MASZYNY + 2000);
        });
      }
      await this.najblizszyZapis;
    }
    const trwale = this.trwale;
    const uwaga = [wynik.uwaga, czekaj && trwale < wynik.w ? 'Ruch przyjęty, brak potwierdzenia zapisu w pokoju. Sprawdź stan przed ponowieniem.' : ''].filter(Boolean).join(' ');
    return json({ ok: true, ...wynik, trwale, ...(uwaga ? { uwaga } : {}) });
  }

  // zapis, który nie wyszedł (wyczerpana dobowa pula bazy), nie zabija pokoju: praca zostaje w pamięci i u ludzi, a próba wraca coraz rzadziej
  sprobujZapisac() {
    if (this.zamkniety) return false;
    this.probaT = this.teraz(); try { this.zapisz(); this.nieWyszlo = 0; return true; } catch (e) {
      this.skonczCzekanie?.();
      console.error('pokój: zapis nie wyszedł: ' + (e && e.message)); this.zdejmij(this.zegar);
      this.zegar = this.czekaj(() => { this.zegar = null; this.sprobujZapisac(); }, Math.min(300000, 10000 * 2 ** this.nieWyszlo++)); return false;
    }
  }
  koniec() { this.zamkniety = true; this.zdejmij(this.zegar); this.zegar = null; this.brudnyOd = 0; this.skonczCzekanie?.(); } // dom u siebie gasi światło
  // Kiedy niezapisane idzie do bazy. Ruch ręki czeka chwilę w pamięci, bo zaraz przyjdzie następny. Ruch maszyny (zegar świata tyka, póki ktoś patrzy) idzie
  // od razu, gdy poprzedni zapis jest dawny: dopóki czeka setTimeout, obiekt nie zasypia, a za każdą taką sekundę płaci wspólna pula całego konta. Wyspa
  // zostawiona na dobę w karcie gospodarza zjadała jej 85% (pomiar Fable'a, 24 XII 2026). Gęsty strumień czeka jak dawniej, żeby nie pisać co chwilę
  _brudny(reka) {
    if (this.zamkniety) return;
    const t = this.teraz(), dawno = t - (this.probaT || 0); if (!this.brudnyOd) this.brudnyOd = t; if (this.zegar && !reka) return;
    if (!reka && dawno >= CISZA_MASZYNY - 3000) { this.sprobujZapisac(); return; }
    const za = reka ? Math.max(0, Math.min(CISZA, this.brudnyOd + NAJDLUZEJ - t)) : CISZA_MASZYNY - dawno;
    this.zdejmij(this.zegar); this.zegar = this.czekaj(() => { this.zegar = null; this.sprobujZapisac(); }, za);
  }

  // --- ruch ---
  _stan(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  _mow(ws, o) { try { ws.send(JSON.stringify(o)); } catch { /* druga strona już wyszła */ } }
  _weszli() { return this.gniazda().map((ws) => [ws, this._stan(ws)]).filter(([, s]) => s.k); }
  // Kto zniknął bez pożegnania (zamknięta klapa, zerwana sieć), nie zamyka gniazda, a stojący i tak nic nie mówią. Okno pinguje co 20 s i dostaje
  // odpowiedź bez budzenia pokoju, więc pokój, gdy i tak coś się w nim dzieje, patrzy, kto dawno nie pytał. Zegara do tego nie ma: budziłby pokój.
  // 90 s, bo schowana karta bywa budzona raz na minutę; kto był tylko uśpiony, wchodzi sam jeszcze raz. bez: ten, kto właśnie coś przysłał
  _bezMilczacych(bez = null) {
    const t = this.teraz(); if (!this.ping || (bez && t - this.milczT < 3000)) return; this.milczT = t; let poszli = false; // przy ruchu, dwadzieścia razy na sekundę, wystarczy spojrzeć co trzy sekundy
    for (const ws of this.gniazda()) {
      if (ws === bez) continue; const s = this._stan(ws); if (!s.k || t - Math.max(+this.ping(ws) || 0, this.tempo.get(ws)?.t || 0, s.od || 0) <= MILCZY) continue;
      try { ws.serializeAttachment({ ...s, k: null }); ws.close(4002, 'milczy'); } catch { /* już zamknięte */ } this._bezZegara(s.k); poszli = true;
    }
    if (poszli) this._rozeslij({ t: 'obecni', lista: this._obecni() });
  }
  // Komu dom dawno nie potwierdził, że wolno mu patrzeć, ten czeka na potwierdzenie i dostaje potem całość: praca zamknięta w międzyczasie nie wycieka
  _doWszystkich(f) {
    const teraz = this.teraz(); for (const [ws, s] of this._weszli()) { if (!s.wl && teraz - (this.swieze.get(ws) || 0) > PRAWA_CO + 5000) { this.zalegli.add(ws); continue; } const t = f(ws, s); if (t) { try { ws.send(t); } catch { /* zamknięte */ } } }
    if (this.zalegli.size) this._dopytaj();
  }
  _rozeslij(o, bez = null) { const t = JSON.stringify(o); this._doWszystkich((ws) => (ws === bez ? null : t)); }
  _obecni() { return this._weszli().map(([, s]) => ({ k: s.k, kto: s.kto || null, imie: s.imie || null, pisze: !!s.pisze })); }
  _poRuchu(ruch, k, n, polecenie = false) {
    if (ruch.co !== 'zmien' && this.m.razy) { const c = new Set(this.p.cofniete.map((x) => x.i)), z = new Set(this.p.kroki.map((x) => x.i)); this.m.razy = this.m.razy.map((r) => (!r.i ? r : c.has(r.i) ? { ...r, cof: 1 } : z.has(r.i) && r.cof ? { ...r, cof: 0 } : r)); } // które rozkazy właśnie wycofano albo przywrócono; po samym braku kroku na liście tego nie widać, bo stare kroki z niej schodzą
    const reka = !ruch.samo && !polecenie; if (reka) { this.m.reka = ruch.w; this.m.kto = [...new Set([...this.m.kto, ruch.kto])].slice(-12); this.m.rekaT = this.teraz(); this.punktNie = 0; this._nastawPunkt(); }
    const czas = this.teraz(), kiedy = kluczeLatki(this.p.stan, ruch.latka || (this.byl ? roznica(this.byl, this.p.stan) : [])), ma = (this.m.kiedy ||= {}); this.byl = this.p.stan; // cofnięcie nie niesie łatki, więc co zmieniło, mówi różnica
    for (const q of kiedy) { delete ma[q]; ma[q] = czas; } const kl = Object.keys(ma); if (kl.length > 240) for (const q of kl.slice(0, 60)) delete ma[q];
    const o = { t: 'ruch', ...ruch, ...(ruch.kiedy ? { krokT: ruch.kiedy } : {}), trwale: this.trwale, kiedy, czas }, /* krokT: kiedy zrobiono ten krok; samo kiedy to tutaj lista części */ t = JSON.stringify(o), moj = JSON.stringify({ ...o, moj: n }); // tylko autor dowiaduje się, że to jego ruch
    this._doWszystkich((ws, s) => (s.k === k ? moj : t)); this._brudny(reka); // najpierw ruch, potem zapis: potwierdzenie nie może wyprzedzić tego, co potwierdza
  }
  // wspólne dla gniazda i dla agenta bez okna. Oddaje to, co oddał pokój, i mówi, dlaczego nie
  _przyjmij(r, kto, { wlasciciel = false } = {}) {
    if (r.co !== 'zmien') {
      const l = r.co === 'cofnij' ? this.p.kroki : this.p.cofniete, k = r.i !== undefined ? l.find((x) => x.i === r.i) : r.nr !== undefined ? l.find((x) => x.nr === r.nr) : null;
      if (k && !wlasciciel && k.kto !== kto && k.cof !== kto) return { powod: 'cudzy krok cofa ten, kto go zrobił, albo właściciel' };
      const o = this.p.przyjmij({ ...r, ...(wlasciciel ? {} : { razem: false }) }, kto); return o;
    }
    if (!dobraLatka(r.latka)) return { powod: 'zła łatka' };
    if (r.i !== undefined && [...this.p.kroki, ...this.p.cofniete].some((x) => x.i === r.i && x.kto !== kto)) return { powod: 'ten numer kroku ma już ktoś inny' }; // inaczej „Cofnij” przy jednym kroku zabrałoby drugi
    if (this.duza && r.latka.some((x) => ('i' in x ? x.w.length > 0 : 'j' in x))) return { powod: `ta praca ma już ponad ${NAJWIEKSZA / 1e6} MB: więcej się tu nie zmieści, ale możesz z niej ujmować` };
    if (r.skad) { // wersja agenta, którą wprowadziły już inne drzwi (drugie urządzenie, sam dom), nie wchodzi drugi raz
      if ((this.m.wzieto[r.skad.id] || 0) >= r.skad.w) return { nic: true }; this.m.wzieto = { ...this.m.wzieto, [r.skad.id]: r.skad.w }; }
    // Polecenie dla postaci to krok z podpisem jak każdy inny, tylko kolejne składają się w jeden, a wersji w domu same nie robią: idą z następną ręką
    const ciag = !r.samo && !r.obok && !r.skad ? polecenieZ(this.p.stan, r.latka, ...Object.values(this.m.opis || {})) : null; if (ciag) r = { ...r, ciag };
    try { const o = this.p.przyjmij({ ...r, kiedy: this._kiedy(r.kiedy), nazwa: tekst(r.nazwa, 80) }, kto); return ciag && o.ruch ? { ...o, polecenie: true } : o; } catch (e) { return { powod: String((e && e.message) || e).slice(0, 160), nieaktualne: true }; }
  }
  _kiedy(t) { const n = this.teraz(); return Number.isFinite(t) && Math.abs(n - t) < 7 * 86400000 && t <= n + 60000 ? Math.round(t) : n; }

  // dom mógł zmienić tę rzecz, gdy pokój spał: Worker przynosi z każdym wejściem numer jej dzisiejszej wersji
  async _zgodny(wersja) { await this.gotowy(); if (this.robiPunkt) await this.robiPunkt; if (Number.isInteger(wersja) && wersja > this.m.punkt.wersja) await this._zDomu().catch(() => false); }
  async otworz(request, { kto, imie, pisze, wlasciciel, wersja, pos }) {
    if (typeof WebSocketPair !== 'function' || !this.przyjmijGniazdo) return json({ ok: false, blad: 'to środowisko nie umie połączeń na żywo' }, 501);
    // goście mają własną pulę, a połączenie, które się nie przywitało, zwalnia miejsce: nikt nie zamknie właścicielowi drzwi samym staniem w nich
    this._bezMilczacych(); const t = this.teraz(); let gosci = 0; for (const ws of this.gniazda()) { const s = this._stan(ws); if (!s.k && t - (s.od || 0) > NIEMY) { try { ws.close(4002, 'nie przywitało się'); } catch { /* już zamknięte */ } } else if (!s.kto) gosci++; }
    if (kto ? this.gniazda().length >= GNIAZD : gosci >= GOSCI) return json({ ok: false, blad: kto ? `w tym pokoju jest już ${GNIAZD} połączeń` : `tę pracę ogląda teraz ${GOSCI} gości; spróbuj za chwilę` }, 503);
    await this._zgodny(wersja); const para = new WebSocketPair(); this.przyjmijGniazdo(para[1]); this.swieze.set(para[1], this.teraz()); // dom sprawdził go przed chwilą
    para[1].serializeAttachment({ kto: kto || null, imie: imie || null, pisze: !!pisze, wl: !!wlasciciel, od: t, ...(pos ? { pos } : {}) });
    return new Response(null, { status: 101, webSocket: para[0] });
  }

  async wiadomosc(ws, t) {
    if (typeof t !== 'string' || t.length > (this._stan(ws).pisze ? RAMKA : RAMKA_WIDZA)) { this._mow(ws, { t: 'nie', powod: 'za duża wiadomość' }); return; }
    let d; try { d = JSON.parse(t); } catch { return; } if (!obiekt(d)) return;
    await this.gotowy(); this._bezMilczacych(ws); const s = this._stan(ws), kto = this._kto(s), teraz = this.teraz();
    // Nikt nie zagłuszy pozostałych. Gdzie kto stoi, jest ulotne, więc nadmiar po prostu przepada; ruch nie przepada nigdy: kto wysyła ich za dużo, wraca
    // nowym połączeniem i przynosi je jeszcze raz
    const q = this.tempo.get(ws) || { t: teraz, n: 0, g: 0 }; if (teraz - q.t > 1000) { q.t = teraz; q.n = 0; q.g = 0; } this.tempo.set(ws, q);
    if (d.t === 'gdzie') { if (++q.g > (s.pisze ? 150 : 50)) return; } else if (++q.n > (s.pisze ? 300 : 60)) { try { ws.close(1013, 'za szybko'); } catch { /* już zamknięte */ } return; }
    if (teraz - this.prawaT > PRAWA_CO) { this.prawaT = teraz; this.wTle(this.prawa().catch(() => {})); }
    if (d.t === 'wejdz') { const z = !s.kto && typeof d.zaproszenie === 'string' ? await this._zaproszony(d.zaproszenie.slice(0, 60)) : null; const wazne = !!z && this._wazne({ zap: z.id }); if (wazne) this.wTle(this.punkt().catch(() => {})); /* przed jego pierwszym ruchem dom ma wersję, do której da się wrócić */ this._wejdz(ws, { ...this._stan(ws), ...(wazne ? { zap: z.id, imie: z.nazwa, pisze: !this.m.odlozona } : {}) }, d); return; }
    if (!s.k) return; // najpierw się przywitaj
    if (d.t === 'zasiew') { this._zasiew(s, d); return; }
    if (d.t === 'zapros' || d.t === 'odwolaj' || d.t === 'zaproszenia') { if (s.wl) await this._zaproszenia(ws, d); return; }
    if (d.t === 'ruch') {
      const n = Number.isInteger(d.n) ? d.n : 0; if (!s.pisze || this.m.odlozona) { this._mow(ws, { t: 'nie', n, powod: s.pisze ? 'ta praca jest w domu odłożona' : 'tu tylko patrzysz' }); return; }
      if (!s.wl) { delete d.skad; delete d.kto; delete d.obok; } // cudzą wersję z podpisem i połączenia między oknami wprowadza tylko właściciel
      if (d.i !== undefined && (typeof d.i !== 'string' || d.i.length > 60)) delete d.i;
      this.przybylo += t.length; if (this.przybylo > 400000 || this.duza) { this.przybylo = 0; this.duza = JSON.stringify(this.p.stan).length > NAJWIEKSZA; }
      if (!['zmien', 'cofnij', 'ponow'].includes(d.co)) { this._mow(ws, { t: 'nie', n, powod: 'nie znam ruchu ' + tekst(d.co, 20) }); return; }
      // narzędzie, które weszło drugie, dokłada scenie swoje pola (mieszkańcy, pora dnia): to nie zegar, więc wolno mu także wtedy, gdy zegar puszcza ktoś inny
      const doklada = d.samo && Array.isArray(d.latka) && d.latka.length > 0 && d.latka.every((o) => obiekt(o) && 'j' in o && !('b' in o) && !('i' in o));
      if (s.zap) { delete d.po; if (d.samo && !doklada) { this._mow(ws, { t: 'nie', n, rola: tekst(d.rola, 40) || '-', powod: 'zegar tego świata puszcza gospodarz' }); return; } if (d.samo) { delete d.samo; d.ciag = null; d.nazwa = 'okno dołożyło swoje pola'; } } // zaproszony nie rusza świata po cichu: wszystko, co zmienia, jest krokiem z jego imieniem i da się cofnąć
      const rola = tekst(d.rola, 40) || '-', zegar = this.silniki.get(rola); // każde narzędzie ma na scenie własny zegar
      if (d.samo && !(doklada && zegar && zegar.k !== s.k)) { if (zegar && zegar.k !== s.k && this._silnikZyje(rola)) { this._mow(ws, { t: 'nie', n, rola, powod: 'zegar tego świata puszcza inne okno' }); return; } if (this.silniki.size > 40) this.silniki.clear(); this.silniki.set(rola, { k: s.k, t: this.teraz() }); for (const o of Array.isArray(d.latka) ? d.latka : []) if (o && 'b' in o && 'j' in o && this.m.samo.length < 60) { const m = o.s.map((k) => (typeof k === 'number' ? '*' : k)).join('.'); if (!this.m.samo.includes(m)) this.m.samo.push(m); } }
      const cudzy = s.wl && typeof d.kto === 'string' && d.skad ? tekst(d.kto, 40) : null; // właściciel wprowadza wersję agenta: krok niesie imię agenta
      const o = this._przyjmij(d, cudzy || kto, { wlasciciel: s.wl }); this.m.ost[s.k] = n; const kl = Object.keys(this.m.ost); if (kl.length > 200) delete this.m.ost[kl[0]];
      if (o.ruch) this._poRuchu(o.ruch, s.k, n, o.polecenie); else if (o.nieaktualne) { delete this.m.ost[s.k]; this._mow(ws, this._calosc(s, n - 1)); } else this._mow(ws, { t: 'nie', n, ...(o.spor ? { spor: o.spor, krok: o.krok } : {}), ...(o.powod ? { powod: o.powod } : {}) });
      return;
    }
    if (d.t === 'silnik') {
      const rola = tekst(d.rola, 40) || '-', z = this.silniki.get(rola); if (d.oddaje) { if (z && z.k === s.k) { this.silniki.delete(rola); this._rozeslij({ t: 'silnik', wolny: true, rola }, ws); } return; }
      const tak = !!s.pisze && !s.zap && (!z || z.k === s.k || !this._silnikZyje(rola)); if (tak) { if (this.silniki.size > 40) this.silniki.clear(); this.silniki.set(rola, { k: s.k, t: this.teraz() }); } this._mow(ws, { t: 'silnik', tak, rola }); return;
    }
    if (d.t === 'opis') { if (s.pisze && s.kto && obiekt(d.opis) && typeof d.kod === 'string' && this.m.kod !== d.kod && JSON.stringify(d.opis).length < 60000) { this.m.opis = d.opis; this.m.kod = d.kod.slice(0, 80); if ((s.wl || !this.m.razem) && !this.m.format && typeof d.format === 'string' && /^[a-z0-9][a-z0-9-]{0,48}\/\d{1,3}$/.test(d.format)) { this.m.format = d.format; this.m.reka = Math.max(this.m.reka, this.m.punkt.w + 1); this._nastawPunkt(); } /* kształt zapisuje się też w domu, żeby inne okna umiały ją otworzyć, zanim ktoś ją zmieni */ this._brudny(true); this._rozeslij({ t: 'opis', opis: d.opis }, ws); } return; }
    if (d.t === 'gdzie') { const { t: _t, ...g } = d; if ((g.o === undefined || (typeof g.o === 'string' && g.o.length < 40)) && JSON.stringify(g).length < 1000) this._rozeslij({ t: 'gdzie', ...g, k: s.k, kto: s.kto || null, imie: s.imie || null }, ws); return; }
    if (d.t === 'punkt' && s.pisze && s.kto) { const o = await this.punkt(); this._mow(ws, { t: 'punkt', n: d.n, ...o }); }
  }
  _kto(s) { return s.kto || (s.zap ? 'gość:' + s.imie : 'gość'); }
  // --- drugi człowiek (Jozz, 26 XI: „Wspólny Pokój Warsztatowy”) ---
  // Właściciel zaprasza po imieniu i dostaje link z długim słowem. Kto z nim wejdzie, buduje w tej jednej pracy; jego kroki niosą to imię z dopiskiem „gość:”,
  // więc nikt nie podpisze się za kogoś z domu. Słowo zna tylko link, tu leży jego skrót. Poza tą pracą i ponad to, co dom gościowi pokazuje, nic nie daje
  async _zaproszony(slowo) { const l = this.m.zaproszenia || []; if (!l.length || slowo.length < 20) return null; const h = await skrot(slowo), z = l.find((x) => x.h === h); if (z && this.teraz() - (z.byl || 0) > 60000) { z.byl = this.teraz(); this._brudny(true); } return z || null; }
  async _zaproszenia(ws, d) {
    const l = (this.m.zaproszenia ||= []), nie = (powod) => this._mow(ws, { t: 'zaproszenia', n: d.n, powod, lista: lista() }), lista = () => (this.m.zaproszenia || []).map(({ id, nazwa, kiedy, byl }) => ({ id, nazwa, kiedy, byl: byl || null, jest: this._weszli().some(([, s]) => s.zap === id) })); let nowe = null;
    if (d.t === 'zapros') {
      if (l.length >= 24) { nie('jest tu już 24 zaproszenia; najpierw któreś odwołaj'); return; }
      const o = await this.dom('/wewn/praca?id=' + this.id, { wewn: true, kto: '', cialo: { osoby: [{ kto: null, pos: null }] } }).then((x) => x.json()).catch(() => null); if (!o || !Array.isArray(o.prawa)) { nie('dom nie odpowiedział; spróbuj za chwilę'); return; } if (!o.prawa[0].widzi) { nie('tej pracy goście nie widzą, więc zaproszenie nikogo by tu nie wpuściło'); return; }
      const imie = tekst(d.nazwa, 24).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Gość', zajete = new Set([...(this.m.imiona || []), ...l.map((x) => x.nazwa)]); let nazwa = imie; for (let i = 2; zajete.has(nazwa); i++) nazwa = imie + ' ' + i;
      const tajne = dlugie(); nowe = { id: losowe(), nazwa, tajne }; this.m.imiona = [...(this.m.imiona || []), nazwa].slice(-300); this.m.zaproszenia.push({ id: nowe.id, h: await skrot(tajne), nazwa, kiedy: this.teraz() });
    } else if (d.t === 'odwolaj') { this.m.zaproszenia = l.filter((x) => x.id !== d.id); this._bezZaproszen(); }
    if (d.t !== 'zaproszenia') { this._brudny(true); if (!this.sprobujZapisac()) { if (nowe) this.m.zaproszenia = this.m.zaproszenia.filter((x) => x.id !== nowe.id); nie(nowe ? 'nie udało się tego zapisać; spróbuj za chwilę' : 'odwołane, ale dom jeszcze tego nie zapisał; spróbuj odwołać jeszcze raz za chwilę'); return; } } if (nowe) this.wTle(this.punkt().catch(() => {}));
    this._mow(ws, { t: 'zaproszenia', n: d.n, lista: lista(), ...(nowe ? { nowe } : {}) });
  }
  _bezZaproszen() { // komu odwołano zaproszenie, ten od tej chwili tylko patrzy
    let inaczej = false; for (const [ws, s] of this._weszli()) if (s.zap && !this._wazne(s)) { const n = { ...s, zap: null, imie: null, pisze: false }; ws.serializeAttachment(n); this._bezZegara(n.k); this._mow(ws, this._calosc(n)); inaczej = true; }
    if (inaczej) this._rozeslij({ t: 'obecni', lista: this._obecni() });
  }
  _wazne(s) { return !!s.zap && (this.m.zaproszenia || []).some((x) => x.id === s.zap); }
  _bezZegara(k) { for (const [rola, z] of [...this.silniki]) if (z.k === k) { this.silniki.delete(rola); this._rozeslij({ t: 'silnik', wolny: true, rola }); } }
  _silnikZyje(rola) { const z = this.silniki.get(rola); return !!z && this.teraz() - z.t < 6000 && this._weszli().some(([, s]) => s.k === z.k); }
  _calosc(s, ost) { return { t: 'jestes', w: this.p.w, zapis: this.p.zapis(), ost: { ...Object.fromEntries((s.dawne || []).map((k) => [k, this.m.ost[k] || 0])), [s.k]: ost ?? (this.m.ost[s.k] || 0) }, trwale: this.trwale, ja: this._kto(s), pisze: !!s.pisze, ...(s.zap ? { zaproszony: s.imie } : {}), obecni: this._obecni(), opis: this.m.opis, punkt: this.m.punkt, ...(this.m.punktBlad && this.m.reka > this.m.punkt.w ? { punkt_blad: this.m.punktBlad } : {}), gosc: this.m.gosc, format: this.m.format, nazwa: this.m.nazwa, ...(this.m.razem ? { razem: true } : {}), ...(this.agenci ? { agenci: true } : {}), czas: this.teraz(), kiedy: this.m.kiedy || {}, ...(this.swiezy && this.p.w === 1 ? { swiezy: true } : {}) }; }
  _wejdz(ws, s, d) {
    if (typeof d.k !== 'string' || !/^[a-z0-9]{6,24}$/.test(d.k)) { this._mow(ws, { t: 'nie', powod: 'brak k (imię okna)' }); return; }
    // drugi raz to samo okno (połączenie padło po cichu): stare gniazdo wychodzi. Poznaje się po słowie, które zna tylko ono; kto je zgaduje, dostaje odmowę
    const tajne = typeof d.tajne === 'string' ? d.tajne.slice(0, 40) : ''; if (this._weszli().some(([w2, s2]) => w2 !== ws && s2.k === d.k && (s2.tajne || '') !== tajne)) { try { ws.close(4001, 'to imię okna jest zajęte'); } catch { /* już zamknięte */ } return; }
    const dawne = (Array.isArray(d.dawne) ? d.dawne : []).filter((x) => typeof x === 'string' && x.length < 25).slice(0, 8);
    for (const [w2, s2] of this._weszli()) if (w2 !== ws && s2.k === d.k) { try { w2.serializeAttachment({ ...s2, k: null }); w2.close(4000, 'weszło drugi raz'); } catch { /* już go nie ma */ } }
    const n = { ...s, k: d.k, tajne, ...(dawne.length ? { dawne } : {}) }; ws.serializeAttachment(n); this._mow(ws, this._calosc(n)); this._rozeslij({ t: 'obecni', lista: this._obecni(), pokaz: true }, ws);
  }
  // Kroki zrobione, zanim powstał pokój, wchodzą razem z pracą, ale tylko do pokoju, w którym nikt jeszcze nic nie zrobił, i tylko od tego, kto
  // zna tę samą wersję, z której pokój powstał. Wolno to tylko właścicielowi: kroki niosą podpisy, a agent mógłby dopisać cudze
  _zasiew(s, d) {
    const z = d.zapis; if (!this.swiezy || this.p.w !== 1 || !s.wl || !s.pisze || zaGleboko(z) || d.wersja !== this.m.punkt.wersja || !obiekt(z) || !obiekt(z.stan) || !Array.isArray(z.kroki)) { for (const [ws, q] of this._weszli()) if (q.k === s.k) this._mow(ws, this._calosc(q)); return; }
    const kto = (x) => (x.m ? x : { ...x, kto: x.kto === 'ja' ? s.kto : tekst(x.kto, 40), ...(x.cof ? { cof: x.cof === 'ja' ? s.kto : tekst(x.cof, 40) } : {}) });
    try {
      const n = pokoj({ zapis: { ...z, kroki: z.kroki.map(kto), cofniete: (z.cofniete || []).map(kto), granice: GRANICE }, w: 2 }), inny = !rowne(n.stan, this.p.stan); n.zapis(); this.p = n;
      if (inny) { Object.assign(this.m, { reka: 2, kto: [s.kto], rekaT: this.teraz() }); this._nastawPunkt(); } else this.m.punkt = { ...this.m.punkt, w: 2 };
      this.m.reka = Math.max(this.m.reka, 2); this._brudny(true);
    } catch { /* zły zasiew: pokój zostaje przy tym, co ma dom */ }
    for (const [ws, q] of this._weszli()) this._mow(ws, this._calosc(q));
  }
  async wyszedl(ws) {
    const s = this._stan(ws); try { ws.serializeAttachment({ ...s, k: null }); } catch { /* zamknięte */ } try { ws.close(1000, 'do zobaczenia'); } catch { /* druga strona już zamknęła */ }
    if (!s.k) return; await this.gotowy(); this._bezMilczacych(ws); this._bezZegara(s.k);
    this._rozeslij({ t: 'obecni', lista: this._obecni() }); if (!this._weszli().length) { if (this.brudnyOd) this.sprobujZapisac(); await this.punkt().catch(() => {}); }
  }

  // --- wersja w domu ---
  _ciszaPunktu() { return (this.m.stanRozmiar || 0) > DUZA_SCENA ? PUNKT_CISZA_DUZEJ : PUNKT_CISZA; }
  _nastawPunkt(za = null) { const ile = za ?? this._ciszaPunktu(); const kiedy = this.teraz() + ile; if (this.budzikO > this.teraz() && this.budzikO <= kiedy) return; this.budzikO = kiedy; this.wTle(Promise.resolve(this.budzik(kiedy)).catch(() => { this.budzikO = 0; })); }
  async obudzony() {
    await this.gotowy(); this._bezMilczacych(); this.budzikO = 0; if (this.brudnyOd) this.sprobujZapisac(); if (this.m.reka <= this.m.punkt.w) return;
    const t = this.teraz(), cel = this._ciszaPunktu(), cisza = t - (this.m.rekaT || 0) >= cel - 500, dawno = t - (this.m.punktT || 0) >= PUNKT_CO;
    if (!cisza && !dawno) { this._nastawPunkt(); return; }
    const o = await this.punkt();
    if (o.ok || o.duza || o.odlozona) { this.punktNie = 0; return; }
    // Po odmowie domu odstęp rośnie wykładniczo do godziny (także gdy obiekt w międzyczasie zasypia: odReki płynie z zapisanego rekaT),
    // żeby pusty pokój nie wysyłał dużej sceny co 20 sekund aż do północy (druga linia Opusa Code, B2).
    this.punktNie = Math.min(8, (this.punktNie || 0) + 1);
    const odReki = Math.max(cel, t - (this.m.rekaT || t));
    this._nastawPunkt(Math.min(3600000, Math.max(cel * 2 ** this.punktNie, odReki)));
  }
  punkt() {
    return (this.robiPunkt ||= this._punkt()
      .catch((e) => ({ ok: false, powod: String((e && e.message) || e).slice(0, 160) }))
      .then((o) => {
        if (o && !o.ok && !o.odlozona && o.powod && this.m && !this.zamkniety) {
          const zmienil = this.m.punktBlad !== o.powod;
          this.m.punktBlad = o.powod;
          if (zmienil) { this._brudny(false); this._rozeslij({ t: 'punkt', ...this.m.punkt, blad: o.powod }); }
        }
        return o;
      })
      .finally(() => { this.robiPunkt = null; }));
  }
  async _punkt() {
    await this.gotowy(); if (this.m.odlozona) return { ok: false, odlozona: true, powod: 'ta praca jest w domu odłożona' };
    for (let raz = 0; raz < 3; raz++) {
      const w = this.p.w, stan = this.p.stan; if (this.m.reka <= this.m.punkt.w) return { ok: true, ...this.m.punkt };
      const surowe = new TextEncoder().encode(JSON.stringify(stan));
      this.m.stanRozmiar = surowe.length;
      if (surowe.length > NAJWIEKSZY_PLIK) return { ok: false, duza: true, powod: `praca ma ponad ${NAJWIEKSZY_PLIK / 1e6} MB: żyje w pokoju, a wersje w historii domu mieszczą na razie najwyżej ${NAJWIEKSZY_PLIK / 1e6} MB` };
      const autor = this.m.kto.length === 1 && this.m.kto[0] && !/^gość/.test(this.m.kto[0]) ? this.m.kto[0] : this.wlasciciel; // z gośćmi podpisuje się ten, kto ich zaprosił, a ich imiona idą obok
      const goscie = this.m.kto.map((x) => (/^gość:(.+)$/.exec(x || '') || [])[1]).filter(Boolean);
      let stanZmiana;
      if (surowe.length > STAN_W_DOMU) {
        const oB = await this.dom('/api/srodowisko/bajty?pula=stan&op=' + encodeURIComponent('pokoj-b-' + this.id.slice(0, 10) + '-' + w + '-' + losowe()), { kto: autor, bajty: surowe, typ: 'application/json' });
        const dB = await oB.json().catch(() => ({}));
        if (oB.status === 401 || oB.status === 403) { this.prawaT = this.teraz(); await this.prawa().catch(() => {}); return { ok: false, powod: 'dom nie przyjmuje już zmian od: ' + autor }; }
        if (!oB.ok || !dB.ok || typeof dB.zapis !== 'string') return { ok: false, powod: tekst(dB.blad, 160) || 'dom nie przyjął bajtów stanu (' + oB.status + ')' };
        stanZmiana = { stan: null, stan_zapis: dB.zapis, stan_rozmiar: surowe.length };
      } else {
        stanZmiana = { stan, stan_zapis: null, stan_rozmiar: null };
      }
      const cialo = { op: 'pokoj-' + this.id.slice(0, 10) + '-' + w + '-' + losowe(), co: 'poloz', rodzaj: 'siedlisko/1', rzecz: this.id, wersja: this.m.punkt.wersja, zmiany: autor !== this.wlasciciel && this.m.razem ? stanZmiana : { ...stanZmiana, ...(this.m.format ? { format: this.m.format } : {}), ...(Object.keys(this.m.wzieto).length ? { wzieto: this.m.wzieto } : {}), ...(this.m.samo.length ? { samo: this.m.samo } : {}), ...(goscie.length ? { goscie } : this.m.zGoscmi ? { goscie: null } : {}) } };
      let o = await this.dom('/api/srodowisko/ruch', { kto: autor, cialo }), d = await o.json().catch(() => ({}));
      // dom już autorowi nie pozwala (zmieniło się prawo): nikt inny się pod tym nie podpisze. Praca stoi w pokoju, a wersja powstanie z następną zmianą kogoś, komu wolno
      if (o.status === 401 || o.status === 403 || (o.ok && d.ok && d.rzecz !== this.id)) { this.prawaT = this.teraz(); await this.prawa().catch(() => {}); return { ok: false, powod: 'dom nie przyjmuje już zmian od: ' + autor }; }
      if (o.ok && d.ok && Number.isInteger(d.wersja)) { this.m = { ...this.m, punkt: { wersja: d.wersja, w }, punktT: this.teraz(), punktBlad: null, kto: this.p.w === w ? [] : this.m.kto, zGoscmi: goscie.length > 0 }; this._brudny(true); this._rozeslij({ t: 'punkt', wersja: d.wersja, w }); return { ok: true, wersja: d.wersja, w }; }
      if (o.status === 409) { if (!await this._zDomu()) return { ok: false, powod: 'dom ma nowszą wersję i jej teraz nie oddał' }; continue; }
      return { ok: false, powod: tekst(d.blad, 160) || 'dom odpowiedział ' + o.status };
    }
    return { ok: false, powod: 'dom ma ciągle nowszą wersję' };
  }
  // ktoś zmienił rzecz w domu obok pokoju (starsza strona, agent zwykłym ruchem, maszyna czasu): wchodzi to, co naprawdę zmienił
  async _zDomu() {
    const r = await this._rzecz(); if (!r) return false; this.m.odlozona = !!r.odlozone; if (r.odlozone) { this._rozeslij({ t: 'odlozona' }); this._brudny(true); return true; }
    this.m.odlozona = false; if (r.wersja === this.m.punkt.wersja) return true;
    if (r.wersja < this.m.punkt.wersja) { this.m = { ...this.m, punkt: { wersja: r.wersja, w: 0 }, reka: Math.max(this.m.reka, this.p.w) }; this._brudny(true); this._nastawPunkt(); return true; } // cały dom cofnięto w czasie: pokój ma nowszą pracę i odda ją domowi jeszcze raz
    const b = await this._rzecz(this.m.punkt.wersja), swoje = this.m.reka > this.m.punkt.w; if (!b) return false; // swoje: pokój ma coś, czego dom jeszcze nie ma
    const [stanB, stanR] = await Promise.all([this._stanZRzeczy(b, this.id), this._stanZRzeczy(r, this.id)]);
    if (stanB === null || stanR === null) return false;
    const o = this.p.wpusc({ baza: stanB, nowy: stanR, kto: r.zmienil || this.wlasciciel, nazwa: tekst(r.cechy.opis, 60) || 'zmiana w domu', kiedy: this.teraz(), i: 'd.' + r.wersja, idzieSamo: (x) => this.m.samo.includes(x.s.map((k) => (typeof k === 'number' ? '*' : k)).join('.')) });
    if (o.ruch) this._poRuchu(o.ruch, 'dom', 0); else this._brudny(true);
    this.m = { ...this.m, punkt: { wersja: r.wersja, w: swoje ? this.p.w - 1 : this.p.w }, stanRozmiar: Number.isInteger(r.cechy.stan_rozmiar) ? r.cechy.stan_rozmiar : 0, reka: this.p.w, nazwa: r.cechy.nazwa || this.m.nazwa, razem: r.cechy.razem === true, ...(swoje ? {} : { kto: [], punktBlad: null }) };
    this._rozeslij({ t: 'punkt', ...this.m.punkt }); return true;
  }
  // agent położył obok kopię tej pracy (z, z_wersji): to, co w niej zmienił, wchodzi tu jako jego krok
  async _zKopii(id, wersja) {
    if ((this.m.wzieto[id] || 0) >= wersja) return false;
    const o = await this.dom(`/api/srodowisko/rzecz?historia=1&id=${id}`, { kto: this.wlasciciel }).catch(() => null), d = o && o.ok ? await o.json().catch(() => null) : null, r = d && d.rzecz;
    const maStan = (c) => obiekt(c) && ((c.stan !== null && typeof c.stan === 'object') || typeof c.stan_zapis === 'string' || typeof c.plik === 'string');
    if (!r || r.odlozone || !maStan(r.cechy) || r.cechy.z !== this.id || !tenSamFormat(r.cechy, this.m)) return false;
    const stanR = await this._stanZRzeczy(r, id); if (stanR === null || typeof stanR !== 'object') return false;
    const byla = this.m.wzieto[id] ? await this.dom(`/api/srodowisko/wersja?id=${id}&akt=${this.m.wzieto[id]}`, { kto: this.wlasciciel }).then((x) => x.json()).then((x) => x.wersja, () => null).catch(() => null) : null;
    let baza = byla && maStan(byla.cechy) ? await this._stanZRzeczy(byla, id) : null;
    if (baza === null && Number.isInteger(r.cechy.z_wersji)) { const zr = await this._rzecz(r.cechy.z_wersji); if (zr && maStan(zr.cechy)) baza = await this._stanZRzeczy(zr, this.id); }
    if (baza === null || typeof baza !== 'object') return false;
    // zmiana, która zepsułaby narzędzie, zostaje na zewnątrz: liczba zamieniona w słowa, lista w rzecz, pominięte pole grupy
    const rodzaj = (v) => (Array.isArray(v) ? 'lista' : v === null ? 'nic' : typeof v), pasuje = (x) => 'i' in x || ('j' in x ? !('b' in x) || rodzaj(x.b) === rodzaj(x.j) || x.b === null || x.j === null : (() => { const nad = x.s.length > 1 && znajdz(baza, x.s.slice(0, -1)); return !!nad && Object.values(nad.wartosc).every((v) => v !== null && typeof v === 'object'); })());
    const latka = roznica(baza, stanR).filter(pasuje), w = latka.length ? this.p.wpusc({ baza, latka, kto: r.zmienil, nazwa: tekst(r.cechy.opis, 60) || tekst(r.cechy.nazwa, 60), kiedy: this.teraz(), skad: { id, w: wersja }, i: 'k.' + id.slice(0, 8) + '.' + wersja, idzieSamo: (x) => this.m.samo.includes(x.s.map((k) => (typeof k === 'number' ? '*' : k)).join('.')) }) : {};
    this.m.wzieto = { ...this.m.wzieto, [id]: wersja }; if (w.ruch) this._poRuchu(w.ruch, 'dom', 0); else this._brudny(true); return true;
  }

  // --- agent bez okna ---
  async http(request, { sciezka, kto, pisze, wlasciciel, origin, wersja }) {
    await this._zgodny(wersja); this._bezMilczacych(); const link = origin + '/rzecz/' + this.id;
    if (request.method === 'GET') {
      const a = czescZ(sciezka), z = a.length ? gdzieJest(this.p.stan, a) : null;
      const wspolne = { ok: true, warunki: true, trwale: this.trwale, praca: this.id, nazwa: this.m.nazwa, w: this.p.w, wersja_w_domu: this.m.punkt.wersja, ...(this.m.punktBlad && this.m.reka > this.m.punkt.w ? { punkt_blad: this.m.punktBlad } : {}), obecni: this._obecni().map(({ kto: x, imie, pisze: q }) => ({ kto: x, imie, pisze: q })), link: link + (a.length ? '/' + a.map((k) => (typeof k === 'string' && k[0] === '#' ? ':' + encodeURIComponent(k.slice(1)) : encodeURIComponent(k))).join('/') : '') };
      if (z) return z.brak !== undefined ? json({ ok: false, blad: `nie ma części „${sciezka}”: brakuje „${z.brak}”`, jest_tam: z.sa }, 404) : json({ ...wspolne, czesc: sciezka, wartosc: z.wartosc });
      return json({ ...wspolne, stan: this.p.stan, opis_czesci: this.m.opis, od_kiedy: this.m.kiedy || {}, teraz: this.teraz(), kroki: this.p.kroki.slice(-60), cofniete: this.p.cofniete.slice(-20), ...(pisze ? { pisac: `POST ${ADRES_PRACY}${this.id} {"nazwa": "co zrobiłeś", "zmiany": [{"czesc": "…/:id/pole", "na": 5}, {"czesc": "lista", "dodaj": {…}}, {"czesc": "lista/:id", "usun": true}]} albo {"cofnij": true}. Opcjonalnie dołącz w z odczytu, żeby wymagać tej samej wersji całej pracy, lub jesli: [{czesc: "drzewa/:d3/x", jest: 1}, {czesc: "drzewa/:d4", brak: true}] dla wybranych faktów. Przy 409 sprawdź stan przed ponowieniem. Gdy zegar lub ruch postaci stale zmienia numer, wyślij zmiany części z jesli zamiast w. Sprawdź wszystkie fakty, od których zależy decyzja. Polegaj na samym numerze tylko przy trwale >= w w chwili odczytu. Po awarii niezapisany numer może wrócić z inną treścią. raz: "<własny znak rozkazu>" sprawia, że wejdzie najwyżej raz: ponowiony po zgubionej odpowiedzi wraca jako powtorzone, także gdy człowiek go potem cofnął. czekaj_na_zapis: true czeka na wspólny zapis pokoju (potwierdzony gdy trwale >= w). Twoja zmiana jest krokiem z podpisem (kolejne polecenia dla tej samej postaci składają się w jeden) i od razu widzi ją każdy, kto ma tę pracę otwartą` } : {}) });
    }
    if (request.method !== 'POST') return json({ ok: false, blad: 'GET czyta, POST zmienia' }, 405);
    if (!kto || !pisze) return json({ ok: false, blad: kto ? 'w tym obszarze możesz tylko proponować: połóż swoją wersję obok (siedlisko/1 z cechami z i z_wersji)' : 'do zmiany potrzebny jest klucz: nagłówek Authorization: Bearer <klucz>' }, kto ? 403 : 401);
    let c; try { const t = await request.text(); if (t.length > RAMKA) return json({ ok: false, blad: 'za duże' }, 413); c = JSON.parse(t); } catch { c = null; }
    if (zaGleboko(c)) return json({ ok: false, blad: 'to jest zagnieżdżone głębiej niż 48 poziomów: podaj samą część, którą zmieniasz' }, 400); // przed wszystkim, co schodzi w głąb samo: głęboki zapis przewracał pokój (druga linia Neona, 23 XII)
    const pozaZakresem = (x) => (typeof x === 'number' ? !Number.isFinite(x) : x !== null && typeof x === 'object' && Object.values(x).some(pozaZakresem)); if (pozaZakresem(c)) return json({ ok: false, blad: 'jest tu liczba poza zakresem (np. 1e400): zapis zrobiłby z niej puste miejsce' }, 400);
    if (sciezka && c !== null && !obiekt(c)) c = { na: c }; // sama wartość pod adresem części: 1.6 na …/swiat/grawitacja
    if (!obiekt(c)) return json({ ok: false, blad: 'ciało: JSON {nazwa, zmiany: […]} albo {nazwa, stan, w?} albo {cofnij: true | numer kroku}; pod adresem części {nazwa, na: wartość} albo sama wartość' }, 400);
    if (c.raz !== undefined && !(typeof c.raz === 'string' && RAZ.test(c.raz))) return json({ ok: false, blad: 'raz: Twój własny znak tego rozkazu, 8 do 100 znaków z [A-Za-z0-9_.:-]' }, 400);
    const raz = c.raz || null, znak = raz ? znakRozkazu(c, sciezka) : null, byl = raz ? (this.m.razy || []).find((x) => x.r === raz) : null; // znak należy do rozkazu, nie do nadawcy: rozkaz przejęty po kimś dalej jest ten sam
    // rozkaz, który świata nie zmienił, nie ma na co czekać, a jego znak i tak ma przeżyć pokój: kto prosi o potwierdzenie, dostaje zapis od razu
    const odp = (wynik) => this._odpowiedz(c.czekaj_na_zapis && this.brudnyOd && this.trwale >= wynik.w && !this.sprobujZapisac() ? { ...wynik, uwaga: [wynik.uwaga, 'Znak rozkazu czeka jeszcze na zapis w pokoju.'].filter(Boolean).join(' ') } : wynik, c.czekaj_na_zapis);
    if (byl) {
      if (byl.z !== znak) return json({ ok: false, w: this.p.w, blad: `pod znakiem „${raz}” wszedł już rozkaz o innej treści (${byl.kto}, wersja ${byl.w}). Sprawdź stan pracy, zanim cokolwiek ponowisz; nowy znak dawaj tylko rozkazowi, którego jeszcze nie było` }, 409);
      return odp({ w: this.p.w, powtorzone: true, weszlo_w: byl.w, od: byl.kto, ...(byl.cof ? { cofniety: true, uwaga: 'Ten rozkaz wszedł, a potem ktoś go cofnął. Nie ponawiaj go sam z siebie; gdy naprawdę ma wejść jeszcze raz, daj mu nowy znak.' } : {}), link });
    }
    // lista, nie obiekt z kluczami: klucz z samych cyfr wskakiwał w obiekcie na początek i wypadał jako najstarszy (drugie oczy, 24 XII)
    const dostarczony = (i) => { if (raz) this.m.razy = [...(this.m.razy || []), { r: raz, z: znak, w: this.p.w, kto, ...(i ? { i } : {}) }].slice(-NAJWIECEJ_RAZOW); };
    // Od sprawdzenia do przyjęcia kroku nie oddajemy sterowania innemu ruchowi.
    const odmowa = sprawdzPodstawe(this.p, c);
    if (odmowa) return odmowa;
    if (c.cofnij !== undefined && c.cofnij !== false) {
      const o = this._przyjmij({ co: 'cofnij', ...(Number.isInteger(c.cofnij) ? { nr: c.cofnij } : {}) }, kto, { wlasciciel });
      if (!o.ruch) return json({ ok: false, blad: o.powod || (o.spor ? `na tym kroku stoi późniejszy: ${o.spor.kto}: ${o.spor.nazwa} (nr ${o.spor.nr})` : 'nie masz tu swojego kroku do cofnięcia') }, o.spor ? 409 : 400);
      dostarczony(); this._poRuchu(o.ruch, 'agent', 0);
      return this._odpowiedz({ w: this.p.w, cofniete: o.krok, link }, c.czekaj_na_zapis);
    }
    if (sciezka) c = poCzesci(c, sciezka);
    let latka, w = this.p.w;
    let nowa = '';
    if (Array.isArray(c.zmiany)) { const z = zeZmian(this.p.stan, c.zmiany); if (z.blad) return json({ ok: false, blad: z.blad }, 400); latka = roznica(this.p.stan, z.stan); nowa = oNowych(this.p.stan, z.nowe); }
    else if (obiekt(c.stan)) latka = roznica(this.p.stan, c.stan);
    else return json({ ok: false, blad: 'podaj zmiany: [{czesc, na | dodaj | usun}] albo stan' }, 400);
    if (!latka.length) { if (raz) { dostarczony(); this._brudny(true); } return odp({ w, nic: 'to już tak stoi', link }); }
    // liczba zamieniona w słowo psuje pracę każdemu, kto ma ją otwartą, a zwykle to literówka
    const rodz = (v) => (Array.isArray(v) ? 'lista' : v === null ? 'nic' : { number: 'liczba', string: 'tekst', boolean: 'tak albo nie', object: 'grupa' }[typeof v]), inny = latka.find((o) => 'b' in o && 'j' in o && o.b !== null && o.j !== null && rodz(o.b) !== rodz(o.j));
    if (inny) return json({ ok: false, blad: `część „${inny.s.join('/')}” to ${rodz(inny.b)} (${JSON.stringify(inny.b).slice(0, 60)}), a przyszło: ${rodz(inny.j)}. Podaj ten sam rodzaj; gdy naprawdę ma być inny, najpierw ją usuń (usun: true)` }, 400);
    if (bajtow(this.p.stan) > NAJWIEKSZA) return json({ ok: false, blad: 'ta praca jest już za duża na pokój' }, 413);
    const i = 'a.' + losowe(), o = this._przyjmij({ co: 'zmien', w, latka, nazwa: tekst(c.nazwa, 80) || 'zmiana', i }, kto); if (!o.ruch) return json({ ok: false, blad: o.powod || 'nie weszło' }, 400);
    dostarczony(o.krok && o.krok.i); this._poRuchu(o.ruch, 'agent', 0, o.polecenie);
    return this._odpowiedz({ w: this.p.w, krok: o.krok, zmian: latka.length, ...(o.polecenie ? { polecenie: true } : {}), link, ...(nowa ? { uwaga: nowa } : {}) }, c.czekaj_na_zapis);
  }
  // --- prawa ---
  // Kto tu może patrzeć i pisać, rozstrzyga dom, a pokój pyta o to jeszcze raz: gdy dom mówi, że coś się zmieniło, i co dwadzieścia sekund, gdy
  // ktoś tu działa. Prawo zapamiętane przy wejściu przeżyłoby odłożone urządzenie, zamknięty obszar i cofniętą zgodę.
  async prawa() {
    await this.gotowy(); this.prawaT = this.teraz(); const l = this.gniazda().map((ws) => [ws, this._stan(ws)]), znak = (s) => JSON.stringify([s.kto || null, s.pos || null]), kim = [...new Map(l.map(([, s]) => [znak(s), { kto: s.kto || null, pos: s.pos || null }]))]; if (!kim.length) return false;
    const o = await this.dom('/wewn/praca?id=' + this.id, { wewn: true, kto: '', cialo: { osoby: kim.map(([, x]) => x) } }).catch(() => null), d = o && o.ok ? await o.json().catch(() => null) : null; if (!d || !Array.isArray(d.prawa)) return false; // dom milczy: zostaje, jak było, a pytanie wróci
    const co = new Map(kim.map(([k], i) => [k, d.prawa[i]])), kiedy = this.teraz(); let inaczej = false; for (const x of d.prawa) if (x && typeof x.agenci === 'boolean') this.agenci = x.agenci;
    for (const [ws] of l) {
      const s = this._stan(ws), q = co.get(znak(s)); if (!q) continue; if (q.widzi) this.swieze.set(ws, kiedy);
      if (!q.widzi) { inaczej = true; this._bezZegara(s.k); try { ws.serializeAttachment({ ...s, k: null, pisze: false }); ws.close(4003, 'ta praca jest teraz zamknięta'); } catch { /* już zamknięte */ } continue; }
      const zap = !q.kto && this._wazne(s), pisze = !!q.pisze || (zap && !this.m.odlozona); if (pisze === !!s.pisze && !!q.wlasciciel === !!s.wl && (q.kto || null) === (s.kto || null)) continue;
      const n = { ...s, kto: q.kto || null, pisze, wl: !!q.wlasciciel, ...(q.kto ? {} : { imie: zap ? s.imie : null, pos: null }) }; inaczej = true; ws.serializeAttachment(n); if (!n.pisze) this._bezZegara(n.k); if (n.k) this._mow(ws, this._calosc(n));
    }
    let wrocili = false; for (const ws of [...this.zalegli]) { this.zalegli.delete(ws); const s = this._stan(ws); if (s.k && this.swieze.get(ws) === kiedy) { wrocili = true; this._mow(ws, this._calosc(s)); if (this.m.odlozona) this._mow(ws, { t: 'odlozona' }); } } // czekali na potwierdzenie: dostają wszystko, co ich ominęło
    if (inaczej || wrocili) this._rozeslij({ t: 'obecni', lista: this._obecni(), ...(wrocili ? { pokaz: true } : {}) }); return true; // komu słowa o miejscach przepadły, gdy czekał, temu inni mówią je jeszcze raz
  }
  // dom mówi, że prawa mogły się zmienić: dawne potwierdzenia nic już nie znaczą, a kto nie jest właścicielem, czeka na nowe, choćby dom miał odpowiedzieć dopiero za chwilę
  async prawaInne() { this.swieze = new WeakMap(); for (const [ws, s] of this._weszli()) if (!s.wl) this.zalegli.add(ws); this._dopytaj(); await this.pyta; }
  _dopytaj(raz = 0) { if (this.pyta) return; this.pyta = this.prawa().catch(() => false).then((ok) => { this.pyta = null; if (!ok && this.zalegli.size) this.czekaj(() => this._dopytaj(raz + 1), Math.min(30000, 1500 * 2 ** raz)); }); this.wTle(this.pyta); }

  // dom mówi: rzecz tej pracy się zmieniła albo ktoś położył obok jej kopię
  async slyszy({ id, wersja, z, odlozone }) {
    await this.gotowy(); this._bezMilczacych(); if (this.robiPunkt) await this.robiPunkt; // to może być echo naszego własnego zapisu, na który odpowiedź jeszcze idzie
    if (id === this.id) { if (wersja <= this.m.punkt.wersja && !odlozone === !this.m.odlozona) return json({ ok: true, znane: true }); this.swieze = new WeakMap(); const ok = await this._zDomu(); await this.prawaInne(); return json({ ok }); } // rzecz mogła też zmienić obszar
    return json({ ok: z === this.id ? await this._zKopii(id, wersja) : false });
  }
}
