// Doganianie Miejsca przez Warsztat: czyste funkcje bez DOM i bez sieci (sprawdzian: doganianie.test.mjs).
//
// Po co (7 XII 2026, pomocnik Fable). Do dziś Warsztat po KAŻDYM numerze aktu z kanału na żywo czytał od nowa cały
// opis i cały spis Miejsca (pod jego adresem ok. 2,6 tys. wierszy bazy i 800 KB na raz), także po własnym geście ręki:
// położenie to dwa akty (zapis treści i przesunięcie głowy, worker/miejsce.mjs), kanał ogłasza numer, zanim odpowiedź
// ruchu wróci do strony, a `widzianyAkt` z odpowiedzi przychodził za późno. Zmierzone lokalnie w Edge bez okna:
// jedno przeciągnięcie = 10 zapisów = 20 aktów = jedno pełne czytanie opisu i spisu.
//
// Reguła jak w Starcie (public/start/drzwi.mjs, dogon): po cudzym akcie tylko różnica `spis?odlozone=razem&po=<akt>`,
// włożona do trzymanej mapy rzeczy; całość wtedy, gdy różnica nie jest całą listą, nie ma numeru aktu albo ma numer
// mniejszy od znanego. Własne akty strona zna z odpowiedzi ruchu i nie czyta po nich niczego.

// Rodzaje, których zmiana może zmienić to, co ten czytający w ogóle widzi albo kim jest (obszar i jego ustawienia
// widoczności, uczestnik i jego rola w `opis.czytasz_jako`). Różnica po akcie nie przyniesie rzeczy, które stały się
// widoczne bez własnej zmiany, więc wtedy czytamy całość: opis i spis od nowa.
export const RODZAJE_CALOSCI = ['obszar/', 'uczestnik/', 'wartosc/'];

// Czy zamiast różnicy trzeba przeczytać całość. Oddaje powód (napis) albo null, gdy różnica wystarcza.
export function powodCalosci({ roznica, od, bazaPelna }) {
  if (!bazaPelna) return 'baza strony nie jest całym spisem';
  if (!roznica || roznica.ok === false || !Array.isArray(roznica.rzeczy)) return 'różnica nie przyszła';
  if (roznica.wszystko !== true) return 'różnica nie jest całą listą';
  if (!Number.isInteger(roznica.akt)) return 'różnica bez numeru aktu';
  if (roznica.akt < od) return 'Miejsce ma numer aktu mniejszy niż znany (podmienione?)';
  const r = roznica.rzeczy.find((x) => RODZAJE_CALOSCI.some((p) => String(x?.rodzaj || '').startsWith(p)));
  if (r) return 'zmiana rodzaju ' + r.rodzaj + ' (widoczność albo rola)';
  return null;
}

// Włożenie różnicy do mapy rzeczy (id -> rzecz). Odłożona znika, tak jak znika z pełnego spisu (bez odlozone=razem
// spis odłożonych nie oddaje); przywrócona albo zmieniona wraca w nowej wersji.
export function wlozRoznice(mapa, rzeczy) {
  let zmienione = 0, zdjete = 0;
  for (const r of rzeczy || []) {
    if (!r || typeof r.id !== 'string') continue;
    if (r.odlozone) { if (mapa.delete(r.id)) zdjete++; }
    else { mapa.set(r.id, r); zmienione++; }
  }
  return { zmienione, zdjete };
}

