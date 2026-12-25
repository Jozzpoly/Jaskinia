/* ---------- the same ride again (24 Dec 2026, Opus Code) ----------
   Jozz, 21 Nov: the same input on two windows, other settings. In November the old Przestrzeń could do it („Powtórz mój przejazd w obu”, 8f71fae) and
   JV still can (window contract: play, record, a program "wejscie/1", a run "przebieg/1"); the half with the button was lost when the house got this face.
   Here it is again, for one window, two or four: he drives once, and what he did since the start is driven again, step for step on the tool's own physics,
   while his hand is on a slider. Once, or round and round. Any key he drives with gives the car back to him.
   It knows nothing about cars: a tool that says umie: ['play', 'record'] has it for nothing, and only what the tool itself named is compared. */
/* <przejazd> */
const JAZDY = new Map(); // the group of windows under one hand (or one window) -> the ride that goes on there
const JAZDA_OST = new Map(); // the work, and the tool -> the last thing he really drove in it
let jazdaNr = 0;
const jazdaUmie = e => !!e && !!e.hello && arr(e.hello.umie).includes('play') && arr(e.hello.umie).includes('record');
const jazdaKlucz = id => (L.wins[id] && L.wins[id].st && L.wins[id].st.razem) || id;
const jazdaNarz = e => (e.gosc && e.gosc.id) || e.url || e.id;
const jazdaOkna = id => { const l = wejscieRazem(id).filter(jazdaUmie).map(x => x.id); return l.includes(id) ? l : jazdaUmie(LIVE.get(id)) ? [id] : l; };
const jazdaTu = id => JAZDY.get(jazdaKlucz(id)) || [...JAZDY.values()].find(J => J.ids.includes(id)) || null; // also a window that left the group while the ride goes on in it
/* a program of input: how long it is, whether anybody did anything in it, and without the waiting at both ends (he drove, stopped and went for a slider) */
const jazdaSek = o => (Number.isFinite(o.kroki) ? o.kroki / 60 : Number(o.s) || 0);
const jazdaCos = o => JAZDA_POLA.some(k => k !== 's' && k !== 'kroki' && Number(o[k])); // k1 to k8 too: a game without gas (a jump, a flight) drives in them alone (24 Dec, twarz/sterowanie.mjs)
const jazdaDlugosc = p => arr(p && p.odcinki).reduce((a, o) => a + jazdaSek(o), 0);
function jazdaPrawdziwa(p) { const l = arr(p && p.odcinki); return !!l.length && l.some(jazdaCos) && jazdaDlugosc(p) >= 0.7; }
/* The tool is somebody else's page, so what it hands over is put together anew, with an end to everything: a program goes to every window of the group each lap,
   and five runs stay with each window (second line: Fable, 24 Dec) */
const JAZDA_ODC = 6000, JAZDA_DLUGA = 1800, JAZDA_PROBEK = 6000, JAZDA_POLA = ['s', 'kroki', 'gaz', 'hamulec', 'skret', 'skret_tempo', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8']; // k1 to k8: what else steers a machine that flies (24 Dec)
const jazdaJson = (x, n) => { try { const s = JSON.stringify(x); return typeof s === 'string' && s.length <= n ? JSON.parse(s) : null; } catch { return null; } };
function jazdaProgram(p) {
  if (!p || typeof p !== 'object' || typeof p.schemat !== 'string' || !Array.isArray(p.odcinki) || p.odcinki.length > JAZDA_ODC) return null;
  if (p.schemat !== 'wejscie/1') return jazdaJson(p, 200000); // a world that is not driven names its own program; it only comes back to it
  const odcinki = p.odcinki.filter(o => o && typeof o === 'object').map(o => Object.fromEntries(JAZDA_POLA.filter(k => Number.isFinite(o[k])).map(k => [k, o[k]]))).filter(o => jazdaSek(o) > 0);
  // od: where the drive began, in the game's own numbers (24 Dec): a car that stood somewhere else than at the start is repeated from there, in every window
  const od = p.od && typeof p.od === 'object' ? Object.fromEntries(Object.entries(p.od).filter(([k, v]) => k.length < 20 && Number.isFinite(v)).slice(0, 8)) : null;
  return jazdaDlugosc({ odcinki }) <= JAZDA_DLUGA ? { schemat: 'wejscie/1', nazwa: lstr(p.nazwa, 80), ...(od && Object.keys(od).length ? { od } : {}), odcinki } : null;
}
function jazdaPrzebieg(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.probki)) return null; const reszta = jazdaJson({ ...p, probki: 0 }, 60000), co = Math.ceil(p.probki.length / JAZDA_PROBEK) || 1; if (!reszta) return null;
  return { ...reszta, probki: p.probki.filter((r, i) => i % co === 0 && Array.isArray(r)).map(r => r.slice(0, 32)) };
}
function jazdaPrzytnij(p) {
  if (!p || p.schemat !== 'wejscie/1') return p; const l = p.odcinki.map(o => ({ ...o }));
  const skroc = (o, s) => { if (jazdaSek(o) > s) { if (Number.isFinite(o.kroki)) o.kroki = Math.round(s * 60); else o.s = s; } };
  if (l.length > 1 && !jazdaCos(l[0])) skroc(l[0], 1); // the car settles on its wheels, it does not wait
  let k = l.length - 1; while (k > 0 && !jazdaCos(l[k])) k--; const ogon = l.splice(k + 1); if (ogon.length) { const cisza = ogon.reduce((a, o) => a + jazdaSek(o), 0); l.push({ kroki: Math.max(1, Math.round(Math.min(cisza, 1.5) * 60)) }); }
  return { ...p, odcinki: l };
}
/* what there is to drive when he has not driven yet, or wants every version to do exactly the same well-known thing (the four of 25 Nov) */
const JAZDY_GOTOWE = [
  { schemat: 'wejscie/1', nazwa: 'Przyspieszanie na prostej', odcinki: [{ s: 1 }, { s: 6, gaz: 1 }] },
  { schemat: 'wejscie/1', nazwa: 'Hamowanie z rozpędu do zatrzymania', odcinki: [{ s: 1 }, { s: 4, gaz: 1 }, { s: 4, hamulec: 1 }] },
  { schemat: 'wejscie/1', nazwa: 'Slalom: prawo, lewo, prawo, hamowanie', odcinki: [{ s: 1 }, { s: 2, gaz: 1 }, { s: 1.5, gaz: 0.6, skret: 0.6 }, { s: 1.5, gaz: 0.6, skret: -0.6 }, { s: 1.5, gaz: 0.6, skret: 0.6 }, { s: 2, hamulec: 1 }] },
  { schemat: 'wejscie/1', nazwa: 'Ruszanie, łuk i hamowanie', odcinki: [{ s: 1 }, { s: 2, gaz: 1 }, { s: 1, gaz: 1, skret: 0.5 }, { s: 3, hamulec: 1 }] },
];
const jazdaGotowe = id => JAZDY_GOTOWE.filter(p => jazdaOkna(id).every(x => arr(LIVE.get(x).hello.programy).includes(p.schemat)));

