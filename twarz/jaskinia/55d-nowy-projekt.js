/* ---------- a new project, started in the Jaskinia (15 Dec 2026) ----------
   The owner, 16 Nov, about giving birth to new projects together with the Jaskinia: "To jest dla mnie w chuj ważne!", and
   today 17:23: it is forged so that his worlds can be built "własnie w jaskini". Until now a project could only come from
   GitHub, so an idea had no place here. Now a name and one sentence are enough: the house keeps it as a thing projekt/1,
   gives it to every window in the shape the old Jaskinia already had for "a place left for an idea" (worker/jaskinia-dane.mjs,
   rekordProjektu), and the sentence goes to the agents as his word at this project, so it enters the same loop as any
   remark: someone takes it, a version comes, he plays it in a window and speaks on.
   He sees where it stands at once: the project gets selected in every window, its card opens, and the Przestrzeń shows it. */
const KEY_NP = 'jaskinia:nowy-projekt:szkic';
const npSzkic = () => { try { const x = JSON.parse(lsGet(KEY_NP) || 'null'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const npOp = k => 'jk-' + k + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
function npRuch(cialo) {
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(cialo), signal: AbortSignal.timeout(12000) })
    .then(async r => { const d = await r.json().catch(() => null); if (!r.ok || !d || d.ok === false) throw Object.assign(new Error((d && d.blad) || t('dom odpowiedział: {0}', r.status)), { status: r.status }); return d; });
}
// the browser says a dead connection in English ("Failed to fetch"); he hears it in his own words
const npPowod = e => { const x = String(e && e.message || e); return (e && e.name === 'TimeoutError') || /failed to fetch|networkerror|load failed/i.test(x) ? t('dom nie odpowiada, sprawdź połączenie') : x.slice(0, 200); };
/* the thing itself, as the house holds it now: its features and the act number a change has to name */
function npRzecz(id) {
  return fetch(new URL('/api/srodowisko/rzecz?id=' + encodeURIComponent(id), location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12000) })
    .then(async r => { const d = await r.json().catch(() => null); if (!r.ok || !d || !d.rzecz) throw new Error((d && d.blad) || t('dom odpowiedział: {0}', r.status)); return d.rzecz; });
}
const npIdy = () => (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
const npKlucz = id => { const ids = npIdy(); return Object.keys(ids).find(k => ids[k] === id) || null; };
/* the project in this page's data (zgadza: and already as it was just saved) */
const npDoczekaj = (id, zgadza) => npCzekaj(() => { const n = npKlucz(id); return n && R[n] && (!zgadza || zgadza(R[n])) ? n : null; });
/* what this page's data should show: the house rings when its document changes; a page without the channel asks once itself */
function npCzekaj(jest) {
  const sam = () => fetch(new URL('/api/srodowisko/jaskinia', location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
    .then(r => (r.ok ? r.json() : null)).then(d => { if (d && !jest()) window.__JASK_DANE.przyjmij(d); }).catch(() => {});
  return new Promise(res => {
    let pytal = false; const t0 = Date.now();
    (function raz() {
      const n = jest();
      if (n) { res(n); return; }
      if (Date.now() - t0 > 20e3) { res(null); return; }
      if (!pytal && Date.now() - t0 > 3000) { pytal = true; sam(); }
      setTimeout(raz, 200);
    })();
  });
}
function npPokaz(name, id) {
  select(name, 'picker');
  if (typeof pokazRzecz === 'function') { try { pokazRzecz(id); } catch (e) { console.error(e); } }
  if (!allIds().some(k => L.wins[k].type === 'karta' && !L.wins[k].pin)) openWinOfType('karta', { free: true });
}
/* What „Zagraj” of the project opens (24 Dec): a world or a game that lies in the house. The link is enough: the house finds the newest version of its game each time,
   and the world is the same for everybody. The list: his and the agents' works, then the games; what the project holds already stays in it even when it is not there */
const npGry = () => Promise.all([fetch(new URL('/api/srodowisko/spis?rodzaj=siedlisko/1&limit=200', location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12000) }).then(r => (r.ok ? r.json() : null)).catch(() => null), readGuests()]).then(([d, narz]) => {
  const l = arr(narz), swiaty = arr(d && d.rzeczy).filter(x => x && x.cechy && l.some(g => g.id === x.cechy.gosc && g.polka !== 'czesc' && polkaNarzedzia(g) !== 'podglad')).sort((a, b) => Date.parse(b.zmieniono) - Date.parse(a.zmieniono));
  return { swiaty: swiaty.map(x => ({ id: x.id, nazwa: lstr(x.tytul || x.cechy.nazwa, 60), w: (l.find(g => g.id === x.cechy.gosc) || {}).tytul || '' })), gry: poStalemu(l.filter(g => polkaNarzedzia(g) === 'swiat')).map(g => ({ id: g.id, nazwa: g.tytul })) };
});
const npLink = id => new URL('/rzecz/' + id, location.href).href; // without the name: the project is read by everybody, and the world may lie where a guest does not look (59a-linki.js, nazwaWLinku)
const npZmiany = new Map(); // project id -> what he typed in "Zmień" and has not saved: a click beside the window must not eat it
/* at: a point on the screen (a right click in the Przestrzeń); anchor: the button that opened it; zm: the project to change
   (its record in this page), so one window starts a project and changes it */
function nowyProjekt(at, anchor, zm) {
  if (!hasMiejsce()) { jtoast(t('Ta kopia Jaskini nie ma za sobą domu, więc nowy projekt nie ma gdzie stanąć.')); return; }
  const teraz = zm && { nazwa: zm.short, zdanie: zm.desc || '', rodzina: zm.family || 'nowe' }, pisane = zm && npZmiany.get(zm.projekt);
  const s = zm ? pisane || teraz : npSzkic();
  const nazwa = h('input', { class: 'jk-in', type: 'text', maxlength: 60, autocomplete: 'off', spellcheck: 'false', 'aria-label': t('Nazwa projektu'), placeholder: t('Nazwa, choćby robocza') });
  const zdanie = h('textarea', { class: 'jk-in', rows: 4, maxlength: 2000, 'aria-label': t('Co to ma być?'), placeholder: zm ? t('Co to ma być?') : t('Co to ma być? Jedno zdanie wystarczy. Pójdzie do agentów jako Twoje słowo.') });
  const rodzina = h('select', { class: 'jk-in', 'aria-label': t('Rodzina') }, (D.families || []).map(f => h('option', { value: f.id, text: f.name || f.id, selected: (s.rodzina || 'nowe') === f.id })));
  nazwa.value = s.nazwa || ''; zdanie.value = s.zdanie || '';
  const zagraj = h('select', { class: 'jk-in', 'aria-label': t('„Zagraj” otwiera') }, h('option', { value: '', text: t('jeszcze nic') }));
  // what the project opens now and what he chose and has not saved stand in the list at once: the house may answer late, or not at all, and a choice must not fall to „nothing” by itself
  const ma = zm && zm.gra ? zm.swiat || zm.gra : null, baza0 = (ma && ma.id) || '', chce = pisane || !zm ? (typeof s.zagraj === 'string' ? s.zagraj : baza0) : baza0;
  for (const x of [ma, chce && chce !== baza0 && { id: chce, nazwa: s.zagrajNazwa || t('to, co wybrałeś') }]) if (x) zagraj.append(h('option', { value: x.id, text: x.nazwa })); zagraj.value = chce;
  npGry().then(({ swiaty, gry }) => {
    const teraz0 = zagraj.value, grupa = (nazwa, l) => (l.length ? h('optgroup', { label: nazwa }, l.map(x => h('option', { value: x.id, text: x.w ? x.nazwa + ' · ' + x.w : x.nazwa }))) : null);
    const jest = new Set([...swiaty, ...gry].map(x => x.id)); for (const o of [...zagraj.options]) if (o.value && jest.has(o.value)) o.remove(); // from now on the list itself says it
    for (const g of [grupa(t('Światy'), swiaty), grupa(t('Gry'), gry)]) if (g) zagraj.append(g);
    if (zm && !zm.gra && zm.pages) zagraj.firstChild.textContent = t('to, co teraz');
    zagraj.value = teraz0;
  }).catch(() => {});
  const graPole = () => (zagraj.value ? { zagraj: npLink(zagraj.value) } : {});
  const stan = h('p', { class: 'np-stan', role: 'status' });
  const zapiszB = h('button', { class: 'btn hot', type: 'button', text: zm ? t('Zapisz') : t('Zacznij projekt') });
  const wejdzB = h('button', { class: 'btn', type: 'button', text: t('Wejdź jako właściciel'), hidden: true });
  let close = null, trwa = false;
  const szkic = () => { const x = { nazwa: nazwa.value, zdanie: zdanie.value, rodzina: rodzina.value, zagraj: zagraj.value, zagrajNazwa: zagraj.value && zagraj.selectedOptions[0] ? zagraj.selectedOptions[0].textContent.split(' · ')[0] : '' }; if (zm) npZmiany.set(zm.projekt, x); else lsSet(KEY_NP, JSON.stringify(x)); };
  for (const el of [nazwa, zdanie, rodzina, zagraj]) el.addEventListener('input', szkic);
  // only his hand starts his project; a guest keeps the text and hears what to do, never "saved" when it is not
  const ktoJestem = () => {
    const gosc = miejsceJa === false;
    zapiszB.disabled = trwa || gosc;
    wejdzB.hidden = !(gosc && typeof wejdzJakoWlasciciel === 'function');
    if (!trwa) stan.textContent = gosc && zm ? t('Projekt może zmienić tylko właściciel. Wejdź swoim linkiem-zaproszeniem.') : gosc ? t('Jesteś tu jako gość, a projekt może zacząć tylko właściciel. Wejdź swoim linkiem-zaproszeniem; to, co tu wpiszesz, poczeka w tej przeglądarce.') : '';
  };
  wejdzB.addEventListener('click', () => wejdzJakoWlasciciel().then(ktoJestem).catch(e => { stan.textContent = t('Drzwi nie wpuściły: {0}', String(e && e.message || e).slice(0, 160)); }));
  /* A change goes on top of what the house holds: every feature of the thing stays, also one this window does not know (zagraj
     from an agent), and the act number of the read guards it. When someone was faster (409), the window reads again: a field he
     has not touched takes the newer value, a field he has changed stays his, and the next press saves. */
  let rz = null, baza = teraz;
  const wczytaj = async () => {
    const d = await npRzecz(zm.projekt), c = d.cechy || {};
    const dom = { nazwa: c.nazwa || '', zdanie: c.opis || '', rodzina: [...rodzina.options].some(o => o.value === c.rodzina) ? c.rodzina : baza.rodzina };
    for (const [pole, el] of [['nazwa', nazwa], ['zdanie', zdanie], ['rodzina', rodzina]]) if (el.value === baza[pole] && dom[pole] !== baza[pole]) el.value = dom[pole];
    baza = dom; rz = d;
  };
  const zmien = async () => {
    trwa = true; zapiszB.disabled = true; stan.textContent = t('Zapisuję…');
    let w, n, z, nowaR, naCo;
    try {
      if (!rz) await wczytaj();
      n = nazwa.value.trim(); z = zdanie.value.trim();
      const nowaGra = zagraj.value !== baza0; naCo = nowaGra ? zagraj.value : null;
      if (n === baza.nazwa.trim() && z === baza.zdanie.trim() && rodzina.value === baza.rodzina && !nowaGra) { npZmiany.delete(zm.projekt); close(); return; }
      const cechy = { ...rz.cechy, nazwa: n, opis: z };
      if (!z) delete cechy.opis;
      nowaR = rodzina.value !== baza.rodzina ? rodzina.value : null;
      if (nowaR) cechy.rodzina = nowaR;
      if (nowaGra) { delete cechy.zagraj; Object.assign(cechy, graPole()); }
      w = await npRuch({ op: npOp('npz'), co: 'poloz', rzecz: zm.projekt, wersja: rz.wersja, rodzaj: 'projekt/1', cechy });
    } catch (e) {
      let co = t('Nie zapisałem: {0}. Tekst zostaje tutaj.', npPowod(e));
      if (e && e.status === 409) { rz = null; try { await wczytaj(); co = t('Ktoś zmienił ten projekt w międzyczasie. Twój tekst został; „Zapisz” położy go na nowszej wersji.'); } catch { /* the house's own words say it */ } }
      trwa = false; ktoJestem(); stan.textContent = co; return;
    }
    npZmiany.delete(zm.projekt);
    logEv(t('zmieniony projekt: {0}', n));
    stan.textContent = t('Zapisane. Czekam, aż okna to pokażą…');
    const jakZapisany = r => r.short === n && (r.desc || '') === z && (!nowaR || r.family === nowaR) && (naCo === null || naCo === ((r.swiat || r.gra || {}).id || ''));
    const name = await npDoczekaj(zm.projekt, jakZapisany);
    close();
    if (name && nowaR) pokazRzecz(zm.projekt); // another family is another place in the Przestrzeń: it shows where
    if (name) jtoast(t('Zapisane: „{0}”.', n), { label: t('Cofnij'), act: () => npWroc('cofnij', zm.projekt, w.wersja, r => !jakZapisany(r)) }, 12000);
    else jtoast(t('Zapisane w domu, ale ta strona pokazuje jeszcze starą wersję. Przeładuj ją za chwilę.'), { label: t('Przeładuj'), act: () => location.reload() }, 12000);
  };
  const ok = async () => {
    const n = nazwa.value.trim(), z = zdanie.value.trim();
    if (trwa || miejsceJa !== true) { ktoJestem(); return; }
    if (!n) { stan.textContent = t('Daj mu nazwę, choćby roboczą.'); nazwa.focus(); return; }
    if (zm) { await zmien(); return; }
    trwa = true; zapiszB.disabled = true; stan.textContent = t('Zakładam…');
    let id;
    try {
      const w = await npRuch({ op: npOp('np'), co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: n, ...(z ? { opis: z } : {}), ...(rodzina.value ? { rodzina: rodzina.value } : {}), ...graPole() } });
      id = w.rzecz;
    } catch (e) { trwa = false; ktoJestem(); stan.textContent = t('Nie stanął: {0}. Tekst zostaje tutaj.', npPowod(e)); return; }
    lsSet(KEY_NP, '');
    // his sentence is also a word to the agents, at the new project; when it does not go, he hears it and the project still stands
    let slowo = !z;
    if (z) {
      try {
        const akt = Number.isInteger(D.estate.zrodla.akt) ? D.estate.zrodla.akt : 0;
        await npRuch({ op: npOp('nps'), co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: z, dotyczy: [id], oko: { twarz: 'jaskinia', wersja: (VER + ' ' + builtShort()).slice(0, 80), akt, ekran: { szer: innerWidth, wys: innerHeight, dotyk: !!phone }, stan: { projekt: n, okno: 'Nowy projekt' } } } });
        slowo = true;
      } catch { slowo = false; }
    }
    logEv(t('nowy projekt: {0}', n));
    stan.textContent = t('Stoi. Szukam go w oknach…');
    const name = await npDoczekaj(id);
    close();
    if (name) npPokaz(name, id);
    // each sentence says only what happened: where it stands, whether the windows show it, whether the agents have his words
    jtoast([name ? t('Projekt „{0}” stoi między Twoimi projektami.', n) : t('Projekt „{0}” jest w domu, ale ta strona go jeszcze nie pokazuje. Przeładuj ją za chwilę.', n),
      !z ? null : slowo ? t('Zdanie poszło do agentów; gdy ktoś je weźmie, zobaczysz to w „Czeka na Ciebie”.') : t('Zdanie nie doszło do agentów: zostaw je jeszcze raz słowem przy tym projekcie.')].filter(Boolean).join(' '),
      name ? null : { label: t('Przeładuj'), act: () => location.reload() }, 12000);
  };
  zapiszB.addEventListener('click', ok);
  const el = h('div', { class: 'jk-menu jk-confirm jk-uwaga jk-np', role: 'dialog', 'aria-label': zm ? t('Zmień projekt') : t('Nowy projekt') },
    h('h3', { text: zm ? t('Zmień projekt') : t('Nowy projekt') }),
    h('p', { class: 'uw-dokad', text: zm ? t('Zmienione zdanie opisuje projekt, ale nie idzie do agentów jako nowe słowo. Gdy chcesz im coś powiedzieć, zostaw słowo przy tym projekcie.') : t('Stanie między Twoimi projektami. Widzi go każdy, kto ogląda Twoją Jaskinię.') }),
    nazwa, zdanie, h('label', { class: 'np-r' }, h('span', { text: t('Rodzina') }), rodzina), h('label', { class: 'np-r' }, h('span', { text: t('„Zagraj” otwiera') }), zagraj), stan,
    h('div', { class: 'jk-row' }, zapiszB, wejdzB, h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => { if (zm) npZmiany.delete(zm.projekt); close(); } }), h('small', { class: 'uw-hint', text: phone ? '' : 'Ctrl+Enter' })));
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target === nazwa)) { e.preventDefault(); if (e.target === nazwa && !(e.ctrlKey || e.metaKey)) zdanie.focus(); else ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  close = showPopover(el, anchor || bar.querySelector('.jk-tab-add') || bar, at || null);
  ktoJestem();
  if (miejsceJa === null) askDoor().then(() => { if (el.isConnected) ktoJestem(); });
  nazwa.focus();
  if (pisane) stan.textContent = t('Wrócił tekst, którego nie zapisałeś. „Anuluj” go odrzuca.');
  if (zm) wczytaj().catch(() => {}); // read ahead; when it fails, the save reads again and says why
}

