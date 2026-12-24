/* ===== Gra z modułów: nowy kawałek wchodzi w biegu =====
   Opus Code, 24 XII 2026, z worker/moduly.mjs. Jozz, 23 XII: „minimalne suwaki (…) zajebiście mi przypomniały desktopowy JV”: suwak rusza liczbę w czasie
   jazdy. Tu w czasie jazdy zmienia się sam wzór. Moduł, który mówi o sobie `export const zywy = true`, wchodzi w otwarte okno, a gra nie zaczyna od
   nowa: auto jedzie dalej, tylko zawieszenie liczy już inaczej.
   Okno mówi, z czego jest złożone. Gdy dom ma nowszą wersję, strona pyta go tylko o to, czego oknu brakuje, i podaje mu same zmienione moduły. Inna
   strona gry, nowy moduł albo taki, który nie jest żywy, idzie zwykłą drogą: „nowa wersja: wczytaj” albo podmiana obok (52d-okno-rzecz.js). */
const MODUL_ZAPIS = /^[0-9a-f]{64}$/, MODUL_NAZWA = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.js$/;
function modulyCzytaj(d) {
  const sa = {};
  if (d.sa && typeof d.sa === 'object') for (const [n, x] of Object.entries(d.sa).slice(0, 60)) if (MODUL_NAZWA.test(n) && x && MODUL_ZAPIS.test(x.z)) sa[n] = { z: x.z, zywy: x.zywy === true };
  return { sa, strona: lstr(d.strona, 20) };
}
/* słowa ramki o modułach: z czego jest złożona i jak poszła podmiana */
function modulyWiadomosc(e, d) {
  if (d.type === 'moduly') { e.moduly = modulyCzytaj(d); return; }
  const p = e.modulyPyt;
  if (p && p.id === d.id) { e.modulyPyt = null; p.ok({ ok: d.ok === true, blad: lstr(d.blad, 200) }); }
}
/* true: próba trwa, więc zwykła droga nowej wersji czeka; po niej settleGuests zapyta jeszcze raz */
function modulyProbuj(e, g) {
  if (!g || !e.moduly || g.zewn || g.url === e.url) return false;
  if (e.modulyW && !(g.wersja > e.modulyW)) return true; // the list is older than what already went in here: a fresh one is on its way, and nothing older is offered
  if (e.modulyNie === g.url) return false;
  if (!e.modulyLeci) e.modulyLeci = modulyPodmien(e, g).catch(() => false).then(ok => { e.modulyLeci = null; if (!ok) e.modulyNie = g.url; if (LIVE.get(e.id) !== e) return; if (ok && e.url !== g.url) readGuests(true); else settleGuests(); }); // two lines wrote one after another: the house gave the newer one (a review, 24 Dec: asked again at once, it asked seventy times a second)
  return true;
}
async function modulyPodmien(e, g) {
  const ma = e.moduly, r = await fetch('/api/srodowisko/moduly?okno=tak&rzecz=' + g.id + '&znam=' + Object.values(ma.sa).map(x => x.z.slice(0, 10)).join(','), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(o => (o.ok ? o.json() : null));
  if (LIVE.get(e.id) !== e || !r || !r.ok || !MODUL_ZAPIS.test(r.kod) || r.strona !== ma.strona) return false;
  const nazwy = Object.keys(r.sa), inne = nazwy.filter(n => !ma.sa[n] || ma.sa[n].z !== r.sa[n]);
  if (nazwy.length !== Object.keys(ma.sa).length || inne.some(n => !ma.sa[n] || !ma.sa[n].zywy || !r.nowe[n] || !r.nowe[n].e)) return false;
  if (inne.length) {
    const o = await new Promise(ok => { const id = uid('m-'); e.modulyPyt = { id, ok }; setTimeout(() => ok(null), 6000); liveTalk(e, { type: 'moduly-nowe', id, nowe: Object.fromEntries(inne.map(n => [n, r.nowe[n]])) }); });
    if (LIVE.get(e.id) !== e) return false;
    if (!o || !o.ok) { e.modulyBlad = { url: g.url, tekst: (o && o.blad) || t('okno nie odpowiedziało') }; logEv(t('{0}: nowa wersja nie weszła w biegu ({1}); działa poprzednia', liveName(e), e.modulyBlad.tekst)); liveChanged(e); return false; }
  }
  const url = new URL('/gosc/' + r.kod, location.href).href, st = L.wins[e.id]?.st;
  e.odUrl ??= e.url; e.url = url; e.modulyW = r.wersja; e.newer = null; e.modulyBlad = null; if (e.okno) { e.okno.czeka = null; e.okno.zla = null; oknoPas(e, null); } if (st && st.gosc && st.gosc.id === g.id) { st.url = url; persist(); }
  if (inne.length) {
    e.wBiegu = { t: Date.now(), tekst: inne.map(n => n.replace(/\.js$/, '')).join(', ') + (g.url === url && g.kto ? ' · ' + wlZLoginu(g.kto) : '') };
    setTimeout(() => { if (LIVE.get(e.id) !== e) return; liveChanged(e); if (e.okno) updateHead(e.id); }, 12e3);
    logEv(t('{0}: weszło w biegu: {1}', liveName(e), e.wBiegu.tekst));
  }
  liveChanged(e); if (e.okno) updateHead(e.id);
  return true;
}
/* a window from the house has no strip under it, so the sign stands in its head, beside the live mark */
function modulyGlowa(id) { const e = LIVE.get(id), z = e && e.okno && modulyZnak(e); return z ? [h('span', { class: 'ok-biegu', role: 'status', title: z.tytul, text: z.tekst })] : []; }
/* mały znak na pasku okna przez kilkanaście sekund: co przed chwilą weszło i czyje to; albo dlaczego nowa wersja nie ruszyła */
function modulyZnak(e) {
  if (e.modulyBlad && e.newer && e.newer.url === e.modulyBlad.url) return { klasa: 'lv-gone', tytul: e.modulyBlad.tekst, tekst: t('nowa wersja ma błąd: {0}', e.modulyBlad.tekst) };
  return e.wBiegu && !e.newer && Date.now() - e.wBiegu.t < 11e3 ? { klasa: 'lv-biegu', tytul: t('Ten kawałek gry właśnie się zmienił, a gra jedzie dalej'), tekst: t('weszło: {0}', e.wBiegu.tekst) } : null;
}
