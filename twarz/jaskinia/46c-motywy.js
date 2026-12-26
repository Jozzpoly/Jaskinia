/* ---------- his own themes (25 Dec 2026, Opus czatu) ----------
   Jozz, 18 Nov 21:34: „Presety bedę robił ja sam (…) ważne abym mógł w prosty intuicyjny i ergonomiczny sposob wziąść default przygotowany i zarzadzany przez was,
   skopiować, nazwać swoim i w dowolny sposub ustawiać pod swoje wymogi, całkowicie zepsuć poprawić, częśc wyjebać xD, jak znajdę interesujacy dla mnie układ zapisuje i
   pozniej mogę niszczyć dalej z możliwoscią powrotu do defaultu tego nowego presetu”. Layouts have worked like this since 8 December („Zapisz ten układ”, „Przywróć…”,
   „Powiel”). The look did not: four themes of ours, one tuning over each, and a file to carry it (the review of the week, 25 Dec).
   So a theme of his is a copy with a name: prefs.motywy, id -> { n, baza, scheme, life, zap }. While it is on (prefs.motyw) the sliders, the brightness and the life colours
   move only it; „Zapisz” makes what he sees the place he returns to, „Wróć do zapisanego” goes back there. The one it grew from stays as it was, and we may go on improving
   it: a theme of his is that theme with his tuning over it. It goes with him to every device (46b-ustawienia.js). */
