/* ---------- the map under his hand (25 Dec 2026, Opus czatu) ----------
   His 24 Dec 18:15: „to jest serio zbyt pojebane, jak sztywne jest nasze aktualne "start" i przegląd”. Start got loose that evening; the map in the Przegląd kept laying itself out and answered a parcel
   he pulled with a sentence that it cannot be done here. Now it can:
   - a parcel put on another one of its family changes places with it. Each takes the other's place and size, so nothing else on the map moves;
   - put on another family it goes there, in every window (54e-rodziny.js); the name of a family in the Kataster and in the Spis takes it the same way;
   - a family taken by its name changes places with the one it is put on.
   Kept like the rest of what he sets, the smallest thing by itself (46b-ustawienia.js): mapa.<project> = the project whose place it stands in, mapaRodziny.<family> the same for families. mapaDzien = the day
   whose numbers made the plan (app.js, planMapy); without it the plan is the same for everybody. A place keeps
   the size its own project gives it, so the map still grows with the work, and one Ctrl+Z gives everything back. */
const MAPA = { miejsce: {}, rodziny: {}, dzien: null, przed: new Map() };
B.HOOK.miejsceDzialki = n => MAPA.miejsce[n] || null; B.HOOK.miejsceRodziny = id => MAPA.rodziny[id] || null; B.HOOK.dzienMapy = () => MAPA.dzien;
function mapaZUstawien() { // called by rodzNaloz with every change of what he sets; gives back a mark of what stands
  const m = {}, r = {}; for (const [k, x] of Object.entries(obj(store && store.ust))) { const q = /^(mapa|mapaRodziny)\.(.+)$/.exec(k); if (q && typeof x.w === 'string' && x.w && q[2] !== '__proto__') (q[1] === 'mapa' ? m : r)[q[2]] = x.w; }
  const d = obj(obj(store && store.ust).mapaDzien).w; MAPA.miejsce = m; MAPA.rodziny = r; MAPA.dzien = /^\d{4}-\d\d-\d\d$/.test(d) ? d : null; return JSON.stringify([m, r, MAPA.dzien]);
}
const mapaOkna = () => allIds().filter(id => L.wins[id].type === 'mapa');
/* the maps are drawn again, and what changed its place goes there under his eyes (renderMap calls mapaPlyn) */
function mapaRysuj() { for (const id of mapaOkna()) { mapaZapamietaj(id); const rt = RT.get(id); if (rt) { rt.key = null; refreshWin(id); } } }
const mapaProstokaty = svg => new Map([...svg.querySelectorAll('.parcel')].map(p => { const b = p.querySelector('rect.body'); return [p.dataset.repo, ['x', 'y', 'width', 'height'].map(a => +b.getAttribute(a))]; }));
function mapaZapamietaj(id) { const svg = RT.get(id)?.body.querySelector('.jk-map svg.map'); if (svg) MAPA.przed.set(id, { t: performance.now(), k: svg.getAttribute('viewBox'), m: mapaProstokaty(svg) }); }
function mapaPlyn(svg, id) {
  const p = MAPA.przed.get(id), sila = cialoSila(); MAPA.przed.delete(id);
  if (!p || !sila || performance.now() - p.t > 1500 || p.k !== svg.getAttribute('viewBox')) return;
  for (const [n, [x, y, w, hh]] of mapaProstokaty(svg)) {
    const a = p.m.get(n), el = a && svg.querySelector(`.parcel[data-repo="${CSS.escape(n)}"]`); if (!a || !w || !hh || Math.hypot(a[0] - x, a[1] - y) + Math.abs(a[2] - w) + Math.abs(a[3] - hh) < 2) continue;
    el.parentNode.append(el); // over the ones that stand
    el.style.transformOrigin = x + 'px ' + y + 'px';
    cialoAnim(el, [{ transform: `translate(${a[0] - x}px, ${a[1] - y}px) scale(${a[2] / w}, ${a[3] / hh})` }, { transform: 'none' }], { duration: 300 + 120 * sila, easing: cialoSprezyna(0.86) }).finished.then(() => { el.style.transformOrigin = ''; }, () => {});
  }
}

/* one move on the map, one step of history. Going back it gives back only what still stands as it left it: a parcel changed since then on his other device stays where that device put it (the second line, 25 Dec:
   Ctrl+Z after „Ułóż mapę z danych” took off a swap made later on the phone) */