/* ---------- the same project, changed and put away (16 Dec 2026) ----------
   He started "TEstProject" on 15 Dec and could not even give it another name. Two small buttons on its card, only for him
   (app.js asks for them through this door): "Zmień" opens the window above, "Odłóż" takes the project out of the windows, and the
   house keeps it with its words and history. */
let npDrzwi = null; // the door is asked once for all cards: every answer costs the house a few rows
const npWlasciciel = () => { for (const b of document.querySelectorAll('.np-g')) b.hidden = miejsceJa !== true; };
document.addEventListener('jk:wlasciciel', npWlasciciel);
function npGuziki(r) {
  if (miejsceJa === null && !npDrzwi) npDrzwi = askDoor().then(npWlasciciel);
  const g = (tekst, opis, act) => h('button', { class: 'btn ghost mini np-g', type: 'button', hidden: miejsceJa !== true, title: opis, text: tekst, onclick: e => act(e.currentTarget) });
  return [g(t('Zmień'), t('Nazwa, zdanie i rodzina tego projektu'), a => nowyProjekt(null, a, r)), g(t('Odłóż'), t('Zniknie z okien, zostaje w domu; da się przywrócić'), a => npOdloz(r, a))];
}
B.projektGuziki = npGuziki;
function npOdloz(r, anchor) {
  if (phone) toastBox.replaceChildren(); // on a phone an older message would lie over the question
  askPop(anchor, { title: t('Odłożyć „{0}”?', r.short), text: t('Projekt zniknie z okien, ale zostaje w domu razem ze słowami i historią. Zaraz po tym cofniesz to jednym kliknięciem, a później wystarczy powiedzieć agentom.'), ok: t('Odłóż'), okClass: 'hot' }, async () => {
    let w;
    try { const rz = await npRzecz(r.projekt); w = await npRuch({ op: npOp('npo'), co: 'odloz', rzecz: r.projekt, wersja: rz.wersja }); }
    catch (e) { jtoast(t('Nie odłożyłem: {0}', npPowod(e)), null, 8000); return; }
    logEv(t('odłożony projekt: {0}', r.short));
    await npCzekaj(() => !npKlucz(r.projekt));
    jtoast(t('Odłożony: „{0}”. Zostaje w domu.', r.short), { label: t('Cofnij'), act: () => npWroc('przywroc', r.projekt, w.wersja) }, 20000);
  });
}
/* one step back from the message: co 'przywroc' (a project put away) or 'cofnij' (a change); wersja is the act he made, so a later
   change by someone else is never undone by his click */
