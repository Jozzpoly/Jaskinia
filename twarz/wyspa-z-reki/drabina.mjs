// Drabina jakości karty graficznej dla „Wyspy z ręki” (wyodrębniona z okno.mjs, 27 XII 2026).
// Zaczyna skromnie (kostka 25 cm, mały obraz, bez odbić) i dokłada, dopóki karta oddaje klatkę szybko.
// Kluczowa granica: opóźnienie głównego wątku między rAF-ami (np. ładowanie strony, puszczenie pędzla, callbacki murarza)
// daje clientWaitSync === ALREADY_SIGNALED w pierwszym sprawdzeniu (`pewny === false`), więc nie jest dowodem wolnej karty
// i nie może zbić GTX 1080 do ćwierci rozdzielczości na minutę. Chwilowe paczki z murarza (`dostawa`) też nie karzą karty
// za trzy cięższe klatki z rzędu, ale prawdziwie za słaba karta (async `TIMEOUT_EXPIRED` albo ciężkie synchroniczne rysowanie)
// schodzi w dół tak samo niezawodnie jak wcześniej.
export const DRABINA = [[2, 0.25], [2, 0.35], [2, 0.5], [2, 0.75], [2, 1], [1, 1], [0, 1]];

export function utworzDrabine({ pelna = false, stalaSkala = 0, naZmiane = null } = {}) {
  const stala = +stalaSkala || !!pelna;
  let szczebel = 2;
  let [oszcz, skala] = pelna ? [0, 1] : [2, stala || 0.5];
  let dobre = 0, zle = 0, sufit = 99, sufitDo = 0, kara = 4000, nowy = 2;

  const naSzczebel = (n) => {
    const cel = Math.min(DRABINA.length - 1, Math.max(0, n));
    if (cel === szczebel) return false;
    szczebel = cel;
    const byl = oszcz;
    [oszcz, skala] = DRABINA[szczebel];
    nowy = 2;
    if (naZmiane) naZmiane({ oszcz, skala, szczebel, zmienilOszcz: oszcz !== byl });
    return true;
  };

  // `ms`: czas rysowania karty bez czasu strony; `strona`: czas strony podczas lotu klatki;
  // `pewny`: true, gdy karta naprawdę kazała czekać (TIMEOUT_EXPIRED) albo samo obraz.klatka() trwało > 58 ms;
  // `dostawa`: true, gdy w locie lub tuż przed klatką płynęły kawałki/bryły z murarza.
  function krok(ms, strona, { pewny = true, dostawa = false, teraz = 0 } = {}) {
    if (stala) return false;
    if (nowy > 0) { nowy--; return false; }
    if (ms > 58) {
      if (!pewny) { zle = 0; return false; } // spóźniony rAF bez czekania na GPU: brak pomiaru karty, przerywa serię i nie zbija jakości
      dobre = 0;
      if (szczebel === 0) { zle = 0; return false; } // na samym dnie nie ma dokąd zejść — nie podbijamy kary do 60 s
      const lagod = dostawa && szczebel > 2;
      const prog = lagod ? (ms > 240 ? 4 : 12) : (ms > 300 ? 2 : 3);
      if (++zle < prog) return false;
      zle = 0;
      sufit = szczebel;
      sufitDo = teraz + (kara = Math.min(kara * 2, 60000));
      return naSzczebel(szczebel - (!lagod && ms > 300 ? 2 : 1));
    }
    zle = 0;
    if (strona > 12) return false;
    if (ms > 40) dobre = 0;
    else if (++dobre >= 4 && szczebel < DRABINA.length - 1 && (teraz > sufitDo || szczebel + 1 < sufit)) {
      dobre = 0;
      return naSzczebel(szczebel + 1);
    }
    return false;
  }

  return {
    krok,
    get oszcz() { return oszcz; },
    get skala() { return skala; },
    get szczebel() { return szczebel; },
    get sufit() { return sufit; },
    get sufitDo() { return sufitDo; },
    get kara() { return kara; },
    get stala() { return stala; },
  };
}