function mapaKrok(krok, po, przed) {
  const wpisz = (co, jesli) => { const moje = Object.entries(co).filter(([k]) => !jesli || (obj(store.ust[k]).w ?? null) === (jesli[k] ?? null)); if (ustWpisz(Object.fromEntries(moje)) && rodzNaloz()) mapaRysuj();
    if (moje.length < Object.keys(co).length) setTimeout(() => jtoast(t('Na mapie zostaje to, co potem przestawiło inne urządzenie.')), 0); };
  wpisz(po); krokWspolny(krok, () => wpisz(przed, po), [], { ponow: () => wpisz(po, przed) });
}
/* A swap goes from what he sees. Two devices swapping at once can leave two parcels wanting one place; the drawing settles it (app.js, ktoGdzie), so the swap writes down what the drawing settled, or the parcel
   he pulls would not go where the hint said (the second line, 25 Dec) */
function mapaZamien(rodzaj, a, b, krok) {
  const ids = rodzaj === 'mapa' ? (D.families.find(f => f.repos.includes(a)) || { repos: [a, b] }).repos : B.blokiMapy(D.families).filter(f => f.repos.length).map(f => f.id), m = rodzaj === 'mapa' ? MAPA.miejsce : MAPA.rodziny, po = {}, przed = {};
  const stoi = new Map([...B.ktoGdzie(ids, n => m[n])].map(([miejsce, kto]) => [kto, miejsce])), A = stoi.get(a); stoi.set(a, stoi.get(b)); stoi.set(b, A);
  for (const [n, p] of stoi) if (p === n ? ids.includes(m[n]) && m[n] !== n : m[n] !== p) { po[rodzaj + '.' + n] = p === n ? null : p; przed[rodzaj + '.' + n] = m[n] || null; }
  mapaKrok(krok, po, przed);
}
const mapaZDanych = () => Object.fromEntries(Object.keys(obj(store.ust)).filter(k => /^mapa(Rodziny)?\./.test(k) && store.ust[k].w !== null).map(k => [k, null]));
function mapaOdNowa() {
  // the plan goes by the numbers of the last closed day: today's still grow, and a plan made of them would move by itself until midnight (app.js, planMapy)
  const po = { ...mapaZDanych(), mapaDzien: isoLocal(Date.now() - 864e5).slice(0, 10) }, przed = Object.fromEntries(Object.keys(po).map(k => [k, obj(store.ust[k]).w ?? null]));
  if (Object.keys(po).every(k => (przed[k] ?? null) === po[k])) { jtoast(t('Mapa stoi już według wielkości projektów.')); return; }
  mapaKrok(t('mapa ułożona z danych'), po, przed); jtoast(t('Mapa ułożona według wielkości projektów. Ctrl+Z oddaje Twoje miejsca.'));
}

/* ---------- a project goes to another family from any window ----------
   Start keeps its families in its own rule, so the rule is what changes: its save wakes every window (rodzZeStartu), and an open Start takes it as it takes a change from another device.
   zm: project -> family, '' for none, null for the one the data gave it; nazwy: names of families of his own. Gives back what stood there, for Ctrl+Z */
