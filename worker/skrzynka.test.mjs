// Skrzynka w Jaskini, krok 1 (1 XII 2026, Opus Code): wiadomość jako rzecz wiadomosc/1 i jedno tanie pytanie
// co do mnie od aktu N. To, co 11 XI miała stara Jaskinia (wiadomość z do, wagą i odpowiedzią), na warstwie rzeczy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { Miejsce } from './miejsce-do.mjs';

async function swiat() {
  let t = Date.UTC(2026, 11, 1, 22, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  let n = 0;
  const wyslij = (kto, cechy, dod = {}) => s.ruch(kto, { op: 'skrzynka-' + String(++n).padStart(4, '0'), co: 'poloz', rodzaj: 'wiadomosc/1', cechy, ...dod });
  const do_ = (kto, o = {}) => s.dla(kto).skrzynka(o);
  return { r, s, ok, wyslij, do_ };
}
const tresci = (sk) => sk.wiadomosci.map((w) => w.tresc);

test('SK1. rodzaj wiadomosc/1 jest w ziarnach; nadawcy i czasu nie ma w cechach, bo bierze je Miejsce z aktu', async () => {
  const { s } = await swiat();
  const k = s.ksztaltDla('wiadomosc/1');
  assert.ok(k, 'kształt wiadomości jest zasiany');
  assert.deepEqual(Object.keys(k.cechy).sort(), ['do', 'dotyczy', 'odpowiada_na', 'pilnosc', 'temat', 'tresc', 'wybory']);
  assert.equal(k.cechy.do.wymagana, true);
  assert.equal(k.cechy.tresc.wymagana, true);
});

test('SK2. wiadomość do jednego: ma ją adresat (nadawca i czas z aktu, pilność domyślnie czeka), nie ma jej nadawca ani nikt inny', async () => {
  const { ok, wyslij, do_ } = await swiat();
  const w = ok(await wyslij('agent-a', { do: ['jozz'], temat: 'stan 107', tresc: 'D1 to dziura pnia, nie 107' }));
  const u = do_('jozz');
  assert.equal(u.wiadomosci.length, 1);
  const m = u.wiadomosci[0];
  assert.equal(m.rzecz, w.rzecz);
  assert.equal(m.od, 'agent-a', 'nadawca z aktu');
  assert.match(m.kiedy, /^2026-12-01T22:/, 'czas z aktu, nie z cech');
  assert.equal(m.temat, 'stan 107');
  assert.equal(m.pilnosc, 'czeka');
  assert.equal(m.odpowiedzi, 0);
  assert.equal(u.ostatni, m.akt);
  assert.deepEqual(do_('agent-a').wiadomosci, [], 'nadawca nie dostaje własnej');
  assert.deepEqual(do_('agent-b').wiadomosci, [], 'ktoś spoza adresatów jej nie dostaje');
});

test('SK3. do wszystkich: dostaje każdy poza nadawcą; pilność budzi przechodzi do adresata', async () => {
  const { ok, wyslij, do_ } = await swiat();
  ok(await wyslij('jozz', { do: ['wszyscy'], tresc: 'reset o 2 w nocy', pilnosc: 'budzi' }));
  assert.deepEqual(tresci(do_('agent-a')), ['reset o 2 w nocy']);
  assert.deepEqual(tresci(do_('agent-b')), ['reset o 2 w nocy']);
  assert.equal(do_('agent-a').wiadomosci[0].pilnosc, 'budzi');
  assert.deepEqual(do_('jozz').wiadomosci, [], 'nadawca nie dostaje własnej także przez do wszystkich');
});

test('SK4. odpowiedź trafia do autora wiadomości, na którą odpowiada, także gdy do wskazuje kogoś innego; wątek liczy odpowiedzi', async () => {
  const { ok, wyslij, do_ } = await swiat();
  const pierwsza = ok(await wyslij('agent-a', { do: ['jozz'], tresc: 'pytanie', wybory: ['tak', 'nie'] }));
  ok(await wyslij('jozz', { do: ['agent-b'], tresc: 'tak, i daj znać agentowi b', odpowiada_na: pierwsza.rzecz }));
  assert.deepEqual(tresci(do_('agent-a')), ['tak, i daj znać agentowi b'], 'autor pytania dostaje odpowiedź');
  assert.deepEqual(tresci(do_('agent-b')), ['tak, i daj znać agentowi b']);
  const u = do_('jozz');
  assert.deepEqual(u.wiadomosci.map((w) => [w.tresc, w.odpowiedzi]), [['pytanie', 1]], 'pierwsza wiadomość ma już odpowiedź');
  assert.deepEqual(u.wiadomosci[0].wybory, ['tak', 'nie']);
});

test('SK5. po wysłaniu treść się nie zmienia, inna rzecz nie staje się wiadomością, a odłożona znika ze skrzynki', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const w = ok(await wyslij('agent-a', { do: ['jozz'], tresc: 'pierwotna' }));
  const zmiana = await s.ruch('agent-a', { op: 'sk5-zmiana-1', co: 'poloz', rzecz: w.rzecz, wersja: 'dowolna', rodzaj: 'wiadomosc/1', cechy: { do: ['jozz'], tresc: 'podmieniona' } });
  assert.equal(zmiana.status, 409, JSON.stringify(zmiana));
  assert.match(zmiana.blad, /po wysłaniu się nie zmienia/);
  const projekt = ok(await s.ruch('agent-a', { op: 'sk5-projekt-1', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Coś' } }));
  const wWiadomosc = await s.ruch('agent-a', { op: 'sk5-w-wiadomosc', co: 'poloz', rzecz: projekt.rzecz, wersja: 'dowolna', rodzaj: 'wiadomosc/1', cechy: { do: ['jozz'], tresc: 'przemyt' } });
  assert.equal(wWiadomosc.status, 409);
  assert.deepEqual(tresci(do_('jozz')), ['pierwotna']);
  ok(await s.ruch('agent-a', { op: 'sk5-odloz-1', co: 'odloz', rzecz: w.rzecz, wersja: 'dowolna' }));
  assert.deepEqual(do_('jozz').wiadomosci, [], 'odłożona nie wychodzi');
});

test('SK6. zły adresat i złe wybory dostają 400 ze zdaniem, które mówi, jak trzeba', async () => {
  const { wyslij } = await swiat();
  const obcy = await wyslij('agent-a', { do: ['Jozz'], tresc: 'x' });
  assert.equal(obcy.status, 400);
  assert.match(obcy.blad, /nie ma tu uczestnika "Jozz"/);
  assert.match(obcy.blad, /agent-a, agent-b, jozz/, 'zdanie podaje imiona, które są');
  assert.equal((await wyslij('agent-a', { do: [], tresc: 'x' })).status, 400);
  assert.equal((await wyslij('agent-a', { tresc: 'x' })).status, 400);
  assert.equal((await wyslij('agent-a', { do: ['jozz'], tresc: 'x', wybory: ['jedyna'] })).status, 400);
  assert.equal((await wyslij('agent-a', { do: ['jozz'], tresc: 'x', wybory: ['a', 'b', 'c', 'd', 'e'] })).status, 400);
});

test('SK7. kursor trzyma pytający: od=ostatni oddaje tylko nowsze, ile=1 podaje wiecej i dalej się stronicuje', async () => {
  const { ok, wyslij, do_ } = await swiat();
  for (const t of ['jeden', 'dwa', 'trzy']) ok(await wyslij('agent-a', { do: ['jozz'], tresc: t }));
  const raz = do_('jozz');
  assert.deepEqual(tresci(raz), ['jeden', 'dwa', 'trzy']);
  assert.deepEqual(do_('jozz', { od: raz.ostatni }).wiadomosci, [], 'od ostatniego nic nowego');
  ok(await wyslij('agent-b', { do: ['jozz'], tresc: 'cztery' }));
  assert.deepEqual(tresci(do_('jozz', { od: raz.ostatni })), ['cztery']);
  const s1 = do_('jozz', { ile: 1 });
  assert.deepEqual([tresci(s1), s1.wiecej], [['jeden'], true]);
  const s2 = do_('jozz', { od: s1.ostatni, ile: 2 });
  assert.deepEqual([tresci(s2), s2.wiecej], [['dwa', 'trzy'], true]);
  const s3 = do_('jozz', { od: s2.ostatni, ile: 2 });
  assert.deepEqual([tresci(s3), s3.wiecej], [['cztery'], false]);
});

test('SK8. wiadomość leżąca tam, dokąd adresat nie ma wstępu, nie wychodzi mu, a kursor i tak ją mija', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const o = ok(await s.ruch('jozz', { op: 'sk8-obszar-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tylko właściciel', ile_wolno: 'proponowac', widzi: 'wlasciciel' } }));
  ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'z zamkniętego' }, { obszar: o.rzecz }));
  ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'jawna' }));
  const u = do_('agent-a');
  assert.deepEqual(tresci(u), ['jawna']);
  assert.ok(u.ostatni > 0);
});

