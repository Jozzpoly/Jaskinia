// Stan twarzy /jaskinia/ w domu (twarz/stan-w-domu.mjs, 8 XII 2026, pomocnik Fable): rzadki zapis, łączenie, 409 ze
// scaleniem, strażnik rozmiaru, brak pętli po odmowie, ponowienie tym samym op po błędzie sieci. Zegar i sieć wstrzyknięte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stanWDomu, tresc, OPOZNIENIE_MS, GRANICA_B } from '../twarz/stan-w-domu.mjs';

// Zegar ręczny: zaplanuj/odwolaj jak setTimeout, a czas posuwa `idz(ms)`.
function zegar() {
  let t = 1_000_000, n = 0;
  const zad = new Map();
  return {
    teraz: () => t,
    zaplanuj: (f, ms) => { const id = ++n; zad.set(id, { f, kiedy: t + ms }); return id; },
    odwolaj: (id) => zad.delete(id),
    async idz(ms) {
      const cel = t + ms;
      for (;;) {
        const nast = [...zad.entries()].filter(([, z]) => z.kiedy <= cel).sort((a, b) => a[1].kiedy - b[1].kiedy)[0];
        if (!nast) break;
        zad.delete(nast[0]); t = nast[1].kiedy; nast[1].f();
        await new Promise((r) => setImmediate(r));
      }
      t = cel;
      await new Promise((r) => setImmediate(r));
    },
    ile: () => zad.size,
  };
}

const stan = (nazwa, extra = {}) => ({ v: 2, cur: 'przeglad', sel: 'x', spaces: [{ id: 'przeglad', name: nazwa, L: {} }], notes: {}, saved: [], trash: [], views: {}, rev: 'r' + Math.random(), par: null, ...extra });

// Dom w pamięci: jedna rzecz, wersja to numer aktu całego domu (rośnie skokami), op jako klucz ponowienia.
function dom({ wersjaStart = 260 } = {}) {
  const d = { rzecz: null, akt: wersjaStart, opy: new Map(), zapisy: [], odczyty: 0, odpowiedz: null };
  d.czytaj = async () => { d.odczyty++; return d.rzecz ? JSON.parse(JSON.stringify(d.rzecz)) : null; };
  d.zapisz = async (c, o) => {
    d.zapisy.push({ ...c, keepalive: o.keepalive });
    if (d.odpowiedz) { const w = d.odpowiedz(c); if (w) return w; }
    if (d.opy.has(c.op)) return { status: 200, odp: { ...d.opy.get(c.op), powtorzone: true } };
    if (!d.rzecz && c.rzecz) return { status: 404, odp: { ok: false } };
    if (d.rzecz && c.wersja === undefined) return { status: 409, odp: { ok: false, status: 409, blad: 'rzecz o tym kluczu już jest', rzecz: d.rzecz.id, wersja: d.rzecz.wersja } };
    if (d.rzecz && c.wersja !== d.rzecz.wersja) return { status: 409, odp: { ok: false, status: 409, blad: 'rzecz zmieniła się po Twoim odczycie', glowa: 'rzecz:' + d.rzecz.id, wersja: d.rzecz.wersja } };
    d.akt += 3 + Math.floor(Math.random() * 5); // inne rzeczy domu też dostają akty: wersja skacze
    d.rzecz = { id: d.rzecz ? d.rzecz.id : 'R1', rodzaj: 'stan-jaskini/1', wersja: d.akt, cechy: JSON.parse(JSON.stringify(c.cechy)) };
    const odp = { ok: true, powtorzone: false, skutek: 'polozone', rzecz: d.rzecz.id, adres: '/rzecz/' + d.rzecz.id, wersja: d.akt, numer: 2 };
    d.opy.set(c.op, odp);
    return { status: 200, odp };
  };
  return d;
}