const motywTu = () => obj(prefs.motywy)[prefs.motyw] || null;
const motywNazwa = () => (motywTu() ? motywTu().n : t(THEMES[prefs.theme]?.name || prefs.theme));
const motywZywy = id => { const m = prefs.motywy[id]; return { scheme: m.scheme, life: m.life, stroj: { ...obj(prefs.stroj)[id] } }; };
const motywUloz = x => JSON.stringify([x.scheme, x.life, Object.entries(x.stroj).sort((a, b) => (a[0] < b[0] ? -1 : 1))]);
const motywRuszony = id => motywUloz(motywZywy(id)) !== motywUloz(prefs.motywy[id].zap);
/* one change of the themes: what is on is drawn, kept, and he can take the step back from the word about it */
function motywZmien(f) {
  const przed = { motywy: clone(obj(prefs.motywy)), stroj: clone(obj(prefs.stroj)), motyw: prefs.motyw, wspolne: prefs.wspolne, theme: prefs.theme, scheme: prefs.scheme, life: prefs.life };
  const wloz = x => { // `wspolne`: the brightness and the life colours our themes had when he went to one of his; they wait there for him
    if (x.motyw && !x.wspolne) x.wspolne = { scheme: przed.scheme, life: przed.life }; if (!x.motyw && x.wspolne) { x.scheme = x.wspolne.scheme; x.life = x.wspolne.life; x.wspolne = undefined; }
    if (x.wspolne) prefs.wspolne = x.wspolne; else delete prefs.wspolne; for (const k of ['motywy', 'stroj']) if (Object.keys(x[k]).length) prefs[k] = x[k]; else delete prefs[k]; if (x.motyw) prefs.motyw = x.motyw; else delete prefs.motyw; prefs.theme = x.theme; prefs.scheme = x.scheme; prefs.life = x.life; savePrefs(); applyLook(); setTimeout(() => B.HOOK.refresh(), 30); for (const id of allIds()) if (L.wins[id].type === 'ustawienia') refreshWin(id); };
  const x = clone(przed); f(x); wloz(x); return () => wloz(przed);
}
const MOTYWOW = 40; // as many as the preferences take (00-base.js); the next one used to vanish at the following change, without a word
function motywZrob(punkt) {
  if (Object.keys(obj(prefs.motywy)).length >= MOTYWOW) return void jtoast(t('Masz już {0} swoich motywów, więcej się nie mieści. Usuń któryś, a zrobisz następny.', MOTYWOW), { label: t('Pokaż'), act: () => openSettings('wyglad') }, 9000);
  const baza = prefs.theme;
  promptPop(null, t('Nazwa Twojego motywu'), t('{0} po mojemu', motywTu() ? motywTu().n.replace(/^Mój | po mojemu$/g, '') : motywNazwa()), v => {
    const n = String(v || '').trim().slice(0, 40); if (!n) return; let id; do id = 'm' + Array.from({ length: 7 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(''); while (obj(prefs.motywy)[id]);
    const st = { ...obj(prefs.stroj)[strojKlucz()] }, cofnij = motywZmien(x => { x.motywy[id] = { n, baza, scheme: prefs.scheme, life: prefs.life, zap: { scheme: prefs.scheme, life: prefs.life, stroj: { ...st } } }; if (Object.keys(st).length) x.stroj[id] = st; x.motyw = id; });
    jtoast(t('„{0}” jest Twój. Psuj śmiało: „Wróć do zapisanego” oddaje to, co widzisz teraz.', n), { label: t('Cofnij'), act: cofnij }, 9000);
  }, false, punkt);
}
function motywWez(id) { if (prefs.motyw !== id) motywZmien(x => { const m = x.motywy[id]; x.motyw = id; x.theme = m.baza; x.scheme = m.scheme; x.life = m.life; }); }
function motywWroc(id) { const z = prefs.motywy[id].zap, cofnij = motywZmien(x => { Object.assign(x.motywy[id], { scheme: z.scheme, life: z.life }); if (Object.keys(z.stroj).length) x.stroj[id] = { ...z.stroj }; else delete x.stroj[id]; if (x.motyw === id) { x.scheme = z.scheme; x.life = z.life; } }); jtoast(t('„{0}” wrócił do zapisanego.', prefs.motywy[id].n), { label: t('Cofnij'), act: cofnij }, 9000); }
function motywZapisz(id) { const cofnij = motywZmien(x => { x.motywy[id].zap = motywZywy(id); }); jtoast(t('„{0}” zapisany: tu będziesz wracał.', prefs.motywy[id].n), { label: t('Cofnij'), act: cofnij }, 9000); }
function motywUsun(id) { const n = prefs.motywy[id].n, cofnij = motywZmien(x => { delete x.motywy[id]; delete x.stroj[id]; if (x.motyw === id) x.motyw = undefined; }); jtoast(t('Motyw „{0}” usunięty.', n), { label: t('Cofnij'), act: cofnij }, 12000); }
function motywNazwij(id, punkt) { promptPop(null, t('Nazwa motywu'), prefs.motywy[id].n, v => { const n = String(v || '').trim().slice(0, 40); if (n && n !== prefs.motywy[id].n) motywZmien(x => { x.motywy[id].n = n; }); }, false, punkt); }
/* a card in the grid of themes: drawn in its own colours, not only in those of the theme it grew from */
function motywKarta(id) {
  const m = prefs.motywy[id], p = themePreview(m.baza); p.dataset.life = m.life;
  requestAnimationFrame(() => { if (p.isConnected) for (const [n, v] of Object.entries(strojTokeny(obj(prefs.stroj)[id] || {}, p))) p.style.setProperty(n, v); });
  return h('button', { class: 'th-card th-moj' + (prefs.motyw === id ? ' on' : ''), type: 'button', 'data-motyw': id, 'aria-pressed': String(prefs.motyw === id), onclick: () => motywWez(id), ondblclick: e => motywNazwij(id, { x: e.clientX, y: e.clientY }) },
    p, h('b', { text: m.n }), h('small', { text: t('Twój, z motywu {0}', t(THEMES[m.baza].name)) + (motywRuszony(id) ? ' · ' + t('ruszony od zapisu') : '') }));
}
/* the row under the grid: what can be done with the one that is on */
function motywPasekZ() {
  const m = motywTu(), id = prefs.motyw, g = (ic, tx, act, o = {}) => h('button', { class: 'jk-tb', type: 'button', ...o, onclick: e => act({ x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 }) }, icon(ic, 13), h('span', { text: tx }));
  if (!m) return h('div', { class: 'stj-akcje th-pasek' }, g('plus', t('Zrób z tego swój motyw'), motywZrob, { 'data-m': 'zrob' }), h('small', { text: t('Kopia z Twoją nazwą: stroisz ją, psujesz i wracasz do zapisanej.') }));
  const r = motywRuszony(id);
  return h('div', { class: 'stj-akcje th-pasek' }, g('save', t('Zapisz „{0}”', m.n), () => motywZapisz(id), { disabled: !r, 'data-m': 'zapisz' }), g('reset', t('Wróć do zapisanego'), () => motywWroc(id), { disabled: !r, 'data-m': 'wroc' }), g('pencil', t('Zmień nazwę'), pt => motywNazwij(id, pt), { 'data-m': 'nazwa' }), g('copy', t('Skopiuj'), motywZrob, { 'data-m': 'kopia' }), g('trash', t('Usuń'), () => motywUsun(id), { 'data-m': 'usun' }));
}
/* a slider moved: the row says at once that there is something to save */
function motywPasek() { for (const p of document.querySelectorAll('.th-pasek')) p.replaceWith(motywPasekZ()); }
