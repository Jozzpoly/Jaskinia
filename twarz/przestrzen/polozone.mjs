// Rzeczy położone na Starcie (24 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-polozone.test.mjs, ręka: proby/reka/start-pulpit.cjs.
//
// Jozz, 24 XII 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.”
// Do tego dnia na Starcie leżały tylko projekty, i to wszystkie. Teraz leży na nim to, co on położy: okno, praca, narzędzie, rozmowa, gra, link, karteczka, obrazek;
// a projekt, którego nie chce widzieć, zdejmuje się z układu (sam projekt zostaje tam, gdzie był).
//
// Obie rzeczy należą do układu, więc zapisują się, cofają i kopiują razem z nim: `regula.dodane` = {id: wpis}, `regula.ukryte` = {id projektu: 1}.
// Wpis to skrót, nie kopia: {r: 'pulpit', p} | {r: 'okno', okno} | {r: 'rzecz', id, k} | {r: 'gra', repo} | {r: 'link', url} | {r: 'notatka', tekst, ton?}; `n` nazwa z chwili położenia, `moja` nazwa od niego.
// Pulpit zakładki (54c-podloga.js) pokazuje tylko te projekty, które na nim położono: `regula.tylko` = {id projektu: 1}, także pusta. Zdjęcie i oddanie projektu rusza wtedy tę listę, nie `ukryte`.
// Położenie i wielkość niosą te same miejsca co u projektów (uklad.miejsca), więc ręka, rodziny i mozaika nie wiedzą o niczym nowym.

