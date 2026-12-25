# Filmy na karty „Co nowego”

`node proby/film/nagraj.cjs <adres domu u siebie> <scena> <folder>` nagrywa gest z prawdziwej strony, klatka po klatce, z kursorem, który widać, i oddaje `<scena>.webp` (kadr na kartę) i `<scena>.avif` (film pod ręką). Potrzebuje Playwrighta (`NODE_PATH`) i `ffmpeg` z `libsvtav1`.

- Sceny: `sceny.cjs`. `przed` rozstawia stół, `film` prowadzi rękę: `F.jedz(x, y)`, `F.klik()`, `F.dol()`, `F.gora()`, `F.stoj(ile klatek)`. `obraz` mówi, która klatka idzie na kartę.
- Dom: `node tools/dom-u-siebie.mjs --port 8930 --od-nowa`, a wypis do `/tmp/dom8930.log`, bo sceny, które kładą rzecz w domu, biorą stamtąd klucz.
- Gotowe pliki kładzie się w `public/obrazy/nowe/`, a wpis w `NOWE_TU` (`twarz/jaskinia/57d-co-nowego.js`). Film to też próba: dwa razy pokazał, że karta zasłania miejsce, które każe złapać.