/* drives one program in every window of the group at once; round and round when kolko, each lap with the values that stand then */
function jazdaGraj(id, program, { kolko = false } = {}) {
  const ids = jazdaOkna(id), kl = jazdaKlucz(id); if (!ids.length || !program) return null;
  const J = { kl, id, ids, program, kolko, nr: ++jazdaNr, od: Date.now(), dlugo: jazdaDlugosc(program), czeka: new Set(ids), zle: [], dobrze: 0, zegar: 0 };
  const dawna = JAZDY.get(kl); if (dawna) clearTimeout(dawna.zegar); JAZDY.set(kl, J);
  for (const x of ids) { const e = LIVE.get(x), q = ZYWE.get(e.zywa); e.jazdaW = jazdaWersja(e); e.jazdaS = q && q.d ? q.d.stan : null; liveTalk(e, { type: 'play', id: 'jazda-' + J.nr, program }); }
  // a window that sleeps or lost its frame does not answer; the others are not kept waiting for ever. A slow one drives the same, only later
  J.zegar = setTimeout(() => { if (JAZDY.get(kl) === J) jazdaMeta(J); }, Math.max(20000, J.dlugo * 4000 + 15000));
  if (typeof wejscieMow === 'function') wejscieMow(); jazdaRysuj(J); return J;
}
const jazdaWersja = e => { const p = ZYWE.get(e.zywa); return p ? p.w : 0; };
/* What he drove outlives the page (24 Dec: a reload took the ride, and „Powtórz” drove the ready-made one instead of his). The tape alone is kept, in this
   browser: the same tape on the same values drives the same ride. First the ride of this very work, then the last one in the tool: a work he has not
   driven yet drives what the one beside it did. Few and short, for the layouts and their copies live in the same memory */
