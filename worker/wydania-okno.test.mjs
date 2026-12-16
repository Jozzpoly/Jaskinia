// Otwarte okno narzędzia zostaje przy swojej wersji (twarz/jaskinia/52-przyrzady.js, części <klucz-okna> i <pytanie-o-narzedzia>).
// Scena z 16 XII 2026, odtworzona w przeglądarce: narzędzie działa w jednej karcie, w domu staje jego nowa wersja (wydania.mjs), a
// druga karta albo telefon rysuje ją i zapisuje jej adres we wspólnym układzie. Pierwsza karta rysowała wtedy okno od nowa, ze starym
// adresem, którego dom już nie podaje: zamiast gry stało w nim „Nie ma takiego kodu gościa”.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const zrodlo = czytaj('52-przyrzady.js');
const czesc = (nazwa) => { const m = new RegExp(`/\\* <${nazwa}>[^\\n]*\\n([\\s\\S]*?)/\\* </${nazwa}> \\*/`).exec(zrodlo); assert.ok(m, `część <${nazwa}> stoi w pliku`); return m[1]; };
const A = 'a'.repeat(26), B = 'b'.repeat(26), STARY = 'https://dom/gosc/' + '1'.repeat(64), NOWY = 'https://dom/gosc/' + '2'.repeat(64);
const gra = (url = STARY) => ({ url, gosc: { id: A, nazwa: 'Edytor' } });

test('OW1. klucz okna mówi, co w nim działa: nowy albo dawny adres tego samego narzędzia z układu nie rysuje go od nowa', () => {
  const klucz = new Function(czesc('klucz-okna') + '\nreturn (st, e) => JSON.stringify(liveKlucz(st, e));')();
  const st = (url, id = A) => ({ url, title: 'x', gosc: id ? { id } : null }), narysowane = klucz(st(STARY), gra());
  assert.equal(klucz(st(NOWY), gra()), narysowane, 'druga karta albo telefon mają już nową wersję');
  assert.equal(klucz(st(NOWY), gra(NOWY)), klucz(st(STARY), gra(NOWY)), 'cofnięty krok układu niesie dawny adres');
  assert.notEqual(klucz(st(NOWY), gra(NOWY)), narysowane, 'po wczytaniu nowej wersji ręką klucz jest inny');
  assert.notEqual(klucz(st(NOWY, B), gra()), narysowane, 'inne narzędzie wybrane w tym oknie rysuje się');
  assert.notEqual(klucz({}, gra()), narysowane, '„Uruchom tu coś innego” rysuje wybór');
  assert.deepEqual([klucz(st('https://gra.example/'), undefined), klucz(st('https://inna.example/', null), { url: 'https://gra.example/', gosc: null })], ['["https://gra.example/"]', '["https://inna.example/"]'], 'strona spoza domu idzie za adresem, jak dotąd');
  assert.match(czytaj('50-shell.js'), /T\.liveKey\(w\.st, id\)/, 'powłoka mówi, o które okno pyta');
});

test('OW2. gdy układ zna już inną wersję, twarz pyta dom raz na taki adres, nie w kółko, także gdy dom nie odpowiada', () => {
  const swiat = (widac = 'visible') => {
    const s = { e: { ...gra(), id: 'o1' }, st: { url: STARY, gosc: { id: A } }, pytan: 0, guests: { t: Date.now(), asked: Date.now() }, document: { visibilityState: widac } };
    s.jeszcze = new Function('document', 'LIVE', 'oknoStan', 'guests', 'readGuests', czesc('pytanie-o-narzedzia') + '\nreturn guestsAgain;')(s.document, new Map([['o1', s.e]]), () => ({ st: s.st }), s.guests, () => { s.pytan++; });
    return s;
  };
  const s = swiat();
  s.jeszcze(600e3); assert.equal(s.pytan, 0, 'świeża lista i ta sama wersja: bez pytania');
  s.st = { url: NOWY, gosc: { id: A } };
  for (let i = 0; i < 50; i++) s.jeszcze(600e3);
  assert.equal(s.pytan, 1);
  s.guests.t = s.guests.asked = Date.now() - 700e3;
  s.jeszcze(600e3); assert.equal(s.pytan, 2, 'stara lista: zwykłe pytanie co dziesięć minut');
  s.guests.asked = Date.now();
  for (let i = 0; i < 50; i++) s.jeszcze(600e3);
  assert.equal(s.pytan, 2, 'dom, który nie odpowiedział, dostaje spokój na te same dziesięć minut');
  const skryta = swiat('hidden'); skryta.st = { url: NOWY, gosc: { id: A } };
  skryta.jeszcze(0); assert.equal(skryta.pytan, 0);
  skryta.document.visibilityState = 'visible'; skryta.jeszcze(600e3);
  assert.equal(skryta.pytan, 1, 'karta, na którą wraca, pyta od razu');
});

test('OW3. słowo przy narzędziu, które tu działa, pyta dom o jego wersję: raz na słowo, nie dla słów sprzed otwarcia ani dla jego własnych', () => {
  let pytan = 0;
  const slowo = (id, utworzyl = 'obserwator', dotyczy = [A]) => ({ id, utworzyl, cechy: { tresc: 'Nowa wersja: woda', dotyczy } });
  const poSlowach = new Function('document', 'LIVE', 'oknoStan', 'guests', 'readGuests', 'rzWlasciciel', 'arr', czesc('pytanie-o-narzedzia') + '\nreturn guestsPoSlowach;')(
    { visibilityState: 'visible' }, new Map([['o1', gra()]]), () => null, { t: 0, asked: 0 }, () => { pytan++; }, (kto) => kto === 'jozz', (x) => (Array.isArray(x) ? x : []));
  poSlowach([]); poSlowach([slowo('s1')]);
  assert.equal(pytan, 1, 'pierwsze słowo w pustej rozmowie też się liczy');
  for (let i = 0; i < 20; i++) poSlowach([slowo('s1')]);
  assert.equal(pytan, 1);
  poSlowach([slowo('s1'), slowo('s2', 'jozz'), slowo('s3', 'agent-neon', [B])]);
  assert.equal(pytan, 1, 'jego słowo i słowo przy czymś innym nie pytają');
  poSlowach([slowo('s1'), slowo('s4', 'agent-neon')]);
  assert.equal(pytan, 2, 'agent z kluczem położył wersję ręką i napisał, co zmienił');
});
