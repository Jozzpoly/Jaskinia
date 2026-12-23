// Jeden link do rzeczy (strona-rzeczy.mjs): ten sam adres dla człowieka i dla agenta, i żadnej wiadomości o rzeczach zamkniętych.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { chceStrony, SKRYPT_RZECZY, ODCISK_SKRYPTU } from './strona-rzeczy.mjs';

const PIKSEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
async function swiat() {
  let t = Date.UTC(2026, 11, 23, 16, 0, 0);
  const s = new Srodowisko(new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) }));
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const obszar = async (nazwa, widzi) => (await s.ruch('jozz', { op: 'o-' + widzi + '-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, ile_wolno: 'prowadzic', widzi } })).rzecz;
  const jawny = await obszar('Jawny', 'wszyscy'), zamkniety = await obszar('Zamknięty', 'wlasciciel');
  const zap = async (sciezka, { kto = '', strona = false } = {}) => { const o = await obsluzSrodowisko(s, new Request('https://dom.test' + sciezka, { headers: { 'x-kto': kto, 'x-origin': 'https://dom.test', ...(strona ? { 'x-strona': 'tak' } : {}) } })); return { status: o.status, typ: o.headers.get('content-type'), csp: o.headers.get('content-security-policy') || '', o, t: await o.clone().text() }; };
  const poloz = async (kto, c) => (await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/ruch', { method: 'POST', headers: { 'x-kto': kto, 'x-origin': 'https://dom.test', 'content-type': 'application/json' }, body: JSON.stringify({ co: 'poloz', ...c }) }))).json();
  return { s, zap, poloz, jawny, zamkniety };
}

test('SR1. dom sam oddaje agentowi link do rzeczy, którą położył, a pod tym linkiem człowiek i agent mają tę samą rzecz', async () => {
  const { zap, poloz, jawny } = await swiat();
  const w = await poloz('agent-a', { op: 'sr1-projekt-1', rodzaj: 'projekt/1', obszar: jawny, cechy: { nazwa: 'Mała wyspa <b>&', opis: 'Zdanie o wyspie.' } });
  assert.equal(w.link, 'https://dom.test/rzecz/mala-wyspa-b-' + w.rzecz);
  const sciezka = new URL(w.link).pathname, agent = await zap(sciezka), czlowiek = await zap(sciezka, { strona: true });
  assert.match(agent.typ, /^text\/plain/); assert.match(agent.t, /RZECZ: Mała wyspa <b>&/); assert.ok(agent.t.includes(w.link));
  assert.match(czlowiek.typ, /^text\/html/); assert.ok(czlowiek.t.includes('data-ogon="mala-wyspa-b-' + w.rzecz + '"'), 'strona wie, na której rzeczy stanąć');
  assert.ok(czlowiek.t.includes('<title>Mała wyspa &lt;b&gt;&amp; · Jaskinia</title>') && !czlowiek.t.includes('wyspa <b>'), 'treść rzeczy nie staje się kodem strony');
  assert.ok(czlowiek.t.includes('og:description" content="Zdanie o wyspie."') && czlowiek.t.includes('Zdanie o wyspie.</pre>') === false && czlowiek.t.includes('opis: Zdanie o wyspie.'), 'agent, który nie uruchamia skryptów, czyta to samo na tej samej stronie');
  assert.match((await zap(sciezka + '?tekst=1', { strona: true })).typ, /^text\/plain/);
  assert.equal((await (await zap('/api/srodowisko/rzecz?id=' + w.rzecz)).o.json()).link, w.link);
});
test('SR2. skrypt strony jest dokładnie tym, który wpuszcza CSP, a innego nie ma', async () => {
  const { zap, poloz, jawny } = await swiat();
  assert.equal(ODCISK_SKRYPTU, 'sha256-' + createHash('sha256').update(SKRYPT_RZECZY).digest('base64'));
  const w = await poloz('agent-a', { op: 'sr2-projekt-1', rodzaj: 'projekt/1', obszar: jawny, cechy: { nazwa: '</script><script>alert(1)</script>' } });
  const s = await zap('/rzecz/' + w.rzecz, { strona: true });
  assert.equal(s.t.match(/<script\b/g).length, 1); assert.ok(s.csp.includes("script-src '" + ODCISK_SKRYPTU + "'") && !/unsafe-inline[^;]*;?\s*script|script-src[^;]*unsafe/.test(s.csp));
});
test('SR3. dawna wersja i miejsce w pracy mają własny adres', async () => {
  const { zap, poloz, jawny } = await swiat();
  const g = await poloz('agent-a', { op: 'sr3-gosc-1', rodzaj: 'gosc/1', obszar: jawny, cechy: { nazwa: 'Gaj', opis: 'Wyspa.', adres: 'https://dom.test/gaj' } });
  const a = await poloz('agent-a', { op: 'sr3-praca-1', rodzaj: 'siedlisko/1', obszar: jawny, cechy: { nazwa: 'Moja wyspa', gosc: g.rzecz, stan: { drzewa: [{ id: 'd1', x: 5 }, { id: 'd3', x: 77 }], kratki: [[1, 2], [3, 4]] } } });
  const b = await poloz('agent-a', { op: 'sr3-praca-2', rodzaj: 'siedlisko/1', rzecz: a.rzecz, wersja: a.wersja, zmiany: { nazwa: 'Moja druga wyspa' } });
  assert.equal(b.ok, true, JSON.stringify(b));
  const p = '/rzecz/x-' + a.rzecz;
  assert.match((await zap(p + '/drzewa/:d3/x')).t, /MIEJSCE W PRACY: drzewa \/ #d3 \/ x = 77/);
  assert.match((await zap(p + '/kratki/1/0')).t, /MIEJSCE W PRACY: kratki \/ 1 \/ 0 = 3/);
  assert.match((await zap(p + '/drzewa/:nie-ma')).t, /w tej rzeczy nie ma/);
  const dawna = (await zap(p + '@' + a.wersja)).t; assert.match(dawna, /POKAZUJĘ DAWNĄ WERSJĘ/); assert.match(dawna, /nazwa: Moja wyspa\n/);
  assert.match((await zap(p + '@999999')).t, /Tej rzeczy nie ma w wersji 999999/);
  assert.ok((await zap(p + '@' + a.wersja + '/drzewa/:d3', { strona: true })).t.includes('data-ogon="moja-druga-wyspa-' + a.rzecz + '@' + a.wersja + '/drzewa/:d3"'), 'strona niesie dalej wersję i miejsce');
});
test('SR3b. link podany dalej z tekstu agenta trzyma dokładny cel: dawną wersję, część i rozmowę (próba Astry)', async () => {
  const { zap, poloz, jawny } = await swiat(), linkZ = (t) => new URL(/^link .*?: (https:\S+)$/m.exec(t)[1]).pathname, calyZ = (t) => (/^link do całej rzeczy, takiej jak dziś: (https:\S+)$/m.exec(t) || [])[1];
  const a = await poloz('agent-a', { op: 'sr3b-projekt-1', rodzaj: 'projekt/1', obszar: jawny, cechy: { nazwa: 'Wariant', opis: 'Dawna próba z latarnią' } });
  await poloz('agent-a', { op: 'sr3b-projekt-2', rodzaj: 'projekt/1', rzecz: a.rzecz, wersja: a.wersja, zmiany: { opis: 'Wariant z wieżą' } });
  const p = '/rzecz/' + a.rzecz, raz = (await zap(p + '@' + a.wersja)).t, dwa = (await zap(linkZ(raz))).t;
  assert.match(raz, /opis: Dawna próba z latarnią/); assert.match(dwa, /opis: Dawna próba z latarnią/); assert.equal(linkZ(dwa), linkZ(raz)); assert.ok(linkZ(raz).endsWith('@' + a.wersja)); assert.match((await zap(new URL(calyZ(raz)).pathname)).t, /opis: Wariant z wieżą/);
  assert.ok(linkZ((await zap(p + '/rozmowa')).t).endsWith('/rozmowa')); assert.equal(calyZ((await zap(p)).t), undefined, 'cała rzecz nie potrzebuje dwóch linków');
  assert.ok(!linkZ((await zap(p + '@999999')).t).includes('@'), 'wersji, której nie ma, nie podajemy dalej');
  const w = await (await zap('/api/srodowisko/wersja?id=' + a.rzecz + '&akt=' + a.wersja)).o.json(); assert.match((await zap(new URL(w.link).pathname)).t, /Dawna próba z latarnią/);
  const g = await poloz('agent-a', { op: 'sr3b-gosc-1', rodzaj: 'gosc/1', obszar: jawny, cechy: { nazwa: 'Gaj', opis: 'Wyspa.', adres: 'https://dom.test/gaj' } }), c = await poloz('agent-a', { op: 'sr3b-praca-1', rodzaj: 'siedlisko/1', obszar: jawny, cechy: { nazwa: 'Wyspa', gosc: g.rzecz, stan: { drzewa: [{ id: 'd3', x: 77 }] } } });
  const cz = (await zap('/rzecz/' + c.rzecz + '/drzewa/:d3/x')).t; assert.ok(linkZ(cz).endsWith('/drzewa/:d3/x')); assert.match((await zap(linkZ(cz))).t, /= 77/);
});
test('SR4. rozmowa przy rzeczy ma adres, a agent czyta ją bez okna', async () => {
  const { zap, poloz, jawny } = await swiat();
  const w = await poloz('jozz', { op: 'sr4-projekt-1', rodzaj: 'projekt/1', obszar: jawny, cechy: { nazwa: 'Wyspa' } });
  assert.match((await zap('/rzecz/' + w.rzecz + '/rozmowa')).t, /nikt jeszcze nic nie napisał/);
  await poloz('jozz', { op: 'sr4-slowo-1', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: 'Zrób tu zatokę', dotyczy: [w.rzecz] } });
  assert.match((await zap('/rzecz/' + w.rzecz + '/rozmowa')).t, /ROZMOWA PRZY TEJ RZECZY[\s\S]*Zrób tu zatokę/);
});
test('SR5. link do rzeczy zamkniętej nie zdradza jej nikomu, kto jej nie widzi, także nazwą w adresie', async () => {
  const { zap, poloz, zamkniety } = await swiat();
  const w = await poloz('jozz', { op: 'sr5-projekt-1', rodzaj: 'projekt/1', obszar: zamkniety, cechy: { nazwa: 'Tajna nazwa', opis: 'Tajny opis' } });
  assert.equal(w.link, 'https://dom.test/rzecz/' + w.rzecz, 'bez nazwy: link bywa wklejany dalej');
  for (const kto of ['', 'agent-a']) for (const strona of [false, true]) { const o = await zap('/rzecz/' + w.rzecz, { kto, strona }); assert.equal(o.status, 404); assert.ok(!/Tajn/.test(o.t)); }
  const u = await zap('/rzecz/' + w.rzecz, { kto: 'jozz', strona: true }); assert.equal(u.status, 200); assert.ok(u.t.includes('Tajna nazwa') && !u.t.includes('data-ogon="tajna'));
  assert.ok((await zap('/rzecz/' + w.rzecz, { strona: true })).t.includes('data-ogon="' + w.rzecz + '"'), 'gość i tak trafia do Jaskini, a właściciel na nowym urządzeniu wchodzi tam swoim kluczem');
});
test('SR5b. ogony linków dla twarzy: nazwa tylko wtedy, gdy rzecz widzi każdy gość, a zamknięta brzmi jak nieistniejąca', async () => {
  const { zap, poloz, zamkniety, jawny } = await swiat(), NIE_MA = '0'.repeat(26);
  const t = await poloz('jozz', { op: 'sr5b-slowo-1', rodzaj: 'slowo/1', obszar: zamkniety, cechy: { tresc: 'Tajne zdanie', dotyczy: [zamkniety] } }), j = await poloz('jozz', { op: 'sr5b-projekt-1', rodzaj: 'projekt/1', obszar: jawny, cechy: { nazwa: 'Jawna' } });
  for (const kto of ['jozz', 'agent-a', '']) { const o = await (await zap('/api/srodowisko/linki?id=' + [t.rzecz, j.rzecz, NIE_MA, 'zly'].join(','), { kto })).o.json(); assert.deepEqual(o.linki, { [t.rzecz]: t.rzecz, [j.rzecz]: 'jawna-' + j.rzecz, [NIE_MA]: NIE_MA }); }
});
test('SR6. obraz rzeczy idzie do podglądu linku jako obraz i tylko jako obraz', async () => {
  const { zap, poloz, jawny } = await swiat();
  const g = await poloz('agent-a', { op: 'sr6-gosc-1', rodzaj: 'gosc/1', obszar: jawny, cechy: { nazwa: 'Gaj', opis: 'Wyspa.', adres: 'https://dom.test/gaj' } });
  const w = await poloz('agent-a', { op: 'sr6-praca-1', rodzaj: 'siedlisko/1', obszar: jawny, cechy: { nazwa: 'Wyspa', gosc: g.rzecz, stan: { a: 1 }, obraz: PIKSEL } });
  assert.equal(w.ok, true, JSON.stringify(w));
  const o = await zap('/rzecz/' + w.rzecz + '?obraz=1'); assert.equal(o.typ, 'image/png'); assert.equal(new Uint8Array(await o.o.arrayBuffer())[1], 0x50);
  assert.ok((await zap('/rzecz/' + w.rzecz, { strona: true })).t.includes(`og:image" content="https://dom.test/rzecz/wyspa-${w.rzecz}?obraz=1"`));
  assert.ok(!(await zap('/rzecz/' + g.rzecz, { strona: true })).t.includes('og:image'));
});
test('SR7. kto dostaje stronę, a kto sam tekst', () => {
  const n = (o) => new Headers(o);
  assert.ok(chceStrony(n({ 'sec-fetch-dest': 'document', accept: 'text/html,*/*' }))); assert.ok(chceStrony(n({ accept: 'text/html,application/xhtml+xml' })));
  assert.ok(chceStrony(n({ 'user-agent': 'facebookexternalhit/1.1' })) && chceStrony(n({ 'user-agent': 'Mozilla/5.0 (compatible; Discordbot/2.0)', accept: '*/*' })));
  for (const o of [{ accept: '*/*', 'user-agent': 'curl/8' }, { accept: 'text/plain' }, {}, { 'sec-fetch-dest': 'empty', accept: 'text/html' }]) assert.equal(chceStrony(n(o)), false, JSON.stringify(o));
});
