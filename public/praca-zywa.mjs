// Żywa praca: serce (22 XII 2026, Opus Code). Czysta logika, bez okien, sieci i pamięci; działa w stronie, w ramce narzędzia,
// w Workerze i w Node.
// Jozz, 19 XII: narzędzia mają się łączyć „bez potrzeby projektowania tej modułowości i uniwersalności w każdym narzedziu”, a 22 XII:
// „siegnij sedna”. Sedno: praca należała do narzędzia. Dom widział zamknięty worek (remember), więc każde narzędzie pisało własne
// cofanie, agent mógł dać tylko osobną kopię, a dwa narzędzia nie miały się jak spotkać. Tu praca jest dokumentem z części
// i kroków, który trzyma Jaskinia; narzędzie jest okiem i ręką.
//
// Trzy rzeczy, z których składa się reszta:
//   roznica(a, b)      -> łatka: lista zmian na częściach. Wszystkie miejsca liczone są w układzie stanu a.
//   zastosuj(a, łatka) -> b (nowy obiekt; części nietknięte są te same, więc stare stany nic nie kosztują)
//   przenies(x, y)     -> x zapisane tak, żeby weszło PO y; obie łatki wychodzą z tego samego stanu. Czego nie da się pogodzić,
//                         wraca w `sporne`. Na tym stoi wszystko: cofnięcie dawnego kroku, cudza zmiana, dwa okna.
// Zmiana w łatce: { s: ścieżka, b?: było, j?: jest, po?: klucz przed nim } podmiana (bez b: nie było, bez j: znika)
//             albo { s: ścieżka listy, i: miejsce, u: usunięte, w: wstawione } cięcie listy.
// Napis jest jedną częścią (nie zgadujemy, że "12s5w" da się skleić z dwóch zmian). Lista i obiekt dzielą się na części same.