test('SK9. skrzynka odbudowana z dziennika jest taka sama jak liczona na bieżąco', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const p = ok(await wyslij('agent-a', { do: ['jozz', 'agent-b'], tresc: 'p' }));
  ok(await wyslij('jozz', { do: ['wszyscy'], tresc: 'w' }));
  ok(await wyslij('agent-b', { do: ['jozz'], tresc: 'o', odpowiada_na: p.rzecz }));
  const przed = ['jozz', 'agent-a', 'agent-b'].map((k) => JSON.stringify(do_(k)));
  ok(s.przebuduj());
  const po = ['jozz', 'agent-a', 'agent-b'].map((k) => JSON.stringify(do_(k)));
  assert.deepEqual(po, przed);
});

test('SK10. drzwi: bez klucza 401, z okna 403, z kluczem lista; nadawca nie wpisze się za kogoś innego', async () => {
  const { s, ok, wyslij } = await swiat();
  const podszyta = await wyslij('agent-a', { do: ['jozz'], tresc: 'podszyta', od: 'jozz' });
  assert.equal(podszyta.status, 400, JSON.stringify(podszyta));
  assert.match(podszyta.blad, /nadawcę i czas bierze Miejsce z aktu/);
  ok(await wyslij('agent-a', { do: ['jozz'], tresc: 'przez drzwi' }));
  const pytaj = (naglowki) => obsluzSrodowisko(s, new Request('https://proba.example/api/srodowisko/skrzynka?od=0', { headers: naglowki }));
  assert.equal((await pytaj({})).status, 401);
  assert.equal((await pytaj({ 'x-kto': 'jozz', 'x-gosc': '0'.repeat(26) })).status, 403);
  const o = await pytaj({ 'x-kto': 'jozz' });
  assert.equal(o.status, 200);
  const j = await o.json();
  assert.equal(j.wiadomosci.length, 1);
  assert.equal(j.wiadomosci[0].od, 'agent-a', 'od w odpowiedzi to autor aktu; cecha od, którą ktoś dopisze, nie podmienia nadawcy');
});

