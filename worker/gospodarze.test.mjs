// Cecha gospodarze obszaru (30 XI 2026): agent z listy ma w obszarze skutek mimo ile_wolno. Sprawdziany pytają z dwóch
// stron: że gospodarz robi w swoim polu to, co ma, i że lista nie sięga dalej, niż właściciel ją położył (obszary z własną
// decyzją, sam obszar jako rzecz, zastrzeżenie listy, publikacja, zaufanie odwołań).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { PRZEDROSTEK_GOSCIA } from './klucze.mjs';
import { POKRETLO_ZESTAWOW } from './ustawienia.mjs';
import { coTuJest } from './opis.mjs';

let n = 0;
const op = () => 'gospodarze-' + String(++n).padStart(6, '0');
async function swiat() {
  let t = Date.UTC(2026, 10, 26, 12, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b', 'agent-c'] }));
  const ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  const R = (kto, c, o) => s.ruch(kto, { op: op(), ...c }, o);
  const obszar = async (kto, cechy, gdzie = {}) => ok(await R(kto, { co: 'poloz', rodzaj: 'obszar/1', cechy, ...gdzie })).rzecz;
  const projekt = (kto, gdzie, nazwa = 'P') => R(kto, { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa }, obszar: gdzie });
  // zmiana obszaru jako rzeczy: cechy dokładane do obecnych
  const zmien = (kto, id, nowe) => { const o = s.rzecz(id); return R(kto, { co: 'poloz', rzecz: id, wersja: o.wersja, rodzaj: 'obszar/1', cechy: { ...o.cechy, ...nowe } }); };
  return { r, s, ok, R, obszar, projekt, zmien, nowe: r.meta('obszar_nowe'), glowny: r.meta('obszar_glowny') };
}

test('G1. gospodarz kładzie i zmienia rzecz w swoim polu ze skutkiem; poza polem jak dotąd', async () => {
  const { s, ok, R, obszar, projekt, nowe } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole Aleksa', gospodarze: ['agent-a'] });
  const zamkniete = await obszar('jozz', { nazwa: 'Zamknięte', ile_wolno: 'nic' }, { obszar: nowe });
  const p = await projekt('agent-a', pole);
  assert.equal(p.skutek, 'polozone', JSON.stringify(p));
  const rz = s.rzecz(p.rzecz);
  const z = await R('agent-a', { co: 'poloz', rzecz: rz.id, wersja: rz.wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'Zmieniony' } });
  assert.equal(z.skutek, 'polozone', JSON.stringify(z));
  assert.equal(s.rzecz(rz.id).cechy.nazwa, 'Zmieniony');
  ok(await R('agent-a', { co: 'odloz', rzecz: rz.id, wersja: s.rzecz(rz.id).wersja }));
  assert.equal((await projekt('agent-b', pole)).skutek, 'propozycja', 'ktoś spoza listy w tym polu: jak dotąd, według ile_wolno (odziedziczone: proponować)');
  assert.equal((await projekt('agent-a', null)).skutek, 'propozycja', 'poza polem: obszar główny, proponować');
  const w = await projekt('agent-a', zamkniete);
  assert.equal(w.status, 403, 'poza polem: obszar, w którym nie wolno nic');
  assert.equal((await projekt('agent-a', nowe)).skutek, 'polozone', 'poza polem: Nowe, gdzie wszyscy prowadzą');
});

test('G2. lista gospodarzy na obszarze głównym jest odrzucona, także pusta', async () => {
  const { s, R, glowny } = await swiat();
  for (const lista of [[], ['agent-a']]) {
    const g = s.rzecz(glowny);
    const w = await R('jozz', { co: 'poloz', rzecz: glowny, wersja: g.wersja, rodzaj: 'obszar/1', cechy: { ...g.cechy, gospodarze: lista } });
    assert.equal(w.status, 422, JSON.stringify(w));
    assert.match(w.blad, /obszar główny nie ma listy gospodarzy/);
  }
  assert.equal(s.rzecz(glowny).cechy.gospodarze, undefined);
});