async function rodzDaj(zm, nazwy = {}) {
  const mod = await przLaduj(), zp = await przZapisStart(mod), { z } = zp; if (zp.siec || !zp.bezDomu && z.stan().wersja == null && !await z.doczytaj()) throw new Error(t('dom teraz nie odpowiada, spróbuj za chwilę')); // said, not pretended: without the house the change would be nowhere
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, R0 = z.obraz().regula || { v: 1, miara: 'a28', grupuj: 'rodzina', z: 'miejsca' };
  const rod = { ...obj(R0.rodziny) }, imie = { ...obj(R0.nazwy), ...nazwy }, przed = {}, ruszone = [];
  for (const [n, k] of Object.entries(zm)) { const id = ids[n] || n; przed[n] = id in rod ? rod[id] : null; ruszone.push(id); if (k === null || k === (R[n] && R[n].family0)) delete rod[id]; else rod[id] = k; }
  for (const k of Object.keys(imie)) if (/^moja:/.test(k) && !Object.values(rod).includes(k)) delete imie[k]; // a family of his that everybody has left is gone
  const { rodziny: _r, nazwy: _n, ...reszta } = R0;
  mapaOkna().forEach(mapaZapamietaj);
  z.regula(mod.M.wyjmijZDrzew({ ...reszta, ...(Object.keys(rod).length ? { rodziny: rod } : {}), ...(Object.keys(imie).length ? { nazwy: imie } : {}) }, ruszone, null));
  return { zm: przed, nazwy: Object.fromEntries(Object.entries(obj(R0.nazwy)).filter(([k]) => !(k in imie))) };
}
const rodzLuzem = () => (rodzDane && (rodzDane.find(B.bezRodziny) || {}).id) || null, rodzNazwa = id => (FAM[id] ? FAM[id].name : t('Bez rodziny'));
async function rodzPrzenies(names, fam, nazwa = null) {
  const k = fam && fam === rodzLuzem() ? '' : fam, zm = Object.fromEntries(names.map(n => [n, k])), nazwy = nazwa && k ? { [k]: nazwa } : {};
  const cisza = setTimeout(() => jtoast(t('Czekam, aż dom odpowie…'), null, 12000), 900), nieWyszlo = err => { console.error(err); jtoast(t('Nie udało się zmienić rodziny: {0}', bezSieci(err).slice(0, 120))); };
  try {
    const przed = await rodzDaj(zm, nazwy), kto = names.length === 1 ? R[names[0]].short : tn(names.length, 'projekt', 'projekty', 'projektów'), gdzie = nazwa || (fam === null ? t('swoja rodzina') : rodzNazwa(fam));
    krokWspolny(t('zmiana rodziny na: {0}', gdzie), () => { rodzDaj(przed.zm, przed.nazwy).catch(nieWyszlo); }, [], { ponow: () => { rodzDaj(zm, nazwy).catch(nieWyszlo); } });
    jtoast(k === '' ? t('„{0}” nie ma teraz rodziny i stoi osobno, w każdym oknie.', kto) : t('„{0}” jest teraz w rodzinie „{1}”, w każdym oknie.', kto, gdzie), { label: t('Cofnij'), act: () => undo() });
  } catch (err) { nieWyszlo(err); } finally { clearTimeout(cisza); }
}
/* the same choice in the menu of a project, wherever its name stands */
function rodzMenu(name, at) {
  const r = R[name], teraz = r.family;
  return { label: t('Rodzina: {0}', rodzNazwa(teraz)), icon: 'frame', sub: b => openMenu(b, [
    { head: t('Ten projekt idzie do rodziny') },
    { label: t('Nowa rodzina…'), desc: t('nazwę dajesz Ty'), icon: 'plus', act: () => promptPop(null, t('Nazwa nowej rodziny'), '', v => { if (v) rodzPrzenies([name], 'moja:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v.slice(0, 60)); }, false, at) },
    { sep: true },
    ...[...D.families].sort((a, c) => (a.id === rodzLuzem()) - (c.id === rodzLuzem()) || a.name.localeCompare(c.name, 'pl')).map(f => ({ label: f.name, checked: f.id === teraz, act: () => { if (f.id !== teraz) rodzPrzenies([name], f.id); } })),
    r.family0 !== teraz && rodzDane && rodzDane.some(f => f.id === r.family0) ? { sep: true } : null,
    r.family0 !== teraz && rodzDane && rodzDane.some(f => f.id === r.family0) ? { label: t('Wróć do swojej: {0}', (rodzDane.find(f => f.id === r.family0) || {}).name), icon: 'reset', act: () => rodzPrzenies([name], null) } : null,
  ].filter(Boolean)) };
}

/* ---------- the hand ---------- */
function rodzPod(x, y) { // the family that lies under the hand, in any window that shows families
  const e = document.elementFromPoint(x, y); if (!e || !e.closest('section.win')) return null;
  const m = e.closest('.jk-map g.district'); if (m) return FAM[m.dataset.fam] || m.classList.contains('luz') ? { fam: m.dataset.fam, luz: m.classList.contains('luz'), el: m, dz: e.closest('.parcel') } : null;
  const k = e.closest('.kataster section.fam[data-fam]'); if (k) return FAM[k.dataset.fam] ? { fam: k.dataset.fam, el: k.querySelector('.fam-h') || k } : null;
  let s = e.closest('.spis-f[data-fam], .spis-r'); while (s && !s.matches('.spis-f')) s = s.previousElementSibling; return s && FAM[s.dataset.fam] ? { fam: s.dataset.fam, el: s } : null;
}
const mapaOkno = el => el.closest('section.win')?.dataset.id;
(window.REKA_ZRODLA ||= []).push(
  { sel: '.jk-map .district-h, .jk-map .district-label', opis: el => { const id = el.closest('g.district')?.dataset.fam; return FAM[id] ? { nazwa: FAM[id].name, glif: 'frame', rodzina: id, el: el.closest('g.district'), zOkna: mapaOkno(el), uSiebie: (x, y) => { const c = rodzPod(x, y); return !!c && c.fam !== id; } } : null; } },
  { sel: '.jk-map .parcel', opis: el => { const n = el.dataset.repo; return R[n] ? { ...rekaOpisProjektu(n, mapaOkno(el)), uSiebie: (x, y) => { const c = rodzPod(x, y); return !!c && c.dz !== el; } } : null; } }, // a shaky click stays a click: the carry begins when it leaves the parcel
  { sel: '.kataster .krow > .khead, .spis-r', opis: el => { const n = el.closest('[data-repo]')?.dataset.repo; return R[n] && mapaOkno(el) ? { ...rekaOpisProjektu(n, mapaOkno(el)), uSiebie: (x, y) => { const c = rodzPod(x, y); return !!c && c.fam !== R[n].family; } } : null; } },
);
(window.REKA_CELE ||= []).push({ nazwa: 'rodziny', nad: (x, y, o) => {
  if (o.wpisWazny || !(o.rodzina || (o.projekt && R[o.projekt]))) return null;
  const c = rodzPod(x, y), nic = { mowi: t('puść: nic się nie zmieni'), nie: true }; if (!c) return null;
  const samo = n => B.blokiMapy(D.families).some(b => b.luz && b.repos[0] === n), imie = id => (FAM[id] ? FAM[id].name : R[id.slice(4)].short), miejscami = (a, co) => ({ mowi: co, zaznacz: rekaKlasa(c.luz ? c.dz || c.el : c.el, 'reka-cel'), poloz: () => mapaZamien('mapaRodziny', a, c.fam, t('zamiana miejsc na mapie: {0} i {1}', imie(a), imie(c.fam))) });
  if (o.rodzina && c.luz) return miejscami(o.rodzina, t('puść: zamiana miejsc z „{0}”', imie(c.fam)));
  if (o.rodzina) return !c.el.matches('g.district') ? null : c.fam === o.rodzina ? nic
    : { mowi: t('puść: zamiana miejsc z rodziną „{0}”', FAM[c.fam].name), zaznacz: rekaKlasa(c.el, 'reka-cel'), poloz: () => mapaZamien('mapaRodziny', o.rodzina, c.fam, t('zamiana miejsc na mapie: {0} i {1}', FAM[o.rodzina].name, FAM[c.fam].name)) };
  const r = R[o.projekt], dz = c.dz && c.dz.dataset.repo;
  if (c.luz) return dz === o.projekt ? nic : samo(o.projekt) ? miejscami('luz:' + o.projekt, t('puść: zamiana miejsc z „{0}”', R[dz || c.fam.slice(4)].short))
    : { mowi: t('puść: „{0}” stanie osobno, bez rodziny', r.short), zaznacz: rekaKlasa(c.dz || c.el, 'reka-cel'), poloz: () => rodzPrzenies([o.projekt], rodzLuzem()) };
  if (r.family !== c.fam) return { mowi: B.bezRodziny(FAM[c.fam]) ? t('puść: „{0}” stanie osobno, bez rodziny', r.short) : t('puść: do rodziny „{0}”', FAM[c.fam].name), zaznacz: rekaKlasa(c.el, 'reka-cel'), poloz: () => rodzPrzenies([o.projekt], c.fam) };
  if (dz && dz !== o.projekt) return { mowi: t('puść: zamiana miejsc z „{0}”', R[dz].short), zaznacz: rekaKlasa(c.dz, 'reka-cel'), poloz: () => mapaZamien('mapa', o.projekt, dz, t('zamiana miejsc na mapie: {0} i {1}', r.short, R[dz].short)) };
  return c.el.matches('g.district') ? nic : null;
} });
