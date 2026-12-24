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
  // pary (i, j) elementów, które są tym samym elementem w obu listach, rosnąco w obu; początek i koniec, gdzie leżą te same obiekty, są pominięte
  function pary(a, b) {
    let p = 0, ka = a.length, kb = b.length; const w = [], ogon = [];
    // ten sam obiekt to ta sama rzecz: przy jednej zmianie w długiej liście prawie wszystko odpada tutaj, zanim ktokolwiek spyta o id
    while (p < ka && p < kb && a[p] === b[p]) p++;
    while (ka > p && kb > p && a[ka - 1] === b[kb - 1]) { ka--; kb--; }
    const od = p, koniec = [ka, kb], ia = a.slice(od, ka).map(kluczEl), ib = b.slice(od, kb).map(kluczEl);
    const zId = ia.length && ib.length && !ia.includes(null) && !ib.includes(null) && new Set(ia).size === ia.length && new Set(ib).size === ib.length;
    const te = zId ? (i, j) => ia[i - od] === ib[j - od] : (i, j) => rowne(a[i], b[j]);
    while (p < ka && p < kb && te(p, p)) { w.push([p, p]); p++; }
    while (ka > p && kb > p && te(ka - 1, kb - 1)) { ka--; kb--; ogon.push([ka, kb]); }
    ogon.reverse();
    const n = ka - p, m = kb - p;
    if (n && m && n * m <= 60000) { // najdłuższy wspólny ciąg w środku; większy środek idzie jednym cięciem
      const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = te(p + i, p + j) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
      for (let i = 0, j = 0; i < n && j < m;) if (te(p + i, p + j)) { w.push([p + i, p + j]); i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++;
    }
    return { od, pary: [...w, ...ogon, koniec] };
  }
  function roznicaList(a, b, s, l) {
    const te = pary(a, b); let i = te.od, j = te.od;
    for (const [pi, pj] of te.pary) {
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
  // Wiele kluczy jednej grupy naraz (wklejony obszar mapy, wypełnienie, mapa rosnąca o tysiące kolumn): to samo co pętla niżej klucz po kluczu, tylko że
  // kolejność kluczy trzyma lista, a grupa jest przepisywana raz, nie przy każdym nowym kluczu. Przedtem 2000 nowych kolumn w mapie z 36 tys. trwało 23 s
  // w pokoju i w każdej otwartej przeglądarce (Fable, 24 XII 2026). Grupa z kluczami-liczbami zostaje przy starej drodze: tam kolejność ustawia sam język.
  const HURT = 16, LICZBA = /^(0|[1-9]\d{0,9})$/;
  function wieleKluczy(x, wg) {
    const klucze = Object.keys(x); if (klucze.some((k) => LICZBA.test(k) || k === '__proto__')) return null;
    for (const k of wg.keys()) if (typeof k !== 'string' || LICZBA.test(k) || k === '__proto__') return null;
    return (glebiej, g) => {
      const w = new Map(), nast = new Map(), poprz = new Map(); let pierwszy = null, ostatni = null;
      const naKoniec = (k) => { poprz.set(k, ostatni); nast.set(k, null); if (ostatni === null) pierwszy = k; else nast.set(ostatni, k); ostatni = k; };
      for (const k of klucze) { w.set(k, x[k]); naKoniec(k); }
      for (const [k, lk] of wg) {
        const cel = lk.find((o) => o.s.length === g + 1 && !ciecie(o));
        if (!cel) { if (!ma(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); const v = glebiej(k, lk); if (w.has(k)) w.set(k, v); else { w.set(k, v); naKoniec(k); } }
        else if (!ma(cel, 'j')) { if (w.has(k)) { const a = poprz.get(k), b = nast.get(k); if (a === null) pierwszy = b; else nast.set(a, b); if (b === null) ostatni = a; else poprz.set(b, a); w.delete(k); nast.delete(k); poprz.delete(k); } }
        else if (w.has(k)) w.set(k, cel.j);
        else {
          const po = cel.po, zaCzym = po !== undefined && (po === null || w.has(po)); w.set(k, cel.j);
          if (!zaCzym) naKoniec(k);
          else if (po === null) { poprz.set(k, null); nast.set(k, pierwszy); if (pierwszy === null) ostatni = k; else poprz.set(pierwszy, k); pierwszy = k; }
          else { const b = nast.get(po); nast.set(po, k); poprz.set(k, po); nast.set(k, b); if (b === null) ostatni = k; else poprz.set(b, k); }
        }
      }
      const y = {}; for (let k = pierwszy; k !== null; k = nast.get(k)) y[k] = w.get(k); return y;
    };
  }
  function zastosuj(x, l, g = 0) {
    if (!l.length) return x;
    const calosc = l.find((o) => o.s.length === g && !ciecie(o));
    if (calosc) return calosc.j;
    if (!lista(x) && !obiekt(x)) throw new Error('łatka nie pasuje: brak miejsca ' + l[0].s.slice(0, g + 1).join('.'));
    let y = lista(x) ? x.slice() : { ...x };
    const wg = new Map();
    for (const o of l) if (o.s.length > g) { const k = o.s[g]; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(o); }
    const hurt = !lista(x) && wg.size >= HURT && wieleKluczy(x, wg);
    if (hurt) y = hurt((k, lk) => zastosuj(x[k], lk, g + 1), g);
    else for (const [k, lk] of wg) {
      const cel = lk.find((o) => o.s.length === g + 1 && !ciecie(o));
      if (!cel) { if (!ma(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); y[k] = zastosuj(x[k], lk, g + 1); }
      else if (!ma(cel, 'j')) delete y[k];
      else if (lista(y)) y[Math.min(k, y.length)] = cel.j; /* poza końcem listy nie ma dziur: rzecz staje na końcu */ else y = wstawKlucz(y, k, cel.j, cel.po);
    }
    // od końca listy; w tym samym miejscu wstawione stoi przed usuniętym, a dwa wstawienia zostają w swojej kolejności
    const c = l.filter((q) => q.s.length === g && ciecie(q));
    for (const o of c.slice().sort((p, q) => q.i - p.i || !!q.u.length - !!p.u.length || c.indexOf(q) - c.indexOf(p))) y.splice(o.i, o.u.length, ...o.w);
    return y;
  }

  // --- szkic ---------------------------------------------------------------------------------------------------------
  // Funkcja narzędzia zmienia stan wprost, a kopię dostaje tylko to, czego dotknęła, razem z drogą do tego; reszta zostaje tym samym obiektem.
  // Znaczy to samo co pełna kopia (test puszcza te same losowe funkcje na jednym i drugim), tylko że mapa z dziesięcioma tysiącami rzeczy nie jest
  // kopiowana i porównywana od nowa przy każdym ruchu myszy. Stan musi być zamrożony: po tym poznajemy dawne części od zrobionych przed chwilą.
  function szkic(stan, f) {
    const zapisy = new WeakMap(), gotowe = new Map(), rzecz = (x) => x !== null && typeof x === 'object';
    const teraz = (r) => r.k || r.o, kopiuj = (r) => r.k || (r.k = lista(r.o) ? r.o.slice() : { ...r.o });
    const ruszone = (r) => { for (let q = r; q && !q.zm; q = q.nad) { q.zm = true; kopiuj(q); } };
    const z = (cel) => cel[0] || cel.r;
    const pulapki = {
      get(cel, k) {
        const r = z(cel), s = teraz(r), v = s[k];
        if (typeof k === 'symbol' || !rzecz(v) || !ma(s, k) || zapisy.has(v) || !Object.isFrozen(v)) return v;
        return (kopiuj(r)[k] = nowy(v, r)); // leży w kopii: przeniesiony gdzie indziej, niesie swoje zmiany ze sobą
      },
      set(cel, k, v) { const r = z(cel), s = teraz(r); if (!ma(s, k) || !Object.is(s[k], v)) { ruszone(r); r.k[k] = v; } return true; },
      deleteProperty(cel, k) { const r = z(cel); if (ma(teraz(r), k)) { ruszone(r); delete r.k[k]; } return true; },
      defineProperty: (cel, k, d) => ('value' in d ? pulapki.set(cel, k, d.value) : false),
      has: (cel, k) => k in teraz(z(cel)), ownKeys: (cel) => Reflect.ownKeys(teraz(z(cel))),
      getOwnPropertyDescriptor(cel, k) { const s = teraz(z(cel)), d = Reflect.getOwnPropertyDescriptor(s, k); return d && { value: pulapki.get(cel, k), writable: true, enumerable: d.enumerable, configurable: !(lista(s) && k === 'length') }; },
    };
    function nowy(o, nad) { const r = { o, k: null, zm: false, nad }, p = new Proxy(lista(o) ? [r] : { r }, pulapki); zapisy.set(p, r); return p; }
    function skoncz(v) {
      if (!rzecz(v)) return v;
      const r = zapisy.get(v), klucz = r || v;
      if (gotowe.has(klucz)) return gotowe.get(klucz);
      if (r ? !r.k : Object.isFrozen(v)) return r ? r.o : v;
      const x = r ? r.k : v; let inne = !r || r.zm; gotowe.set(klucz, x);
      const po = (k) => { const e = x[k]; if (!rzecz(e) || (r && e === r.o[k])) return; const y = skoncz(e); if (y !== e) x[k] = y; if (r && y !== r.o[k]) inne = true; };
      if (lista(x)) for (let i = 0; i < x.length; i++) po(i); else for (const k of Object.keys(x)) po(k);
      if (!inne) gotowe.set(klucz, r.o);
      return inne ? x : r.o;
    }
    if (!rzecz(stan)) return { nowy: stan, oddane: f(stan), ten: false };
    const korzen = nowy(stan, null), oddane = f(korzen);
    return { nowy: skoncz(korzen), oddane: zapisy.has(oddane) ? undefined : skoncz(oddane), ten: oddane === korzen };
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
  // Przestawienie rzeczy na liście to dwa cięcia: stąd i tam. Albo wchodzą oba, albo żadne; samo „tam” postawiłoby rzecz drugi raz. Oddaje te cięcia
  // z x, których rzecz ruszyła też druga strona i to inaczej: oboje ją przestawili albo jedno przestawiło, a drugie zabrało.
  const kluczW = (e) => kluczEl(e) || (e === null || typeof e !== 'object' ? typeof e + '=' + e : null);
  function przestawiane(l) { // lista -> co z niej wzięto i czy stanęło gdzie indziej: klucz -> [cięcia, które go biorą; cięcia, które go stawiają]
    const w = new Map();
    for (const c of l) if (ciecie(c)) { const k = JSON.stringify(c.s); if (!w.has(k)) w.set(k, new Map()); const m = w.get(k); [c.u, c.w].forEach((q, n) => q.forEach((e) => { const id = kluczW(e); if (id) { if (!m.has(id)) m.set(id, [[], []]); m.get(id)[n].push(c); } })); }
    return w;
  }
  const toSamo = (m, c) => m.i === c.i && taSama(m.s, c.s) && rowne(m.u, c.u) && rowne(m.w, c.w) && (c.u.length || c.w.every(kluczEl)); // ta sama rzecz z tym samym id to jedna rzecz
  function zderzone(x, y, zle) {
    const X = przestawiane(x), Y = przestawiane(y);
    for (const [k, mx] of X) for (const [id, [bx, wx]] of mx) {
      const jego = Y.get(k) && Y.get(k).get(id); if (!bx.length || !jego || !jego[0].length || !(wx.length || jego[1].length)) continue;
      if (id.includes('=') && !(wx.length && jego[1].length)) continue; // rzecz bez id: ta sama wartość to jeszcze nie ta sama rzecz
      if (bx.length !== jego[0].length || wx.length !== jego[1].length || ![...bx, ...wx].every((c) => [...jego[0], ...jego[1]].some((m) => toSamo(m, c)))) [...bx, ...wx].forEach((c) => zle.add(c));
    }
    for (let bylo = -1; bylo !== zle.size;) { bylo = zle.size; for (const mx of X.values()) for (const [b, w] of mx.values()) if (b.length && w.length && [...b, ...w].some((c) => zle.has(c))) [...b, ...w].forEach((c) => zle.add(c)); }
  }
  // rowno: oboje wstawili w to samo miejsce; 'po' stawia moje za jego, 'przed' przed jego (kto liczy obie strony, daje im różne słowo)
  function przenies(x, y, rowno = 'po') {
    const gotowe = [], zle = new Set();
    petla: for (const c of x) {
      let i = c.i;
      for (const m of y) {
        if (ciecie(m) && ciecie(c) && taSama(m.s, c.s)) {
          if (toSamo(m, c)) continue petla; // to samo zrobili oboje
          const km = m.i + m.u.length, kc = c.i + c.u.length;
          if (m.i === c.i && !m.u.length && !c.u.length) { if (rowno === 'po') i += m.w.length; }
          else if (km <= c.i) i += m.w.length - m.u.length;
          else if (kc > m.i) { zle.add(c); continue petla; }
        } else if (ciecie(m)) {
          if (!ciecie(c) && poczatek(c.s, m.s)) { zle.add(c); continue petla; }         // on podmienia całość, w której ja ciąłem
          if (ciecie(c) && c.s.length < m.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { zle.add(c); continue petla; } }
        } else if (ciecie(c)) {
          if (poczatek(m.s, c.s)) { zle.add(c); continue petla; }                       // ja podmieniłem całą listę
          if (m.s.length > c.s.length && poczatek(c.s, m.s)) { const k = m.s[c.s.length]; if (k >= c.i && k < c.i + c.u.length) { zle.add(c); continue petla; } }
        } else if (poczatek(m.s, c.s) || poczatek(c.s, m.s)) {
          if (taSama(m.s, c.s) && ma(m, 'j') === ma(c, 'j') && rowne(m.j, c.j)) continue petla;
          zle.add(c); continue petla;
        }
      }
      const s = przez(c.s, y.filter(ciecie));
      if (!s) { zle.add(c); continue; }
      gotowe.push([c, ciecie(c) ? { ...c, s, i } : { ...c, s }]);
    }
    zderzone(x, y, zle);
    return { latka: gotowe.filter(([c]) => !zle.has(c)).map(([, o]) => o), sporne: x.filter((c) => zle.has(c)) };
  }

  // x wygrywa z y: ta sama zmiana zapisana na stanie po y (sy), także tam, gdzie y pisało po tym samym miejscu. Tak ręka wygrywa z maszyną:
  // cofnięcie zabiera drzewo, które od posadzenia urosło, a liczba wraca, choć zegar ją ruszył. Ginie tylko to, czego już nie ma.
  const wez = (x, s) => s.reduce((v, k) => (v !== null && typeof v === 'object' && ma(v, k) ? v[k] : undefined), x);
  // gdzie stoi teraz miejsce ze stanu sprzed y: cięcia przesuwają numery, a rzecz z własnym id, którą y przestawiło, poznajemy po nim. null: nie ma go
  function terazJest(s, y, sy) {
    const w = [];
    for (let g = 0; g < s.length; g++) {
      let k = s[g];
      if (typeof k === 'number') {
        const dotad = s.slice(0, g); let n = k;
        for (const m of y) {
          if (!ciecie(m) || !taSama(m.s, dotad)) continue;
          if (k >= m.i + m.u.length) n += m.w.length - m.u.length;
          else if (k >= m.i) { const id = kluczEl(m.u[k - m.i]), L = wez(sy, w); n = id && lista(L) ? L.findIndex((e) => kluczEl(e) === id) : -1; break; }
        }
        if (n < 0) return null;
        k = n;
      }
      w.push(k);
    }
    return w;
  }
  function przemoz(x, y, sy) {
    const r = [], listy = new Map();
    for (const c of x) {
      const s = terazJest(c.s, y, sy); if (!s) continue;
      if (ciecie(c)) { const k = JSON.stringify(c.s); if (!listy.has(k)) listy.set(k, [s, []]); listy.get(k)[1].push(c); continue; }
      if (!s.length) { if (!rowne(sy, c.j)) r.push({ s, b: sy, j: c.j }); continue; }
      const nad = wez(sy, s.slice(0, -1)), k = s[s.length - 1]; if (lista(nad) ? !(k < nad.length) : !obiekt(nad)) continue;
      const jest = ma(nad, k); if (ma(c, 'j') ? jest && rowne(nad[k], c.j) : !jest) continue;
      const o = { s }; if (jest) o.b = nad[k]; if (ma(c, 'j')) o.j = c.j; if (ma(c, 'po')) o.po = c.po; r.push(o);
    }
    for (const [s, moje] of listy.values()) przemozListe(moje, s, y, sy, r);
    return r;
  }
  // Wszystkie cięcia jednej listy razem, bo przestawienie rzeczy to dwa cięcia. Rzecz z id stoi na końcu raz i z dzisiejszą treścią; przestawiana,
  // której już nie ma, nie wraca; dokładana, która już stoi, nie staje drugi raz.
  function przemozListe(moje, s, y, sy, r) {
    const L = wez(sy, s), stara = moje[0].s; if (!lista(L)) return;
    const usun = new Set(), wst = [], brane = new Set(), skad = new Map(), podmiana = y.some((m) => !ciecie(m) && poczatek(m.s, stara));
    for (const c of moje) {
      c.u.forEach((e, n) => {
        const id = kluczEl(e); if (id) brane.add(id);
        const m = podmiana ? null : terazJest([...stara, c.i + n], y, sy), i = podmiana ? L.findIndex((q, j) => !usun.has(j) && (id ? id === kluczEl(q) : rowne(e, q))) : m ? m[m.length - 1] : -1;
        if (i >= 0 && i < L.length) { usun.add(i); if (id) skad.set(id, [e, L[i]]); }
      });
      let g = c.i;
      if (!podmiana) for (const m of y) {
        if (!ciecie(m) || !taSama(m.s, stara)) continue;
        const km = m.i + m.u.length;
        if (km <= c.i && (m.u.length || c.u.length || m.i < c.i)) g += m.w.length - m.u.length; else if (m.i < c.i && c.i < km) g += m.i - c.i;
      }
      if (c.w.length) wst.push([Math.max(0, Math.min(g, L.length)), c.w]);
    }
    const stoi = new Set(L.filter((_, i) => !usun.has(i)).map(kluczEl).filter(Boolean)), wchodzi = new Map();
    wst.sort((p, q) => p[0] - q[0]).forEach(([g, w]) => {
      if (!wchodzi.has(g)) wchodzi.set(g, []);
      for (const e of w) {
        const id = kluczEl(e), d = id && skad.get(id);
        if (id && (stoi.has(id) || (brane.has(id) && !d))) continue;
        if (id) stoi.add(id);
        wchodzi.get(g).push(d ? zastosuj(d[1], przemoz(roznica(d[0], e), roznica(d[0], d[1]), d[1])) : e);
      }
    });
    // Łatka powstaje wprost z tego, co wyszło i co weszło, a nie z porównania obu list: przestawione „a” ma zostać przestawieniem „a”, bo inaczej
    // wyglądałoby na ruszenie rzeczy, której nikt nie ruszył. Co wraca na swoje miejsce, zostaje na nim ze zmianą w środku.
    for (const [g, w] of wchodzi) {
      const zostaje = (e, od, co) => { for (let i = od; usun.has(i); i += co) if (kluczEl(e) ? kluczEl(e) === kluczEl(L[i]) : rowne(e, L[i])) { usun.delete(i); roznica(L[i], e, [...s, i], r); return true; } return false; };
      while (w.length && zostaje(w[0], g - 1, -1)) w.shift();
      while (w.length && zostaje(w[w.length - 1], g, 1)) w.pop();
      if (w.length) r.push({ s, i: g, u: [], w });
    }
    for (let i = 0; i < L.length; i++) if (usun.has(i)) { const od = i; while (usun.has(i + 1) && !(wchodzi.get(i + 1) || []).length) i++; r.push({ s, i: od, u: L.slice(od, i + 1), w: [] }); }
  }

  // --- adres części, który przeżywa przesunięcia: element z własnym id nazywa się #id, nie numerem (chyba że ktoś skopiował go razem z id) ---
  function adres(stan, s) {
    const w = []; let x = stan;
    for (const k of s) { const e = x == null ? undefined : x[k]; w.push(lista(x) && kluczEl(e) && x.filter((q) => kluczEl(q) === kluczEl(e)).length === 1 ? '#' + e.id : k); x = e; }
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
  // cofniete: stos; łatka wierzchu wychodzi ze stanu `cofBaza`, a każdego niższego ze stanu po ponowieniu tych nad nim.
  // Cofnięcie kroku ze środka wyjmuje go z łańcucha, a późniejsze przepisuje. Gdy późniejszy krok człowieka albo agenta stoi na tym samym
  // miejscu, nie zgadujemy: oddajemy, kto na nim stoi, a `razem` cofa je wszystkie.
  //
  // Maszyna (zegar w narzędziu, wartość, która idzie za inną) nie robi kroków. Jej zmiany leżą między krokami jako warstwa { m: 1, latka },
  // której nikt nie widzi ani nie cofa. Z tego wynika reszta: jedno pociągnięcie jest jednym krokiem, choć zegar tykał w jego trakcie; tyknięcie
  // nigdy nie kasuje tego, co czeka na ponowienie; ręka wygrywa z maszyną w każdym miejscu (przemoz). Do 22 XII maszyna stała na tym samym
  // stosie co ręka i atak drugiej linii pokazał, co to znaczy: Ctrl+Z trafiał w tyknięcie, a powrót do dawnej chwili kasował pracę.
  // Kroki odchodzą, gdy jest ich za dużo albo gdy razem ważą za dużo: narzędzie z obrazami w stanie zajęłoby inaczej całą pamięć przeglądarki.
  // Ostatni krok zostaje zawsze. Gdy ważą za dużo, odchodzą najstarsze; gdy jest ich za dużo, odchodzi najstarszy krok tego, kto ma ich najwięcej,
  // więc nikt, kto robi dużo, nie zabierze drugiemu cofania jego własnej budowy (zmierzył to Fable, 23 XII: 320 ruchów agenta zostawiało
  // właściciela bez Ctrl+Z).
  // Praca wspólna (public/praca-wspolna.mjs): te same ruchy puszczone po kolei w domu i w każdej przeglądarce muszą dać te same kroki, więc nic
  // tutaj nie zależy od zegara, od pamięci podręcznej ani od tego, czy dokument był w tym czasie wczytany od nowa. Granice kroków niesie zapis.
  const KROKOW = 400, WAGA_KROKOW = 24e6, wagi = new WeakMap();
  function waga(l) { let w = wagi.get(l); if (w === undefined) wagi.set(l, w = JSON.stringify(l).length); return w; }
  function dokument(z) {
    let stan = z && z.stan !== undefined ? z.stan : null, kroki = ((z && z.kroki) || []).slice(), cofniete = ((z && z.cofniete) || []).slice(), nr = (z && z.nr) || 0, przed = null, cofBaza = stan; const odeszly = new Set(); // numery kroków, które odeszły z listy, a nie zostały cofnięte
    const granice = (z && z.granice) || null, KR = (granice && granice.krokow) || KROKOW, WG = (granice && granice.waga) || WAGA_KROKOW;
    const krokInfo = (k) => ({ nr: k.nr, nazwa: k.nazwa, kto: k.kto, kiedy: k.kiedy, ...(k.i ? { i: k.i } : {}), ...(k.cof ? { cof: k.cof } : {}) }), wierzch = () => kroki[kroki.length - 1];
    // warstwa maszyny na wierzchu, od stanu `pod` do dzisiejszego. Między dwoma krokami jest najwyżej jedna; pod pierwszym żadna, bo to już początek
    // byl: kroki ludzi, które leżą w tej warstwie, bo odeszły z listy (ustap). Zegar ustępuje cofnięciu, a cudza robota nie: o nią trzeba zapytać.
    function warstwa(l, pod, byl = null) {
      const o = wierzch(); if (!o) return;
      if (!o.m) { if (l.length) kroki.push({ m: 1, latka: l, ...(byl ? { byl } : {}) }); return; }
      const n = roznica(zastosuj(pod, odwroc(o.latka)), stan), b = [...(o.byl || []), ...(byl || [])]; kroki.pop(); if (n.length) kroki.push({ m: 1, latka: n, ...(b.length ? { byl: b } : {}) });
    }
    // Czyj krok, którego nie ma już na liście, stoi na tym samym miejscu co cofnięcie. Numery z list pomijamy: lepiej zapytać raz za dużo.
    function odeszlyNa(j, sporne) {
      const bez = (s) => s.filter((k) => typeof k !== 'number'), styk = (a, b) => { const x = bez(a), y = bez(b); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return false; return true; };
      return (j.byl || []).filter((k) => !k.s || sporne.some((c) => k.s.some((s) => styk(s, c.s)))).pop() || null;
    }
    function maszyna(l) {
      const pod = stan; stan = zastosuj(stan, l); warstwa(l, pod);
      const w = wierzch(), g = kroki[kroki.length - 2]; if (!w || !w.m || !g || g.m || g.obok) return;
      if (!przed || przed.nr !== g.nr) przed = { nr: g.nr, stan: zastosuj(zastosuj(stan, odwroc(w.latka)), odwroc(g.latka)) };
      if (!roznica(przed.stan, stan).length) { kroki.length -= 2; przed = null; } // maszyna oddała wszystko, co ruszył gest
    }
    // Dwie zmiany jedna po drugiej, p (P do Q) i x (Q do R), zapisane w odwrotnej kolejności: x na P, a p po nim. null: stoją na tym samym miejscu.
    function zamien(p, x, P, R) {
      const a = przenies(x, odwroc(p)); if (a.sporne.length) return null;
      const Px = zastosuj(P, a.latka);
      for (const rowno of ['po', 'przed']) { const b = przenies(p, a.latka, rowno); if (b.sporne.length) return null; if (rowne(zastosuj(Px, b.latka), R)) return { x: a.latka, p: b.latka }; }
      return null;
    }
    // Gest, w którego trakcie ktoś inny zrobił swój krok, dalej jest jednym krokiem: to, co doszło z ręki, wchodzi do niego pod cudzymi. Dwie osoby,
    // które ciągną naraz, zostawiają dwa kroki, a nie sto na zmianę. Gdy stanęły na tym samym miejscu, dalszy ciąg gestu jest nowym krokiem.
    function doGestu(n, l, kiedy, imie) {
      const R = zastosuj(stan, l), nad = []; let x = l, Q = stan, po = R;
      for (let j = kroki.length - 1; j > n; j--) {
        const q = kroki[j], P = zastosuj(Q, odwroc(q.latka));
        if (q.m) { x = przemoz(x, odwroc(q.latka), P); const Px = zastosuj(P, x); nad.unshift({ ...q, latka: roznica(Px, po) }); po = Px; } // maszyna ustępuje ręce
        else { const z = zamien(q.latka, x, P, po); if (!z) return null; nad.unshift({ ...q, latka: z.p }); x = z.x; po = zastosuj(P, x); }
        Q = P;
      }
      const g = kroki[n], start = zastosuj(Q, odwroc(g.latka)), razem = roznica(start, po);
      kroki = kroki.slice(0, n); stan = razem.length ? po : start; przed = null;
      if (razem.length) kroki.push({ ...g, latka: razem, kiedy, nazwa: imie(razem, g.nazwa) });
      for (const q of nad) if (q.m) { const pod = stan; stan = zastosuj(stan, q.latka); warstwa(q.latka, pod, q.byl); } else { stan = zastosuj(stan, q.latka); kroki.push(q); }
      stan = R; return { krok: kroki.find((q) => q.nr === g.nr) || null };
    }
    // Cofnięte kroki czekają na stanie `cofBaza`; dopiero ponowienie (albo zapis) przepisuje je na dzisiejszy. Ponowienie wygrywa z tym, co
    // zmieniło się przez ten czas, więc zegar może tykać godzinami i niczego nie zabierze.
    function podniesCofniete() {
      let l = cofniete.length && cofBaza !== stan ? roznica(cofBaza, stan) : [], a = cofBaza, b = stan; cofBaza = stan;
      if (!l.length) return;
      const n = [];
      for (let i = cofniete.length - 1; i >= 0; i--) {
        const c = cofniete[i], x = przemoz(c.latka, l, b); if (x.length || c.obok || !c.latka.length) n.unshift({ ...c, latka: x });
        const a2 = zastosuj(a, c.latka), b2 = zastosuj(b, x); l = roznica(a2, b2); a = a2; b = b2;
      }
      cofniete = n;
    }
    // Krok ze środka, który odchodzi, przestaje być krokiem, a to, co zmienił, zostaje pod następnymi jako warstwa maszyny. Od góry w dół, jednym przejściem.
    function ustap(ile) {
      const zywe = kroki.filter((k) => !k.m), licz = new Map(), ofiary = new Set(); for (const k of zywe) licz.set(k.kto, (licz.get(k.kto) || 0) + 1);
      for (let n = 0; n < ile; n++) { const naj = Math.max(...licz.values()), k = zywe.find((x) => !ofiary.has(x) && licz.get(x.kto) === naj); ofiary.add(k); licz.set(k.kto, naj - 1); }
      const zDolu = zywe.slice(0, ile).every((k) => ofiary.has(k)); if (!zDolu && ile <= KR / 10) return; // ze środka po kilkadziesiąt naraz, bo to przejście przez całą listę
      for (const k of ofiary) odeszly.add(k.nr); if (zDolu) { kroki = kroki.slice(kroki.indexOf(zywe[ile])); return; }
      const nowe = []; let s = stan, i = kroki.length - 1;
      while (i >= 0) {
        const k = kroki[i], po = s, byl = []; let n = 0;
        if (!k.m && !ofiary.has(k)) { s = zastosuj(s, odwroc(k.latka)); nowe.push(k); i--; continue; }
        for (; i >= 0 && (kroki[i].m || ofiary.has(kroki[i])); i--, n++) { const q = kroki[i]; s = zastosuj(s, odwroc(q.latka)); byl.unshift(...(q.m ? q.byl || [] : [{ ...krokInfo(q), ...(q.latka.length <= 12 ? { s: q.latka.map((c) => c.s) } : {}) }])); }
        const l = n === 1 ? k.latka : roznica(s, po); if (l.length) nowe.push({ m: 1, latka: l, ...(byl.length ? { byl } : {}) });
      }
      let zost = 200; for (const k of nowe) if (k.byl) { k.byl = zost > 0 ? k.byl.slice(-zost) : []; zost -= k.byl.length; if (!k.byl.length) delete k.byl; } // pamiętamy najnowsze: lista tych, którzy odeszli, też ma koniec
      kroki = nowe.reverse(); while (kroki.length && kroki[0].m) kroki.shift(); // co leży pod pierwszym krokiem, jest początkiem
    }
    // samo: zmiana maszyny. po: przyszła po geście, bez ręki (rozpęd, wynik liczony w tle); należy do niego, a gdy jego krok jest już cofnięty
    // albo leży pod cudzym, jest tylko echem i nie robi nowego. obok: to, co krok niesie poza stanem (połączenie), do oddania przy cofnięciu.
    // skad: czyja to wersja, gdy krok przyszedł z zewnątrz (strona Jaskini poznaje po tym ten sam krok w dwóch kartach)
    // i: imię kroku nadane przez tego, kto go zrobił; numer dostaje dopiero tam, gdzie układa się kolejność
    function zmien({ nowy, latka, nazwa = '', kto = 'ja', kiedy = 0, ciag = null, po = false, samo = false, obok = null, skad = null, i = null }) {
      const l = latka || roznica(stan, nowy);
      if (!l.length && !obok) return null;
      if (samo) { maszyna(l); return { latka: l, krok: null }; }
      const w = wierzch() && wierzch().m ? wierzch() : null, o = kroki[kroki.length - (w ? 2 : 1)], ten = (k) => !k.m && k.ciag === ciag && k.kto === kto;
      const dalej = ciag !== null && !!o && ten(o) && !obok && !o.obok;
      if (po && !dalej && ciag !== null && (cofniete.some(ten) || kroki.some(ten))) { maszyna(l); return { latka: l, krok: null }; }
      const imie = (x, zapas) => (typeof nazwa === 'function' ? nazwa(x) : nazwa || zapas); // nazwa może być funkcją łatki: krok po długim geście nazywa cały gest
      if (!dalej && ciag !== null && !obok && l.length) { // mój gest leży głębiej, bo w jego trakcie ktoś inny coś zrobił
        let n = kroki.length - 1; for (let ile = 0; n >= 0 && ile < 60 && !ten(kroki[n]); n--) ile++;
        const g = n >= 0 && ten(kroki[n]) && !kroki[n].obok ? doGestu(n, l, kiedy, imie) : null; if (g) return { latka: l, krok: g.krok && krokInfo(g.krok) };
      }
      const stary = stan; let wrocil = false; stan = zastosuj(stan, l);
      if (dalej) { // dalej ten sam gest. `bez`: praca bez tego, co w jego trakcie napisała maszyna, chyba że ręka właśnie po tym przeszła
        if (!przed || przed.nr !== o.nr) przed = { nr: o.nr, stan: zastosuj(w ? zastosuj(stary, odwroc(w.latka)) : stary, odwroc(o.latka)) }; // cofnięcie obok albo druga karta przerwały nam w środku
        const bez = w ? zastosuj(stan, przenies(odwroc(w.latka), l, 'przed').latka) : stan, razem = roznica(przed.stan, bez);
        kroki.length -= w ? 2 : 1;
        if (razem.length) kroki.push({ ...o, latka: razem, kiedy, nazwa: imie(razem, o.nazwa) }); else { przed = null; wrocil = true; } // gest wrócił tam, skąd wyszedł
        if (w) warstwa(roznica(bez, stan), bez, w.byl);
      } else {
        if (cofniete.some((c) => (c.cof || c.kto) === kto)) { cofniete = []; cofBaza = stan; }
        kroki.push({ nr: ++nr, nazwa: imie(l, ''), kto, kiedy, latka: l, ciag, ...(obok ? { obok } : {}), ...(skad ? { skad } : {}), ...(i ? { i } : {}) }); przed = { nr, stan: stary };
        let od = kroki.length - 1, r = 0; // wagę liczymy raz na krok, gdy zaczyna się następny
        while (od > 0 && (r += waga(kroki[od - 1].latka)) <= WG) od--;
        while (kroki[od].m) od++; // co leży pod pierwszym krokiem, jest początkiem
        if (od > 0) { for (const k of kroki.slice(0, od)) if (!k.m) odeszly.add(k.nr); kroki = kroki.slice(od); }
        const ile = kroki.reduce((n, k) => n + (k.m ? 0 : 1), 0) - KR; if (ile > 0) ustap(ile);
      }
      const k = wrocil ? null : kroki.filter((x) => !x.m).pop(); return { latka: l, krok: k ? krokInfo(k) : null };
    }
    // numer kroku po imieniu, które nadał mu ten, kto go zrobił
    const nrPoImieniu = (i, l = kroki) => { const k = l.find((x) => x.i === i); return k ? k.nr : -1; };
    // przez: kto cofa; bez tego wiadomo tylko, czyj to był krok, a ponowić ma ten, kto cofnął
    function cofnij({ nr: ktory, i: imieK, kto, razem = false, przez = null } = {}) {
      if (imieK !== undefined) ktory = nrPoImieniu(imieK);
      let krok = null;
      for (let i = kroki.length - 1; i >= 0 && !krok; i--) if (!kroki[i].m && (ktory !== undefined ? kroki[i].nr === ktory : kto === undefined || kroki[i].kto === kto)) krok = kroki[i];
      if (!krok) return null;
      const latki = [], obok = []; podniesCofniete();
      for (;;) {
        const k = kroki.findIndex((x) => x.nr === krok.nr); krok = kroki[k];
        const po = []; let nowy = stan; for (let i = kroki.length - 1; i >= k; i--) { po[i] = nowy; nowy = zastosuj(nowy, odwroc(kroki[i].latka)); } // stany po każdym z późniejszych; nowy: sprzed tego kroku
        let inv = odwroc(krok.latka), stoi = null; const dalej = [];
        for (let i = k + 1; i < kroki.length && !stoi; i++) {
          const j = kroki[i], skad = nowy;
          if (j.m) {
            const czyj = j.byl && !razem ? odeszlyNa(j, [...przenies(j.latka, inv, 'po').sporne, ...przenies(inv, j.latka, 'przed').sporne]) : null; if (czyj) return { spor: krokInfo(czyj), krok: krokInfo(krok) };
            inv = przemoz(inv, j.latka, po[i]); nowy = zastosuj(po[i], inv); dalej.push({ ...j, latka: roznica(skad, nowy) }); continue;
          }
          const a = przenies(j.latka, inv, 'po'), b = przenies(inv, j.latka, 'przed');
          if (a.sporne.length || b.sporne.length) stoi = j; else { dalej.push({ ...j, latka: a.latka }); inv = b.latka; nowy = zastosuj(po[i], inv); }
        }
        if (stoi) {
          if (!razem) return { spor: krokInfo(stoi), krok: krokInfo(krok) };
          const w = cofnij({ nr: stoi.nr, razem: true, przez }); latki.push(...w.latki); obok.push(...w.obok); continue;
        }
        const reszta = dalej, koniec = nowy; stan = zastosuj(po[k], odwroc(krok.latka)); kroki = kroki.slice(0, k); // warstwy spod kroku i znad niego schodzą się w jedną
        // krok, który po tym cofnięciu nic już nie zmienia (późniejszy zrobił to samo), znika z listy; dwie warstwy, które przez to się zeszły, też
        for (const x of reszta) if (x.m) { const pod2 = stan; stan = zastosuj(stan, x.latka); warstwa(x.latka, pod2, x.byl); } else if (x.latka.length || x.obok) { stan = zastosuj(stan, x.latka); kroki.push(x); }
        stan = koniec; przed = null; cofBaza = stan; cofniete.push({ ...krok, latka: odwroc(inv), ...(przez ? { cof: przez } : {}) }); // także krok, po którym nic nie zostało: ponowienie oddaje ten, a nie dawniejszy
        if (inv.length) latki.push(inv); if (krok.obok) obok.push(krok.obok);
        return { krok: krokInfo(krok), latki, obok };
      }
    }
    // Domyślnie ostatni cofnięty. Z numerem albo imieniem: właśnie ten, choćby ktoś inny cofnął coś po nim; gdy stoją na tym samym miejscu, spór.
    function ponow({ nr: ktory, i: imieK } = {}) {
      if (imieK !== undefined) ktory = nrPoImieniu(imieK, cofniete);
      podniesCofniete();
      if (ktory !== undefined) {
        const n = cofniete.findIndex((c) => c.nr === ktory); if (n < 0) return null;
        const st = [stan]; for (let j = cofniete.length - 1; j > n; j--) st.push(zastosuj(st[st.length - 1], cofniete[j].latka)); // stany po ponowieniu kolejnych z wierzchu
        let x = cofniete[n].latka, po = zastosuj(st[st.length - 1], x); const nad = [];
        for (let j = n + 1; j < cofniete.length; j++) { const P = st[cofniete.length - 1 - j], z = zamien(cofniete[j].latka, x, P, po); if (!z) return { spor: krokInfo(cofniete[j]), krok: krokInfo(cofniete[n]) }; nad.push({ ...cofniete[j], latka: z.p }); x = z.x; po = zastosuj(P, x); }
        cofniete = [...cofniete.slice(0, n), ...nad, { ...cofniete[n], latka: x }];
      }
      const c = cofniete.pop();
      if (!c) return null;
      stan = zastosuj(stan, c.latka); cofBaza = stan; const { cof, ...krok } = c; kroki.push(krok); przed = null;
      return { krok: krokInfo(c), latki: c.latka.length ? [c.latka] : [], obok: c.obok ? [c.obok] : [] };
    }
    // cudza wersja całości, wyrosła ze stanu `baza` (albo gotowa łatka na nim): wchodzi tylko to, co ona naprawdę zmieniła; gdzie oboje, zostaje moje
    // moje: na czym cudza wersja ma stanąć, gdy nie na dzisiejszym stanie (strona podaje pracę bez tego, co dołożyła tu maszyna); reszta ustępuje.
    // idzieSamo(zmiana): miejsce, które rusza maszyna. Zostaje moje to, co zmieniła moja ręka, a nie to, co zmienił zegar: agent, który usuwa
    // starzejące się drzewo albo przestawia godzinę, robi to także wtedy, gdy od jego odczytu minęły trzy minuty.
    function przyjmij({ baza, nowy, latka, moje = stan, idzieSamo = null, ...o }) {
      const cale = roznica(baza, moje), y = idzieSamo ? cale.filter((c) => ciecie(c) || !idzieSamo(c)) : cale, x = razNaListach(latka || roznica(baza, nowy), y), p = przenies(x.latka, y);
      let l = p.latka; if (y.length !== cale.length) { const bez = zastosuj(baza, y); l = przemoz(l, roznica(bez, moje), moje); }
      if (moje !== stan) l = roznica(stan, zastosuj(moje, l));
      return { sporne: [...p.sporne, ...x.sporne], zmiana: l.length ? zmien({ ...o, latka: l }) : null };
    }
    // Rzecz z tym samym id dołożona z obu stron to jedna rzecz i stoi raz, ta moja: agent czytał nowszą wersję, niż nazwał, i ma już to, co ja
    // dołożyłem. Tylko dla cudzej wersji; dwie łatki tej samej pracy (cofanie) muszą się zgadzać co do miejsca i tam to jest spór.
    function razNaListach(x, y) {
      const klucz = (c, e) => { const id = kluczEl(e); return id && JSON.stringify([c.s, id]); }, zbierz = (l, pole) => new Map(l.filter(ciecie).flatMap((c) => c[pole].map((e) => [klucz(c, e), e])).filter(([k]) => k));
      const moje = zbierz(y, 'w'), bierze = zbierz(x, 'u'), sporne = [];
      const latka2 = x.flatMap((c) => {
        if (!ciecie(c)) return [c];
        const w = c.w.filter((e) => { const k = klucz(c, e); if (!k || !moje.has(k) || bierze.has(k)) return true; if (!rowne(moje.get(k), e)) sporne.push({ s: c.s, i: c.i, u: [], w: [e] }); return false; });
        // rzeczy z id wchodzą i wychodzą osobno: spór o jedną, zabraną albo przestawioną, nie zatrzymuje tej, która stanęła obok niej
        if (![...c.u, ...w].every(kluczEl)) return w.length || c.u.length ? [{ ...c, w }] : [];
        return [...w.map((e) => ({ s: c.s, i: c.i, u: [], w: [e] })), ...c.u.map((e, n) => ({ s: c.s, i: c.i + n, u: [e], w: [] }))];
      });
      return { latka: latka2, sporne };
    }
    // Co wydarzyło się tutaj od chwili `od` (znak z tamtej chwili), po kolei: { a, b, k } to stan przed, stan po i krok, którym to było. Bez kroku:
    // maszyna. `cofa`: krok, którego tu już nie ma, bo go cofnięto.
    const znak = () => ({ stan, kroki: kroki.slice(), nr });
    function odChwili(od) {
      const wsp = dokument(od), moje = new Set([...odeszly, ...kroki.map((k) => k.nr)]), l = [];
      let twardo = false; // cofnięcia nie udało się powtórzyć krok po kroku: idzie wtedy razem z resztą różnicy
      for (const k of wsp.kroki.reverse()) if (!moje.has(k.nr)) { const a = wsp.stan; if (wsp.cofnij({ nr: k.nr }).spor) twardo = true; else l.push({ a, b: wsp.stan, cofa: k }); }
      const bylo = wsp.zapis().kroki, znane = new Set(bylo.map((k) => k.nr)), ost = bylo.filter((k) => !k.m).pop(); // z dawnych kroków tylko ostatni mógł pójść dalej
      const i = kroki.findIndex((k) => !k.m && (!znane.has(k.nr) || (k.nr === ost.nr && !rowne(ost.latka, k.latka)))), nowe = i < 0 ? [] : kroki.slice(i), st = [stan];
      for (let j = nowe.length - 1; j >= 0; j--) st.unshift(zastosuj(st[0], odwroc(nowe[j].latka)));
      if (nowe.length && znane.has(nowe[0].nr)) { // gest zaczęty przed tamtą chwilą idzie dalej: osobno to, co doszło z ręki, a osobno to, co w jego trakcie napisała maszyna
        const pod = bylo.length && bylo[bylo.length - 1].m ? bylo[bylo.length - 1].latka : [], bez = zastosuj(wsp.stan, odwroc(pod)), po = st[1];
        l.push({ a: bez, b: po, k: nowe.shift() }); st.shift(); st[0] = zastosuj(po, przenies(pod, roznica(bez, po)).latka);
        if (!(nowe.length && nowe[0].m)) { l.push({ a: st[0], b: po, k: null }); st[0] = po; }
      } else l.push({ a: wsp.stan, b: st[0], k: null, twardo });
      nowe.forEach((k, j) => l.push({ a: st[j], b: st[j + 1], k: k.m ? null : k }));
      return l;
    }
    // Druga karta zapisała tę samą pracę, gdy tu coś powstawało. Jej zapis jest podłożem, a na nim staje to, co wydarzyło się tutaj od wspólnej
    // chwili: cofnięte tu kroki cofają się i tam, nowe stają jako te same kroki i wygrywają, maszyna ustępuje. `maJuz`: krok, który przyszedł
    // z zewnątrz do obu kart, stoi raz.
    function scal(z, od, maJuz = () => false) {
      const nd = dokument(z), ten = (k) => (q) => q.nr === k.nr && q.kto === k.kto && q.nazwa === k.nazwa;
      for (let { a, b, k, cofa, twardo } of odChwili(od)) {
        if (cofa) { if (!nd.kroki.some(ten(cofa))) continue; if (!nd.cofnij({ nr: cofa.nr }).spor) continue; twardo = true; }
        if (k && maJuz(k)) continue;
        const g = nd.cofniete.pop(); if (k && g && ten(k)(g)) { nd.ponow(); k = null; twardo = true; } // tu ponowiony, tam jeszcze czekał na ponowienie
        const x = roznica(a, b), y = roznica(a, nd.stan), l = k || twardo ? przemoz(x, y, nd.stan) : przenies(x, y).latka;
        if (l.length || (k && k.obok)) nd.zmien(k ? { ...k, latka: l } : { latka: l, samo: true });
      }
      return nd;
    }
    return { zmien, cofnij, ponow, przyjmij, znak, odChwili, scal, wyrownaj: podniesCofniete, // wyrownaj: we wspólnej pracy po każdym ruchu, żeby cofnięte u wszystkich były te same
      get stan() { return stan; }, get kroki() { return kroki.filter((k) => !k.m).map(krokInfo); }, get cofniete() { return cofniete.map(krokInfo); },
      zapis: () => { podniesCofniete(); return { v: 1, stan, nr, kroki: kroki.slice(), cofniete: cofniete.slice(), ...(granice ? { granice } : {}) }; } };
  }

  // Polecenie: część, którą opis nazywa poleceniem (dokąd ma iść postać, co mówi). Kolejne polecenia tej samej osoby dla tej samej postaci składają się
  // w jeden krok (ciag), więc chodzenie przez cały wieczór nie zapełnia historii, a podpis, ślad i cofnięcie zostają. Poleceniem bywa tylko pole rzeczy
  // z listy: opis przychodzi z okna każdego, kto pisze, i nie może nazwać poleceniem całej budowli (Fable, 23 XII).
  // opisy: { „mieszkancy.cel”: { polecenie: true } }; klucz to ścieżka bez numerów z list. Oddaje ciag albo null, gdy choć jedna zmiana jest czym innym.
  function polecenieZ(stan, latka, ...opisy) {
    const l = opisy.flatMap((o) => (o && typeof o === 'object' ? Object.keys(o).filter((k) => o[k] && o[k].polecenie === true) : [])); if (!l.length || !latka.length) return null;
    const czesci = new Set();
    for (const c of latka) {
      let m = '', zListy = false, x = stan, jest = false; const a = [];
      for (const k of c.s) { const e = x && typeof x === 'object' ? x[k] : undefined; x = e; if (typeof k === 'number') { zListy = true; a.push(e && kluczEl(e) ? ':' + e.id : k); continue; } m += (m && '.') + k; a.push(k); if (zListy && l.includes(m)) { jest = [e, c.j].every((v) => (JSON.stringify(v === undefined ? null : v) || '').length <= 400); break; } } // polecenie jest krótkie: w czym się buduje, to nie polecenie
      if (!jest) return null; czesci.add(a.join('/'));
    }
    return 'p:' + [...czesci].sort().join('|').slice(0, 300);
  }

  // kawałki z `odChwili` położone na innym stanie tej samej pracy: wygrywają z tym, co tam stoi
  const dopisz = (l, r) => l.reduce((s, { a, b }) => zastosuj(s, przemoz(roznica(a, b), roznica(a, s), s)), r);

  return { rowne, dopisz, roznica, zastosuj, szkic, odwroc, przenies, przemoz, przez, adres, znajdz, polecenieZ, dokument };
}

export const { rowne, dopisz, roznica, zastosuj, szkic, odwroc, przenies, przemoz, przez, adres, znajdz, polecenieZ, dokument } = silnikPracy();
