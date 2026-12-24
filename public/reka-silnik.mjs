// Ręka: silnik niezależny od rysowania (6 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md).
//
// Po co. Jego słowa o szkicu "Ściana pod ręką", 16 XI 17:39 (dosłownie we wspólnej pamięci agentów, glos-jozza):
//   "przycisk skrola powinien przesuwać przestrzeń, zamiast lewego przycisku, lewy jest od zaznaczania";
//   "bardzo łatwo jest wyciagnać niechcący projekt z grupy, po takim czymś włożenie go spowrotem wydaje się niemożliwe";
//   "nie mogę zaznaczać przesuwać, modyfikować grup";
//   "dotykam inny lekko od jego dołu, to ten zamiast przesunąć się dorobine w gurę to leci (…) dół pod ten moj";
//   "gdy poklikam na wszystkie projekty, nagle cała sciana przestaje reagować";
//   obroty mają mieć oparcie w tym, "w kturym miejscu złapałeś", i być "konfigurowalne on/off";
//   współrzędne przy przesuwaniu "mogły by być wyłączone defualtowo";
//   "poszperajcie w profesionalnych programach jak photoshop illustrator, blender".
// 16 XI 02:51: rozmiar z każdej krawędzi, nie tylko z rogu. 17 XI 00:21: Start jak Przegląd starej, z rozmiarem
// i położeniem z ręki; szybki przełącznik stały ↔ ciekły i płynne przejście.
//
// Co to jest. Jeden model ręki na płaszczyźnie prostokątów, bez DOM i bez Workera: trafienie, zaznaczenie (klik,
// Shift, ramka po pustym, Ctrl w głąb grupy), widok (środkowy przycisk albo Spacja, kółko w miejscu kursora),
// przesuwanie ze stykiem, rozmiar z ośmiu uchwytów (Shift: proporcje, Alt: od środka), grupy jak jedna rzecz
// z gniazdem powrotu, chwyt G jak w Blenderze, strzałki, cofanie. Rysuje twarz (DOM, SVG albo canvas), zdarzenia
// podaje jej łącznik (public/reka-wskaznik.mjs dla DOM). Każdy skończony gest to jeden akt ze zmianami "przed"
// i "po": twarz zapisuje go w Miejscu (miejsce/1) i ten sam akt służy do cofania.
// Czego tu nie ma (świadomie): reguły układu ciekłego (daje ją twarz; tu tylko `polacz`), grup w grupach, obrotu
// na stałe (przechył żyje tylko w locie), zmiany rozmiaru luźnego zaznaczenia bez grupy (zaznaczona grupa skaluje się z 8 uchwytów).
// Ten plik nie zna ani przeglądarki, ani Workera.

export const USTAWIENIA_REKI = Object.freeze({
  styk: true,           // trącone rzeczy ustępują; false: rzeczy mogą na siebie nachodzić
  odstepStyku: 8,       // świat: ile miejsca zostaje między rzeczą niesioną a trąconą
  przejsciaStyku: 8,    // ile razy styk może przejść dalej łańcuchem (trącona trąca następną)
  minW: 48, minH: 32,   // świat: najmniejszy rozmiar z ręki
  promienUchwytu: 8,    // ekran: jak blisko krawędzi zaznaczonej rzeczy łapie się rozmiar
  progRuchu: 3,         // ekran: krótszy ruch to klik, nie przeciągnięcie
  krok: 1, krokShift: 10, // świat: strzałki
  powrot: 0.5,          // jaką część gniazda musi przykryć rzecz, żeby wróciła do swojej grupy
  margGrupy: 12,        // świat: obrys grupy wokół członków
  przechyl: true,       // obrót z miejsca chwytu, tylko w locie; false: bez obrotu
  przechylMax: 7,       // stopnie
  przechylSila: 9,      // stopnie na (px/ms × ułamek ramienia chwytu)
  wspolrzedne: false,   // odczyt x, y, w, h w czasie ruchu; domyślnie wyłączony (jego słowa z 16 XI)
  kMin: 0.05, kMax: 8,  // granice przybliżenia
  kolko: 0.0015,        // czułość kółka
  maxAktow: 200,        // ile gestów pamięta cofanie
  // Pulpit Startu (24 XII 2026, Opus czatu); domyślnie wyłączone, więc dawne okna zachowują się jak dotąd
  przyciaganie: 0,      // ekran: z jakiej odległości krawędź albo środek dosuwa się do innej rzeczy; 0 = wcale
  odstepPrzyciagania: 8, // świat: równy odstęp, w którym rzecz staje obok sąsiada
  brzegKazdej: false,   // brzeg każdej rzeczy zmienia jej rozmiar, nie tylko zaznaczonej
  mniejszeNaWierzchu: false, // z leżących na sobie ręka bierze tę, którą widać na wierzchu: wyższą `warstwa(id)`, a przy równej mniejszą
  warstwa: null,        // (id) => liczba; mówi twarz, która je rysuje; null: wszystkie w jednej
  przytrzymanieDotyku: 0, // ms: palec, który ruszy wcześniej, przewija widok, a dopiero przytrzymany niesie rzecz, jak na ekranie telefonu; 0 = niesie od razu
});

export const KURSORY = Object.freeze({ n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' });

const kopia = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h });
const ok = (n) => typeof n === 'number' && Number.isFinite(n);
const okRect = (r) => r && ok(r.x) && ok(r.y) && ok(r.w) && ok(r.h) && r.w > 0 && r.h > 0;
const rowne = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const srodek = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const pole = (r) => r.w * r.h;
const czesc = (a, b) => { // pole części wspólnej
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};
const nachodza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// Przyciąganie jak prowadnice w Illustratorze: krawędź `r` dosuwa się do tej samej krawędzi innej rzeczy, do równego odstępu obok niej, a środek do środka.
// `boki`: które linie `r` się ruszają, np. {x: ['l','c','p'], y: [...]} przy niesieniu, {x: ['p']} przy ciągnięciu prawego brzegu; `rowne`: przy rozmiarze także ta sama
// szerokość i wysokość co u sąsiada. Przy trzydziestu kaflach linia przypada co kilka pikseli, więc nie każda ciągnie: odstęp i środek liczą się tylko u tych, którzy stoją
// tuż obok, a z dwóch podobnie bliskich linii wygrywa ta od bliższej rzeczy. Oddaje przesunięcie {dx, dy} i linie do narysowania [{os, poz, od, do}].
export function przyciagnij(r, inne, { tol, odstep = 8, zasieg = Infinity, obok = 60, boki = { x: ['l', 'c', 'p'], y: ['l', 'c', 'p'] }, rowne: tePodobne = false } = {}) {
  const linie = [], wynik = { dx: 0, dy: 0, linie };
  for (const [os, p, d, q, e] of [['x', 'x', 'w', 'y', 'h'], ['y', 'y', 'h', 'x', 'w']]) {
    const moje = boki[os] || []; if (!moje.length) continue;
    const miejsce = { l: r[p], c: r[p] + r[d] / 2, p: r[p] + r[d] }, wPoprzek = (b) => Math.max(0, b[q] - (r[q] + r[e]), r[q] - (b[q] + b[e])); let naj = null;
    for (const b of inne) {
      const daleko = wPoprzek(b); if (daleko > zasieg) continue;
      const blisko = daleko <= obok, cele = { l: [b[p], ...(blisko ? [b[p] + b[d] + odstep] : [])], p: [b[p] + b[d], ...(blisko ? [b[p] - odstep] : [])], c: blisko ? [b[p] + b[d] / 2] : [] };
      if (tePodobne && blisko && moje.length === 1 && moje[0] !== 'c') cele[moje[0]].push(moje[0] === 'p' ? r[p] + b[d] : r[p] + r[d] - b[d]);
      for (const m of moje) for (const c of cele[m]) { const o = c - miejsce[m], a = Math.abs(o); if (a > tol) continue; const koszt = a + (daleko / zasieg) * tol * 0.5 + (m === 'c' ? tol * 0.25 : 0); if (!naj || koszt < naj.koszt) naj = { koszt, o, poz: c, b }; }
    }
    if (!naj) continue;
    wynik[os === 'x' ? 'dx' : 'dy'] = naj.o;
    // linia biegnie przez wszystkie rzeczy w zasięgu, które na niej stoją
    let od = Math.min(r[q], naj.b[q]), doo = Math.max(r[q] + r[e], naj.b[q] + naj.b[e]);
    for (const b of inne) if (wPoprzek(b) <= zasieg && [b[p], b[p] + b[d]].some((x) => Math.abs(x - naj.poz) < 0.5)) { od = Math.min(od, b[q]); doo = Math.max(doo, b[q] + b[e]); }
    linie.push({ os, poz: naj.poz, od, do: doo });
  }
  return wynik;
}
const luka = (a, b) => Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));
const obrys = (rs) => {
  if (!rs.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
const powieksz = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
const zawiera = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));

