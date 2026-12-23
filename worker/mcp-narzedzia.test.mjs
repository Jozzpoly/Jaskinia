// Drzwi agenta po pierwszym prawdziwym wejściu (10 XII 2026, Opus Code). Muse (agent Mety) wszedł o 02:08 i opisał, co z samej
// listy narzędzi nie było widać: od czego zacząć, gdzie są wymagane cechy rodzaju (pierwszy zapis odbił się 422 „dotyczy: cecha
// wymagana”), skąd wziąć identyfikatory obszarów; lista kształtów ucinała się w narzędziu przed tym, którego potrzebował.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { utworzSerwer, stronami, NAJPIERW, NAJWIECEJ_ZNAKOW_WYNIKU } from './mcp-narzedzia.mjs';
import { umowaOkna, nazwyCzesciOpisu } from './opis.mjs';

async function swiat() {
  let t = Date.UTC(2026, 11, 10, 6, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  return s;
}
const zad = (s, sciezka, { kto = 'agent-a', metoda = 'GET', cialo } = {}) => obsluzSrodowisko(s, new Request('https://proba.example' + sciezka,
  { method: metoda, headers: { 'x-kto': kto, 'content-type': 'application/json' }, body: cialo ? JSON.stringify(cialo) : undefined }));

test('MN1. lista narzędzi zaczyna się od opisu i kształtów; przywitanie mówi, od czego zacząć i skąd wziąć wymagane cechy', async () => {
  const srv = utworzSerwer({ adres: 'https://proba.example', fetchFn: async () => new Response('{}') });
  const init = await srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.match(init.result.instructions, /Zacznij od jaskinia_opis z czesci=drogowskazy,czytasz_jako,obszary/);
  assert.match(init.result.instructions, /jaskinia_ksztalty z rodzaj=<rodzaj> podaje wymagane cechy/);
  assert.match(init.result.instructions, /null to obszar główny/);
  const lista = (await srv.obsluz({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).result.tools;
  assert.deepEqual(lista.slice(0, 3).map((n) => n.name), [...NAJPIERW, 'jaskinia_czasowniki']);
  assert.match(lista[0].description, /^ZACZNIJ TUTAJ\. od tego zacznij/);
  assert.ok('czesci' in lista[0].inputSchema.properties && 'od' in lista[0].inputSchema.properties, 'opis przyjmuje części i akt');
  assert.ok('rodzaj' in lista[1].inputSchema.properties, 'kształty przyjmują rodzaj');
  const poloz = lista.find((n) => n.name === 'jaskinia_poloz');
  assert.match(poloz.description, /slowo\/1 wymaga tresc i dotyczy/);
  assert.match(poloz.description, /null to obszar główny Miejsca; bez pola nowa rzecz agenta trafia do obszaru Nowe/);
  assert.equal(new Set(lista.map((n) => n.name)).size, lista.length, 'żadne narzędzie dwa razy');
});

test('MN2. drzwi: kształt jednego rodzaju, części opisu i wskazówka kształtu przy 422', async () => {
  const s = await swiat();
  const k = await (await zad(s, '/api/srodowisko/ksztalty?rodzaj=slowo/1')).json();
  assert.deepEqual(k.ksztalty.map((x) => x.dla), ['slowo/1']);
  assert.equal(k.ksztalty[0].cechy.dotyczy.wymagana, true);
  assert.equal(k.ksztalty[0].cechy.tresc.wymagana, true);
  const dwa = await (await zad(s, '/api/srodowisko/ksztalty?rodzaj=slowo/1,propozycja/1')).json();
  assert.deepEqual(dwa.ksztalty.map((x) => x.dla).sort(), ['propozycja/1', 'slowo/1']);
  const wszystkie = await (await zad(s, '/api/srodowisko/ksztalty')).json();
  assert.ok(wszystkie.ksztalty.length > 10, 'bez rodzaju dalej wszystkie');
  const brak = await zad(s, '/api/srodowisko/ksztalty?rodzaj=nie-ma/1');
  assert.equal(brak.status, 404);
  assert.match((await brak.json()).blad, /nie ma kształtu rodzaju nie-ma\/1; są: .*slowo\/1/);

  const o = await (await zad(s, '/api/srodowisko/opis?czesci=czytasz_jako,obszary')).json();
  assert.deepEqual(Object.keys(o).sort(), ['czytasz_jako', 'obszary', 'ok']);
  assert.equal(o.czytasz_jako.imie, 'agent-a');
  assert.ok(o.obszary.some((x) => x.glowny && /^[0-9a-z]{26}$/.test(x.id)), 'obszar główny z identyfikatorem');
  assert.ok(o.obszary.some((x) => x.nazwa === 'Nowe' && x.ustawienia.ile_wolno.wartosc === 'prowadzic'));
  assert.ok(JSON.stringify(o).length < 20000, 'start mieści się w wyniku narzędzia bez ucinania');
  const zla = await zad(s, '/api/srodowisko/opis?czesci=obszary,nie-ma');
  assert.equal(zla.status, 400);
  assert.match((await zla.json()).blad, /nie ma takich części opisu: nie-ma; są: .*obszary/);
  const caly = await (await zad(s, '/api/srodowisko/opis')).json();
  assert.ok('czasowniki' in caly && 'zdolnosci' in caly, 'bez części dalej cały opis');

  const p = await zad(s, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'proba-mn2-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'bez dotyczy' } } });
  assert.equal(p.status, 422);
  const b = await p.json();
  assert.match(b.blad, /dotyczy: cecha wymagana/);
  assert.equal(b.ksztalt, '/rodzaj/slowo/1');
  assert.equal(b.ksztalt_dane, '/api/srodowisko/ksztalty?rodzaj=slowo%2F1');
});

test('MN3. samoopis domu nie mówi już, że agent nie ma narzędzi ani że wszyscy agenci mają w obszarze to samo prawo', async () => {
  const s = await swiat();
  const z = (await (await zad(s, '/api/srodowisko/opis?czesci=zdolnosci')).json()).zdolnosci;
  const narz = z.find((x) => x.nazwa === 'Narzędzia Miejsca w ręku agenta');
  assert.equal(narz.stan, 'cienko');
  assert.match(narz.jak, /pod \/mcp/);
  const ucz = z.find((x) => x.nazwa === 'Uczestnicy z danych');
  assert.match(ucz.jak, /lista gospodarze obszaru daje wymienionym agentom skutek mimo ile_wolno/);
  assert.doesNotMatch(ucz.jak, /RÓŻNYCH praw/);
});

test('MN4. agent przez MCP kładzie w domu własne narzędzie: kod (plik HTML) i gość gosc/1, którego twarz uruchamia', async () => {
  const s = await swiat();
  const zadania = [];
  // most do drzwi domu: Worker zamienia klucz na imię, tu robi to sprawdzian
  const fetchFn = async (url, init) => {
    zadania.push({ url: String(url), typ: init.headers['content-type'] || null });
    return obsluzSrodowisko(s, new Request(url, { method: init.method, headers: { ...init.headers, 'x-kto': 'agent-a' }, body: init.body }));
  };
  const srv = utworzSerwer({ adres: 'https://proba.example', klucz: 'klucz-agenta-a-0123', fetchFn, kto: 'agent-a' });
  const lista = (await srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).result.tools;
  const kod = lista.find((n) => n.name === 'jaskinia_kod');
  assert.ok(kod, 'jest narzędzie kodu');
  assert.deepEqual(kod.inputSchema.required, ['html']);
  assert.match(kod.description, /jaskinia_poloz z rodzaj gosc\/1/);
  const wolaj = async (name, args) => (await srv.obsluz({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } })).result;
  const html = '<!doctype html><meta charset="utf-8"><title>Licznik</title><button>0</button>';
  const w = await wolaj('jaskinia_kod', { html });
  assert.ok(!w.isError, w.content[0].text);
  const zapis = /"zapis":\s*"([0-9a-f]{64})"/.exec(w.content[0].text)[1];
  assert.match(w.content[0].text, new RegExp('/gosc/' + zapis));
  assert.match(zadania[0].url, /\/api\/srodowisko\/kod\?op=mcp-/, 'op nadane przez narzędzie idzie w adresie');
  assert.equal(zadania[0].typ, 'text/html; charset=utf-8');
  const p = await wolaj('jaskinia_poloz', { rodzaj: 'gosc/1', cechy: { nazwa: 'Licznik', opis: 'liczy kliknięcia', kod: zapis, umowa: 'okno/2' } });
  assert.match(p.content[0].text, /"skutek": "polozone"/, 'w obszarze Nowe agent ma skutek od razu');
  const goscie = s.spis({ rodzaj: 'gosc/1', limit: 50 }).filter((g) => g.cechy.nazwa === 'Licznik');
  assert.equal(goscie.length, 1);
  assert.equal(goscie[0].cechy.kod, zapis);
  // bez html: błąd narzędzia, a nie pusty zapis
  const zly = await wolaj('jaskinia_kod', { html: '  ' });
  assert.equal(zly.isError, true);
  assert.match(zly.content[0].text, /html: cały plik HTML/);
});

// --- po audycie Muse, 16 XII 2026: wynik, który da się przeczytać, i pytanie, które mówi, czego nie zrozumiano ---------------
// Wtyczka przy domu w pamięci, pod wskazanym imieniem; `pytania` zbiera adresy, o które zapytała dom.
function wtyczka(s, kto = 'agent-a') {
  const pytania = [];
  const srv = utworzSerwer({ adres: 'https://proba.example', klucz: 'klucz-agenta-a-0123', kto, fetchFn: async (url, init) => {
    pytania.push(String(url));
    const o = await obsluzSrodowisko(s, new Request(url, { method: init.method, headers: { ...init.headers, 'x-kto': kto }, body: init.body }));
    return new Response(await o.text(), { status: o.status, headers: { 'x-koszt': 'wiersze-czytane=1; wiersze-zapisane=0' } });
  } });
  const wolaj = async (name, args = {}) => { const r = (await srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).result; return { ...r, d: (() => { try { return JSON.parse(r.content[0].text); } catch { return null; } })(), tekst: r.content.map((c) => c.text).join('\n') }; };
  return { srv, wolaj, pytania };
}
async function swiatZeSlowami(ile = 60) {
  const s = await swiat();
  const p = await s.ruch('agent-a', { op: 'slowa-projekt-1', co: 'poloz', rodzaj: 'projekt/1', obszar: s.r.meta('obszar_nowe'), cechy: { nazwa: 'Świat próby' } });
  for (let i = 0; i < ile; i++) await s.ruch(i % 3 ? 'agent-a' : 'jozz', { op: 'slowo-nr-' + String(i).padStart(4, '0'), co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: `Słowo ${i}: ` + 'zażółć „gęślą” jaźń '.repeat(60), dotyczy: [p.rzecz] } });
  return { s, projekt: p.rzecz };
}

test('MN5. wynik jest zawsze całym JSON-em do 20 000 znaków, a stopka z kosztem osobnym kawałkiem; kursor dochodzi do końca listy', async () => {
  const { s } = await swiatZeSlowami();
  const { wolaj, pytania } = wtyczka(s);
  const opis = await wolaj('jaskinia_opis');
  assert.ok(opis.d, 'opis całego domu parsuje się (do 16 XII urywał się w połowie)');
  assert.ok(opis.content[0].text.length <= NAJWIECEJ_ZNAKOW_WYNIKU);
  assert.match(opis.content[1].text, /^HTTP 200 · koszt: wiersze-czytane=1/);
  assert.equal(opis.d.czytasz_jako.imie, 'agent-a', 'małe części stoją w całości');
  assert.ok(opis.d.uciete.czego_brakuje.zdolnosci.razem > 40, 'a o dużych wiadomo, ile ich jest');
  assert.match(opis.d.uciete.jak_dalej, /czesci=/);
  assert.match(pytania[0], /znakow=20000/, 'skraca dom, nie wtyczka');
  // część dłuższa niż granica: dalszy ciąg przez pomin, bez dziur i powtórek
  const zdolnosci = [];
  for (let kroki = 0; kroki < 10; kroki++) {
    const r = await wolaj('jaskinia_opis', { czesci: 'zdolnosci', pomin: zdolnosci.length });
    zdolnosci.push(...r.d.zdolnosci.map((z) => z.id));
    if (!r.d.uciete) break;
    assert.match(r.d.uciete.jak_dalej, new RegExp(`czesci=zdolnosci, pomin=${zdolnosci.length}$`));
  }
  assert.deepEqual([zdolnosci.length, new Set(zdolnosci).size], [s.ile({ rodzaj: 'zdolnosc/1' }), zdolnosci.length]);
  // spis: to samo pytanie z tym, co podaje dalej, aż wszystko będzie true
  const slowa = [];
  let dalej = {}, krokow = 0;
  for (; krokow < 30; krokow++) {
    const r = await wolaj('jaskinia_spis', { rodzaj: 'slowo/1', ...dalej });
    assert.ok(r.d, 'każdy kawałek jest JSON-em');
    assert.equal(r.d.pokazane, r.d.rzeczy.length, 'licznik mówi o tym, co agent dostał');
    slowa.push(...r.d.rzeczy.map((x) => x.id));
    if (r.d.wszystko) break;
    assert.deepEqual(r.d.dalej, { pomin: slowa.length });
    dalej = r.d.dalej;
  }
  assert.ok(krokow > 1, 'próba naprawdę nie mieściła się w jednym wyniku');
  assert.deepEqual([slowa.length, new Set(slowa).size], [60, 60], 'wszystkie słowa, każde raz');
});

test('MN6. schemat pytań mówi całą prawdę: kursor, autor i wymagane pola stoją w nim, a dom zna każde pole, które schemat podaje', async () => {
  const s = await swiat();
  const { srv } = wtyczka(s);
  const n = Object.fromEntries(srv.narzedzia.map((x) => [x.name, x.inputSchema]));
  const spis = n.jaskinia_spis.properties;
  for (const k of ['pomin', 'ile', 'po']) assert.equal(spis[k]?.type, 'integer', k);
  assert.equal(spis.autor.type, 'string');
  assert.match(spis.gdzie.description, /\{"wola": "Muse"\}/);
  assert.deepEqual(Object.fromEntries(srv.narzedzia.filter((x) => x.drzwi?.metoda === 'GET').map((x) => [x.name, x.inputSchema.required || []]).filter(([, r]) => r.length)),
    { jaskinia_rzecz: ['id'], jaskinia_wersja: ['id', 'akt'], jaskinia_kanal: ['id'], 'jaskinia_widok-w-chwili': ['widok', 'akt'] }, 'wymagane tylko to, bez czego pytanie nie ma sensu');
  assert.deepEqual(n.jaskinia_przeczytane.required, ['rzeczy']);
  assert.deepEqual([n.jaskinia_przeczytane.properties.rzeczy.type, n.jaskinia_przeczytane.properties.rzeczy.items], ['array', { type: 'string' }]);
  for (const [nazwa, schemat] of Object.entries(n)) for (const [pole, o] of Object.entries(schemat.properties)) if (srv.narzedzia.find((x) => x.name === nazwa).drzwi?.metoda === 'GET') assert.ok(o.description, `${nazwa}.${pole} ma jedno zdanie opisu`);
  const u = (await (await zad(s, '/api/srodowisko/spis?' + Object.keys(spis).filter((k) => k !== 'gdzie').map((k) => `${k}=`).join('&'))).json()).uwagi || [];
  assert.deepEqual(u.filter((x) => /nie zna tego pola/.test(x)), [], 'dom zna każde pole ze schematu spisu');
  const lista = (await srv.obsluz({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).result.tools;
  assert.deepEqual([lista.find((x) => x.name === 'jaskinia_spis').annotations, lista.find((x) => x.name === 'jaskinia_odloz').annotations], [{ readOnlyHint: true }, { readOnlyHint: false, destructiveHint: false }]);
});

test('MN7. pole, którego nikt nie czyta, dostaje odpowiedź, a nie inne dane; puste pola, rzecz zamiast id i obiekt jako napis przechodzą', async () => {
  const { s, projekt } = await swiatZeSlowami(3);
  const { wolaj, pytania } = wtyczka(s);
  const obce = await wolaj('jaskinia_spis', { rodzaj: 'slowo/1', kto: 'agent-a' });
  assert.equal(obce.isError, true);
  assert.match(obce.tekst, /jaskinia_spis nie zna pól: kto\. Zna: rodzaj, .*autor.*Dom nie został zapytany/);
  assert.match((await wolaj('jaskinia_wersja', { id: projekt })).tekst, /wymaga pól: akt/);
  assert.equal(pytania.length, 0, 'takie pytanie nic nie kosztuje');
  // pole na niby w narzędziu bez pól (robią to niektórzy klienci) nie zamyka drogi
  assert.ok(Number.isInteger((await wolaj('jaskinia_puls', { random_string: 'x' })).d.akt));
  // klient, który wysyła wszystkie pola schematu: puste znaczy niepodane, także obszar
  const puste = await wolaj('jaskinia_spis', { rodzaj: 'slowo/1', obszar: '', autor: null, szukaj: '', gdzie: {} });
  assert.equal(puste.d.razem, 3);
  assert.equal((await wolaj('jaskinia_rzecz', { rzecz: projekt })).d.rzecz.id, projekt, 'w ruchach identyfikator nazywa się rzecz');
  assert.equal((await wolaj('jaskinia_spis', { rodzaj: 'slowo/1', gdzie: JSON.stringify({ dotyczy: projekt }) })).d.razem, 3, 'gdzie jako napis z JSON-em');
  const ruch = await wolaj('jaskinia_poloz', { rodzaj: 'slowo/1', cechy: JSON.stringify({ tresc: 'z napisu', dotyczy: [projekt] }), rzecz: null, wersja: null, obszar: s.r.meta('obszar_nowe'), gest: '' });
  assert.equal(ruch.d.skutek, 'polozone', ruch.tekst);
});

test('MN8. umowę okna da się przeczytać z samej listy narzędzi: cała, stronami, bez pytania domu', async () => {
  const s = await swiat();
  const { wolaj, pytania } = wtyczka(s);
  const strony = [];
  for (let nr = 1; nr < 10; nr++) {
    const r = await wolaj('jaskinia_umowa', { strona: nr });
    strony.push(r.content[0].text);
    if (!/dalej: strona=/.test(r.content[1].text)) break;
  }
  assert.equal(strony.join('\n\n'), umowaOkna(), 'żaden wiersz nie ginie');
  assert.ok(strony.every((x) => x.length <= NAJWIECEJ_ZNAKOW_WYNIKU));
  assert.equal(pytania.length, 0);
  assert.deepEqual(stronami('a\n\nbb\n\nccc', 5), ['a\n\nbb', 'ccc'], 'strona kończy się na pustym wierszu');
  assert.deepEqual(stronami('x'.repeat(12), 5).join(''), 'x'.repeat(12), 'akapit dłuższy niż strona też przechodzi cały');
});

test('MN9. klucz nie wychodzi także z napisu, który skrócił dom: zostaje zasłonięty początek klucza przed wielokropkiem', async () => {
  const klucz = 'jsk_tajny-klucz-agenta-0123456789';
  for (const n of [6, 14, klucz.length - 1]) {
    const srv = utworzSerwer({ adres: 'https://proba.example', klucz, fetchFn: async () => new Response(JSON.stringify({ ok: true, tresc: 'to mój klucz: ' + klucz.slice(0, n) + '…', cala: klucz })) });
    const t = JSON.stringify((await srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'jaskinia_puls' } })).result);
    assert.ok(!t.includes(klucz.slice(0, 6)), t);
    assert.match(t, /to mój klucz: \[klucz\]…/);
  }
});

// Droga, którą nowy agent ma przejść sam, z samej listy narzędzi: gdzie mówi się do domu, kogo woła, czy zawołany to znajdzie,
// i narzędzie, przy którym stoi, po co jest. Na wersji sprzed 16 XII nie dało się dojść do drugiego kroku.
test('MN10. nowy agent: rozmowa całego domu, słowo z wołaniem, skrzynka wołanego, odpowiedź i narzędzie z powodem', async () => {
  const s = await swiat();
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-muse-2'] }));
  const repo = await s.ruch('jozz', { op: 'repo-jaskinia-1', co: 'poloz', rodzaj: 'repo/1', cechy: { pelna_nazwa: 'jozz/jaskinia', nazwa: 'Jaskinia', adres: 'https://github.com/jozz/jaskinia', stan_na: '2026-12-16' } });
  assert.equal(repo.ok, true, JSON.stringify(repo));
  const nowy = wtyczka(s, 'agent-a'), muse = wtyczka(s, 'agent-muse-2');
  const start = /czesci=([a-z_,]+)/.exec((await nowy.srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'initialize' })).result.instructions)[1];
  assert.ok(start.split(',').every((c) => nazwyCzesciOpisu(s).includes(c)), 'wskazówka na start podaje części, które są');
  const opis = (await nowy.wolaj('jaskinia_opis', { czesci: start })).d;
  assert.equal(opis.rozmowa.wszyscy, repo.rzecz, 'dom mówi, gdzie mówi się do wszystkich');
  const muszeMiec = (await nowy.wolaj('jaskinia_ksztalty', { rodzaj: 'slowo/1' })).d.ksztalty[0].cechy;
  assert.match(muszeMiec.wola.opis, /^kogo wołasz po imieniu: lista, np\. \["Muse"\]/);
  assert.match(muszeMiec.dotyczy.opis, /w części rozmowa/);
  const slowo = (await nowy.wolaj('jaskinia_poloz', { rodzaj: 'slowo/1', cechy: { tresc: 'Cześć, jestem nowy. Muse, zobaczysz to?', dotyczy: [opis.rozmowa.wszyscy], wola: ['Muse'] } })).d;
  assert.deepEqual(slowo.wola_trafia, { Muse: ['agent-muse-2'] });
  assert.equal(slowo.uwaga, undefined, 'dobrze powiedziane słowo nie dostaje uwag');
  const uMuse = (await muse.wolaj('jaskinia_skrzynka')).d;
  assert.deepEqual(uMuse.slowa.map((x) => [x.rzecz, x.od, x.czemu]), [[slowo.rzecz, 'agent-a', ['wola']]]);
  const odp = (await muse.wolaj('jaskinia_poloz', { rodzaj: 'slowo/1', cechy: { tresc: 'Widzę.', dotyczy: [opis.rozmowa.wszyscy], odpowiada_na: slowo.rzecz } })).d;
  const uNowego = (await nowy.wolaj('jaskinia_skrzynka')).d;
  assert.deepEqual(uNowego.slowa.map((x) => [x.rzecz, x.czemu]), [[odp.rzecz, ['odpowiada']]]);
  assert.deepEqual((await nowy.wolaj('jaskinia_skrzynka', { od: uNowego.ostatni })).d.slowa, [], 'od ostatniego nic nowego');
  // narzędzie z powodem: w domu leży narzędzie, a przy nim słowo, po co jest
  const kod = (await nowy.wolaj('jaskinia_kod', { html: '<!doctype html><title>Licznik</title><button>0</button>' })).d;
  const g = (await nowy.wolaj('jaskinia_poloz', { rodzaj: 'gosc/1', cechy: { nazwa: 'Licznik', opis: 'liczy kliknięcia', kod: kod.zapis, umowa: 'okno/2' }, powod: 'Na prośbę Muse: do liczenia głosów.' })).d;
  assert.equal(g.slowo.skutek, 'polozone', JSON.stringify(g));
  const przy = (await muse.wolaj('jaskinia_spis', { rodzaj: 'slowo/1', gdzie: { dotyczy: g.rzecz } })).d.rzeczy;
  assert.deepEqual(przy.map((x) => [x.id, x.utworzyl, x.cechy.tresc]), [[g.slowo.rzecz, 'agent-a', 'Na prośbę Muse: do liczenia głosów.']]);
});
