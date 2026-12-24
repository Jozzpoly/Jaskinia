// Druga połowa próby: praca leży w domu, agent zmienia ją swoim kluczem, a jego krok staje w otwartym oknie. Agent robi tylko to, co mówi
// /umowa-okna (część PRACE): czyta pracę i kładzie obok swoją wersję z cechami z i z_wersji.
// node proby/zywa-praca/reka-dom.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty> [szer wys]
import { readFileSync } from 'node:fs';
import { stol } from './stol.mjs';
import { otworz } from '../reka/cdp.mjs';

const { X, DOM, WYDRUK, ZRZUTY, spr, strona, w, ciagnij, wOknie, kroki, gotowe, srodek, menuOkna, pulpit, pauza, koniec } = await stol(process.argv);
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], naglowki = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
const api = async (u, cialo) => (await fetch(DOM + u, { headers: naglowki, ...(cialo ? { method: 'POST', body: JSON.stringify(cialo) } : {}) })).json();
const prace = async () => (await api('/api/srodowisko/spis?rodzaj=siedlisko/1&ile=50&pola=id,wersja,cechy.nazwa,cechy.stan,cechy.wzieto')).rzeczy;
const agent = async (praca, zmien, opis, swoja) => { // jego wersja obok; druga na tej samej jego rzeczy
  const r = (await api('/api/srodowisko/rzecz?id=' + (swoja ? swoja.rzecz : praca))).rzecz, stan = structuredClone(r.cechy.stan); zmien(stan);
  return api('/api/srodowisko/ruch', { op: 'proba-' + Date.now().toString(36), co: 'poloz', rodzaj: 'siedlisko/1', ...(swoja ? { rzecz: swoja.rzecz, wersja: r.wersja } : {}), cechy: { nazwa: 'Paleta agenta', gosc: r.cechy.gosc, stan, opis, z: praca, z_wersji: swoja ? r.cechy.z_wersji : r.wersja } });
};
const rampa = (K) => w('Paleta', `[...document.querySelectorAll('.nazwa, input')].map(e => e.value || e.textContent).join('|') + ' # ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 400)`, K);
const czekaj = async (f, ms = 15000) => { const t0 = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return Date.now() - t0; if (Date.now() - t0 > ms) return null; await pauza(150); } };
try {
  await X.idz(DOM + '/__dom/wejdz'); await pauza(1500);
  await pulpit('Paleta*Pod ręką+Kroki', 3); await menuOkna('Paleta', 'Nowa praca w tym oknie'); await gotowe(3); const byly = new Set((await prace()).map((r) => r.id)), nowe = async () => (await prace()).filter((r) => !byly.has(r.id)); // dom może pamiętać prace z poprzedniego przebiegu
  await ciagnij(await wOknie('Paleta', 0.5, 0.43), await wOknie('Paleta', 0.6, 0.42)); spr('D1. sam z siebie nic do domu nie idzie', !(await nowe()).length);
  const guzik = await srodek(`[...document.querySelectorAll('.win .ok-narz')].find(b => b.offsetParent && b.textContent.includes('Zostaw w Jaskini'))`); await X.zrzut('d1-przed'); await X.klik(guzik); await pauza(300);
  const poszla = await czekaj(async () => (await nowe()).length > 0); await pauza(500); await X.zrzut('d2-zostawiona');
  const moja = (await nowe())[0]; spr('D2. „Zostaw w Jaskini” kładzie ją w domu', !!poszla && !!moja, [poszla, moja && moja.cechy.nazwa]); await strona();
  const a = await agent(moja.id, (s) => { s.barwy[1].nazwa = 'Mech po deszczu'; s.barwy[1].barwa = '#2f6b52'; s.barwy.push({ id: 'agent1', nazwa: 'Rdza', barwa: '#8f4a2b' }); }, 'głębszy mech i rdza');
  const ms = await czekaj(async () => (await rampa()).includes('Rdza')); await czekaj(async () => /głębszy/.test((await kroki())[0])); let k = await kroki(); await X.zrzut('d3-krok-agenta');
  spr('D3. zmiana agenta staje w otwartym oknie sama', ms !== null, a); console.log('    od ruchu agenta do ekranu:', ms, 'ms'); spr('D4. „Kroki” mówią, kto i co', /głębszy mech i rdza/.test(k[0]), k); await strona();
  await X.klawisz('z', 2); await pauza(500); k = await kroki(); spr('D5. moje Ctrl+Z cofa mój krok, a jego zostaje', (await rampa()).includes('Rdza') && k.some((x) => x.startsWith('po|')), k);
  await X.klawisz('z', 2 | 8); await pauza(400);
  const dalej = await czekaj(async () => { const r = (await prace()).find((x) => x.id === moja.id); return r.wersja > moja.wersja && r.cechy.stan.barwy.length === 7 && r.cechy.wzieto; }, 40000); spr('D6. moja praca z jego krokiem wraca do domu po chwili ciszy, bez guzika', dalej !== null, dalej);
  await agent(moja.id, (s) => { s.barwy[0].barwa = '#7d7468'; }, 'cieplejszy kamień', a); const ms2 = await czekaj(async () => (await kroki())[0].includes('cieplejszy kamień')); spr('D7. jego następna wersja to następny krok', ms2 !== null, await kroki());
  await X.klik(await wOknie('Kroki', 0.97, 0.99)); const x = JSON.parse(await w('Kroki', `(() => { const l = [...document.querySelectorAll('li')].find(l => l.textContent.includes('głębszy mech')), b = l.querySelector('button').getBoundingClientRect(); return JSON.stringify([b.x + b.width / 2, b.y + b.height / 2]); })()`)), o = await wOknie('Kroki', 0, 0);
  await X.klik([o[0] + x[0], o[1] + x[1]]); await pauza(600); spr('D8. krzyżyk przy jego kroku wyjmuje go ze środka, a późniejsze zostają', !(await rampa()).includes('Rdza') && (await kroki()).some((q) => q.includes('cieplejszy kamień')), await kroki()); await X.zrzut('d4-wyjety');
  await pauza(29000); // układ jedzie do domu po 25 sekundach ciszy
  const T = await otworz({ szer: 1280, wys: 800, zrzuty: ZRZUTY, wolnoPisac: true, port: 9950 }); await T.idz(DOM + '/__dom/wejdz'); await pauza(3500); await T.idz(DOM + '/jaskinia/#uklad~Paleta'); await gotowe(3, T); await pauza(1500); await T.zrzut('d5-drugie-urzadzenie');
  const tam = await rampa(T), tu = await rampa(); spr('D9. inne urządzenie (świeża przeglądarka) otwiera tę samą pracę', tam === tu, [tam.slice(0, 200), tu.slice(0, 200)]); spr('D10. tam bez błędów', !T.bledy.length, T.bledy.slice(0, 2));
  await T.zamknij();
} catch (e) { spr('próba doszła do końca', false, e.message); await X.zrzut('blad'); }
await koniec();