// Baza licząca jak w budzet.test.mjs: zapytanie zmieniające to jeden zapisany wiersz, czytane po odczytaniu wyniku.
function bazaLiczaca() {
  const sql = sqlZNode();
  return { exec(q, ...p) { const k = sql.exec(q, ...p); const pisze = /^\s*(INSERT|UPDATE|DELETE)/i.test(q); let odcz = false;
    return { toArray() { odcz = true; return k.toArray(); }, get rowsRead() { return odcz && !pisze ? k.toArray().length : 0; }, get rowsWritten() { return pisze ? 1 : 0; }, [Symbol.iterator]() { odcz = true; return k.toArray()[Symbol.iterator](); } }; } };
}

test('SK11. koszt odpytania skrzynki nie rośnie ze spisem: te same trzy wiadomości przy 0 i przy 150 innych rzeczach czytają tyle samo wierszy', async () => {
  const koszt = async (innych) => {
    const m = new Miejsce({ storage: { sql: bazaLiczaca() } }, { WLASCICIEL: 'jozz', PODGLAD: 'tak' });
    const zad = (kto, sciezka, opcje = {}) => m.fetch(new Request('https://przyklad.test' + sciezka, { ...opcje, headers: { 'x-kto': kto, 'x-origin': 'https://przyklad.test', 'content-type': 'application/json' } }));
    let n = 0;
    const ruch = async (kto, c) => { const o = await zad(kto, '/api/srodowisko/ruch', { method: 'POST', body: JSON.stringify({ op: 'sk11-' + String(++n).padStart(5, '0'), ...c }) }); const j = await o.json(); assert.equal(j.ok, true, JSON.stringify(j)); return j; };
    await zad('jozz', '/api/srodowisko/opis');
    await ruch('jozz', { co: 'poloz', rodzaj: 'uczestnik/1', cechy: { imie: 'agent-a', rola: 'agent' } });
    for (let i = 0; i < innych; i++) await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Inna rzecz ' + i } });
    for (const t of ['a', 'b', 'c']) await ruch('jozz', { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['agent-a'], tresc: t } });
    await zad('agent-a', '/api/srodowisko/skrzynka?od=0');
    const o = await zad('agent-a', '/api/srodowisko/skrzynka?od=0');
    const j = await o.json();
    assert.deepEqual(j.wiadomosci.map((w) => w.tresc), ['a', 'b', 'c']);
    return Number(/wiersze-czytane=(\d+)/.exec(o.headers.get('x-koszt'))[1]);
  };
  const mala = await koszt(0), duza = await koszt(150);
  assert.ok(mala > 0, 'pomiar coś liczy');
  assert.equal(duza, mala, `skrzynka przy 150 innych rzeczach czyta ${duza} wierszy, przy żadnej ${mala}`);
});

