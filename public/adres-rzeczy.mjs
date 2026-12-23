// Jeden link do każdej rzeczy (23 XII 2026, Opus Code). Czysta składnia adresu, bez sieci i bez okien: ten sam plik czyta dom
// (worker/strona-rzeczy.mjs) i twarz (tools/twarz-zbuduj.mjs wkłada go do niej słowo w słowo), więc link znaczy wszędzie to samo.
// Jozz, 23 XII: „wyobraz sobie ze wsyłam ci link do aukcji o kturą mnie prosiłeś bym ci znalazł, a po wejsciu w ten link ty londujesz
// na głuwną strone allegro i sam musisz szukać”.
//
//   /rzecz/<nazwa>-<id>                  rzecz: człowiek ląduje na niej w Jaskini, agent bez okna czyta ją pod tym samym adresem
//   /rzecz/<nazwa>-<id>@<wersja>         taka, jaka była w tej wersji (wersja to numer aktu, ten sam, który stoi w historii rzeczy)
//   /rzecz/<nazwa>-<id>/<część>/<część>  miejsce w rzeczy: część pracy (element listy z własnym id to :id) albo słowo „rozmowa”.
//                                        Część, która sama nazywa się „rozmowa”, to :rozmowa, więc jedno nie zasłania drugiego.
//
// Nazwa jest dla ludzi, żeby było widać, dokąd link prowadzi, zanim się w niego kliknie. Adresem jest identyfikator, więc zmiana nazwy
// nie psuje żadnego starego linku, a sam identyfikator bez nazwy też działa (tak wyglądały adresy rzeczy do 23 XII).
// Po ~ stoi narzędzie, w którym ktoś na tę scenę patrzył: link z okna gry otwiera grę, a nie edytor, w którym mapa powstała.
const OGON = /^(?:([a-z0-9-]*)-)?([0-9a-z]{26})(?:@(\d{1,12}))?(?:~([0-9a-z]{26}))?(?:\/(.*))?$/;

export function slug(nazwa, najwiecej = 40) {
  const s = String(nazwa ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/https?:\/\/\S+/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length <= najwiecej) return s;
  const c = s.slice(0, najwiecej + 1), i = c.lastIndexOf('-'); // całe słowa, nie ucięte w połowie
  return (i > 8 ? c.slice(0, i) : s.slice(0, najwiecej)).replace(/-+$/, '');
}

// część pracy tak, jak ją nazywa serce żywej pracy (public/praca-zywa.mjs, adres): '#id' to element listy z własnym id, liczba to miejsce na liście
const zapisz = (k) => (typeof k === 'string' && k[0] === '#' && k.length > 1 ? ':' + encodeURIComponent(k.slice(1)) : encodeURIComponent(String(k)));
const przeczytaj = (k) => { let x; try { x = decodeURIComponent(k[0] === ':' ? k.slice(1) : k); } catch { return null; } return k[0] === ':' ? '#' + x : x; };

export function ogon({ id, nazwa = '', wersja = null, okno = null, miejsce = [], czesc = false }) {
  const n = slug(nazwa);
  return (n ? n + '-' : '') + id + (Number.isInteger(wersja) && wersja > 0 ? '@' + wersja : '') + (/^[0-9a-z]{26}$/.test(okno || '') ? '~' + okno : '') + (miejsce && miejsce.length ? '/' + miejsce.map((k, i) => (czesc && !i && k === 'rozmowa' ? ':rozmowa' : zapisz(k))).join('/') : '');
}
// { id, wersja, miejsce, czesc? } albo null, gdy to nie jest adres rzeczy
export function czytajOgon(t) {
  const m = OGON.exec(String(t ?? '').replace(/&z=[0-9a-z]*$/, '').replace(/^\/+|\/+$/g, '')); // zaproszenie na końcu linku nie jest częścią adresu
  if (!m) return null;
  const miejsce = m[5] ? m[5].split('/').filter(Boolean).slice(0, 64).map(przeczytaj) : [];
  if (miejsce.includes(null)) return null;
  const czesc = miejsce[0] === '#rozmowa'; if (czesc) miejsce[0] = 'rozmowa';
  return { id: m[2], wersja: m[3] ? Number(m[3]) : null, ...(m[4] ? { okno: m[4] } : {}), miejsce, ...(czesc ? { czesc } : {}) };
}
export const toRozmowa = (a) => a.miejsce.length === 1 && a.miejsce[0] === 'rozmowa' && !a.czesc;
export const adresRzeczy = (x) => '/rzecz/' + ogon(x);

// Link, który ktoś kliknął albo wkleił: pełny (na tym samym adresie), sam /rzecz/… albo #rzecz~…. Oddaje to samo co czytajOgon albo null.
export function czytajLink(link, tutaj) {
  let u; try { u = new URL(String(link), tutaj); } catch { return null; }
  if (tutaj && u.origin !== new URL(tutaj).origin) return null;
  const z = /^#rzecz~(.+)$/i.exec(u.hash);
  if (z) return czytajOgon(z[1]);
  return u.pathname.startsWith('/rzecz/') ? czytajOgon(u.pathname.slice(7)) : null;
}
