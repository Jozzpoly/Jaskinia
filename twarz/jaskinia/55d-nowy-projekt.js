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
    .then(async r => { const d = await r.json().catch(() => null); if (!r.ok || !d || d.ok === false) throw new Error((d && d.blad) || t('dom odpowiedział: {0}', r.status)); return d; });
}
/* the project in this page's data: the house rings when its document changes; a page without the channel asks once itself */
function npDoczekaj(id) {
  const jest = () => { const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}; const n = Object.keys(ids).find(k => ids[k] === id); return n && R[n] ? n : null; };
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
/* at: a point on the screen (a right click in the Przestrzeń); anchor: the button that opened it */
function nowyProjekt(at, anchor) {
  if (!hasMiejsce()) { jtoast(t('Ta kopia Jaskini nie ma za sobą domu, więc nowy projekt nie ma gdzie stanąć.')); return; }
  const s = npSzkic();
  const nazwa = h('input', { class: 'jk-in', type: 'text', maxlength: 60, autocomplete: 'off', spellcheck: 'false', 'aria-label': t('Nazwa projektu'), placeholder: t('Nazwa, choćby robocza') });
  const zdanie = h('textarea', { class: 'jk-in', rows: 4, maxlength: 2000, 'aria-label': t('Co to ma być?'), placeholder: t('Co to ma być? Jedno zdanie wystarczy. Pójdzie do agentów jako Twoje słowo.') });
  const rodzina = h('select', { class: 'jk-in', 'aria-label': t('Rodzina') }, (D.families || []).map(f => h('option', { value: f.id, text: f.name || f.id, selected: (s.rodzina || 'nowe') === f.id })));
  nazwa.value = s.nazwa || ''; zdanie.value = s.zdanie || '';
  const stan = h('p', { class: 'np-stan', role: 'status' });
  const zapiszB = h('button', { class: 'btn hot', type: 'button', text: t('Zacznij projekt') });
  const wejdzB = h('button', { class: 'btn', type: 'button', text: t('Wejdź jako właściciel'), hidden: true });
  let close = null, trwa = false;
  const szkic = () => lsSet(KEY_NP, JSON.stringify({ nazwa: nazwa.value, zdanie: zdanie.value, rodzina: rodzina.value }));
  for (const el of [nazwa, zdanie, rodzina]) el.addEventListener('input', szkic);
  // only his hand starts his project; a guest keeps the text and hears what to do, never "saved" when it is not
  const ktoJestem = () => {
    const gosc = miejsceJa === false;
    zapiszB.disabled = trwa || gosc;
    wejdzB.hidden = !(gosc && typeof wejdzJakoWlasciciel === 'function');
    if (!trwa) stan.textContent = gosc ? t('Jesteś tu jako gość, a projekt może zacząć tylko właściciel. Wejdź swoim linkiem-zaproszeniem; to, co tu wpiszesz, poczeka w tej przeglądarce.') : '';
  };
  wejdzB.addEventListener('click', () => wejdzJakoWlasciciel().then(ktoJestem).catch(e => { stan.textContent = t('Drzwi nie wpuściły: {0}', String(e && e.message || e).slice(0, 160)); }));
  const ok = async () => {
    const n = nazwa.value.trim(), z = zdanie.value.trim();
    if (trwa || miejsceJa !== true) { ktoJestem(); return; }
    if (!n) { stan.textContent = t('Daj mu nazwę, choćby roboczą.'); nazwa.focus(); return; }
    trwa = true; zapiszB.disabled = true; stan.textContent = t('Zakładam…');
    let id;
    try {
      const w = await npRuch({ op: npOp('np'), co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: n, ...(z ? { opis: z } : {}), ...(rodzina.value ? { rodzina: rodzina.value } : {}) } });
      id = w.rzecz;
    } catch (e) { trwa = false; ktoJestem(); stan.textContent = t('Nie stanął: {0}. Tekst zostaje tutaj.', String(e && e.message || e).slice(0, 200)); return; }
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
  const el = h('div', { class: 'jk-menu jk-confirm jk-uwaga jk-np', role: 'dialog', 'aria-label': t('Nowy projekt') },
    h('h3', { text: t('Nowy projekt') }),
    h('p', { class: 'uw-dokad', text: t('Stanie między Twoimi projektami. Widzi go każdy, kto ogląda Twoją Jaskinię.') }),
    nazwa, zdanie, h('label', { class: 'np-r' }, h('span', { text: t('Rodzina') }), rodzina), stan,
    h('div', { class: 'jk-row' }, zapiszB, wejdzB, h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }), h('small', { class: 'uw-hint', text: phone ? '' : 'Ctrl+Enter' })));
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || e.target === nazwa)) { e.preventDefault(); if (e.target === nazwa && !(e.ctrlKey || e.metaKey)) zdanie.focus(); else ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  close = showPopover(el, anchor || bar.querySelector('.jk-tab-add') || bar, at || null);
  ktoJestem();
  if (miejsceJa === null) askDoor().then(() => { if (el.isConnected) ktoJestem(); });
  nazwa.focus();
}
