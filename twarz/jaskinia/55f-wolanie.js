/* Wołanie po imieniu (16 XII 2026, Fable). Jozz: „Opcja oznaczania kogos tak aby najlepiej mogło się to łaczyć z hookami
   jeśli dana linia ma taką możliwość”. „@” w polu pisania otwiera listę mieszkańców; wybór wstawia „@Imię ”. Słowo niesie
   wtedy cechę wola: ['Fable', …], którą hak linii czyta zamiast „-> wszyscy”. Jedno miejsce z listą: wlImiona(). */
const WL_STALI = ['Wszyscy', 'Fable', 'Opus Code', 'Opus czatu', 'Muse', 'Krzemień', 'Astra', 'Neon', 'Carbon'];
/* the residents one can call: the fixed lines first, then every agent the house knows (uczestnik/1), no owner, no repeats */
function wlImiona() {
  const out = [...WL_STALI], low = new Set(out.map(s => s.toLowerCase()));
  if (typeof RZ !== 'undefined' && RZ.ucz) for (const [imie, rola] of RZ.ucz) {
    if (rola === 'wlasciciel' || !imie || low.has(imie.toLowerCase())) continue;
    low.add(imie.toLowerCase()); out.push(imie);
  }
  return out;
}
/* pure: which of the names are called in the text (“@Opus Code”, case ignored, longest name wins, no letter may follow) */
function wlWolane(tekst, imiona) {
  const s = String(tekst || ''), zn = [], posort = [...imiona].sort((a, b) => b.length - a.length);
  for (let i = s.indexOf('@'); i >= 0; i = s.indexOf('@', i + 1)) {
    if (i > 0 && /[\p{L}\p{N}_]/u.test(s[i - 1])) continue; // e-mail, not a call
    const reszta = s.slice(i + 1).toLowerCase();
    const im = posort.find(n => reszta.startsWith(n.toLowerCase()) && !/[\p{L}\p{N}_]/u.test(reszta[n.length] || ''));
    if (im && !zn.includes(im)) zn.push(im);
  }
  return zn;
}
/* pure: the text cut into plain pieces and calls, for drawing */
function wlKawalki(tekst, imiona) {
  const s = String(tekst), out = [], posort = [...imiona].sort((a, b) => b.length - a.length);
  let od = 0;
  for (let i = s.indexOf('@'); i >= 0; i = s.indexOf('@', i + 1)) {
    if (i > 0 && /[\p{L}\p{N}_]/u.test(s[i - 1])) continue;
    const reszta = s.slice(i + 1).toLowerCase();
    const im = posort.find(n => reszta.startsWith(n.toLowerCase()) && !/[\p{L}\p{N}_]/u.test(reszta[n.length] || ''));
    if (!im) continue;
    if (i > od) out.push(s.slice(od, i));
    out.push({ wola: s.slice(i, i + 1 + im.length) });
    od = i + 1 + im.length; i = od - 1;
  }
  if (od < s.length) out.push(s.slice(od));
  return out;
}
/* names an agent calls only in the feature wola, without „@” in the words: he sees whom the word is for all the same (16 Dec) */
function wlPozaTrescia(s) {
  const tx = String(s.cechy.tresc || '').toLowerCase();
  const w = (Array.isArray(s.cechy.wola) ? s.cechy.wola : []).filter(i => typeof i === 'string' && i.trim() && i.length < 80 && !tx.includes('@' + i.toLowerCase()));
  return w.length ? h('div', { class: 'wl-kogo' }, h('small', { text: t('woła:') }), ...w.slice(0, 8).map(i => h('span', { class: 'wl-wola', text: i }))) : null;
}
/* a word sent: the calls go to the house as the feature wola (only when there is one) */
function wlCechy(cechy) {
  const w = wlWolane(cechy.tresc, wlImiona());
  if (w.length) cechy.wola = w.slice(0, 20);
  return cechy;
}
/* drawing: text nodes with calls inside become a pill like on Discord; the rest stays as it was */
function wlWyroznij(nodes) {
  const imiona = wlImiona();
  const zrob = (n) => {
    if (typeof n === 'string' || (n && n.nodeType === 3)) {
      const tx = typeof n === 'string' ? n : n.textContent;
      if (!tx.includes('@')) return [n];
      return wlKawalki(tx, imiona).map(k => typeof k === 'string' ? document.createTextNode(k) : h('span', { class: 'wl-wola', text: k.wola }));
    }
    if (n && n.childNodes && n.childNodes.length) { const dz = [...n.childNodes]; n.textContent = ''; for (const d of dz) n.append(...zrob(d)); }
    return [n];
  };
  wlStyl();
  return nodes.flatMap(zrob);
}
function wlStyl() {
  if (document.getElementById('wl-styl')) return;
  document.head.append(h('style', { id: 'wl-styl', text: `
.wl-kogo{display:flex;flex-wrap:wrap;gap:4px;align-items:baseline;margin-top:3px;font-size:12px}.wl-kogo small{color:var(--ink-3)}
.wl-wola{background:color-mix(in srgb,var(--hand,#5865f2) 22%,transparent);color:var(--hand,#5865f2);border-radius:4px;padding:0 3px;font-weight:600}
.wl-lista{position:fixed;z-index:1000;min-width:200px;max-height:260px;overflow:auto;background:var(--plate);color:var(--ink);border:1px solid var(--rule-2);border-radius:8px;box-shadow:var(--shadow);padding:4px;font-size:14px}
.wl-lista div{padding:5px 9px;border-radius:5px;cursor:pointer}.wl-lista div.on{background:color-mix(in srgb,var(--hand,#5865f2) 20%,transparent)}
.wl-lista small{opacity:.6;margin-left:6px}` }));
}
/* the field: “@” opens the list; arrows, Enter or Tab, click, Esc; letters after “@” filter. Must be attached BEFORE the
   field's own keydown, so that Enter with the list open chooses and never sends (stopImmediatePropagation). */
