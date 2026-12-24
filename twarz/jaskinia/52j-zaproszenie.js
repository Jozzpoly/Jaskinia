/* ---------- somebody builds with him (23 Dec 2026, Opus Code) ----------
   Jozz, 26 Nov, on every window having its own blind copy of the world: „to tutaj się wydaje najgorsze tak naprawdę”; the same day he approved
   the steps by which a second human comes in, and this is the second of them, the common workshop: a friend and he on one world.
   He invites by name from the menu of the window and gets a link with a long word at its end (#z=…). Who opens it builds in this one work, and
   every step carries that name. No account and no password; he takes it back in the same menu. The word never goes to the server with the
   address (it stands after #), the room keeps only its mark (worker/pokoj.mjs), and this browser keeps the word for the next visit. */
/* <zywa-zaproszenie> */
const ZAPR_KLUCZ = 'jaskinia:zaproszenia';
function zywaZaproszenie(id, x) { // x: the word that came with a link; null: it is no longer good
  let m = {}; try { m = JSON.parse(localStorage.getItem(ZAPR_KLUCZ) || '{}') || {}; } catch { /* a broken record: as if there was none */ }
  if (x === undefined) return typeof m[id] === 'string' ? m[id] : null;
  delete m[id]; if (x) m[id] = x; const l = Object.keys(m); for (const k of l.slice(0, Math.max(0, l.length - 60))) delete m[k];
  try { localStorage.setItem(ZAPR_KLUCZ, JSON.stringify(m)); } catch { /* full or forbidden: it lasts as long as the page */ } return x;
}
const slowoZOgona = ogon => (/&z=([0-9a-z]{20,60})$/.exec(String(ogon || '')) || [])[1] || null;
/* what the room says of invitations, to him alone */
function zywaZaproszenia(p, d) {
  p.zaproszeni = d.lista || []; const c = p.zaprasza; p.zaprasza = null; if (d.powod) { jtoast(t(d.powod), null, 8000); return; }
  if (d.nowe) zywaDajLink(p, c, d.nowe); else if (c && c.lista) zywaListaZaproszen(c.lista, p);
}
function zywaZapros(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa); if (!p || !p.l || !p.l.gotowe) { jtoast(t('Zaprosisz, gdy wróci połączenie z domem.')); return; }
  promptPop(RT.get(id)?.head || document.body, t('Kogo zapraszasz do budowania? (imię)'), '', v => { if (!v) return; p.zaprasza = { okno: id }; p.l.zaproszenia('zapros', { nazwa: v }); });
}
async function zywaDajLink(p, c, nowe) {
  const a = adresOkna(c && L.wins[c.okno] ? c.okno : (zywaKto(p).find(x => x.zywa === p.klucz) || {}).id); if (!a || !a.id) return;
  const link = await kopiujLink(a, '#z=' + nowe.tajne, t('{0} zbuduje tu z Tobą. Link jest skopiowany, wyślij go. Kto go ma, ten buduje; odwołasz to w menu tego okna.', nowe.nazwa));
  if (link) logEv(t('zaproszenie: {0}', nowe.nazwa));
}
function zywaListaZaproszen(id, p) {
  const kiedy = x => new Date(x).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  openMenu(RT.get(id)?.head || document.body, [{ head: t('Kto może tu budować') }, ...p.zaproszeni.map(z => ({ label: t('Odwołaj: {0}', z.nazwa), desc: z.jest ? t('jest tu teraz') : z.byl ? t('ostatnio: {0}', kiedy(z.byl)) : t('zaproszenie z {0}, jeszcze nie otwarte', kiedy(z.kiedy)), icon: 'x', act: () => { p.zaprasza = null; p.l.zaproszenia('odwolaj', { id: z.id }); const jego = () => p.d.kroki.filter(k => k.kto === 'gość:' + z.nazwa); jtoast(t('{0} od teraz tylko patrzy. To, co razem zbudowaliście, zostaje.', z.nazwa), jego().length ? { label: t('Cofnij te kroki'), act: () => { let n = 0; for (const k of jego().reverse()) { const r = zywaCofnij(p, { nr: k.nr }); if (r && !r.spor) n++; } jtoast(t('Cofnięte kroki: {0}. Co ktoś już przebudował, zostało.', n)); } } : null, 9000); } }))]);
}
const zywaZaprosMenu = (id, p) => (!zywaMoja() || !p.l || !p.moge ? [] : [{ label: t('Zaproś kogoś do budowania…'), desc: t('dostaje link i buduje tu razem z Tobą, pod swoim imieniem'), icon: 'plus', act: () => zywaZapros(id) },
  (p.zaproszeni || []).length ? { label: t('Zaproszeni: {0}', p.zaproszeni.map(z => z.nazwa).join(', ')), desc: t('kto może tu budować i jak to odwołać'), icon: 'reset', act: () => { p.zaprasza = { lista: id }; p.l.zaproszenia('zaproszenia'); } } : null].filter(Boolean));
/* he who came with the word: said once, what he may do here; and said when it is taken back */
function zywaJakoZaproszony(p, d) {
  if (d.zaproszony) { if (!p.zaproszony) jtoast(t('Budujesz tu razem z innymi jako {0}. To, co postawisz, zostaje i wszyscy widzą to od razu.', d.zaproszony), null, 9000); }
  else if (p.zaproszony || (zywaZaproszenie(p.pokojId) && !d.pisze)) { zywaZaproszenie(p.pokojId, null); jtoast(t('To zaproszenie już nie działa. Dalej patrzysz na żywo, a budować możesz na swojej kopii.'), null, 9000); }
  p.zaproszony = d.zaproszony || null;
}
/* </zywa-zaproszenie> */
