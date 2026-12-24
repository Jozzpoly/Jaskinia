// Rzeczy położone na Starcie (24 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-polozone.test.mjs, ręka: proby/reka/start-pulpit.cjs.
//
// Jozz, 24 XII 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.”
// Do tego dnia na Starcie leżały tylko projekty, i to wszystkie. Teraz leży na nim to, co on położy: okno, praca, narzędzie, rozmowa, gra, link, karteczka, obrazek;
// a projekt, którego nie chce widzieć, zdejmuje się z układu (sam projekt zostaje tam, gdzie był).
//
// Obie rzeczy należą do układu, więc zapisują się, cofają i kopiują razem z nim: `regula.dodane` = {id: wpis}, `regula.ukryte` = {id projektu: 1}.
// Wpis to skrót, nie kopia: {r: 'okno', okno} | {r: 'rzecz', id, k} | {r: 'gra', repo} | {r: 'link', url} | {r: 'notatka', tekst, ton?}; `n` nazwa z chwili położenia, `moja` nazwa od niego.
// Położenie i wielkość niosą te same miejsca co u projektów (uklad.miejsca), więc ręka, rodziny i mozaika nie wiedzą o niczym nowym.

const DOM = /^[0-9a-z]{26}$/, KLUCZ = /^d:[0-9a-z]{6,24}$/;
const obiekt = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const czysto = (s, n) => (typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
export const NAJWIECEJ_POLOZONYCH = 300, NAJDLUZSZA_KARTECZKA = 4000, TONY_KARTECZKI = 5;
export const nowyKlucz = () => 'd:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7).padEnd(5, '0');
export const jestPolozona = (id) => KLUCZ.test(String(id));
// ile zajmuje świeżo położona rzecz, w pikselach przy przybliżeniu 1
export const wielkoscPolozonej = (w) => (w.r === 'notatka' ? [220, 150] : w.r === 'rzecz' && w.k === 'plik' ? [280, 190] : [150, 118]);

// adres, który wolno otworzyć: strona w sieci albo miejsce w tej Jaskini; nic, co przeglądarka by wykonała
export function adresLinku(s) {
  const u = String(s || '').trim(); if (!u || u.length > 2000 || /\s/.test(u)) return null;
  if (/^(\/(?!\/)|#)/.test(u)) return u;
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}
// Wpis przychodzi z domu, więc mógł go położyć każdy, kto układa Start: zostaje z niego tylko to, co twarz umie otworzyć.
export function czystyWpis(x) {
  const w = obiekt(x), n = czysto(w.n, 80), moja = czysto(w.moja, 80), imie = { ...(n ? { n } : {}), ...(moja ? { moja } : {}) };
  if (w.r === 'okno') return /^[A-Za-z][\w:.-]{0,80}$/.test(w.okno || '') ? { r: 'okno', okno: w.okno, ...imie } : null;
  if (w.r === 'rzecz') return DOM.test(w.id || '') && /^[a-z]{2,24}$/.test(w.k || '') ? { r: 'rzecz', id: w.id, k: w.k, ...imie } : null;
  if (w.r === 'gra') return /^[\w.-]{1,100}$/.test(w.repo || '') ? { r: 'gra', repo: w.repo, ...imie } : null;
  if (w.r === 'link') { const url = adresLinku(w.url); return url ? { r: 'link', url, ...imie } : null; }
  if (w.r === 'notatka') { const tekst = typeof w.tekst === 'string' ? w.tekst.replace(/\r\n?/g, '\n').replace(/[^\P{C}\n\t]/gu, '').slice(0, NAJDLUZSZA_KARTECZKA) : ''; return tekst.trim() ? { r: 'notatka', tekst, ...(Number.isInteger(w.ton) && w.ton > 0 && w.ton < TONY_KARTECZKI ? { ton: w.ton } : {}) } : null; }
  return null;
}
// to, co wkleił albo upuścił: sam adres to link, cała reszta to karteczka
export function wpisZTekstu(s) {
  const tekst = String(s || '').trim(); if (!tekst) return null;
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
  if (!klucze.length && !Object.keys(U).length) return dane;
  const projekty = dane.rzeczy || [], miara = (m, x) => Math.max(1, srodkowa(projekty.map((r) => Number(obiekt(r.miary)[m]) || 0)) * x), znane = Object.keys(obiekt(projekty[0] && projekty[0].miary));
  const polozone = klucze.map((id) => { const w = czystyWpis(D[id]); if (!w) return null; const o = obiekt(opisz && opisz(w)); return { nazwa: w.moja || w.n || (w.r === 'notatka' ? pierwszyWiersz(w.tekst) : id), opis: '', ...o, id, rodzina: '', dodane: w, zycie: null, miary: Object.fromEntries(znane.map((m) => [m, miara(m, w.r === 'notatka' ? 0.5 : 1)])) }; }).filter(Boolean);
  return { ...dane, rzeczy: [...projekty.filter((r) => !Object.hasOwn(U, r.id)), ...polozone] };
}

const bezPustych = (R, klucze) => { for (const k of klucze) if (R[k] && !(Array.isArray(R[k]) ? R[k] : Object.keys(R[k])).length) delete R[k]; return R; };
export const polozW = (regula, id, wpis) => { const w = czystyWpis(wpis); return w ? { ...(regula || {}), dodane: { ...obiekt(regula && regula.dodane), [id]: w } } : regula; };
// Zdjęte: położona rzecz znika z układu razem ze śladami po niej, a projekt zostaje w danych i pamięta swoje miejsce, więc wraca tam, skąd zszedł.
export function zdejmijZ(regula, ids) {
  const R = { ...(regula || {}) }, D = { ...obiekt(R.dodane) }, U = { ...obiekt(R.ukryte) }, znikaja = new Set();
  for (const id of ids) if (Object.hasOwn(D, id)) { delete D[id]; znikaja.add(id); } else if (!KLUCZ.test(id)) U[id] = 1;
  R.dodane = D; R.ukryte = U;
  for (const k of ['rodziny', 'wagi']) if (R[k]) R[k] = Object.fromEntries(Object.entries(R[k]).filter(([id]) => !znikaja.has(id)));
  for (const k of ['wierzch', 'spod']) if (Array.isArray(R[k])) R[k] = R[k].filter((id) => !znikaja.has(id));
  return bezPustych(R, ['dodane', 'ukryte', 'rodziny', 'wagi', 'wierzch', 'spod']);
}
export function oddajW(regula, ids) {
  const R = { ...(regula || {}) }, U = { ...obiekt(R.ukryte) }; for (const id of ids) delete U[id];
  return bezPustych({ ...R, ukryte: U }, ['ukryte']);
}
