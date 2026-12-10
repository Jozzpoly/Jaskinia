// Falsyfikator 0 klocka „drabina przedstawień” (wspólna pamięć agentów, wplywy/2026-11-19-opus-czat-orientacja-i-klocek-drabina.md):
// z wartością domyślną drabina liczy to samo co dawne wzory Startu (pień 057c9a5), z dokładnością 1e-9, na losowych
// wymiarach i na siatce, gdzie dzielenie i mnożenie najczęściej różnią się ostatnim bitem. Dawne wzory przepisane
// dosłownie z public/start/start.mjs sprzed zmiany. Napisał Opus czatu, 19 XI 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRABINA_DOMYSLNA, szczebel, miara, alfa, rozmiarStartowy, ucieta } from '../public/start/drabina.mjs';

const plynnie = (w, od, doo) => Math.max(0, Math.min(1, (w - od) / (doo - od)));
const DAWNE = {
  podpis_rodziny: (w) => plynnie(w, 60, 160), // w. 242 (szerokość bloku rodziny)
  zycie: (w, h) => plynnie(Math.min(w / 1.5, h), 62, 96), // w. 343
  opis: (w, h) => plynnie(Math.min(w / 1.4, h), 100, 150), // w. 375
  galezie: (w, h) => plynnie(Math.min(w, h * 1.3), 300, 460), // w. 391
};
const dawnyRozmiar = (w, h) => Math.max(9, Math.min(34, w / 9, h / 3.4)); // w. 301
const dawnaUcieta = (w, h) => (w > 64 && h > 20 ? 9.5 : null); // w. 310
const kroki = (r, od) => { let n = 0; for (; r >= od; r -= 1.5) n++; return n; }; // w. 304

// Powtarzalny los (mulberry32): porażka podaje wymiary, które da się odtworzyć.
function los(ziarno) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('drabina domyślna: cztery szczeble przenikają jak dawne wzory (1e-9, 20 000 losowych kart)', () => {
  const r = los(19112026);
  for (let i = 0; i < 20000; i++) {
    const w = r() * 3000, h = r() * 3000;
    for (const co of Object.keys(DAWNE)) {
      const nowe = alfa(szczebel(DRABINA_DOMYSLNA, co), w, h), dawne = DAWNE[co](w, h);
      assert.ok(Math.abs(nowe - dawne) <= 1e-9, `${co}: w=${w} h=${h} nowe=${nowe} dawne=${dawne}`);
    }
  }
});

test('drabina domyślna: imię startuje z tego samego rozmiaru, schodzi tyle samo kroków i tnie się tam, gdzie dawniej', () => {
  const s = szczebel(DRABINA_DOMYSLNA, 'imie');
  const r = los(1840);
  for (let i = 0; i < 20000; i++) {
    const w = r() * 1500, h = r() * 600;
    const a = rozmiarStartowy(s, w, h), b = dawnyRozmiar(w, h);
    assert.ok(Math.abs(a - b) <= 1e-9, `rozmiar: w=${w} h=${h}`);
    assert.equal(kroki(a, s.rozmiar.od), kroki(b, 9), `kroki: w=${w} h=${h}`);
    assert.equal(ucieta(s, w, h), dawnaUcieta(w, h), `ucięta: w=${w} h=${h}`);
  }
  // Siatka co 0,25 px: tu 1/9 razy szerokość i szerokość przez 9 najczęściej różnią się ostatnim bitem.
  for (let w = 10; w <= 400; w += 0.25) {
    assert.equal(kroki(rozmiarStartowy(s, w, 1e6), s.rozmiar.od), kroki(dawnyRozmiar(w, 1e6), 9), `siatka szerokości: w=${w}`);
    assert.equal(kroki(rozmiarStartowy(s, 1e6, w), s.rozmiar.od), kroki(dawnyRozmiar(1e6, w), 9), `siatka wysokości: h=${w}`);
  }
  // Progi wersji uciętej dokładnie na granicy: 64 i 20 px jeszcze nie, odrobinę więcej już tak.
  assert.equal(ucieta(s, 64, 100), null);
  assert.equal(ucieta(s, 100, 20), null);
  assert.equal(ucieta(s, 64.01, 20.01), 9.5);
});

