/* „Popraw”, „Przenieś do…” i „Usuń” przy słowie w oknie „Rozmowa” (16 Dec; Jozz 15 Dec, 23:28: „znacznie większa swoboda
   sprawczość i edytowalność”). The first two at the owner's own words, the third at every one, and only in his browser (miejsceJa): the house takes the change
   as an ordinary laying of the same thing with the version we read (co: 'poloz', rzecz, wersja), so a change made meanwhile
   elsewhere answers 409 instead of being overwritten. The old text stays in the house's acts. */
const rzPoprawPodReka = (root) => { const a = document.activeElement; return !!(a && root.contains(a) && a.classList.contains('rz-pop-in')); };
/* one move at the house: { ok, status, d } */
function rzRuch(co) {
  const op = 'jk-rzp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op, ...co }), signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
    .catch(e => ({ status: 0, d: { blad: bezSieci(e) } }))
    .then(({ status, d }) => ({ ok: status >= 200 && status < 300 && !!d && d.ok !== false, status, d }));
}
const rzOdmowa = status => (status === 409 ? t('Ktoś zmienił to słowo w międzyczasie; odczytuję je od nowa.') : t('Dom nie przyjął zmiany ({0}).', status));
function rzZmienSlowo(s, zmiana) {
  const cechy = { ...s.cechy, ...zmiana, poprawione: new Date().toISOString() };
  for (const k of Object.keys(cechy)) if (cechy[k] === undefined) delete cechy[k];
  return rzRuch({ co: 'poloz', rzecz: s.id, rodzaj: s.rodzaj || 'slowo/1', cechy, ...(Number.isInteger(s.wersja) ? { wersja: s.wersja } : {}) }).then(({ ok, status, d }) => {
    if (ok) RZ.slowa.set(s.id, { ...s, cechy, ...(Number.isInteger(d.wersja) ? { wersja: d.wersja } : {}) });
    rzCzytaj(true);
    return ok ? null : rzOdmowa(status);
  });
}
/* „Usuń” (Jozz, 26 Dec: „czemu nie ma opcji usun wiadomość ?”). One click and no question asked, because „Cofnij” gives the word back. A word that nobody answered goes out of the talk; under one
   that has answers a short trace stays, as in every messenger: without it the answers would fall apart into separate matters. What was written stays in the house's acts, as with „Popraw” */
const rzUsuniete = s => typeof s.cechy.usuniete === 'string';
const rzMaOdpowiedzi = id => [...RZ.slowa.values()].some(x => x.cechy.odpowiada_na === id && x.cechy.reakcja !== true);
const rzOddaj = (id, wersja, slad) => rzRuch({ co: slad ? 'cofnij' : 'przywroc', rzecz: id, wersja }).then(({ ok, status }) => { rzCzytaj(true); if (ok) { rzKosz = rzKosz.filter(x => x.id !== id); storeChanged(); } else jtoast(rzOdmowa(status), null, 6000); return ok; });
/* a word that left no trace waits in the trash (45-settings.js), also after a refresh and on his other devices; until 26 Dec only „Cofnij” gave it back, for twelve seconds (Muse, the second line of #478) */
const RZ_POWOD_USUN = 'usunięte w Rozmowie';
let rzKosz = []; // what the house gave the last time: painted at once, then asked again
/* his own deletions only: an agent who puts a word of its own away is not him. null: the house did not answer, and then nobody may say that the trash is empty (the second line, 26 Dec: it said so over a word
   that lay there, because the house was silent for a moment, or because sixty taken-off reactions stood in front of it) */