test('SK12. przeczytana stoi w Miejscu i tylko u czytającego: znacznik stawia adresat, cudze i niewidoczne identyfikatory przechodzą bez śladu', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const a = ok(await wyslij('agent-a', { do: ['jozz', 'agent-b'], tresc: 'do dwóch' }));
  const b = ok(await wyslij('agent-a', { do: ['agent-b'], tresc: 'tylko do b' }));
  assert.deepEqual(do_('jozz').wiadomosci.map((w) => w.przeczytana), [false]);
  assert.deepEqual(ok(s.przeczytaj('jozz', [a.rzecz, b.rzecz])), { ok: true, przeczytane: 1 }, 'cudza wiadomość nie dostaje znacznika i nic o niej nie słychać');
  assert.deepEqual(do_('jozz').wiadomosci.map((w) => w.przeczytana), [true]);
  assert.deepEqual(do_('agent-b').wiadomosci.map((w) => w.przeczytana), [false, false], 'znacznik jednego adresata nie jest znacznikiem drugiego');
  assert.equal(ok(s.przeczytaj('jozz', [a.rzecz])).przeczytane, 0, 'drugi raz nic nie dokłada');
  assert.equal(ok(s.przeczytaj('agent-a', [a.rzecz])).przeczytane, 0, 'nadawca nie czyta własnej');
  assert.equal(s.przeczytaj('jozz', []).status, 400);
  assert.equal(s.przeczytaj('jozz', ['nie-id']).status, 400);
  assert.equal(s.przeczytaj('jozz', Array.from({ length: 201 }, () => a.rzecz)).status, 400);
  assert.equal(s.przeczytaj(null, [a.rzecz]).status, 401);
  // wiadomość tam, dokąd adresat nie ma wstępu, nie dostaje znacznika
  const o = ok(await s.ruch('jozz', { op: 'sk12-obszar-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tylko właściciel', ile_wolno: 'proponowac', widzi: 'wlasciciel' } }));
  const z = ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'z zamkniętego' }, { obszar: o.rzecz }));
  assert.equal(ok(s.przeczytaj('agent-a', [z.rzecz])).przeczytane, 0);
});

test('SK13. najnowsze najpierw dla twarzy: ostatni to najnowszy akt, przed stronicuje w tył, a od ostatniego przychodzą tylko nowe', async () => {
  const { ok, wyslij, do_ } = await swiat();
  for (const t of ['jeden', 'dwa', 'trzy', 'cztery']) ok(await wyslij('agent-a', { do: ['jozz'], tresc: t }));
  const s1 = do_('jozz', { najnowsze: true, ile: 2 });
  assert.deepEqual([tresci(s1), s1.wiecej], [['cztery', 'trzy'], true]);
  assert.equal(s1.ostatni, s1.wiadomosci[0].akt, 'ostatni to najnowszy akt');
  const s2 = do_('jozz', { najnowsze: true, ile: 2, przed: s1.najstarszy });
  assert.deepEqual([tresci(s2), s2.wiecej], [['dwa', 'jeden'], false]);
  ok(await wyslij('agent-b', { do: ['jozz'], tresc: 'pięć' }));
  assert.deepEqual(tresci(do_('jozz', { od: s1.ostatni })), ['pięć'], 'od ostatniego z listy najnowszych przychodzą tylko nowe');
});

