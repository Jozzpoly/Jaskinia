// Losowe życia na kilku urządzeniach. Wyrocznia wie, co ręka zrobiła ostatnio, i na końcu, gdy wszyscy wrócą do sieci, sprawdza, czy to stoi wszędzie.
// node proby/zycie-urzadzen/zycie.mjs <notatki|ustawienia|gosc> [ile] [od ziarna] [skos,dwie] [drzewo innej wersji]
import { swiat, losowanie, TUTAJ } from './swiat.mjs';
import { fileURLToPath } from 'node:url';

const uloz = (v) => (Array.isArray(v) ? v.map(uloz) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, uloz(v[k])])) : v), J = (v) => JSON.stringify(uloz(v === undefined ? null : v));
const wybierz = (los) => (l) => l[Math.floor(los() * l.length)];

/* Dwie karty na komputerze i telefon obok: notatki pisane, zmieniane i usuwane, czasem w tej samej sekundzie. Żaden tekst nie może zniknąć ani wrócić do starszego.
   Usunięta wolno wrócić tylko wtedy, gdy ktoś zmieniał ją w tym czasie gdzie indziej: tekst jest ważniejszy niż usunięcie. */
export async function notatki(ziarno, { drzewo = TUTAJ, ruchow = 16 } = {}) {
  const los = losowanie(ziarno), wyb = wybierz(los), S = swiat({ los }), komputer = S.urzadzenie('komputer'), telefon = S.urzadzenie('telefon', { telefon: true }), ma = new Map(), zmiana = new Map(), zle = [], dziennik = [];
  for (const u of [komputer, komputer, telefon]) await S.otworz(u, { drzewo, ms: 5000 }); await S.czekaj(30000); let nr = 0;
  for (let i = 0; i < ruchow; i++) {
    await S.czekaj(wyb([3, 60, 300, 900, 2500, 9000, 12000, 40000])); const k = wyb([...komputer.karty, ...telefon.karty]), znane = Object.keys(k.store.notes).filter((id) => ma.has(id)), co = los(), kto = k.u.nazwa + ' ' + (k.u.karty.indexOf(k) + 1);
    if (co < 0.5 || !znane.length) { const byly = new Set(Object.keys(k.store.notes)), tekst = 'n' + ++nr; k.noteNew(tekst); const id = Object.keys(k.store.notes).find((x) => !byly.has(x)); ma.set(id, tekst); zmiana.set(id, S.t); dziennik.push(`${kto} pisze ${tekst}`); }
    else if (co < 0.8) { const id = wyb(znane), tekst = 'n' + ++nr; dziennik.push(`${kto} zmienia ${k.store.notes[id].text} na ${tekst}`); k.store.notes[id] = { ...k.store.notes[id], text: tekst, upd: S.t }; ma.set(id, tekst); zmiana.set(id, S.t); }
    else { const id = wyb(znane); dziennik.push(`${kto} usuwa ${k.store.notes[id].text}`); if (k.store.notes[id].text !== ma.get(id) || S.t - zmiana.get(id) < 60000) ma.set(id, undefined); else ma.set(id, null); delete k.store.notes[id]; }
    k.persist(); await S.czekaj(260);
  }
  await S.czekaj(60000); for (const u of [komputer, telefon]) for (const k of [...u.karty]) await k.zamknij(); await S.czekaj(20000);
  const a = await S.otworz(telefon, { drzewo, ms: 40000 }), b = await S.otworz(komputer, { drzewo, ms: 40000 });
  for (const [id, tekst] of ma) {
    const [x, y] = [a, b].map((k) => k.store.notes[id]?.text ?? null); if (x !== y) zle.push(`na telefonie „${x}”, na komputerze „${y}”`);
    if (tekst === undefined) continue; if (tekst === null) { if (x !== null) zle.push(`usunięta wróciła: ${x}`); } else if (x === null) zle.push(`zginęła notatka ${tekst}`); else if (x !== tekst) zle.push(`stoi starszy tekst ${x}, a ostatni to ${tekst}`);
  }
  return { zle, dziennik, ruchow };
}

const PROSTE = [['theme', ['jaskinia', 'kataster', 'neon', 'piwnica']], ['scheme', ['auto', 'ciemna', 'jasna']], ['life', ['zielen', 'zar']], ['lang', ['pl', 'en']], ['motion', ['auto', 'full', 'less']], ['okna', ['miesiste', 'spokojne', 'stoja']], ['games', ['auto', 'okno', 'karta']],
  ['pixels', ['ostre', 'gladkie']], ['tips', [true, false]], ['density', ['auto', 'zwarta', 'srednia', 'duza']], ['cz', [0.8, 1, 1.2, 1.5]], ['wheel', ['zoom', 'pan']]];
