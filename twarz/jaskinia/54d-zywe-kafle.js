/* ---------- Żywe kafle i czas na pulpicie (25 XII 2026) ----------
   Jozz, 19 XII: nowe rzeczy mają dziedziczyć „przez sam fakt architektury (…) jej interfacu, jej wyglado, mesistosci”; 16 XI: przełącznik „nadmuchiwał by wszystkie projekty”.
   A thing laid on a desk is an icon, and given room it lives: a window kind shows what that window shows, drawn by the same TYPES renderer into a window of its own that is in
   no layout (not in L.wins, not saved, no undo), inert behind glass, so the tile stays one thing to grab. Muse, 24 XII 23:36: „pulpit ma pamiętać czas i następny ruch,
   nie tylko miejsca”: a thing somebody else changed since he last opened it has an amber dot, a thing that waits for him has a number. */
const ZK = { all: new Set(), blisko: null, ile: 0, t: 0, czas: 0, rzeczy: new Map() };
const ZK_MAX = 8, ZK_WEJDZ = [220, 140], ZK_WYJDZ = [200, 124], ZK_PRZERWA = 4000, ZK_WIEDZA = 30e3;
const ZK_SEEN = 'jaskinia:pulpit:spojrzenie', ZK_PASEK = 'jaskinia:pulpit:linijka';
const zkCiezkie = new Set(['gra', 'przestrzen', 'przyrzad', 'materialy', 'wejscia', 'wybor']);
/* what a kind needs to say its newest without a hand in it */
const ZK_STAN_OKNA = {
  rozmowa: st => Object.defineProperty(st, 'watek', { enumerable: true, set() {}, get() {
    let o = null; for (const w of rzWatki()) if (w.ost && !w.cicho && (!o || w.ost.utworzono > o.ost.utworzono)) o = w; return o ? o.k : null; } }),
  czeka: st => { st.pozniej = Object.fromEntries([...czPozniej()].map(id => [id, 1])); },
};
const zkJson = (k, d) => { try { const v = JSON.parse(lsGet(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const zkRodzaj = w => {
  if (!w || w.r !== 'okno') return null;
  if (w.okno === 'notatki') return 'notatki';
  const T = TYPES[w.okno]; return !T || T.ext || T.okno || zkCiezkie.has(w.okno) ? null : w.okno;
};
const zkMozliwy = w => !!zkRodzaj(w);
/* „14:20”, „wczoraj 14:20”, „3 dni temu” */
function zkKiedy(ms) {
  if (!ms) return '';
  const d = new Date(ms), dzis = new Date(), godz = d.toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === dzis.toDateString()) return godz;
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return t('wczoraj {0}', godz);
  return ago(Math.round(ms / 1000));
}
const zkOsoba = (utworzyl, od) => { const a = rzAutor({ cechy: { od: od || '' }, utworzyl }); return { kto: a.imie, ja: a.ja }; };
/* a thing of the house that no list in the page holds (a tool, a picture, a desk, a word): read once, again only when the house moved and half a minute passed */
function zkRzecz(id) {
  let x = ZK.rzeczy.get(id);
  if (!x) { if (ZK.rzeczy.size >= 40) return null; ZK.rzeczy.set(id, x = { r: null, t: 0, stare: true }); }
  if (x.stare && !x.wait && hasMiejsce() && Date.now() - x.t > ZK_WIEDZA) {
    x.stare = false; x.t = Date.now();
    x.wait = rzGet('/api/srodowisko/rzecz?id=' + id).then(({ d }) => { if (d && d.rzecz) { x.r = d.rzecz; zkZaplanuj(); } }).catch(() => {}).finally(() => { x.wait = null; });
  }
  return x.r;
}
/* when a laid thing last moved and by whose hand, and how many things in it wait for him */
function zkWiedza(w) {
  const nic = { kiedy: 0, kto: '', ja: false, czeka: 0 };
  if (!w) return nic;
  if (w.r === 'teczka') return arr(w.w).map(x => zkWiedza(x.co || x)).reduce((a, b) => ({ ...(b.kiedy > a.kiedy && !b.ja ? b : a), czeka: a.czeka + b.czeka }), nic);
  if (w.r === 'gra') { const r = R[w.repo]; return r && r.last_ts ? { ...nic, kiedy: r.last_ts * 1000 } : nic; }
  if (w.r === 'okno') {
    if (miejsceJa !== true) return nic;
    if (w.okno === 'rozmowa') { const l = doCiebie(), o = l[l.length - 1]; return { ...nic, czeka: l.length, kiedy: o ? Date.parse(o.s.utworzono) : 0, kto: o ? o.a.imie : '' }; }
    if (w.okno === 'czeka') { const p = czPozniej(), l = [...(CZ.surowe || []), ...(CZ.prosby || [])].filter(x => !p.has(x.id)); return { ...nic, czeka: l.length, kiedy: Math.max(0, ...l.map(x => x.kiedy || 0)) }; }
    if (w.okno === 'nowe') { const l = coNowego().rzeczy, o = l.reduce((a, b) => (!a || b.kiedy > a.kiedy ? b : a), null); return o ? { ...nic, kiedy: o.kiedy, kto: o.kto || '' } : nic; }
    return nic;
  }
  if (w.r !== 'rzecz') return nic;
  let czeka = 0;
  if (w.k === 'kanal') {
    const l = doCiebie().filter(x => x.w.k === w.id), watek = rzWatki().find(x => x.k === w.id), o = watek && watek.ost;
    czeka = l.length;
    if (o) return { ...zkOsoba(o.utworzyl, o.cechy.od), kiedy: Date.parse(o.utworzono) || 0, czeka };
  }
  const praca = w.k === 'siedlisko' ? (PRACE.lista || []).find(x => x.id === w.id) : null;
  const r = praca || zkRzecz(w.id);
  if (!r) return { ...nic, czeka };
  const zm = r.zmieniono && r.zmieniono !== r.utworzono;
  return { ...zkOsoba((zm && r.zmienil) || r.utworzyl, zm ? '' : r.cechy && r.cechy.od), kiedy: Date.parse(r.zmieniono || r.utworzono) || 0, czeka };
}
/* his last look: per thing the moment he opened it (or first saw it here); a thing first seen now counts from when he last left a desk */
const zkWidziane = () => zkJson(ZK_SEEN, {});
const ZK_BYLEM = (() => { const p = zkWidziane(); return p._ost || 0; })();
function zkOd(id) {
  const p = zkWidziane(); if (p[id]) return p[id];
  p[id] = ZK_BYLEM || Date.now(); lsSet(ZK_SEEN, JSON.stringify(p)); return p[id];
}
function zkOtwarty(id) { const p = zkWidziane(); p[id] = Date.now(); lsSet(ZK_SEEN, JSON.stringify(p)); zkZaplanuj(0); }
function zkOdchodze() { if (!ZK.all.size) return; const p = zkWidziane(); p._ost = Date.now(); lsSet(ZK_SEEN, JSON.stringify(p)); }
addEventListener('pagehide', zkOdchodze);

/* the window behind the glass: its own state, no layout, nothing saved; what it asks to be done does not get done */
function zkWirtualne(typ, host, vid) {
  const T = TYPES[typ], zoomer = h('div', { class: 'wz' }), body = h('div', { class: 'wbody' }, zoomer);
  const box = h('div', { class: 'win zk-win' + (T.fill ? ' fill' : ''), 'data-type': typ, inert: true }, body);
  host.append(box);
  const win = { type: typ, st: {}, z: 1, pin: null };
  ZK_STAN_OKNA[typ]?.(win.st);
  const sprzataj = []; let zywe = true, czeka = 0, rozm = '';
  const nic = () => {};
  const ctx = () => {
    const w = body.clientWidth, hh = body.clientHeight, z = +zoomer.style.zoom || 1, repo = T.follows ? R[store.sel] : null;
    return { id: vid, podglad: true, get win() { return win; }, L: { wins: {}, floats: [], closed: [], stats: L.stats }, size: { w: w / z, h: hh / z }, repo, z, phone,
      selName: () => store.sel, select: nic, save: nic, commit: nic, setType: nic, pickProject: nic, setStats: nic, view: () => null, setView: nic, busy: nic, onSel: nic, onSt: nic,
      onDispose: f => sprzataj.push(f), panelT: nic, openType: nic, rerender: () => { clearTimeout(czeka); czeka = setTimeout(rysuj, 400); }, dropOver: () => null, drop: nic, overOther: () => true };
  };
  const czysc = () => { for (const f of sprzataj.splice(0)) { try { f(); } catch (e) { console.error(e); } } zoomer.replaceChildren(); };
  function rysuj() {
    if (!zywe || !box.isConnected || !body.clientWidth) return;
    const top = body.scrollTop;
    czysc(); rozm = body.clientWidth + 'x' + body.clientHeight;
    zoomer.style.zoom = String(Math.round(clamp(body.clientWidth / 400, 0.78, 1) * 100) / 100);
    let po = null;
    try { po = T.render(zoomer, ctx()); } catch (e) { console.error(e); zoomer.replaceChildren(h('p', { class: 'jk-empty', text: t('To okno nie dało się narysować: {0}', e.message) })); }
    fixIds(zoomer, vid);
    requestAnimationFrame(() => { if (!zywe) return; try { po?.(); } catch (e) { console.error(e); } body.scrollTop = top; });
  }
  rysuj();
  return {
    rysuj,
    // a kind that keeps itself up to date is left alone; the others are drawn anew when the data move, and those drawn for their size when the size does
    dane() { if (!T.live) rysuj(); },
    rozmiar() { if (body.clientWidth + 'x' + body.clientHeight === rozm) return; clearTimeout(czeka); czeka = setTimeout(() => { if (!zywe) return; if (T.sized || T.zoomKey || Math.abs(body.clientWidth - parseInt(rozm, 10)) > 60) rysuj(); else rozm = body.clientWidth + 'x' + body.clientHeight; }, 350); },
    zniszcz() { zywe = false; clearTimeout(czeka); czysc(); box.remove(); },
  };
}
/* notes are an editor, so the tile shows the newest of them as words */
function zkNotatki(host) {
  const box = h('div', { class: 'zk-notatka' });
  host.append(box);
  const rysuj = () => {
    const l = Object.entries(obj(store.notes)).map(([id, n]) => ({ id, tekst: String((n && n.text) || ''), kiedy: (n && (n.updated || n.ts)) || 0 })).filter(n => n.tekst.trim()).sort((a, b) => b.kiedy - a.kiedy);
    box.replaceChildren(...(l.length ? l.slice(0, 4).map(n => h('p', { text: n.tekst.slice(0, 600) })) : [h('p', { class: 'jk-empty', text: t('Jeszcze nic tu nie zapisałeś.') })]));
  };
  rysuj();
  return { rysuj, dane: rysuj, rozmiar() {}, zniszcz() { box.remove(); } };
}
/* eight live at once, only those in sight; one that is live keeps its place */
function zkPrzydziel() {
  let zyje = [...ZK.all].filter(k => k.okno).length;
  for (const k of ZK.all) if (k.okno && !(k.chce && k.widac)) { k.okno.zniszcz(); k.okno = null; zyje--; k.kb.classList.remove('zk-zywy'); }
  for (const k of ZK.all) {
    if (k.okno || !k.chce || !k.widac || zyje >= ZK_MAX || document.hidden) continue;
    k.kb.classList.add('zk-zywy'); zyje++;
    k.okno = k.typ === 'notatki' ? zkNotatki(k.host) : zkWirtualne(k.typ, k.host, 'zk-' + k.id.replace(/[^a-z0-9]/gi, '-') + '-' + ++ZK.ile);
  }
}
/* the badge, the sentence and the line that says who touched it */
function zkZnaki(k) {
  const x = zkWiedza(k.wpis), od = zkOd(k.id), ruszone = !x.ja && x.kiedy > od && x.kiedy <= Date.now() + 36e5;
  k.stan = { czeka: x.czeka, ruszone: ruszone && !x.czeka };
  const [w, hh] = k.r, maly = w < 40 || hh < 30;
  const znak = maly ? '' : x.czeka ? String(x.czeka > 99 ? '99+' : x.czeka) : ruszone ? '·' : '';
  if (k.znak.dataset.z !== znak) { k.znak.dataset.z = znak; k.znak.hidden = !znak; k.znak.textContent = x.czeka ? znak : ''; k.znak.className = 'zk-znak' + (x.czeka ? ' ile' : ''); }
  const kto = x.kto && x.kto !== t('agent') ? x.kto : '', kiedy = zkKiedy(x.kiedy);
  const zmiana = x.czeka ? (k.wpis.r === 'okno' && k.wpis.okno === 'czeka' ? tn(x.czeka, 'rzecz czeka na Ciebie', 'rzeczy czekają na Ciebie', 'rzeczy czeka na Ciebie') : tn(x.czeka, 'słowo do Ciebie', 'słowa do Ciebie', 'słów do Ciebie'))
    : ruszone ? [kto, kiedy].filter(Boolean).join(', ') : '';
  const pelne = ruszone && !x.czeka ? t(k.wpis.r === 'okno' ? 'nowe: {0}' : 'zmienione: {0}', zmiana) : zmiana;
  // a window that lives already says its own; a picture or a game says who touched it last, an icon only what is new
  const duzy = w >= 190 && hh >= 130, stopka = k.okno ? '' : duzy && (k.wpis.r === 'rzecz' || k.wpis.r === 'gra') ? pelne || [kto, kiedy].filter(Boolean).join(', ') : w >= 190 ? pelne : w >= 120 && hh >= 100 ? zmiana : '';
  if (k.zdanie.textContent !== stopka) { k.zdanie.textContent = stopka; k.zdanie.hidden = !stopka; }
  k.zdanie.classList.toggle('nowe', !!(ruszone || x.czeka)); k.kb.classList.toggle('zk-zdanie', !!stopka);
  k.kb.title = [k.tytul, pelne].filter(Boolean).join('\n');
}
/* one quiet line per desk, only when there is something: a click lights those things up, the cross puts it away until something new comes */
function zkLinijki() {
  const pulpity = new Map();
  for (const k of ZK.all) { const p = k.kb.isConnected && k.kb.closest('.prz'); if (!p) continue; if (!pulpity.has(p)) pulpity.set(p, []); pulpity.get(p).push(k); }
  for (const el of document.querySelectorAll('.zk-linijka')) if (!pulpity.has(el.closest('.prz'))) el.remove();
  for (const [p, l] of pulpity) {
    const r = l.filter(k => k.stan?.ruszone), c = l.filter(k => k.stan?.czeka), ile = c.reduce((a, k) => a + k.stan.czeka, 0);
    const znak = [...r.map(k => k.id), ...c.map(k => k.id + ':' + k.stan.czeka)].sort().join();
    let el = p.querySelector('.zk-linijka');
    if (!znak || lsGet(ZK_PASEK) === znak) { el?.remove(); continue; }
    // it stands in the desk's own lower strip, where it covers no tile; a desk without the strip (a phone) has it at its lower edge
    const pas = p.querySelector('.prz-dol'), dom = pas && pas.offsetHeight ? pas : p;
    if (el && el.dataset.znak === znak && el.parentElement === dom) continue;
    const tekst = t('od Twojej wizyty: {0}', [r.length ? tn(r.length, 'rzecz ruszona', 'rzeczy ruszone', 'rzeczy ruszonych') : '', ile ? tn(ile, 'czeka na Ciebie', 'czekają na Ciebie', 'czeka na Ciebie') : ''].filter(Boolean).join(', '));
    const nowy = h('div', { class: 'zk-linijka', 'data-znak': znak },
      h('button', { type: 'button', class: 'zk-l-t', title: t('Pokaż, które'), onclick: () => { for (const k of ZK.all) if (p.contains(k.kb) && (k.stan?.ruszone || k.stan?.czeka)) { k.kb.classList.remove('zk-blysk'); void k.kb.offsetWidth; k.kb.classList.add('zk-blysk'); } } }, h('i', { 'aria-hidden': 'true' }), tekst),
      h('button', { type: 'button', class: 'zk-l-x', title: t('Schowaj do następnej zmiany'), 'aria-label': t('Schowaj do następnej zmiany'), onclick: () => { lsSet(ZK_PASEK, znak); zkZaplanuj(0); } }, icon('close', 11)));
    for (const n of ['pointerdown', 'dblclick', 'contextmenu']) nowy.addEventListener(n, e => e.stopPropagation());
    el?.remove(); if (dom === p) p.append(nowy); else dom.prepend(nowy);
  }
}
function zkOdswiez() {
  ZK.t = 0; if (document.hidden) return;
  ZK.czas = Date.now();
  for (const k of ZK.all) { try { k.okno?.dane(); zkZnaki(k); } catch (e) { console.error(e); } }
  zkPrzydziel(); zkLinijki();
}
/* no timer runs by itself: something has to happen, and then at most once in a few seconds */
function zkZaplanuj(za) {
  if (document.hidden) return;
  const ma = za ?? Math.max(300, ZK_PRZERWA - (Date.now() - ZK.czas));
  if (ZK.t && za === undefined) return;
  clearTimeout(ZK.t); ZK.t = setTimeout(zkOdswiez, ma);
}
let zkSluchaJuz = false;
function zkSluchaj() {
  if (zkSluchaJuz) return; zkSluchaJuz = true;
  let prace = 0;
  const dom = () => { for (const x of ZK.rzeczy.values()) x.stare = true; // works lie in a list of their own: read again, at most once in half a minute, only while one is on a desk
    if (!document.hidden && Date.now() - prace > ZK_WIEDZA && [...ZK.all].some(k => k.wpis.k === 'siedlisko')) { prace = Date.now(); praceCzytaj(true)?.then(() => zkZaplanuj()).catch(() => {}); }
    zkZaplanuj(); };
  document.addEventListener('jk:akt', dom); document.addEventListener('jk:na-zywo', dom); document.addEventListener('jk:stan', () => zkZaplanuj()); document.addEventListener('jk:wlasciciel', () => zkZaplanuj(1500));
  document.addEventListener('visibilitychange', () => { if (document.hidden) zkOdchodze(); else zkZaplanuj(400); });
  const po = () => zkZaplanuj();
  if (typeof RZ !== 'undefined') RZ.rysuj.add(po); if (typeof PRACE !== 'undefined') PRACE.rysuj.add(po); if (typeof CZ !== 'undefined') CZ.rysuj.add(po); if (typeof PULPITY !== 'undefined') PULPITY.rysuj.add(po);
  if (typeof readGuests === 'function') readGuests().then(po).catch(() => {});
}
/* The engine makes one for every thing laid on a desk (wyglad.mjs) and tells it the size the thing has on the screen. */
function zywyKafel(wpis, kb, { id }) {
  if (wpis.r === 'pulpit') return glKafel(wpis, kb); // a desk on a desk (59g-glebia.js)
  zkStyl(); zkSluchaj();
  const host = h('div', { class: 'zk-tresc', 'aria-hidden': 'true' }), glowa = h('div', { class: 'zk-glowa', 'aria-hidden': 'true' }), zdanie = h('div', { class: 'zk-zd', hidden: true }), znak = h('i', { class: 'zk-znak', hidden: true, 'aria-hidden': 'true' });
  kb.append(glowa, host, zdanie, znak);
  const k = { id, kb, host, znak, zdanie, wpis, typ: zkRodzaj(wpis), chce: false, widac: false, okno: null, stan: null, r: [0, 0], tytul: '' };
  const naglowek = () => {
    const o = startOpisz(k.wpis); k.tytul = o.nazwa || '';
    glowa.replaceChildren(k.typ ? icon(TYPES[k.wpis.okno].glyph, 13) : '', h('b', { text: o.nazwa || '' }));
  };
  naglowek();
  ZK.all.add(k);
  ZK.blisko ||= typeof IntersectionObserver === 'function' ? new IntersectionObserver(l => { for (const x of l) for (const q of ZK.all) if (q.kb === x.target) q.widac = x.isIntersecting && x.intersectionRatio > 0; zkPrzydziel(); }) : null;
  if (ZK.blisko) ZK.blisko.observe(kb); else k.widac = true;
  if (wpis.r === 'rzecz' && wpis.k === 'siedlisko') praceCzytaj()?.then(() => zkZaplanuj()).catch(() => {});
  return {
    wpis(w) { if (JSON.stringify(w) === JSON.stringify(k.wpis)) return; k.wpis = w; const typ = zkRodzaj(w); if (typ !== k.typ) { k.okno?.zniszcz(); k.okno = null; kb.classList.remove('zk-zywy'); k.typ = typ; } naglowek(); zkZaplanuj(); },
    rozmiar(w, hh) {
      k.r = [w, hh];
      const chce = !!k.typ && (k.chce ? w >= ZK_WYJDZ[0] && hh >= ZK_WYJDZ[1] : w >= ZK_WEJDZ[0] && hh >= ZK_WEJDZ[1]);
      if (chce !== k.chce) { k.chce = chce; queueMicrotask(() => { zkPrzydziel(); zkZnaki(k); }); } else k.okno?.rozmiar();
      zkZnaki(k); zkZaplanuj();
    },
    odswiez: () => zkZaplanuj(0),
    zniszcz() { ZK.blisko?.unobserve(kb); k.okno?.zniszcz(); k.okno = null; ZK.all.delete(k); host.remove(); glowa.remove(); zdanie.remove(); znak.remove(); kb.classList.remove('zk-zywy', 'zk-zdanie'); zkZaplanuj(); },
  };
}
function zkStyl() {
  if (document.getElementById('jk-zk-styl')) return;
  document.head.append(h('style', { id: 'jk-zk-styl', text: `
.jk .zk-glowa,.jk .zk-tresc{display:none}
.jk .prz-kb.zk-zywy>.zk-glowa{position:absolute;inset:0 0 auto 0;height:24px;display:flex;align-items:center;gap:6px;padding:0 34px 0 10px;font-size:12px;color:var(--ink-2);border-bottom:1px solid var(--rule);overflow:hidden;white-space:nowrap}
.jk .prz-kb.zk-zywy>.zk-glowa b{overflow:hidden;text-overflow:ellipsis;font-weight:700}
.jk .prz-kb.zk-zywy>.zk-tresc{display:block;position:absolute;inset:25px 0 0 0;overflow:hidden;pointer-events:none;color:var(--ink);text-align:left}
.jk .prz-kb.zk-zywy{background:var(--ground-2)!important;color:var(--ink)!important;box-shadow:inset 0 0 0 1px var(--rule-2),0 8px 18px -10px rgba(0,0,0,.55)}
.jk .prz-kb.zk-zywy>.prz-pol-in,.jk .prz-kb.zk-zywy>.prz-pol-ob{display:none}
.jk .prz-kb.zk-zywy>.prz-pol-ot{top:1px;right:3px;z-index:3;height:22px;width:26px}
.jk .zk-tresc>.win.zk-win{position:absolute;inset:0;border:0;border-radius:0;background:transparent;box-shadow:none;container:frame / inline-size}
.jk .zk-win>.wbody{height:100%;overflow:hidden}
/* behind the glass nothing can be typed or pressed, so the fields and bars for it give their room to what they were about */
.jk .zk-win .rz-pole,.jk .zk-win .rz-dol,.jk .zk-win .rz-w>.rz-stol>.rz-pisz,.jk .zk-win .pn-u,.jk .zk-win .pn-h,.jk .zk-win .cn-fl,.jk .zk-win .cn-dane,.jk .zk-win .rz-l-gor,.jk .zk-win .rz-wstecz,.jk .zk-win .w2-zbar,.jk .zk-win .w2-mini,.jk .zk-win .w2-read,.jk .zk-win .rz-gl button{display:none!important}
.jk .zk-notatka{padding:8px 12px;display:grid;gap:8px;align-content:start;overflow:hidden;height:100%;box-sizing:border-box;font-size:13px;line-height:1.45}.jk .zk-notatka p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.jk .zk-znak{position:absolute;left:6px;top:6px;width:11px;height:11px;border-radius:50%;background:var(--hand);box-shadow:0 0 0 2px var(--ground);z-index:4;pointer-events:none}
.jk .zk-znak.ile{width:auto;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;display:grid;place-items:center;font:700 11px/1 var(--font-text,inherit);font-style:normal;color:#1a1306}
.jk .zk-znak[hidden]{display:none}
.jk .prz-kb.zk-zywy>.zk-znak{left:auto;right:32px;top:3px}
.jk .prz-kb.zk-zywy>.zk-znak:not(.ile){top:7px}
.jk .zk-zd{position:absolute;left:0;right:0;bottom:0;padding:3px 8px;font-size:11.5px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;background:color-mix(in srgb,var(--ground) 82%,transparent);color:var(--ink-2);z-index:3;pointer-events:none}
.jk .zk-zd[hidden]{display:none}.jk .zk-zd.nowe{color:var(--ink);box-shadow:inset 0 2px 0 var(--hand)}
.jk .prz-kb.zk-zdanie>.prz-pol-in{padding-bottom:18px}
.jk .prz-kb.zk-blysk{animation:zk-blysk 1.6s ease-out}@keyframes zk-blysk{0%,55%{outline:3px solid var(--hand);outline-offset:3px}100%{outline:3px solid transparent;outline-offset:6px}}
.jk[data-motion="less"] .prz-kb.zk-blysk{animation-timing-function:step-end}
.jk .prz-dol>.zk-linijka{position:static;transform:none;flex:0 1 auto;min-width:0;height:20px;padding:0;border:0;background:none;color:var(--ink)}.jk .prz-dol>.zk-linijka button{font-size:11.5px;padding:1px 6px}
.jk .zk-linijka{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:2px;max-width:calc(100% - 24px);padding:2px 3px 2px 4px;border-radius:999px;background:var(--plate);border:1px solid var(--rule);font-size:12px;color:var(--ink-2);white-space:nowrap}
.jk .zk-linijka button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;border-radius:999px;display:flex;align-items:center;gap:7px;padding:2px 7px}
.jk .zk-linijka button:hover{color:var(--ink);background:var(--ground-2)}.jk .zk-l-t{min-width:0;overflow:hidden}.jk .zk-l-t i{width:7px;height:7px;border-radius:50%;background:var(--hand);flex:none}
.jk.phone .zk-linijka button{min-height:32px}
` }));
}
