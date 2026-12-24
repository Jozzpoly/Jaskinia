/* ---------- "Czeka na Ciebie" (10 Dec 2026, Opus Code; the conversation stream N2, layer W1, and agents at home, N3) ----------
   What waits for the owner's word, in one place, without searching (register rows 4, 54b, 185; his "100%" K1, K4):
   1. what agents propose: a proposal (propozycja/1) waits in the house until he accepts or rejects it; one move does
      either, a reason can go with a rejection, and the house checks everything (his rights, the thing's version, whether
      accepting would show something to more people than before);
   2. both directions of the conversation under his remarks: the agents' latest answers, and his remarks still waiting
      for one (55-feedback.js reads them; nothing is read twice).
   Second pass the same night, after a cheaper model compared the first one with his words (Commons, rundy/2026-12-10-
   tydzien-fable/sumienie/n2-w1-czeka-na-ciebie.md): he may leave a thing unanswered for weeks ("Nie teraz": it stops
   counting in the bar and waits apart, on every device, because it lives in the window's own state, which travels with
   his layouts); every proposal says in words what accepting changes, why it waits on him and what happens if he does
   nothing (the old list "Czeka na Ciebie" asked for both); areas have names, not ids; a remark and a proposal lead to the
   project they are about and to the layout of the moment; an empty list says honestly that agents still ask him in
   chat until the house has one kind of message (decision W0 in the Commons komunikator document, N2 chapter).
   The arithmetic is pure and lives in czeka-rachunki.mjs (checked in Node: worker/czeka-rachunki.test.mjs).
   It is a window kind like any other: any layout may hold it. Reading the waiting proposals costs about 6 rows of the
   account's shared daily pool (x-koszt at his address, 10 Dec); areas, when a proposal lies outside the main one, one
   more read per page (pola=, a few KB). Read when the face starts, when the tab comes back, after his own move and at
   most once a minute. */
ICONS.t_czeka = 'M2 9.5h3.4l1 1.8h3.2l1-1.8H14 M2 9.5 3.8 3.5h8.4L14 9.5v4H2z';
const CZ_SPIS = '/api/srodowisko/spis?rodzaj=propozycja/1&gdzie.stan=czeka&ile=50';
/* prośby agentów do niego (prosba/1), od 17 XII: dom miał ten rodzaj od początku, okno czytało tylko propozycje (Fable) */
const CZ_PROSBY = '/api/srodowisko/spis?rodzaj=prosba/1&gdzie.stan=czeka&ile=50';
const CZ_OBSZARY = '/api/srodowisko/spis?rodzaj=obszar/1&pola=id,tytul&ile=200';
const CZ_SWIEZE = 60e3;
const CZ = { t: 0, surowe: null, prosby: null, nieDoszlo: { prop: false, pros: false }, wait: null, rysuj: new Set(), btn: null, bledy: new Map(), mimo: new Set(), mod: null, obszary: null, obszaryWait: null, dzis: new Map(), szkice: new Map() };
const czBaza = () => new URL('./', (document.querySelector('script[src*="jaskinia.js"]') || {}).src || location.href).href;
const czRach = () => (CZ.mod ??= import(new URL('czeka-rachunki.mjs', czBaza()).href));
/* "Nie teraz" lives in the czeka windows' own state (st.pozniej: id -> when), so Ctrl+Z takes it back; the union over all
   his layouts counts. This browser also keeps the last union (KEY_CZ_POZ): with no czeka window left anywhere it is what
   counts, and a new czeka window starts from it. Before 17 XII closing the window threw the setting aside away and the bar
   counted the request again, though he has the right to ignore one for weeks (an attack on the facts, 17 XII) */