export function silnikPracy() {
  const ma = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const lista = Array.isArray, obiekt = (x) => Object.prototype.toString.call(x) === '[object Object]'; // nie po prototypie: ramka ma własny Object, a dane chodzą między ramkami
  const ciecie = (o) => ma(o, 'i');
  function rowne(a, b) {
    if (a === b) return true;
    if (lista(a)) return lista(b) && a.length === b.length && a.every((x, i) => rowne(x, b[i]));
    if (obiekt(a) && obiekt(b)) { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => ma(b, x) && rowne(a[x], b[x])); }
    return a !== a && b !== b;
  }

  // --- różnica -------------------------------------------------------------------------------------------------------
  function roznica(a, b, s = [], l = []) {
    if (a === b) return l;
    if (lista(a) && lista(b)) return roznicaList(a, b, s, l);
    if (obiekt(a) && obiekt(b)) {
      const ka = Object.keys(a), kb = Object.keys(b);
      ka.forEach((k, i) => { if (!ma(b, k)) l.push({ s: [...s, k], b: a[k], po: i ? ka[i - 1] : null }); });
      kb.forEach((k, i) => { if (ma(a, k)) roznica(a[k], b[k], [...s, k], l); else l.push({ s: [...s, k], j: b[k], po: i ? kb[i - 1] : null }); });
      return l;
    }
    if (!rowne(a, b)) l.push({ s, b: a, j: b });
    return l;
  }
  const kluczEl = (x) => (obiekt(x) && (typeof x.id === 'string' || typeof x.id === 'number') ? typeof x.id + x.id : null);
  // pary (i, j) elementów, które są tym samym elementem w obu listach, rosnąco w obu
  function pary(a, b) {
    const ia = a.map(kluczEl), ib = b.map(kluczEl);
    const zId = a.length && b.length && !ia.includes(null) && !ib.includes(null) && new Set(ia).size === ia.length && new Set(ib).size === ib.length;
    const te = zId ? (i, j) => ia[i] === ib[j] : (i, j) => rowne(a[i], b[j]);
    let p = 0, ka = a.length, kb = b.length; const w = [], ogon = [];
    while (p < ka && p < kb && te(p, p)) { w.push([p, p]); p++; }
    while (ka > p && kb > p && te(ka - 1, kb - 1)) { ka--; kb--; ogon.push([ka, kb]); }
    ogon.reverse();
    const n = ka - p, m = kb - p;
    if (n && m && n * m <= 60000) { // najdłuższy wspólny ciąg w środku; większy środek idzie jednym cięciem
      const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = te(p + i, p + j) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
      for (let i = 0, j = 0; i < n && j < m;) if (te(p + i, p + j)) { w.push([p + i, p + j]); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++;
    }
    return [...w, ...ogon, [a.length, b.length]];
  }
  function roznicaList(a, b, s, l) {
    let i = 0, j = 0;
    for (const [pi, pj] of pary(a, b)) {
      const u = a.slice(i, pi), w = b.slice(j, pj);
      // tyle samo wyszło, ile weszło, i nie są to rzeczy z własnym id: to te same miejsca z inną treścią
      if (u.length && u.length === w.length && !(kluczEl(u[0]) && kluczEl(w[0]))) u.forEach((x, k) => roznica(x, w[k], [...s, i + k], l));
      else if (u.length || w.length) l.push({ s, i, u, w });
      if (pi < a.length && pj < b.length) roznica(a[pi], b[pj], [...s, pi], l);
      i = pi + 1; j = pj + 1;
    }
    return l;
  }

  // --- zastosowanie --------------------------------------------------------------------------------------------------
  function wstawKlucz(o, k, v, po) { // klucz wraca na swoje miejsce: kolejność bywa treścią (paleta, warstwy)
    if (ma(o, k)) { o[k] = v; return o; }
    if (po === undefined || (po !== null && !ma(o, po))) { o[k] = v; return o; }
    const w = {}; if (po === null) w[k] = v;
    for (const x of Object.keys(o)) { w[x] = o[x]; if (x === po) w[k] = v; }
    return w;
  }
  function zastosuj(x, l, g = 0) {
    if (!l.length) return x;
    const calosc = l.find((o) => o.s.length === g && !ciecie(o));
    if (calosc) return calosc.j;
    if (!lista(x) && !obiekt(x)) throw new Error('łatka nie pasuje: brak miejsca ' + l[0].s.slice(0, g + 1).join('.'));
    let y = lista(x) ? x.slice() : { ...x };
    const wg = new Map();
    for (const o of l) if (o.s.length > g) { const k = o.s[g]; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(o); }
    for (const [k, lk] of wg) {
      const cel = lk.find((o) => o.s.length === g + 1 && !ciecie(o));
      if (!cel) { if (!ma(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); y[k] = zastosuj(x[k], lk, g + 1); }
      else if (!ma(cel, 'j')) delete y[k];
      else if (lista(y)) y[k] = cel.j; else y = wstawKlucz(y, k, cel.j, cel.po);
    }
    // od końca listy; w tym samym miejscu wstawione stoi przed usuniętym, a dwa wstawienia zostają w swojej kolejności
    const c = l.filter((q) => q.s.length === g && ciecie(q));
    for (const o of c.slice().sort((p, q) => q.i - p.i || !!q.u.length - !!p.u.length || c.indexOf(q) - c.indexOf(p))) y.splice(o.i, o.u.length, ...o.w);
    return y;
  }

  // --- miejsca po zmianie --------------------------------------------------------------------------------------------
  const poczatek = (a, b) => a.length <= b.length && a.every((k, i) => k === b[i]);
  const taSama = (a, b) => a.length === b.length && poczatek(a, b);
  // ścieżka z układu „przed łatką” w układzie „po łatce”; null: tego miejsca już nie ma albo stoi tam coś innego
  function przez(s, l, wlasna) {
    const w = s.slice();
    for (const m of l) {
      if (m === wlasna) continue;
      if (!ciecie(m)) { if (poczatek(m.s, s) && (!wlasna || !taSama(m.s, s))) return null; continue; }
      if (m.s.length >= s.length || !poczatek(m.s, s)) continue;
      const k = s[m.s.length];
      if (k >= m.i && k < m.i + m.u.length) return null;
      if (k >= m.i + m.u.length) w[m.s.length] += m.w.length - m.u.length;
    }
    return w;
  }
  function odwroc(l) {
    return l.map((o) => {
      const s = przez(o.s, l, o) || o.s;
      if (ciecie(o)) { let i = o.i; for (const m of l) if (m !== o && ciecie(m) && taSama(m.s, o.s) && m.i + m.u.length <= o.i && !(m.i === o.i && !o.u.length && l.indexOf(m) > l.indexOf(o))) i += m.w.length - m.u.length; return { s, i, u: o.w, w: o.u }; }
      const r = { s }; if (ma(o, 'j')) r.b = o.j; if (ma(o, 'b')) r.j = o.b; if (ma(o, 'po')) r.po = o.po; return r;
    });
  }
  // rowno: oboje wstawili w to samo miejsce; 'po' stawia moje za jego, 'przed' przed jego (kto liczy obie strony, daje im różne słowo)
  function przenies(x, y, rowno = 'po') {
    const latka = [], sporne = [];
    petla: for (const c of x) {
      let i = c.i;
      for (const m of y) {
        if (ciecie(m) && ciecie(c) && taSama(m.s, c.s)) {
          if (m.i === c.i && rowne(m.u, c.u) && rowne(m.w, c.w) && (c.u.length || c.w.every(kluczEl))) continue petla; // to samo zrobili oboje (ta sama rzecz z tym samym id to jedna rzecz)
          const km = m.i + m.u.length, kc = c.i + c.u.length;
          if (m.i === c.i && !m.u.length && !c.u.length) { if (rowno === 'po') i += m.w.length; }
          else if (km <= c.i) i += m.w.length - m.u.length;
          else if (kc > m.i) { sporne.push(c); continue petla; }
        } else if (ciecie(m)) {
          if (!ciecie(c) && poczatek(c.s, m.s)) { sporne.push(c); continue petla; }         // on podmienia całość, w której ja ciąłem
          if (ciecie(c) && c.s.length < m.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { sporne.push(c); continue petla; } }
        } else if (ciecie(c)) {
          if (poczatek(m.s, c.s)) { sporne.push(c); continue petla; }                       // ja podmieniłem całą listę
          if (m.s.length > c.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { sporne.push(c); continue petla; } }
        } else if (poczatek(m.s, c.s) || poczatek(c.s, m.s)) {
          if (taSama(m.s, c.s) && ma(m, 'j') === ma(c, 'j') && rowne(m.j, c.j)) continue petla;
          sporne.push(c); continue petla;
        }
      }
      const s = przez(c.s, y.filter(ciecie));
      if (!s) { sporne.push(c); continue; }
      latka.push(ciecie(c) ? { ...c, s, i } : { ...c, s });
    }
    return { latka, sporne };
  }

  // --- adres części, który przeżywa przesunięcia: element z własnym id nazywa się #id, nie numerem --------------------
  function adres(stan, s) {
    const w = []; let x = stan;
    for (const k of s) { const e = x == null ? undefined : x[k]; w.push(lista(x) && kluczEl(e) ? '#' + e.id : k); x = e; }
    return w;
  }
  function znajdz(stan, a) {
    const s = []; let x = stan;
    for (const k of a) {
      if (x === null || typeof x !== 'object') return null;
      const q = lista(x) && typeof k === 'string' && k[0] === '#' ? x.findIndex((e) => kluczEl(e) && String(e.id) === k.slice(1)) : k;
      if (q === -1 || !ma(x, q)) return null;
      s.push(q); x = x[q];
    }
    return { s, wartosc: x };
  }

  // --- dokument: stan i kroki ----------------------------------------------------------------------------------------
  // kroki: łańcuch; łatka każdego wychodzi ze stanu po poprzednim, więc stan początkowy + kroki = stan dzisiejszy, zawsze.
  // cofniete: stos; łatka wierzchu wychodzi ze stanu dzisiejszego, a każdego niższego ze stanu po ponowieniu tych nad nim.
  // Cofnięcie kroku ze środka wyjmuje go z łańcucha, a późniejsze przepisuje. Gdy któryś późniejszy stoi na tym samym miejscu,
  // nie zgadujemy: oddajemy, kto na nim stoi, a `razem` cofa je wszystkie. Wyjątkiem są zmiany, których nie zrobił człowiek (`maszyny`:
  // zegar w narzędziu, połączenie): tam cofnięcie ustępuje tylko w miejscu, po którym pisała maszyna, a reszta gestu wraca.
  // Najstarsze kroki odchodzą, gdy jest ich za dużo albo gdy razem ważą za dużo: narzędzie z obrazami w stanie zajęłoby inaczej całą
  // pamięć przeglądarki. Ostatni krok zostaje zawsze.
  const KROKOW = 400, WAGA_KROKOW = 24e6, wagi = new WeakMap();
  function waga(l) { let w = wagi.get(l); if (w === undefined) wagi.set(l, w = JSON.stringify(l).length); return w; }
  function dokument(z) {
    let stan = z && z.stan !== undefined ? z.stan : null, kroki = ((z && z.kroki) || []).slice(), cofniete = ((z && z.cofniete) || []).slice(), nr = (z && z.nr) || 0, przed = null;
    const krokInfo = (k) => ({ nr: k.nr, nazwa: k.nazwa, kto: k.kto, kiedy: k.kiedy });
    // cudza zmiana wchodzi pod cofnięte kroki: ponowienie dalej działa, chyba że ruszyła to samo miejsce
    function podCofniete(l) {
      const n = [];
      for (let i = cofniete.length - 1; i >= 0; i--) {
        const a = przenies(cofniete[i].latka, l, 'po'), b = przenies(l, cofniete[i].latka, 'przed');
        if (a.sporne.length || b.sporne.length) break;
        n.unshift({ ...cofniete[i], latka: a.latka }); l = b.latka;
      }
      cofniete = n;
    }
    function zmien({ nowy, latka, nazwa = '', kto = 'ja', kiedy = 0, ciag = null }) {
      const l = latka || roznica(stan, nowy);
      if (!l.length) return null;
      const stary = stan; stan = zastosuj(stan, l);
      const imie = (x, zapas) => (typeof nazwa === 'function' ? nazwa(x) : nazwa || zapas); // nazwa może być funkcją łatki: krok po długim geście nazywa cały gest
      const o = kroki[kroki.length - 1];
      if (ciag !== null && o && przed && przed.nr === o.nr && o.ciag === ciag && o.kto === kto) { // dalej ten sam gest
        if (cofniete.length) podCofniete(l); // cudze cofnięte kroki czekają na ponowienie także w trakcie gestu
        const razem = roznica(przed.stan, stan);
        if (razem.length) kroki[kroki.length - 1] = { ...o, latka: razem, kiedy, nazwa: imie(razem, o.nazwa) }; else { kroki.pop(); przed = null; } // gest wrócił tam, skąd wyszedł
      } else {
        if (cofniete.length) { if (cofniete.some((c) => c.kto === kto)) cofniete = []; else podCofniete(l); }
        kroki.push({ nr: ++nr, nazwa: imie(l, ''), kto, kiedy, latka: l, ciag }); przed = { nr, stan: stary };
        let od = kroki.length - 1, r = 0; // wagę liczymy raz na krok, gdy zaczyna się następny
        while (od > 0 && kroki.length - od < KROKOW && (r += waga(kroki[od - 1].latka)) <= WAGA_KROKOW) od--;
        if (od > 0) kroki = kroki.slice(od);
      }
      return { latka: l, krok: kroki.length ? krokInfo(kroki[kroki.length - 1]) : null };
    }
    function cofnij({ nr: ktory, kto, razem = false, maszyny = [] } = {}) {
      let k = -1;
      for (let i = kroki.length - 1; i >= 0; i--) if (ktory !== undefined ? kroki[i].nr === ktory : kto === undefined || kroki[i].kto === kto) { k = i; break; }
      if (k < 0) return null;
      let krok = kroki[k]; const wyszlo = [];
      for (;;) {
        k = kroki.indexOf(krok);
        let inv = odwroc(krok.latka).map((o, n) => ({ ...o, n })), zle = null; const dalej = []; let stoi = null;
        for (const j of kroki.slice(k + 1)) {
          const a = przenies(j.latka, inv, 'po'), b = przenies(inv, j.latka, 'przed');
          if (a.sporne.length || b.sporne.length) { stoi = j; zle = new Set(b.sporne.map((o) => o.n)); break; }
          dalej.push({ ...j, latka: a.latka }); inv = b.latka;
        }
        if (stoi) {
          if (maszyny.includes(stoi.kto) && zle.size && zle.size < krok.latka.length) { // krok dzieli się: po czym pisała maszyna, zostaje
            const zostaje = krok.latka.filter((_, n) => zle.has(n)), wraca = przenies(krok.latka.filter((_, n) => !zle.has(n)), zostaje);
            if (!wraca.sporne.length) { const czesc = { ...krok, latka: wraca.latka }; kroki.splice(k, 1, { ...krok, nr: ++nr, kto: stoi.kto, latka: zostaje }, czesc); krok = czesc; continue; }
          }
          if (!razem) return { spor: krokInfo(stoi), krok: krokInfo(krok) };
          const w = cofnij({ nr: stoi.nr, razem: true, maszyny }); wyszlo.push(...w.latki); continue;
        }
        inv = inv.map(({ n, ...o }) => o); kroki = [...kroki.slice(0, k), ...dalej]; stan = zastosuj(stan, inv); przed = null;
        cofniete.push({ ...krok, latka: odwroc(inv) }); wyszlo.push(inv);
        return { krok: krokInfo(krok), latki: wyszlo };
      }
    }
    function ponow() {
      const c = cofniete.pop();
      if (!c) return null;
      stan = zastosuj(stan, c.latka); kroki.push(c); przed = null;
      return { krok: krokInfo(c), latki: [c.latka] };
    }
    // cudza wersja całości, wyrosła ze stanu `baza` (albo gotowa łatka na nim): wchodzi tylko to, co ona naprawdę zmieniła; gdzie oboje, zostaje moje
    function przyjmij({ baza, nowy, latka, ...o }) {
      const p = przenies(latka || roznica(baza, nowy), roznica(baza, stan));
      return { sporne: p.sporne, zmiana: p.latka.length ? zmien({ ...o, latka: p.latka }) : null };
    }
    return { zmien, cofnij, ponow, przyjmij,
      get stan() { return stan; }, get kroki() { return kroki.map(krokInfo); }, get cofniete() { return cofniete.map(krokInfo); },
      zapis: () => ({ v: 1, stan, nr, kroki, cofniete }) };
  }

  return { rowne, roznica, zastosuj, odwroc, przenies, przez, adres, znajdz, dokument };
}

export const { rowne, roznica, zastosuj, odwroc, przenies, przez, adres, znajdz, dokument } = silnikPracy();