async function rzZKosza() {
  if (miejsceJa === null) await askDoor(); else if (!miejsceJa && drzwiMilcza && await askDoor()) document.dispatchEvent(new CustomEvent('jk:wlasciciel')); // the house was silent when this page opened: he comes in now, whole, with his layout, not only here
  if (!miejsceJa) return drzwiMilcza ? null : [];
  rzUczestnicy(); await RZ.uczWait; const znamy = !!RZ.ucz && [...RZ.ucz.values()].includes('wlasciciel'), l = [];
  for (let pomin = 0; pomin < 10000; pomin += 1000) {
    const { d } = await rzGet('/api/srodowisko/spis?rodzaj=slowo/1&odlozone=tak&ile=1000&pomin=' + pomin).catch(() => ({})); if (!d || !Array.isArray(d.rzeczy)) return null;
    l.push(...d.rzeczy.filter(s => s && s.powod === RZ_POWOD_USUN && (!znamy || rzWlasciciel(s.zmienil)) && s.cechy && typeof s.cechy.tresc === 'string')); if (d.wszystko !== false) break;
  }
  return (rzKosz = l);
}
/* first the newest words: an answer written a second ago in another window is not on this card yet, and without it the word would go out with no trace and leave that answer alone (Krzemień, 26 Dec) */
const rzUsun = s => Promise.resolve(RZ.wait).then(() => rzCzytaj(true)).then(() => { if (RZ.blad) { jtoast(t('Nie udało się odczytać rozmowy, więc nic nie usunąłem. Spróbuj jeszcze raz.')); return false; } return rzUsunTeraz(RZ.slowa.get(s.id) || s); }); // a read that failed proves nothing: no move on old words (Krzemień, 26 Dec)
function rzUsunTeraz(s) {
  const slad = rzMaOdpowiedzi(s.id), { dotyczy, odpowiada_na, watek } = s.cechy, wersja = Number.isInteger(s.wersja) ? s.wersja : 'dowolna';
  const cechy = { tresc: 'Wiadomość usunięta', usuniete: new Date().toISOString(), ...(dotyczy ? { dotyczy } : {}), ...(odpowiada_na ? { odpowiada_na } : {}), ...(watek ? { watek } : {}) };
  return rzRuch(slad ? { co: 'poloz', rzecz: s.id, rodzaj: s.rodzaj || 'slowo/1', cechy, ...(wersja === 'dowolna' ? {} : { wersja }) } : { co: 'odloz', rzecz: s.id, wersja, powod: RZ_POWOD_USUN }).then(({ ok, status, d }) => {
    if (!ok) { rzCzytaj(true); jtoast(rzOdmowa(status), null, 6000); return; }
    if (slad) RZ.slowa.set(s.id, { ...s, cechy, ...(Number.isInteger(d.wersja) ? { wersja: d.wersja } : {}) }); else RZ.slowa.delete(s.id);
    rzRysuj(); rzCzytaj(true); storeChanged(); // a trash that stands open shows it at once
    const krok = krokWspolny(t('usunięcie wiadomości'), () => rzOddaj(s.id, Number.isInteger(d.wersja) ? d.wersja : 'dowolna', slad)); // Ctrl+Z gives it back as well (59f-wszystkie.js)
    jtoast(t('Wiadomość usunięta'), { label: t('Cofnij'), act: () => krok.cofnij() }, 12000);
  });
}
/* what stands in the place of a word he took away: no text, and one way back */
const rzPoUsunietym = s => [h('div', { class: 'rz-tx', style: 'color:var(--ink-3);font-style:italic', text: t('Wiadomość usunięta') }),
  miejsceJa ? h('div', { class: 'rz-ak' }, h('button', { type: 'button', text: t('Przywróć'), onclick: () => rzOddaj(s.id, Number.isInteger(s.wersja) ? s.wersja : 'dowolna', true) })) : ''];
/* the buttons under a word; `o`: { el, ak, rysuj, watki, nazwaW, dom } from the window */
function rzPoprawGuziki(s, a, o) {
  if (s.cechy.poprawione) o.ak.append(h('span', { class: 'rz-pop', style: 'color:var(--ink-3);font-style:italic', title: rzGodzina(s.cechy.poprawione), text: t('poprawione') }));
  if (!miejsceJa) return;
  const usun = () => o.ak.append(h('button', { type: 'button', class: 'rz-usun', text: t('Usuń'), title: t('Znika z rozmowy; wraca przez „Cofnij” albo z Kosza w Ustawieniach'),
    onpointerenter: e => { if (rzMaOdpowiedzi(s.id)) e.currentTarget.title = t('Znika treść, a odpowiedzi zostają; wraca przyciskiem w tym miejscu'); }, onclick: e => { const b = e.currentTarget; b.disabled = true; rzUsun(s).then(o => { if (o === false) b.disabled = false; }); } }));
  if (!a.ja) { usun(); return; }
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
  usun();
}