test('drabina domyślna ma te same liczby co opis wartości we wspólnej pamięci (pełna precyzja)', () => {
  const imie = szczebel(DRABINA_DOMYSLNA, 'imie');
  assert.equal(imie.miara.szer, 0.1111111111111111);
  assert.equal(imie.miara.wys, 0.29411764705882354);
  assert.equal(szczebel(DRABINA_DOMYSLNA, 'zycie').miara.szer, 0.6666666666666666);
  assert.equal(szczebel(DRABINA_DOMYSLNA, 'opis').miara.szer, 0.7142857142857143);
  assert.deepEqual(DRABINA_DOMYSLNA.szczeble.map((x) => x.co), ['imie', 'podpis_rodziny', 'zycie', 'opis', 'galezie']);
  assert.ok(Object.isFrozen(DRABINA_DOMYSLNA) && Object.isFrozen(imie.miara), 'wartość domyślna jest zamrożona');
});

test('szczebel: brak w wartości bierze domyślny; „od = do = 0” znaczy zawsze; „od = do” to próg; wymiar bez pola nie ogranicza', () => {
  const d = { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 0, do: 0 }, { co: 'nieznany', miara: { szer: 1 }, od: 1, do: 2 }] };
  assert.equal(alfa(szczebel(d, 'opis'), 1, 1), 1);
  assert.equal(alfa(szczebel(d, 'opis'), 0, 0), 1, 'zawsze, nawet przy zerowej karcie');
  assert.deepEqual(szczebel(d, 'galezie'), szczebel(DRABINA_DOMYSLNA, 'galezie'));
  assert.deepEqual(szczebel(null, 'zycie'), szczebel(DRABINA_DOMYSLNA, 'zycie'));
  assert.equal(szczebel(d, 'czego-nie-ma'), null);
  const prog = { miara: { szer: 1 }, od: 100, do: 100 };
  assert.equal(alfa(prog, 99.9, 0), 0);
  assert.equal(alfa(prog, 100, 0), 1);
  assert.equal(miara({ miara: { wys: 2 } }, 5, 10), 20);
  assert.equal(miara({ miara: {} }, 5, 10), Infinity);
  assert.equal(ucieta({ co: 'imie', rozmiar: { od: 9, do: 34 } }, 500, 500), null, 'bez `ucinaj` nie ma wersji uciętej');
});

// Podłączenie pokrętła (19 XI 2026, po PR 70): drabina jest wartością pokrętła wyglad.karta.drabina, a Start czyta ją
// z ustawień przez tę samą tablicę (public/pokretla.mjs). Napisał Opus czatu.
import { POKRETLA, Pokretla, pasuje } from '../public/pokretla.mjs';
import { wadaDrabiny } from '../public/drabina.mjs';

const POKRETLO = 'wyglad.karta.drabina';
const deklaracja = () => POKRETLA.find((p) => p.nazwa === POKRETLO);
const opis0 = { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 0, do: 0 }] };

test('pokrętło wyglad.karta.drabina: typ drabina, wartość domyślna to stała czytelnika i przechodzi wspólną regułę', () => {
  const d = deklaracja();
  assert.ok(d, 'pozycja jest w tablicy pokręteł (z niej idzie ziarno w Miejscu)');
  assert.equal(d.typ, 'drabina');
  assert.equal(d.domyslna, DRABINA_DOMYSLNA, 'jedna stała, jedno miejsce');
  assert.equal(wadaDrabiny(d.domyslna), null);
  assert.equal(pasuje(d, d.domyslna), true);
});

test('pasuje przy drabinie mówi to samo co wspólna reguła zaplecza (także o polu krzywa, którego twarz nie czyta)', () => {
  const d = deklaracja();
  const proby = [
    opis0,
    { szczeble: [] },
    { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 0, do: 0, krzywa: 'gladka' }] },
    { szczeble: [{ co: 'opis', miara: {}, od: 0, do: 0 }] },
    { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 5, do: 1 }] },
    { szczeble: [{ co: 'nowy_element', miara: { wys: 2 }, od: 1, do: 2 }] },
    'drabina',
    null,
  ];
  for (const w of proby) assert.equal(pasuje(d, w), wadaDrabiny(w) === null, JSON.stringify(w));
  assert.equal(pasuje(d, opis0), true);
  assert.equal(pasuje(d, proby[2]), false, 'krzywa odrzucona, dopóki twarz jej nie czyta');
});

