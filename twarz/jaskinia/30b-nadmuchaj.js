/* ---------- the Wall, the Wall blown up, and the map: three states of one window (25 Dec 2026, Opus czatu) ----------
   Jozz, 13 Nov: „jedynie miejsce dla mnie to sciana i przegląd, który dzisiaj uważam ze powinno być jednym erkanem startowym (…) bo w ejdnym brakuje mi tego co jest w drugim”.
   „Nadmuchaj” (30c-pole.js) makes the Wall's own cards fill the window. „Mapa” and „Karty” turn the same window into the map of parcels and back: every project flies from its card to its
   parcel. Each state keeps what it had (places, notes, the eye) in the window itself, so going there and back loses nothing, and Ctrl+Z goes back like after any other step. */
const NAD_INNE = { sciana: 'mapa', mapa: 'sciana' }, nadSelektor = '.wc[data-repo], svg.map g.parcel[data-repo]';
/* a card is glass over the wall; in flight it would show every other card under it. This is the colour the eye sees: the glass laid on what is behind it */
let nadPl = null; function nadPelny(kolor, tlo) { nadPl ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }); nadPl.clearRect(0, 0, 1, 1); for (const k of [tlo, kolor]) { nadPl.fillStyle = 'transparent'; nadPl.fillStyle = k; nadPl.fillRect(0, 0, 1, 1); } const [r, g, b] = nadPl.getImageData(0, 0, 1, 1).data; return `rgb(${r}, ${g}, ${b})`; }
/* where every project stands now, in px of the screen, with its colour and its name as they are drawn */
function nadZbierz(id) {
  const rt = RT.get(id), m = new Map(), b = rt && rt.el.querySelector('.wbody'); if (!b) return m; const p = b.getBoundingClientRect(); let za = 'rgb(128, 128, 128)'; for (let e = b; e; e = e.parentElement) { const k = getComputedStyle(e).backgroundColor; if (!/^transparent$|, 0\)$|\/ 0\)$/.test(k)) { za = k; break; } }
  for (const e of rt.el.querySelectorAll(nadSelektor)) {
    const mapa = e.tagName.toLowerCase() === 'g', k = mapa ? e.querySelector('rect') || e : e, r = k.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(k), im = e.querySelector(mapa ? 'text.pname' : '.wc-name'), si = im && getComputedStyle(im), ri = im && im.getClientRects().length ? im.getBoundingClientRect() : null;
    m.set(e.dataset.repo, { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height, tlo: nadPelny(mapa ? s.fill : s.backgroundColor, za), rog: mapa ? 2 : parseFloat(s.borderTopLeftRadius) || 0, napis: im ? [...im.children].map(q => q.textContent.trim()).join('\n') || im.textContent.trim() : '', px: si && ri && !(ri.height > ri.width * 1.3 && im.textContent.trim().length > 4) ? parseFloat(si.fontSize) * (mapa ? 1 : r.width / (e.offsetWidth || r.width)) : 0, barwa: si ? (mapa ? si.fill : si.color) : '', kroj: si ? si.fontFamily : '', gr: si ? si.fontWeight : '', nx: ri ? ri.left - r.left : 0, ny: ri ? ri.top - r.top : 0, widac: r.right > p.left && r.left < p.right && r.bottom > p.top && r.top < p.bottom });
  }
  return m;
}
/* the flight: light copies travel over the window, the real thing waits under them and takes a click the whole time */
function nadLec(id, przed, od) {
  const s = cialoSila(), rt = RT.get(id); if (!s || !rt || !przed.size) return; let prob = 0; rt.el.classList.add('nad-leci');
  const koniec = () => { rt.el.classList.remove('nad-leci'); rt.el.querySelector('.nad-pole')?.remove(); };
  const rusz = () => {
    if (!RT.get(id)) return; const po = nadZbierz(id); if (!po.size && ++prob < 20) { requestAnimationFrame(rusz); return; } const b = rt.el.querySelector('.wbody'); if (!po.size || !b) { koniec(); return; }
    const W = b.clientWidth, pole = h('div', { class: 'nad-pole', 'aria-hidden': 'true', style: `left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px` }); rt.el.querySelector('.nad-pole')?.remove(); b.parentNode.append(pole); let ost = 0;
    for (const [n, z] of po) {
      const a = przed.get(n) || { ...z, x: z.x + z.w * .4, y: z.y + z.h * .4, w: z.w * .2, h: z.h * .2, px: 0 }; if (!a.widac && !z.widac) continue;
      const zwl = s < 1 ? 0 : Math.min(110, Math.hypot(a.x + a.w / 2 - od.x, a.y + a.h / 2 - od.y) / (W || 1) * 120), czas = s < 1 ? 260 : 460, k = h('div', { class: 'nad-k' }, h('span', { text: z.napis || a.napis }));
      const kl = q => ({ transform: `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`, width: q.w.toFixed(1) + 'px', height: q.h.toFixed(1) + 'px', borderRadius: q.rog + 'px' }), far = q => ({ backgroundColor: q.tlo }), pis = q => ({ color: q.barwa || 'transparent', opacity: q.px > 4 ? 1 : 0 }), nap = q => ({ transform: `translate(${q.nx.toFixed(1)}px,${q.ny.toFixed(1)}px)`, fontSize: Math.max(1, q.px).toFixed(1) + 'px' });
      pole.append(k); k.firstChild.style.fontFamily = z.kroj || a.kroj; k.firstChild.style.fontWeight = z.gr || a.gr; const o = { duration: czas, delay: zwl, easing: s < 1 ? CIALO_MIARA : cialoSprezyna(0.78), fill: 'both' }; const o2 = { duration: czas * 0.5, delay: zwl, easing: 'ease-out', fill: 'both' }; cialoAnim(k, [kl(a), kl(z)], o); cialoAnim(k, [far(a), far(z)], o2); cialoAnim(k.firstChild, [pis(a), pis(z)], o2); // the colour comes in half the way: it is the new place that grows, not a grey thing that turns green at the end
      cialoAnim(k.firstChild, [nap({ nx: 0, ny: 0, ...a }), nap({ nx: 0, ny: 0, ...z })], o); ost = Math.max(ost, czas + zwl);
    }
    setTimeout(() => { rt.el.classList.remove('nad-leci'); cialoAnim(pole, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).finished.then(koniec, koniec); setTimeout(koniec, 400); }, ost * 0.86);
  };
  requestAnimationFrame(rusz);
}
function zamienWidok(id, przycisk) {
  const w = L.wins[id], na = w && NAD_INNE[w.type]; if (!na) return; const rt = RT.get(id), b = rt && rt.el.querySelector('.wbody').getBoundingClientRect(), g = przycisk && przycisk.getBoundingClientRect(), przed = nadZbierz(id);
  przerwijZoom(id); celReki.delete(id);
  commit(na === 'mapa' ? t('projekty jako mapa') : t('projekty jako karty'), () => {
    const x = L.wins[id], { druga, ...st } = x.st || {}, d = druga && druga.t === na ? druga : { st: na === 'sciana' ? { nad: { on: 1 } } : {} }; // from the map, which fills the window, the cards come filling it too
    const stad = { t: x.type, st, ...(x.z ? { z: x.z } : {}) }; x.type = na; x.z = d.z || 1; x.st = { ...d.st, druga: stad }; bezBoku(L, id);
  });
  nadLec(id, przed, g && b ? { x: g.left + g.width / 2 - b.left, y: g.top - b.top } : { x: 0, y: 0 });
}
const mapaPrzycisk = c => h('button', { class: 'jk-tb', type: 'button', title: c.win.type === 'sciana' ? t('Te same projekty jako mapa działek: wielkość z całej roboty, kolor z ostatniego ruchu') : t('Te same projekty jako karty Ściany, z notatkami i ramkami'), onclick: e => zamienWidok(c.id, e.currentTarget) },
  icon(c.win.type === 'sciana' ? 't_mapa' : 't_sciana', 13), h('span', { class: 'lab', text: c.win.type === 'sciana' ? t('Mapa') : t('Karty') }));