const KEY_JAZDY = 'jaskinia:przejazdy', JAZD_ILE = 8, JAZDA_ZNAKOW = 80000, JAZD_ZNAKOW = 200000;
const jazdaKlucz1 = e => { const q = ZYWE.get(e.zywa) || {}, id = (q.dom || q.zrodlo || {}).id || e.zywa; return id ? jazdaNarz(e) + '|' + id : jazdaNarz(e); }; // the work of the house, when it stands there: the key of this browser is a new one in every card
function jazdaZapisane() { try { const l = JSON.parse(lsGet(KEY_JAZDY) || '[]'); return arr(l).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[1]); } catch { return []; } }
function jazdaZapamietaj(e, p) {
  const k = jazdaKlucz1(e); JAZDA_OST.set(k, p); JAZDA_OST.set(jazdaNarz(e), p);
  const s = JSON.stringify(p), byly = jazdaZapisane(), byl = byly.find(x => x[0] === k && JSON.stringify(x[1]) === s); if (s.length > JAZDA_ZNAKOW || (byl && byly[0] === byl)) return;
  if (!byl) jazdaWDroge(e, p); let ile = 0; const l = [[k, p, byl ? byl[2] || 0 : Date.now()], ...byly.filter(x => x[0] !== k)].slice(0, JAZD_ILE).filter(x => (ile += JSON.stringify(x).length) <= JAZD_ZNAKOW); lsSet(KEY_JAZDY, JSON.stringify(l));
}
function jazdaOstatnia(e) {
  const k = jazdaKlucz1(e), n = jazdaNarz(e), l = jazdaZapisane(), dom = jazdaZDomu(e);
  const pozniejsza = (x, y) => { const p = x ? jazdaDobra(x[1]) : null; return p && !(y && y.t > (x[2] || 0)) ? p : y ? y.p : null; }; // the one kept here, or the one that came from the house
  return JAZDA_OST.get(k) || pozniejsza(l.find(x => x[0] === k), dom.find(x => x.ta)) || JAZDA_OST.get(n) || pozniejsza(l.find(x => x[0] === n || x[0].startsWith(n + '|')), dom.reduce((a, x) => (a && a.t >= x.t ? a : x), null));
}
const jazdaDobra = x => { const p = jazdaProgram(x); return p && jazdaPrawdziwa(p) ? p : null; };
/* ---------- the ride goes with him (25 Dec 2026) ----------
   What he drove lay in one browser: on his phone, and here after the browser was cleaned, „Powtórz” drove the ready-made ride. Now a ride goes to the house in his state, by the way his
   settings already go (store.ust, 15-store.js), one for each work and each device he drove it on, so two devices never write over each other. The whole state has 60 KB there, so a ride goes as
   numbers alone (a minute on the keys is about one kilobyte, a quarter of what it was) and the newest few stay (ustRazem). A longer one, from a stick that moves at every step, stays in this
   browser, and the menu says so. The house hears of a ride when it is over: the tape has stood still for JAZDA_CISZA, or he leaves the page. A guest's stay in his browser */
