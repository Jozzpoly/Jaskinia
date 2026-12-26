/* ---------- one family of a project, in every window (25 Dec 2026, Opus czatu) ----------
   On Start he carries a project to another family, makes families of his own and gives them names (24 Dec). Only Start knew of it: on the map, in the rows of the Kataster, on
   the Wall, in „Skocz do…” and in the talks the same project stood in the old family, so Jaskinia said two things about one (the review of the week, 25 Dec). A family is a fact
   about the project, not about a window. What he decides on Start goes with his settings (46b-ustawienia.js: rodzina.<project> -> family, nazwaRodziny.<family> -> name), and the
   data every window reads say it. The family the data came with stays beside, in `family0`: Start works from it, and it is the way back. */
let rodzDane = null; // D.families as the data brought them; null: new data, to be read again
const rodzWybor = () => { const o = { r: {}, n: {} }; for (const [k, x] of Object.entries(obj(store && store.ust))) { const m = /^(rodzina|nazwaRodziny)\.(.+)$/.exec(k); if (m && typeof x.w === 'string' && m[2] !== '__proto__') o[m[1] === 'rodzina' ? 'r' : 'n'][m[2]] = x.w; } return o; };
let rodzStoi = null; // what the windows were drawn from
let rodzMowil = null; // what Start on this page said last: only what changes there is a decision, for a Start open since yesterday on another computer still shows yesterday's families
function rodzNaloz() {
  if (!rodzDane) { rodzDane = D.families.map(f => ({ ...f, repos: f.repos.slice() })); for (const r of REPOS) r.family0 = r.family; }
  const { r: kto, n: imie } = rodzWybor(), luzem = (rodzDane.find(B.bezRodziny) || {}).id, przed = rodzStoi ?? REPOS.map(r => r.family).join() + D.families.map(f => f.id + f.name).join() + '[{},{},null]';
  const nazwa = (k, d) => (typeof imie[k] === 'string' && imie[k].trim() ? imie[k].trim().slice(0, 60) : d), w = new Map(rodzDane.map(f => [f.id, { ...f, name: nazwa(f.id, f.name), repos: [] }]));
  for (const r of [...rodzDane.flatMap(f => f.repos.map(n => R[n])), ...REPOS].filter((r, i, a) => r && a.indexOf(r) === i)) {
    const k = typeof kto[r.name] === 'string' ? kto[r.name] || luzem || r.family0 : r.family0; r.family = k; if (!k) continue;
    if (!w.has(k)) w.set(k, { id: k, name: nazwa(k, t('Moja rodzina')), question: '', repos: [], moja: 1 }); w.get(k).repos.push(r.name);
  }
  // a family everybody has left is not drawn as an empty district; the sums follow the people
  const nowe = [...w.values()].filter(f => f.repos.length || (rodzDane.find(x => x.id === f.id) || { repos: [1] }).repos.length === 0).map(f => { const rs = f.repos.map(n => R[n]).filter(Boolean); return { ...f, commits: rs.reduce((a, r) => a + (r.commits || 0), 0), last_ts: rs.reduce((a, r) => Math.max(a, r.last_ts || 0), 0) || f.last_ts, branches: rs.reduce((a, r) => a + (Array.isArray(r.branches) ? r.branches.length : 0), 0) }; });
  D.families.splice(0, D.families.length, ...nowe); for (const k of Object.keys(B.FAM)) delete B.FAM[k]; for (const f of D.families) B.FAM[f.id] = f;
  rodzStoi = REPOS.map(r => r.family).join() + D.families.map(f => f.id + f.name).join() + mapaZUstawien(); // and whose places they stand in on the map (54f-mapa-pod-reka.js)
  return przed !== rodzStoi;
}
/* new data from the house (53-dane-zywe.js): they carry the families as the agents set them, his go over them again */
function rodzNoweDane() { rodzDane = null; rodzNaloz(); }
/* A guest has no settings of his in the house, so the map learned the families only when Start was opened, and shuffled itself then under his eyes (26 Dec). Start's rule is read once, a moment after the page */
function rodzDlaGoscia() {
  if (miejsceJa !== false || !hasMiejsce() || rodzMowil) return;
  setTimeout(() => { if (!rodzMowil && !document.hidden && allIds().some(id => ['mapa', 'kataster', 'sciana', 'spis'].includes(L.wins[id].type))) przLaduj().then(przZapisStart).catch(err => logEv(t('przestrzeń: odczyt nie wyszedł ({0})', bezSieci(err).slice(0, 80)))); }, 1200);
}
/* Start says what he has there now: the rule of the layout on it, with projects by the house's ids */
function rodzZeStartu(z) {
  const R0 = obj(z.obraz().regula), ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, poId = new Map(REPOS.map(r => [ids[r.name] || r.name, r.name])), mowi = {};
  for (const [id, k] of Object.entries(obj(R0.rodziny))) if (poId.has(id) && typeof k === 'string' && k.length < 60) mowi['rodzina.' + poId.get(id)] = k;
  for (const [k, n] of Object.entries(obj(R0.nazwy))) if (typeof n === 'string' && k.length < 60) mowi['nazwaRodziny.' + k] = n.slice(0, 60);
  const bylo = rodzMowil; rodzMowil = mowi; const nowe = bylo ? Object.fromEntries([...new Set([...Object.keys(mowi), ...Object.keys(bylo)])].filter(k => mowi[k] !== bylo[k]).map(k => [k, mowi[k] ?? null])) : mowi;
  if (ustWpisz(nowe, bylo ? Date.now() : 1) && rodzNaloz()) przerysujDane();
}