test('Start dostaje drabinę z Miejsca po sprawdzeniu; zła wartość i tryb bezpieczny zostawiają domyślną', () => {
  const P = new Pokretla();
  assert.equal(P.w(POKRETLO), DRABINA_DOMYSLNA, 'bez Miejsca: domyślna');
  P.przyjmij({ wartosci: { [POKRETLO]: { wartosc: opis0 } }, akt: 1 });
  assert.deepEqual(P.w(POKRETLO), opis0);
  assert.equal(alfa(szczebel(P.w(POKRETLO), 'opis'), 1, 1), 1, 'opis zawsze, także na najmniejszej karcie');
  assert.deepEqual(szczebel(P.w(POKRETLO), 'galezie'), szczebel(DRABINA_DOMYSLNA, 'galezie'), 'czego wartość nie wymienia, to z domyślnej');
  P.przyjmij({ wartosci: { [POKRETLO]: { wartosc: { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 9, do: 1 }] } } }, akt: 2 });
  assert.equal(P.w(POKRETLO), DRABINA_DOMYSLNA, 'wartość, której reguła nie przyjmuje, nie dochodzi do rysowania');
  const B = new Pokretla({ bezpiecznie: true });
  B.przyjmij({ wartosci: { [POKRETLO]: { wartosc: opis0 } }, akt: 1 });
  assert.equal(B.w(POKRETLO), DRABINA_DOMYSLNA, '?bezpiecznie wraca do domyślnej');
});

test('szczebel innego rodzaju niż domyślny dla tego co twarz traktuje jak brak (reguła dopuszcza oba rodzaje)', () => {
  const imieJakoPrzenikanie = { szczeble: [{ co: 'imie', miara: { szer: 1 }, od: 0, do: 10 }] };
  const opisJakoRozmiar = { szczeble: [{ co: 'opis', miara: { szer: 1 }, rozmiar: { od: 9, do: 20 } }] };
  assert.equal(wadaDrabiny(imieJakoPrzenikanie), null, 'reguła to przyjmuje');
  assert.equal(wadaDrabiny(opisJakoRozmiar), null, 'reguła to przyjmuje');
  assert.deepEqual(szczebel(imieJakoPrzenikanie, 'imie'), szczebel(DRABINA_DOMYSLNA, 'imie'));
  assert.deepEqual(szczebel(opisJakoRozmiar, 'opis'), szczebel(DRABINA_DOMYSLNA, 'opis'));
  assert.ok(rozmiarStartowy(szczebel(imieJakoPrzenikanie, 'imie'), 300, 300) >= 9, 'imię dalej ma rozmiar, rysowanie się nie wywraca');
  const nowy = { szczeble: [{ co: 'nowy_element', miara: { szer: 1 }, rozmiar: { od: 1, do: 2 } }] };
  assert.deepEqual(szczebel(nowy, 'nowy_element'), nowy.szczeble[0], 'element bez domyślnego: twarz, która go zna, dostaje go takim, jaki jest');
});

// Granice prób rozmiaru imienia (20 XI 2026, po drugiej linii Opusa Code na zgłoszeniu 72): wartość, którą wspólna
// reguła przepuszcza, nie może kazać twarzy próbować rozmiarów w nieskończoność. Z wartością domyślną ciąg prób jest
// dokładnie dawny. Napisał Opus czatu.
import { probyRozmiaru, NAJWIECEJ_PROB } from '../public/start/drabina.mjs';

const dawneProby = (w, h) => { const p = []; for (let r = dawnyRozmiar(w, h); r >= 9; r -= 1.5) p.push(r); return p; };

test('probyRozmiaru z drabiną domyślną to dokładnie dawny ciąg prób imienia (1e-9), najwyżej 17 prób', () => {
  const s = szczebel(DRABINA_DOMYSLNA, 'imie');
  const r = los(2011);
  for (let i = 0; i < 20000; i++) {
    const w = r() * 1500, h = r() * 600;
    const a = probyRozmiaru(s, w, h), b = dawneProby(w, h);
    assert.equal(a.length, b.length, `liczba prób: w=${w} h=${h}`);
    a.forEach((x, k) => assert.ok(Math.abs(x - b[k]) <= 1e-9, `próba ${k}: w=${w} h=${h}`));
    assert.ok(a.length <= 17);
  }
  for (let w = 10; w <= 400; w += 0.25) assert.equal(probyRozmiaru(s, w, 1e6).length, dawneProby(w, 1e6).length, `siatka w=${w}`);
});