const KEY_JAZDY_TU = 'jaskinia:przejazdy:tu', JAZDA_CISZA = 20000, JAZDA_DROGA = new Map(); let jazdaDomT = 0, jazdaTuNr = '';
const jazdaUrz = () => { if (!jazdaTuNr) { jazdaTuNr = lsGet(KEY_JAZDY_TU) || ''; if (!/^[a-z0-9]{6}$/.test(jazdaTuNr)) { jazdaTuNr = Math.random().toString(36).slice(2, 8).padEnd(6, '0'); lsSet(KEY_JAZDY_TU, jazdaTuNr); } } return jazdaTuNr; }; // a name of this browser, only to tell its rides from those of his other devices
/* the same place on every device: a tool of the house by its id, a game by its site whatever the version and the door he came through; of the works only those that stand in the house */
const jazdaGdzie = e => ({ n: (e.gosc && guestPath(e.url) && e.gosc.id) || stronaGry(e.url) || jazdaNarz(e), p: (q => (q.dom || q.zrodlo || {}).id || null)(ZYWE.get(e.zywa) || {}) });
/* the numbers of the pieces in the order of `pola`; a field a piece did not have stays empty, for a game refuses a piece with two ways of steering at once */
function jazdaZwin(p) {
  if (p.schemat !== 'wejscie/1') return { cala: p };
  const f = JAZDA_POLA.filter(k => p.odcinki.some(o => k in o)), l = v => (v === undefined ? '' : String(v).replace(/^(-?)0\./, '$1.'));
  return { nazwa: p.nazwa, ...(p.od ? { od: p.od } : {}), pola: f.join(' '), odcinki: p.odcinki.map(o => f.map(k => l(o[k])).join(',').replace(/,+$/, '')).join(';') };
}
function jazdaRozwin(w) {
  if (!w || typeof w !== 'object') return null; if (w.cala) return w.cala; if (typeof w.pola !== 'string' || typeof w.odcinki !== 'string') return null; const f = w.pola.split(' ');
  return { schemat: 'wejscie/1', nazwa: w.nazwa, ...(w.od ? { od: w.od } : {}), odcinki: w.odcinki.split(';').map(x => Object.fromEntries(x.split(',').map((v, i) => [f[i], v === '' ? NaN : Number(v)]))) }; // what is no number falls out in jazdaProgram
}
function jazdaPaczka(e, p) { const w = { ...jazdaGdzie(e), u: UST_TEL ? 'tel' : 'kom', ...jazdaZwin(p) }; return JSON.stringify(w).length > UST_ZNAKOW ? null : w; } // null: too long to go
function jazdaWDroge(e, p) { const g = jazdaGdzie(e); JAZDA_DROGA.set('przejazd.' + jazdaUrz() + '.' + sig([g.n, g.p]), jazdaPaczka(e, p)); clearTimeout(jazdaDomT); jazdaDomT = setTimeout(jazdaDoDomu, JAZDA_CISZA); }
function jazdaDoDomu(odchodzi) {
  clearTimeout(jazdaDomT); const l = Object.fromEntries([...JAZDA_DROGA].filter(([, w]) => w)); JAZDA_DROGA.clear();
  if (Object.keys(l).length && !ustObca() && ustWpisz(l) && odchodzi === true) persistNow();
}
/* the rides of this tool that lie in his state, those of this very work first, the latest first */
function jazdaZDomu(e) {
  const g = jazdaGdzie(e), l = []; for (const [k, x] of Object.entries(obj(store && store.ust))) { if (!k.startsWith('przejazd.') || !x.w || x.w.n !== g.n) continue; const p = jazdaDobra(jazdaRozwin(x.w)); if (p) l.push({ p, t: x.t, u: x.w.u === 'tel' ? 'tel' : 'kom', ta: !!g.p && x.w.p === g.p }); }
  return l.sort((a, b) => b.ta - a.ta || b.t - a.t);
}
const jazdaInne = e => { const moja = jazdaOstatnia(e), s = moja ? JSON.stringify(moja.odcinki) : ''; return jazdaZDomu(e).filter(x => JSON.stringify(x.p.odcinki) !== s).slice(0, 4); }; // besides „Mój ostatni”: what he drove on another device or in another work
/* the tool under his hand is asked quietly, every few seconds, what he has driven since the start: a page that goes away does not wait for an answer */
const JAZDA_PYTAM_MS = 5000;
function jazdaCicho() {
  const id = [L && L.focus, L && L.max, L && L.focus && czyjBok(L.focus)].find(x => x && jazdaUmie(LIVE.get(x))), e = id && LIVE.get(id);
  if (!e || document.hidden || e.jazdaPyta || jazdaTu(id)) return false; liveTalk(e, { type: 'record', id: 'cicho' }); return true;
}
/* a tool answers: a run that ended, or what was driven there (asked for, or handed over by itself because he starts anew) */
function jazdaSlyszy(e, d) {
  if (d.type === 'recorded') {
    const p = d.ok === true ? jazdaProgram(d.program) : null; if (p && jazdaPrawdziwa(p)) jazdaZapamietaj(e, jazdaPrzytnij(p));
    const f = e.jazdaPyta; if (f && d.id === f.id) { e.jazdaPyta = null; f.dalej(); } return;
  }
  const J = [...JAZDY.values()].find(x => d.id === 'jazda-' + x.nr); if (!J || !J.czeka.delete(e.id)) return;
  if (d.ok !== true && d.error === 'prowadzi człowiek' && rekaTu(e)) { jazdaStop(J.id); jtoast(t('Prowadzisz Ty.'), null, 1200); return; } // he drives with a key of his own, which the page above does not know, or with a pad: the game says so itself
  const pb = d.ok === true ? jazdaPrzebieg(d.przebieg) : null; if (pb) { J.dobrze++; e.przebiegi = [{ p: pb, w: e.jazdaW, stan: e.jazdaS, nr: J.nr }, ...arr(e.przebiegi)].slice(0, 5); liveChanged(e); }
  else if (d.error) J.zle.push(lstr(d.error, 160));
  if (!J.czeka.size) jazdaMeta(J); else if (J.dobrze === 1 && d.ok === true) { clearTimeout(J.zegar); J.zegar = setTimeout(() => { if (JAZDY.get(J.kl) === J) jazdaMeta(J); }, Math.max(4000, J.dlugo * 600)); } // one is home: the rest has as long as it needs to be half as fast
}
function jazdaMeta(J) {
  clearTimeout(J.zegar); if (JAZDY.get(J.kl) !== J) return;
  if (J.kolko && J.dobrze && L.wins[J.id]) { J.zegar = setTimeout(() => { if (JAZDY.get(J.kl) !== J) return; if (L.wins[J.id] && jazdaOkna(J.id).length) jazdaGraj(J.id, J.program, { kolko: true }); else JAZDY.delete(J.kl); }, 700); return; } // a moment to see where it ended
  JAZDY.delete(J.kl); if (!J.dobrze && J.zle.length) jtoast(t('Nie wyszło: {0}.', J.zle[0])); jazdaRysuj(J);
}
/* the car is his again, where it is and as fast as it goes; a tool that cannot stop a program begins anew */
function jazdaStop(id) {
  const J = jazdaTu(id); if (!J) return false; clearTimeout(J.zegar); JAZDY.delete(J.kl); for (const x of J.ids) { const e = LIVE.get(x); if (e && e.hello) liveTalk(e, { type: arr(e.hello.umie).includes('stop') ? 'stop' : 'od-startu' }); } jazdaRysuj(J); return true;
}
/* „Powtórz”: what he drove since the last start; when he only stands there, what he drove before that */
function jazdaPowtorz(id, o = {}) {
  const ids = jazdaOkna(id), e = LIVE.get(ids.includes(id) ? id : ids[0]); if (!e) return; const nr = 'nagranie-' + ++jazdaNr;
  const dalej = () => {
    clearTimeout(zegar); const p = jazdaOstatnia(e); if (p) { jazdaGraj(id, p, o); return; }
    const g = jazdaGotowe(id)[0]; if (g) { jazdaGraj(id, g, o); jtoast(t('Jeszcze nic tu nie przejechałeś, więc jedzie próba: {0}. Pojedź sam i naciśnij znowu.', t(g.nazwa))); } else jtoast(t('Zrób coś od startu i naciśnij znowu: pojedzie to samo.'));
  };
  const zegar = setTimeout(() => { if (e.jazdaPyta && e.jazdaPyta.id === nr) { e.jazdaPyta = null; dalej(); } }, 1500);
  e.jazdaPyta = { id: nr, dalej }; liveTalk(e, { type: 'record', id: nr });
}
/* his keys, heard before they go to the other windows (52i): Shift+R drives it again, the ones he drives with take the car back */
const JAZDA_KLAWISZE = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space)$/;
function jazdaKlawisz(e, m) {
  if (m.co !== 'keydown' || m.repeat) return false; const g = czyjBok(e.id) || e.id;
  if (m.shift && m.code === 'KeyR' && jazdaUmie(LIVE.get(g))) { jazdaPowtorz(g, { kolko: !!(jazdaTu(g) || {}).kolko }); return true; }
  if (jazdaTu(g) && JAZDA_KLAWISZE.test(m.code)) { jazdaStop(g); jtoast(t('Prowadzisz Ty.'), null, 1200); }
  return false;
}

