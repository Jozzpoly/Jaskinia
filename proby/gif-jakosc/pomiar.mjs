// Ile traci i ile waży GIF z GIF Makera: mierzone na prawdziwych klatkach, w prawdziwej przeglądarce (Edge bez okna).
//
//   node proby/gif-jakosc/pomiar.mjs <katalog z klatkami PNG> <katalog na wyniki> [fps] [skala 0.1-1]
//
// Koduje klatki każdym trybem silnika, dekoduje gotowy plik przez ImageDecoder i porównuje go ze źródłem klatka po klatce.
// Gotowe GIF-y zostają w katalogu wyników. Nic nie wychodzi do sieci: serwer i przeglądarka działają na 127.0.0.1.
//
// Kolumny (poziomy z 255, mniej = lepiej): błąd = średnia różnica na kanał; 4x4 = to samo po uśrednieniu kwadratów, czyli to,
// co oko widzi mimo ziarna; ziarno = rozrzut błędu w gładkich miejscach; pasma = błąd jasności kwadratów 16x16 na gładkim tle;
// migotanie = zmiana między klatkami tam, gdzie źródło prawie stoi (w nawiasie tyle rusza się samo źródło); nadmiar = ruch
// w gładkich miejscach, którego w źródle nie ma.
//
// Na czym dobrano liczby w gif-engine.mjs (15 XII 2026, 30 renderów 1360x800, obrót kamery, 6 kl./s):
//   dotychczas 8,19 MB, błąd 2,78, 4x4 0,67, ziarno 2,57, pasma 0,45, migotanie 1,99 (źródło 0,69), 2,2 s
//   ladna      6,41 MB, błąd 1,01, 4x4 0,44, ziarno 0,68, pasma 0,25, migotanie 0,71, 5,0 s
//   lekka      2,63 MB, błąd 1,32, 4x4 0,78, ziarno 0,69, pasma 0,41, migotanie 0,59, 3,6 s
// Po każdym strojeniu trzeba też spojrzeć: kreski na liściach, zmyta skała i pasy na niebie wyszły z obrazu, nie z tabeli.
// Pasy było widać dopiero bez powiększenia, kreski dopiero przy 3x.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { otworzPomiar } from './edge.mjs';

const [, , klatki, wyniki, fps = '6', skala = '1'] = process.argv;
if (!klatki || !wyniki) {
  console.error('Użycie: node proby/gif-jakosc/pomiar.mjs <katalog z klatkami PNG> <katalog na wyniki> [fps] [skala]');
  process.exit(2);
}
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SILNIK = '/public/narzedzia/gif-maker/gif-engine.mjs';
const P = await otworzPomiar({ repo, klatki: path.resolve(klatki), wyniki: path.resolve(wyniki) });
try {
  await P.idz('/proby/gif-jakosc/strona.html');
  console.log('klatek:', await P.js('wczytaj(' + P.ile + ')'));
  const ustawienia = { fps: Number(fps), scale: Number(skala), fit: 'contain', transparent: false, dither: true, loop: true, background: '#ffffff' };
  for (const jakosc of ['dotychczas', 'ladna', 'lekka']) {
    const czasy = [];
    let plik;
    for (let i = 0; i < 2; i++) {
      plik = await P.js('koduj(' + [SILNIK, { ...ustawienia, jakosc }, jakosc + '.gif'].map((v) => JSON.stringify(v)).join(',') + ')');
      czasy.push(plik.ms);
    }
    const m = await P.js('zmierz()');
    console.log(jakosc.padEnd(11), (plik.bajty / 1e6).toFixed(2) + ' MB', 'błąd', m.blad, '4x4', m.blad4x4, 'ziarno', m.ziarnoGladkie, 'pasma', m.pasma,
      'migotanie', m.migotanie + ' (' + m.migotanieZrodla + ')', 'nadmiar', m.migotanieNadmiar, 'czas', Math.min(...czasy) + ' ms', m.szer + 'x' + m.wys, plik.sha);
  }
} finally {
  await P.zamknij();
}
