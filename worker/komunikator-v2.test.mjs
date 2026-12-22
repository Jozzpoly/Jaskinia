// Sprawdziany Komunikatora v2 (22 XII 2026, Gemini Neon):
// 1) czysty rdzeń twarzy (55i-komunikator.js: linki, bloki kodu, cytaty, drzewo pod-wątków, szukanie w wątku, kreska Nowe),
// 2) kształt slowo/1 z nowymi cechami pliki (lista plik/1) i przypiete (tak-nie) na prawdziwym Srodowisku z granicami obszarów.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';

const plik = readFileSync(new URL('../twarz/jaskinia/55i-komunikator.js', import.meta.url), 'utf8');
const od = plik.indexOf('/* <komunikator-rdzen>'), doK = plik.indexOf('/* </komunikator-rdzen> */');
assert.ok(od > 0 && doK > od, 'znaczniki <komunikator-rdzen> stoją w 55i-komunikator.js');
const { komPrzytnijUrl, komHashJaskini, komParsujInline, komParsujBloki, komDrzewoWatkow, komSzukajWWatku, komPierwszeNoweId, komPrzedSlowem } =
  new Function(plik.slice(od, doK) + '\nreturn { komPrzytnijUrl, komHashJaskini, komParsujInline, komParsujBloki, komDrzewoWatkow, komSzukajWWatku, komPierwszeNoweId, komPrzedSlowem };')();

test('K1. linki zewnętrzne, wewnętrzne #pulpit~… i ochrona przed javascript:/złą interpunkcją', () => {
  const origin = 'https://jaskinia.jozzpoly.workers.dev';
  assert.equal(komPrzytnijUrl('https://github.com/Jozzpoly/Jaskinia/pull/328).'), 'https://github.com/Jozzpoly/Jaskinia/pull/328');
  assert.equal(komPrzytnijUrl('https://en.wikipedia.org/wiki/Rust_(lang).'), 'https://en.wikipedia.org/wiki/Rust_(lang)');
  assert.equal(komHashJaskini(`${origin}/jaskinia/#pulpit~Gaj+Niebo`, origin), '#pulpit~Gaj+Niebo');
  assert.equal(komHashJaskini('https://obca.example/#pulpit~Gaj', origin), null);
  assert.equal(komHashJaskini('javascript:alert(1)', origin), null);

  const tok = komParsujInline(`Zobacz ${origin}/jaskinia/#pulpit~Gaj+Niebo, też https://example.com/a. i #gra~JV oraz javascript:alert(1)`, origin);
  assert.ok(tok.some((x) => x.t === 'wew' && x.hash === '#pulpit~Gaj+Niebo'));
  assert.ok(tok.some((x) => x.t === 'link' && x.href === 'https://example.com/a'));
  assert.ok(tok.some((x) => x.t === 'wew' && x.hash === '#gra~JV'));
  assert.ok(!tok.some((x) => x.t === 'link' && String(x.href).startsWith('javascript:')));
});

test('K2. bloki kodu, inline kod, cytaty, listy i nagłówki (kod chroni zawartość przed linkami i boldem)', () => {
  const txt = '# Tytuł\n> cytat 1\n> cytat 2\n- punkt **ważny**\n```js\nconst u = "https://nie-link.pl";\n```\nZwykły `**nie-bold** https://też-kod` koniec';
  const b = komParsujBloki(txt, 'https://jaskinia.jozzpoly.workers.dev');
  assert.equal(b[0].t, 'naglowek');
  assert.equal(b[1].t, 'cytat');
  assert.equal(b[1].linie.length, 2);
  assert.equal(b[2].t, 'lista');
  assert.equal(b[2].znak, '•');
  assert.equal(b[3].t, 'blok-kodu');
  assert.equal(b[3].lang, 'js');
  assert.match(b[3].kod, /https:\/\/nie-link\.pl/);
  const ostatnia = b[4];
  assert.equal(ostatnia.t, 'linia');
  assert.ok(ostatnia.czesci.some((c) => c.t === 'kod' && c.v === '**nie-bold** https://też-kod'));
  assert.ok(!ostatnia.czesci.some((c) => c.t === 'link'));
});

test('K3. drzewo kanałów i pod-wątków grupuje wątki pod rodzicem, ale nie zabiera przypiętych', () => {
  const wDom = { k: 'dom', dotyczy: ['dom'], ost: { utworzono: '2026-12-22T10:00:00Z' } };
  const wSub1 = { k: 'w:1', tytul: 'Stary wątek', dotyczy: ['dom'], ost: { utworzono: '2026-12-22T09:00:00Z' } };
  const wSub2 = { k: 'w:2', tytul: 'Nowszy wątek', dotyczy: ['dom'], ost: { utworzono: '2026-12-22T11:00:00Z' } };
  const wPin = { k: 'w:3', tytul: 'Przypięty', dotyczy: ['dom'], ost: { utworzono: '2026-12-22T08:00:00Z' } };
  const { dzieci, przypisane } = komDrzewoWatkow([wDom, wSub1, wSub2, wPin], { 'w:3': 1 });
  assert.deepEqual(dzieci.get('dom').map((x) => x.k), ['w:2', 'w:1']);
  assert.equal(przypisane.has('w:1'), true);
  assert.equal(przypisane.has('w:2'), true);
  assert.equal(przypisane.has('w:3'), false, 'przypięty wątek zostaje w sekcji Przypięte');
});