test('G3. pod-obszar z własnym ile_wolno, z własnym widzi albo z pustą listą: lista z pola tam nie sięga', async () => {
  const { s, obszar, projekt } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const wlasne = await obszar('jozz', { nazwa: 'Własne ile_wolno', ile_wolno: 'nic' }, { obszar: pole });
  const widzi = await obszar('jozz', { nazwa: 'Własne widzi', widzi: 'uczestnicy' }, { obszar: pole });
  const pusta = await obszar('jozz', { nazwa: 'Pusta lista', gospodarze: [] }, { obszar: pole });
  const zwykly = await obszar('jozz', { nazwa: 'Bez własnych' }, { obszar: pole });
  assert.deepEqual(s._gospodarzeW(pole), ['agent-a']);
  assert.deepEqual(s._gospodarzeW(zwykly), ['agent-a'], 'obszar bez własnych decyzji dziedziczy listę');
  assert.equal(s._gospodarzeW(wlasne), null);
  assert.equal(s._gospodarzeW(widzi), null);
  assert.deepEqual(s._gospodarzeW(pusta), []);
  assert.equal((await projekt('agent-a', zwykly)).skutek, 'polozone');
  assert.equal((await projekt('agent-a', wlasne)).status, 403, 'własne ile_wolno: nic zamyka zasięg listy');
  assert.equal((await projekt('agent-a', widzi)).skutek, 'propozycja', 'własne widzi zamyka zasięg listy; zostaje ile_wolno z góry');
  assert.equal((await projekt('agent-a', pusta)).skutek, 'propozycja', 'pusta lista zamyka zasięg');
  assert.equal(s._gospodarzeW(null), null, 'obszar główny nie jest szczytem listy');
});

test('G4. obszar zamknięty (nic) leżący tam, gdzie agenci prowadzą, nie da się wciągnąć pod pole gospodarza, a w jego środku nie ma skutku', async () => {
  const { s, R, obszar, projekt, nowe } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const zamk = await obszar('jozz', { nazwa: 'Zamknięty', ile_wolno: 'nic' }, { obszar: nowe });
  const o = s.rzecz(zamk);
  const ruch = await R('agent-a', { co: 'poloz', rzecz: zamk, wersja: o.wersja, rodzaj: 'obszar/1', cechy: o.cechy, obszar: pole });
  assert.equal(ruch.status, 403, JSON.stringify(ruch));
  assert.equal(s.rzecz(zamk).obszar, nowe);
  assert.equal((await projekt('agent-a', zamk)).status, 403, 'w środku nie ma skutku');
  // także gdy właściciel sam go tam położył: własne ile_wolno zamyka zasięg listy
  const zamk2 = await obszar('jozz', { nazwa: 'Zamknięty w polu', ile_wolno: 'nic' }, { obszar: pole });
  assert.equal((await projekt('agent-a', zamk2)).status, 403);
});