// Strona: lokalny stan i scalanie (tu proste: notatki sumą, przestrzenie z domu, gdy lokalnie się nie zmieniły).
function strona(z, d, poczatek = stan('Przegląd'), opcje = {}) {
  const st = { lokalny: poczatek, kopie: [], przyjete: [], powiedziane: [] };
  let n = 0; strona.nr = (strona.nr || 0) + 1; const nr = strona.nr; // op każdej strony inny, jak w przeglądarkach
  const m = stanWDomu({
    czyje: 'jozz', urzadzenie: 'komputer', teraz: z.teraz, zaplanuj: z.zaplanuj, odwolaj: z.odwolaj, nowyOp: () => 'op-' + nr + '-' + String(++n).padStart(6, '0'),
    czytaj: () => d.czytaj(), zapisz: (c, o) => d.zapisz(c, o), // przez d: sprawdzian może podmienić sieć po utworzeniu
    lokalny: () => ({ stan: st.lokalny, kopie: st.kopie }),
    przyjmij: (s, k, o) => { st.przyjete.push({ s, o }); st.lokalny = { ...st.lokalny, notes: { ...s.notes, ...st.lokalny.notes }, rev: 'r' + Math.random() }; },
    powiedz: (kod, x) => st.powiedziane.push({ kod, x }),
    ...opcje,
  });
  // tak jak persistNow: każda lokalna zmiana woła brudne()
  st.zmien = (f) => { st.lokalny = { ...f(st.lokalny), rev: 'r' + Math.random() }; m.brudne(); };
  return { m, st };
}

test('SD1. zapis rzadko: 20 zmian w 60 s daje jeden zapis po 25 s ciszy, a nie dwadzieścia', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  assert.equal(d.zapisy.length, 0, 'start bez rzeczy w domu niczego nie wysyła od razu');
  for (let i = 0; i < 20; i++) { st.zmien((s) => ({ ...s, spaces: [{ ...s.spaces[0], name: 'ruch ' + i }] })); await z.idz(3000); }
  assert.equal(d.zapisy.length, 0, 'w trakcie ruchów (co 3 s) nic nie idzie');
  await z.idz(OPOZNIENIE_MS);
  assert.equal(d.zapisy.length, 1, 'jeden zapis po ciszy');
  assert.equal(d.zapisy[0].cechy.stan.spaces[0].name, 'ruch 19', 'z ostatnim stanem');
  assert.equal(d.zapisy[0].rzecz, undefined, 'pierwszy zapis zakłada rzecz (bez rzecz i wersji)');
  assert.equal(d.zapisy[0].cechy.czyje, 'jozz');
  assert.equal(d.zapisy[0].cechy.format, 'jaskinia:v3');
  st.zmien((s) => ({ ...s, spaces: [{ ...s.spaces[0], name: 'potem' }] }));
  await z.idz(OPOZNIENIE_MS);
  assert.equal(d.zapisy.length, 2);
  assert.equal(d.zapisy[1].rzecz, 'R1');
  assert.equal(d.zapisy[1].wersja, d.zapisy.length && d.opy.get(d.zapisy[0].op).wersja, 'następny zapis niesie wersję z odpowiedzi, porównywaną tylko równością');
});

test('SD2. identyczna treść nie idzie (rev/par, zakładka i zaznaczenie się nie liczą); schowanie karty wysyła od razu z keepalive', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  st.zmien((s) => ({ ...s, notes: { n1: { text: 'a', upd: 1 } } }));
  await m.schowaj();
  assert.equal(d.zapisy.length, 1);
  assert.equal(d.zapisy[0].keepalive, true, 'przy schowaniu karty żądanie przeżywa zamknięcie strony');
  st.zmien((s) => ({ ...s, cur: 'granie', sel: 'y' })); // persistNow nadaje nowe rev; zmienia się tylko zakładka
  await z.idz(OPOZNIENIE_MS);
  await m.schowaj();
  assert.equal(d.zapisy.length, 1, 'bez nowego zapisu');
  assert.equal(z.ile(), 0, 'nic nie czeka w zegarze');
  assert.equal(tresc(stan('x', { rev: 1, cur: 'a' }), []), tresc(stan('x', { rev: 2, cur: 'b' }), []));
});

