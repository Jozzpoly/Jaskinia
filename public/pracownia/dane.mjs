// Dane Pracowni z Miejsca (8 XII 2026, Opus czatu). Czysta funkcja: spis rzeczy z `/api/srodowisko/spis` → projekty,
// rodziny i gry. Bez pliku biblioteki: od 6 XII obserwator kładzie na `repo/1` wszystko, czego twarz potrzebuje (nazwa,
// tożsamość, życie, ostatni push, commity, gałęzie, aktywność dzień po dniu, strona gry). Sprawdziany: worker/pracownia.test.mjs.
// Zasada nad tym (Z3 jego 100%): co da się zmierzyć, odświeża się samo; agent niczego tu ręcznie nie dopisuje.

// Życie projektu i jego kolejność: zieleń to życie, a czerwień tylko ostrzega (jego słowa z 14 X: „im żywszy projekt tym
// powinien być bardziej zielony, czerwień (…) rolę ostrzegawczą”).
export const ZYCIE = ['żywe', 'stygnące', 'uśpione', 'wstrzymane', 'zakończone', 'puste'];
const wagaZycia = (z) => { const i = ZYCIE.indexOf(z); return i < 0 ? ZYCIE.length : i; };

const liczba = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const tekst = (v) => (typeof v === 'string' ? v.trim() : '');
const czas = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };

// Strona projektu jest grą, jeśli prowadzi poza GitHuba (Pages, Workers) albo do świata z kodem w Miejscu (/gosc/…).
const toGra = (adres) => typeof adres === 'string' && /^(https:\/\/|\/gosc\/)/.test(adres) && !/^https:\/\/github\.com\//.test(adres);

export function zbudujDane(spis) {
  const rzeczy = (spis && Array.isArray(spis.rzeczy) ? spis.rzeczy : []).filter((r) => r && !r.odlozone && typeof r.rodzaj === 'string');
  const rodziny = new Map();
  for (const r of rzeczy) {
    if (!r.rodzaj.startsWith('rodzina/')) continue;
    rodziny.set(r.id, { id: r.id, znak: tekst(r.cechy?.znak) || r.id, nazwa: tekst(r.cechy?.nazwa) || 'Rodzina', pytanie: tekst(r.cechy?.pytanie) });
  }
  const galezie = new Map();
  for (const r of rzeczy) {
    if (!r.rodzaj.startsWith('galaz/') || !r.cechy?.repo) continue;
    if (!galezie.has(r.cechy.repo)) galezie.set(r.cechy.repo, []);
    galezie.get(r.cechy.repo).push({
      nazwa: tekst(r.cechy.nazwa) || '?',
      kiedy: czas(r.cechy.kiedy) || czas(r.zmieniono),
      temat: tekst(r.cechy.temat),
      domyslna: r.cechy.domyslna === true,
      przed: liczba(r.cechy.przed),
      za: liczba(r.cechy.za),
    });
  }
  const projekty = [];
  for (const r of rzeczy) {
    if (!r.rodzaj.startsWith('repo/') && !r.rodzaj.startsWith('projekt/')) continue;
    const c = r.cechy || {};
    const nazwa = tekst(c.nazwa) || tekst(r.tytul) || r.id;
    const strona = tekst(c.strona) || tekst(c.zagraj) || null;
    const dni = c.aktywnosc && typeof c.aktywnosc.dni === 'object' && c.aktywnosc.dni ? c.aktywnosc.dni : {};
    const gal = (galezie.get(r.id) || []).sort((a, b) => b.kiedy - a.kiedy);
    const pr = c.pr_liczby && typeof c.pr_liczby === 'object' ? c.pr_liczby : {};
    projekty.push({
      id: r.id,
      nazwa,
      tytul: tekst(c.ladna_nazwa) || tekst(r.tytul) || nazwa,
      opis: tekst(c.tozsamosc) || tekst(c.opis),
      rodzina: rodziny.has(c.rodzina) ? c.rodzina : null,
      zycie: ZYCIE.includes(c.zycie) ? c.zycie : 'uśpione',
      ostatni: czas(c.ostatni_push),
      utworzone: czas(c.utworzone),
      commity: liczba(c.commity),
      ileGalezi: gal.length || liczba(c.galezie),
      galezie: gal,
      pr: { razem: liczba(pr.razem), otwarte: liczba(pr.otwarte), scalone: liczba(pr.scalone) },
      jezyki: Array.isArray(c.jezyki) ? c.jezyki.filter((j) => Array.isArray(j) && typeof j[0] === 'string').map(([n, u]) => ({ nazwa: n, udzial: liczba(u) })) : [],
      dni,
      zrodlo: tekst(c.adres) || null,
      strona,
      gra: toGra(strona) ? strona : null,
      stanNa: czas(c.stan_na),
    });
  }
  projekty.sort((a, b) => wagaZycia(a.zycie) - wagaZycia(b.zycie) || b.ostatni - a.ostatni || a.tytul.localeCompare(b.tytul, 'pl'));
  return { projekty, rodziny: [...rodziny.values()], akt: Number.isInteger(spis?.akt) ? spis.akt : null };
}