// Granica twarzy ma trzymać dla dowolnych liczb, niezależnie od tego, co przepuszcza reguła zaplecza (Opus Code w #73
// dokłada regule górne granice liczb; ten sprawdzian nie zakłada ani jednego, ani drugiego).
test('dowolne liczby w szczeblu imienia nie zawieszają twarzy: najwyżej NAJWIECEJ_PROB prób, start nie wyżej niż karta', () => {
  const zla = { szczeble: [{ co: 'imie', miara: { szer: 1000000 }, rozmiar: { od: 0.000001, do: 1000000000 } }] };
  const p = probyRozmiaru(szczebel(zla, 'imie'), 300, 200);
  assert.ok(p.length <= NAJWIECEJ_PROB, `prób: ${p.length}`);
  assert.ok(p[0] <= 200, `start: ${p[0]}`);
  const r = los(7);
  for (let i = 0; i < 5000; i++) {
    const od = r() * 50 + 1e-6;
    const s = { co: 'imie', miara: { szer: r() * 1e6 + 1e-9, wys: r() * 1e6 + 1e-9 }, rozmiar: { od, do: od + r() * 1e9 } };
    const w = r() * 3000, h = r() * 3000;
    const q = probyRozmiaru(s, w, h);
    assert.ok(q.length >= 1 && q.length <= NAJWIECEJ_PROB, `w=${w} h=${h} prób=${q.length}`);
  }
  const u = { co: 'imie', miara: { szer: 1 }, rozmiar: { od: 9, do: 34 }, ucinaj: { szer_od: 0, wys_od: 0, rozmiar: 1e9 } };
  assert.ok(ucieta(u, 300, 200) <= 200, 'wersja ucięta nie większa niż karta');
  assert.equal(ucieta(szczebel(DRABINA_DOMYSLNA, 'imie'), 300, 200), 9.5, 'domyślna bez zmian');
});

// Imię jak na plakacie (2 XII 2026, „Imię jest bohaterem”): ulozImie w public/start/drabina.mjs. Krój próbny zamiast
// przeglądarki: szerokość znaku przy piśmie 100 px (wielka litera 70, reszta 55, odstęp 28, nawias 35). Krój z osią
// szerokości mnoży to przez procent szerokości liter; krój bez osi mierzy się zawsze tak samo. Pole na imię liczone
// jak w twarzy (start.mjs, rysujTresc): margines max(6, min(16, 5% szerokości)) i 4 px pasa życia. Napisał Opus czatu.
import { ulozImie, LINIA_IMIENIA, PION, SZEROKOSCI_IMIENIA } from '../public/start/drabina.mjs';

const znak = (c) => (c === ' ' ? 28 : /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(c) ? 70 : /[()]/.test(c) ? 35 : 55);
const bezOsi = (t) => [...t].reduce((a, c) => a + znak(c), 0);
const zOsia = (t, st) => bezOsi(t) * st / 100;
const pole = (w, h) => { const pad = Math.max(6, Math.min(16, w * 0.05)); return { szer: w - 2 * pad - 4, wys: h - 2 * pad }; };
const TYTULY = ['Cave Workbench', 'Jaskinia', 'Tysiąc', 'MultiWorld', 'LLM Live NPC', 'Simply Game', 'Cognitive Ecology', 'FrameMatter',
  'Voxel Aeronautics Workshop', 'Box3D Character Controller', 'PROJECT ANVIL', 'ReflexBrain', 'MinecraftLike', 'Companion Brain',
  'Box3D Native', 'Medium', 'JV Web', 'Splat Game Lab', 'Gloopipelago', 'Coopege', 'Jozzue Vehicles', 'Feniks Studio', 'JURE',
  'JV Web Public', 'Combat Lab', 'Splot', 'MiniFeniks', 'Riftworks (WebXR)'];
const IMIE = szczebel(DRABINA_DOMYSLNA, 'imie');

test('ulozImie: imię, które mieści się od razu, stoi w rozmiarze startowym drabiny, w jednej linii, poziomo', () => {
  assert.deepEqual(ulozImie('JV Web', IMIE, { w: 400, h: 200 }, pole(400, 200), bezOsi), { linie: ['JV Web'], rozmiar: 34, szerokosc: 100, pionowo: false });
  assert.equal(ulozImie('', IMIE, { w: 400, h: 200 }, pole(400, 200), bezOsi), null);
  assert.equal(ulozImie('   ', IMIE, { w: 400, h: 200 }, pole(400, 200), bezOsi), null);
});

