// Wersje do zagrania (1a, 22 XII 2026): karta projektu pokazuje jego wersje, wersja gra w oknie „Gra” w rozmiarze do grania, a druga
// staje obok. Jego 21 XI: „chuj mnie interesuje 50 branchy, jak mam tylko jedną wersję do zagrania.” Gry są prawdziwe, spod swoich
// adresów. Bez Playwrighta (cdp.mjs):
//
//   node proby/reka/wersje.mjs http://127.0.0.1:8931 [folder na zrzuty] [szer] [wys]
//
// Domyślnie jako gość: nic nie zapisuje. JAKO=wlasciciel robi to samo jako właściciel domu u siebie (npm run dom).
import { otworz, pauza } from './cdp.mjs';
const [BAZA, OUT, W, H] = [process.argv[2], process.argv[3] || null, +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
const PROJEKT = 'JV-Box3D-Web-experiment', wejscie = process.env.JAKO === 'wlasciciel' ? '/__dom/wejdz' : null;
const wyn = []; const ok = (n, c, d) => { wyn.push(!!c); console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : '')); };
const X = await otworz({ szer: W, wys: H, zrzuty: OUT, wolnoPisac: !!wejscie });
const okna = () => X.js(`[...document.querySelectorAll('section.win')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(), f = e.querySelector('iframe'); return { id: e.dataset.id, typ: e.dataset.type, x: r.x, y: r.y, w: r.width, h: r.height, src: f ? f.src : null, wersja: (e.querySelector('.gra-wer') || {}).innerText || null }; })`);
const gry = async () => (await okna()).filter((o) => o.typ === 'gra');
const zaslania = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) > 4;
const krotko = (o) => o.map((x) => ({ wersja: x.wersja, x: Math.round(x.x), w: Math.round(x.w), h: Math.round(x.h) }));
const stoi = async (commit) => { for (let i = 0; i < 80; i++) { try { if (await X.wRamce('/by-sha/' + commit, `!!document.querySelector('canvas')`)) return true; } catch { /* gra się wczytuje */ } await pauza(250); } return false; };
const pozycja = (napis, ktora = 'pop') => X.js(`(() => { const b = [...document.querySelectorAll('.jk-menu .mi')].filter(x => x.textContent.includes(${JSON.stringify(napis)})).${ktora}(); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + 40, r.y + r.height / 2]; })()`);
// stan właściciela przychodzi z domu chwilę po otwarciu strony i zastępuje to, co zrobiono przed nim: próba czeka na niego jak człowiek
const stanWczytany = () => wejscie && X.czekaj(`__JASK.log.some(x => /stan wczytany|state loaded/.test(x.a))`, 30000);
try {
  await X.idz(BAZA + (wejscie || '/jaskinia/'));
  await X.czekaj(`window.__JASK && window.__BIB.R[${JSON.stringify(PROJEKT)}]${wejscie ? ' && __JASK.miejsceJa === true' : ''}`, 40000);
  await stanWczytany();
  await pauza(1500);
  // okna gry z poprzedniego przebiegu (dom pamięta układ właściciela) schodzą ze sceny
  await X.js(`Object.entries(__JASK.L.wins).filter(([, w]) => w.type === 'gra').forEach(([id]) => __JASK.closeW(id)); __JASK.select(${JSON.stringify(PROJEKT)}); 1`);
  await X.czekaj(`document.querySelector('section.win[data-type="karta"] .vers a.vr-a')`);
  const V = await X.js(`__BIB.versionsOf(__BIB.R[${JSON.stringify(PROJEKT)}]).map(v => ({ commit: v.commit, nazwa: __BIB.verLabel(v), kiedy: __BIB.verWhen(v), stan: v.stan }))`);
  const zywe = V.filter((v) => v.stan !== 'martwa'), nowa = zywe[0], stara = zywe[3] || zywe.at(-1);
  const karta = (await okna()).find((o) => o.typ === 'karta');
  const rzad = await X.js(`(() => { const e = document.querySelector('section.win[data-type="karta"] .vers'); return { n: e.querySelectorAll('.vr:not(.main)').length, naj: (e.querySelector('.newest .vr-n') || {}).textContent, ile: e.querySelector('.vers-h span').textContent }; })()`);
  ok('W1 karta projektu ma rząd wszystkich wersji, najnowsza pierwsza', zywe.length >= 2 && rzad.n === V.length && rzad.naj === V[0].nazwa, { ...rzad, daty: V.map((v) => v.kiedy) });
  await X.zrzut('1-karta');

  await X.klik(`.vers a.vr-a[data-wersja="${nowa.commit}"]`);
  const gra1 = await stoi(nowa.commit), g1 = await gry();
  await pauza(2500); await X.zrzut('2-gra-obok-karty');
  ok('W2 klik w najnowszą: gra stoi w oknie „Gra”, duża, obok karty (rząd wersji zostaje pod ręką)', gra1 && g1.length === 1 && g1[0].w >= 600 && g1[0].h >= 400 && !zaslania(g1[0], karta), krotko(g1));

  await X.ruch(...await X.gdzie(`.vers a.vr-a[data-wersja="${stara.commit}"]`)); await pauza(250);
  await X.klik(`.vers a.vr-b[data-wersja="${stara.commit}"]`);
  const gra2 = await stoi(stara.commit), g2 = await gry();
  await pauza(2500); await X.zrzut('3-dwie-obok');
  ok('W3 dwa okienka na końcu starszej: druga staje obok pierwszej, obie szerokie, żadna nie zasłania drugiej', gra2 && g2.length === 2 && g2.every((o) => o.w >= W * 0.45) && !zaslania(g2[0], g2[1]), krotko(g2));
  ok('W4 każde okno mówi w nagłówku, która wersja w nim gra', [nowa, stara].every((v) => g2.some((o) => o.wersja && o.src.includes(v.commit) && (!v.kiedy || o.wersja.startsWith(v.kiedy)))), g2.map((o) => o.wersja));

  // gra zostaje taka, jaka była: znak położony w jej własnym świecie przeżywa pójście do innej wersji i powrót
  await X.wRamce('/by-sha/' + stara.commit, `window.__znakReki = 'tu byłem'; 1`);
  const chip = async () => X.klik(`section.win[data-id="${g2.find((o) => o.src.includes(stara.commit)).id}"] .gra-wer`);
  await chip(); await X.zrzut('4-menu-wersji');
  const inna = zywe.find((v) => v !== nowa && v !== stara) || nowa;
  await X.klik(await pozycja(inna.nazwa, 'shift')); await stoi(inna.commit); await pauza(600);
  const po = await gry();
  await chip(); await X.klik(await pozycja(stara.nazwa, 'shift')); await pauza(1200);
  const znak = await X.wRamce('/by-sha/' + stara.commit, 'window.__znakReki').catch((e) => e.message);
  ok('W5 z nagłówka idzie się do innej wersji i z powrotem, a gra czeka taka, jaką ją zostawił', po.some((o) => o.src.includes(inna.commit)) && znak === 'tu byłem', { inna: inna.nazwa, znak });

  await X.idz('about:blank'); await pauza(600); await X.idz(BAZA + '/jaskinia/');
  await X.czekaj(`window.__JASK && document.querySelectorAll('section.win[data-type="gra"] iframe').length === 2`, 40000);
  await stanWczytany();
  const g3 = await gry();
  ok('W6 po odświeżeniu strony obie wersje stoją dalej', [nowa, stara].every((v) => g3.some((o) => o.src.includes(v.commit))), g3.map((o) => o.wersja));

  await X.klik('.jk-selplay'); await pauza(2500);
  const g4 = await gry();
  await chip(); await X.klik(await pozycja('Strona główna projektu', 'shift')); await pauza(4000);
  const g4b = await gry();
  await X.zrzut('4b-najnowsza-i-glowna');
  ok('W7 „Zagraj” wraca do najnowszej, a strona główna projektu, wybrana z nagłówka, staje obok niej', g4.length === 2 && g4.some((o) => o.src.includes(nowa.commit)) && g4b.length === 2 && g4b.some((o) => o.src.includes(nowa.commit)) && g4b.some((o) => o.src && !o.src.includes('/by-sha/')), g4b.map((o) => o.wersja));
  // układ „Granie” nie ma karty: najnowsza wersja mówi o sobie na kaflu
  await X.klik(await X.js(`(() => { const b = [...document.querySelectorAll('.jk-tab')].find(x => /Granie|Play/.test(x.textContent)); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`));
  await X.czekaj(`(() => { const e = document.querySelector('.play-tile[data-repo="${PROJEKT}"] .pt-ver'); return e && e.offsetWidth; })()`);
  const kafel = await X.js(`document.querySelector('.play-tile[data-repo="${PROJEKT}"] .pt-ver').innerText.replace(/\\s+/g, ' ')`);
  await X.klik(`.play-tile[data-repo="${PROJEKT}"] .pt-ver`); await stoi(nowa.commit); await pauza(2500);
  await X.zrzut('5-granie-kafel');
  const g5 = await gry();
  ok('W8 w układzie „Granie” kafel mówi o najnowszej wersji i jeden klik ją gra', /ersja/.test(kafel) && g5.length === 1 && g5[0].src.includes(nowa.commit), { kafel, okno: krotko(g5) });

  // chwila, w której przychodzi nowa wersja, odegrana na prawdziwych danych: dokument domu bez najnowszej, a potem cały
  const doc = `fetch('/api/srodowisko/jaskinia').then(r => r.json())`;
  await X.js(`${doc}.then(d => { const r = d.repos.find(x => x.name === ${JSON.stringify(PROJEKT)}); r.wersje = r.wersje.filter(v => v.commit !== ${JSON.stringify(nowa.commit)}); __JASK_DANE.przyjmij(d); return 1; })`);
  await X.klik(`.play-tile[data-repo="${PROJEKT}"] .pt-ver`); await pauza(3000); // gra teraz poprzednia
  await X.js(`${doc}.then(d => { __JASK_DANE.przyjmij(d); return 1; })`);
  const slowo = await X.czekaj(`(document.querySelector('.jk-toast') || {}).innerText`);
  await X.zrzut('6-nowa-wersja');
  await X.klik('.jk-toast .jk-toast-b'); await stoi(nowa.commit); await pauza(2500);
  await X.zrzut('7-nowa-obok-starej');
  const g6 = await gry();
  ok('W9 nowa wersja mówi o sobie, a jeden klik stawia ją obok tej, w którą gra', slowo.includes(nowa.nazwa) && g6.length === 2 && g6.some((o) => o.src.includes(nowa.commit)) && g6.some((o) => o.src.includes(zywe[1].commit)) && !zaslania(g6[0], g6[1]), { slowo: slowo.replace(/\s+/g, ' '), okna: krotko(g6) });

  const gdzieBledy = await X.js('1') && X.bledy.map((b) => b.tekst);
  ok('Z1 bez błędów strony', gdzieBledy.length === 0, gdzieBledy.slice(0, 3));
  if (!wejscie) ok('Z2 gość niczego nie zapisuje', X.zapisy.length === 0, X.zapisy.slice(0, 3));
} catch (e) { ok('BŁĄD PRÓBY', false, e.message); await X.zrzut('blad').catch(() => {}); } finally { await X.zamknij(); }
console.log(`${wyn.filter(Boolean).length}/${wyn.length}`);
process.exit(wyn.every(Boolean) ? 0 : 1);
