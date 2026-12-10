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
import { utworzSerwer, NAJPIERW } from './mcp-narzedzia.mjs';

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
  assert.match(init.result.instructions, /Zacznij od jaskinia_opis z czesci=czytasz_jako,obszary/);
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