const KEY_CZ_POZ = 'jaskinia:czeka-pozniej';
const czPozniejZapisane = () => { try { const o = JSON.parse(lsGet(KEY_CZ_POZ) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
function czPozniej() {
  const s = new Map();
  let okna = 0;
  for (const sp of arr(store && store.spaces)) for (const w of Object.values(obj(sp.L && sp.L.wins))) if (w && w.type === 'czeka') { okna++; for (const [id, kiedy] of Object.entries(obj(w.st && w.st.pozniej))) s.set(id, kiedy); }
  if (!okna) return new Set(Object.keys(czPozniejZapisane()));
  const k = JSON.stringify(Object.fromEntries([...s].sort((a, b) => (a[0] < b[0] ? -1 : 1))));
  if (k !== (CZ.pozZapis ??= lsGet(KEY_CZ_POZ))) { lsSet(KEY_CZ_POZ, k); CZ.pozZapis = k; }
  return new Set(s.keys());
}
function czytajCzeka(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  if (CZ.wait) return CZ.wait;
  if (!force && CZ.surowe && Date.now() - CZ.t < CZ_SWIEZE) return Promise.resolve(CZ.surowe);
  const czytaj = adres => fetch(new URL(adres, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  CZ.wait = Promise.all([czRach(), czytaj(CZ_SPIS), czytaj(CZ_PROSBY)])
    .then(([m, d, pr]) => {
      if (d && Array.isArray(d.rzeczy)) { CZ.surowe = d.rzeczy.map(m.propozycjaZ).filter(Boolean).sort((a, b) => b.kiedy - a.kiedy); CZ.t = Date.now(); }
      // pilne najpierw, potem od najnowszej; prośba, której dom nie oddał, zostaje z poprzedniego odczytu
      if (pr && Array.isArray(pr.rzeczy)) CZ.prosby = pr.rzeczy.map(m.prosbaZ).filter(Boolean).sort((a, b) => (b.pilne - a.pilne) || (b.kiedy - a.kiedy));
      // odczyt, który nie doszedł, mówi o sobie zdaniem, zamiast udawać pustą listę (druga linia 17 XII)
      CZ.nieDoszlo = { prop: !(d && Array.isArray(d.rzeczy)), pros: !(pr && Array.isArray(pr.rzeczy)) };
      if (CZ.surowe && CZ.surowe.some(p => p.obszar != null)) czytajObszary();
      return CZ.surowe;
    })
    .catch(() => CZ.surowe)
    .finally(() => { CZ.wait = null; czekaPokaz(); });
  return CZ.wait;
}
/* the names of areas, once per page and only when a proposal lies outside the main area */
function czytajObszary() {
  if (CZ.obszary || CZ.obszaryWait) return;
  CZ.obszaryWait = fetch(new URL(CZ_OBSZARY, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (d && Array.isArray(d.rzeczy)) CZ.obszary = Object.fromEntries(d.rzeczy.filter(x => x && typeof x.id === 'string').map(x => [x.id, { nazwa: lstr(x.tytul || (x.cechy && x.cechy.nazwa), 60) }])); })
    .catch(() => {})
    .finally(() => { CZ.obszaryWait = null; czekaPokaz(); });
}
/* today's state of the thing a proposal changes, read once when he unfolds it (17 Dec 2026, Opus Code: the diff against
   today, not against the moment the agent proposed; czeka-rachunki.mjs roznica). One read of one thing, a few rows. */
function czytajDzis(id) {
  if (CZ.dzis.has(id)) return;
  CZ.dzis.set(id, { wait: true });
  fetch(new URL('/api/srodowisko/rzecz?historia=1&id=' + encodeURIComponent(id), location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => { CZ.dzis.set(id, d && d.rzecz ? { rz: { wersja: d.rzecz.wersja, cechy: d.rzecz.cechy, odlozone: d.rzecz.odlozone === true } } : { blad: true }); })
    .catch(() => CZ.dzis.set(id, { blad: true }))
    .finally(() => czekaPokaz());
}
/* the count in the bar is for him only and leaves out what he set aside: nothing waits on a guest */
function czekaPokaz() {
  const pozniej = czPozniej();
  const n = miejsceJa ? [...(CZ.surowe || []), ...(CZ.prosby || [])].filter(p => !pozniej.has(p.id)).length : 0;
  if (CZ.btn) {
    CZ.btn.hidden = !n;
    CZ.btn.querySelector('.cz-ile').textContent = String(n);
    CZ.btn.title = t('{0} na Twoje słowo: otwórz „Czeka na Ciebie”', tn(n, 'rzecz czeka', 'rzeczy czekają', 'rzeczy czeka'));
    CZ.btn.setAttribute('aria-label', CZ.btn.title);
  }
  for (const f of CZ.rysuj) { try { f(); } catch (e) { console.error(e); } }
}
/* the button in the bar (50-shell.js puts it next to the flag); hidden while nothing waits */
function czekaGuzik() {
  CZ.btn = h('button', { class: 'jk-cz-b', type: 'button', hidden: true, onclick: () => openWinOfType('czeka', { w: 0.5, h: 0.72 }) }, icon('t_czeka', 15), h('span', { class: 'cz-ile', text: '0' }));
  return CZ.btn;
}
/* boot (50-shell.js) calls this once the door said whose browser it is */
function czekaStart() {
  czytajCzeka(true);
  addEventListener('visibilitychange', () => { if (!document.hidden) czytajCzeka(); });
  setInterval(() => { if (!document.hidden) czytajCzeka(); }, 5 * CZ_SWIEZE); // a tab left open still learns of a new proposal
  document.addEventListener('jk:stan', () => czekaPokaz()); // "Nie teraz" set on another device came in with his layouts
}
/* the owner's move on a proposal: the house's own move (POST /api/srodowisko/ruch), as on the host page */
function czekaRuch(p, co, extra = {}) {
  const op = 'jk-cz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ op, co, propozycja: p.id, ...extra }), signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})) }))
    .catch(e => ({ status: 0, odp: { blad: String(e && e.message || e) } }));
}
function czekaRozstrzygnij(m, p, co, anchor, extra = {}) {
  CZ.bledy.delete(p.id);
  return czekaRuch(p, co, extra).then(({ status, odp }) => {
    if (status >= 200 && status < 300 && odp.ok !== false) {
      const przyjeta = co === 'przyjmij';
      CZ.szkice.delete('powod:' + p.id);
      logEv(przyjeta ? t('propozycja przyjęta: {0}', czKto(p.od)) : t('propozycja odrzucona: {0}', czKto(p.od)));
      jtoast(przyjeta ? t('Przyjęte: {0} od {1}. Leży teraz w domu.', m.coChce(p), czKto(p.od)) : t('Odrzucone: propozycja od {0}. Zostaje w historii domu z Twoim powodem.', czKto(p.od)), null, 9000);
      CZ.mimo.delete(p.id);
      return czytajCzeka(true);
    }
    // the house wants a conscious publication: say what it said, and ask once
    if (status === 409 && odp.publikacja) {
      askPop(anchor, { title: t('To jest publikacja'), text: String(odp.blad || ''), ok: t('Przyjmij i pokaż'), okClass: 'warn' }, () => czekaRozstrzygnij(m, p, co, anchor, { ...extra, publikuj: true }));
      return null;
    }
    // what the proposal switches on changed since it was made: the second click accepts today's version knowingly
    if (status === 409 && Array.isArray(odp.zmienione)) CZ.mimo.add(p.id);
    CZ.bledy.set(p.id, status === 401 || status === 403 ? t('Rozstrzyga właściciel: wejdź swoim linkiem albo odciskiem.') + (odp.blad ? ' (' + odp.blad + ')' : '')
      : status === 0 || status >= 500 ? t('Dom nie odpowiedział ({0}); spróbuj za chwilę.', odp.blad || status)
        : String(odp.blad || t('Dom odmówił ({0}).', status)));
    logEv(t('propozycja: dom odmówił ({0})', status));
    czekaPokaz();
    return null;
  });
}
function czekaPowodPop(m, p, anchor) {
  let close = null;
  const inp = h('textarea', { class: 'jk-in', rows: 3, maxlength: 2000, 'aria-label': t('Dlaczego nie'), placeholder: t('Dlaczego nie (zostanie przy propozycji, agent to przeczyta)') });
  czSzkic('powod:' + p.id, inp);
  const ok = () => { const w = inp.value.trim(); close(); czekaRozstrzygnij(m, p, 'odrzuc', anchor, w ? { powod: w } : {}); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  close = showPopover(h('div', { class: 'jk-menu jk-confirm jk-uwaga', role: 'dialog', 'aria-label': t('Odrzuć z powodem') },
    h('h3', { text: t('Odrzuć z powodem') }), h('p', { class: 'uw-ctx', text: m.coChce(p) }), inp,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: t('Odrzuć'), onclick: ok }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }),
      h('small', { class: 'uw-hint', text: phone ? '' : 'Ctrl+Enter' }))), anchor);
  inp.focus();
}
/* what is unfolded lives in the window's own state too: the window draws itself again on every save of his state, and a
   fresh <details> would fold back under his hand */
const czOtwarte = (c, k) => !!obj(c.win.st.otwarte)[k];
function czOtworz(c, k, on) {
  if (czOtwarte(c, k) === !!on) return;
  const o = { ...obj(c.win.st.otwarte) };
  if (on) o[k] = 1; else delete o[k];
  c.win.st.otwarte = o;
  c.save();
}
/* the project a house id stands for (the face knows repo/1 ids by name: estate.zrodla.repo_id) */
function czProjekt(id) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const name = Object.keys(ids).find(n => ids[n] === id);
  return name && R[name] ? R[name] : null;
}
const czProjektPoNazwie = n => (n ? Object.values(R).find(r => r.short === n || r.name === n) || null : null);
/* what "Przyjmij" changes in the thing as it lies in the house today, field by field; read when he unfolds the proposal */
function czRoznica(m, p, otwarta) {
  if (!p.rzecz || p.co !== 'poloz' || typeof m.roznica !== 'function') return null;
  const s = CZ.dzis.get(p.rzecz);
  if (otwarta && !s) czytajDzis(p.rzecz);
  const linie = s && s.rz ? m.roznicaSlowami(m.roznica(p, s.rz)) : [s && s.blad ? t('Dzisiejszego stanu nie dało się przeczytać.') : t('Czytam, jak ta rzecz wygląda dziś…')];
  return h('div', { class: 'cz-roznica' }, h('b', { text: t('Co zmieni wobec dzisiejszego stanu') }), h('ul', null, linie.map(x => h('li', { text: x }))));
}
function czekaWiersz(m, p, c, odlozona) {
  const ja = !!miejsceJa, blad = CZ.bledy.get(p.id), d = m.dane(p);
  const kiedy = p.kiedy ? ago(Math.round(p.kiedy / 1000)) : '';
  const obsz = CZ.obszary || {};
  const proj = czProjekt(p.rzecz) || arr(p.cechy.dotyczy).map(czProjekt).find(Boolean) || null;
  // "Nie teraz" goes into this window; "Wróć do listy" takes it out of every czeka window (the bar counts their union, so
  // taking it out of one would leave it set aside: found by hand on the local scene, two windows, 10 Dec)
  const odloz = () => { c.win.st.pozniej = { ...obj(c.win.st.pozniej), [p.id]: Date.now() }; c.save(); czekaPokaz(); };
  const przywroc = () => {
    for (const sp of arr(store.spaces)) for (const w of Object.values(obj(sp.L && sp.L.wins))) if (w && w.type === 'czeka' && w.st && w.st.pozniej && p.id in w.st.pozniej) { const o = { ...w.st.pozniej }; delete o[p.id]; w.st.pozniej = o; }
    c.save(); czekaPokaz();
  };
  return h('li', { class: 'cz-p' + (odlozona ? ' cz-odl' : '') },
    h('div', { class: 'sl-main' },
      h('b', { class: 'cz-co', title: p.od, text: t('{0} proponuje {1}', czKto(p.od), m.coChce(p)) }),
      h('small', { text: [m.gdzie(p, obsz), kiedy, p.powod ? t('powód agenta: {0}', p.powod) : ''].filter(Boolean).join(' · ') }),
      h('p', { class: 'uw-ans cz-zmieni', text: m.coZmieni(p, obsz) }),
      odlozona ? null : h('p', { class: 'uw-ans cz-czemu', text: m.czemuTy(p, obsz, miejsceJa === true) + ' ' + m.coJesliNic(p) }),
      h('details', { class: 'cz-tresc', open: czOtwarte(c, p.id), ontoggle: e => czOtworz(c, p.id, e.currentTarget.open) }, h('summary', { text: p.rodzaj === 'slowo/1' ? t('Całe słowo') : t('Dane propozycji') }),
        czRoznica(m, p, czOtwarte(c, p.id)),
        h('pre', { text: d.tekst }), d.uciete ? h('small', { text: t('(ucięte: pokazane {0} z {1} znaków; całość w domu)', d.tekst.length, d.znakow) }) : null),
      blad ? h('p', { class: 'uw-ans cz-blad', text: blad }) : null,
      h('span', { class: 'cz-linki' },
        proj ? h('button', { class: 'jk-tb', type: 'button', text: t('Pokaż projekt {0}', proj.short || proj.name), onclick: () => c.select(proj.name) }) : null,
        h('a', { class: 'cz-dom', href: linkPelny('/rzecz/' + p.id), text: t('pokaż w domu') }))),
    ja ? h('div', { class: 'sl-acts cz-acts' },
      h('button', { class: 'btn', type: 'button', text: CZ.mimo.has(p.id) ? t('Przyjmij w dzisiejszej wersji') : t('Przyjmij'), 'aria-label': t('Przyjmij: {0}', m.coChce(p)),
        onclick: e => czekaRozstrzygnij(m, p, 'przyjmij', e.currentTarget, CZ.mimo.has(p.id) ? { mimo_zmian: true } : {}) }),
      h('button', { class: 'btn ghost', type: 'button', text: t('Odrzuć'), 'aria-label': t('Odrzuć: {0}', m.coChce(p)), onclick: e => czekaRozstrzygnij(m, p, 'odrzuc', e.currentTarget) }),
      h('button', { class: 'btn ghost', type: 'button', text: t('z powodem'), 'aria-label': t('Odrzuć z powodem: {0}', m.coChce(p)), onclick: e => czekaPowodPop(m, p, e.currentTarget) }),
      odlozona
        ? h('button', { class: 'btn ghost', type: 'button', text: t('Wróć do listy'), title: t('Znów liczy się w pasku'), onclick: przywroc })
        : h('button', { class: 'btn ghost', type: 'button', text: t('Nie teraz'), title: t('Odkłada bez odpowiedzi: przestaje liczyć się w pasku, na każdym urządzeniu; wraca jednym kliknięciem'), onclick: odloz }))
      : null);
}
/* who asks or proposes, under the name the Conversation gives him (55f-wolanie.js, wlZLoginu: agent-claude is „Claude”,
   agent-gemini-neon-rodzynek is „Neon”); a signature with spaces (a proposal signed in a file) stays as it is. The atak
   faktów, 17 XII: the window said „prosi agent-claude”, the login, not a name */
const czKto = (od) => (typeof wlZLoginu === 'function' && /^[a-z0-9-]+$/.test(String(od || '')) ? wlZLoginu(od) : od);
/* a request (prosba/1): what an agent asks of him, with the same four sentences the old file czeka.json had since 15 XI
   (why you, if nothing, how, where to look). "Załatwione" is his move on the same thing: a patch (zmiany, since 17 XII)
   carrying only state zalatwiona and his answer if he wrote one, checked against the version he saw; "Nie teraz" is the
   same setting aside as for proposals. 17 XII 2026, Opus czatu, on Fable's word. */
const czekaLatka = (p, wersja, zmiany) => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
  body: JSON.stringify({ op: 'jk-czp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rzecz: p.id, rodzaj: 'prosba/1', wersja: wersja != null ? wersja : 'dowolna', zmiany }), signal: AbortSignal.timeout(12000) })
  .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})) }))
  .catch(e => ({ status: 0, odp: { blad: String(e && e.message || e) } }));
