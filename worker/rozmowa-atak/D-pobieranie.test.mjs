// Atak D: GET rozmowy dociąga pliki z GitHuba najwyżej raz na 2 minuty. Czy gość zmusi dom do bicia w GitHuba albo w bazę,
// ile kosztuje jedno otwarcie i co z prywatnego repozytorium widzi gość. Konwencja jak w A-token.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siec, magazyn, miejsceNa, przygotuj, plik, wystawca, dobre, jwks, zad, odpowiedziPod, ODBIORCA } from './wspolne.mjs';
import { przyjmijZAkcji, ADRES_ROZMOWY, KLUCZ_POBRANIA, REPO_ROZMOWY } from '../rozmowa.mjs';

// Atrapa GraphQL GitHuba: liczy pytania; `pliki` null udaje produkcję (klucz domu nie widzi prywatnego repo).
function github(pliki, { czekaj = 0 } = {}) {
  const f = async (url, init) => {
    if (url !== 'https://api.github.com/graphql') return new Response('nie ten adres', { status: 404 });
    f.pytan++;
    f.wLocie++;
    f.najwiecejNaRaz = Math.max(f.najwiecejNaRaz, f.wLocie);
    if (czekaj) await new Promise((r) => setTimeout(r, czekaj));
    f.wLocie--;
    const z = JSON.parse(init.body);
    assert.equal(z.variables.wyrazenie, 'HEAD:' + REPO_ROZMOWY.katalog);
    if (pliki === null) return new Response(JSON.stringify({ data: { repository: null }, errors: [{ type: 'NOT_FOUND', message: "Could not resolve to a Repository with the name 'Jozzpoly/Jozz-Commons'." }] }), { status: 200 });
    const entries = Object.entries(pliki).map(([name, text]) => ({ name, type: 'blob', object: { text, byteSize: text.length, isTruncated: false } }));
    return new Response(JSON.stringify({ data: { repository: { object: { entries } } } }), { status: 200 });
  };
  f.pytan = 0; f.wLocie = 0; f.najwiecejNaRaz = 0;
  return f;
}
const cofnijOkno = (o) => { const b = JSON.parse(o.rdzen.meta(KLUCZ_POBRANIA) || 'null'); if (b) o.rdzen.ustawMeta(KLUCZ_POBRANIA, JSON.stringify({ ...b, kiedy: new Date(Date.now() - 3 * 60 * 1000).toISOString() })); };

test('D1. sto otwarć rozmowy jedno po drugim to jedno pytanie do GitHuba; po upływie 2 minut jedno następne', async () => {
  const o = miejsceNa(magazyn(), { GITHUB_DANE_TOKEN: 'token-atrapa' });
  await przygotuj(o);
  siec.obsluga = github({});
  try {
    for (let i = 0; i < 100; i++) assert.equal((await o.fetch(zad(ADRES_ROZMOWY))).status, 200);
    assert.equal(siec.obsluga.pytan, 1);
    cofnijOkno(o);
    await o.fetch(zad(ADRES_ROZMOWY));
    assert.equal(siec.obsluga.pytan, 2);
    // po odmowie dostępu (jak w produkcji: klucz domu nie widzi repozytorium) następna próba dopiero po 6 godzinach
    siec.obsluga = github(null);
    cofnijOkno(o);
    await o.fetch(zad(ADRES_ROZMOWY));
    assert.equal(siec.obsluga.pytan, 1);
    cofnijOkno(o);
    await o.fetch(zad(ADRES_ROZMOWY));
    assert.equal(siec.obsluga.pytan, 1, 'po odmowie dostępu 3 minuty to za mało');
  } finally { siec.obsluga = null; }
});

test('D2. ZNALEZISKO (drobne): okno 2 minut nie jest zamkiem: 40 równoległych otwarć gościa w chwili, gdy okno wygasło, to 40 pytań GraphQL kluczem domu (wspólnym z obserwatorem faktów)', async (t) => {
  const o = miejsceNa(magazyn(), { GITHUB_DANE_TOKEN: 'token-atrapa' });
  await przygotuj(o);
  siec.obsluga = github(null, { czekaj: 30 });
  try {
    await o.fetch(zad(ADRES_ROZMOWY));
    assert.equal(siec.obsluga.pytan, 1);
    cofnijOkno(o);
    const odp = await Promise.all(Array.from({ length: 40 }, () => o.fetch(zad(ADRES_ROZMOWY))));
    assert.ok(odp.every((r) => r.status === 200));
    const pytan = siec.obsluga.pytan - 1;
    t.diagnostic(`zaobserwowano D2: 40 równoległych GET gościa po wygaśnięciu okna -> ${pytan} pytań do api.github.com/graphql (najwięcej ${siec.obsluga.najwiecejNaRaz} naraz)`);
    assert.ok(pytan <= 1, 'bezpieczne oczekiwanie: jedno pytanie na okno, niezależnie od liczby gości');
  } finally { siec.obsluga = null; }
});