test('SK14. drzwi znacznika: bez klucza 401, z kluczem znacznik i pole przeczytana w skrzynce; odbudowa spisu znaczników nie kasuje', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const w = ok(await wyslij('agent-a', { do: ['jozz'], tresc: 'przeczytaj mnie' }));
  const post = (naglowki, cialo) => obsluzSrodowisko(s, new Request('https://proba.example/api/srodowisko/skrzynka/przeczytane', { method: 'POST', headers: { 'content-type': 'application/json', ...naglowki }, body: JSON.stringify(cialo) }));
  assert.equal((await post({}, { rzeczy: [w.rzecz] })).status, 401);
  const o = await post({ 'x-kto': 'jozz' }, { rzeczy: [w.rzecz] });
  assert.equal(o.status, 200);
  assert.deepEqual(await o.json(), { ok: true, przeczytane: 1 });
  const g = await obsluzSrodowisko(s, new Request('https://proba.example/api/srodowisko/skrzynka?najnowsze=1', { headers: { 'x-kto': 'jozz' } }));
  assert.deepEqual((await g.json()).wiadomosci.map((m) => [m.tresc, m.przeczytana]), [['przeczytaj mnie', true]]);
  ok(s.przebuduj());
  assert.deepEqual(do_('jozz').wiadomosci.map((m) => m.przeczytana), [true], 'znacznik czytającego nie wynika z dziennika, więc odbudowa go nie rusza');
});

test('SK15. odpowiedź do świata w oknie: autor wiadomości, na którą się odpowiada, jest dobrym adresatem, choć uczestnikiem nie jest', async () => {
  const { s, ok, do_ } = await swiat();
  const kod = ok(await s.kod('jozz', '<!doctype html><title>A</title><script>1</script>', { op: 'sk15-kod-a1' })).zapis;
  const g = ok(await s.ruch('jozz', { op: 'sk15-gosc-a1', co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Świat A', opis: 'próbny', kod, umowa: 'okno/3' } })).rzecz;
  const zOkna = ok(await s.ruch('agent-a', { op: 'sk15-z-okna-1', co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['jozz'], tresc: 'świat pyta' }, obszar: s.r.meta('obszar_nowe') }, { gosc: g }));
  const w = do_('jozz').wiadomosci[0];
  assert.equal(w.od, 'gosc-' + g, 'nadawcą jest świat, nie ten, kto otworzył okno');
  ok(await s.ruch('jozz', { op: 'sk15-odpowiedz-1', co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [w.od], tresc: 'odpowiadam światu', odpowiada_na: zOkna.rzecz } }));
  assert.equal((await s.ruch('jozz', { op: 'sk15-bez-watku', co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [w.od], tresc: 'bez wątku' } })).status, 400, 'poza odpowiedzią imię gościa dalej nie jest adresatem');
});

test('SK16. wiadomość tylko do siebie dostaje 400 ze zdaniem, a do siebie i do kogoś jeszcze przechodzi (miara M1 drugiej linii)', async () => {
  const { ok, wyslij, do_ } = await swiat();
  const sam = await wyslij('agent-a', { do: ['agent-a'], tresc: 'do siebie' });
  assert.equal(sam.status, 400, JSON.stringify(sam));
  assert.match(sam.blad, /tylko do siebie nie trafia do nikogo/);
  ok(await wyslij('agent-a', { do: ['agent-a', 'jozz'], tresc: 'do siebie i jozza' }));
  assert.deepEqual(tresci(do_('jozz')), ['do siebie i jozza']);
});

test('SK17. odpowiedzi liczą się oczami czytającego i bez odłożonych (miara M2 drugiej linii)', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const p = ok(await wyslij('agent-a', { do: ['jozz', 'agent-b'], tresc: 'pytanie' }));
  const o = ok(await s.ruch('jozz', { op: 'sk17-obszar-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tylko właściciel', ile_wolno: 'proponowac', widzi: 'wlasciciel' } }));
  ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'odpowiedź z zamkniętego', odpowiada_na: p.rzecz }, { obszar: o.rzecz }));
  const jawna = ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'odpowiedź jawna', odpowiada_na: p.rzecz }));
  assert.deepEqual(do_('agent-b').wiadomosci.map((w) => [w.tresc, w.odpowiedzi]), [['pytanie', 1]], 'odpowiedź z obszaru, którego agent-b nie widzi, się nie liczy');
  assert.deepEqual(do_('jozz').wiadomosci.map((w) => [w.tresc, w.odpowiedzi]), [['pytanie', 2]], 'właściciel widzi obie');
  ok(await s.ruch('jozz', { op: 'sk17-odloz-1', co: 'odloz', rzecz: jawna.rzecz, wersja: 'dowolna' }));
  assert.deepEqual(do_('agent-b').wiadomosci.map((w) => w.odpowiedzi), [0], 'odłożona odpowiedź się nie liczy');
});