/* Komputer, laptop i telefon: wszystko, co umie sobie ustawić, w losowej kolejności, z utratą zasięgu, zamykaniem i zabijaniem kart. Ostatni ruch ręki przy każdej rzeczy wygrywa,
   usunięty motyw nie wraca, wszystkie urządzenia widzą to samo, a w ciszy nikt nie pisze do domu.
   skos: zegary laptopa i telefonu chodzą inaczej (wtedy nie wiadomo, co było ostatnie, więc sprawdza się tylko zgodę). dwie: na urządzeniu bywają otwarte dwie karty. */
export async function ustawienia(ziarno, { drzewo = TUTAJ, skos = false, dwie = false } = {}) {
  const los = losowanie(ziarno), wyb = wybierz(los), S = swiat({ los }), zle = [], dziennik = [], pisz = (x) => dziennik.push(((S.t - Date.parse('2026-12-25T08:00:00Z')) / 1000).toFixed(1).padStart(9) + ' ' + x);
  const urz = [S.urzadzenie('komputer'), S.urzadzenie('laptop', { skos: skos ? Math.round((los() - 0.5) * 12 * 3600e3) : 0 }), S.urzadzenie('telefon', { telefon: true, skos: skos ? Math.round((los() - 0.5) * 20 * 60e3) : 0 })];
  for (const u of urz) if (los() < 0.8) { const k = await S.otworz(u, { drzewo, ms: 20000 }); await k.zamknij(); await S.czekaj(2000); } // to urządzenie zna już jego dom; czasem spotyka go pierwszy raz
  const ma = new Map(), usuniete = new Set(), zrobione = new Map(), wrocone = new Set(), notki = new Set(); let nr = 0; // wrocone: usunięty na jednym, a potem nazwany na drugim, które o tym nie wiedziało, wraca cały
  const reka = (u, k, opis, f) => {
    const przed = k.ustTeraz(), ustP = k.store.ust; f(); const po = k.ustTeraz(), zmiany = [];
    for (const x of new Set([...Object.keys(przed), ...Object.keys(po)])) if (J(przed[x]) !== J(po[x])) { ma.set(x, { w: po[x] === undefined ? null : po[x], kto: u.nazwa, t: S.t }); zmiany.push(x + '=' + J(po[x]).slice(0, 40)); }
    for (const x of Object.keys(k.store.ust)) if (/^(rodzina|nazwaRodziny)\./.test(x) && J(ustP[x]) !== J(k.store.ust[x])) { ma.set(x, { w: k.store.ust[x].w, kto: u.nazwa, t: S.t }); zmiany.push(x + '=' + J(k.store.ust[x].w)); }
    pisz(`${u.nazwa} ${opis}: ${zmiany.join(' ')}`);
  };
  const ruchow = 25 + Math.floor(los() * 45);
  for (let i = 0; i < ruchow; i++) {
    await S.czekaj(wyb([60, 300, 900, 2500, 9000, 12000, 40000, 600000])); const u = wyb(urz), l = los();
    if (l < 0.07) { u.zasieg = !u.zasieg; pisz(u.nazwa + (u.zasieg ? ' ma zasięg' : ' bez zasięgu')); continue; }
    if (!u.karty.length || (dwie && u.karty.length < 2 && los() < 0.15)) { await S.otworz(u, { drzewo, ms: wyb([50, 400, 2000]) }); pisz(u.nazwa + ' otwiera'); continue; }
    const k = wyb(u.karty); if (l < 0.13) { await k.zamknij(); pisz(u.nazwa + ' zamyka'); continue; } if (l < 0.16) { k.zabij(); pisz(u.nazwa + ' karta zabita'); continue; }
    if (u.wRece && u.wRece !== k) await S.czekaj(1500); u.wRece = k; // od karty do karty ręka idzie dłużej niż chwilę
    const moje = Object.keys(k.prefs.motywy || {}), tenMoj = () => (k.prefs.motyw && k.prefs.motywy[k.prefs.motyw] ? k.prefs.motyw : wyb(moje));
    const co = wyb(['zwykle', 'zwykle', 'zwykle', 'suwak', 'suwak', 'suwak', 'okno', 'notatka', 'zrob', 'wez', 'wroc', 'zapisz', 'usun', 'nazwij', 'strojenie', 'cicho', 'start', 'rodzina', 'cofnij']);
    if (co === 'zwykle') { const [a, lista] = wyb(PROSTE), v = wyb(lista); reka(u, k, `${a}=${v}`, () => k.setPref(a, v)); }
    else if (co === 'suwak') { const [a, v] = wyb([['ah', Math.floor(los() * 360)], ['th', Math.floor(los() * 90)], ['tc', 2], ['tl', 0.1], ['k', 1.2], ['zh', 30], ['zc', 0.5], ['ah', null], ['k', 1]]); reka(u, k, `suwak ${a}=${v}`, () => k.strojUstaw(a, v)); }
    else if (co === 'okno') reka(u, k, 'zmienia, co pokazuje okno', () => k.okno(wyb(['gra', 'puls', 'karta'])));
    else if (co === 'notatka') { k.noteNew('n' + ++nr); notki.add('n' + nr); k.persist(); await S.czekaj(260); pisz(`${u.nazwa} pisze notatkę n${nr}`); }
    else if (co === 'zrob' && moje.length < 12) { k.odpowie('motyw ' + i); reka(u, k, 'robi swój motyw', () => k.motywZrob()); zrobione.set(k.prefs.motyw, 1); k.cofka = null; }
    else if (co === 'wez' && moje.length) reka(u, k, 'bierze swój', () => k.motywWez(wyb(moje)));
    else if (co === 'wroc' && moje.length) reka(u, k, 'wraca do zapisanego', () => k.motywWroc(tenMoj()));
    else if (co === 'zapisz' && moje.length) reka(u, k, 'zapisuje swój', () => k.motywZapisz(tenMoj()));
    else if (co === 'usun' && moje.length && los() < 0.6) { const id = wyb(moje); reka(u, k, 'usuwa ' + id, () => k.motywUsun(id)); usuniete.add(id); k.cofka = { id, t: S.t, f: k.toasty.at(-1).act }; }
    else if (co === 'nazwij' && moje.length) { const id = wyb(moje); k.odpowie('nazwa ' + i); reka(u, k, 'nazywa ' + id, () => k.motywNazwij(id)); if (skos || usuniete.has(id)) wrocone.add(id); if (!usuniete.has(id)) zrobione.set(id, 1); }
    else if (co === 'strojenie') { const n = 'odczucie.' + wyb(['miesistosc', 'fala', 'tlumienie']), v = Math.round(los() * 100) / 100; reka(u, k, 'stroi ' + n, () => { const m = JSON.parse(k.lsGet('jaskinia:przestrzen:strojenie') || '{}'); if (v < 0.2) delete m[n]; else m[n] = v; k.lsSet('jaskinia:przestrzen:strojenie', JSON.stringify(m)); }); }
    else if (co === 'cicho') { const w = wyb(['watek1', 'watek2']); reka(u, k, 'wycisza albo włącza ' + w, () => { const m = JSON.parse(k.lsGet('jaskinia:rozmowa:cicho') || '{}'); if (m[w]) delete m[w]; else m[w] = 1; k.lsSet('jaskinia:rozmowa:cicho', JSON.stringify(m)); }); }
    else if (co === 'start') { const v = wyb(['1', '0']); reka(u, k, 'Start przy wejściu', () => k.lsSet('jaskinia:start:otwieraj', v)); }
    else if (co === 'rodzina') { const p = 'rodzina.' + wyb(['JV', 'Dron']), v = wyb(['moja:a', 'moja:b', null]); reka(u, k, 'przekłada projekt', () => k.ustWpisz({ [p]: v }, S.t + u.skos)); }
    else if (co === 'cofnij' && k.cofka && S.t - k.cofka.t < 12000) { const c = k.cofka; k.cofka = null; reka(u, k, 'cofa usunięcie ' + c.id, c.f); usuniete.delete(c.id); }
  }
  // wszyscy wracają do sieci i każdy otwiera Jaskinię trzy razy
  for (const u of urz) { u.zasieg = true; for (const k of [...u.karty]) await k.zamknij(); } await S.czekaj(20000);
  for (let n = 0; n < 3; n++) for (const u of urz) { const k = await S.otworz(u, { drzewo, ms: 330000 }); await k.zamknij(); await S.czekaj(1000); }
  const kon = []; for (const u of urz) kon.push(await S.otworz(u, { drzewo })); await S.czekaj(400000); const zapisow = S.zapisy.length; await S.czekaj(1800e3); if (S.zapisy.length > zapisow) zle.push(`w ciszy ${S.zapisy.length - zapisow} zapisów`);
  const motywy = kon[0].prefs.motywy || {}, wybrany = kon[0].store.ust.motyw?.w, bezMotywu = /^m[a-z]{7}$/.test(wybrany) && !motywy[wybrany]; // wybrany na jednym urządzeniu, usunięty na drugim, które o tym nie wiedziało: każde zostaje przy swoim wyglądzie
  const widac = kon.map((k) => Object.fromEntries(Object.entries(k.ustTeraz()).filter(([x]) => !x.includes('@') && !(bezMotywu && x === 'motyw'))));
  for (let i = 1; i < 3; i++) for (const x of new Set([...Object.keys(widac[0]), ...Object.keys(widac[i])])) if (J(widac[0][x]) !== J(widac[i][x])) zle.push(`${x}: komputer ${J(widac[0][x]).slice(0, 50)}, ${urz[i].nazwa} ${J(widac[i][x]).slice(0, 50)}`);
  for (const id of Object.keys(motywy)) if (usuniete.has(id) && !wrocone.has(id)) zle.push('usunięty motyw wrócił: ' + id); for (const id of zrobione.keys()) if (!usuniete.has(id) && !motywy[id]) zle.push('zginął motyw ' + id);
  if (!skos) for (const [x, o] of ma) {
    const m = /^(?:motywy|stroj)\.(m[a-z]{7})\./.exec(x); if ((m && (!motywy[m[1]] || wrocone.has(m[1]))) || (x === 'motyw' && /^m[a-z]{7}$/.test(o.w) && !motywy[o.w])) continue; // tego motywu już nie ma
    const k = kon[x.includes('@tel') ? 2 : 0], jest = /^(rodzina|nazwaRodziny)\./.test(x) ? k.store.ust[x]?.w : k.ustTeraz()[x]; if (J(jest) !== J(o.w)) zle.push(`${x}: ostatni ruch ${J(o.w).slice(0, 60)} (${o.kto}), stoi ${J(jest).slice(0, 60)}`);
  }
  if (!skos) for (const id of usuniete) if (!motywy[id]) { const n = Object.keys(kon[0].store.ust).filter((x) => x.includes('.' + id + '.')).length; if (n > 8) zle.push(`po usuniętym motywie ${id} zostało ${n} wpisów`); }
  for (const [i, k] of kon.entries()) { const teksty = new Set(Object.values(k.store.notes).map((n) => n.text)); for (const n of notki) if (!teksty.has(n)) zle.push(`zginęła notatka ${n} (${urz[i].nazwa})`); }
  return { zle, dziennik, ruchow };
}