test('D3. koszt otwarcia rozmowy przez gościa (baza licząca: podłoga, nie miara) w porównaniu ze spisem słów', async (t) => {
  const mg = magazyn({ liczaca: true });
  const o = miejsceNa(mg, { GITHUB_DANE_TOKEN: 'token-atrapa' });
  const { repo } = await przygotuj(o);
  const gh = await wystawca();
  siec.obsluga = async (url, init) => (url.includes('graphql') ? github(null)(url, init) : jwks([gh.jwk])(url));
  try {
    const uwagi = [];
    for (let i = 0; i < 50; i++) uwagi.push((await o.srod.ruch('jozz', { op: 'd3-uwaga-' + String(i).padStart(4, '0'), co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'uwaga ' + i, dotyczy: [repo] } })).rzecz);
    // od poprawek najwyżej 50 nowych odpowiedzi na jedno żądanie (atak B12): 300 odpowiedzi to sześć przebiegów
    for (let k = 0; k < 6; k++) {
      const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre()), pliki: uwagi.map((u, i) => ({ sciezka: `jaskinia/slowa/d3-${k}-${i}.md`, tekst: plik(u, 'Fable', `odp ${k}/${i}`) })) }, { odbiorca: ODBIORCA });
      assert.equal(w.nowych, 50, JSON.stringify(w).slice(0, 200));
    }
    const pierwsze = await o.fetch(zad(ADRES_ROZMOWY));
    const kolejne = [];
    for (let i = 0; i < 5; i++) kolejne.push((await o.fetch(zad(ADRES_ROZMOWY))).headers.get('x-koszt'));
    const spis = await o.fetch(zad('/api/srodowisko/spis?rodzaj=slowo/1'));
    t.diagnostic(`koszt D3 (50 uwag, 300 odpowiedzi): pierwsze otwarcie w oknie (z pytaniem do GitHuba) "${pierwsze.headers.get('x-koszt')}"; kolejne "${[...new Set(kolejne)].join(' | ')}"; dla porównania GET spis?rodzaj=slowo/1 "${spis.headers.get('x-koszt')}"`);
    assert.match(pierwsze.headers.get('x-koszt'), /wiersze-zapisane=[1-9]/, 'pierwsze otwarcie w oknie zapisuje meta pobrania (gość wywołuje zapis raz na 2 minuty; po odmowie dostępu raz na 6 godzin)');
  } finally { siec.obsluga = null; }
});

test('D4. co z prywatnego repozytorium widzi gość w GET rozmowy: od poprawek tylko, czy i kiedy dom przyjął pliki; nazwy odrzuconych i przebieg widzi właściciel; treści odrzuconych plików nie widzi nikt', async (t) => {
  const o = miejsceNa(magazyn());
  const { uwaga } = await przygotuj(o);
  const gh = await wystawca();
  const sekret = 'TAJNE-ZDANIE-Z-PRYWATNEGO-REPO';
  const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(Date.now(), { run_id: '987654321' })), pliki: [
    { sciezka: 'jaskinia/slowa/2026-12-09-0010-fable-o-zdrowiu-jozza.md', tekst: 'bez nagłówka, ' + sekret },
    { sciezka: 'jaskinia/slowa/2026-12-09-0011-argon.md', tekst: plik('z'.repeat(26), 'Argon', sekret) },
    { sciezka: 'jaskinia/slowa/2026-12-09-0012-ok.md', tekst: plik(uwaga, 'Fable', 'jawna odpowiedź') },
  ] }, { odbiorca: ODBIORCA, fetchFn: jwks([gh.jwk]) });
  assert.equal(w.status, 200);
  const d = await (await o.fetch(zad(ADRES_ROZMOWY))).json();
  const tekst = JSON.stringify(d);
  t.diagnostic(`gość widzi z_akcji: ${JSON.stringify(d.z_akcji)}`);
  t.diagnostic(`gość widzi pobrano: ${JSON.stringify(d.pobrano)}`);
  assert.ok(!tekst.includes(sekret), 'treść odrzuconych plików nie wychodzi');
  assert.deepEqual(Object.keys(d.z_akcji).sort(), ['kiedy', 'ok'], 'gość: bez nazw plików i przebiegu');
  assert.ok(!tekst.includes('o-zdrowiu-jozza'), 'gość nie widzi nazw plików z prywatnego repozytorium');
  const j = await (await o.fetch(zad(ADRES_ROZMOWY, { kto: 'jozz' }))).json();
  assert.ok(!JSON.stringify(j).includes(sekret), 'także właściciel nie dostaje treści odrzuconych');
  assert.deepEqual(j.z_akcji.odrzucone.map((x) => x.plik), ['2026-12-09-0010-fable-o-zdrowiu-jozza.md', '2026-12-09-0011-argon.md']);
  assert.equal(j.z_akcji.przebieg, '987654321');
});

test('D5. ZNALEZISKO (drobne, uśpione): droga GET nie sprawdza nazw plików wzorem SCIEZKA, więc nazwa z GitHuba z HTML-em trafia do cechy zrodlo i do pobrano.odrzucone (gdy klucz domu zobaczy repo)', async (t) => {
  const o = miejsceNa(magazyn(), { GITHUB_DANE_TOKEN: 'token-atrapa' });
  const { uwaga } = await przygotuj(o);
  const zla = '<img src=x onerror=alert(1)>.md';
  siec.obsluga = github({ [zla]: plik(uwaga, 'Fable', 'odpowiedź spod złej nazwy'), '"><svg onload=alert(2)>.md': 'bez nagłówka', 'a/../../x.md': plik(uwaga, 'Fable', 'ukośnik w nazwie') });
  try {
    const d = await (await o.fetch(zad(ADRES_ROZMOWY))).json();
    const zrodla = odpowiedziPod(o, uwaga).map((x) => x.cechy.zrodlo);
    t.diagnostic(`zaobserwowano D5: zrodlo odpowiedzi = ${JSON.stringify(zrodla)}; pobrano.odrzucone = ${JSON.stringify(d.pobrano.odrzucone)}`);
    assert.ok(zrodla.every((z) => /^jaskinia\/slowa\/[A-Za-z0-9._-]{1,120}\.md$/.test(z)), 'bezpieczne oczekiwanie: obie drogi przepuszczają tylko nazwy z SCIEZKA');
  } finally { siec.obsluga = null; }
});