/* ---------- what the runs say ---------- */
/* the series as the tool named them: { k: key, nazwa, j: unit, kol: column }; the one with the key t is time in seconds */
function jazdaSerie(p) {
  const kol = arr(p && p.kolumny).filter(k => typeof k === 'string');
  return (Array.isArray(p && p.serie) ? p.serie.filter(s => s && typeof s.klucz === 'string') : kol.map(k => ({ klucz: k })))
    .map((s, i) => ({ k: s.klucz, nazwa: lstr(s.nazwa, 60) || s.klucz, j: lstr(s.jednostka, 12) || '', kol: kol.length ? kol.indexOf(s.klucz) : i })).filter(s => s.kol >= 0);
}
const jazdaCzas = l => l.find(s => s.k === 't' && (s.j === 's' || !s.j)) || null;
/* the points of one series: [seconds or the number of the sample, value] */
function jazdaPunkty(p, k) {
  const l = jazdaSerie(p), s = l.find(x => x.k === k), c = jazdaCzas(l); if (!s) return [];
  return arr(p.probki).map((r, i) => [c ? Number(r[c.kol]) : i, Number(r[s.kol])]).filter(x => Number.isFinite(x[0]) && Number.isFinite(x[1]));
}
const jazdaNaj = pt => pt.reduce((a, x) => (!a || x[1] > a[1] ? x : a), null);
const jazdaIle = (v, j, m = 1) => (Number.isFinite(v) ? v.toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { maximumFractionDigits: m }) + (!j ? '' : j === '°' || j === '%' ? j : ' ' + j) : '?');
/* the end of a run in a few words, the tool's own: the best of its first series, how far, and whether it rolled over */
function jazdaSlowa(p) {
  const s = jazdaSerie(p).filter(x => x.k !== 't')[0], naj = s && jazdaNaj(jazdaPunkty(p, s.k)), k = p.koniec || {}, l = [];
  if (naj) l.push(t('najwyżej {0}', jazdaIle(naj[1], s.j, 0))); if (Number.isFinite(k.odleglosc_m)) l.push(jazdaIle(k.odleglosc_m, 'm', 0));
  if (p.przechyl_max_st >= 60) l.push(t('przewróciło się po {0}', jazdaIle(p.t_przechyl_max, 's'))); return l.join(' · ');
}
const jazdaKrotko = p => { const s = jazdaSerie(p).filter(x => x.k !== 't')[0], naj = s && jazdaNaj(jazdaPunkty(p, s.k)), k = p.koniec || {}; return [naj && jazdaIle(naj[1], s.j, 0), Number.isFinite(k.odleglosc_m) && jazdaIle(k.odleglosc_m, 'm', 0)].filter(Boolean).join(' · '); };
/* what differed between two runs: from the works as they stood when each set off, in the names of the sliders; a tool without a work says its conditions itself */
function jazdaRoznice(a, b, ile = 3, praca = null) {
  if (praca && praca.opis && a.stan && b.stan) return zywaRoznice({ opis: praca.opis, d: { stan: a.stan } }, { d: { stan: b.stan } }, ile);
  a = a.p || a; b = b.p || b;
  const w = x => { const q = (x && x.warunki) || {}, o = {}; for (const [k, v] of Object.entries(q)) if (typeof v !== 'object' && k !== 'wersja') o[k] = v; else if (zywaGrupa(v)) for (const [m, n] of Object.entries(v)) if (typeof n !== 'object') o[m] = n; return o; };
  const x = w(a), y = w(b), l = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k]); if (!l.length) return '';
  const m = v => (typeof v === 'number' ? jazdaIle(v, '', 3) : v === undefined ? '–' : String(v)); return l.slice(0, ile).map(k => lstr(k, 34) + ' ' + m(x[k]) + ' (' + m(y[k]) + ')').join(' · ') + (l.length > ile ? ' · +' + (l.length - ile) : '');
}
/* </przejazd> */
setInterval(jazdaCicho, JAZDA_PYTAM_MS);
document.addEventListener('visibilitychange', () => { if (document.hidden) jazdaDoDomu(true); }); addEventListener('pagehide', () => jazdaDoDomu(true)); // before the state goes home for the last time (55-feedback.js)