// Ile dni temu, po ludzku („3 godz. temu”, „wczoraj”, „2 mies. temu”); bez daty: pusto.
export function kiedyLudzko(ms, teraz = Date.now()) {
  if (!ms) return '';
  const s = Math.max(0, (teraz - ms) / 1000);
  if (s < 90) return 'przed chwilą';
  if (s < 3600) return `${Math.round(s / 60)} min temu`;
  if (s < 86400) return `${Math.round(s / 3600)} godz. temu`;
  const d = Math.round(s / 86400);
  if (d === 1) return 'wczoraj';
  if (d < 45) return `${d} dni temu`;
  if (d < 365) return `${Math.round(d / 30)} mies. temu`;
  return `${(d / 365).toFixed(1).replace('.', ',')} roku temu`;
}

// Świeżość 0..1 z ostatniego pushu: dziś 1, po pół roku 0. Daje jasność zieleni (pas życia na karcie).
export const swiezosc = (ms, teraz = Date.now()) => (ms ? Math.max(0, Math.min(1, 1 - (teraz - ms) / (180 * 86400000))) : 0);

// Commity dzień po dniu, zsumowane ze wszystkich projektów (albo z jednego): mapa 'RRRR-MM-DD' → liczba.
export function sumaDni(projekty) {
  const m = new Map();
  for (const p of projekty) for (const [d, n] of Object.entries(p.dni || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) m.set(d, (m.get(d) || 0) + liczba(n));
  return m;
}

// G7 (jego słowa z 13 X: „dowiedziałem się że link tysiąca przestał działać xD tylko dzięki jaskini”): jak sprawdzić,
// czy gra żyje. Własny adres i github.io mówią prawdę o odpowiedzi (github.io daje nagłówek dla obcych stron tylko
// stronie, która istnieje, więc 404 wychodzi jako brak odpowiedzi), inne adresy tylko to, czy serwer w ogóle odpowiada.
// github.io bez ukośnika na końcu przekierowuje bez tego nagłówka, więc ukośnik dokładamy sami.
export function jakSprawdzicGre(adres, wlasny = 'https://jaskinia.jozzpoly.workers.dev') {
  if (typeof adres !== 'string' || !adres) return null;
  let u, swojOrigin;
  try { swojOrigin = new URL(wlasny).origin; u = new URL(adres, swojOrigin); } catch { return null; }
  if (u.protocol !== 'https:' && u.origin !== swojOrigin) return null;
  const ghio = u.hostname.endsWith('.github.io');
  const ostatni = u.pathname.split('/').pop();
  if (ghio && ostatni && !ostatni.includes('.')) u.pathname += '/';
  const swoj = u.origin === swojOrigin;
  return { adres: u.href, tryb: swoj ? 'same-origin' : ghio ? 'cors' : 'no-cors', prawda: swoj || ghio };
}