// Lista w kolejności pełnego spisu (serwer: ORDER BY zmieniono DESC, id), bo od kolejności zależy kolejność projektów,
// a od niej domyślny układ kart: po doganianiu ekran ma być taki sam jak po przeładowaniu strony.
export function listaJakSpis(mapa) {
  return [...mapa.values()].sort((a, b) => {
    const za = String(a.zmieniono || ''), zb = String(b.zmieniono || '');
    if (za !== zb) return za < zb ? 1 : -1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

// Licznik aktów, które strona zna: `widziany` to najwyższy numer, do którego włącznie każdy akt jest albo w trzymanych
// danych (przeczytany), albo własny (strona go sama zrobiła i zna jego skutek z odpowiedzi). Własny akt, przed którym
// stoi nieznany cudzy, nie przesuwa licznika: wtedy różnica jest potrzebna i ją czytamy (bierze też własne zmiany, bo
// liczy od `dane`, a nie od `widziany`).
export class ZnaneAkty {
  constructor(akt = 0) { this.dane = Number(akt) || 0; this.widziany = this.dane; this.wlasne = new Set(); }
  // Dane strony są przeczytane do aktu `akt` włącznie. Różnica tylko dosuwa licznik; całość (`calosc: true`) ustawia
  // go na nowo, bo Miejsce podmienione w całości (wwóz) może mieć numer mniejszy niż dotąd znany.
  przeczytane(akt, { calosc = false } = {}) {
    if (!Number.isInteger(akt)) return;
    this.dane = akt;
    this.widziany = calosc ? akt : Math.max(this.widziany, akt);
    this._dosun();
  }
  // Ten zakres aktów zrobiła sama strona (odpowiedź ruchu). Położenie to dziś dwa akty, a odpowiedź podaje numer
  // drugiego (`wersja`), więc wołający podaje zakres [wersja - 1, wersja]. Gdyby kiedyś było ich więcej, nieznany akt
  // przed zakresem zatrzyma licznik i skończy się tanią różnicą, nie błędem.
  wlasny(od, doAktu = od) {
    if (!Number.isInteger(od) || !Number.isInteger(doAktu)) return;
    for (let n = Math.max(od, this.widziany + 1); n <= doAktu; n++) this.wlasne.add(n);
    this._dosun();
  }
  _dosun() {
    for (const n of this.wlasne) if (n <= this.widziany) this.wlasne.delete(n);
    while (this.wlasne.has(this.widziany + 1)) this.wlasne.delete(++this.widziany);
  }
  // Czy po ogłoszeniu tego numeru trzeba cokolwiek czytać.
  trzebaDogonic(akt) { return Number.isInteger(akt) && akt > this.widziany; }
}

// Cały spis: serwer oddaje go kawałkami (do 1000 rzeczy na kawałek, `wszystko: false`, dalej `pomin=<ile już mam>`).
// Do 7 XII 2026 Warsztat czytał tylko pierwszy kawałek, więc dom większy niż 1000 rzeczy pokazałby ucięty, bez słowa
// (pod adresem właściciela było wtedy 744). `czytaj(pomin)` oddaje jeden kawałek albo null.
// Kolejność spisu to `zmieniono DESC`, więc akt, który wejdzie między kawałkami, przesuwa wszystko o jedno miejsce
// i rzecz ze styku kawałków może wypaść, choć sama się nie zmieniła (różnica po akcie jej nie przyniesie). Dlatego
// gdy numer aktu ostatniego kawałka jest inny niż pierwszego, czytamy od nowa, najwyżej kilka razy; jeśli się nie
// uda, oddajemy to, co jest, z `wszystko: false`, a wtedy strona nie ufa różnicom i czyta całość przy każdej zmianie.
export async function calySpis(czytaj, { prob = 3, najwyzej = 20000 } = {}) {
  let wynik = null;
  for (let proba = 0; proba < prob; proba++) {
    const pierwszy = await czytaj(0);
    if (!pierwszy || !Array.isArray(pierwszy.rzeczy)) return wynik || pierwszy || null;
    if (pierwszy.wszystko === true) return pierwszy;
    const rzeczy = [...pierwszy.rzeczy];
    let ostatni = pierwszy;
    while (ostatni.wszystko !== true && rzeczy.length < najwyzej) {
      const nastepny = await czytaj(rzeczy.length);
      if (!nastepny || !Array.isArray(nastepny.rzeczy) || !nastepny.rzeczy.length) break;
      rzeczy.push(...nastepny.rzeczy);
      ostatni = nastepny;
    }
    const caly = ostatni.wszystko === true;
    wynik = { ...pierwszy, rzeczy, wszystko: caly && ostatni.akt === pierwszy.akt };
    if (wynik.wszystko || !caly) return wynik;
  }
  return wynik;
}

// Powitanie kanału na żywo: kanał zna stronę dopiero po wiadomości `jestem` z kluczem (worker/zywe.mjs). Do 7 XII 2026
// Warsztat wysyłał sam `{klucz}`, bez `t`, więc kanał tę wiadomość pomijał i poza podglądem (pod adresem właściciela)
// zalogowany Warsztat nie słyszał żadnego aktu: cudza zmiana nie robiła nic aż do przeładowania strony (znalezisko
// drugiej linii Opusa Code pod #147, ręką w przeglądarce w trybie adresu). Kształt stoi tu, żeby sprawdzian mógł go
// podać prawdziwemu kanałowi.
export const powitanieKanalu = (klucz) => ({ t: 'jestem', klucz });
