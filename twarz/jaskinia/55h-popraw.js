/* „Popraw” i „Przenieś do…” przy własnym słowie w oknie „Rozmowa” (16 Dec; Jozz 15 Dec, 23:28: „znacznie większa swoboda
   sprawczość i edytowalność”). Only at the owner's words and only in his browser (miejsceJa): the house takes the change
   as an ordinary laying of the same thing with the version we read (co: 'poloz', rzecz, wersja), so a change made meanwhile
   elsewhere answers 409 instead of being overwritten. The old text stays in the house's acts. */
const rzPoprawPodReka = (root) => { const a = document.activeElement; return !!(a && root.contains(a) && a.classList.contains('rz-pop-in')); };
function rzZmienSlowo(s, zmiana) {
  const cechy = { ...s.cechy, ...zmiana, poprawione: new Date().toISOString() };
  for (const k of Object.keys(cechy)) if (cechy[k] === undefined) delete cechy[k];
  const op = 'jk-rzp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const body = { op, co: 'poloz', rzecz: s.id, rodzaj: s.rodzaj || 'slowo/1', cechy, ...(Number.isInteger(s.wersja) ? { wersja: s.wersja } : {}) };
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
    .catch(e => ({ status: 0, d: { blad: String(e && e.message || e) } }))
    .then(({ status, d }) => {
      const ok = status >= 200 && status < 300 && d && d.ok !== false;
      if (ok) RZ.slowa.set(s.id, { ...s, cechy, ...(Number.isInteger(d.wersja) ? { wersja: d.wersja } : {}) });
      rzCzytaj(true);
      return ok ? null : status === 409 ? t('Ktoś zmienił to słowo w międzyczasie; odczytuję je od nowa.') : t('Dom nie przyjął zmiany ({0}).', status);
    });
}
/* the buttons under a word; `o`: { el, ak, rysuj, watki, nazwaW, dom } from the window */
function rzPoprawGuziki(s, a, o) {
  if (s.cechy.poprawione) o.ak.append(h('span', { class: 'rz-pop', style: 'color:var(--ink-3);font-style:italic', title: rzGodzina(s.cechy.poprawione), text: t('poprawione') }));
  if (!a.ja || !miejsceJa) return;
  const blad = (tx) => { o.el.querySelector('.rz-pop-bl')?.remove(); if (tx) o.ak.append(h('span', { class: 'rz-pop-bl', role: 'status', style: 'color:var(--bad, #e66)', text: tx })); };
  o.ak.append(h('button', { type: 'button', text: t('Popraw'), onclick: () => {
    const tx = o.el.querySelector('.rz-tx'); if (!tx) return;
    const ta = h('textarea', { class: 'rz-in rz-pop-in', rows: 3, style: 'width:100%;box-sizing:border-box;min-height:64px', 'aria-label': t('Popraw swoje słowo') });
    ta.value = s.cechy.tresc;
    if (typeof wlPole === 'function') wlPole(ta);
    const zdejmij = () => { ta.blur(); o.rysuj(); };
    const bZap = h('button', { type: 'button', class: 'btn mini hot', text: t('Zapisz') });
    const bAn = h('button', { type: 'button', class: 'btn mini', text: t('Anuluj'), onclick: zdejmij });
    const zapisz = () => {
      const nowa = ta.value.trim();
      if (!nowa || nowa === s.cechy.tresc) { zdejmij(); return; }
      const zm = { tresc: nowa };
      if (typeof wlWolane === 'function' && typeof wlImiona === 'function') {
        const imiona = wlImiona({ zWlascicielem: true });
        const w = wlWolane(nowa, imiona);
        zm.wola = w.length ? w.slice(0, 20) : undefined;
        const b = wlBudzone(nowa, imiona); // „@wake” dopisane w poprawce dzwoni tylko do dopisanych (srodowisko-http.mjs)
        zm.obudz = b.length ? b.slice(0, 20) : undefined;
      }
      ta.disabled = bZap.disabled = bAn.disabled = true;
      rzZmienSlowo(s, zm).then(b => { ta.disabled = bZap.disabled = bAn.disabled = false; if (b) { blad(b); ta.focus(); } else zdejmij(); });
    };
    bZap.onclick = zapisz;
    ta.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); zdejmij(); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); zapisz(); }
    });
    tx.replaceWith(h('div', { class: 'rz-pop-ed', style: 'display:flex;flex-direction:column;gap:6px;max-width:720px' }, ta,
      h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px' }, bZap, bAn, h('small', { style: 'color:var(--ink-3)', text: t('Ctrl+Enter zapisuje, Esc oddaje') }))));
    requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
  } }));
  o.ak.append(h('button', { type: 'button', 'aria-haspopup': 'menu', text: t('Przenieś do…'), onclick: e => {
    const W = o.watki(), tu = W.find(x => x.slowa.some(y => y.id === s.id));
    const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, sel = store && store.sel && ids[store.sel];
    const inne = W.filter(x => x !== tu && x.k !== 'bez' && !x.nowy && (x.k === o.dom || x.ost)).slice(0, 10);
    const idz = (x) => rzZmienSlowo(s, x.korzen ? { dotyczy: x.dotyczy, odpowiada_na: x.korzen } : { dotyczy: x.dotyczy, odpowiada_na: undefined }).then(b => { if (b) blad(b); });
    openMenu(e.currentTarget, [
      { head: t('Gdzie ma leżeć to słowo') },
      ...inne.map(x => ({ label: x.k === o.dom ? t('Wszyscy') : o.nazwaW(x), act: () => idz(x) })),
      sel && !inne.some(x => x.k === sel) && (!tu || tu.k !== sel) ? { label: R[store.sel].short || store.sel, desc: t('zaznaczony projekt'), act: () => idz({ dotyczy: [sel] }) } : null,
    ], null);
  } }));
}