async function npWroc(co, id, wersja, zgadza) {
  try { await npRuch({ op: npOp('npw'), co, rzecz: id, wersja }); }
  catch (e) { jtoast(e && e.status === 409 ? t('Nie cofnąłem: ktoś zmienił ten projekt po Tobie.') : t('Nie cofnąłem: {0}', npPowod(e)), null, 8000); return; }
  const name = await npDoczekaj(id, zgadza);
  if (name) { select(name, 'picker'); pokazRzecz(id); jtoast(t('Cofnięte: „{0}” jest jak przedtem.', R[name].short)); }
  else jtoast(t('Cofnięte w domu, ale ta strona jeszcze tego nie pokazuje. Przeładuj ją za chwilę.'), { label: t('Przeładuj'), act: () => location.reload() }, 12000);
}
/* The key of such a project is made of its name (worker/jaskinia-dane.mjs, rekordProjektu), so a new name is a new key. Whatever
   held the old key takes the new one before the windows draw, in every layout and also when the name was changed on another
   device: the selection, pinned windows, tools opened for it, its card on the wall and its tile in the Przestrzeń; saved layouts,
   the trash and the steps of Ctrl+Z too, so going back never brings a dead key. All keys move at once, so two projects that trade
   names do not run into each other. A selected project that was put away gives the selection to the latest one; windows pinned to
   it wait for it. */
