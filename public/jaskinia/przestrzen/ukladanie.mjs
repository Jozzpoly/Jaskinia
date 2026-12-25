// Układanie na pulpicie (25 XII 2026, noc). Status: próba. Czyste rachunki, bez DOM: ramki z jego ręki, „Ułóż według”, „Rozsuń nachodzące”,
// siatka, równe odstępy, sąsiad dla strzałek. Sprawdzian: worker/przestrzen-ukladanie.test.mjs, ręka: proby/reka/ukladanie-pulpit.cjs.
//
// Ramka to wpis w `uklad.grupy` z polem `rama` {x, y, w, h}; grupy bez `rama` należą do silnika ręki (sklejone). Jozz, 24 XII:
// „bez rodziny, też jest jebana rodziną, grupą sklejona ze sobą”, więc ramka nie skleja niczego: należy do niej to, co w niej leży.

export const NAGLOWEK = 32, MARGINES = 14, ODSTEP = 14, SIATKA = 24;
export const MIN_RAMKI = { w: 120, h: 80 };
export const ROZMIARY = { male: [96, 76], srednie: [150, 118], duze: [236, 180] };

const nachodza = (a, b, g = 0) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
export const srodekW = (r, ramka) => r.x + r.w / 2 >= ramka.x && r.x + r.w / 2 <= ramka.x + ramka.w && r.y + r.h / 2 >= ramka.y && r.y + r.h / 2 <= ramka.y + ramka.h;
export const obrys = (L) => { if (!L.length) return null; const x = Math.min(...L.map((r) => r.x)), y = Math.min(...L.map((r) => r.y)); return { x, y, w: Math.max(...L.map((r) => r.x + r.w)) - x, h: Math.max(...L.map((r) => r.y + r.h)) - y }; };

export const jestRama = (g) => !!(g && g.rama && [g.rama.x, g.rama.y, g.rama.w, g.rama.h].every(Number.isFinite));
export const ramkaWokol = (L) => { const o = obrys(L); return o && { x: Math.round(o.x - MARGINES), y: Math.round(o.y - NAGLOWEK - MARGINES / 2), w: Math.round(Math.max(MIN_RAMKI.w, o.w + 2 * MARGINES)), h: Math.round(Math.max(MIN_RAMKI.h, o.h + NAGLOWEK + MARGINES * 1.5)) }; };

// Kto w której ramce leży: liczy się środek kafla, a gdy ramki zachodzą na siebie, wygrywa najmniejsza. Zwinięta trzyma tych, których miała w chwili zwinięcia.
export function czlonkowieRam(ramy, prostokaty) {
  const wyn = new Map(ramy.map((g) => [g.id, []])), zajete = new Set();
  for (const g of ramy) if (g.zwinieta) for (const id of g.czlonkowie || []) if (prostokaty.has(id) && !zajete.has(id)) { wyn.get(g.id).push(id); zajete.add(id); }
  const otwarte = ramy.filter((g) => !g.zwinieta).sort((a, b) => a.rama.w * a.rama.h - b.rama.w * b.rama.h);
  for (const [id, r] of prostokaty) { if (zajete.has(id)) continue; const g = otwarte.find((x) => srodekW(r, x.rama)); if (g) wyn.get(g.id).push(id); }
  return wyn;
}

// „Ułóż według”: kolumnami od lewej, z góry na dół; `grupa(a)` (np. rodzina) zaczyna nową kolumnę. Kolumna omija przeszkody (ramki, kafle, których nie rusza).
export function ulozWKolumny(L, { x, y, wys, odstep = ODSTEP, porownaj = null, grupa = null, przeszkody = [] }) {
  const lista = porownaj ? [...L].sort(porownaj) : [...L];
  if (grupa) lista.sort((a, b) => String(grupa(a)).localeCompare(String(grupa(b)), 'pl')); // sortowanie stabilne: w grupie zostaje porządek
  const wyn = new Map(); let cx = x, cy = y, szer = 0, poprzednia;
  const nowaKolumna = () => { cx += szer + odstep; cy = y; szer = 0; };
  for (const r of lista) {
    const g = grupa ? String(grupa(r)) : ''; if (poprzednia !== undefined && g !== poprzednia && cy > y) nowaKolumna(); poprzednia = g;
    for (let i = 0; i < 400; i++) {
      if (cy + r.h > y + wys && cy > y) { nowaKolumna(); continue; }
      const p = przeszkody.find((q) => nachodza({ x: cx, y: cy, w: r.w, h: r.h }, q, odstep - 1));
      if (!p) break;
      cy = p.y + p.h + odstep;
      if (cy + r.h > y + wys) { if (!szer) cx = Math.max(cx + 24, p.x + p.w + odstep); else nowaKolumna(); cy = y; }
    }
    wyn.set(r.id, { x: Math.round(cx), y: Math.round(cy) }); cy += r.h + odstep; szer = Math.max(szer, r.w);
  }
  return wyn;
}