test('SD3. jeden zapis w locie; zmiany w trakcie łączą się w jeden następny', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  let pusc;
  const wolny = new Promise((r) => { pusc = r; });
  const zapisz = d.zapisz;
  d.zapisz = async (c, o) => { if (d.zapisy.length === 0) await wolny; return zapisz(c, o); };
  st.zmien((s) => ({ ...s, notes: { a: { text: '1' } } }));
  const p1 = m.schowaj();
  st.zmien((s) => ({ ...s, notes: { a: { text: '2' } } }));
  m.schowaj(); m.schowaj();
  pusc(); await p1;
  await z.idz(OPOZNIENIE_MS);
  assert.equal(d.zapisy.length, 2, 'pierwszy i jeden łączony');
  assert.equal(d.zapisy[1].cechy.stan.notes.a.text, '2');
});

test('SD4. 409: doczytanie, scalenie, zapis z nową wersją i NOWYM op; drugie urządzenie nie nadpisuje pierwszego', async () => {
  const z = zegar(), d = dom();
  const A = strona(z, d, stan('A'));
  await A.m.start();
  A.st.zmien((s) => ({ ...s, notes: { a: { text: 'z komputera' } } }));
  await A.m.schowaj();
  const B = strona(z, d, stan('B'));
  await B.m.start(); // czyta rzecz A
  assert.equal(B.st.przyjete.length, 1, 'telefon przyjął stan z domu przy starcie');
  assert.equal(B.st.przyjete[0].o.pierwszy, true);
  // A zapisuje znowu, zanim B wyśle: wersja B jest już stara
  A.st.zmien((s) => ({ ...s, notes: { ...s.notes, a2: { text: 'drugie z komputera' } } }));
  await A.m.schowaj();
  B.st.zmien((s) => ({ ...s, notes: { ...s.notes, b: { text: 'z telefonu' } } }));
  const przed = d.zapisy.length;
  const w = await B.m.schowaj();
  assert.equal(w, 'zapisane');
  const moje = d.zapisy.slice(przed);
  assert.equal(moje.length, 2, '409, potem udany zapis');
  assert.notEqual(moje[0].op, moje[1].op, 'po scaleniu treść jest inna, więc nowy op');
  assert.equal(moje[1].wersja, d.zapisy[przed - 1] && d.opy.get(d.zapisy[przed - 1].op).wersja, 'wersja doczytana po kolizji');
  const notatki = d.rzecz.cechy.stan.notes;
  assert.ok(notatki.a && notatki.a2 && notatki.b, 'dom ma zmiany obu urządzeń: ' + Object.keys(notatki));
});

test('SD5. 409 bez końca: najwyżej dwa ponowienia, potem przerwa, bez pętli', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  d.rzecz = { id: 'R1', wersja: 5, cechy: { stan: stan('obcy') } };
  d.odpowiedz = () => { d.rzecz.wersja += 7; return { status: 409, odp: { ok: false, status: 409, rzecz: 'R1', wersja: d.rzecz.wersja } }; };
  st.zmien((s) => ({ ...s, notes: { x: { text: 'x' } } }));
  const w = await m.schowaj();
  assert.equal(w, 'kolizja');
  assert.equal(d.zapisy.length, 3, 'pierwszy i dwa ponowienia');
  await z.idz(10 * 60000);
  assert.equal(d.zapisy.length, 3, 'nic samo z zegara');
});