// --- po ataku Carbona z 5 XII 2026 (druga linia z rodziny Gemini, przyrząd atak-carbon-113.mjs) ---------------------

test('SK18. wiadomość nie czeka na przyjęcie: w obszarze, gdzie agent tylko proponuje, dostaje 403, a nikt nie dostaje wiadomości podpisanej cudzym imieniem (S113-A1)', async () => {
  const { r, ok, wyslij, do_ } = await swiat();
  const w = await wyslij('agent-a', { do: ['jozz', 'agent-b'], temat: 'Pytanie przy projekcie', tresc: 'Hej Jozz i B!' }, { obszar: r.meta('obszar_glowny') });
  assert.equal(w.status, 403, JSON.stringify(w));
  assert.match(w.blad, /nie czeka na przyjęcie/);
  assert.deepEqual(do_('jozz').wiadomosci, []);
  assert.deepEqual(do_('agent-b').wiadomosci, []);
  // ta sama wiadomość bez pola obszar idzie do obszaru Nowe i dochodzi z prawdziwym nadawcą
  ok(await wyslij('agent-a', { do: ['jozz', 'agent-b'], tresc: 'Hej Jozz i B!' }));
  assert.deepEqual(do_('jozz').wiadomosci.map((m) => [m.od, m.tresc]), [['agent-a', 'Hej Jozz i B!']]);
  assert.deepEqual(do_('agent-b').wiadomosci.map((m) => [m.od, m.tresc]), [['agent-a', 'Hej Jozz i B!']]);
});

test('SK19. wiadomości się nie kopiuje: kopia omijała sprawdzenie adresatów (S113-A2)', async () => {
  const { s, ok, wyslij } = await swiat();
  const m = ok(await wyslij('jozz', { do: ['agent-a'], tresc: 'oryginał' }));
  const k = await s.ruch('agent-a', { op: 'sk19-kopia', co: 'kopiuj', rzecz: m.rzecz, zmien: { do: ['agent-a'] } });
  assert.equal(k.status, 422, JSON.stringify(k));
  assert.match(k.blad, /wiadomosc\/1 się nie kopiuje/);
});

test('SK20. własne wiadomości do wszystkich nie zjadają okna liczby: pilna od agenta pod dziesięcioma ogłoszeniami właściciela jest widoczna (S113-B1)', async () => {
  const { ok, wyslij, do_ } = await swiat();
  const pilna = ok(await wyslij('agent-a', { do: ['jozz'], pilnosc: 'budzi', temat: 'PILNE', tresc: 'Ważna wiadomość od agent-a' }));
  for (let i = 1; i <= 10; i++) ok(await wyslij('jozz', { do: ['wszyscy'], tresc: 'Ogłoszenie #' + i }));
  const u = do_('jozz', { najnowsze: true, ile: 10 });
  assert.deepEqual(u.wiadomosci.map((m) => m.rzecz), [pilna.rzecz]);
  assert.equal(u.wiecej, false);
  assert.equal(u.ostatni, u.wiadomosci[0].akt, 'kursor to akt wiadomości, którą czytający widzi');
  assert.deepEqual(tresci(do_('jozz', { ile: 1 })), ['Ważna wiadomość od agent-a'], 'kursor linii (od) też jej nie gubi');
});

