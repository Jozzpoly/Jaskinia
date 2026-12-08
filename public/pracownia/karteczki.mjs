// Karteczki na Ścianie Pracowni: czyste funkcje bez DOM (8 XII 2026, Opus czatu; wiersz R19 jego 100%).
// Jego słowa z 14 X: „może jakieś notatki przyklejone do biurka do płótna itp.”; na nagraniu z 15 X sam przykleja na
// Ścianie karteczkę „Test notatka. pozdro od Jozza :>”. Tekst karteczek leży w pamięci przeglądarki pod jednym kluczem,
// a ich miejsce w ręce Ściany razem z kartami (format: TYMCZASOWE.md, wiersz Pracowni).

export const KARTECZKA = { w: 210, h: 150 };
const ID = /^n:[a-z0-9]{4,16}$/;

// Zapis z pamięci przeglądarki → { id: { tekst, kiedy } }; wszystko, co nie wygląda na karteczkę, odpada po cichu.
export function naprawKarteczki(v) {
  const o = {};
  const z = v && typeof v === 'object' && v.karteczki && typeof v.karteczki === 'object' ? v.karteczki : {};
  for (const [id, k] of Object.entries(z)) {
    if (ID.test(id) && k && typeof k.tekst === 'string') o[id] = { tekst: k.tekst.slice(0, 20000), kiedy: Number(k.kiedy) || 0 };
  }
  return o;
}

export const jestIdKarteczki = (id) => typeof id === 'string' && ID.test(id);

// Pierwsza niepusta linia, przycięta: tak karteczka wygląda z daleka i tak ją nazywa menu.
export const pierwszaLinia = (t) => String(t || '').split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 80) || '…';

// Po ułożeniu kart od nowa żadna karteczka nie zostaje na karcie (stara Jaskinia, 02_PC 03:51: „ReflexBrain zniknął pod
// Test notatka”). Te, które nachodzą na kartę, idą w kolumnę na prawo od kart, w kolejności od góry. Zwraca tylko
// przesunięte karteczki z nowym miejscem.
export function karteczkiNaBok(karty, karteczki, odstep = 24) {
  const nachodzi = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  if (!karty.length) return [];
  const prawo = Math.max(...karty.map((r) => r.x + r.w)) + 60;
  let y = Math.min(...karty.map((r) => r.y));
  return karteczki.filter((n) => karty.some((c) => nachodzi(n, c)))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((n) => { const r = { ...n, x: prawo, y }; y += n.h + odstep; return r; });
}