// „Rozsuń nachodzące”: kto na nikogo nie wchodzi, stoi. Z nachodzących większy zostaje, a każdy następny idzie w najbliższe wolne miejsce.
export function rozsun(L, { odstep = 8, stale = [] } = {}) {
  const wszystkie = [...L], koliduje = (a) => wszystkie.some((b) => b !== a && nachodza(a, b)) || stale.some((b) => nachodza(a, b));
  const stoja = [...stale, ...wszystkie.filter((r) => !koliduje(r))], ida = wszystkie.filter(koliduje).sort((a, b) => b.w * b.h - a.w * a.h || a.y - b.y || a.x - b.x), wyn = new Map();
  for (const r of ida) {
    const wolne = (p) => !stoja.some((b) => nachodza({ x: p.x, y: p.y, w: r.w, h: r.h }, b));
    let naj = wolne(r) ? { x: r.x, y: r.y, d: 0 } : null;
    if (!naj) {
      const xs = [r.x, ...stoja.flatMap((b) => [b.x - r.w - odstep, b.x + b.w + odstep])], ys = [r.y, ...stoja.flatMap((b) => [b.y - r.h - odstep, b.y + b.h + odstep])];
      for (const x of xs) for (const y of ys) { const d = Math.hypot(x - r.x, y - r.y); if ((!naj || d < naj.d) && wolne({ x, y })) naj = { x, y, d }; }
    }
    if (!naj) naj = { x: r.x, y: r.y, d: 0 };
    stoja.push({ x: naj.x, y: naj.y, w: r.w, h: r.h }); if (naj.d > 0.5) wyn.set(r.id, { x: naj.x, y: naj.y });
  }
  return wyn;
}

export const doSiatki = (p, krok = SIATKA) => ({ x: Math.round(p.x / krok) * krok, y: Math.round(p.y / krok) * krok });

// Równe odstępy trzech w rzędzie (albo w kolumnie): niesiony staje w tym samym odstępie co dwaj sąsiedzi, po ich stronie albo dokładnie w środku między nimi.
// Oddaje {dx, dy, odstepy: [{os, od, do, poz}]}; dx albo dy = null, gdy na tej osi nic nie pasuje.
export function rowneOdstepy(r, inne, { tol }) {
  const wyn = { dx: null, dy: null, odstepy: [] };
  for (const [os, p, d, q, e] of [['x', 'x', 'w', 'y', 'h'], ['y', 'y', 'h', 'x', 'w']]) {
    const rzad = inne.filter((b) => Math.min(b[q] + b[e], r[q] + r[e]) - Math.max(b[q], r[q]) > 0.4 * Math.min(b[e], r[e])).sort((a, b) => a[p] - b[p]);
    let naj = null;
    const probuj = (cel, odcinki) => { const o = cel - r[p]; if (Math.abs(o) <= tol && (!naj || Math.abs(o) < Math.abs(naj.o))) naj = { o, odcinki }; };
    for (let i = 0; i + 1 < rzad.length; i++) {
      const a = rzad[i], b = rzad[i + 1], luka = b[p] - (a[p] + a[d]);
      if (luka < 0) continue;
      const po = b[p] + b[d] + luka, przed = a[p] - luka - r[d], srodek = a[p] + a[d] + (luka - r[d]) / 2;
      probuj(po, [[a[p] + a[d], b[p]], [b[p] + b[d], po]]);
      probuj(przed, [[przed + r[d], a[p]], [a[p] + a[d], b[p]]]);
      if (luka >= r[d]) probuj(srodek, [[a[p] + a[d], srodek], [srodek + r[d], b[p]]]);
    }
    if (naj) { wyn['d' + os] = naj.o; const poz = r[q] + r[e] / 2; for (const [od, doo] of naj.odcinki) wyn.odstepy.push({ os, od, do: doo, poz }); }
  }
  return wyn;
}

// Sąsiad w kierunku (dx, dy): najpierw ten, który leży w tym samym pasie, potem najbliższy; odchylenie w poprzek liczy się potrójnie.
export function najblizszy(prostokaty, id, dx, dy) {
  const a = prostokaty.get(id); if (!a) return null;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2; let naj = null, nw = Infinity;
  for (const [j, b] of prostokaty) {
    if (j === id) continue;
    const vx = b.x + b.w / 2 - ax, vy = b.y + b.h / 2 - ay, wzdluz = vx * dx + vy * dy;
    if (wzdluz <= 1) continue;
    const wPasie = dx ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0 : Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0;
    const w = wzdluz + 3 * Math.abs(vx * dy - vy * dx) + (wPasie ? 0 : 10000);
    if (w < nw) { nw = w; naj = j; }
  }
  return naj;
}

// Pisanie liter skacze do nazwy: najpierw od tego, który jest pod fokusem (ta sama litera kolejny raz idzie dalej), bez względu na polskie znaki.
const gola = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
export function skokPoLiterach(lista, fokus, pisane) {
  if (!pisane) return null;
  const jedna = [...pisane].every((c) => c === pisane[0]), fraza = gola(jedna ? pisane[0] : pisane), L = [...lista].sort((a, b) => gola(a.nazwa).localeCompare(gola(b.nazwa), 'pl'));
  const i = L.findIndex((r) => r.id === fokus), od = i < 0 ? 0 : jedna ? i + 1 : i;
  for (let k = 0; k < L.length; k++) { const r = L[(od + k) % L.length]; if (gola(r.nazwa).startsWith(fraza)) return r.id; }
  return null;
}
