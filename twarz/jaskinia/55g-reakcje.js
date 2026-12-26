/* Reakcje pod słowami (16 XII 2026, jego „reakcje, proste emoty, jak w komunikatorach”).
   Reakcja to zwykłe słowo/1: tresc = emotka, odpowiada_na = słowo, dotyczy jak tamto, reakcja: true. Zdjęcie to
   odłożenie własnej reakcji. Wątek (rzZloz) i trasa rozmowy (worker/rozmowa.mjs) reakcji nie liczą jako słów.
   Agent reaguje tak samo: kładzie słowo/1 z tymi cechami. */
// 😠 🤬 💀: Jozz, 26 XII, 12:32: „czemu nie ma reakcji, złość, rage …”. Dobrymi emotkami nie da się powiedzieć, że coś go wkurzyło
const RZ_EMOTKI = ['👍', '❤️', '😂', '🔥', '😮', '🤔', '👀', '✅', '😠', '🤬', '💀'];
const rzJestReakcja = (s) => !!(s && s.cechy && s.cechy.reakcja === true);
/* reakcje na jedno słowo: [[emotka, [słowa]]] w kolejności pierwszego pojawienia się */
function rzReakcjeNa(id) {
  const m = new Map();
  for (const s of [...RZ.slowa.values()].sort((a, b) => (a.utworzono < b.utworzono ? -1 : 1)))
    if (rzJestReakcja(s) && s.cechy.odpowiada_na === id) { const e = String(s.cechy.tresc).slice(0, 16); if (!m.has(e)) m.set(e, []); m.get(e).push(s); }
  return [...m.entries()];
}
function rzReakcjeStyl() {
  if (document.getElementById('rz-re-styl')) return;
  document.head.append(h('style', { id: 'rz-re-styl', text: `
.rz-re{display:flex;flex-wrap:wrap;gap:4px;margin:3px 0 1px}
.rz-re button.rz-kap{font:inherit;font-size:12px;line-height:18px;padding:0 7px;border-radius:10px;border:1px solid var(--rule-2,var(--rule,#8884));background:var(--plate-2,transparent);color:var(--ink,inherit);cursor:pointer}
.rz-re button.rz-kap.moja{border-color:var(--hand,#6aa0ff);background:color-mix(in srgb,var(--hand,#6aa0ff) 18%,transparent)}
.rz-re button.rz-kap b{font-weight:600;margin-left:3px}
.rz-s{position:relative}
.rz-s .rz-re-g{position:absolute;top:-11px;right:6px;z-index:2;opacity:0;transition:opacity .12s;font-size:12px;line-height:18px;padding:0 6px;border-radius:9px;border:1px solid var(--rule-2,var(--rule,#8884));background:var(--plate,#222);color:var(--ink-2,inherit);box-shadow:var(--shadow,0 2px 8px #0003);cursor:pointer}
.rz-s .rz-re-g:hover{color:var(--ink,inherit);border-color:var(--hand,#6aa0ff)}
.rz-s:hover .rz-re-g,.rz-s .rz-re-g:focus-visible,.rz-s.rz-wybor .rz-re-g{opacity:1}
.rz-wyb{display:flex;gap:2px;padding:3px 4px;margin:3px 0;border-radius:12px;border:1px solid var(--rule-2,var(--rule,#8884));background:var(--plate,#222);color:var(--ink,inherit);width:max-content;box-shadow:var(--shadow,0 4px 14px #0004)}
.rz-wyb button{font-size:18px;line-height:24px;width:30px;border:0;background:none;cursor:pointer;border-radius:8px}
.rz-wyb button:hover,.rz-wyb button:focus-visible{background:var(--plate-2,#8883)}
` }));
}
function rzReaguj(s, emotka, moja) {
  if (!miejsceJa) { if (typeof logEv === 'function') logEv(t('rozmowa: gość próbował reagować')); alert(t('Reaguje tu właściciel. Wejdź swoim linkiem albo odciskiem.')); return; }
  const op = 'jk-re-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const cialo = moja
    ? { op, co: 'odloz', rzecz: moja.id, wersja: 'dowolna', powod: 'zdjęta reakcja' }
    : { op, co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: emotka, odpowiada_na: s.id, dotyczy: (Array.isArray(s.cechy.dotyczy) ? s.cechy.dotyczy : []).slice(0, 20), reakcja: true } };
  fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(cialo), signal: AbortSignal.timeout(12000) })
    .then(r => { if (!r.ok) console.warn('reakcja: dom oddał', r.status); })
    .catch(e => console.warn('reakcja:', e))
    .finally(() => rzCzytaj(true));
}
/* wołane ze slowoEl (55c): kapsułki pod słowem, guzik z buźką przy najechaniu i zwykły guzik w rzędzie akcji */
function rzReakcjeEl(s, el, ak) {
  rzReakcjeStyl();
  const grupy = rzReakcjeNa(s.id);
  if (grupy.length) {
    const rzad = h('div', { class: 'rz-re' });
    for (const [e, lista] of grupy) {
      const moja = lista.find(x => rzAutor(x).ja);
      const kto = [...new Set(lista.map(x => rzAutor(x).imie))].join(', ');
      rzad.append(h('button', { type: 'button', class: 'rz-kap' + (moja ? ' moja' : ''), 'data-moja': moja ? moja.id : null, title: kto + (moja ? ' · ' + t('klik zdejmuje Twoją') : ''), 'aria-label': t('{0} od: {1}', e, kto), onclick: () => rzReaguj(s, e, moja || null) },
        e, h('b', { text: String(lista.length) })));
    }
    el.append(rzad); // ak dołącza slowoEl zaraz po tym wywołaniu, więc kapsułki stoją nad rzędem akcji
  }
  const otworz = (ev) => {
    ev.stopPropagation();
    const byl = el.querySelector('.rz-wyb');
    if (byl) { byl.remove(); el.classList.remove('rz-wybor'); return; }
    const wyb = h('div', { class: 'rz-wyb', role: 'menu', 'aria-label': t('Reakcja') });
    for (const e of RZ_EMOTKI) wyb.append(h('button', { type: 'button', role: 'menuitem', text: e, title: e, onclick: () => {
      const moja = (grupy.find(g => g[0] === e) || [null, []])[1].find(x => rzAutor(x).ja);
      wyb.remove(); el.classList.remove('rz-wybor'); rzReaguj(s, e, moja || null);
    } }));
    wyb.addEventListener('keydown', k => { if (k.key === 'Escape') { wyb.remove(); el.classList.remove('rz-wybor'); } });
    (ak.parentNode === el ? el.insertBefore(wyb, ak) : el.append(wyb)); el.classList.add('rz-wybor');
    wyb.querySelector('button').focus();
  };
  el.append(h('button', { type: 'button', class: 'rz-re-g', title: t('Reakcja'), 'aria-hidden': 'true', tabindex: '-1', text: '☺+', onclick: otworz }));
  ak.append(h('button', { type: 'button', class: 'rz-re-ak', text: t('Reaguj'), title: t('Emotka pod tym słowem'), onclick: otworz }));
}
