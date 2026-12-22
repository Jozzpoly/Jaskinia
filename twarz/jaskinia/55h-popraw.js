/* „Popraw” i „Przenieś do…” przy własnym słowie w oknie „Rozmowa” (16 Dec; Jozz 15 Dec, 23:28: „znacznie większa swoboda
   sprawczość i edytowalność”). Only at the owner's words and only in his browser (miejsceJa): the house takes the change
   as an ordinary laying of the same thing with the version we read (co: 'poloz', rzecz, wersja), so a change made meanwhile
   elsewhere answers 409 instead of being overwritten. The old text stays in the house's acts. */
const rzPoprawPodReka = (root) => { const a = document.activeElement; return !!(a && root.contains(a) && a.classList.contains('rz-pop-in')); };
function rzZmienSlowo(s, zmiana, { bezPoprawione = false } = {}) {
  const cechy = { ...s.cechy, ...zmiana, ...(bezPoprawione ? {} : { poprawione: new Date().toISOString() }) };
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
function rzOdlozSlowo(s) {
  const op = 'jk-rzd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const body = { op, co: 'odloz', rzecz: s.id, wersja: Number.isInteger(s.wersja) ? s.wersja : 'dowolna', powod: 'usunięte w Rozmowie' };
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
    .catch(e => ({ status: 0, d: { blad: String(e && e.message || e) } }))
    .then(({ status, d }) => {
      const ok = status >= 200 && status < 300 && d && d.ok !== false;
      if (ok) {
        RZ.slowa.delete(s.id);
        rzRysuj();
        if (typeof jtoast === 'function') jtoast(t('Słowo odłożone.'), { label: t('Cofnij'), act: () => {
          const op2 = 'jk-rzr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
          fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: op2, co: 'przywroc', rzecz: s.id, wersja: 'dowolna' }), signal: AbortSignal.timeout(12000) })
            .finally(() => rzCzytaj(true));
        } }, 12000);
      }
      rzCzytaj(true);
      return ok ? null : t('Dom nie przyjął usunięcia ({0}).', status);
    });
}
/* the buttons under a word; `o`: { el, ak, rysuj, watki, nazwaW, dom } from the window */
function rzPoprawGuziki(s, a, o) {
  const blad = (tx) => { o.el.querySelector('.rz-pop-bl')?.remove(); if (tx) o.ak.append(h('span', { class: 'rz-pop-bl', role: 'status', style: 'color:var(--bad, #e66)', text: tx })); };
  if (s.cechy.poprawione) o.ak.append(h('button', { class: 'rz-pop-btn', type: 'button', title: t('Pokaż historię edycji') + ' · ' + rzGodzina(s.cechy.poprawione), text: t('poprawione'), onclick: () => { if (typeof komPrzelaczHistorie === 'function') komPrzelaczHistorie(s, o.el); } }));
  if (miejsceJa) {
    const przyp = s.cechy.przypiete === true;
    o.ak.append(h('button', { type: 'button', title: przyp ? t('Odepnij to słowo z przypiętych decyzji') : t('Przypnij to słowo jako ważną decyzję w rozmowie'), text: przyp ? t('Odepnij słowo') : t('Przypnij słowo'), onclick: () => {
      rzZmienSlowo(s, { przypiete: przyp ? undefined : true }, { bezPoprawione: true }).then(b => { if (b) blad(b); });
    } }));
  }
  if (!a.ja || !miejsceJa) return;
  o.ak.append(h('button', { class: 'rz-ed-moj', type: 'button', text: t('Popraw'), onclick: () => {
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
  let potwUsun = 0;
  const bUsun = h('button', { type: 'button', text: t('Usuń'), onclick: () => {
    if (!potwUsun) {
      bUsun.textContent = t('Na pewno usuń?');
      bUsun.style.color = 'var(--hand)';
      potwUsun = setTimeout(() => { potwUsun = 0; bUsun.textContent = t('Usuń'); bUsun.style.color = ''; }, 4000);
      return;
    }
    clearTimeout(potwUsun); potwUsun = 0; bUsun.disabled = true;
    rzOdlozSlowo(s).then(b => { bUsun.disabled = false; if (b) { bUsun.textContent = t('Usuń'); bUsun.style.color = ''; blad(b); } });
  } });
  o.ak.append(bUsun);
}