test('SD6. 401, 403, 429, 503: bez pętli, przerwa rośnie, próba dopiero przy następnej zmianie; stan lokalny nietknięty', async () => {
  for (const status of [401, 403, 429, 503]) { // 503: obszar stanu jeszcze nie zasiany (dom, 8 XII 19:3x) - odmowa chwilowa
    const z = zegar(), d = dom(), { m, st } = strona(z, d);
    await m.start();
    d.odpowiedz = () => ({ status, odp: { ok: false, status } });
    st.zmien((s) => ({ ...s, notes: { x: { text: 'moje' } } }));
    await z.idz(OPOZNIENIE_MS);
    assert.equal(d.zapisy.length, 1, status + ': jedna próba');
    await z.idz(60 * 60000);
    assert.equal(d.zapisy.length, 1, status + ': godzina bez zmian, zero prób');
    assert.equal(st.lokalny.notes.x.text, 'moje', 'stan lokalny zostaje');
    st.zmien((s) => ({ ...s, notes: { x: { text: 'moje 2' } } }));
    await z.idz(OPOZNIENIE_MS);
    assert.equal(d.zapisy.length, 2, status + ': następna zmiana po przerwie próbuje raz');
    // zmiana zaraz po odmowie (w przerwie): nie wysyła
    st.zmien((s) => ({ ...s, notes: { x: { text: 'moje 3' } } }));
    await z.idz(1000);
    await m.schowaj();
    assert.equal(d.zapisy.length, 2, status + ': w przerwie nic');
    assert.ok(st.powiedziane.length >= 2);
  }
});

test('SD7. błąd sieci: ta sama treść idzie potem z TYM SAMYM op; dom rozpoznaje powtórkę', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  let zerwij = true;
  const zapisz = d.zapisz;
  d.zapisz = async (c, o) => { const w = await zapisz(c, o); if (zerwij) { zerwij = false; throw new TypeError('Failed to fetch'); } return w; }; // dom zapisał, odpowiedź zginęła
  st.zmien((s) => ({ ...s, notes: { x: { text: 'raz' } } }));
  assert.equal(await m.schowaj(), 'blad-sieci');
  await z.idz(20000); // po przerwie (15 s)
  assert.equal(await m.schowaj(), 'powtorzone');
  assert.equal(d.zapisy.length, 2);
  assert.equal(d.zapisy[0].op, d.zapisy[1].op, 'ten sam op');
  assert.equal(d.opy.size, 1, 'dom zapisał raz');
  st.zmien((s) => ({ ...s, notes: { x: { text: 'dwa' } } }));
  await m.schowaj();
  assert.notEqual(d.zapisy[2].op, d.zapisy[1].op, 'nowa treść, nowy op');
  assert.equal(d.zapisy[2].wersja, d.opy.get(d.zapisy[0].op).wersja, 'wersja z odpowiedzi na powtórkę');
  assert.equal(d.rzecz.cechy.stan.notes.x.text, 'dwa');
});

test('SD8. strażnik rozmiaru: stan ponad granicę nie idzie, strona mówi raz; za duże kopie idą bez kopii', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  st.zmien((s) => ({ ...s, saved: [{ id: 'z', data: 'x'.repeat(GRANICA_B + 10) }] }));
  assert.equal(await m.schowaj(), 'za-duzy');
  assert.equal(await m.schowaj(), 'za-duzy');
  assert.equal(d.zapisy.length, 0);
  assert.equal(st.powiedziane.filter((x) => x.kod === 'za-duzy').length, 1, 'powiedziane raz, nie przy każdej próbie');
  st.zmien((s) => ({ ...s, saved: [] }));
  st.kopie = [{ id: 'b', at: 1, data: 'y'.repeat(GRANICA_B + 10) }];
  assert.equal(await m.schowaj(), 'zapisane');
  assert.equal(d.zapisy[0].cechy.kopie, undefined, 'kopie zostały w przeglądarce');
  assert.ok(st.powiedziane.some((x) => x.kod === 'kopie-za-duze'));
});

test('SD9. start z rzeczą w domu: przyjmuje ją, pamięta id i wersję, nie odsyła tego samego', async () => {
  const z = zegar(), d = dom();
  d.rzecz = { id: 'R9', wersja: 4242, cechy: { czyje: 'jozz', stan: stan('z domu', { notes: { d: { text: 'z domu' } } }), kopie: [] } };
  const { m, st } = strona(z, d, stan('z domu', { notes: {} }), {
    przyjmij: (s) => { st.lokalny = { ...s, rev: 'inne' }; st.przyjete.push(s); },
  });
  const w = await m.start();
  assert.deepEqual(w, { id: 'R9', wersja: 4242 });
  assert.equal(st.lokalny.notes.d.text, 'z domu');
  await z.idz(OPOZNIENIE_MS * 2);
  assert.equal(d.zapisy.length, 0, 'stan równy domowemu: zero zapisów');
});

