// Doganianie Warsztatu (7 XII 2026, pomocnik Fable): po cudzym akcie strona czyta tylko różnicę spisu, po własnym nic.
// Dwie obietnice pilnowane tu na prawdziwym rdzeniu Miejsca (node:sqlite), nie na atrapie:
// 1. różnica `spis?odlozone=razem&po=<akt>` włożona do trzymanej mapy daje tę samą listę, w tej samej kolejności,
//    co pełny spis po zmianie (położona, zmieniona, odłożona, przywrócona rzecz);
// 2. położenie ręki to dwa akty, a odpowiedź ruchu podaje numer drugiego - na tym strona rozpoznaje własne akty.
//    Gdyby to się zmieniło, sprawdzian pęknie tutaj, zanim strona zacznie czytać różnicę po każdym własnym geście.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Rdzen, skrot } from './miejsce.mjs';
import { przyjmijWiadomosc, rozglos } from './zywe.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { powodCalosci, wlozRoznice, listaJakSpis, ZnaneAkty, RODZAJE_CALOSCI, calySpis, powitanieKanalu } from '../public/warsztat/doganianie.mjs';

async function swiat() {
  const db = new DatabaseSync(':memory:');
  let t = Date.UTC(2026, 11, 7, 20, 0, 0);
  const r = new Rdzen(sqlZNode(db), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  let nr = 0;
  const ruch = async (c, kto = 'jozz') => {
    const w = await s.ruch(kto, { op: `warsztat-dogon-${String(++nr).padStart(4, '0')}`, ...c });
    assert.equal(w.ok, true, JSON.stringify(w));
    return w;
  };
  // Czytanie tymi samymi drzwiami co strona (srodowisko-http), jako właściciel.
  const czytaj = async (adres) => (await obsluzSrodowisko(s, new Request('http://x' + adres, { headers: { 'x-kto': 'jozz' } }))).json();
  return { s, ruch, czytaj };
}

const repo = (i) => ({ rodzaj: 'repo/1', cechy: { pelna_nazwa: `probny/r${i}`, nazwa: `r${i}`, adres: `https://example.invalid/r${i}`, stan_na: '2026-12-07T20:00:00.000Z' } });
const bezCzasu = (l) => l.map((r) => r.id);

test('różnica włożona do mapy daje ten sam spis i tę samą kolejność co pełne czytanie', async () => {
  const { s, ruch, czytaj } = await swiat();
  const ids = [];
  for (let i = 0; i < 6; i++) ids.push((await ruch({ co: 'poloz', ...repo(i) })).rzecz);
  const pelny = await czytaj('/api/srodowisko/spis');
  assert.equal(pelny.wszystko, true);
  const mapa = new Map(pelny.rzeczy.map((r) => [r.id, r]));
  const znane = new ZnaneAkty(); znane.przeczytane(pelny.akt, { calosc: true });

  // położona, zmieniona, odłożona, a potem przywrócona inna (z dwóch kolejnych doganiań)
  await ruch({ co: 'poloz', ...repo(9) }, 'agent-probny');
  const zm = s.rzecz(ids[1]);
  await ruch({ co: 'poloz', rzecz: zm.id, wersja: zm.wersja, rodzaj: 'repo/1', cechy: { ...zm.cechy, ladna_nazwa: 'zmieniona' } });
  await ruch({ co: 'odloz', rzecz: ids[2], wersja: s.rzecz(ids[2]).wersja });
  await ruch({ co: 'odloz', rzecz: ids[3], wersja: s.rzecz(ids[3]).wersja });

  const r1 = await czytaj(`/api/srodowisko/spis?odlozone=razem&po=${znane.dane}`);
  assert.equal(powodCalosci({ roznica: r1, od: znane.dane, bazaPelna: true }), null);
  assert.ok(r1.rzeczy.length >= 4 && r1.rzeczy.length < pelny.rzeczy.length, 'różnica jest mała: ' + r1.rzeczy.length);
  const w1 = wlozRoznice(mapa, r1.rzeczy);
  assert.equal(w1.zdjete, 2);
  znane.przeczytane(r1.akt);
  let teraz = await czytaj('/api/srodowisko/spis');
  assert.deepEqual(bezCzasu(listaJakSpis(mapa)), bezCzasu(teraz.rzeczy));
  assert.deepEqual(listaJakSpis(mapa), teraz.rzeczy, 'całe rzeczy, nie tylko identyfikatory');
  assert.ok(!mapa.has(ids[2]) && mapa.get(ids[1]).cechy.ladna_nazwa === 'zmieniona');

  await ruch({ co: 'przywroc', rzecz: ids[3], wersja: s.rzecz(ids[3], { odlozone: 'razem' }).wersja });
  const r2 = await czytaj(`/api/srodowisko/spis?odlozone=razem&po=${znane.dane}`);
  wlozRoznice(mapa, r2.rzeczy);
  teraz = await czytaj('/api/srodowisko/spis');
  assert.deepEqual(listaJakSpis(mapa), teraz.rzeczy);
  assert.ok(mapa.has(ids[3]));
});

test('położenie to dwa akty, a odpowiedź ruchu podaje numer drugiego; po nim strona nie musi nic czytać', async () => {
  const { s, ruch } = await swiat();
  const r = await ruch({ co: 'poloz', ...repo(1) });
  const widok = s.spis({ rodzaj: 'widok/1' })[0];
  const znane = new ZnaneAkty(); znane.przeczytane(s.ostatniNr(), { calosc: true });
  const przed = s.ostatniNr();
  const m = await ruch({ co: 'poloz', gest: 'gest-warsztat-1', rodzaj: 'miejsce/1', cechy: { widok: widok.id, rzecz: r.rzecz, x: 10, y: 20, skala: 1, szer: 200, wys: 120 } });
  assert.equal(s.ostatniNr(), przed + 2, 'położenie = zapis treści + przesunięcie głowy');
  assert.equal(m.wersja, przed + 2);
  znane.wlasny(m.wersja - 1, m.wersja);
  assert.equal(znane.trzebaDogonic(s.ostatniNr()), false);
  const m2 = await ruch({ co: 'poloz', gest: 'gest-warsztat-2', rzecz: m.rzecz, wersja: m.wersja, rodzaj: 'miejsce/1', cechy: { widok: widok.id, rzecz: r.rzecz, x: 30, y: 20, skala: 1, szer: 200, wys: 120 } });
  const o = await ruch({ co: 'odloz', gest: 'gest-warsztat-3', rzecz: m2.rzecz, wersja: m2.wersja });
  assert.equal(o.wersja, m2.wersja + 2, 'odłożenie też dwa akty');
  znane.wlasny(m2.wersja - 1, m2.wersja); znane.wlasny(o.wersja - 1, o.wersja);
  assert.equal(znane.trzebaDogonic(s.ostatniNr()), false);
  assert.equal(znane.dane, przed, 'dane strony dalej liczą się od ostatniego czytania: różnica weźmie też własne zmiany');
});

test('ZnaneAkty: cudzy akt przed własnym zatrzymuje licznik, czytanie go dosuwa, całość ustawia od nowa', () => {
  const z = new ZnaneAkty(); z.przeczytane(100, { calosc: true });
  z.wlasny(101, 102);
  assert.equal(z.widziany, 102);
  // cudze 103-104, potem własne 105-106: licznik stoi na 102, numer 106 każe dogonić
  z.wlasny(105, 106);
  assert.equal(z.widziany, 102);
  assert.equal(z.trzebaDogonic(106), true);
  assert.equal(z.trzebaDogonic(102), false);
  z.przeczytane(104);
  assert.equal(z.widziany, 106, 'po różnicy do 104 własne 105-106 dosuwają licznik');
  assert.equal(z.dane, 104);
  z.przeczytane(106);
  // Miejsce podmienione (wwóz): numer mniejszy niż znany
  z.przeczytane(40, { calosc: true });
  assert.equal(z.widziany, 40);
  assert.equal(z.trzebaDogonic(41), true);
  // śmieci nie psują licznika
  z.wlasny(NaN, 3); z.przeczytane(undefined);
  assert.equal(z.widziany, 40);
});

test('powodCalosci: kiedy różnica nie wystarcza', () => {
  const ok = { ok: true, rzeczy: [{ id: 'a', rodzaj: 'repo/1' }], wszystko: true, akt: 12 };
  assert.equal(powodCalosci({ roznica: ok, od: 10, bazaPelna: true }), null);
  assert.match(powodCalosci({ roznica: ok, od: 10, bazaPelna: false }), /baza/);
  assert.match(powodCalosci({ roznica: null, od: 10, bazaPelna: true }), /nie przyszła/);
  assert.match(powodCalosci({ roznica: { ...ok, ok: false }, od: 10, bazaPelna: true }), /nie przyszła/);
  assert.match(powodCalosci({ roznica: { ...ok, wszystko: false }, od: 10, bazaPelna: true }), /całą listą/);
  assert.match(powodCalosci({ roznica: { ...ok, akt: undefined }, od: 10, bazaPelna: true }), /numeru/);
  assert.match(powodCalosci({ roznica: { ...ok, akt: 9 }, od: 10, bazaPelna: true }), /mniejszy/);
  for (const p of RODZAJE_CALOSCI) {
    assert.match(powodCalosci({ roznica: { ...ok, rzeczy: [{ id: 'o', rodzaj: p + '1' }] }, od: 10, bazaPelna: true }), /widoczność/);
  }
});

test('wlozRoznice i listaJakSpis na samych danych', () => {
  const m = new Map([['b', { id: 'b', zmieniono: '2026-12-07T10:00:00.000Z' }], ['a', { id: 'a', zmieniono: '2026-12-07T10:00:00.000Z' }]]);
  const w = wlozRoznice(m, [{ id: 'c', zmieniono: '2026-12-07T11:00:00.000Z' }, { id: 'b', odlozone: true }, { id: 'zz', odlozone: true }, null, { id: 5 }]);
  assert.deepEqual(w, { zmienione: 1, zdjete: 1 });
  assert.deepEqual(listaJakSpis(m).map((r) => r.id), ['c', 'a']);
  m.set('b', { id: 'b', zmieniono: '2026-12-07T10:00:00.000Z' });
  assert.deepEqual(listaJakSpis(m).map((r) => r.id), ['c', 'a', 'b'], 'remis czasu: identyfikator rosnąco, jak ORDER BY zmieniono DESC, id');
});

test('calySpis: spis w kawałkach składa się w ten sam spis co jedno czytanie; akt między kawałkami każe czytać od nowa', async () => {
  const { ruch, czytaj } = await swiat();
  for (let i = 0; i < 6; i++) await ruch({ co: 'poloz', ...repo(i) });
  const pelny = await czytaj('/api/srodowisko/spis');
  assert.equal(pelny.wszystko, true);
  assert.ok(pelny.rzeczy.length > 120, 'zasiew daje dość rzeczy na kilka kawałków');

  // kawałki po 50: wynik ma te same rzeczy w tej samej kolejności i mówi, że jest cały
  let czytan = 0;
  const kawalek = (pomin) => { czytan++; return czytaj('/api/srodowisko/spis?ile=50&pomin=' + pomin); };
  const zlozony = await calySpis(kawalek);
  assert.equal(zlozony.wszystko, true);
  assert.deepEqual(bezCzasu(zlozony.rzeczy), bezCzasu(pelny.rzeczy));
  assert.equal(zlozony.akt, pelny.akt);
  assert.ok(czytan >= 3, 'spis przyszedł w kilku kawałkach');

  // akt wchodzi po pierwszym kawałku: pierwsza próba jest niespójna (rzecz ze styku mogła wypaść), druga jest cała
  let wtracone = false, proby = 0;
  const zAktem = async (pomin) => {
    if (pomin === 0) proby++;
    const k = await czytaj('/api/srodowisko/spis?ile=50&pomin=' + pomin);
    if (pomin === 0 && !wtracone) { wtracone = true; await ruch({ co: 'poloz', ...repo(77) }, 'agent-probny'); }
    return k;
  };
  const poAkcie = await calySpis(zAktem);
  const prawda = await czytaj('/api/srodowisko/spis');
  assert.equal(proby, 2, 'po zmianie numeru aktu między kawałkami czyta od nowa');
  assert.equal(poAkcie.wszystko, true);
  assert.deepEqual(bezCzasu(poAkcie.rzeczy), bezCzasu(prawda.rzeczy));

  // Miejsce, które zmienia się przy każdym czytaniu: po kilku próbach oddaje to, co ma, i NIE mówi, że to całość
  let n = 0;
  const wieczny = async (pomin) => {
    const k = await czytaj('/api/srodowisko/spis?ile=50&pomin=' + pomin);
    if (pomin === 0) await ruch({ co: 'poloz', ...repo(100 + n++) }, 'agent-probny');
    return k;
  };
  const niespojny = await calySpis(wieczny, { prob: 2 });
  assert.equal(niespojny.wszystko, false, 'strona nie może ufać różnicom, gdy baza nie jest na pewno cała');

  // jeden kawałek wystarcza: bez dodatkowych czytań
  czytan = 0;
  const jeden = await calySpis((pomin) => { czytan++; return czytaj('/api/srodowisko/spis' + (pomin ? '?pomin=' + pomin : '')); });
  assert.equal(czytan, 1);
  assert.equal(jeden.wszystko, true);
  // brak odpowiedzi
  assert.equal(await calySpis(async () => null), null);
});

test('powitanie kanału: po nim gniazdo Warsztatu słyszy akty także poza podglądem, a po samym kluczu bez t nie słyszy', async () => {
  const KLUCZ = 'klucz-wlasciciela-do-sprawdzianu';
  const env = { KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ) }), WLASCICIEL: 'jozz' };
  const gniazdo = () => {
    const g = { wyslane: [], zal: null, zamkniete: null,
      send(t) { g.wyslane.push(JSON.parse(t)); }, close(kod, powod) { g.zamkniete = { kod, powod }; },
      serializeAttachment(s) { g.zal = structuredClone(s); }, deserializeAttachment() { return g.zal ? structuredClone(g.zal) : null; } };
    return g;
  };
  // dawna wiadomość Warsztatu: sam klucz, bez t; kanał ją pomija i gniazdo pod adresem właściciela nie słyszy aktu
  const stare = gniazdo();
  await przyjmijWiadomosc(stare, JSON.stringify({ klucz: KLUCZ }), { env, podglad: false, gniazda: () => [stare], akt: () => 41 });
  assert.equal(rozglos([stare], { t: 'akt', akt: 42 }, { podglad: false }), 0);
  assert.deepEqual(stare.wyslane, []);
  // powitanie z modułu: kanał odpowiada witaj z numerem aktu i od tej chwili gniazdo słyszy akty
  const nowe = gniazdo();
  await przyjmijWiadomosc(nowe, JSON.stringify(powitanieKanalu(KLUCZ)), { env, podglad: false, gniazda: () => [nowe], akt: () => 41 });
  assert.deepEqual(nowe.wyslane.find((w) => w.t === 'witaj'), { t: 'witaj', kto: 'jozz', akt: 41 });
  assert.equal(rozglos([nowe], { t: 'akt', akt: 42 }, { podglad: false }), 1);
  assert.deepEqual(nowe.wyslane.at(-1), { t: 'akt', akt: 42 });
});