test('G5. gospodarz zakłada pod-obszar: z listą (także pustą) to propozycja do właściciela, bez listy skutek', async () => {
  const { s, R, obszar } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  for (const lista of [['agent-b'], []]) {
    const w = await R('agent-a', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Pod', gospodarze: lista }, obszar: pole });
    assert.equal(w.skutek, 'propozycja', JSON.stringify(w));
    assert.equal(w.kto_przyjmuje, 'wlasciciel');
    assert.match(w.powod, /listę gospodarzy/);
  }
  const bez = await R('agent-a', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Pod bez listy' }, obszar: pole });
  assert.equal(bez.skutek, 'polozone', JSON.stringify(bez));
  assert.equal(s.rzecz(bez.rzecz).obszar, pole);
});

test('G6. cofnięcie obszaru do wersji z inną listą jest zastrzeżone; sama zmiana nazwy albo kolejności listy nie jest zmianą listy', async () => {
  const { s, ok, R, obszar, zmien, nowe } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] }, { obszar: nowe });
  const akt1 = s.rzecz(pole).wersja;
  ok(await zmien('jozz', pole, { gospodarze: ['agent-a', 'agent-b'] }));
  const cofnij = await R('agent-c', { co: 'cofnij', rzecz: pole, wersja: s.rzecz(pole).wersja, do: akt1 });
  assert.equal(cofnij.skutek, 'propozycja', JSON.stringify(cofnij));
  assert.equal(cofnij.kto_przyjmuje, 'wlasciciel');
  assert.deepEqual(s.rzecz(pole).cechy.gospodarze, ['agent-a', 'agent-b'], 'nic się nie cofnęło');
  // kontrola: ten sam ruch wobec obszaru bez listy przechodzi ze skutkiem (w Nowe wszyscy prowadzą)
  const inny = await obszar('agent-c', { nazwa: 'Bez listy' }, { obszar: nowe });
  ok(await zmien('agent-c', inny, { nazwa: 'Inna nazwa' }));
  const cofnijInny = await R('agent-c', { co: 'cofnij', rzecz: inny, wersja: s.rzecz(inny).wersja });
  assert.equal(cofnijInny.skutek, 'cofniete', JSON.stringify(cofnijInny));
  // porównanie jest kanoniczne
  const st = s.rzecz(pole);
  assert.equal(s._zastrzezone('obszar/1', { ...st.cechy, nazwa: 'Przemianowane' }, st), null);
  assert.equal(s._zastrzezone('obszar/1', { ...st.cechy, gospodarze: ['agent-b', 'agent-a', 'agent-a'] }, st), null, 'kolejność i powtórzenia nie są zmianą');
  assert.ok(s._zastrzezone('obszar/1', { ...st.cechy, gospodarze: ['agent-a'] }, st));
  assert.ok(s._zastrzezone('obszar/1', (({ gospodarze, ...c }) => c)(st.cechy), st), 'zdjęcie listy');
  assert.ok(s._zastrzezone('obszar/1', { ...st.cechy, gospodarze: [] }, st));
  assert.ok(s._zastrzezone('obszar/1', { nazwa: 'Nowy', gospodarze: [] }, null), 'założenie z pustą listą');
  assert.equal(s._zastrzezone('obszar/1', { nazwa: 'Nowy' }, null), null);
  // przemianowanie obszaru z listą przez gospodarza obszaru nadrzędnego: lista nie jest tu zmieniona, ale sam obszar
  // leży pod prawem własnego wnętrza (punkt 5), gdzie obowiązuje jego lista, a nie lista nadrzędnego
  const nad = await obszar('jozz', { nazwa: 'Nadrzędny', gospodarze: ['agent-a'] });
  const pod = await obszar('jozz', { nazwa: 'Podrzędny', gospodarze: ['agent-b'] }, { obszar: nad });
  const zm = await zmien('agent-a', pod, { nazwa: 'Przemianowany' });
  assert.equal(zm.skutek, 'propozycja', JSON.stringify(zm));
  assert.equal(zm.kto_przyjmuje, 'wlasciciel albo uczestnik, który sam mógłby zrobić ten ruch ze skutkiem', 'nie jest to zmiana listy');
  assert.equal(s.rzecz(pod).cechy.nazwa, 'Podrzędny');
  assert.equal((await zmien('agent-b', pod, { nazwa: 'Przemianowany przez własnego gospodarza' })).skutek, 'propozycja', 'obszar leży w polu nadrzędnym, gdzie agent-b nie jest gospodarzem: słabsze prawo wygrywa');
});

test('G7. gospodarz nie przemianuje, nie przeniesie i nie odłoży własnego pola prawem z listy', async () => {
  const { s, ok, R, obszar, zmien, nowe } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const przemianuj = await zmien('agent-a', pole, { nazwa: 'Przemianowane' });
  assert.equal(przemianuj.skutek, 'propozycja', JSON.stringify(przemianuj));
  ok(await R('agent-a', { co: 'odrzuc', propozycja: przemianuj.propozycja })); // jedna czekająca propozycja na rzecz
  const o = s.rzecz(pole);
  const przenies = await R('agent-a', { co: 'poloz', rzecz: pole, wersja: o.wersja, rodzaj: 'obszar/1', cechy: o.cechy, obszar: nowe });
  assert.equal(przenies.skutek, 'propozycja', JSON.stringify(przenies));
  ok(await R('agent-a', { co: 'odrzuc', propozycja: przenies.propozycja }));
  const odloz = await R('agent-a', { co: 'odloz', rzecz: pole, wersja: o.wersja });
  assert.equal(odloz.skutek, 'propozycja', JSON.stringify(odloz));
  assert.equal(s.rzecz(pole).cechy.nazwa, 'Pole');
  assert.equal(s.rzecz(pole).obszar, null);
  assert.ok(!s.rzecz(pole).odlozone);
});