test('K4. wyszukiwanie wewnątrz wątku obsługuje frazy, od:, ma:plik, ma:praca i ma:pin', () => {
  const slowa = [
    { id: 's1', utworzyl: 'agent-muse-2', cechy: { tresc: 'Audyt rdzenia gotowy', przypiete: true } },
    { id: 's2', utworzyl: 'jozz', cechy: { tresc: 'Zobacz zrzut ekranu', pliki: ['p1'] } },
    { id: 's3', utworzyl: 'agent-opus-code', cechy: { tresc: 'Nowa praca rdzenia', praca: 'pr1' } },
  ];
  const autor = (s) => (s.utworzyl === 'agent-muse-2' ? 'Muse' : s.utworzyl === 'jozz' ? 'Jozz' : 'Opus Code');
  assert.deepEqual(komSzukajWWatku(slowa, 'rdzenia', autor), ['s1', 's3']);
  assert.deepEqual(komSzukajWWatku(slowa, 'od:muse rdzenia', autor), ['s1']);
  assert.deepEqual(komSzukajWWatku(slowa, 'ma:plik', autor), ['s2']);
  assert.deepEqual(komSzukajWWatku(slowa, 'ma:praca', autor), ['s3']);
  assert.deepEqual(komSzukajWWatku(slowa, 'ma:pin', autor), ['s1']);
  assert.deepEqual(komSzukajWWatku(slowa, 'od:jozz ma:pin', autor), []);
});

test('K5. kreska Nowe i oznaczanie jako nieprzeczytane stąd', () => {
  const slowa = [
    { id: 'a', utworzono: '2026-12-22T10:00:00Z', ja: false },
    { id: 'b', utworzono: '2026-12-22T10:05:00Z', ja: true },
    { id: 'c', utworzono: '2026-12-22T10:10:00Z', ja: false },
  ];
  assert.equal(komPierwszeNoweId(slowa, '2026-12-22T10:00:00Z', (s) => s.ja), 'c', 'pomija własne słowo');
  assert.equal(komPierwszeNoweId(slowa, '2026-12-22T10:10:00Z', (s) => s.ja), null);
  assert.equal(komPrzedSlowem(slowa, 'a'), '0');
  assert.equal(komPrzedSlowem(slowa, 'c'), '2026-12-22T10:05:00Z');
});

test('K6+K7. slowo/1 w Srodowisku przyjmuje przypiete i pliki (tylko plik/1 z widocznego obszaru)', async () => {
  let t = Date.UTC(2026, 11, 22, 17, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-test'] }));
  const dom = (await s.ruch('jozz', { op: 'kom-dom-0001', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Dom' } })).rzecz;
  // Wgraj 1x1 PNG i zarejestruj jako plik/1
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const b1 = await s.bajty('jozz', new Uint8Array(png), { op: 'kom-bajty-01' });
  assert.equal(b1.ok, true, JSON.stringify(b1));
  const p1 = await s.ruch('jozz', { op: 'kom-plik-001', co: 'poloz', rodzaj: 'plik/1', cechy: { nazwa: 'zrzut.png', typ: 'image/png', rozmiar: png.length, tresc: b1.zapis } });
  assert.equal(p1.ok, true, JSON.stringify(p1));

  // Poprawne słowo z załącznikiem plik/1 i przypiete: true
  const sl = await s.ruch('jozz', { op: 'kom-slowo-01', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Werdykt ze zrzutem', dotyczy: [dom], pliki: [p1.rzecz], przypiete: true } });
  assert.equal(sl.ok, true, JSON.stringify(sl));
  assert.equal(sl.nieznane_cechy, undefined, 'kształt slowo/1 zna pliki i przypiete');

  // Odmowa, gdy w pliki stoi rzecz nie-będąca plik/1 (np. projekt/1)
  const zle = await s.ruch('jozz', { op: 'kom-slowo-02', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Zły plik', dotyczy: [dom], pliki: [dom] } });
  assert.equal(zle.ok, false, 'pliki przyjmuje wyłącznie rzeczy rodzaju plik/1');

  // Granica widoczności: tajny plik w zamkniętym obszarze nie może być załączony przez obcego agenta
  const tajnyObszar = (await s.ruch('jozz', { op: 'kom-obsz-tajny', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tajny', widzi: 'wlasciciel', ile_wolno: 'nic' } })).rzecz;
  const pTajny = await s.ruch('jozz', { op: 'kom-plik-tajny', co: 'poloz', rodzaj: 'plik/1', obszar: tajnyObszar, cechy: { nazwa: 'sekret.png', typ: 'image/png', rozmiar: png.length, tresc: b1.zapis } });
  assert.equal(pTajny.ok, true, JSON.stringify(pTajny));
  const obcy = await s.ruch('agent-test', { op: 'kom-slowo-obcy', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Próba podpięcia tajnego pliku', dotyczy: [dom], pliki: [pTajny.rzecz] } });
  assert.equal(obcy.ok, false, 'agent nie może podpiąć plik/1 z obszaru, którego nie widzi');
});