const jazdaMin = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
/* a car that drives by itself says so on its own picture, and a click there gives him the wheel (his recording, 24 Dec: 38 seconds of the same crash every eight, and only the strip under the game knew it was a repeat) */
function jazdaZnak(id) {
  const rt = RT.get(id), r = rt && (rt.body.querySelector('.jk-ramka') || rt.body.querySelector('.jk-live')), J = jazdaTu(id); if (!r) return; let z = r.querySelector('.jz-znak'); if (!J || phone) { z?.remove(); return; }
  if (!z) { z = h('button', { class: 'jz-znak', type: 'button', onclick: () => { jazdaStop(id); focusGame(id); } }); r.append(z); }
  fill(z, icon('powtorz', 13), h('b', { text: J.kolko ? t('Powtórka w kółko') : t('Powtórka') }), h('span', { text: t('kliknij, a prowadzisz Ty') }));
}
function jazdaRysuj(J) { for (const x of J.ids) { if (RT.get(x)) { updateHead(x); jazdaZnak(x); } const b = bokOkna(x); if (b && RT.get(b.id)) updateHead(b.id); } }
/* in the head of the game one button; in its panel, where his other hand is, a row with words */
const jazdaCtx = c => (czyjBok(c.id) ? [] : jazdaGuziki(c.id).slice(0, 1));
function jazdaPasek(id) {
  const l = jazdaGuziki(id, true); if (!l.length) return null; const e = LIVE.get(id), q = e && e.przebiegi && e.przebiegi[0];
  return [...l, h('span', { class: 'bok-jz-w' + (q && q.w !== jazdaWersja(e) ? ' stare' : ''), text: q ? jazdaKrotko(q.p) : '', title: q ? jazdaSlowa(q.p) : '' })];
}
/* on a phone the menu is the only door to it: the buttons would take the game its room, and there is no Shift+R */
const jazdaWMenu = id => (!jazdaOkna(id).includes(id) ? [] : [{ sep: true }, { label: jazdaTu(id) ? t('Zatrzymaj') : t('Powtórz przejazd'), hint: phone || jazdaTu(id) ? '' : 'Shift+R', icon: jazdaTu(id) ? 'stop' : 'powtorz', act: () => { if (jazdaTu(id)) jazdaStop(id); else jazdaPowtorz(id, { kolko: !!prefs.jazdaKolko }); } },
  { label: t('Gotowe przejazdy…'), icon: 'play', act: () => jazdaMenu(id, RT.get(id).head) }]);
function jazdaGuziki(id, slowa = false) {
  if (phone || !jazdaOkna(id).includes(id)) return []; const J = jazdaTu(id), ile = jazdaOkna(id).length;
  const tytul = J ? t('Zatrzymaj i oddaj mi prowadzenie (albo naciśnij W, S, A, D)') : (ile > 1 ? t('Ten sam przejazd od startu w {0} oknach naraz, z obecnymi wartościami (Shift+R)', ile) : t('To, co przejechałeś od startu, jeszcze raz, z obecnymi wartościami (Shift+R)')) + ' ' + t('Prawy przycisk: gotowe przejazdy.');
  const czas = h('span', { class: 'ok-opis', text: J ? jazdaMin((Date.now() - J.od) / 1000) : t('Powtórz') }); if (J) czas.dataset.jazda = J.nr;
  const menu = ev => { ev.preventDefault(); ev.stopPropagation(); jazdaMenu(id, ev.currentTarget); };
  return [h('button', { class: 'jk-tb ok-narz ok-jz ok-pow' + (J ? ' on' : ''), type: 'button', title: tytul, 'aria-label': J ? t('Zatrzymaj') : t('Powtórz przejazd'), onclick: () => { if (J) jazdaStop(id); else jazdaPowtorz(id, { kolko: !!prefs.jazdaKolko }); focusGame(id); }, oncontextmenu: menu }, icon(J ? 'stop' : 'powtorz', 13), czas),
    h('button', { class: 'jk-tb ok-narz ok-jz' + ((J ? J.kolko : prefs.jazdaKolko) ? ' on' : ''), type: 'button', 'aria-pressed': String(!!(J ? J.kolko : prefs.jazdaKolko)), title: t('W kółko: przejazd zaczyna się od nowa, a Ty ciągniesz suwaki i patrzysz'), 'aria-label': t('W kółko'),
      onclick: () => { const on = !(J ? J.kolko : prefs.jazdaKolko); prefs.jazdaKolko = on; savePrefs(); if (J) { J.kolko = on; jazdaRysuj(J); } else if (on) jazdaPowtorz(id, { kolko: true }); else jazdaRysuj({ ids: [id] }); focusGame(id); }, oncontextmenu: menu }, icon('kolko', 13), slowa ? h('span', { class: 'ok-opis', text: t('W kółko') }) : null),
    slowa ? h('button', { class: 'jk-tb ok-narz ok-jz', type: 'button', title: t('Gotowe przejazdy…'), 'aria-label': t('Gotowe przejazdy…'), onclick: ev => { ev.stopPropagation(); jazdaMenu(id, ev.currentTarget); } }, icon('chev', 12)) : null].filter(Boolean);
}
function jazdaMenu(id, kotwica) {
  const e = LIVE.get(jazdaOkna(id)[0]) || {}, moja = jazdaOstatnia(e), o = { kolko: !!prefs.jazdaKolko }, zostaje = moja && miejsceJa === true && !jazdaPaczka(e, moja);
  openMenu(kotwica, [{ head: t('Przejazd') }, { label: t('Mój ostatni'), desc: zostaje ? t('zostaje w tej przeglądarce: jest za długi, żeby iść za Tobą') : null, hint: moja ? jazdaMin(jazdaDlugosc(moja)) : '', icon: 'powtorz', act: () => jazdaPowtorz(id, o) },
    ...jazdaInne(e).map(x => ({ label: x.u === 'tel' ? t('Przejazd z telefonu') : t('Przejazd z komputera'), desc: ago(Math.round(x.t / 1000)), hint: jazdaMin(jazdaDlugosc(x.p)), icon: x.u === 'tel' ? 'phone' : 'powtorz', act: () => { jazdaGraj(id, x.p, o); focusGame(id); } })), { sep: true },
    ...jazdaGotowe(id).map(p => ({ label: t(p.nazwa), hint: jazdaMin(jazdaDlugosc(p)), icon: 'play', act: () => { jazdaGraj(id, p, o); focusGame(id); } }))]);
}
setInterval(() => { if (document.hidden) return; for (const J of JAZDY.values()) for (const el of document.querySelectorAll('[data-jazda="' + J.nr + '"]')) el.textContent = jazdaMin(Math.min(J.dlugo, (Date.now() - J.od) / 1000)); }, 250);