test('ulozImie: wysoki wąski kafelek (Feniks Studio przy 1440, 65 × 197 px) bierze imię wzdłuż boku, ponad dwa razy większe', () => {
  const k = { w: 65, h: 197 };
  const poziomo = ulozImie('Feniks Studio', IMIE, k, pole(65, 197), bezOsi, { pion: false });
  assert.deepEqual(poziomo, { linie: ['Feniks', 'Studio'], rozmiar: 9, szerokosc: 100, pionowo: false }, 'tak stało na pniu');
  const u = ulozImie('Feniks Studio', IMIE, k, pole(65, 197), bezOsi);
  assert.equal(u.pionowo, true);
  assert.deepEqual(u.linie, ['Feniks Studio']);
  assert.ok(Math.abs(u.rozmiar - 65 / 3.4) < 1e-9, `rozmiar ${u.rozmiar}: szczebel mierzy kafelek tak, jak widzi go imię (wysokość z szerokością na odwrót)`);
  // ten sam kafelek obrócony (szerszy niż wysoki) nigdy nie daje pionu
  assert.equal(ulozImie('Feniks Studio', IMIE, { w: 197, h: 65 }, pole(197, 65), bezOsi).pionowo, false);
});

test('ulozImie: węższe litery tylko wtedy, gdy krój je ma (MinecraftLike w kafelku 70 × 60 px)', () => {
  const k = { w: 70, h: 60 };
  assert.deepEqual(ulozImie('MinecraftLike', IMIE, k, pole(70, 60), zOsia), { linie: ['MinecraftLike'], rozmiar: 9, szerokosc: 75, pionowo: false });
  // krój bez osi szerokości: wąska szerokość odpada, poziomo się nie mieści, kafelek nie jest wysoki → null (twarz sięga po wersję uciętą)
  assert.equal(ulozImie('MinecraftLike', IMIE, k, pole(70, 60), bezOsi), null);
  assert.equal(ucieta(IMIE, 70, 60), 9.5);
  // a w kafelku wyższym niż szerokim imię, które poziomo się nie mieści, idzie wzdłuż boku zamiast wielokropka
  const p = ulozImie('MinecraftLike', IMIE, { w: 66, h: 86 }, pole(66, 86), bezOsi);
  assert.equal(p.pionowo, true);
  assert.deepEqual(p.linie, ['MinecraftLike']);
});

test('ulozImie na 20 000 losowych kafelkach: całe imię, słowa niecięte, mieści się w polu, w granicach drabiny', () => {
  const r = los(1202);
  let pionowych = 0, wezszych = 0, pustych = 0;
  for (let i = 0; i < 20000; i++) {
    const w = 27 + r() * 700, h = 21 + r() * 600, t = TYTULY[Math.floor(r() * TYTULY.length)];
    const mierz = r() < 0.5 ? bezOsi : zOsia;
    const pl = pole(w, h);
    const u = ulozImie(t, IMIE, { w, h }, pl, mierz);
    const gdzie = `w=${w} h=${h} „${t}”`;
    if (!u) {
      // null tylko wtedy, gdy imię nie mieści się nawet w najmniejszym próbowanym rozmiarze, w żadnym podziale na
      // najwyżej 3 linie (przegląd wszystkich podziałów, nie zawijanie) i w żadnej szerokości liter, którą krój ma
      const st = mierz === zOsia ? Math.min(...SZEROKOSCI_IMIENIA) : 100;
      const miesci = (mw, mh, dl, wsz) => {
        const r0 = probyRozmiaru(IMIE, mw, mh).at(-1);
        if (r0 > wsz) return false;
        const ile = Math.max(1, Math.min(3, Math.floor(wsz / (r0 * LINIA_IMIENIA))));
        const sl = t.split(' '), n = sl.length, ok = (a, b) => mierz(sl.slice(a, b).join(' '), st) / 100 * r0 <= dl;
        if (ok(0, n)) return true;
        for (let i = 1; i < n; i++) {
          if (ile >= 2 && ok(0, i) && ok(i, n)) return true;
          for (let j = i + 1; j < n; j++) if (ile >= 3 && ok(0, i) && ok(i, j) && ok(j, n)) return true;
        }
        return false;
      };
      assert.ok(!miesci(w, h, pl.szer, pl.wys) && !(h > w && miesci(h, w, pl.wys, pl.szer)), `null, choć imię mieści się w najmniejszym rozmiarze: ${gdzie}`);
      pustych++;
      continue;
    }
    assert.equal(u.linie.join(' '), t, `całe imię, bez wielokropka: ${gdzie}`);
    assert.ok(u.linie.length >= 1 && u.linie.length <= 3, gdzie);
    const [dl, wsz, mw, mh] = u.pionowo ? [pl.wys, pl.szer, h, w] : [pl.szer, pl.wys, w, h];
    if (u.pionowo) { pionowych++; assert.ok(h > w, `pion tylko w kafelku wyższym niż szerokim: ${gdzie}`); }
    for (const l of u.linie) assert.ok(mierz(l, u.szerokosc) / 100 * u.rozmiar <= dl + 1e-9, `linia „${l}” szersza niż pole: ${gdzie}`);
    assert.ok(u.linie.length === 1 ? u.rozmiar <= wsz : u.linie.length * u.rozmiar * LINIA_IMIENIA <= wsz + 1e-9, `linie wyższe niż pole: ${gdzie}`);
    assert.ok(probyRozmiaru(IMIE, mw, mh).some((x) => Math.abs(x - u.rozmiar) < 1e-12), `rozmiar spoza prób drabiny: ${gdzie}`);
    if (u.szerokosc !== 100) { wezszych++; assert.equal(mierz, zOsia, `węższe litery u kroju bez osi: ${gdzie}`); }
  }
  // los sięga po wszystkie drogi
  assert.ok(pionowych > 100 && wezszych > 100 && pustych > 10, `pionowych ${pionowych}, węższych ${wezszych}, pustych ${pustych}`);
});