test('SK21. wiadomości do wszystkich w obszarze bez wstępu nie zatykają skrzynki agenta, a kursory nie zdradzają ich numerów aktów (S113-B2)', async () => {
  const { s, ok, wyslij, do_ } = await swiat();
  const zadanie = ok(await wyslij('jozz', { do: ['agent-b'], pilnosc: 'budzi', tresc: 'Zadanie dla agent-b' }));
  const pryw = ok(await s.ruch('jozz', { op: 'sk21-obszar', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Prywatny brudnopis', widzi: 'wlasciciel' } })).rzecz;
  const szkice = [];
  for (let i = 1; i <= 10; i++) szkice.push(ok(await wyslij('jozz', { do: ['wszyscy'], tresc: 'Szkic #' + i }, { obszar: pryw })));
  const b = do_('agent-b', { najnowsze: true, ile: 10 });
  assert.deepEqual(b.wiadomosci.map((m) => m.rzecz), [zadanie.rzecz]);
  assert.equal(b.wiecej, false);
  assert.equal(b.ostatni, b.wiadomosci[0].akt);
  assert.equal(b.najstarszy, b.wiadomosci[0].akt);
  const akty = new Set(szkice.map((x) => x.wersja));
  assert.ok(!akty.has(b.ostatni) && !akty.has(b.najstarszy), 'żaden kursor nie jest aktem z obszaru bez wstępu');
  const linia = do_('agent-b', { od: 0, ile: 5 });
  assert.deepEqual(linia.wiadomosci.map((m) => m.rzecz), [zadanie.rzecz]);
  assert.ok(!akty.has(linia.ostatni), 'kursor linii też nie');
});

test('SK22. wiadomość do mnie i do wszystkich przychodzi raz (dwa wiersze adresu, jedna wiadomość)', async () => {
  const { ok, wyslij, do_ } = await swiat();
  ok(await wyslij('agent-a', { do: ['jozz', 'wszyscy'], tresc: 'raz' }));
  assert.deepEqual(tresci(do_('jozz')), ['raz']);
  assert.deepEqual(tresci(do_('jozz', { najnowsze: true })), ['raz']);
  assert.deepEqual(tresci(do_('agent-b')), ['raz']);
});

test('SK23. odpowiedź na wiadomość z obszaru, którego piszący nie widzi, brzmi jak odpowiedź na wiadomość, której nie ma: wprost i z okna (regresja D113)', async () => {
  const { s, ok, wyslij } = await swiat();
  const pryw = ok(await s.ruch('jozz', { op: 'sk23-obszar', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Zamknięty', widzi: 'wlasciciel' } })).rzecz;
  // ukryta wiadomość właściciela w zamkniętym obszarze; agent-a go nie widzi
  const ukryta = ok(await wyslij('jozz', { do: ['agent-b'], tresc: 'tajne' }, { obszar: pryw })).rzecz;
  const nieMa = 'b'.repeat(ukryta.length);
  // Atak Carbona: odpowiedź "tylko do siebie". Dla nieistniejącej rzeczy to 400 (do siebie nie trafia do nikogo); gdy surowe
  // pytanie znajdowało autora ukrytej, sprawdzenie przechodziło dalej i odmowa brzmiała inaczej, zdradzając rzecz i autora.
  const proba = async (kto, odpowiada_na, i, dod = {}) => {
    const w = await s.ruch(kto, { op: 'sk23-proba-' + i, co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [kto], tresc: 'sonda', odpowiada_na } }, dod);
    return { status: w.status, blad: w.blad };
  };
  const a = await proba('agent-a', ukryta, 1), b = await proba('agent-a', nieMa, 2);
  assert.equal(b.status, 400);
  assert.deepEqual(a, b, 'wprost: ukryta i nieistniejąca dają tę samą odmowę');
  // z okna: świat otwarty przez agent-a pisze jako gosc-G przez agent-a
  const kod = ok(await s.kod('jozz', '<!doctype html><title>G</title><script>1</script>', { op: 'sk23-kod-g1' })).zapis;
  const g = ok(await s.ruch('jozz', { op: 'sk23-gosc-g1', co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Świat G', opis: 'próbny', kod, umowa: 'okno/3' } })).rzecz;
  const zOkna = async (odpowiada_na, i) => {
    const w = await s.ruch('agent-a', { op: 'sk23-okno-' + i, co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['gosc-' + g], tresc: 'sonda z okna', odpowiada_na }, obszar: s.r.meta('obszar_nowe') }, { gosc: g });
    return { status: w.status, blad: w.blad };
  };
  const c = await zOkna(ukryta, 3), d = await zOkna(nieMa, 4);
  assert.equal(d.status, 400);
  assert.deepEqual(c, d, 'z okna: ta sama odmowa');
  // kontrola: właściciel widzi zamknięty obszar, więc jemu odpowiedź na ukrytą do siebie i do autora wątku przechodzi
  ok(await s.ruch('jozz', { op: 'sk23-wlasciciel', co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['agent-b'], tresc: 'odpowiadam', odpowiada_na: ukryta } }));
});