test('SD10. co wychodzi do domu, jest zapamiętane, zanim dom odpowie: odświeżona strona pozna w nim swój własny stan', async () => {
  const z = zegar(), d = dom(), slad = []; const zwykle = d.zapisz; let pusc; d.zapisz = (c, o) => { slad.push('idzie ' + c.cechy.stan.rev); return new Promise((r) => { pusc = r; }).then(() => zwykle(c, o)); };
  const { m, st } = strona(z, d, stan('A', { rev: 'r-moj' }), { wysylam: (s) => slad.push('zapamiętane ' + s.rev), zapisano: () => slad.push('dom potwierdził') });
  await m.start(); st.lokalny = stan('B', { rev: 'r-drugi' }); m.brudne(); const w = m.schowaj(); await new Promise((r) => setImmediate(r));
  assert.deepEqual(slad, ['zapamiętane r-drugi', 'idzie r-drugi'], 'najpierw pamięć, potem droga, a odpowiedzi jeszcze nie ma'); pusc(); await w; assert.equal(slad.at(-1), 'dom potwierdził');
});

test('SD11. kolejność pól nie jest zmianą: dwa urządzenia otwierane na zmianę nie nadpisują sobie nawzajem zapisu w domu', async () => {
  const komputer = { rev: 'k', v: 2, spaces: [{ id: 'u' }], notes: { a: { text: '1' }, b: { text: '2' } }, saved: [], trash: [], views: { x: { z: 1 }, y: { z: 2 } } };
  const telefon = { v: 2, spaces: [{ id: 'u' }], views: { y: { z: 2 }, x: { z: 1 } }, notes: { b: { text: '2' }, a: { text: '1' } }, trash: [], saved: [], rev: 't' };
  assert.equal(tresc(komputer, []), tresc(telefon, []));
  assert.notEqual(tresc(komputer, []), tresc({ ...telefon, notes: { b: { text: '2' }, a: { text: 'inna' } } }, []), 'słowo w notatce dalej jest zmianą');
  assert.notEqual(tresc(komputer, []), tresc({ ...telefon, spaces: [{ id: 'u' }, { id: 'nowa' }] }, []), 'nowa zakładka też'); assert.equal(tresc(null, null), JSON.stringify({ s: null, k: null }));
  const z = zegar(), d = dom(); d.rzecz = { id: 'R11', wersja: 7, cechy: { czyje: 'jozz', stan: komputer, kopie: [] } };
  const { m } = strona(z, d, telefon, { przyjmij: () => {} }); // to samo, tylko ułożone po swojemu: strona zostaje przy swoim
  await m.start(); await z.idz(OPOZNIENIE_MS * 2); assert.equal(d.zapisy.length, 0, 'samo otwarcie niczego nie zapisuje');
});

test('powrót przed końcem przerwy daje jedną próbę po niej, ten sam op i żadnej pętli', async () => {
  const z = zegar(), d = dom(), { m, st } = strona(z, d);
  await m.start();
  st.zmien(s => ({ ...s, notes: { n: { text: 'jeszcze tutaj' } } }));
  d.odpowiedz = () => { throw Error('offline'); };
  assert.equal(await m.schowaj(), 'blad-sieci');
  await m.dogladnij(); await m.dogladnij();
  assert.equal(z.ile(), 1);
  await z.idz(14999); assert.equal(d.zapisy.length, 1);
  await z.idz(1); assert.equal(d.zapisy.length, 2);
  assert.equal(d.zapisy[0].op, d.zapisy[1].op);
  await z.idz(600000); assert.equal(d.zapisy.length, 2);
  d.odpowiedz = null;
  await m.dogladnij();
  assert.equal(d.rzecz.cechy.stan.notes.n.text, 'jeszcze tutaj');
  assert.equal(d.zapisy.length, 3);
});