/* taken back (24 Dec): the request waits again and his sentence is back in the box; the house keeps both moves in its history */
const czekaOddaj = (p, wersja, odpowiedz) => { if (odpowiedz) CZ.szkice.set('odp:' + p.id, odpowiedz);
  return czekaLatka(p, wersja, { stan: 'czeka', ...(odpowiedz ? { odpowiedz: null } : {}) }).then(({ status, odp }) => { jtoast(status >= 200 && status < 300 && odp.ok !== false ? t('Prośba znów czeka.') + (odpowiedz ? ' ' + t('Twoja odpowiedź czeka w „Odpowiedz”, nic nie zginęło.') : '') : t('Nie dało się cofnąć: {0}', odp.blad || status)); return czytajCzeka(true); }); };
function czekaZalatw(m, p, anchor, odpowiedz = '') {
  CZ.bledy.delete(p.id);
  return czekaLatka(p, p.wersja, m.zalatwiona(p, odpowiedz))
    .then(({ status, odp }) => {
      if (status >= 200 && status < 300 && odp.ok !== false) {
        CZ.szkice.delete('odp:' + p.id); // the answer is in the house: only now its draft may go (Krzemień, Muse, 17 Dec)
        logEv(t('prośba załatwiona: {0}', czKto(p.od)));
        jtoast(odpowiedz ? t('Załatwione. {0} przeczyta Twoją odpowiedź w domu.', czKto(p.od)) : t('Załatwione: prośba od {0} schodzi z listy.', czKto(p.od)), { label: t('Cofnij'), act: () => czekaOddaj(p, odp.wersja, odpowiedz) }, 9000);
        return czytajCzeka(true);
      }
      CZ.bledy.set(p.id, status === 401 || status === 403 ? t('Załatwia właściciel: wejdź swoim linkiem albo odciskiem.') + (odp.blad ? ' (' + odp.blad + ')' : '')
        : status === 409 ? t('Ktoś zmienił tę prośbę przed chwilą; lista się odświeżyła, spróbuj jeszcze raz.')
          : status === 0 || status >= 500 ? t('Dom nie odpowiedział ({0}); spróbuj za chwilę.', odp.blad || status)
            : String(odp.blad || t('Dom odmówił ({0}).', status)));
      if (odpowiedz) CZ.bledy.set(p.id, CZ.bledy.get(p.id) + ' ' + t('Twoja odpowiedź czeka w „Odpowiedz”, nic nie zginęło.'));
      if (status === 409) czytajCzeka(true); else czekaPokaz();
      return null;
    });
}
/* What he writes in a box that goes to the house lives as a draft until the house says it took it (Krzemień and Muse,
   17 Dec 2026): the box closes before the answer, so a 409 or a dead network used to take his words with it. The draft
   lives in this tab; it fills the box again when he reopens it, and goes only after a confirmed write. */
