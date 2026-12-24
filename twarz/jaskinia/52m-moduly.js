/* ===== Gra z modułów: nowy kawałek wchodzi w biegu =====
   Opus Code, 24 XII 2026, z worker/moduly.mjs. Jozz, 23 XII: „minimalne suwaki (…) zajebiście mi przypomniały desktopowy JV”: suwak rusza liczbę w czasie
   jazdy. Tu w czasie jazdy zmienia się sam wzór. Moduł, który mówi o sobie `export const zywy = true`, wchodzi w otwarte okno, a gra nie zaczyna od
   nowa: auto jedzie dalej, tylko zawieszenie liczy już inaczej.
   Okno mówi, z czego jest złożone. Gdy dom ma nowszą wersję, strona pyta go tylko o to, czego oknu brakuje, i podaje mu same zmienione moduły. Inna
   strona gry, nowy moduł albo taki, który nie jest żywy, idzie zwykłą drogą: „nowa wersja: wczytaj” albo podmiana obok (52d-okno-rzecz.js). Żywe wchodzą
   także wtedy, gdy reszta czeka: dwóch agentów pisało jedną grę (24 XII), jeden wysłał zwykły moduł i okno przestało dostawać żywe od obu, bez słowa.
   Świeżo otwarta gra, która przez jeden kawałek nie wstaje, bierze go w poprzedniej treści (e.bez): literówka jednej linii nie gasi gry każdemu, kto ją otworzy.
   Okno, w którym weszła tylko część, stoi między wersjami (modulyCzesc): gdy dom cofnie się do tej, którą ono podaje za swoją, nowe kawałki też wracają. */
