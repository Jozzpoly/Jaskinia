// Próba ręki na żywej pracy, w domu u siebie, prawdziwą myszą w Edge (proby/reka/cdp.mjs). Sama kładzie pięć okien drogą agenta (poloz.mjs):
// Latarnię (przykład z umowy), Pod ręką, Kroki oraz Niebo i Paletę, które zrobiło dwóch świeżych agentów z samej umowy (okna/).
// node proby/zywa-praca/reka.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <folder na zrzuty> [szer wys]
import { writeFileSync } from 'node:fs';
import { stol } from './stol.mjs';

const { X, DOM, LATARNIA, PRZYKLAD, poloz, kody, spr, strona, w, okno, ciagnij, wOknie, pole, kroki, panelMowi, piksel, blisko, gotowe, srodek, menuOkna, pulpit, pauza, koniec } = await stol(process.argv);
try {
  await X.idz(DOM + '/__dom/wejdz'); await pauza(1500);
  await pulpit('Latarnia*Pod ręką+Kroki', 3);
  spr('R1. link stawia cały pulpit: trzy okna z domu, każde gotowe', !!(await okno('Latarnia')) && !!(await okno('Pod ręką')) && !!(await okno('Kroki')));
  const przed = await piksel('Latarnia', 0.8, 0.3);
  await ciagnij(await wOknie('Latarnia', 0.5, 0.6), await wOknie('Latarnia', 0.8, 0.3));
  spr('R2. przeciągam światło: obraz się zmienia', !blisko(await piksel('Latarnia', 0.8, 0.3), przed), przed);
  let k = await kroki(); spr('R3. „Kroki” mają jeden krok na jedno pociągnięcie', k.length === 2 && k[0].startsWith('tu|'), k);
  const m = await pole('Moc światła'), p1 = await piksel('Latarnia', 0.7, 0.4);
  spr('R4. „Pod ręką” pokazuje części Latarni z jej nazwami', !!m && !!(await pole('Barwa światła')) && !!(await pole('Gęstość mgły')), m);
  const m1 = await pole('Moc światła'); await ciagnij([m1.x + m1.w * 0.8, m1.y + m1.h / 2], [m1.x + m1.w * 0.3, m1.y + m1.h / 2]);
  spr('R5. ciągnę liczbę w „Pod ręką”, a zmienia się obraz w Latarni', (await piksel('Latarnia', 0.7, 0.4)) !== p1, p1);
  k = await kroki(); spr('R6. to jest drugi krok, z nazwą od Jaskini', k.length === 3 && /Moc światła: 0,8 → 0,\d+/.test(k[0]), k); await X.zrzut('1-dwa-kroki');
  await X.klawisz('z', 2); await pauza(350); await X.klawisz('z', 2); await pauza(500);
  await strona(); spr('R7. dwa razy Ctrl+Z z klawiszami w oknie: obraz jak na początku', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
  k = await kroki(); await strona(); spr('R8. cofnięte kroki czekają na liście', k.filter((x) => x.startsWith('po|')).length === 2, k);
  await X.klawisz('z', 2 | 8); await pauza(500); const po = await piksel('Latarnia', 0.8, 0.3); spr('R9. Ctrl+Shift+Z oddaje krok', !blisko(po, przed), [po, przed]);
  await X.js('location.reload()'); await pauza(2500); await gotowe(3);
  spr('R10. po odświeżeniu strony praca jest', blisko(await piksel('Latarnia', 0.8, 0.3), po), [await piksel('Latarnia', 0.8, 0.3), po]);
  await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await X.klawisz('z', 2); await pauza(500);
  spr('R11. i cofa się dalej, przez odświeżenie', blisko(await piksel('Latarnia', 0.8, 0.3), przed), [await piksel('Latarnia', 0.8, 0.3), przed]);
  await X.klawisz('z', 2 | 8); await pauza(500);

  // nowa wersja kodu wchodzi w otwarte okno, a praca i kroki zostają; póki klawiatura jest w tym oknie, czeka, więc ręka idzie do „Kroków”
  await X.klik(await wOknie('Kroki', 0.5, 0.95));
  writeFileSync(LATARNIA, PRZYKLAD.replace('g.fillStyle = r; g.fillRect(0, 0, w, h);', 'g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = "#00ff00"; g.fillRect(0, 0, w * 0.1, h * 0.1);')); poloz('Latarnia'); await kody();
  let nowa = null; for (let i = 0; i < 40 && nowa === null; i++) { try { nowa = await piksel('Latarnia', 0.05, 0.05); } catch { await pauza(500); } }
  await pauza(700); spr('R12. nowa wersja narzędzia wchodzi w otwarte okno sama, a praca zostaje', nowa !== null && (await piksel('Latarnia', 0.05, 0.05)) === '0,255,0' && blisko(await piksel('Latarnia', 0.8, 0.3), po), [nowa, nowa && await piksel('Latarnia', 0.8, 0.3), po]);

  // drugie okno, nowa praca i powrót do dawnej z listy
  await menuOkna('Latarnia', 'Drugie okno na tę samą pracę'); await gotowe(4); await X.zrzut('2-dwa-okna');
  const dwa = await X.js(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.title === 'Latarnia').length`); await strona(); spr('R13. drugie okno na tę samą pracę stoi obok', dwa === 2, dwa);
  await ciagnij(await wOknie('Latarnia', 0.5, 0.5, 1), await wOknie('Latarnia', 0.25, 0.75, 1));
  spr('R14. ruch w drugim oknie widać w pierwszym', !blisko(await piksel('Latarnia', 0.8, 0.3), po), [await piksel('Latarnia', 0.8, 0.3), po]);
  const zanim = (await kroki()).length; await menuOkna('Latarnia', 'Nowa praca w tym oknie'); await gotowe(4); await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await pauza(400);
  k = await kroki(); spr('R15. „Nowa praca w tym oknie” zaczyna od czysta', k.length === 1, k);
  await menuOkna('Latarnia', 'Inne prace tego narzędzia'); await X.zrzut('3-lista-prac'); await X.klik(await srodek(`document.querySelector('.jk-menu .mi')`)); await pauza(600); await gotowe(4);
  await X.klik(await wOknie('Latarnia', 0.1, 0.9)); await pauza(500); k = await kroki(); spr('R16. dawna praca wraca z listy, ze wszystkimi krokami', k.length === zanim, [k.length, zanim]);

  // dwa narzędzia dwóch agentów, które o sobie nie wiedzą
  await pulpit('Niebo+Paleta*Pod ręką+Kroki', 4);
  await X.klik(await wOknie('Paleta', 0.06, 0.27)); await pauza(500); await strona(); spr('R17. panel idzie za ręką z okna do okna', (await panelMowi()) === 'Paleta', await panelMowi());
  await X.klik((await pole('Barwa podstawowa', 1)).gn); await pauza(300); await X.zrzut('4-lacze');
  await X.klik(await wOknie('Niebo', 0.5, 0.35)); await pauza(500); const g0 = await piksel('Niebo', 0.23, 0.55); await X.klik((await pole('Barwa gór')).gn); await pauza(700); const g1 = await piksel('Niebo', 0.23, 0.55); await X.zrzut('5-polaczone');
  const za = await w('Pod ręką', `[...document.querySelectorAll('.za')].map(e => e.textContent).join(' ; ')`); spr('R18. barwa z Palety prowadzi góry w Niebie, a panel mówi, za czym idą', g0 !== g1 && /Paleta · Mech · Barwa podstawowa/.test(za), [g0, g1, za]);
  await ciagnij(await wOknie('Paleta', 0.5, 0.62), await wOknie('Paleta', 0.86, 0.60)); await pauza(400); const g2 = await piksel('Niebo', 0.23, 0.55); await X.zrzut('6-paleta-prowadzi');
  await X.klawisz('z', 2); await pauza(600); const g3 = await piksel('Niebo', 0.23, 0.55); spr('R19. ciągnę Mech w Palecie, góry idą za nim, a jedno Ctrl+Z cofa oba', g2 !== g1 && blisko(g3, g1), [g1, g2, g3]);
  const suwak = JSON.parse(await w('Paleta', `(() => { const r = document.querySelector('input[type=range]').getBoundingClientRect(); return JSON.stringify([r.x, r.y, r.width, r.height]); })()`)), oP = await okno('Paleta'), wart = () => w('Paleta', `document.querySelector('input[type=range]').value`), s0 = await wart();
  await ciagnij([oP[0] + suwak[0] + suwak[2] / 2, oP[1] + suwak[1] + suwak[3] / 2], [oP[0] + suwak[0] + suwak[2] * 0.9, oP[1] + suwak[1] + suwak[3] / 2]); const s1 = await wart(); await X.klawisz('z', 2); await pauza(600);
  spr('R20. Ctrl+Z z kursorem na suwaku przeglądarki też cofa', s1 !== s0 && (await wart()) === s0, [s0, s1, await wart()]);

  // panel zostaje przy swoim albo idzie za ręką
  const szpilka = () => srodek(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).find(f => f.title === 'Pod ręką').closest('section.win').querySelector('.ok-narz[aria-pressed]')`);
  await X.klik(await szpilka()); await pauza(400); await X.klik(await wOknie('Niebo', 0.5, 0.35)); await pauza(500); const zostal = await panelMowi(), poszly = await w('Kroki', `document.querySelector('#n').textContent`); await X.zrzut('7-szpilka'); await X.klik(await szpilka()); await pauza(500);
  spr('R20b. „Pod ręką” zostaje przy Palecie, gdy ręka idzie do Nieba, a drugi raz idzie za nią', zostal === 'Paleta' && poszly === 'Niebo' && (await panelMowi()) === 'Niebo', [zostal, poszly, await panelMowi()]);

  // druga karta tej samej przeglądarki, obie na ekranie
  const D = await X.druga(); await D.idz(DOM + '/jaskinia/'); await gotowe(4, D); const d0 = await piksel('Niebo', 0.2, 0.1, D);
  await X.cdp('Page.bringToFront'); await ciagnij(await wOknie('Niebo', 0.5, 0.35), await wOknie('Niebo', 0.2, 0.1)); await pauza(1500); const d1 = await piksel('Niebo', 0.2, 0.1, D), tu = await piksel('Niebo', 0.2, 0.1);
  spr('R21. zmiana w jednej karcie jest po chwili w drugiej', !blisko(d1, d0) && blisko(d1, tu), [d0, d1, tu]);
  spr('Z2. druga karta bez błędów', !D.bledy.length, D.bledy.slice(0, 3));
} catch (e) { spr('próba doszła do końca', false, e.message); await X.zrzut('blad'); }
await koniec();