const czSzkic = (k, inp) => { inp.value = CZ.szkice.get(k) || ''; inp.addEventListener('input', () => { if (inp.value) CZ.szkice.set(k, inp.value); else CZ.szkice.delete(k); }); };
function czekaOdpowiedzPop(m, p, anchor) {
  let close = null;
  const inp = h('textarea', { class: 'jk-in', rows: 3, maxlength: 2000, 'aria-label': t('Twoja odpowiedź'), placeholder: t('Twoja odpowiedź (zostanie przy prośbie, agent ją przeczyta)') });
  czSzkic('odp:' + p.id, inp);
  // Enter sends, as in the Conversation, and an empty box sends nothing; the one button used to say „Załatwione” (Fable's hand, 24 Dec)
  const ok = () => { const w = inp.value.trim(); if (!w) { inp.focus(); return; } close(); czekaZalatw(m, p, anchor, w); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  close = showPopover(h('div', { class: 'jk-menu jk-confirm jk-uwaga', role: 'dialog', 'aria-label': t('Odpowiedz: {0}', p.tresc) },
    h('h3', { text: t('Odpowiedz') }), h('p', { class: 'uw-ctx', text: p.tresc }), rzPole(inp, { wyslij: ok, tytul: t('Wyślij odpowiedź'), najwyzej: () => innerHeight * 0.4 }), // the same field as in the conversation (55c-rozmowa.js)
    h('div', { class: 'jk-row' }, h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }),
      h('small', { class: 'uw-hint', text: t('{0} ją przeczyta, a prośba zejdzie z listy.', czKto(p.od)) + (phone ? '' : ' ' + t('Enter wysyła, Shift+Enter nowy wiersz.')) }))), anchor);
  inp.focus();
}
function czekaProsba(m, p, c, odlozona) {
  const ja = !!miejsceJa, blad = CZ.bledy.get(p.id);
  const kiedy = p.kiedy ? ago(Math.round(p.kiedy / 1000)) : '';
  const proj = p.dotyczy.map(czProjekt).find(Boolean) || null;
  const odloz = () => { c.win.st.pozniej = { ...obj(c.win.st.pozniej), [p.id]: Date.now() }; c.save(); czekaPokaz(); };
  const przywroc = () => {
    for (const sp of arr(store.spaces)) for (const w of Object.values(obj(sp.L && sp.L.wins))) if (w && w.type === 'czeka' && w.st && w.st.pozniej && p.id in w.st.pozniej) { const o = { ...w.st.pozniej }; delete o[p.id]; w.st.pozniej = o; }
    c.save(); czekaPokaz();
  };
  // a path in this house opens in a new tab, so his layout stays where it is; the face's own address opens here
  const tutaj = p.adres && /^\/jaskinia\//.test(p.adres);
  const obcy = p.adres ? m.hostObcy(p.adres, location.href) : '';
  const zdanie = (etykieta, tekst) => (tekst ? h('p', { class: 'uw-ans cz-zd' }, h('b', { text: t(etykieta) + ' ' }), tekst) : null);
  return h('li', { class: 'cz-p cz-prosba' + (odlozona ? ' cz-odl' : '') + (p.pilne ? ' cz-pilne' : '') },
    h('div', { class: 'sl-main' },
      h('b', { class: 'cz-co', text: p.tresc }),
      h('small', { title: p.od, text: [t('prosi {0}', czKto(p.od)), kiedy, p.pilne ? t('pilne') : ''].filter(Boolean).join(' · ') }),
      odlozona ? null : zdanie('Czemu Ty:', p.dlaczego),
      odlozona ? null : zdanie('Jeśli nic:', p.jesliNic),
      odlozona ? null : zdanie('Jak:', p.jak),
      blad ? h('p', { class: 'uw-ans cz-blad', text: blad }) : null,
      h('span', { class: 'cz-linki' },
        p.adres ? h('a', { class: 'btn cz-otworz', href: new URL(p.adres, location.href).href, ...(tutaj ? {} : { target: '_blank', rel: 'noopener' }), text: obcy ? t('Otwórz · {0}', obcy) : t('Otwórz') }) : null,
        proj ? h('button', { class: 'jk-tb', type: 'button', text: t('Pokaż projekt {0}', proj.short || proj.name), onclick: () => c.select(proj.name) }) : null,
        h('a', { class: 'cz-dom', href: linkPelny('/rzecz/' + p.id), text: t('pokaż w domu') }))),
    ja ? h('div', { class: 'sl-acts cz-acts' },
      h('button', { class: 'btn', type: 'button', text: t('Załatwione'), title: t('Zdejmuje prośbę z listy; agent widzi, że załatwiona'), 'aria-label': t('Załatwione: {0}', p.tresc), onclick: e => czekaZalatw(m, p, e.currentTarget) }),
      h('button', { class: 'btn ghost', type: 'button', text: t('Odpowiedz'), title: t('Napisz odpowiedź; prośba schodzi jako załatwiona, a agent ją przeczyta'), 'aria-label': t('Odpowiedz: {0}', p.tresc), onclick: e => czekaOdpowiedzPop(m, p, e.currentTarget) }),
      odlozona
        ? h('button', { class: 'btn ghost', type: 'button', text: t('Wróć do listy'), title: t('Znów liczy się w pasku'), onclick: przywroc })
        : h('button', { class: 'btn ghost', type: 'button', text: t('Nie teraz'), title: t('Odkłada bez odpowiedzi: przestaje liczyć się w pasku, na każdym urządzeniu; wraca jednym kliknięciem'), onclick: odloz }))
      : null);
}
/* the conversation under his remarks, both directions, from what 55-feedback.js already read (rozmowaDomu); each one
   leads to its project and to the layout of the moment it was written in */
