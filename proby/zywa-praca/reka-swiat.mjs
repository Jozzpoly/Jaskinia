// Trzecia część próby: świat, który żyje własnym czasem („Gaj”), i ręka w nim. Atak drugiej linii (22 XII 2026) pokazał, że tu praca się gubiła:
// Ctrl+Z trafiał w zegar, powrót w „Krokach” kasował późniejsze, a dwie karty nadpisywały sobie drzewa.
// node proby/zywa-praca/reka-swiat.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty> [szer wys]
import { stol } from './stol.mjs';

const { X, DOM, spr, strona, w, wOknie, pole, kroki, ciagnij, gotowe, srodek, menuOkna, pulpit, pauza, koniec } = await stol(process.argv);
// stan pracy pod ręką czyta okno „Kroki” (jego p patrzy tam, gdzie ręka)
const pod = async (K = X) => JSON.parse(await w('Kroki', 'JSON.stringify([p.nazwa, p.stan, p.krokow, p.cofnietych])', K)), gaj = async (K) => (await pod(K))[1], ile = async (K) => (await gaj(K)).drzewa.length;
const lad = (x, n = 0) => wOknie('Gaj', x, 0.6, n), moje = new Set(), sadz = async (x) => { const teraz = (await gaj()).drzewa, byly = new Set(teraz.map((d) => d.id)); while (teraz.some((d) => Math.abs(d.x - x) < 0.04)) x += 0.02; /* las rozsiewa się sam i bywa tu pierwszy */ await X.klik(await lad(x)); await pauza(250); const d = (await gaj()).drzewa.find((d) => !byly.has(d.id) && Math.abs(d.x - x) < 0.01); if (d) moje.add(d.id); return x; }, ctrlZ = async (z = 2) => { await X.klawisz('z', z); await pauza(500); };
const tempo = async (ms = 3000) => { const a = (await gaj()).czas, t0 = Date.now(); await pauza(ms); const b = (await gaj()).czas; return ((b.godzina - a.godzina + 24) % 24) / ((Date.now() - t0) / 1000); };
const swoje = async (K) => (await gaj(K)).drzewa.filter((d) => d.id.length > 3).length, zasadzone = async () => (await gaj()).drzewa.filter((d) => moje.has(d.id)).length; // reszta rozsiała się sama
try {
  await X.idz(DOM + '/__dom/wejdz'); await pauza(1500); await pulpit('Gaj*Pod ręką+Kroki', 3); await menuOkna('Gaj', 'Nowa praca w tym oknie'); await gotowe(3);
  await X.klik(await wOknie('Gaj', 0.5, 0.95)); await pauza(500); const a = await gaj(); await pauza(2500); const b = await gaj(), k0 = await kroki(); await X.zrzut('s1-gaj');
  spr('S1. czas płynie, a zegar nie robi kroków', b.czas.godzina !== a.czas.godzina && k0.length === 1, [a.czas, b.czas, k0]);
  await pole('Tempo czasu'); let ostX = 0; for (const x of [0.24, 0.41, 0.59]) ostX = await sadz(x); const n3 = await ile(); let k = await kroki(); spr('S2. trzy kliknięcia, trzy drzewa, trzy kroki', n3 >= 6 && k.length === 4 && /Posadzone drzewo/.test(k[0]), [n3, k]);
  const gora = () => X.js(`JSON.stringify([...document.querySelectorAll('.jk-undo, .jk-redo')].map(b => [b.disabled, b.title]))`), g1 = JSON.parse(await gora()); await X.klik(await srodek(`document.querySelector('.jk-undo')`)); await pauza(400); const nPo = await ile(), g2 = JSON.parse(await gora()); await X.klik(await srodek(`document.querySelector('.jk-redo')`)); await pauza(400);
  spr('S2b. strzałki w górnym pasku to samo co Ctrl+Z: cofają drzewo, nie okna, i mówią to', /Posadzone drzewo/.test(g1[0][1]) && nPo === n3 - 1 && /Ponów: Posadzone drzewo/.test(g2[1][1]) && await ile() >= n3, [g1, nPo, g2]);
  await pauza(3000); const przed = await gaj(), ost = przed.drzewa.find((d) => Math.abs(d.x - ostX) < 0.01); await ctrlZ(); const po = await gaj(), slowa = await X.js(`[...document.querySelectorAll('[class*=toast]')].map(e => e.textContent).join(' | ')`);
  spr('S3. po trzech sekundach tykania Ctrl+Z zabiera ostatnie drzewo, bez pytania, a czas się nie cofa', !po.drzewa.some((d) => d.id === ost.id) && po.czas.godzina !== przed.czas.godzina && !/późniejszy krok/.test(slowa), [ost, po.czas, slowa]);
  await ciagnij(await wOknie('Gaj', 0.5, 0.5), await wOknie('Gaj', 0.46, 0.5), 30); k = await kroki(); spr('S4. przeciągnięte drzewo to jeden krok, choć zegar tykał', /Przesunięte drzewo/.test(k[0]) && k.length === 4, k);
  const pelny = await zasadzone(), kk = await wOknie('Kroki', 0, 0), wiersz = async (re) => { const r = JSON.parse(await w('Kroki', `(() => { const l = [...document.querySelectorAll('li')].filter(l => ${re}.test(l.className + '|' + l.textContent))[0], b = l.getBoundingClientRect(); return JSON.stringify([b.x + 60, b.y + b.height / 2]); })()`)); return [kk[0] + r[0], kk[1] + r[1]]; };
  await X.klik(await wiersz(/Początek/)); await pauza(2500); const zero = await zasadzone(), czeka = (await kroki()).filter((x) => x.startsWith('po|')).length; await X.zrzut('s2-poczatek'); await X.klik(await wiersz(/^po/)); await pauza(900); const wrocilo = await zasadzone();
  spr('S5. „Początek” w Krokach, dwie i pół sekundy tykania i powrót: wszystko wraca', pelny === 2 && zero === 0 && czeka === 3 && wrocilo === pelny, [pelny, zero, czeka, wrocilo]);
  const t1 = await tempo(), pt = await pole('Tempo czasu'); await ciagnij([pt.x + pt.w * 0.2, pt.y + pt.h / 2], [pt.x + pt.w * 0.6, pt.y + pt.h / 2]); const t2 = await tempo(); k = await kroki(); await ctrlZ(); const t2b = await tempo(); spr('S6. „Pod ręką” przyspiesza czas, to jest krok i Ctrl+Z zwalnia go z powrotem', t2 > t1 * 1.8 && /Tempo czasu/.test(k[0]) && Math.abs(t2b / t1 - 1) < 0.35, [t1, t2, t2b, k[0]]);
  await menuOkna('Gaj', 'Drugie okno na tę samą pracę'); await gotowe(4); await pauza(800); const t3 = await tempo(); await X.zrzut('s3-dwa-okna'); spr('S7. dwa okna na jeden świat: czas nie płynie dwa razy szybciej', Math.abs(t3 / t1 - 1) < 0.35, [t1, t3]);

  // dwie karty na jednym świecie
  const D = await X.druga(); await D.idz(DOM + '/jaskinia/'); await gotowe(4, D); await pauza(1500); const t4 = await tempo(); spr('S8. druga karta też nie dodaje mu zegara', Math.abs(t4 / t1 - 1) < 0.35, [t1, t4]);
  const zanim = await swoje(), wKarcie = (K, x) => K.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent && f.title === 'Gaj').pop(), r = f.getBoundingClientRect(); return [r.x + r.width * ${x}, r.y + r.height * 0.69]; })()`); // to drugie okno leży na pierwszym
  const wolne = async (K) => { const l = [0.17, ...(await gaj(K)).drzewa.map((d) => d.x), 0.83].sort((p, q) => p - q); let x = 0.5, d = 0; for (let i = 1; i < l.length; i++) if (l[i] - l[i - 1] > d) { d = l[i] - l[i - 1]; x = (l[i] + l[i - 1]) / 2; } return x; }; let posadzone = 0; // środek największej przerwy
  for (let i = 0; i < 16 && posadzone < 8; i++) { const K = i % 2 ? D : X; await K.cdp('Page.bringToFront'); await pauza(150); const s0 = await swoje(K), x = await wolne(K); await K.klik(await wKarcie(K, x)); await pauza(350); if (await swoje(K) > s0) posadzone++; }
  await pauza(1800); const tu = await swoje(), tam = await swoje(D); await X.zrzut('s4-dwie-karty'); spr('S9. sadzę na zmianę w dwóch kartach: żadne drzewo nie ginie', posadzone >= 6 && tu >= zanim + posadzone && Math.abs(tu - tam) <= 1, [zanim, posadzone, tu, tam]);
  await D.cdp('Page.close').catch(() => {}); await X.cdp('Page.bringToFront'); await pauza(1500); const t5 = await tempo(); spr('S10. po zamknięciu tamtej karty czas dalej płynie', t5 > t1 * 0.6, [t1, t5]);
  await X.js('location.reload()'); await pauza(2500); await gotowe(4); await X.klik(await wOknie('Gaj', 0.5, 0.95)); await pauza(600); spr('S11. po odświeżeniu są wszystkie', await swoje() >= tu, [tu, await swoje()]);

  // „Nowa praca”, a potem Ctrl+Z nad oknami: dawny świat wraca od razu
  const mial = await swoje(); await menuOkna('Gaj', 'Nowa praca w tym oknie'); await gotowe(4); const nowy = JSON.parse(await X.js(`JSON.stringify([...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent && f.title === 'Gaj').length)`));
  await ctrlZ(); await pauza(1500); await gotowe(4); await X.klik(await wOknie('Gaj', 0.5, 0.95)); await pauza(600); const jest = await swoje(); spr('S12. „Nowa praca”, potem Ctrl+Z: dawny świat wraca do okna od razu', jest >= mial && nowy === 2, [mial, jest, nowy]); await strona();

  // czas jednego świata prowadzi słońce w narzędziu, które o nim nie wie
  await pulpit('Niebo+Gaj*Pod ręką+Kroki', 4); await X.klik(await wOknie('Gaj', 0.5, 0.95)); await pauza(500); await X.klik((await pole('Godzina')).gn); await pauza(300); await X.klik(await wOknie('Niebo', 0.9, 0.9)); await pauza(500);
  const s0 = (await pod())[1].slonce.x; await X.klik((await pole('Słońce: poziomo')).gn); await pauza(700); const s1 = (await pod())[1].slonce.x; await pauza(2500); const [nazwa, n2, krokow] = await pod(); await X.zrzut('s5-slonce-za-czasem');
  spr('S13. słońce w „Niebie” idzie za godziną „Gaju”', nazwa === 'Niebo' && s1 !== s0 && n2.slonce.x !== s1, [nazwa, s0, s1, n2.slonce.x]); k = await kroki(); spr('S14. połączenie jest jednym krokiem, a jego ruch nie robi następnych', /idzie za: Gaj/.test(k[0]) && k.length === krokow + 1, k);
  await ctrlZ(); const [, n3b] = await pod(); await pauza(1200); const [, n4] = await pod(); spr('S15. Ctrl+Z je zabiera: słońce wraca, gdzie było, i stoi', Math.abs(n3b.slonce.x - s0) < 1e-9 && n4.slonce.x === n3b.slonce.x, [s0, n3b.slonce.x, n4.slonce.x]);
} catch (e) { spr('próba doszła do końca', false, e.message); await X.zrzut('blad'); }
await koniec();