const DOM = /^[0-9a-z]{26}$/, KLUCZ = /^d:[0-9a-z]{6,24}$/;
const obiekt = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
export const maTylko = (regula) => !!(regula && regula.tylko && typeof regula.tylko === 'object' && !Array.isArray(regula.tylko));
// który projekt leży na tym układzie
export const widacProjekt = (regula, id) => (maTylko(regula) ? Object.hasOwn(regula.tylko, id) : !Object.hasOwn(obiekt(regula && regula.ukryte), id));
const doTylko = (R, ids) => ({ ...R, tylko: { ...R.tylko, ...Object.fromEntries(ids.filter((id) => !KLUCZ.test(id)).map((id) => [id, 1])) } });
const czysto = (s, n) => (typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
export const NAJWIECEJ_W_TECZCE = 120, NAJWIECEJ_POLOZONYCH = 300, NAJDLUZSZA_KARTECZKA = 4000, TONY_KARTECZKI = 5;
export const nowyKlucz = () => 'd:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7).padEnd(5, '0');
export const jestPolozona = (id) => KLUCZ.test(String(id));
// ile zajmuje świeżo położona rzecz, w pikselach przy przybliżeniu 1
export const wielkoscPolozonej = (w) => (w.r === 'notatka' ? [220, 150] : w.r === 'pulpit' ? [232, 150] : w.r === 'rzecz' && w.k === 'plik' ? [280, 190] : [150, 118]);

// adres, który wolno otworzyć: strona w sieci albo miejsce w tej Jaskini; nic, co przeglądarka by wykonała
export function adresLinku(s) {
  const u = String(s || '').trim(); if (!u || u.length > 2000 || /\s/.test(u)) return null;
  if (/^(\/(?!\/)|#)/.test(u)) return u;
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}
// Wpis przychodzi z domu, więc mógł go położyć każdy, kto układa Start: zostaje z niego tylko to, co twarz umie otworzyć.
export function czystyWpis(x) { const w = czystyWpisBez(x), wr = x && x.wr; return w && Number.isInteger(wr) && wr > 0 ? { ...w, wr } : w; } // wr: kiedy cofnięcie oddało tę rzecz (50-shell.js); bez tego jej zdjęcie na drugim urządzeniu wygrywa z cofnięciem
function czystyWpisBez(x) {
  const w = obiekt(x), n = czysto(w.n, 80), moja = czysto(w.moja, 80), imie = { ...(n ? { n } : {}), ...(moja ? { moja } : {}) };
  if (w.r === 'okno') return /^[A-Za-z][\w:.-]{0,80}$/.test(w.okno || '') ? { r: 'okno', okno: w.okno, ...imie } : null;
  if (w.r === 'rzecz') return DOM.test(w.id || '') && /^[a-z]{2,24}$/.test(w.k || '') ? { r: 'rzecz', id: w.id, k: w.k, ...imie } : null;
  if (w.r === 'pulpit') return /^[A-Za-z][\w-]{1,39}$/.test(w.p || '') ? { r: 'pulpit', p: w.p, ...imie } : null; // pulpit na pulpicie: `p` to zakładka, w którą się wchodzi (twarz/jaskinia/59g-glebia.js)
  if (w.r === 'gra') return /^[\w.-]{1,100}$/.test(w.repo || '') ? { r: 'gra', repo: w.repo, ...imie } : null;
  if (w.r === 'link') { const url = adresLinku(w.url); return url ? { r: 'link', url, ...imie } : null; }
  if (w.r === 'teczka') return { r: 'teczka', w: [...new Set((Array.isArray(w.w) ? w.w : []).filter((id) => typeof id === 'string' && (DOM.test(id) || KLUCZ.test(id))))].slice(0, NAJWIECEJ_W_TECZCE), ...(w.auto && !moja ? { auto: 1 } : {}), ...imie };
  if (w.r === 'notatka') { const tekst = typeof w.tekst === 'string' ? w.tekst.replace(/\r\n?/g, '\n').replace(/[^\P{C}\n\t]/gu, '').slice(0, NAJDLUZSZA_KARTECZKA) : ''; return tekst.trim() ? { r: 'notatka', tekst, ...(Number.isInteger(w.ton) && w.ton > 0 && w.ton < TONY_KARTECZKI ? { ton: w.ton } : {}) } : null; }
  return null;
}
// to, co wkleił albo upuścił: sam adres to link, cała reszta to karteczka
export function wpisZTekstu(s) {
  const tekst = String(s || '').trim(); if (!tekst || /^(data|blob|javascript):/i.test(tekst)) return null; // bajty obrazka to nie karteczka
  const url = /^https?:\/\/\S+$/i.test(tekst) ? adresLinku(tekst) : null;
  return url ? { r: 'link', url } : czystyWpis({ r: 'notatka', tekst });
}
export function nazwaLinku(url) {
  if (!/^https?:/i.test(url)) return url;
  try { const u = new URL(url), ogon = decodeURIComponent(u.pathname).split('/').filter(Boolean).pop() || ''; return u.hostname.replace(/^www\./, '') + (ogon && ogon.length < 40 ? ' · ' + ogon : ''); } catch { return url; }
}
export const pierwszyWiersz = (tekst) => { const w = String(tekst).split('\n').map((x) => x.trim()).find(Boolean) || ''; return w.length > 60 ? w.slice(0, 59) + '…' : w; };

const srodkowa = (L) => { const s = L.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 1; };
// Dane, z których liczą się oba stany: projekty bez zdjętych i to, co położył. Położone ważą tyle, co środkowy projekt (karteczka połowę): nie znikają obok dużych i nie zabierają im okna.
export function zPolozonymi(dane, regula, opisz = null) {
  const U = obiekt(regula && regula.ukryte), D = obiekt(regula && regula.dodane), klucze = Object.keys(D).filter((id) => KLUCZ.test(id)).slice(0, NAJWIECEJ_POLOZONYCH);
  if (!klucze.length && !Object.keys(U).length && !maTylko(regula)) return dane;
  const projekty = dane.rzeczy || [], miara = (m, x) => Math.max(1, srodkowa(projekty.map((r) => Number(obiekt(r.miary)[m]) || 0)) * x), znane = Object.keys(obiekt(projekty[0] && projekty[0].miary));
  // Teczka zabiera z pulpitu to, co w niej leży (projekt albo położoną rzecz, ale nie drugą teczkę); każda rzecz jest w jednej, pierwszej, która ją ma
  const wpisy = new Map(klucze.map((id) => [id, czystyWpis(D[id])]).filter(([, w]) => w)), wT = wTeczkach(wpisy), poId = new Map(projekty.map((r) => [r.id, r]));
  const polozone = klucze.map((id) => { const w = wpisy.get(id); if (!w) return null; const o = obiekt(opisz && opisz(w)); return { nazwa: w.moja || w.n || (w.r === 'notatka' ? pierwszyWiersz(w.tekst) : id), opis: '', ...o, id, rodzina: '', dodane: w, zycie: null, miary: Object.fromEntries(znane.map((m) => [m, miara(m, w.r === 'notatka' ? 0.5 : 1)])) }; }).filter(Boolean);
  for (const r of polozone) poId.set(r.id, r);
  for (const r of polozone) if (r.dodane.r === 'teczka') { r.zawartosc = [...wT].filter(([, t]) => t === r.id).map(([id]) => poId.get(id)).filter((x) => x && (maTylko(regula) || !Object.hasOwn(U, x.id))); if (!r.dodane.moja && !r.dodane.n) r.nazwa = 'Teczka'; }
  return { ...dane, rzeczy: [...projekty.filter((r) => widacProjekt(regula, r.id)), ...polozone].filter((r) => !wT.has(r.id)) };
}
// id rzeczy -> teczka, w której leży
export function wTeczkach(wpisy) {
  const M = wpisy instanceof Map ? wpisy : new Map(Object.entries(obiekt(wpisy)).map(([id, w]) => [id, czystyWpis(w)])), wyn = new Map(), teczka = (id) => { const w = M.get(id); return !!w && w.r === 'teczka'; };
  for (const [t, w] of M) if (w && w.r === 'teczka') for (const id of w.w) if (!wyn.has(id) && !teczka(id)) wyn.set(id, t);
  return wyn;
}
const bezPustych = (R, klucze) => { for (const k of klucze) if (R[k] && !(Array.isArray(R[k]) ? R[k] : Object.keys(R[k])).length) delete R[k]; return R; };
// do teczki i z teczki: zmienia się tylko spis w teczkach; miejsce rzeczy na pulpicie zostaje w zapisie, więc wraca tam, skąd weszła
const zeSpisami = (regula, f) => ({ ...(regula || {}), dodane: Object.fromEntries(Object.entries(obiekt(regula && regula.dodane)).map(([k, w]) => { if (!w || w.r !== 'teczka') return [k, w]; const stare = Array.isArray(w.w) ? w.w : [], nowe = f(k, stare); if (nowe === stare) return [k, w]; const { auto: _a, ...bezZnaku } = w; return [k, { ...bezZnaku, w: nowe }]; })) }); // ręka w środku: teczka przestaje być zrobiona przez wzór
export function doTeczki(regula, ids, teczka) {
  const D = obiekt(regula && regula.dodane); if (!D[teczka] || D[teczka].r !== 'teczka') return regula; const wchodzi = [...new Set(ids)].filter((id) => id !== teczka && !(D[id] && D[id].r === 'teczka')); if (!wchodzi.length) return regula;
  return zeSpisami(regula, (k, w) => { const bez = w.filter((id) => !wchodzi.includes(id)); return k === teczka ? [...bez, ...wchodzi] : bez.length === w.length ? w : bez; });
}
export const zTeczki = (regula, ids) => { const R = zeSpisami(regula, (_k, w) => { const bez = w.filter((id) => !ids.includes(id)); return bez.length === w.length ? w : bez; }); return maTylko(R) ? doTylko(R, ids) : R; }; // wyjęty z teczki projekt leży odtąd na pulpicie
// Wzór układa projekty, więc teczki rozpakowuje: `ktore` mówi, które znikają. Ich zawartość wraca na pulpit, a teczka zostaje w poprzednim układzie.
export const bezTeczek = (regula, ktore = () => true) => { const D = obiekt(regula && regula.dodane), ida = Object.keys(D).filter((k) => obiekt(D[k]).r === 'teczka' && ktore(D[k])); if (!ida.length) return regula; if (maTylko(regula)) regula = doTylko(regula, ida.flatMap((k) => wTeczce(regula, k))); return bezPustych({ ...regula, dodane: Object.fromEntries(Object.entries(D).filter(([k]) => !ida.includes(k))) }, ['dodane']); };
export const wTeczce = (regula, teczka) => { const w = czystyWpis(obiekt(regula && regula.dodane)[teczka]); return w && w.r === 'teczka' ? w.w : []; };

export const polozW = (regula, id, wpis) => { const w = czystyWpis(wpis); return w ? { ...(regula || {}), dodane: { ...obiekt(regula && regula.dodane), [id]: w } } : regula; };
// Zdjęte: położona rzecz znika z układu razem ze śladami po niej, a projekt zostaje w danych i pamięta swoje miejsce, więc wraca tam, skąd zszedł.
export function zdejmijZ(regula, ids) {
  const R = { ...(regula || {}) }, D = { ...obiekt(R.dodane) }, U = { ...obiekt(R.ukryte) }, znikaja = new Set();
  const ze = [...new Set(ids.flatMap((id) => (obiekt(D[id]).r === 'teczka' ? [id, ...wTeczce(regula, id)] : [id])))];
  const T = maTylko(R) ? { ...R.tylko } : null; for (const id of ze) if (Object.hasOwn(D, id)) { delete D[id]; znikaja.add(id); } else if (!KLUCZ.test(id)) { if (T) delete T[id]; else U[id] = 1; znikaja.add('t:' + id); } if (T) R.tylko = T;
  for (const [k, w] of Object.entries(D)) if (w && w.r === 'teczka' && Array.isArray(w.w) && w.w.some((id) => znikaja.has(id) || znikaja.has('t:' + id))) D[k] = { ...w, w: w.w.filter((id) => !znikaja.has(id) && !znikaja.has('t:' + id)) };
  R.dodane = D; R.ukryte = U;
  for (const k of ['rodziny', 'wagi']) if (R[k]) R[k] = Object.fromEntries(Object.entries(R[k]).filter(([id]) => !znikaja.has(id)));
  for (const k of ['wierzch', 'spod']) if (Array.isArray(R[k])) R[k] = R[k].filter((id) => !znikaja.has(id));
  return bezPustych(R, ['dodane', 'ukryte', 'rodziny', 'wagi', 'wierzch', 'spod']);
}
export function oddajW(regula, ids) {
  if (maTylko(regula)) return doTylko(regula, ids);
  const R = { ...(regula || {}) }, U = { ...obiekt(R.ukryte) }; for (const id of ids) delete U[id];
  return bezPustych({ ...R, ukryte: U }, ['ukryte']);
}