test('ulozImie bez osi i bez pionu: gdzie dawny Start mieścił imię w rozmiarze startowym, rozmiar i linie są te same', () => {
  // dawna pętla imienia (start.mjs przed 2 XII): rozmiar startowy, zawijanie po słowach do ileLinii, bez cięcia słowa
  const dawneLinie = (t, r, szer, ile) => {
    const linie = []; let linia = '';
    for (const s of t.split(' ')) {
      const p = linia ? linia + ' ' + s : s;
      if (bezOsi(p) / 100 * r <= szer || !linia) { if (!linia && bezOsi(s) / 100 * r > szer) return null; linia = p; continue; }
      linie.push(linia); linia = s;
      if (linie.length === ile) return null;
    }
    linie.push(linia);
    // jak dawne zaSzeroka: linia zaczęta słowem szerszym niż pole odpada
    return linie.length <= ile && linie.every((l) => bezOsi(l) / 100 * r <= szer) ? linie : null;
  };
  const r = los(1203);
  let porownan = 0;
  for (let i = 0; i < 20000; i++) {
    const w = 27 + r() * 700, h = 21 + r() * 600, t = TYTULY[Math.floor(r() * TYTULY.length)];
    const pl = pole(w, h), start = probyRozmiaru(IMIE, w, h)[0];
    const ile = Math.max(1, Math.min(3, Math.floor(pl.wys / (start * LINIA_IMIENIA))));
    const dawne = start <= pl.wys ? dawneLinie(t, start, pl.szer, ile) : null;
    if (!dawne) continue;
    porownan++;
    const u = ulozImie(t, IMIE, { w, h }, pl, bezOsi, { pion: false });
    assert.equal(u.rozmiar, start, `rozmiar: w=${w} h=${h} „${t}”`);
    assert.deepEqual(u.linie, dawne, `linie: w=${w} h=${h} „${t}”`);
  }
  assert.ok(porownan > 5000, `porównań ${porownan}`);
});

test('ulozImie przy dowolnych liczbach w szczeblu imienia: liczba pomiarów ograniczona, wynik w polu', () => {
  const r = los(1204);
  for (let i = 0; i < 3000; i++) {
    const od = r() * 50 + 1e-6;
    const s = { co: 'imie', miara: { szer: r() * 1e6 + 1e-9, wys: r() * 1e6 + 1e-9 }, rozmiar: { od, do: od + r() * 1e9 } };
    const w = 27 + r() * 3000, h = 21 + r() * 3000, t = TYTULY[Math.floor(r() * TYTULY.length)];
    let pomiarow = 0;
    const mierz = (x, st) => { pomiarow++; return zOsia(x, st); };
    const u = ulozImie(t, s, { w, h }, pole(w, h), mierz);
    const slow = t.split(' ').length;
    assert.ok(pomiarow <= 2 * (1 + SZEROKOSCI_IMIENIA.length * (1 + NAJWIECEJ_PROB * 2 * slow)), `pomiarów ${pomiarow}: w=${w} h=${h}`);
    if (u) assert.ok(u.rozmiar <= (u.pionowo ? pole(w, h).szer : pole(w, h).wys) + 1e-9, `pismo większe niż pole: w=${w} h=${h}`);
  }
  assert.ok(PION.zysk >= PION.zysk_waskie && PION.zysk_waskie > 1, 'pion wygrywa tylko wyraźnie większym pismem');
});