const nadPrzycisk = c => { const on = !!(c.win.st && c.win.st.nad && c.win.st.nad.on);
  return h('button', { class: 'jk-tb nad-b' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), title: on ? t('Karty wracają tam, gdzie leżały na Ścianie') : t('Karty rosną z miejsca, aż wypełnią całe okno: im ważniejszy projekt, tym bardziej. Potem przestawiasz je i ciągniesz granice między nimi'),
    onclick: () => { c.commit(on ? t('Ściana z powrotem') : t('nadmuchana Ściana'), () => { const st = c.win.st; st.nad = { ...(st.nad || {}), on: on ? 0 : 1 }; }); } },
    icon(on ? 'spusc' : 'nadmuchaj', 13), h('span', { class: 'lab', text: on ? t('Spuść powietrze') : t('Nadmuchaj') })); };
Object.assign(ICONS, { nadmuchaj: 'M6 6L2.5 2.5M2.5 5.5v-3h3 M10 6l3.5-3.5M10.5 2.5h3v3 M6 10l-3.5 3.5M2.5 10.5v3h3 M10 10l3.5 3.5M13.5 10.5v3h-3', spusc: 'M2.5 2.5L6 6M6 3v3H3 M13.5 2.5L10 6M10 3v3h3 M2.5 13.5L6 10M6 13v-3H3 M13.5 13.5L10 10M10 13v-3h3' });