/* ---------- the runs drawn one on another ----------
   At the top of „Sygnały”: every window under this hand has a line, his own window the bright one, the window the panel compares with the blue one, as in the
   sliders; alone, a window is drawn against its own laps before. A line starts where the program starts, so the second in which one car leaves the other is
   the same second on both. */
const JAZDA_BARWY = ['var(--ink)', 'light-dark(#1f63c9, ' + ZYWA_BARWY[0] + ')', 'light-dark(#0f8f6f, ' + ZYWA_BARWY[1] + ')', 'light-dark(#b8418f, ' + ZYWA_BARWY[2] + ')'];
function jazdaLinie(e) {
  const naj = e.przebiegi && e.przebiegi[0], grupa = jazdaOkna(e.id).filter(x => x !== e.id).map(x => [LIVE.get(x), zywaObokNr(e.id, x)]).sort((a, b) => a[1] - b[1]);
  const l = naj ? [{ nazwa: winTitle(e.id), p: naj.p, q: naj, stare: naj.w !== jazdaWersja(e), b: 0 }] : [];
  for (const [x, nr] of grupa) { const q = x.przebiegi && x.przebiegi[0]; if (q) l.push({ nazwa: winTitle(x.id), p: q.p, q, stare: q.w !== jazdaWersja(x), b: 1 + nr }); }
  if (l.length === 1) for (const [i, q] of arr(e.przebiegi).slice(1, 4).entries()) l.push({ nazwa: i ? t('{0} przejazdy temu', i + 1) : t('poprzednio'), p: q.p, q, b: 1 + i, dawny: true });
  return l;
}
/* round numbers for the grid (1, 2 or 5 times a power of ten), and what a run showed at one moment, between two samples */
const jazdaKroki = (lo, hi, ile) => { const z = (hi - lo) / ile, p = 10 ** Math.floor(Math.log10(z)), k = (z <= p ? 1 : z <= 2 * p ? 2 : z <= 5 * p ? 5 : 10) * p, l = []; for (let i = Math.ceil(lo / k - 1e-9); i * k <= hi + k * 1e-6 && l.length < 12; i++) l.push(+(i * k).toPrecision(12)); return l; };
const jazdaWChwili = (q, t0) => { if (!q.length || t0 < q[0][0] || t0 > q.at(-1)[0]) return null; let a = 0, b = q.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q[m][0] <= t0) a = m; else b = m; } return q[b][0] > q[a][0] ? q[a][1] + (q[b][1] - q[a][1]) * Math.min(1, (t0 - q[a][0]) / (q[b][0] - q[a][0])) : q[a][1]; };
function jazdaRysunek(e, st, zmien) {
  const l = jazdaLinie(e); if (!l.length) return null; const serie = jazdaSerie(l[0].p).filter(s => s.k !== 't' && l.every(x => jazdaSerie(x.p).some(q => q.k === s.k && q.j === s.j))); if (!serie.length) return null;
  const s = serie.find(x => x.k === st.seria) || serie[0], pt = l.map(x => jazdaPunkty(x.p, s.k)), W = 320, H = 96, wsz = pt.flat(); let tm = 1, lo = Infinity, hi = -Infinity; for (const x of wsz) { if (x[0] > tm) tm = x[0]; if (x[1] < lo) lo = x[1]; if (x[1] > hi) hi = x[1]; }
  if (!Number.isFinite(lo)) return null; if (lo >= 0 && lo < hi / 2) lo = 0; if (hi - lo < 1e-9) hi = lo + 1; const X = v => v / tm * W, Y = v => 4 + (1 - (v - lo) / (hi - lo)) * (H - 8);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), dod = (n, a) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); svg.append(x); return x; };
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', s.nazwa); svg.setAttribute('class', 'jz-wyk');
  const kr = jazdaKroki(lo, hi, 6), kt = jazdaKroki(0, tm, 6); for (const v of kr) dod('line', { x1: 0, x2: W, y1: Y(v), y2: Y(v), class: v === 0 ? 'jz-os' : 'jz-kr' }); for (const v of kt) if (v) dod('line', { x1: X(v), x2: X(v), y1: 0, y2: H, class: 'jz-kr' });
  pt.map((q, i) => [q, l[i]]).reverse().forEach(([q, x]) => { if (q.length) dod('polyline', { points: (q.length > 1600 ? q.filter((v, i) => i % Math.ceil(q.length / 1600) === 0) : q).map(v => X(v[0]).toFixed(1) + ',' + Y(v[1]).toFixed(1)).join(' '), fill: 'none', style: 'stroke:' + JAZDA_BARWY[x.b], class: 'jz-l' + (x.b ? '' : ' moja') + (x.dawny ? ' dawna' : ''), 'vector-effect': 'non-scaling-stroke' }); });
  const miejsc = l => (l.length > 1 && l[1] - l[0] < 1 ? (l[1] - l[0] < .1 ? 2 : 1) : 0), os = h('div', { class: 'jz-skala', 'aria-hidden': 'true' }, ...kr.map((v, i) => h('span', { class: 'y' + (Y(v) < 13 ? ' pod' : ''), style: 'top:' + (Y(v) / H * 100).toFixed(2) + '%', text: jazdaIle(v, i === kr.length - 1 ? s.j : '', miejsc(kr)) })),
    ...kt.map((v, i) => h('span', { class: 'x' + (i ? v / tm > .93 ? ' kon' : '' : ' pocz'), style: 'left:' + (v / tm * 100).toFixed(2) + '%', text: jazdaIle(v, i ? 's' : '', miejsc(kt)) })));
  const kursor = dod('line', { x1: 0, x2: 0, y1: 0, y2: H, class: 'jz-kur', visibility: 'hidden' }), chwila = h('span', { class: 'jz-ch', hidden: true });
  const naj = pt.map(q => (jazdaNaj(q) || [])[1]), best = Math.max(...naj.filter(Number.isFinite));
  const wart = l.map((x, i) => h('span', { class: 'jz-w' + (naj[i] === best && l.length > 1 ? ' naj' : ''), text: jazdaIle(naj[i], s.j, 1), title: t('Najwięcej w całym przejeździe. Najedź na wykres, a pokaże wartość z tej chwili.') }));
  const calosc = []; /* the metres of the whole ride: under the hand they would read as the metres of that moment (Fable, 24 Dec), so they step aside */ const wiersze = l.map((x, i) => { const r = i ? jazdaRoznice(x.q, l[0].q, 2, ZYWE.get(e.zywa)) : '', k = x.p.koniec || {}; return h('li', { class: (x.stare ? 'stare' : '') + (x.b ? '' : ' moja') }, h('i', { style: 'background:' + JAZDA_BARWY[x.b] }), h('b', { text: x.nazwa }),
    wart[i], Number.isFinite(k.odleglosc_m) ? calosc[calosc.push(h('span', { class: 'jz-w', text: jazdaIle(k.odleglosc_m, 'm', 1), title: t('Jak daleko od startu skończył cały przejazd') })) - 1] : null,
    x.p.przechyl_max_st >= 60 ? h('span', { class: 'jz-zle', text: t('przewróciło się po {0}', jazdaIle(x.p.t_przechyl_max, 's')) }) : null, r ? h('small', { text: r, title: t('Czym różniło się od pierwszego; w nawiasie wartość stamtąd') }) : null, x.stare ? h('small', { text: t('wartości są już inne') }) : null); });
  const wybor = h('button', { class: 'jk-tb jz-ser', type: 'button', title: t('Co rysować'), 'aria-haspopup': 'menu', onclick: ev => openMenu(ev.currentTarget, serie.map(x => ({ label: x.nazwa, hint: x.j, checked: x === s, act: () => zmien(x.k) }))) }, h('span', { text: s.nazwa }), icon('chev', 11));
  // the moment under his hand: the line stands there and every row says what its car did then
  const pole = h('div', { class: 'jz-pole' }, svg, os, chwila), pokaz = ev => { const r = svg.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / (r.width || 1))); kursor.setAttribute('x1', x * W); kursor.setAttribute('x2', x * W); kursor.setAttribute('visibility', 'visible'); for (const el of calosc) el.hidden = true; chwila.hidden = false; chwila.textContent = jazdaIle(x * tm, 's'); chwila.style.left = Math.min(92, Math.max(8, x * 100)) + '%'; wart.forEach((el, i) => { const v = jazdaWChwili(pt[i], x * tm); el.textContent = v === null ? '–' : jazdaIle(v, s.j, 1); el.classList.add('teraz'); }); };
  pole.addEventListener('pointermove', pokaz); pole.addEventListener('pointerdown', pokaz); pole.addEventListener('pointerleave', () => { kursor.setAttribute('visibility', 'hidden'); chwila.hidden = true; for (const el of calosc) el.hidden = false; wart.forEach((el, i) => { el.textContent = jazdaIle(naj[i], s.j, 1); el.classList.remove('teraz'); }); });
  return h('section', { class: 'jz' }, h('header', {}, h('b', { text: t('Przejazd') }), h('span', { text: (l[0].p.program || {}).nazwa || '' }), wybor), pole, h('ol', {}, wiersze));
}