/* Cudza przeglądarka: ktoś ustawia tam po swojemu w jednej albo dwóch kartach, a potem wchodzi on: w tej samej karcie, w nowej obok nich albo w dwóch naraz. Na jego urządzeniach stoi
   tylko to, co wybrał sam, a po odświeżeniu ta przeglądarka też pokazuje jego Jaskinię. */
export async function gosc(ziarno, { drzewo = TUTAJ } = {}) {
  const los = losowanie(ziarno), wyb = wybierz(los), S = swiat({ los }), dom = S.urzadzenie('komputer'), cudze = S.urzadzenie('cudzy'), zle = [], dziennik = [], pisz = (x) => dziennik.push(((S.t - Date.parse('2026-12-25T08:00:00Z')) / 1000).toFixed(1).padStart(8) + ' ' + x);
  const ma = new Map(), ruch = (k, i, kto) => { const przed = k.ustTeraz(), rodz = k.store.ust; const co = los(); if (co < 0.55) { const [a, l] = wyb(PROSTE), v = wyb(l); k.setPref(a, v); pisz(`${kto} ${a}=${v}`); } else if (co < 0.8) { const a = wyb(['ah', 'th', 'zh']), v = Math.floor(los() * 90); k.strojUstaw(a, v); pisz(`${kto} suwak ${a}=${v}`); } else if (co < 0.9) { k.odpowie('motyw ' + i); k.motywZrob(); pisz(`${kto} robi swój motyw`); } else { k.ustWpisz({ ['rodzina.' + wyb(['JV', 'Dron'])]: 'moja:' + i }, S.t); pisz(`${kto} przekłada projekt`); }
    if (kto === 'gość') return; const po = k.ustTeraz(); for (const x of new Set([...Object.keys(przed), ...Object.keys(po)])) if (J(przed[x]) !== J(po[x])) ma.set(x, po[x]); for (const x of Object.keys(k.store.ust)) if (x.startsWith('rodzina.') && J(rodz[x]) !== J(k.store.ust[x])) ma.set(x, k.store.ust[x].w); };
  const jego = await S.otworz(dom, { drzewo, ms: 20000 }); for (let i = 0; i < 5; i++) { await S.czekaj(2000); ruch(jego, i, 'on u siebie'); } await S.czekaj(20000);
  const obce = []; for (let i = 0; i < 1 + (los() < 0.6); i++) obce.push(await S.otworz(cudze, { drzewo, gosc: true, ms: 1000 })); for (let i = 0; i < 6; i++) { await S.czekaj(wyb([300, 2000, 9000])); ruch(wyb(obce), 'g' + i, 'gość'); }
  const jak = wyb(['w tej samej karcie', 'w nowej', 'w dwóch naraz']); pisz('on wchodzi ' + jak); await S.czekaj(wyb([10, 300, 5000])); const moje = [];
  if (jak === 'w tej samej karcie') { obce[0].wejdz(); moje.push(obce.shift()); } else { moje.push(await S.otworz(cudze, { drzewo, ms: 0 })); if (jak === 'w dwóch naraz') moje.push(await S.otworz(cudze, { drzewo, ms: wyb([0, 40, 200]) })); }
  await S.czekaj(wyb([50, 400, 3000, 20000])); for (let i = 0; i < 5; i++) { if (los() < 0.3 && obce.length) { const k = obce.pop(); await k.zamknij(); pisz('karta gościa się zamyka'); } ruch(wyb([jego, ...moje]), 'w' + i, 'on'); await S.czekaj(wyb([2000, 9000, 20000])); }
  for (const u of [cudze, dom]) for (const k of [...u.karty]) await k.zamknij(); await S.czekaj(20000); for (let n = 0; n < 2; n++) for (const u of [dom, cudze]) { const k = await S.otworz(u, { drzewo, ms: 40000 }); await k.zamknij(); await S.czekaj(1000); }
  const a = await S.otworz(dom, { drzewo, ms: 40000 }), b = await S.otworz(cudze, { drzewo, ms: 40000 }), A = a.ustTeraz(), B = b.ustTeraz();
  for (const x of new Set([...Object.keys(A), ...Object.keys(B)])) if (J(A[x]) !== J(B[x])) zle.push(`${x}: u niego ${J(A[x]).slice(0, 50)}, w cudzej ${J(B[x]).slice(0, 50)}`);
  if (JSON.stringify(a.store.ust).includes('"g":1')) zle.push('w jego stanie leży wybór z podpisem gościa'); for (const [x, v] of Object.entries(a.store.ust)) if (/moja:g\d|motyw g\d/.test(JSON.stringify(v.w))) zle.push(`u niego stoi rzecz gościa: ${x} ${JSON.stringify(v.w)}`);
  for (const [x, v] of ma) { const m = /^(?:motywy|stroj)\.(m[a-z]{7})\./.exec(x); if (m && !(a.prefs.motywy || {})[m[1]]) continue; const jest = x.startsWith('rodzina.') ? a.store.ust[x]?.w : A[x]; if (J(jest) !== J(v)) zle.push(`${x}: wybrał ${J(v).slice(0, 50)}, stoi ${J(jest).slice(0, 50)}`); }
  for (const [x, v] of Object.entries(a.store.ust)) if (v.t > 1 && !ma.has(x)) zle.push(`${x}: nigdy tego nie wybrał, a stoi ${J(v.w).slice(0, 50)}`);
  return { zle, dziennik, ruchow: 16 };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [ktore = 'ustawienia', ile = '200', od = '1', opcje = '', drzewo = TUTAJ] = process.argv.slice(2), o = { drzewo, skos: opcje.includes('skos'), dwie: opcje.includes('dwie') }; let zlych = 0, ruchow = 0;
  for (let z = +od; z < +od + +ile; z++) { const w = await { notatki, ustawienia, gosc }[ktore](z, o); ruchow += w.ruchow; if (!w.zle.length) continue; if (++zlych <= 3) console.log(`ziarno ${z}\n  ${w.zle.slice(0, 4).join('\n  ')}${process.env.GLOSNO ? '\n' + w.dziennik.join('\n') : ''}`); }
  console.log(`${ktore} ${opcje}: ${ile} żyć, ${ruchow} ruchów, złych ${zlych}`);
}