const MODUL_ZAPIS = /^[0-9a-f]{64}$/, MODUL_NAZWA = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.js$/;
function modulyCzytaj(d) {
  const sa = {};
  if (d.sa && typeof d.sa === 'object') for (const [n, x] of Object.entries(d.sa).slice(0, 60)) if (MODUL_NAZWA.test(n) && x && MODUL_ZAPIS.test(x.z)) sa[n] = { z: x.z, zywy: x.zywy === true, e: Array.isArray(x.e) ? x.e.filter(k => typeof k === 'string').slice(0, 400) : null };
  return { sa, strona: lstr(d.strona, 20) };
}
function modulyTeSameNazwy(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  const sa = new Set(a), sb = new Set(b);
  return sa.size === sb.size && [...sa].every(k => sb.has(k));
}
/* słowa ramki o modułach: z czego jest złożona i jak poszła podmiana */
function modulyWiadomosc(e, d) {
  if (d.type === 'moduly') { e.moduly = modulyCzytaj(d); if (d.cala === true) { e.modulyCzesc = Array.isArray(d.bez) && d.bez.length > 0; if (!e.modulyCzesc) e.bez = null; } return; } // cala: the page has just loaded, so it is one whole version; bez: except for these parts
  if (d.type === 'moduly-padl') { modulyPadl(e, d); return; }
  const p = e.modulyPyt;
  if (p && p.id === d.id) { e.modulyPyt = null; p.ok({ ok: d.ok === true, blad: lstr(d.blad, 200) }); }
}
/* the game did not get up because of one part: the same version once more, with that part one change older. Four parts and five changes back at the most, then he sees what there is */
function modulyPadl(e, d) {
  const n = lstr(d.nazwa, 70), bylo = e.bez || {}, ile = (bylo[n] || 0) + 1; if (!MODUL_NAZWA.test(n) || e.newer === 'gone') return;
  const tekst = lstr(d.blad, 200); e.modulyBlad = { url: e.url, tekst, start: true }; logEv(t('{0}: kawałek nie wstał ({1})', liveName(e), tekst));
  if (ile > 5 || (!bylo[n] && Object.keys(bylo).length > 3)) { liveChanged(e); return; }
  e.bez = { ...bylo, [n]: ile }; e.navT = Date.now(); e.sceny = null; e.frame.src = ramkaGoscia(e.url) + '?bez=' + Object.entries(e.bez).map(([k, i]) => k + ':' + i).join(',');
}
/* a game nobody looks at draws no frames, so a slip in its new part would show only when somebody comes back to it (the second eyes, 24 Dec). Its living parts wait for that */
const modulyWidac = e => !document.hidden && e.vis !== false;
function modulyWidoczne() { let l = false; for (const e of LIVE.values()) if (e.modulyPotem && modulyWidac(e)) { e.modulyPotem = null; l = true; } if (l) settleGuests(); }
/* true: próba trwa, więc zwykła droga nowej wersji czeka; po niej settleGuests zapyta jeszcze raz */
function modulyProbuj(e, g) {
  if (!g || !e.moduly || g.zewn || (g.url === e.url && !e.modulyCzesc)) return false;
  if (e.modulyW && !(g.wersja > e.modulyW)) return true; // the list is older than what already went in here: a fresh one is on its way, and nothing older is offered
  if (e.modulyNie === g.url) return false;
  if (e.modulyPotem === g.url && !modulyWidac(e)) return true;
  if (!e.modulyLeci) e.modulyLeci = modulyPodmien(e, g).catch(() => false).then(ok => { e.modulyLeci = null; if (e.modulyPotem) { modulyWidoczne(); return; } if (!ok) e.modulyNie = g.url; if (LIVE.get(e.id) !== e) return; if (ok && e.url !== g.url) readGuests(true); else settleGuests(); }); // two lines wrote one after another: the house gave the newer one (a review, 24 Dec: asked again at once, it asked seventy times a second)
  return true;
}
async function modulyPodmien(e, g) {
  e.modulyPotem = null;
  const ma = e.moduly, r = await fetch('/api/srodowisko/moduly?okno=tak&rzecz=' + g.id + '&znam=' + Object.values(ma.sa).map(x => x.z.slice(0, 10)).join(','), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(o => (o.ok ? o.json() : null));
  if (LIVE.get(e.id) !== e || !r || !r.ok || !MODUL_ZAPIS.test(r.kod)) return false;
  const inne = Object.keys(r.sa).filter(n => !ma.sa[n] || ma.sa[n].z !== r.sa[n]), zywe = inne.filter(n => ma.sa[n] && ma.sa[n].zywy && r.nowe[n] && r.nowe[n].e && (!ma.sa[n].e || modulyTeSameNazwy(ma.sa[n].e, r.nowe[n].e)));
  const czeka = [...(r.strona !== ma.strona ? [t('strona gry')] : []), ...inne.filter(n => !zywe.includes(n)), ...Object.keys(ma.sa).filter(n => !r.sa[n])]; // these need the whole new version
  if (czeka.length && !zywe.length) return false;
  if (zywe.length && !modulyWidac(e) && !(e.okno && czeka.length)) { e.modulyPotem = g.url; return false; } // a window from the house takes a whole new version best when nobody looks
  let weszly = zywe, zle = '';
  if (zywe.length) {
    const podaj = l => new Promise(ok => { const id = uid('m-'); e.modulyPyt = { id, ok }; setTimeout(() => ok(null), 7500); liveTalk(e, { type: 'moduly-nowe', id, nowe: Object.fromEntries(l.map(n => [n, r.nowe[n]])) }); });
    let o = await podaj(zywe); zle = o && !o.ok ? o.blad : o ? '' : t('okno nie odpowiedziało'); if (LIVE.get(e.id) !== e) return false;
    if (zle) { // a slip of one hand must not hold back what the others wrote: each part has its own try
      weszly = []; if (o && zywe.length > 1) for (const n of zywe) { o = await podaj([n]); if (LIVE.get(e.id) !== e) return false; if (o && o.ok) weszly.push(n); else zle = (o && o.blad) || t('okno nie odpowiedziało'); }
      if (weszly.length < zywe.length) { e.modulyBlad = { url: g.url, tekst: zle, razem: !!czeka.length }; /* razem: with the rest waiting it may only need what waits, and comes in together with it */ logEv(t('{0}: nowa wersja nie weszła w biegu ({1}); działa poprzednia', liveName(e), zle)); }
    }
  }
  const url = new URL('/gosc/' + r.kod, location.href).href, st = L.wins[e.id]?.st, cala = !czeka.length && weszly.length === inne.length;
  if (cala) { e.odUrl ??= e.url; e.url = url; e.modulyW = r.wersja; e.newer = null; e.modulyBlad = null; e.bez = null; if (e.okno) { e.okno.czeka = null; e.okno.zla = null; oknoPas(e, null); } if (st && st.gosc && st.gosc.id === g.id) { st.url = url; persist(); } }
  if (weszly.length) {
    e.wBiegu = { t: Date.now(), czesc: !cala, tekst: weszly.map(n => n.replace(/\.js$/, '')).join(', ') + (g.url === url && g.kto ? ' · ' + wlZLoginu(g.kto) + (g.zmiana ? ': ' + g.zmiana.replace(/^[^:]*\.(?:js|html): /, '') : '') : '') };
    setTimeout(() => { if (LIVE.get(e.id) !== e) return; liveChanged(e); if (e.okno) updateHead(e.id); }, 12e3);
    logEv(t('{0}: weszło w biegu: {1}', liveName(e), e.wBiegu.tekst));
  }
  e.modulyCzesc = !cala && (weszly.length > 0 || !!e.modulyCzesc);
  e.modulyCzeka = cala ? null : { url: g.url, co: [...czeka, ...zywe.filter(n => !weszly.includes(n))].join(', ') };
  liveChanged(e); if (e.okno) updateHead(e.id);
  return cala;
}
/* a window from the house has no strip under it, so the sign stands in its head, beside the live mark */
function modulyGlowa(id) { const e = LIVE.get(id), z = e && e.okno && modulyZnak(e); return z ? [h('span', { class: 'ok-biegu', role: 'status', title: z.tytul, text: z.tekst })] : []; }
/* mały znak na pasku okna przez kilkanaście sekund: co przed chwilą weszło i czyje to; albo dlaczego nowa wersja nie ruszyła */
function modulyZnak(e) {
  if (e.bez && e.modulyCzesc && e.modulyBlad && e.modulyBlad.start) return { klasa: 'lv-gone', tytul: e.modulyBlad.tekst, tekst: t('nowy kawałek nie wstał, gra jedzie na poprzednim: {0}', e.modulyBlad.tekst) };
  if (e.modulyBlad && e.newer && e.newer.url === e.modulyBlad.url) return { klasa: 'lv-gone', tytul: e.modulyBlad.tekst, tekst: e.modulyBlad.razem ? t('w biegu nie weszło: {0}', e.modulyBlad.tekst) : t('nowa wersja ma błąd: {0}', e.modulyBlad.tekst) };
  return e.wBiegu && (!e.newer || e.wBiegu.czesc) && Date.now() - e.wBiegu.t < 11e3 ? { klasa: 'lv-biegu', tytul: t('Ten kawałek gry właśnie się zmienił, a gra jedzie dalej'), tekst: t('weszło: {0}', e.wBiegu.tekst) } : null;
}
