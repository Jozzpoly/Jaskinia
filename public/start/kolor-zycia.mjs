// Kolor życia na Starcie (2 XII 2026, Opus czatu): rampa od zieleni (żyje) do błękitu (dawno), jak na starej mapie
// działek (stara Jaskinia, src/jaskinia/jaskinia.css: --g5…--g1, z osobnym tuszem na każdym stopniu). Do 2 XII płyta
// brała tylko 6–36% zieleni na tle płyty: odległość barw między najświeższym a najstarszym projektem była 39 (stara 176),
// a ślepa ręka nie odróżniała stopni legendy (rundy/2026-11-17-wizualnosc.md, § „2 XII 2026”).
// Czyste rachunki na zapisie #rrggbb, bez DOM: Start podaje barwy z motywu (zmienne CSS), tu wychodzą barwy kafelka.

const rgb = (hex) => { const m = /^#?([0-9a-f]{6})/i.exec(String(hex || '').trim()); const n = m ? parseInt(m[1], 16) : 0x808080; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = ([r, g, b]) => '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
export const mieszajHex = (a, b, k) => { const A = rgb(a), B = rgb(b), t = Math.max(0, Math.min(1, k)); return hex(A.map((x, i) => x + (B[i] - x) * t)); };
// Luminancja i kontrast według WCAG 2.
const lin = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const luminancja = (h) => { const [r, g, b] = rgb(h); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export const kontrast = (a, b) => { const x = luminancja(a), y = luminancja(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const odleglosc = (a, b) => { const A = rgb(a), B = rgb(b); return Math.round(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2])); };

// Barwy kafelka dla żywości z (0…1, null = bez daty) i palety { plyta, zywe, dawne, tekst, tlo }:
// pas = czysta barwa rampy, plyta = ta sama barwa przesunięta w jasności tak, żeby tusz (tekst albo tło motywu, który
// daje większy kontrast) miał co najmniej 4,5:1, tusz i cichy (wiersz na dole, 3:1).
export function barwyZycia(z, k, minimum = 4.5) {
  if (z === null || z === undefined) return { plyta: k.plyta, pas: k.dawne, tusz: k.tekst, cichy: null };
  // świeży koniec: zieleń motywu o 35% bliżej tuszu motywu, czyli ciemniejsza na jasnym (stara mapa: #0b6b36) i jaśniejsza
  // na ciemnym (stara: #8af5a8); pokrętło zieleni dalej rządzi barwą
  const swieze = mieszajHex(k.zywe, k.tekst, 0.35);
  // Pięć stopni jak na starej mapie działek (#2a6189 → #1c827a → #1fa56b → #45d483 → #8af5a8; 6 XII 2026, Opus czatu):
  // błękit dawnego, zieleń morska, zieleń przygaszona ku tłu, zieleń motywu i zieleń świeża. Prosto od błękitu do jasnej
  // zieleni środek szarzał, a po kole barw cała mozaika wychodziła turkusowa; tak żywe świeci, a dawne cofa się w granat.
  const przygaszona = mieszajHex(k.zywe, k.tlo, 0.3);
  const stopnie = [k.dawne, mieszajHex(k.dawne, przygaszona, 0.5), przygaszona, k.zywe, swieze];
  const t = Math.max(0, Math.min(1, z)) * 4, i = Math.min(3, Math.floor(t));
  const pas = mieszajHex(stopnie[i], stopnie[i + 1], t - i);
  const tusz = kontrast(pas, k.tekst) >= kontrast(pas, k.tlo) ? k.tekst : k.tlo;
  // tusz ciemny: płyta jaśnieje (ku tłu przeciwnemu tuszowi), tusz jasny: ciemnieje; po 5% aż do progu
  const ku = tusz === k.tekst ? k.tlo : k.tekst;
  let plyta = pas;
  for (let i = 1; i <= 20 && kontrast(plyta, tusz) < minimum; i++) plyta = mieszajHex(pas, ku, i * 0.05);
  // cichy tusz (opis, wiersz na dole): najbliżej płyty, przy którym zostaje co najmniej 3:1
  let cichy = tusz;
  for (let i = 1; i <= 8; i++) { const c = mieszajHex(tusz, plyta, i * 0.05); if (kontrast(c, plyta) < 3) break; cichy = c; }
  return { plyta, pas, tusz, cichy };
}