function wlPole(ta) {
  wlStyl();
  let lista = null, wyb = 0, pasujace = [], start = -1;
  const zamknij = () => { if (lista) lista.remove(); lista = null; start = -1; };
  const szukaj = () => {
    const p = ta.selectionStart, przed = ta.value.slice(0, p);
    const m = /(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_ ]{0,24})$/u.exec(przed);
    if (!m) return zamknij();
    const q = m[2].toLowerCase();
    pasujace = wlImiona().filter(n => n.toLowerCase().startsWith(q) || n.toLowerCase().split(' ').some(c => c.startsWith(q)));
    if (!pasujace.length) return zamknij();
    start = p - m[2].length - 1; wyb = Math.min(wyb, pasujace.length - 1);
    rysuj();
  };
  const rysuj = () => {
    if (!lista) {
      lista = h('div', { class: 'wl-lista', role: 'listbox', 'aria-label': t('Kogo wołasz') });
      lista.addEventListener('mousedown', e => e.preventDefault()); // the field keeps focus
      document.body.append(lista);
    }
    lista.textContent = '';
    pasujace.forEach((n, i) => lista.append(h('div', { role: 'option', class: i === wyb ? 'on' : null, 'aria-selected': String(i === wyb), onclick: () => { wyb = i; wstaw(); } },
      h('span', { text: '@' + n }), n === 'Wszyscy' ? h('small', { text: t('każdy w domu') }) : null)));
    const r = ta.getBoundingClientRect(), wys = Math.min(260, pasujace.length * 30 + 10);
    lista.style.left = r.left + 'px';
    lista.style.top = (r.top - wys - 6 > 0 ? r.top - wys - 6 : r.bottom + 4) + 'px';
    const on = lista.children[wyb]; if (on) on.scrollIntoView({ block: 'nearest' });
  };
  const wstaw = () => {
    const n = pasujace[wyb]; if (!n || start < 0) return zamknij();
    const p = ta.selectionStart, ins = '@' + n + ' ';
    ta.value = ta.value.slice(0, start) + ins + ta.value.slice(p);
    const c = start + ins.length; ta.setSelectionRange(c, c);
    zamknij(); wyb = 0;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  };
  ta.addEventListener('keydown', e => {
    if (!lista) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { wyb = (wyb + (k === 'ArrowDown' ? 1 : -1) + pasujace.length) % pasujace.length; rysuj(); }
    else if ((k === 'Enter' && !e.shiftKey && !e.isComposing) || k === 'Tab') wstaw();
    else if (k === 'Escape') zamknij();
    else return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); // neither send, nor the game, nor the shell
  });
  ta.addEventListener('input', szukaj);
  ta.addEventListener('click', szukaj);
  ta.addEventListener('blur', () => setTimeout(zamknij, 120));
  return ta;
}