// Przejście stały ↔ ciekły (jego przełącznik z 16 XI). `stale` i `ciekle`: Map id -> {x, y, w, h} w tym samym
// układzie (ekran). t = 0 zwraca DOKŁADNIE układ ręki, t = 1 dokładnie regułę: powrót co do piksela bierze się stąd,
// że układ ręki nigdy nie jest zmieniany przez stan ciekły. Rzecz bez miejsca z ręki stoi tam, gdzie ją kładzie reguła.
export const wygladz = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export function polacz(stale, ciekle, t) {
  const k = wygladz(t);
  const wynik = new Map();
  for (const [id, a] of stale) {
    const b = ciekle.get(id) || a;
    if (k === 0) wynik.set(id, kopia(a));
    else if (k === 1) wynik.set(id, kopia(b));
    else wynik.set(id, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
  }
  for (const [id, b] of ciekle) if (!stale.has(id)) wynik.set(id, kopia(b));
  return wynik;
}

let nrGrupy = 0;

export class Reka {
  constructor({ rzeczy = [], grupy = [], gniazda = [], kamera = null, ustawienia = null } = {}) {
    this.u = { ...USTAWIENIA_REKI, ...(ustawienia || {}) };
    this.rzeczy = new Map();   // id -> {id, x, y, w, h, grupa}
    this.kolejnosc = [];       // od spodu do wierzchu
    this.grupy = new Map();    // id grupy -> {id, czlonkowie: [id]}
    this.gniazda = new Map();  // id rzeczy -> {grupa, x, y, w, h}: miejsce, z którego wyszła z grupy
    this.kam = { x: 0, y: 0, k: 1, ...(kamera || {}) };
    if (!ok(this.kam.x) || !ok(this.kam.y) || !ok(this.kam.k) || !(this.kam.k > 0)) this.kam = { x: 0, y: 0, k: 1 };
    this.zazn = new Set();     // id rzeczy albo grup
    this.wejscie = null;       // grupa, w którą weszła ręka (drugi klik albo Ctrl)
    this.gest = null;          // bieżący gest; null = spoczynek
    this.szczyp = null;        // dwa palce: { k0, d0, swiat } od szczypStart do szczypKoniec
    this.najechana = null;
    this.spacja = false;
    this.wstecz = []; this.naprzod = [];
    this.v = { x: 0, y: 0 }; this.ostatniRuch = null;
    this.przechyl = 0;
    this.ostatni = { sx: 0, sy: 0 };
    this.sluchacze = new Set();
    this.wersja = 0;
    this.ustawRzeczy(rzeczy);
    for (const g of grupy) this._dodajGrupe(g.id, g.czlonkowie);
    for (const s of gniazda) if (this.rzeczy.has(s.id) && this.grupy.has(s.grupa) && okRect(s)) this.gniazda.set(s.id, { grupa: s.grupa, ...kopia(s) });
  }

  // --- dane z zewnątrz -------------------------------------------------------------------------------------------
  naAkt(fn) { this.sluchacze.add(fn); return () => this.sluchacze.delete(fn); }
  // Lista rzeczy z Miejsca (np. nowe projekty od obserwatora). Gest w toku najpierw się cofa, żeby nic nie wisiało.
  ustawRzeczy(lista) {
    if (this.gest) this.anulowanie();
    const nowe = new Map();
    for (const r of lista || []) {
      if (!r || r.id == null || !okRect(r)) continue;
      const stara = this.rzeczy.get(r.id);
      nowe.set(r.id, { id: r.id, ...kopia(r), grupa: stara ? stara.grupa : (r.grupa ?? null) });
    }
    this.rzeczy = nowe;
    this.kolejnosc = [...this.kolejnosc.filter((id) => nowe.has(id)), ...[...nowe.keys()].filter((id) => !this.kolejnosc.includes(id))];
    for (const [gid, g] of this.grupy) {
      g.czlonkowie = g.czlonkowie.filter((id) => nowe.has(id) && nowe.get(id).grupa === gid);
      if (!g.czlonkowie.length) this.grupy.delete(gid);
    }
    for (const r of nowe.values()) {
      if (r.grupa && !this.grupy.has(r.grupa)) this._dodajGrupe(r.grupa, [r.id]);
      else if (r.grupa && !this.grupy.get(r.grupa).czlonkowie.includes(r.id)) this.grupy.get(r.grupa).czlonkowie.push(r.id);
    }
    for (const [id, s] of this.gniazda) if (!nowe.has(id) || !this.grupy.has(s.grupa)) this.gniazda.delete(id);
    for (const id of [...this.zazn]) if (!nowe.has(id) && !this.grupy.has(id)) this.zazn.delete(id);
    if (this.wejscie && !this.grupy.has(this.wejscie)) this.wejscie = null;
    this._zmiana();
  }
  _dodajGrupe(id, czlonkowie) {
    const cz = (czlonkowie || []).filter((i) => this.rzeczy.has(i));
    if (!cz.length || id == null) return;
    for (const i of cz) {
      const r = this.rzeczy.get(i);
      if (r.grupa && r.grupa !== id && this.grupy.has(r.grupa)) this.grupy.get(r.grupa).czlonkowie = this.grupy.get(r.grupa).czlonkowie.filter((x) => x !== i);
      r.grupa = id;
    }
    this.grupy.set(id, { id, czlonkowie: [...new Set(cz)] });
  }
  _zmiana() { this.wersja++; }

  // --- układ i widok ---------------------------------------------------------------------------------------------
  naSwiat(sx, sy) { return { x: sx / this.kam.k + this.kam.x, y: sy / this.kam.k + this.kam.y }; }
  naEkran(r) { const k = this.kam.k; return { x: (r.x - this.kam.x) * k, y: (r.y - this.kam.y) * k, w: r.w * k, h: r.h * k }; }
  obrysGrupy(gid) {
    const g = this.grupy.get(gid);
    if (!g) return null;
    const o = obrys(g.czlonkowie.map((i) => this.rzeczy.get(i)));
    return o && powieksz(o, this.u.margGrupy);
  }
  prostokat(id) { return this.rzeczy.has(id) ? kopia(this.rzeczy.get(id)) : this.obrysGrupy(id); }
  // Ustaw widok tak, żeby prostokąt świata zmieścił się w oknie W × H (z marginesem w px ekranu).
  dopasuj(r, W, H, marg = 24) {
    if (!okRect(r) || !(W > 2 * marg) || !(H > 2 * marg)) return;
    const k = tnij(Math.min((W - 2 * marg) / r.w, (H - 2 * marg) / r.h), this.u.kMin, this.u.kMax);
    this.kam = { k, x: r.x + r.w / 2 - W / 2 / k, y: r.y + r.h / 2 - H / 2 / k };
    this._zmiana();
  }

  // --- trafienie ------------------------------------------------------------------------------------------------
  rzeczPod(sx, sy) {
    const p = this.naSwiat(sx, sy); let naj = null;
    for (let i = this.kolejnosc.length - 1; i >= 0; i--) {
      const r = this.rzeczy.get(this.kolejnosc[i]);
      if (!r || !zawiera(r, p)) continue;
      if (!this.u.mniejszeNaWierzchu) return r.id;
      const w = this.u.warstwa ? this.u.warstwa(r.id) : 0;
      if (!naj || w > naj.w || (w === naj.w && pole(r) < pole(naj.r))) naj = { r, w };
    }
    return naj ? naj.r.id : null;
  }
  grupaPod(sx, sy) { // obrys grupy (margines wokół członków) też łapie grupę
    const p = this.naSwiat(sx, sy);
    for (const gid of this.grupy.keys()) { const o = this.obrysGrupy(gid); if (o && zawiera(o, p)) return gid; }
    return null;
  }
  // Grupa jak jedna rzecz: bez wejścia w grupę klik w członka trafia całą grupę.
  celKliku(id) {
    const g = this.rzeczy.get(id)?.grupa;
    return g && this.grupy.has(g) && this.wejscie !== g ? g : id;
  }
  uchwytPod(sx, sy) {
    const z = this._uchwytZaznaczonej(sx, sy); if (z || !this.u.brzegKazdej) return z;
    // brzeg rzeczy, której ręka jeszcze nie zaznaczyła, łapany od środka: przy ciasnym układzie na zewnątrz stoi już sąsiad
    const id = this.rzeczPod(sx, sy), r = id != null && this.rzeczy.get(id); if (!r || (r.grupa && this.wejscie !== r.grupa)) return null;
    const e = this.naEkran(r), bx = Math.min(this.u.promienUchwytu, e.w / 5), by = Math.min(this.u.promienUchwytu, e.h / 5);
    const uchwyt = (sy < e.y + by ? 'n' : sy > e.y + e.h - by ? 's' : '') + (sx < e.x + bx ? 'w' : sx > e.x + e.w - bx ? 'e' : '');
    return uchwyt ? { id, uchwyt } : null;
  }
  _uchwytZaznaczonej(sx, sy) {
    if (this.zazn.size !== 1) return null;
    const [id] = this.zazn;
    const prost = this.prostokat(id);
    if (!prost) return null;
    const e = this.naEkran(prost), R = this.u.promienUchwytu;
    const wx = Math.min(R / 2, e.w / 4), wy = Math.min(R / 2, e.h / 4); // do środka krawędź łapie płytko: mała rzecz da się dalej przesuwać
    const wPionie = sy >= e.y - R && sy <= e.y + e.h + R, wPoziomie = sx >= e.x - R && sx <= e.x + e.w + R;
    const l = wPionie && sx >= e.x - R && sx <= e.x + wx, p = wPionie && sx >= e.x + e.w - wx && sx <= e.x + e.w + R;
    const g = wPoziomie && sy >= e.y - R && sy <= e.y + wy, d = wPoziomie && sy >= e.y + e.h - wy && sy <= e.y + e.h + R;
    const uchwyt = (g ? 'n' : d ? 's' : '') + (l ? 'w' : p ? 'e' : '');
    return uchwyt ? { id, uchwyt } : null;
  }
  trafienie(sx, sy) {
    const u = this.uchwytPod(sx, sy);
    if (u) return { rodzaj: 'uchwyt', id: u.id, uchwyt: u.uchwyt };
    const id = this.rzeczPod(sx, sy);
    if (id != null) return { rodzaj: 'rzecz', id: this.celKliku(id), rzecz: id };
    const g = this.grupaPod(sx, sy);
    if (g) return { rodzaj: 'rzecz', id: g, rzecz: null };
    return { rodzaj: 'pusto' };
  }
  kursor(sx, sy) {
    const g = this.gest;
    if (g) {
      if (g.rodzaj === 'widok') return 'grabbing';
      if (g.rodzaj === 'ruch' || g.rodzaj === 'chwytG') return 'grabbing';
      if (g.rodzaj === 'rozmiar') return KURSORY[g.uchwyt];
      if (g.rodzaj === 'ramka') return 'crosshair';
    }
    if (this.spacja) return 'grab';
    const t = this.trafienie(sx, sy);
    if (t.rodzaj === 'uchwyt') return KURSORY[t.uchwyt];
    return t.rodzaj === 'rzecz' ? 'grab' : 'default';
  }

  // --- zdarzenia wskaźnika ------------------------------------------------------------------------------------------
  // z: {sx, sy, przycisk: 0 lewy | 1 środkowy | 2 prawy, dotyk, shift, ctrl, alt, t}
  wcisniecie(z) {
    if (!z || !ok(z.sx) || !ok(z.sy)) return;
    this.ostatni = { sx: z.sx, sy: z.sy };
    if (this.gest && this.gest.rodzaj === 'chwytG') { if (z.przycisk === 2) this.anulowanie(); else this._zakonczPrzesuniecie(); return; }
    if (this.gest) this.anulowanie(); // drugi przycisk w trakcie gestu: najpierw spokój, nic nie zostaje wiszące
    const start = { sx: z.sx, sy: z.sy };
    if (z.przycisk === 1 || (z.przycisk === 0 && this.spacja)) { this.gest = { rodzaj: 'widok', start, kam0: { ...this.kam } }; return this._zmiana(); }
    if (z.przycisk !== 0) return; // prawy: menu twarzy, nie ręka
    let t = this.trafienie(z.sx, z.sy); const palec = !!z.dotyk && this.u.przytrzymanieDotyku > 0;
    if (palec && t.rodzaj === 'uchwyt') t = { rodzaj: 'rzecz', id: this.celKliku(t.id), rzecz: this.rzeczy.has(t.id) ? t.id : null }; // brzeg kafla pod palcem to dalej kafel, nie jego rozmiar
    if (t.rodzaj === 'pusto') {
      if (z.dotyk) { this.gest = { rodzaj: 'widok', start, kam0: { ...this.kam } }; return this._zmiana(); }
      this.gest = { rodzaj: 'ramka', start, teraz: start, dokladaj: !!(z.shift || z.ctrl), zaznPrzed: new Set(this.zazn), wejsciePrzed: this.wejscie };
      return this._zmiana();
    }
    if (t.rodzaj === 'uchwyt') {
      if (!this.zazn.has(t.id)) this.zazn = new Set([t.id]);
      const obrysPrzed = this.grupy.has(t.id) ? obrys(this.grupy.get(t.id).czlonkowie.map((i) => this.rzeczy.get(i))) : null;
      this._zacznij('rozmiar', start, [t.id], { uchwyt: t.uchwyt, id: t.id, obrysPrzed });
      return this._zmiana();
    }
    // rzecz albo grupa
    let id = t.id, wejdz = null;
    const grupaRzeczy = t.rzecz != null ? this.rzeczy.get(t.rzecz).grupa : null;
    // Ctrl+klik dokłada rzecz do zaznaczenia albo ją odejmuje, jak w Windowsie; liczy się dopiero puszczenie bez ruchu, więc Ctrl+ciągnięcie dalej niesie samą tę rzecz bez przyciągania
    const doklad = z.ctrl && !z.shift && !grupaRzeczy ? new Set(this.zazn) : null;
    if (z.ctrl && t.rzecz != null) { id = t.rzecz; this.wejscie = grupaRzeczy || null; } // Ctrl: od razu w głąb, jak w Illustratorze
    else if (grupaRzeczy && id === grupaRzeczy && this.zazn.has(grupaRzeczy) && !z.shift) wejdz = { grupa: grupaRzeczy, rzecz: t.rzecz }; // drugi klik (bez ruchu) wejdzie w grupę; ciągnięcie niesie całą
    else if (this.wejscie && grupaRzeczy !== this.wejscie) this.wejscie = null; // klik poza grupą wychodzi z niej
    let zwezAPoPuszczeniu = false; const zaznPrzed = palec ? new Set(this.zazn) : null;
    if (z.shift) { if (this.zazn.has(id)) this.zazn.delete(id); else this.zazn.add(id); }
    else if (!this.zazn.has(id)) this.zazn = new Set([id]);
    else zwezAPoPuszczeniu = this.zazn.size > 1; // klik bez ruchu w jedną z kilku zaznaczonych zostawia tylko ją
    this._oczyscZaznaczenie();
    this.gest = { rodzaj: 'moze', start, id, zwez: zwezAPoPuszczeniu, shift: !!z.shift, dotyk: !!z.dotyk, wejdz, doklad, ...(palec ? { od: ok(z.t) ? z.t : 0, zaznPrzed } : {}) };
    this._zmiana();
  }

  // Chwyt kilku rzeczy naraz za uchwyt twarzy (8 XII 2026, Opus czatu; wiersz R2 jego 100%: „nie moge przesuwać
  // rodzin”). Twarz mówi, które rzeczy niesie jej uchwyt (np. nagłówek rodziny), a dalej jest zwykły gest lewego:
  // ruch za progiem niesie je wszystkie (styk, jeden akt, Ctrl+Z jak przy karcie), puszczenie bez ruchu zostawia je
  // zaznaczone. Shift dokłada je do zaznaczenia, a gdy już wszystkie były zaznaczone, zdejmuje. Uchwyt bierze rzeczy
  // w całości: wychodzi z grupy, w którą weszła ręka, więc nikt nie wypada z grupy przy okazji.
  // Zwraca true, gdy wziął wciśnięcie; false (w trakcie innego gestu, ze Spacją, nie lewym albo bez własnych rzeczy)
  // znaczy: nic się nie zmieniło, a wciśnięcie należy do zwykłego `wcisniecie`.
  chwycRzeczy(ids, z) {
    if (!z || !ok(z.sx) || !ok(z.sy) || this.gest || this.spacja || (z.przycisk != null && z.przycisk !== 0)) return false;
    const wlasne = [...new Set(Array.isArray(ids) ? ids : [])].filter((id) => this.rzeczy.has(id));
    if (!wlasne.length) return false;
    this.ostatni = { sx: z.sx, sy: z.sy };
    this.wejscie = null;
    if (z.shift) {
      const byly = wlasne.every((id) => this.zazn.has(id) || this.zazn.has(this.rzeczy.get(id).grupa));
      if (byly) {
        for (const id of wlasne) this.zazn.delete(id);
        this._oczyscZaznaczenie();
        this._zmiana();
        return true; // zdjęte z zaznaczenia: nie ma czego nieść
      }
      for (const id of wlasne) this.zazn.add(id);
    } else this.zazn = new Set(wlasne);
    this._oczyscZaznaczenie();
    this.gest = { rodzaj: 'moze', start: { sx: z.sx, sy: z.sy }, id: wlasne[0], zwez: false, shift: false, dotyk: !!z.dotyk, wejdz: null };
    this._zmiana();
    return true;
  }

  ruch(z) {
    if (!z || !ok(z.sx) || !ok(z.sy)) return;
    const g = this.gest;
    const poprzedni = this.ostatni;
    this.ostatni = { sx: z.sx, sy: z.sy };
    // puszczenie poza oknem: ruch bez żadnego przycisku kończy gest wskaźnika (nic nie przestaje reagować)
    if (g && g.rodzaj !== 'chwytG' && z.przyciski === 0) return this.puszczenie(z);
    if (!g) { const n = this.rzeczPod(z.sx, z.sy); if (n !== this.najechana) { this.najechana = n; this._zmiana(); } return; }
    if (g.rodzaj === 'widok') {
      this.kam.x = g.kam0.x - (z.sx - g.start.sx) / this.kam.k;
      this.kam.y = g.kam0.y - (z.sy - g.start.sy) / this.kam.k;
      return this._zmiana();
    }
    if (g.rodzaj === 'ramka') { g.teraz = { sx: z.sx, sy: z.sy }; this._zaznaczRamka(); return this._zmiana(); }
    if (g.rodzaj === 'moze') {
      if (Math.hypot(z.sx - g.start.sx, z.sy - g.start.sy) < this.u.progRuchu) return;
      if (g.shift && !this.zazn.has(g.id)) { this.gest = null; return; } // Shift odjął rzecz: nie ma czego nieść
      if (g.zaznPrzed && ok(z.t) && z.t - g.od < this.u.przytrzymanieDotyku) { this.zazn = g.zaznPrzed; this.gest = { rodzaj: 'widok', start: { sx: z.sx, sy: z.sy }, kam0: { ...this.kam } }; return this._zmiana(); }
      this._zacznij('ruch', g.start, [...this.zazn], {});
    }
    const G = this.gest;
    if (G.rodzaj === 'ruch') {
      let dx = (z.sx - G.start.sx) / this.kam.k, dy = (z.sy - G.start.sy) / this.kam.k;
      let osie = { x: true, y: true };
      if (z.shift) { if (Math.abs(dx) >= Math.abs(dy)) { dy = 0; osie.y = false; } else { dx = 0; osie.x = false; } } // Shift: jedna oś, jak w Photoshopie
      const o = obrys([...G.niesione].map((i) => G.przed.get(i))), P = o && this._przyciag(G, z, { ...o, x: o.x + dx, y: o.y + dy }, { x: osie.x ? ['l', 'c', 'p'] : [], y: osie.y ? ['l', 'c', 'p'] : [] });
      if (P) { dx += P.dx; dy += P.dy; }
      this._przesunNiesione(dx, dy);
    } else if (G.rodzaj === 'chwytG') {
      const mn = z.shift ? 0.1 : 1; // Shift: drobniej, jak w Blenderze
      G.suma.x += ((z.sx - poprzedni.sx) / this.kam.k) * mn;
      G.suma.y += ((z.sy - poprzedni.sy) / this.kam.k) * mn;
      this._zastosujChwytG();
    } else if (G.rodzaj === 'rozmiar') {
      const dx = (z.sx - G.start.sx) / this.kam.k, dy = (z.sy - G.start.sy) / this.kam.k;
      if (this.grupy.has(G.id) && G.obrysPrzed) {
        const cz = this.grupy.get(G.id).czlonkowie;
        const B0 = G.obrysPrzed;
        const najmW = Math.min(...cz.map((i) => G.przed.get(i).w)), najmH = Math.min(...cz.map((i) => G.przed.get(i).h));
        const minGW = B0.w * (this.u.minW / najmW), minGH = B0.h * (this.u.minH / najmH);
        const B1 = this._rozmiarZ(B0, G.uchwyt, dx, dy, z, minGW, minGH);
        const sx = B1.w / B0.w, sy = B1.h / B0.h;
        for (const i of cz) {
          const r0 = G.przed.get(i), r = this.rzeczy.get(i);
          r.x = B1.x + (r0.x - B0.x) * sx; r.y = B1.y + (r0.y - B0.y) * sy;
          r.w = r0.w * sx; r.h = r0.h * sy;
        }
        for (const [id, s0] of G.gniazdaPrzed) if (s0.grupa === G.id) {
          const s = this.gniazda.get(id);
          if (s) { s.x = B1.x + (s0.x - B0.x) * sx; s.y = B1.y + (s0.y - B0.y) * sy; s.w = Math.max(this.u.minW, s0.w * sx); s.h = Math.max(this.u.minH, s0.h * sy); }
        }
      } else {
        const r = this.rzeczy.get(G.id), u = G.uchwyt, p0 = G.przed.get(G.id), mw = Math.min(this.u.minW, p0.w), mh = Math.min(this.u.minH, p0.h), R1 = this._rozmiarZ(p0, u, dx, dy, z, mw, mh); // rzecz węższa niż najmniejszy rozmiar nie rośnie od zwężania
        const P = z.shift || z.alt ? null : this._przyciag(G, z, R1, { x: u.includes('e') ? ['p'] : u.includes('w') ? ['l'] : [], y: u.includes('s') ? ['p'] : u.includes('n') ? ['l'] : [] }, true);
        Object.assign(r, P ? this._rozmiarZ(p0, u, dx + P.dx, dy + P.dy, z, mw, mh) : R1);
      }
      this._styk();
    }
    this._predkosc(z, poprzedni);
    this._zmiana();
  }

  puszczenie(z = {}) {
    const g = this.gest;
    if (!g || g.rodzaj === 'chwytG') return;
    if (g.rodzaj === 'moze') {
      if (g.wejdz) { this.wejscie = g.wejdz.grupa; this.zazn = new Set([g.wejdz.rzecz]); }
      else if (g.doklad) { if (g.doklad.has(g.id)) g.doklad.delete(g.id); else g.doklad.add(g.id); this.zazn = g.doklad; this._oczyscZaznaczenie(); }
      else if (g.zwez) this.zazn = new Set([g.id]);
      this.gest = null;
      return this._zmiana();
    }
    if (g.rodzaj === 'ramka') {
      const maly = Math.hypot(g.teraz.sx - g.start.sx, g.teraz.sy - g.start.sy) < this.u.progRuchu;
      if (maly && !g.dokladaj) { this.zazn = new Set(); this.wejscie = null; } // klik w puste odznacza i wychodzi z grupy
      this.gest = null;
      return this._zmiana();
    }
    if (g.rodzaj === 'widok') { this.gest = null; return this._zmiana(); }
    this._zakonczPrzesuniecie();
  }

  // Przerwanie z zewnątrz (pointercancel, utrata okna, Esc): wszystko wraca na miejsca sprzed gestu.
  anulowanie() {
    const g = this.gest;
    if (!g) return;
    if (g.przed) for (const [id, r] of g.przed) { const x = this.rzeczy.get(id); if (x) Object.assign(x, r); }
    if (g.gniazdaPrzed) for (const [id, s0] of g.gniazdaPrzed) { const s = this.gniazda.get(id); if (s) Object.assign(s, s0); }
    if (g.rodzaj === 'ramka') { this.zazn = new Set(g.zaznPrzed); this.wejscie = g.wejsciePrzed; }
    this.gest = null;
    this.v = { x: 0, y: 0 };
    this._zmiana();
  }

  kolko(z) {
    if (!z || !ok(z.sx) || !ok(z.sy) || !ok(z.dy)) return;
    const k0 = this.kam.k, k1 = tnij(k0 * Math.exp(-z.dy * this.u.kolko), this.u.kMin, this.u.kMax);
    if (k1 === k0) return;
    const p = this.naSwiat(z.sx, z.sy); // punkt pod kursorem zostaje pod kursorem
    this.kam = { k: k1, x: p.x - z.sx / k1, y: p.y - z.sy / k1 };
    if (this.gest && this.gest.rodzaj === 'widok') { this.gest.kam0 = { ...this.kam }; this.gest.start = { ...this.ostatni }; }
    this._zmiana();
  }

  // Dwa palce (8 XII 2026, wiersz M2 jego 100%: „dwa palce przybliżają okno”, jak w starej v4). Łącznik podaje środek
  // palców w układzie elementu i odległość między nimi. Start przerywa gest pierwszego palca (niesiona rzecz wraca na
  // miejsce, widok zostaje) i zapamiętuje punkt świata pod środkiem palców. Każdy ruch przybliża o stosunek odległości,
  // a ten punkt zostaje pod środkiem, więc dwa palce naraz przybliżają i przesuwają, jak na mapie.
  szczypStart(z) {
    if (!z || !ok(z.sx) || !ok(z.sy) || !ok(z.d)) return false;
    if (this.gest) this.anulowanie();
    this.szczyp = { k0: this.kam.k, d0: Math.max(1, z.d), swiat: this.naSwiat(z.sx, z.sy) };
    this._zmiana();
    return true;
  }
  szczypRuch(z) {
    const s = this.szczyp;
    if (!s || !z || !ok(z.sx) || !ok(z.sy) || !ok(z.d)) return false;
    const k = tnij((s.k0 * Math.max(1, z.d)) / s.d0, this.u.kMin, this.u.kMax);
    this.kam = { k, x: s.swiat.x - z.sx / k, y: s.swiat.y - z.sy / k };
    this._zmiana();
    return true;
  }
  szczypKoniec() { if (this.szczyp) { this.szczyp = null; this._zmiana(); } }

  // Dwuklik: najgłębsza rzecz pod kursorem (twarz otwiera ją na 90% okna). Ręka niczego tu nie zmienia.
  dwuklik(sx, sy) { return this.rzeczPod(sx, sy); }

  // --- klawiatura -------------------------------------------------------------------------------------------------
  // z: {klawisz (e.key), shift, ctrl, alt, W, H}; zwraca true, gdy ręka wzięła klawisz
  klawisz(z) {
    const k = String(z?.klawisz || ''), mal = k.toLowerCase(), g = this.gest;
    if (g && g.rodzaj === 'chwytG') {
      if (k === 'Escape') { this.anulowanie(); return true; }
      if (k === 'Enter') { this._zakonczPrzesuniecie(); return true; }
      if (mal === 'x' || mal === 'y') { g.os = g.os === mal ? null : mal; this._zastosujChwytG(); this._zmiana(); return true; }
      if (/^[0-9]$/.test(k) || k === '.' || k === ',' || k === '-') { g.liczba += k === ',' ? '.' : k; this._zastosujChwytG(); this._zmiana(); return true; }
      if (k === 'Backspace') { g.liczba = g.liczba.slice(0, -1); this._zastosujChwytG(); this._zmiana(); return true; }
      return false;
    }
    if (k === 'Escape') {
      if (g) { this.anulowanie(); return true; }
      if (this.wejscie) { const w = this.wejscie; this.wejscie = null; this.zazn = new Set([w]); this._zmiana(); return true; } // Esc wychodzi z grupy
      if (this.zazn.size) { this.zazn = new Set(); this._zmiana(); return true; }
      return false;
    }
    if (g) return false;
    if (z.ctrl && mal === 'z') { if (z.shift) this.ponow(); else this.cofnij(); return true; }
    if (z.ctrl && mal === 'y') { this.ponow(); return true; }
    if (z.ctrl && mal === 'g') { if (z.shift) this.rozgrupuj(); else this.grupuj(); return true; }
    if (z.ctrl && mal === 'a') { this.zaznaczWszystko(); return true; }
    if (!z.ctrl && !z.alt && mal === 'g' && this.zazn.size) { this.chwytG(); return true; }
    const strzalki = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (strzalki[k] && this.zazn.size) {
      const d = z.shift ? this.u.krokShift : this.u.krok;
      this._zacznij('strzalka', this.ostatni, [...this.zazn], {});
      this._przesunNiesione(strzalki[k][0] * d, strzalki[k][1] * d);
      this._zakonczPrzesuniecie();
      return true;
    }
    if ((mal === 'f' || k === 'Home') && ok(z.W) && ok(z.H)) {
      const ids = mal === 'f' && this.zazn.size ? [...this.zazn] : [...this.rzeczy.keys()];
      const o = obrys(ids.map((i) => this.prostokat(i)).filter(Boolean));
      if (o) this.dopasuj(o, z.W, z.H);
      return !!o;
    }
    return false;
  }

  // Chwyt G jak w Blenderze: rzecz idzie za wskaźnikiem bez trzymania przycisku; X albo Y wiąże oś, liczba ustawia
  // dokładnie, Shift drobniej, Enter albo lewy klik kładzie, Esc albo prawy klik odkłada na stare miejsce.
  chwytG() {
    if (this.gest || !this.zazn.size) return;
    this._zacznij('chwytG', this.ostatni, [...this.zazn], { suma: { x: 0, y: 0 }, os: null, liczba: '' });
    this._zmiana();
  }
  _zastosujChwytG() {
    const g = this.gest;
    let dx = g.suma.x, dy = g.suma.y;
    const n = parseFloat(g.liczba);
    if (g.liczba !== '' && ok(n)) { if (g.os === 'y') { dx = 0; dy = n; } else { dx = n; dy = 0; } }
    else if (g.os === 'x') dy = 0; else if (g.os === 'y') dx = 0;
    this._przesunNiesione(dx, dy);
  }

  // --- zaznaczenie i grupy ---------------------------------------------------------------------------------------
  _oczyscZaznaczenie() { // zaznaczenie trzyma albo grupę, albo jej członków, nigdy oba
    for (const id of [...this.zazn]) {
      const g = this.rzeczy.get(id)?.grupa;
      if (g && this.zazn.has(g)) this.zazn.delete(id);
    }
  }
  _zaznaczRamka() {
    const g = this.gest, a = this.naSwiat(g.start.sx, g.start.sy), b = this.naSwiat(g.teraz.sx, g.teraz.sy);
    const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
    const trafione = new Set();
    for (const x of this.rzeczy.values()) if (nachodza(r, x)) trafione.add(this.celKliku(x.id)); // dotknięta się liczy, jak w Illustratorze
    this.zazn = g.dokladaj ? new Set([...g.zaznPrzed, ...trafione]) : trafione;
    this._oczyscZaznaczenie();
  }
  zaznaczWszystko() {
    const ids = this.wejscie ? this.grupy.get(this.wejscie).czlonkowie : [...this.rzeczy.keys()].map((i) => this.celKliku(i));
    this.zazn = new Set(ids);
    this._zmiana();
  }
  _migawkaGrup() { return { grupy: [...this.grupy.values()].map((g) => ({ id: g.id, czlonkowie: [...g.czlonkowie] })), gniazda: [...this.gniazda].map(([id, s]) => ({ id, ...s })) }; }
  _przywrocGrupy(m) {
    this.grupy = new Map(); this.gniazda = new Map();
    for (const r of this.rzeczy.values()) r.grupa = null;
    for (const g of m.grupy) this._dodajGrupe(g.id, g.czlonkowie);
    for (const s of m.gniazda) if (this.rzeczy.has(s.id) && this.grupy.has(s.grupa)) this.gniazda.set(s.id, { grupa: s.grupa, ...kopia(s) });
    if (this.wejscie && !this.grupy.has(this.wejscie)) this.wejscie = null;
    for (const id of [...this.zazn]) if (!this.rzeczy.has(id) && !this.grupy.has(id)) this.zazn.delete(id);
  }
  // Ctrl+G: zaznaczone (rzeczy i grupy) w jedną grupę. Grupy w grupach nie ma: zaznaczone grupy rozpuszczają się w nowej.
  grupuj() {
    if (this.gest) return;
    const ids = new Set();
    for (const id of this.zazn) { if (this.grupy.has(id)) this.grupy.get(id).czlonkowie.forEach((i) => ids.add(i)); else if (this.rzeczy.has(id)) ids.add(id); }
    if (ids.size < 2) return;
    const przed = this._migawkaGrup(), stanPrzed = this._grupyRzeczy();
    let gid;
    do gid = 'grupa-' + Date.now().toString(36) + '-' + (++nrGrupy); while (this.grupy.has(gid));
    for (const [id, s] of this.gniazda) if (ids.has(id)) this.gniazda.delete(id);
    this._dodajGrupe(gid, [...ids]);
    for (const [g, x] of this.grupy) if (g !== gid && !x.czlonkowie.length) this.grupy.delete(g);
    for (const [id, s] of this.gniazda) if (!this.grupy.has(s.grupa)) this.gniazda.delete(id);
    this.zazn = new Set([gid]); this.wejscie = null;
    this._zapiszAkt('grupuj', stanPrzed, przed);
  }
  // Ctrl+Shift+G: zaznaczone grupy rozpadają się, ich członkowie zostają zaznaczeni.
  rozgrupuj() {
    if (this.gest) return;
    const grupy = [...this.zazn].filter((id) => this.grupy.has(id));
    if (!grupy.length) return;
    const przed = this._migawkaGrup(), stanPrzed = this._grupyRzeczy();
    const nowe = new Set([...this.zazn].filter((id) => !this.grupy.has(id)));
    for (const gid of grupy) {
      for (const i of this.grupy.get(gid).czlonkowie) { this.rzeczy.get(i).grupa = null; nowe.add(i); }
      this.grupy.delete(gid);
      for (const [id, s] of this.gniazda) if (s.grupa === gid) this.gniazda.delete(id);
    }
    this.zazn = nowe; this.wejscie = null;
    this._zapiszAkt('rozgrupuj', stanPrzed, przed);
  }
  _grupyRzeczy() { return new Map([...this.rzeczy.values()].map((r) => [r.id, { ...kopia(r), grupa: r.grupa }])); }

  // --- gest przesuwania i rozmiaru ----------------------------------------------------------------------------------
  // Niesione to rzeczy zaznaczenia (grupa niesie członków). Wszystkie pozostałe zaczynają każdy krok z miejsc sprzed
  // gestu: przesunięcie trąconych zależy tylko od tego, gdzie jest niesiona TERAZ, więc nic nie dryfuje, a sąsiad
  // wraca, gdy niesiona odjedzie.
  _zacznij(rodzaj, start, ids, dodatki) {
    const niesione = new Set();
    for (const id of ids) { if (this.grupy.has(id)) this.grupy.get(id).czlonkowie.forEach((i) => niesione.add(i)); else if (this.rzeczy.has(id)) niesione.add(id); }
    const grupyNiesione = new Set([...this.grupy.values()].filter((gr) => gr.czlonkowie.length > 0 && gr.czlonkowie.every((i) => niesione.has(i))).map((gr) => gr.id));
    const przed = new Map([...this.rzeczy.values()].map((r) => [r.id, kopia(r)]));
    const gniazdaPrzed = new Map([...this.gniazda].map(([id, s]) => [id, { ...s }]));
    const o = obrys([...niesione].map((i) => this.rzeczy.get(i))) || { x: 0, y: 0, w: 1, h: 1 };
    const p = this.naSwiat(start.sx, start.sy);
    this.gest = {
      rodzaj, start: { ...start }, niesione, grupyNiesione, przed, gniazdaPrzed, grupyPrzed: this._grupyRzeczy(), migawka: this._migawkaGrup(),
      chwyt: { fx: tnij((p.x - o.x) / o.w, 0, 1), fy: tnij((p.y - o.y) / o.h, 0, 1) }, ciala: this._ciala(niesione), pary: new Map(), zwroty: new Map(), ...dodatki,
    };
  }
  // Ciała styku: grupa (bez wejścia) to jedna bryła, rzecz luzem i członek grupy, w którą weszła ręka, to osobne bryły.
  _ciala(niesione) {
    const ciala = [], wGrupach = new Map();
    for (const r of this.rzeczy.values()) {
      if (niesione.has(r.id)) continue;
      if (r.grupa && this.grupy.has(r.grupa) && r.grupa !== this.wejscie) {
        if (!wGrupach.has(r.grupa)) { const c = { ids: [], grupa: r.grupa }; wGrupach.set(r.grupa, c); ciala.push(c); }
        wGrupach.get(r.grupa).ids.push(r.id);
      } else ciala.push({ ids: [r.id] });
    }
    return ciala.filter((c) => !c.ids.some((i) => niesione.has(i)));
  }
  _przyciag(g, z, r, boki, rowne = false) {
    g.linie = []; g.odstepy = []; if (!(this.u.przyciaganie > 0) || z.ctrl || (z.alt && !rowne) || !r) return null; // Ctrl albo Alt w trakcie ruchu: bez przyciągania
    const k = this.kam.k, inne = [...this.rzeczy.values()].filter((x) => !g.niesione.has(x.id)).map((x) => g.przed.get(x.id));
    const w = przyciagnij(r, inne, { tol: this.u.przyciaganie / k, odstep: this.u.odstepPrzyciagania, zasieg: 420 / k, obok: 60 / k, boki, rowne }); g.linie = w.linie;
    // równe odstępy trzech w rzędzie (twarz podaje rachunek): biorą oś, na której krawędzie nie mają nic bliższego
    const e = !rowne && this.u.rowneOdstepy ? this.u.rowneOdstepy(r, inne, { tol: this.u.przyciaganie / k }) : null;
    if (e) for (const os of ['x', 'y']) { const d = e['d' + os]; if (d == null || (g.linie.some((l) => l.os === os) && Math.abs(w['d' + os]) <= Math.abs(d) + 0.5)) continue; w['d' + os] = d; g.linie = g.linie.filter((l) => l.os !== os); g.odstepy.push(...e.odstepy.filter((o) => o.os === os)); }
    return w;
  }
  _przesunNiesione(dx, dy) {
    const g = this.gest;
    for (const id of g.niesione) { const p = g.przed.get(id), r = this.rzeczy.get(id); r.x = p.x + dx; r.y = p.y + dy; }
    for (const [id, s0] of g.gniazdaPrzed) if (g.grupyNiesione.has(s0.grupa)) { const s = this.gniazda.get(id); if (s) { s.x = s0.x + dx; s.y = s0.y + dy; } }
    this._styk();
  }
  _rozmiarZ(przed, uchwyt, dx, dy, { shift, alt } = {}, minW = this.u.minW, minH = this.u.minH) {
    const e = uchwyt.includes('e'), w = uchwyt.includes('w'), s = uchwyt.includes('s'), n = uchwyt.includes('n');
    let gx = e ? dx : w ? -dx : 0, gy = s ? dy : n ? -dy : 0;
    if (alt) { gx *= 2; gy *= 2; }
    let W = przed.w + gx, H = przed.h + gy;
    if (shift) {
      let sk;
      if ((e || w) && (s || n)) sk = Math.abs(W / przed.w - 1) >= Math.abs(H / przed.h - 1) ? W / przed.w : H / przed.h;
      else if (e || w) sk = W / przed.w;
      else sk = H / przed.h;
      const skMin = Math.max(minW / przed.w, minH / przed.h);
      const s0 = Math.max(sk, skMin);
      W = przed.w * s0; H = przed.h * s0;
    } else { W = Math.max(minW, W); H = Math.max(minH, H); }
    // kotwica: przeciwległa krawędź stoi; krawędź bez ruchu w tej osi rośnie od środka; Alt: zawsze od środka
    const x = alt || !(e || w) ? przed.x + (przed.w - W) / 2 : w ? przed.x + przed.w - W : przed.x;
    const y = alt || !(s || n) ? przed.y + (przed.h - H) / 2 : n ? przed.y + przed.h - H : przed.y;
    return { x, y, w: W, h: H };
  }
  _styk() {
    const g = this.gest;
    for (const c of g.ciala) for (const id of c.ids) Object.assign(this.rzeczy.get(id), g.przed.get(id));
    if (!this.u.styk) return;
    const m = this.u.odstepStyku;
    const kier = (d, v) => (d > 0 ? 1 : d < 0 ? -1 : v >= 0 ? 1 : -1);
    const prost = (c) => obrys(c.ids.map((i) => this.rzeczy.get(i)));
    const prostPrzed = (c) => obrys(c.ids.map((i) => g.przed.get(i)));
    // Rzecz wracająca do swojej grupy nie odpycha tej grupy, inaczej gniazdo uciekałoby jej spod ręki.
    const niesione = [...g.niesione].map((i) => ({ klucz: 'n:' + i, r: this.rzeczy.get(i), przed: g.przed.get(i), swoja: this.gniazda.get(i)?.grupa }));
    // Odstęp pary: najwyżej odstepStyku, ale nie więcej, niż było przed gestem (inaczej samo złapanie odpychałoby
    // sąsiadów stojących bliżej). Para, która już na siebie nachodziła, nie pcha się wcale.
    const odstep = (kA, kB, a0, b0) => {
      const k = kA < kB ? kA + '|' + kB : kB + '|' + kA;
      if (!g.pary.has(k)) g.pary.set(k, nachodza(a0, b0) ? -1 : Math.min(m, luka(a0, b0)));
      return g.pary.get(k);
    };
    const wybierzZwrot = (p, rc, b0, nx, ny) => {
      const a0 = p.przed, a = srodek(p.r), b = srodek(rc);
      const sepX = b0.x >= a0.x + a0.w ? 1 : a0.x >= b0.x + b0.w ? -1 : 0;
      const sepY = b0.y >= a0.y + a0.h ? 1 : a0.y >= b0.y + b0.h ? -1 : 0;
      if (sepY !== 0 && sepX === 0 && Math.abs(p.r.y - a0.y) >= Math.abs(p.r.x - a0.x)) return { os: 'y', znak: sepY };
      if (sepX !== 0 && sepY === 0 && Math.abs(p.r.x - a0.x) >= Math.abs(p.r.y - a0.y)) return { os: 'x', znak: sepX };
      return nx < ny ? { os: 'x', znak: kier(b.x - a.x, this.v.x) } : { os: 'y', znak: kier(b.y - a.y, this.v.y) };
    };
    const ruszone = new Set(), aktywneZwroty = new Set();
    for (let it = 0; it < this.u.przejsciaStyku; it++) {
      let cos = false;
      for (const c of g.ciala) {
        const kc = 'c:' + c.ids[0], b0 = prostPrzed(c);
        let rc = prost(c);
        const pchajace = niesione.filter((p) => !(c.grupa && p.swoja === c.grupa));
        for (const d of g.ciala) if (d !== c && ruszone.has(d)) pchajace.push({ klucz: 'c:' + d.ids[0], r: prost(d), przed: prostPrzed(d) });
        for (const p of pchajace) {
          const o = odstep(p.klucz, kc, p.przed, b0);
          if (o < 0) continue;
          const a = srodek(p.r), b = srodek(rc);
          const nx = (p.r.w + rc.w) / 2 + o - Math.abs(a.x - b.x), ny = (p.r.h + rc.h) / 2 + o - Math.abs(a.y - b.y);
          const kz = p.klucz + '->' + kc;
          if (nx <= 1e-9 || ny <= 1e-9) continue;
          let zw = g.zwroty.get(kz);
          if (!zw) {
            zw = wybierzZwrot(p, rc, b0, nx, ny);
            g.zwroty.set(kz, zw);
          }
          aktywneZwroty.add(kz);
          const wciecie = zw.os === 'y'
            ? (zw.znak < 0 ? (rc.y + rc.h + o) - p.r.y : (p.r.y + p.r.h + o) - rc.y)
            : (zw.znak < 0 ? (rc.x + rc.w + o) - p.r.x : (p.r.x + p.r.w + o) - rc.x);
          if (wciecie <= 1e-9) continue;
          const ddx = zw.os === 'x' ? zw.znak * wciecie : 0, ddy = zw.os === 'y' ? zw.znak * wciecie : 0;
          for (const id of c.ids) { const r = this.rzeczy.get(id); r.x += ddx; r.y += ddy; }
          rc = prost(c); ruszone.add(c); cos = true;
        }
      }
      if (!cos) break;
    }
    for (const kz of [...g.zwroty.keys()]) if (!aktywneZwroty.has(kz)) g.zwroty.delete(kz);
  }
  _predkosc(z, poprzedni) {
    const t = ok(z.t) ? z.t : null;
    if (t != null && this.ostatniRuch != null && t > this.ostatniRuch) {
      const dt = Math.min(64, t - this.ostatniRuch);
      const vx = (z.sx - poprzedni.sx) / dt, vy = (z.sy - poprzedni.sy) / dt;
      this.v = { x: this.v.x * 0.5 + vx * 0.5, y: this.v.y * 0.5 + vy * 0.5 };
    }
    this.ostatniRuch = t;
  }
  // Docelowy przechył niesionych (stopnie, dodatni zgodnie z ruchem wskazówek zegara, jak CSS rotate). Wynika z miejsca
  // chwytu: ramię od chwytu do środka razy opór ruchu. Chwyt w środku nie obraca wcale; wyłącznik w ustawieniach.
  przechylCel() {
    const g = this.gest;
    if (!this.u.przechyl || !g || !(g.rodzaj === 'ruch' || g.rodzaj === 'chwytG')) return 0;
    const rx = 0.5 - g.chwyt.fx, ry = 0.5 - g.chwyt.fy; // od chwytu do środka, w ułamkach rozmiaru
    return tnij(this.u.przechylSila * (ry * this.v.x - rx * this.v.y), -this.u.przechylMax, this.u.przechylMax);
  }
  // Krok czasu z pętli klatek twarzy: przechył dochodzi do celu, prędkość gaśnie, gdy wskaźnik stoi.
  krok(dtMs) {
    const dt = ok(dtMs) && dtMs > 0 ? Math.min(dtMs, 100) : 16;
    this.v = { x: this.v.x * Math.exp(-dt / 90), y: this.v.y * Math.exp(-dt / 90) };
    const cel = this.przechylCel(), p0 = this.przechyl;
    this.przechyl += (cel - this.przechyl) * (1 - Math.exp(-dt / 70));
    if (Math.abs(this.przechyl) < 0.01 && cel === 0) this.przechyl = 0;
    if (this.przechyl !== p0) this._zmiana();
  }
  wLocie() { return !!this.gest || this.przechyl !== 0; }

  _zakonczPrzesuniecie() {
    const g = this.gest;
    if (!g) return;
    const przed = g.migawka, stanPrzed = g.grupyPrzed;
    if (g.rodzaj !== 'rozmiar') this._grupyPoRuchu(g);
    this.gest = null;
    this.v = { x: 0, y: 0 };
    const co = { ruch: 'przesun', chwytG: 'przesun', strzalka: 'przesun', rozmiar: 'rozmiar' }[g.rodzaj] || g.rodzaj;
    this._zapiszAkt(co, stanPrzed, przed);
  }
  // Po puszczeniu: członek wyniesiony poza obrys swojej grupy wychodzi z niej i zostawia gniazdo; rzecz położona na
  // swoim gnieździe wraca do grupy na dokładnie dawne miejsce. Do cudzej grupy nic nie wpada samo (od tego jest Ctrl+G).
  _grupyPoRuchu(g) {
    const niesione = [...g.niesione];
    for (const id of niesione) {
      const r = this.rzeczy.get(id), gid = r.grupa;
      if (gid && gid === this.wejscie) {
        const grupa = this.grupy.get(gid), reszta = grupa.czlonkowie.filter((i) => !g.niesione.has(i));
        if (!reszta.length) continue; // niesiona cała grupa
        const o = powieksz(obrys(reszta.map((i) => g.przed.get(i))), this.u.margGrupy);
        if (zawiera(o, srodek(r))) continue;
        grupa.czlonkowie = grupa.czlonkowie.filter((i) => i !== id);
        r.grupa = null;
        this.gniazda.set(id, { grupa: gid, ...g.przed.get(id) });
      } else if (!gid && this.gniazda.has(id)) {
        const s = this.gniazda.get(id);
        if (this.grupy.has(s.grupa) && czesc(r, s) >= this.u.powrot * pole(s)) {
          Object.assign(r, kopia(s)); // dokładnie dawne miejsce
          r.grupa = s.grupa;
          this.grupy.get(s.grupa).czlonkowie.push(id);
          this.gniazda.delete(id);
        }
      }
    }
    if (this.wejscie && this.grupy.has(this.wejscie) && niesione.every((i) => this.rzeczy.get(i).grupa !== this.wejscie) && [...this.zazn].every((i) => this.rzeczy.get(i)?.grupa !== this.wejscie)) this.wejscie = null;
  }

  // --- akty i cofanie ---------------------------------------------------------------------------------------------
  _zapiszAkt(co, stanPrzed, migawkaPrzed) {
    const zmiany = [];
    for (const r of this.rzeczy.values()) {
      const a = stanPrzed.get(r.id);
      if (!a) continue;
      const po = { ...kopia(r), grupa: r.grupa };
      if (!rowne(a, po) || a.grupa !== po.grupa) zmiany.push({ id: r.id, przed: a, po });
    }
    const migawkaPo = this._migawkaGrup();
    const grupyZmienione = JSON.stringify(migawkaPrzed) !== JSON.stringify(migawkaPo);
    this._zmiana();
    if (!zmiany.length && !grupyZmienione) return null;
    const akt = { co, zmiany, ...(grupyZmienione ? { grupy: { przed: migawkaPrzed, po: migawkaPo } } : {}) };
    this.wstecz.push(akt);
    if (this.wstecz.length > this.u.maxAktow) this.wstecz.shift();
    this.naprzod = [];
    this._oglos(akt);
    return akt;
  }
  _oglos(akt) { for (const fn of this.sluchacze) { try { fn(akt); } catch { /* słuchacz twarzy nie zatrzymuje ręki */ } } }
  _zastosuj(akt, strona) {
    for (const z of akt.zmiany) { const r = this.rzeczy.get(z.id); if (r) { Object.assign(r, kopia(z[strona])); r.grupa = z[strona].grupa; } }
    if (akt.grupy) this._przywrocGrupy(akt.grupy[strona]);
    else for (const z of akt.zmiany) { // same położenia: grupy bez zmian
      const r = this.rzeczy.get(z.id); if (r) r.grupa = z[strona].grupa;
    }
  }
  cofnij() {
    if (this.gest) this.anulowanie();
    const akt = this.wstecz.pop();
    if (!akt) return null;
    this._zastosuj(akt, 'przed');
    this.naprzod.push(akt);
    const odwrotny = { co: 'cofnij:' + akt.co, zmiany: akt.zmiany.map((z) => ({ id: z.id, przed: z.po, po: z.przed })), ...(akt.grupy ? { grupy: { przed: akt.grupy.po, po: akt.grupy.przed } } : {}) };
    this._zmiana(); this._oglos(odwrotny);
    return odwrotny;
  }
  ponow() {
    if (this.gest) this.anulowanie();
    const akt = this.naprzod.pop();
    if (!akt) return null;
    this._zastosuj(akt, 'po');
    this.wstecz.push(akt);
    const znow = { ...akt, co: 'ponow:' + akt.co };
    this._zmiana(); this._oglos(znow);
    return znow;
  }
  // Cały układ naraz jako jeden akt (8 XII 2026, Opus czatu; wiersz R10 jego 100%, jego słowa z 13 X: „zawsze dało się
  // naprawić odzyskać, zresetować”). Twarz podaje położenia (np. układ startowy od agentów), ręka kładzie je jednym aktem,
  // więc Ctrl+Z oddaje dokładnie to, co było przed. Grupy zostają, jak były; rzeczy spoza listy stoją. Zwraca akt albo
  // null, gdy nic się nie zmieniło.
  ustawUklad(lista, co = 'uklad') {
    if (this.gest) this.anulowanie();
    const stanPrzed = this._grupyRzeczy(), przed = this._migawkaGrup();
    for (const r of Array.isArray(lista) ? lista : []) {
      const x = r && this.rzeczy.get(r.id);
      if (x && okRect(r)) Object.assign(x, kopia(r));
    }
    return this._zapiszAkt(co, stanPrzed, przed);
  }
  // Zaznaczenie z zewnątrz (menu twarzy, np. „zaznacz całą rodzinę”): tylko znane rzeczy, wyjście z grupy, w którą weszła
  // ręka, bez gestu i bez aktu.
  zaznacz(ids) {
    if (this.gest) return false;
    this.zazn = new Set((Array.isArray(ids) ? ids : []).filter((id) => this.rzeczy.has(id) || this.grupy.has(id)));
    this.wejscie = null;
    this._oczyscZaznaczenie();
    this._zmiana();
    return true;
  }

  // --- stan dla twarzy --------------------------------------------------------------------------------------------
  stan() {
    const g = this.gest;
    const niesione = g && g.niesione ? g.niesione : new Set();
    const rzeczy = this.kolejnosc.map((id) => {
      const r = this.rzeczy.get(id);
      const potracona = !!(g && g.przed && !niesione.has(id) && !rowne(r, g.przed.get(id)));
      return { id, ...kopia(r), grupa: r.grupa, zaznaczona: this.zazn.has(id), niesiona: niesione.has(id), potracona, najechana: this.najechana === id };
    });
    const grupy = [...this.grupy.values()].map((x) => ({ id: x.id, czlonkowie: [...x.czlonkowie], obrys: this.obrysGrupy(x.id), zaznaczona: this.zazn.has(x.id), wejscie: this.wejscie === x.id }));
    const uchwyty = [];
    if (!g && this.zazn.size === 1) {
      const [id] = this.zazn;
      const prost = this.prostokat(id);
      if (prost) {
        const e = this.naEkran(prost);
        const xs = { w: e.x, '': e.x + e.w / 2, e: e.x + e.w }, ys = { n: e.y, '': e.y + e.h / 2, s: e.y + e.h };
        for (const v of ['n', '', 's']) for (const h of ['w', '', 'e']) if (v + h) uchwyty.push({ uchwyt: v + h, sx: xs[h], sy: ys[v] });
      }
    }
    let ramka = null;
    if (g && g.rodzaj === 'ramka') ramka = { x: Math.min(g.start.sx, g.teraz.sx), y: Math.min(g.start.sy, g.teraz.sy), w: Math.abs(g.teraz.sx - g.start.sx), h: Math.abs(g.teraz.sy - g.start.sy) };
    let chwyt = null, odczyt = null;
    if (g && niesione.size && g.rodzaj !== 'rozmiar') {
      const o = obrys([...niesione].map((i) => this.rzeczy.get(i)));
      const e = this.naEkran(o);
      chwyt = { sx: e.x + g.chwyt.fx * e.w, sy: e.y + g.chwyt.fy * e.h };
    }
    if (this.u.wspolrzedne && g && niesione.size) { const o = obrys([...niesione].map((i) => this.rzeczy.get(i))); odczyt = { x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w), h: Math.round(o.h) }; }
    return {
      wersja: this.wersja, tryb: g ? (g.rodzaj === 'moze' ? 'spoczynek' : g.rodzaj) : 'spoczynek', kamera: { ...this.kam },
      rzeczy, grupy, gniazda: [...this.gniazda].map(([id, s]) => ({ id, ...s })), zaznaczone: [...this.zazn], wejscie: this.wejscie,
      uchwyty, ramka, przechyl: this.przechyl, chwyt, odczyt,
      chwytG: g && g.rodzaj === 'chwytG' ? { os: g.os, liczba: g.liczba } : null,
      daSieCofnac: this.wstecz.length > 0, daSiePonowic: this.naprzod.length > 0,
    };
  }
}