function czekaRozmowa(c) {
  if (!miejsceJa || !rozmowaDomu || !Array.isArray(rozmowaDomu.uwagi)) return [];
  const odp = [], bez = [], robi = [], zrobione = [];
  for (const u of rozmowaDomu.uwagi) {
    const o = arr(u.odpowiedzi), st = u.stan && u.stan.co;
    // whoever took his word stands at the top with the time; an answer that only says "biorę" is not repeated below
    if (st === 'biore') robi.push(u); else if (st === 'zrobione') zrobione.push(u); else if (!o.length) bez.push(u);
    for (const x of o) if (x.stan !== 'biore') odp.push({ u, o: x });
  }
  odp.sort((a, b) => Date.parse(b.o.kiedy) - Date.parse(a.o.kiedy));
  bez.sort((a, b) => Date.parse(b.kiedy) - Date.parse(a.kiedy));
  const kiedy = s => { const ms = Date.parse(s); return ms ? ago(Math.round(ms / 1000)) : ''; };
  const dokad = u => {
    const r = czProjektPoNazwie(u.projekt), sp = u.uklad ? store.spaces.find(s => spaceName(s) === u.uklad) : null;
    return h('span', { class: 'cz-linki' },
      r ? h('button', { class: 'jk-tb', type: 'button', text: t('Pokaż projekt {0}', r.short || r.name), onclick: () => c.select(r.name) }) : null,
      sp && sp !== space ? h('button', { class: 'jk-tb', type: 'button', text: t('Układ „{0}” z tej chwili', u.uklad), onclick: () => setSpace(sp.id) }) : null);
  };
  const sekcje = [];
  const zStanem = (tytul, lista, klasa, tekst) => h('section', { class: 'cz-s' }, h('h4', { text: t(tytul) }),
    h('ul', { class: 'set-list cz-list' }, lista.slice().sort((a, b) => Date.parse(b.stan.kiedy) - Date.parse(a.stan.kiedy)).slice(0, 6).map(u => h('li', null, h('div', { class: 'sl-main' },
      h('b', { text: noteTitle(u.tresc) }), h('small', null, h('span', { class: 'cz-stan ' + klasa, title: u.stan.od, text: t(tekst, czKto(u.stan.od)) + ' · ' + kiedy(u.stan.kiedy) })), dokad(u))))));
  if (robi.length) sekcje.push(zStanem('Twoje słowa, które ktoś wziął', robi, 'cz-biore', 'Wzięte: {0}'));
  if (zrobione.length) sekcje.push(zStanem('Zrobione po Twoim słowie', zrobione, 'cz-zrob', 'Zrobione: {0}'));
  if (odp.length) sekcje.push(h('section', { class: 'cz-s' }, h('h4', { text: t('Ostatnie odpowiedzi na Twoje uwagi') }),
    h('ul', { class: 'set-list cz-list' }, odp.slice(0, 5).map(({ u, o }) => h('li', null, h('div', { class: 'sl-main' },
      h('b', { title: o.od, text: t('{0}: {1}', czKto(o.od), noteTitle(o.tresc)) }),
      h('small', { text: [kiedy(o.kiedy), t('pod uwagą „{0}”', noteTitle(u.tresc))].filter(Boolean).join(' · ') }),
      h('p', { class: 'uw-ans', text: o.tresc }), dokad(u)))))));
  if (bez.length) sekcje.push(h('section', { class: 'cz-s' }, h('h4', { text: t('Twoje uwagi czekają na odpowiedź') }),
    h('ul', { class: 'set-list cz-list' }, bez.slice(0, 5).map(u => h('li', null, h('div', { class: 'sl-main' },
      h('b', { text: noteTitle(u.tresc) }), h('small', { text: [t('w domu od {0}', kiedy(u.kiedy)), t('nikt jeszcze nie wziął')].filter(Boolean).join(' · ') }), dokad(u)))))));
  return sekcje;
}
function renderCzeka(box, c) {
  // a new czeka window starts with what he set aside before, also in a window he has since closed
  if (c.win.st && c.win.st.pozniej === undefined) { const z = czPozniejZapisane(); if (Object.keys(z).length) c.win.st.pozniej = z; }
  const body = h('div', { class: 'jk-pad cz-w' });
  let m = null;
  const draw = () => {
    if (!m) { body.replaceChildren(h('p', { class: 'set-note', text: t('Czytam z domu…') })); return; }
    const ja = !!miejsceJa;
    const { teraz, odlozone } = m.podziel(CZ.surowe || [], czPozniej());
    const pp = m.podziel(CZ.prosby || [], czPozniej());
    const wiersz = (p, odl) => (p.prosba ? czekaProsba(m, p, c, odl) : czekaWiersz(m, p, c, odl));
    const odlWszystkie = [...pp.odlozone, ...odlozone];
    // nothing waits: said once and large, in the middle, not as three small lines in the corner of an empty window (a fresh pair of eyes, 24 Dec 2026)
    const spokoj = ja && hasMiejsce() && CZ.surowe !== null && !CZ.nieDoszlo.pros && !CZ.nieDoszlo.prop && !pp.teraz.length && !teraz.length;
    // replaceChildren writes a null as the text "null" (h() skips it, the DOM does not): the list is filtered first
    body.replaceChildren(...[
      spokoj ? h('div', { class: 'cz-spokoj' }, icon('t_czeka', 40), h('b', { text: t('Nic na Ciebie nie czeka') }), h('p', { text: t('Gdy agent będzie czegoś od Ciebie potrzebował, stanie to tutaj, a w pasku u góry pojawi się liczba.') }),
        h('button', { class: 'btn ghost', type: 'button', text: t('Wejścia agentów…'), title: t('kto ma klucz do domu, zgoda kodem'), onclick: () => c.openType('wejscia', { free: true }) })) : null,
      CZ.nieDoszlo.pros && hasMiejsce() ? h('p', { class: 'set-note cz-blad', text: CZ.prosby ? t('Prośb nie udało się teraz odświeżyć; widzisz je z poprzedniego odczytu.') : t('Prośb agentów nie udało się przeczytać z domu; spróbuję znów za chwilę.') }) : null,
      pp.teraz.length ? h('section', { class: 'cz-s' },
        h('h4', { text: ja ? t('Prośby do Ciebie') : t('Prośby do właściciela') }, h('span', { class: 'cz-n', text: String(pp.teraz.length) })),
        h('ul', { class: 'set-list cz-list' }, pp.teraz.map(p => czekaProsba(m, p, c, false))),
        !ja ? h('p', { class: 'set-note', text: t('Załatwia właściciel.') }) : null) : null,
      spokoj ? null : h('section', { class: 'cz-s' },
        h('h4', { text: ja ? t('Na Twoje słowo') : t('Na słowo właściciela') }, teraz.length ? h('span', { class: 'cz-n', text: String(teraz.length) }) : null),
        !hasMiejsce() ? h('p', { class: 'set-note', text: t('Ta strona nie ma domu, z którym mogłaby rozmawiać (kopia z pliku).') })
          : CZ.surowe === null ? h('p', { class: 'set-note', text: CZ.nieDoszlo.prop ? t('Propozycji nie udało się przeczytać z domu; spróbuję znów za chwilę.') : t('Czytam z domu…') })
            : teraz.length ? h('ul', { class: 'set-list cz-list' }, teraz.map(p => czekaWiersz(m, p, c, false)))
              : h('p', { class: 'set-note', text: ja ? t('Żaden agent nic Ci teraz nie proponuje.') + (pp.teraz.length ? '' : ' ' + t('Prośby agentów do Ciebie też pojawiają się tutaj; część pytań przychodzi jeszcze w rozmowie z nimi.')) : t('Żaden agent nic teraz nie proponuje właścicielowi.') }),
        teraz.length && !ja ? h('p', { class: 'set-note', text: t('Przyjmuje albo odrzuca właściciel.') }) : null),
      odlWszystkie.length ? h('section', { class: 'cz-s' },
        h('details', { class: 'cz-odlozone', open: czOtwarte(c, 'odlozone'), ontoggle: e => czOtworz(c, 'odlozone', e.currentTarget.open) }, h('summary', { text: t('Odłożone przez Ciebie: {0} (nie liczą się w pasku)', odlWszystkie.length) }),
          h('ul', { class: 'set-list cz-list' }, odlWszystkie.map(p => wiersz(p, true))))) : null,
      ...czekaRozmowa(c),
      ja ? null : h('p', { class: 'set-note cz-stopka', text: t('Agenci wchodzą do domu drzwiami dla agentów: {0} (opis i wtyczka MCP: {1}).', miejsceAddr('/wejscie-agenta/'), miejsceAddr('/llms.txt')) })].filter(Boolean)); // the addresses are for agents; his way to them is the window „Wejścia agentów”
  };
  CZ.rysuj.add(draw);
  c.onDispose(() => CZ.rysuj.delete(draw));
  draw();
  box.append(body);
  czRach().then(mod => { m = mod; draw(); }).catch(e => { body.replaceChildren(h('p', { class: 'set-note', text: t('Okno nie dało się wczytać: {0}', String(e && e.message || e)) })); });
  czytajCzeka();
  if (miejsceJa) askRozmowa().then(() => draw());
}
Object.assign(TYPES, {
  // key: the window menu (typeItems in 50-shell.js) chooses a kind by its key; 40-types.js sets it only for its own kinds
  czeka: { group: 'misc', key: 'czeka', name: 'Czeka na Ciebie', glyph: 't_czeka', desc: 'O co agenci Cię proszą i co proponują: załatwiasz, przyjmujesz, odrzucasz albo odkładasz jednym ruchem. Pod spodem rozmowa pod Twoimi uwagami.', render: renderCzeka },
});
