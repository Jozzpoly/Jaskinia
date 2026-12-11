// Dane testowe modelu Przestrzeni (worker/przestrzen-model.test.mjs): 29 projektów w 9 rodzinach z rozrzutem miar jak
// w prawdziwych danych (commity od 0 do ok. 2600, część z aktywnością 28 dni, część bez), nazwy zmyślone; plus generator
// N rzeczy z ziarnem. Napisał budowniczy linii Fable, 10 XII 2026.

// Ziarno: mulberry32 (krótki, znany generator; ta sama liczba daje ten sam ciąg).
export function los(ziarno) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RODZINY = [
  { id: 'rod-a', nazwa: 'Silniki' }, { id: 'rod-b', nazwa: 'Gry' }, { id: 'rod-c', nazwa: 'Narzędzia' },
  { id: 'rod-d', nazwa: 'Badania' }, { id: 'rod-e', nazwa: 'Strony' }, { id: 'rod-f', nazwa: 'Muzyka' },
  { id: 'rod-g', nazwa: 'Agenci' }, { id: 'rod-h', nazwa: 'Archiwum' }, { id: 'rod-i', nazwa: 'Szkice' },
];
// [rodzina, commity, aktywność 28 dni, aktywność 90 dni, gałęzie]
const SUROWE = [
  ['rod-a', 2600, 180, 520, 41], ['rod-a', 1400, 96, 310, 22], ['rod-a', 620, 0, 40, 9], ['rod-a', 260, 12, 60, 5], ['rod-a', 95, 0, 0, 2], ['rod-a', 8, 0, 0, 1],
  ['rod-b', 900, 210, 400, 30], ['rod-b', 480, 0, 120, 12], ['rod-b', 120, 33, 80, 4], ['rod-b', 41, 0, 0, 1], ['rod-b', 3, 0, 0, 1],
  ['rod-c', 350, 45, 90, 7], ['rod-c', 210, 0, 0, 3], ['rod-c', 64, 5, 20, 2], ['rod-c', 0, 0, 0, 1],
  ['rod-d', 160, 70, 140, 6], ['rod-d', 33, 0, 0, 1], ['rod-d', 1, 0, 0, 1],
  ['rod-e', 80, 0, 10, 3], ['rod-e', 25, 4, 9, 2], ['rod-e', 0, 0, 0, 1],
  ['rod-f', 50, 0, 0, 2], ['rod-f', 19, 0, 0, 1], ['rod-f', 11, 2, 2, 1],
  ['rod-g', 140, 120, 140, 14], ['rod-g', 6, 6, 6, 1],
  ['rod-h', 14, 0, 0, 1], ['rod-h', 2, 0, 0, 1],
  ['rod-i', 4, 4, 4, 1],
];
const DZIEN = 86400000, TERAZ = Date.UTC(2026, 11, 10, 12);
export const PROJEKTY = SUROWE.map(([rodzina, c, a28, a90, br], i) => ({
  id: 'p' + String(i + 1).padStart(2, '0'),
  nazwa: 'Projekt-' + String(i + 1).padStart(2, '0'),
  rodzina,
  miary: { a28, a90, c, br },
  zycie: new Date(TERAZ - (a28 ? (i % 5) * 3 : 40 + i * 9) * DZIEN).toISOString(),
}));

// N rzeczy: rodzin ok. √N (najwyżej 40), commity log-jednostajnie do 2600, aktywność 28 dni u co trzeciej.
export function generuj(n, ziarno = 1) {
  const r = los(ziarno);
  const ileRodzin = Math.max(1, Math.min(40, Math.round(Math.sqrt(n))));
  const wynik = [];
  for (let i = 0; i < n; i++) {
    const c = r() < 0.08 ? 0 : Math.round(Math.exp(r() * Math.log(2601)) - 1);
    const a28 = r() < 0.33 ? Math.round(r() * Math.min(300, c)) : 0;
    wynik.push({
      id: 'g' + String(i).padStart(4, '0'), nazwa: 'Rzecz-' + i,
      rodzina: 'rod-' + Math.floor(Math.pow(r(), 1.6) * ileRodzin),
      miary: { a28, a90: a28 + Math.round(r() * c * 0.1), c, br: 1 + Math.floor(r() * 10) },
    });
  }
  return wynik;
}

// Przetasowanie z ziarnem (do sprawdzania niezależności od kolejności wejścia).
export function tasuj(lista, ziarno = 7) {
  const r = los(ziarno), a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