let npKlucze = null, npRodziny = null;
function npPoDanych() {
  const teraz = new Map(Object.entries(npIdy()).map(([k, id]) => [id, k])), byly = npKlucze;
  const rodziny = new Map(REPOS.filter(r => r.projekt).map(r => [r.projekt, r.family])), bylyR = npRodziny;
  npKlucze = teraz; npRodziny = rodziny;
  if (!byly || !store || !L) return;
  // the Przestrzeń never moves a tile for new data, so a project that got another family leaves it and comes back in one go: it
  // lies down among its new family instead of staying under the old heading
  const inne = new Set([...rodziny].filter(([id, f]) => bylyR.has(id) && bylyR.get(id) !== f).map(([id]) => id));
  if (inne.size) {
    const wszystkie = REPOS.slice();
    REPOS.splice(0, REPOS.length, ...wszystkie.filter(r => !inne.has(r.projekt)));
    try { for (const p of PRZ.values()) p.inst?.naDane(); } finally { REPOS.splice(0, REPOS.length, ...wszystkie); }
  }
  const m = new Map([...byly].filter(([id, k]) => teraz.has(id) && teraz.get(id) !== k).map(([id, k]) => [k, teraz.get(id)]));
  const na = k => (m.has(k) ? m.get(k) : k), sel = store.sel;
  if (m.size) {
    const okno = w => {
      if (w.pin) w.pin = na(w.pin);
      if (w.lost && w.lost.pin) w.lost.pin = na(w.lost.pin);
      if (w.st.project) w.st.project = na(w.st.project);
      const c = w.st.cards;
      if (c && typeof c === 'object') { const ida = Object.keys(c).filter(k => m.has(k)).map(k => [m.get(k), c[k]]); for (const k of m.keys()) delete c[k]; for (const [k, v] of ida) c[k] = v; }
    };
    const przejdz = x => { if (!x || typeof x !== 'object') return; if (typeof x.type === 'string' && x.st && typeof x.st === 'object') okno(x); else for (const v of Object.values(x)) przejdz(v); };
    przejdz([store.spaces, store.saved, store.trash, hist]);
    store.sel = na(store.sel);
    for (const el of document.querySelectorAll('.prz-k[data-repo]')) el.dataset.repo = na(el.dataset.repo); // a tile lives by id and keeps the key it was born with
  }
  if (store.sel && !R[store.sel] && [...byly.values()].includes(store.sel)) store.sel = (D.repos.slice().sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0))[0] || {}).name || store.sel;
  if (store.sel !== sel) { updateSelStyle(); pasekAdresu(); }
  if (m.size || store.sel !== sel) persist();
}
{ const przyjmij = B.przyjmijDane; B.przyjmijDane = n => { const ok = przyjmij(n); if (ok) { try { npPoDanych(); } catch (e) { console.error(e); } } return ok; }; npPoDanych(); }