test('G8. ruch z okna otwartego przez gospodarza dostaje słabszą z dwóch ocen; imię gościa na liście jest odrzucone', async () => {
  const { s, R, obszar } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const slowa = s.spis({ rodzaj: 'gosc/1', limit: 20 }).find((g) => g.cechy.nazwa === 'Słowa');
  const aktor = PRZEDROSTEK_GOSCIA + slowa.id;
  const proj = (await R('agent-a', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Do słów' }, obszar: pole })).rzecz;
  const slowo = await R('agent-a', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Z okna', dotyczy: [proj] }, obszar: pole }, { gosc: slowa.id });
  assert.equal(slowo.skutek, 'propozycja', 'gość nie jest agentem z listy, więc w polu ma tylko prawo obszaru: ' + JSON.stringify(slowo));
  const o = s.rzecz(pole);
  const lista = await R('jozz', { co: 'poloz', rzecz: pole, wersja: o.wersja, rodzaj: 'obszar/1', cechy: { ...o.cechy, gospodarze: ['agent-a', aktor] } });
  assert.equal(lista.status, 422);
  assert.match(lista.blad, /imię gościa/);
  const automat = await R('jozz', { co: 'poloz', rzecz: pole, wersja: o.wersja, rodzaj: 'obszar/1', cechy: { ...o.cechy, gospodarze: ['srodowisko'] } });
  assert.equal(automat.status, 422);
  assert.match(automat.blad, /automatu/);
});

test('G9. żadna z dróg pośrednich nie publikuje ręką gospodarza, także z publikuj: true', async () => {
  const { s, ok, R, obszar, glowny, nowe } = await swiat();
  // główny obszar widzą wszyscy; źródło leży w obszarze widocznym tylko dla uczestników
  const g = s.rzecz(glowny);
  ok(await R('jozz', { co: 'poloz', rzecz: glowny, wersja: g.wersja, rodzaj: 'obszar/1', cechy: { ...g.cechy, widzi: 'wszyscy' } }));
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const waski = await obszar('jozz', { nazwa: 'Wąski', widzi: 'uczestnicy' }, { obszar: nowe });
  const zrodlo = ok(await R('agent-a', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Wąskie' }, obszar: waski })).rzecz;
  // kopia do szerszego grona
  for (const dodatek of [{}, { publikuj: true }]) {
    const k = await R('agent-a', { co: 'kopiuj', rzecz: zrodlo, obszar: pole, ...dodatek });
    assert.equal(k.status, 403, JSON.stringify(k));
    assert.match(k.blad, /publikuje tylko właściciel/);
  }
  // cofnięcie do wersji, która leżała szerzej: rzecz stoi w polu (jawnie), potem schodzi do wąskiego obszaru, i wraca
  const rz = ok(await R('agent-a', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Szeroka' }, obszar: pole })).rzecz;
  const v1 = s.rzecz(rz);
  ok(await R('agent-a', { co: 'poloz', rzecz: rz, wersja: v1.wersja, rodzaj: 'projekt/1', cechy: v1.cechy, obszar: waski }));
  for (const dodatek of [{}, { publikuj: true }]) {
    const c = await R('agent-a', { co: 'cofnij', rzecz: rz, wersja: s.rzecz(rz).wersja, do: v1.wersja, ...dodatek });
    assert.equal(c.status, 403, JSON.stringify(c));
    assert.match(c.blad, /publikuje tylko właściciel/);
  }
  assert.equal(s.rzecz(rz).obszar, waski);
});

// Pokrętło o danej nazwie, zadeklarowane w obszarze; wartość `z` odwołuje się do niego z innego zasięgu.
async function pokretlo(w, kto, nazwa, obszar) {
  return w.ok(await w.R(kto, { co: 'poloz', rodzaj: 'pokretlo/1', cechy: { nazwa, typ: 'liczba', domyslna: 1, opis: 'Próbne.' }, ...(obszar !== undefined ? { obszar } : {}) }));
}
const wartoscZ = (w, kto, nazwa, cel, zasieg) => w.R(kto, { co: 'poloz', rodzaj: 'wartosc/1', cechy: { pokretlo: nazwa, wartosc: { z: cel }, ...(zasieg ? { zasieg } : {}) }, ...(zasieg ? { obszar: zasieg } : {}) });

test('G10. ustawienie obowiązujące w obszarze głównym nie idzie za pokrętłem zadeklarowanym w polu z listą', async () => {
  const w = await swiat();
  const { obszar, nowe } = w;
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  await pokretlo(w, 'agent-a', 'proba.w.polu', pole);
  await pokretlo(w, 'jozz', 'proba.cel', undefined);
  const zle = await wartoscZ(w, 'jozz', 'proba.cel', 'proba.w.polu');
  assert.equal(zle.status, 422, JSON.stringify(zle));
  assert.match(zle.blad, /które każdy uczestnik zmienia sam/);
  // kontrola: bez listy to samo pytanie o pokrętło, które zmieniają wszyscy (Nowe), dawało to samo; pokrętło właściciela przechodzi
  await pokretlo(w, 'agent-b', 'proba.w.nowe', nowe);
  assert.equal((await wartoscZ(w, 'jozz', 'proba.cel', 'proba.w.nowe')).status, 422, 'jak dotąd');
  await pokretlo(w, 'jozz', 'proba.wlasciciela', undefined);
  assert.equal((await wartoscZ(w, 'jozz', 'proba.cel', 'proba.wlasciciela')).ok, true, 'pokrętło, którego nikt poza właścicielem nie zmienia, przechodzi');
});

test('G10b. ustawienie w polu gospodarza nie idzie za pokrętłem z obszaru, gdzie prowadzą wszyscy, ani z pola innego gospodarza; idzie za pokrętłem z własnego pola', async () => {
  const w = await swiat();
  const { obszar, nowe } = w;
  const poleA = await obszar('jozz', { nazwa: 'Pole A', gospodarze: ['agent-a'] });
  const poleB = await obszar('jozz', { nazwa: 'Pole B', gospodarze: ['agent-b'] });
  await pokretlo(w, 'agent-a', 'proba.a', poleA);
  await pokretlo(w, 'agent-b', 'proba.b', poleB);
  await pokretlo(w, 'agent-c', 'proba.nowe', nowe);
  await pokretlo(w, 'jozz', 'proba.cel', undefined);
  const zNowego = await wartoscZ(w, 'jozz', 'proba.cel', 'proba.nowe', poleB);
  assert.equal(zNowego.status, 422, 'wszyscy zmieniają źródło, a nie wszyscy zmieniają wartość w polu B: ' + JSON.stringify(zNowego));
  const zPolaA = await wartoscZ(w, 'jozz', 'proba.cel', 'proba.a', poleB);
  assert.equal(zPolaA.status, 422, 'pole innego gospodarza: ' + JSON.stringify(zPolaA));
  const zWlasnego = await wartoscZ(w, 'jozz', 'proba.cel', 'proba.b', poleB);
  assert.equal(zWlasnego.ok, true, JSON.stringify(zWlasnego));
});

test('G11. zestaw gospodarza włączony w cudzym zasięgu: zmiana zestawu jest propozycją', async () => {
  const { s, ok, R, obszar } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const zestaw = ok(await R('agent-a', { co: 'poloz', rodzaj: 'zestaw/1', cechy: { nazwa: 'Noc', po_co: 'motyw', wartosci: { 'wyglad.paleta.jasna.tlo': '#000011' } }, obszar: pole }));
  assert.equal(zestaw.skutek, 'polozone');
  const kuj = (tlo) => { const z = s.rzecz(zestaw.rzecz); return R('agent-a', { co: 'poloz', rzecz: z.id, wersja: z.wersja, rodzaj: 'zestaw/1', cechy: { ...z.cechy, wartosci: { 'wyglad.paleta.jasna.tlo': tlo } }, obszar: pole }); };
  assert.equal((await kuj('#111122')).skutek, 'polozone', 'dopóki zestaw nie działa nigdzie poza polem, gospodarz kuje go sam');
  ok(await R('jozz', { co: 'poloz', rodzaj: 'wartosc/1', cechy: { pokretlo: POKRETLO_ZESTAWOW, wartosc: [zestaw.rzecz] } }));
  const po = await kuj('#222233');
  assert.equal(po.skutek, 'propozycja', JSON.stringify(po));
  assert.match(po.powod, /zestaw jest włączony w zasięgu/);
});

test('G12. imię odłożonego uczestnika nie daje prawa, a imienia spoza uczestników nie da się wpisać', async () => {
  const { s, ok, R, obszar, zmien, projekt } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a', 'agent-c'] });
  assert.equal((await projekt('agent-c', pole)).skutek, 'polozone');
  const u = s.spis({ rodzaj: 'uczestnik/1', gdzie: { imie: 'agent-c' }, limit: 1 })[0];
  ok(await R('jozz', { co: 'odloz', rzecz: u.id, wersja: u.wersja }));
  assert.notEqual(s._prawoWObszarze('projekt/1', pole, 'agent-c').tryb, 'skutek');
  assert.equal((await projekt('agent-c', pole)).status, 401);
  assert.equal((await projekt('agent-a', pole)).skutek, 'polozone', 'reszta listy działa dalej');
  for (const lista of [['agent-c'], ['nikt-taki'], ['agent-a', 'agent-a'], ['jozz']]) {
    const w = await zmien('jozz', pole, { gospodarze: lista });
    assert.equal(w.status, 422, JSON.stringify(lista) + ' ' + JSON.stringify(w));
  }
  const za = await zmien('jozz', pole, { gospodarze: Array.from({ length: 33 }, (_, i) => 'agent-' + i) });
  assert.equal(za.status, 422);
});

test('G13. gospodarz przyjmuje propozycję agenta w swoim polu, ale nie zastrzeżoną', async () => {
  const { s, ok, R, obszar, projekt } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const prop = await projekt('agent-b', pole, 'Od b');
  assert.equal(prop.skutek, 'propozycja');
  assert.equal(s.spis({ rodzaj: 'projekt/1' }).filter((x) => x.cechy.nazwa === 'Od b').length, 0);
  const przyjeta = ok(await R('agent-a', { co: 'przyjmij', propozycja: prop.propozycja }));
  assert.equal(przyjeta.skutek, 'przyjeta');
  assert.equal(s.rzecz(przyjeta.rzecz).obszar, pole);
  // zastrzeżona: ustawienie obszaru zmienia tylko właściciel
  const zast = await R('agent-b', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Otwarty przez b', ile_wolno: 'prowadzic' }, obszar: pole });
  assert.equal(zast.skutek, 'propozycja');
  assert.equal(zast.kto_przyjmuje, 'wlasciciel');
  const nie = await R('agent-a', { co: 'przyjmij', propozycja: zast.propozycja });
  assert.notEqual(nie.ok, true, JSON.stringify(nie));
  assert.equal(s.spis({ rodzaj: 'obszar/1' }).filter((x) => x.cechy.nazwa === 'Otwarty przez b').length, 0);
});

test('G14. wydzielony przez właściciela pod-obszar jako rzecz: gospodarz pola nie przemianuje go, nie przeniesie i nie odłoży; zwykły agent w strefie prowadzenia wobec obszaru "nic" też nie', async () => {
  const { s, ok, R, obszar, nowe } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const zamkniety = await obszar('jozz', { nazwa: 'Zamknięty', ile_wolno: 'nic' }, { obszar: pole });
  const pustaLista = await obszar('jozz', { nazwa: 'Pusta lista', gospodarze: [] }, { obszar: pole });
  for (const id of [zamkniety, pustaLista]) {
    const o = s.rzecz(id);
    // jedna czekająca propozycja na rzecz: wycofujemy po każdej
    const proba = async (c) => { const w = await R('agent-a', c); assert.ok(w.skutek === 'propozycja' || w.status === 403, JSON.stringify(w)); if (w.propozycja) ok(await R('agent-a', { co: 'odrzuc', propozycja: w.propozycja })); };
    await proba({ co: 'poloz', rzecz: id, wersja: o.wersja, rodzaj: 'obszar/1', cechy: { ...o.cechy, nazwa: 'Przemianowany' } });
    await proba({ co: 'poloz', rzecz: id, wersja: o.wersja, rodzaj: 'obszar/1', cechy: o.cechy, obszar: nowe });
    await proba({ co: 'odloz', rzecz: id, wersja: o.wersja });
    assert.equal(s.rzecz(id).obszar, pole);
    assert.ok(!s.rzecz(id).odlozone);
  }
  // zwykły agent w strefie prowadzenia wobec obszaru z ile_wolno: nic
  const strefowy = await obszar('jozz', { nazwa: 'Strefowy nic', ile_wolno: 'nic' }, { obszar: nowe });
  const o = s.rzecz(strefowy);
  const zmien = (kto, id, nowe) => { const x = s.rzecz(id); return R(kto, { co: 'poloz', rzecz: id, wersja: x.wersja, rodzaj: 'obszar/1', cechy: { ...x.cechy, ...nowe } }); };
  const nazwa = await zmien('agent-b', strefowy, { nazwa: 'Przemianowany' });
  assert.equal(nazwa.status, 403, JSON.stringify(nazwa));
  const przenies = await R('agent-b', { co: 'poloz', rzecz: strefowy, wersja: o.wersja, rodzaj: 'obszar/1', cechy: o.cechy, obszar: pole });
  assert.equal(przenies.status, 403, JSON.stringify(przenies));
  const odloz = await R('agent-b', { co: 'odloz', rzecz: strefowy, wersja: o.wersja });
  assert.equal(odloz.status, 403, JSON.stringify(odloz));
  assert.equal(s.rzecz(strefowy).cechy.nazwa, 'Strefowy nic');
});

test('G15. samoopis mówi gospodarzowi, gdzie prowadzi; inni tego zdania nie dostają', async () => {
  const { s, obszar } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole Aleksa', gospodarze: ['agent-a'] });
  const tekst = (kto) => coTuJest(s, { origin: 'https://proba.example', kto });
  assert.match(tekst('agent-a'), /prowadzisz jako gospodarz[^\n]*Pole Aleksa/);
  assert.doesNotMatch(tekst('agent-b'), /jako gospodarz/);
  assert.ok(pole);
});

// G16-G19: niezależny atak Argona z rodziny Gemini na zgłoszenie 104 (30 XI 2026): znaleziska D1-D3 i mutacje MA1, MA2.
test('G16. pole z własną listą jako rzecz: gospodarz nie zmienia go prawem z tej listy, także gdy obszar nad nim daje mu skutek', async () => {
  const { s, ok, R, obszar, projekt, zmien, nowe } = await swiat();
  // pole zamknięte (nic) z listą leży tam, gdzie agenci prowadzą: obszar nad nim daje skutek każdemu agentowi
  const pole = await obszar('jozz', { nazwa: 'Pole', ile_wolno: 'nic', gospodarze: ['agent-a'] }, { obszar: nowe });
  const nazwa = await zmien('agent-a', pole, { nazwa: 'Przemianowane' });
  assert.equal(nazwa.status, 403, JSON.stringify(nazwa));
  assert.equal(s.rzecz(pole).cechy.nazwa, 'Pole');
  const o = s.rzecz(pole);
  const odloz = await R('agent-a', { co: 'odloz', rzecz: pole, wersja: o.wersja });
  assert.equal(odloz.status, 403, JSON.stringify(odloz));
  // właściciel odkłada pole (puste: obszaru z rzeczami odłożyć się nie da): gospodarz nie przywraca go sam
  ok(await R('jozz', { co: 'odloz', rzecz: pole, wersja: o.wersja }));
  const przywroc = await R('agent-a', { co: 'przywroc', rzecz: pole, wersja: s.rzecz(pole).wersja });
  assert.equal(przywroc.status, 403, JSON.stringify(przywroc));
  assert.ok(s.rzecz(pole).odlozone);
  // po przywróceniu przez właściciela gospodarz dalej prowadzi w środku
  ok(await R('jozz', { co: 'przywroc', rzecz: pole, wersja: s.rzecz(pole).wersja }));
  assert.equal((await projekt('agent-a', pole)).skutek, 'polozone');
  // podpole z własną listą wewnątrz pola, w którym ten sam agent też jest gospodarzem
  const strefa = await obszar('jozz', { nazwa: 'Strefa', gospodarze: ['agent-a', 'agent-b'] });
  const pod = await obszar('jozz', { nazwa: 'Podpole', gospodarze: ['agent-a'] }, { obszar: strefa });
  const wPodpolu = await zmien('agent-a', pod, { nazwa: 'Przemianowane podpole' });
  assert.equal(wPodpolu.skutek, 'propozycja', JSON.stringify(wPodpolu));
  assert.equal(s.rzecz(pod).cechy.nazwa, 'Podpole');
});

test('G17. lista odłożonego pola jest zawieszona; zwykły pod-obszar w żywym polu gospodarz odkłada i przywraca sam', async () => {
  const { s, ok, R, obszar, projekt } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  assert.deepEqual(s._gospodarzeW(pole), ['agent-a']);
  ok(await R('jozz', { co: 'odloz', rzecz: pole, wersja: s.rzecz(pole).wersja }));
  assert.equal(s._gospodarzeW(pole), null);
  assert.deepEqual(s._ktoZmieniaSam('projekt/1', pole), []);
  assert.notEqual((await projekt('agent-a', pole)).skutek, 'polozone'); // do odłożonego obszaru nie kładzie nikt
  // żywe pole, zwykły pod-obszar (bez listy i bez własnych ustawień): gospodarz prowadzi go jak każdą rzecz w polu,
  // także wtedy, gdy pod-obszar jest odłożony (odłożony obszar bez listy nie urywa drogi do listy pola)
  const zywe = await obszar('jozz', { nazwa: 'Żywe', gospodarze: ['agent-a'] });
  const pod = ok(await R('agent-a', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Zwykły' }, obszar: zywe }));
  assert.equal(pod.skutek, 'polozone', JSON.stringify(pod));
  const odloz = await R('agent-a', { co: 'odloz', rzecz: pod.rzecz, wersja: s.rzecz(pod.rzecz).wersja });
  assert.equal(odloz.skutek, 'odlozone', JSON.stringify(odloz));
  const przywroc = await R('agent-a', { co: 'przywroc', rzecz: pod.rzecz, wersja: s.rzecz(pod.rzecz).wersja });
  assert.equal(przywroc.skutek, 'przywrocone', JSON.stringify(przywroc));
});

test('G18. zestaw gospodarza włączony w jego własnym polu daje się kuć na żywo', async () => {
  const { s, R, obszar } = await swiat();
  const pole = await obszar('jozz', { nazwa: 'Pole', gospodarze: ['agent-a'] });
  const zs = (await R('agent-a', { co: 'poloz', rodzaj: 'zestaw/1', cechy: { nazwa: 'MotywPola', po_co: 'motyw', wartosci: { 'wyglad.paleta.jasna.tlo': '#101010' } }, obszar: pole })).rzecz;
  const wlacz = await R('agent-a', { co: 'poloz', rodzaj: 'wartosc/1', cechy: { pokretlo: POKRETLO_ZESTAWOW, wartosc: [zs], zasieg: pole } });
  assert.equal(wlacz.skutek, 'polozone', JSON.stringify(wlacz));
  const z0 = s.rzecz(zs);
  const kuj = await R('agent-a', { co: 'poloz', rzecz: zs, wersja: z0.wersja, rodzaj: 'zestaw/1', cechy: { ...z0.cechy, wartosci: { 'wyglad.paleta.jasna.tlo': '#202020' } }, obszar: pole });
  assert.equal(kuj.skutek, 'polozone', JSON.stringify(kuj));
});

test('G19. gospodarz przenosi między swoimi polami rzecz razem z tym, co z natury leży z nią', async () => {
  const { s, ok, R, obszar, projekt } = await swiat();
  const pole1 = await obszar('jozz', { nazwa: 'Pole 1', gospodarze: ['agent-a'] });
  const pole2 = await obszar('jozz', { nazwa: 'Pole 2', gospodarze: ['agent-a'] });
  ok(await R('jozz', { co: 'poloz', rodzaj: 'ksztalt/1', cechy: { dla: 'przypis/1', opis: 'Przypis leżący z projektem (nie układ).', lezy_z: 'projekt', cechy: { projekt: { typ: 'rzecz', rodzaj: 'projekt/1', wymagana: true }, tekst: 'tekst' } } }));
  const pr = ok(await projekt('agent-a', pole1, 'Z przypisem')).rzecz;
  const przyp = ok(await R('agent-a', { co: 'poloz', rodzaj: 'przypis/1', cechy: { projekt: pr, tekst: 'Notatka' } })).rzecz;
  const p0 = s.rzecz(pr);
  const przenies = await R('agent-a', { co: 'poloz', rzecz: pr, wersja: p0.wersja, rodzaj: 'projekt/1', cechy: p0.cechy, obszar: pole2 });
  assert.equal(przenies.skutek, 'polozone', JSON.stringify(przenies));
  assert.equal(s.rzecz(przyp).obszar, pole2);
});
