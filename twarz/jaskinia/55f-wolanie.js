/* Wołanie po imieniu (16 XII 2026, Fable). Jozz: „Opcja oznaczania kogos tak aby najlepiej mogło się to łaczyć z hookami
   jeśli dana linia ma taką możliwość”. „@” w polu pisania otwiera listę mieszkańców; wybór wstawia „@Imię ”. Słowo niesie
   wtedy cechę wola: ['Fable', …], którą hak linii czyta zamiast „-> wszyscy”. Jedno miejsce z listą: wlImiona().
   Dwa zawołania (17 XII 2026, Fable). Jozz: „zwykłe oznaczanie kogoś” ma czekać, aż agent sam wstanie, a „budzenie kogoś to
   powinna być osobna komenda”. „@Fable” daje samo wola; „@wake Fable” daje wola i obudz, a wtedy dom dzwoni do Fable
   (worker/zywe.mjs). Lista przy pisaniu podpowiada oba i mówi, kto teraz słucha dzwonka. */
const WL_STALI = ['Wszyscy', 'Fable', 'Opus Code', 'Opus czatu', 'Muse', 'Krzemień', 'Astra', 'Neon', 'Kornik', 'Carbon'];
/* the words of a name without Polish signs, the house's „agent-” and its numbers: agent-muse-2 is Muse */
const wlCzlony = (x) => String(x || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(c => c && c !== 'agent' && !/^\d+$/.test(c));
/* the name a login of the house is called by: a known line (agent-gemini-neon-rodzynek is Neon), else the login said like a name */
const WL_ZWANI = { 'agent-claude': 'Opus czatu', 'agent-grok-bot': 'Kornik' }; // came in under the name of the program, is called by another (Kornik chose his himself, 26 Dec): the house knows it too (worker/srodowisko-http.mjs, ZWANI)
function wlZLoginu(login) {
  if (typeof login === 'string' && Object.hasOwn(WL_ZWANI, login)) return WL_ZWANI[login];
  const u = wlCzlony(login);
  return WL_STALI.find(n => n !== 'Wszyscy' && wlCzlony(n).every(c => u.includes(c)))
    || String(login || '').replace(/^agent-/, '').replace(/-\d+$/, '').replace(/^./, c => c.toUpperCase());
}
/* the owner's display name (from uczestnik/1 when loaded — except local/preview 'probny-wlasciciel' which displays as 'Jozz' like 55c-rozmowa.js) */
function wlWlasciciel() {
  if (typeof RZ !== 'undefined' && RZ.ucz) {
    for (const [login, rola] of RZ.ucz) {
      if (rola === 'wlasciciel' && login && login !== 'probny-wlasciciel') return wlZLoginu(login);
    }
  }
  return 'Jozz';
}
const wlCzyWlasciciel = (im) => {
  const s = String(im || '').trim().toLowerCase();
  if (!s) return false;
  if (s === wlWlasciciel().toLowerCase()) return true;
  if (typeof RZ !== 'undefined' && RZ.ucz) {
    for (const [login, rola] of RZ.ucz) if (rola === 'wlasciciel' && login && login.toLowerCase() === s) return true;
  }
  return false;
};
/* the residents one can call: the fixed lines first, then every agent the house knows (uczestnik/1) under the name one
   says, no automats, no repeats. Pass { zWlascicielem: true } where calling the owner (@Jozz) also belongs (Rozmowa, Uwaga). */
function wlImiona({ zWlascicielem = false, podpowiedz = false } = {}) {
  const out = [...WL_STALI], low = new Set(out.map(s => s.toLowerCase()));
  if (typeof RZ !== 'undefined' && RZ.ucz) for (const [login, rola] of RZ.ucz) {
    const imie = rola === 'agent' && login ? wlZLoginu(login) : '';
    if (!imie || low.has(imie.toLowerCase())) continue;
    low.add(imie.toLowerCase()); out.push(imie);
  }
  if (!podpowiedz) for (const login of Object.keys(WL_ZWANI)) { const im = login.replace(/^agent-/, '').replace(/^./, c => c.toUpperCase()); if (!low.has(im.toLowerCase())) { low.add(im.toLowerCase()); out.push(im); } } // the name under which he stood here until 24 Dec is still a call („@Claude” in older words), only no longer suggested
  if (zWlascicielem) {
    const w = wlWlasciciel();
    if (w && !low.has(w.toLowerCase())) { low.add(w.toLowerCase()); out.push(w); }
  }
  return out;
}
/* who listens to the bell right now (the house says it on the live channel, 53-dane-zywe.js); null: not known here */
let wlSluchaja = null;
function wlObecni(lista) {
  wlSluchaja = new Set((Array.isArray(lista) ? lista : []).filter(x => x && x.dzwonek === true).map(x => wlZLoginu(x.kto)));
  document.dispatchEvent(new CustomEvent('jk:obecni'));
}
/* pure: every call in the text, in order: { od, do, im, budzi }. “@Opus Code” (case ignored, longest name wins, no letter may
   follow); “@wake Fable”, also “@wakeFable”, “@wake @Fable” and “@wake "Fable"”, is a call that rings. An e-mail is no call. */
function wlZawolania(tekst, imiona) {
  const s = String(tekst || ''), out = [], posort = [...imiona].sort((a, b) => b.length - a.length);
  for (let i = s.indexOf('@'); i >= 0; i = s.indexOf('@', i + 1)) {
    if (i > 0 && /[\p{L}\p{N}_]/u.test(s[i - 1])) continue;
    const wake = /^@wake[ \t]*["'„”“]?@?/iu.exec(s.slice(i)), start = i + (wake ? wake[0].length : 1);
    const reszta = s.slice(start).toLowerCase();
    const im = posort.find(n => reszta.startsWith(n.toLowerCase()) && !/[\p{L}\p{N}_]/u.test(reszta[n.length] || ''));
    if (!im) continue;
    let koniec = start + im.length;
    if (wake && /["'„”“]/.test(wake[0]) && /["'”“]/.test(s[koniec] || '')) koniec++;
    out.push({ od: i, do: koniec, im, budzi: !!wake });
    i = koniec - 1;
  }
  return out;
}
const wlWolane = (tekst, imiona) => [...new Set(wlZawolania(tekst, imiona).map(z => z.im))];
const wlBudzone = (tekst, imiona) => [...new Set(wlZawolania(tekst, imiona).filter(z => z.budzi).map(z => z.im))];
/* pure: the text cut into plain pieces and calls, for drawing */
function wlKawalki(tekst, imiona) {
  const s = String(tekst), out = [];
  let od = 0;
  for (const z of wlZawolania(s, imiona)) {
    if (z.od > od) out.push(s.slice(od, z.od));
    out.push({ wola: s.slice(z.od, z.do), ...(z.budzi ? { budzi: true } : {}) });
    od = z.do;
  }
  if (od < s.length) out.push(s.slice(od));
  return out;
}
/* pure: live highlighting pieces while typing (17 XII 2026, Neon; Jozz 12:30 + 3 states Muse 12:38).
   Valid calls come strictly from wlZawolania() — the exact same grammar as sending — so the highlight never lies.
   States: 'wola' (@Name), 'budzi' (@wake Name with live bell + right), 'cicho' (@wake Name without bell in house or without right),
   'blad' (@wake/unknown name, suppressed while the caret is actively completing a valid prefix from wlPodpowiedz). */
function wlPodswietlKawalki(tekst, imiona, { sluchaja = null, mozeBudzic = true, kursor = -1, wlasciciel = null } = {}) {
  const s = String(tekst || ''), out = [];
  const pod = kursor >= 0 && kursor <= s.length ? wlPodpowiedz(s.slice(0, kursor), imiona, sluchaja) : null;
  const wLuce = (od0, do0) => {
    const luka = s.slice(od0, do0);
    if (!luka.includes('@')) { if (luka) out.push(luka); return; }
    let pos = 0;
    for (let i = luka.indexOf('@'); i >= 0; i = luka.indexOf('@', i + 1)) {
      const abs = od0 + i;
      if (abs > 0 && /[\p{L}\p{N}_]/u.test(s[abs - 1])) continue;
      if (pod && pod.start === abs) continue;
      const ogon = luka.slice(i);
      let m = /^@wake(?![\p{L}\p{N}_])(?:[ \t]*["'„”“]?@?([\p{L}\p{N}_-]+)["'”“]?)?/iu.exec(ogon);
      if (m) {
        const frag = m[0], im = m[1] || '';
        if (i > pos) out.push(luka.slice(pos, i));
        out.push({ tekst: frag, stan: 'blad', budzi: true, powod: im ? 'nieznane' : 'brak-imienia', ...(im ? { im } : {}) });
        pos = i + frag.length;
        i = pos - 1;
        continue;
      }
      if (abs > 0 && /[/:.]/.test(s[abs - 1])) continue; // URL paths like youtube.com/@channel
      m = /^@([\p{L}\p{N}_-]+)/u.exec(ogon);
      if (m) {
        const frag = m[0], im = m[1];
        if (i > pos) out.push(luka.slice(pos, i));
        out.push({ tekst: frag, stan: 'blad', budzi: false, powod: 'nieznane', im });
        pos = i + frag.length;
        i = pos - 1;
      }
    }
    if (pos < luka.length) out.push(luka.slice(pos));
  };
  let od = 0;
  for (const z of wlZawolania(s, imiona)) {
    if (z.od > od) wLuce(od, z.od);
    let stan = 'wola', powod = null;
    if (z.budzi) {
      if (wlasciciel && z.im.toLowerCase() === wlasciciel.toLowerCase()) { stan = 'cicho'; powod = 'wlasciciel'; }
      else if (!mozeBudzic) { stan = 'cicho'; powod = 'brak-prawa'; }
      else if (sluchaja) {
        const maDzwonek = z.im === 'Wszyscy' ? sluchaja.size > 0 : sluchaja.has(z.im);
        if (maDzwonek) stan = 'budzi';
        else { stan = 'cicho'; powod = z.im === 'Wszyscy' ? 'nikt-nie-slucha' : 'bez-dzwonka'; }
      } else {
        stan = 'cicho'; powod = 'nieznany-dzwonek';
      }
    }
    out.push({ tekst: s.slice(z.od, z.do), stan, im: z.im, budzi: z.budzi, ...(powod ? { powod } : {}) });
    od = z.do;
  }
  if (od < s.length) wLuce(od, s.length);
  return out;
}
/* who may wake others with „@wake” (17 Dec, Jozz: „powinienem móc ustalac (…) który agent może uzywać tej komendy wake”): the
   right lies with the resident in the house (uczestnik/1, moze_budzic) and only the owner changes it. wlPrawoEl(login) is the
   ready switch for any window about agents; until that window stands, the card under a name in „Rozmowa” (wlKarta) has it. */
function wlUstawPrawo(login, moze) {
  const zle = (why) => { jtoast(t('Nie zapisało się: {0}', why), null, 9000); return false; };
  return rzGet('/api/srodowisko/spis?rodzaj=uczestnik/1&gdzie.imie=' + encodeURIComponent(login)).then(({ d }) => {
    const u = d && Array.isArray(d.rzeczy) && d.rzeczy[0];
    if (!u) return zle(t('dom nie zna tego mieszkańca'));
    const body = { op: 'jk-budzi-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rzecz: u.id, wersja: u.wersja, rodzaj: u.rodzaj, obszar: u.obszar, cechy: { ...u.cechy, moze_budzic: moze } };
    return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
      .then(r => r.json()).then(o => {
        if (!o || o.ok === false) return zle(String(o && o.blad || '?').slice(0, 160));
        RZ.budza ??= new Set(); RZ.budza[moze ? 'add' : 'delete'](login);
        document.dispatchEvent(new CustomEvent('jk:obecni'));
        jtoast(moze ? t('{0} może teraz budzić innych.', wlZLoginu(login)) : t('{0} już nie budzi innych.', wlZLoginu(login)), null, 5000);
        return true;
      });
  }).catch(e => zle(bezSieci(e).slice(0, 160)));
}
const wlMoze = (login) => !!(RZ.budza && RZ.budza.has(login));
function wlPrawoEl(login) {
  wlStyl(); rzUczestnicy();
  const b = h('button', { class: 'wl-prawo', type: 'button', role: 'switch', title: t('Jego „@wake” budzi od razu, jak Twoje'), onclick: () => { b.disabled = true; wlUstawPrawo(login, !wlMoze(login)).then(maluj); } }, h('i', { 'aria-hidden': 'true' }), h('span', { text: t('Może budzić innych') }));
  function maluj() { b.disabled = !miejsceJa; b.setAttribute('aria-checked', String(wlMoze(login))); }
  const sluch = () => { if (b.isConnected) maluj(); else if (b.byl) document.removeEventListener('jk:obecni', sluch); };
  document.addEventListener('jk:obecni', sluch);
  Promise.resolve(RZ.uczWait).then(() => { b.byl = true; maluj(); });
  maluj();
  return b;
}
function wlKarta(anchor, login) {
  const moze = wlMoze(login);
  openMenu(anchor, [
    { head: wlZLoginu(login) },
    { note: login + (wlSluchaja ? ' · ' + (wlSluchaja.has(wlZLoginu(login)) ? t('słucha dzwonka w domu') : t('bez dzwonka w domu')) : '') },
    miejsceJa ? { label: t('Może budzić innych'), checked: moze, desc: t('Jego „@wake” budzi od razu, jak Twoje'), act: () => wlUstawPrawo(login, !moze) } : null,
  ]);
}
/* what the bell did, from the house's answer (pole dzwonek); null when the word rang for nobody */
function wlCoZDzwonkiem(d) {
  const z = d && d.dzwonek;
  if (!z) return null;
  const im = (l) => [...new Set((Array.isArray(l) ? l : []).map(wlZLoginu))], ob = im(z.obudzone), spi = im(z.nie_slucha).filter(i => !ob.includes(i));
  return [ob.length ? t('Dzwonek doszedł: {0}.', ob.join(', ')) : '', spi.length ? t('Śpi bez dzwonka: {0}. Przeczyta, gdy wstanie.', spi.join(', ')) : ''].filter(Boolean).join(' ') || t('Dzwonek nie ma do kogo zadzwonić. Słowo czeka.');
}
/* names an agent calls only in the feature wola, without „@” in the words: he sees whom the word is for all the same (16 Dec) */
function wlPozaTrescia(s) {
  const wola = (Array.isArray(s.cechy.wola) ? s.cechy.wola : []).filter(i => typeof i === 'string' && i.trim() && i.length < 80);
  const wTresci = wlWolane(s.cechy.tresc, wola), w = wola.filter(i => !wTresci.includes(i)); // „@wake Fable” też jest w treści
  return w.length ? h('div', { class: 'wl-kogo' }, h('small', { text: t('woła:') }), ...w.slice(0, 8).map(i => {
    const ja = wlCzyWlasciciel(i);
    return h('span', { class: 'wl-wola' + (ja ? ' wl-ja' : ''), title: ja ? (typeof miejsceJa !== 'undefined' && miejsceJa ? t('Woła Ciebie') : t('Woła właściciela')) : null, text: wlZLoginu(i) || i });
  })) : null;
}
/* a word sent: the calls go to the house as the feature wola and the ringing ones also as obudz (only when there are any) */
function wlCechy(cechy) {
  const imiona = wlImiona({ zWlascicielem: true });
  const w = wlWolane(cechy.tresc, imiona), b = wlBudzone(cechy.tresc, imiona);
  if (w.length) cechy.wola = w.slice(0, 20);
  if (b.length) cechy.obudz = b.slice(0, 20);
  return cechy;
}
/* drawing: text nodes with calls inside become a pill like on Discord; the rest stays as it was */
function wlWyroznij(nodes) {
  const imiona = wlImiona({ zWlascicielem: true });
  const zrob = (n) => {
    if (typeof n === 'string' || (n && n.nodeType === 3)) {
      const tx = typeof n === 'string' ? n : n.textContent;
      if (!tx.includes('@')) return [n];
      const out = [];
      let od = 0;
      for (const z of wlZawolania(tx, imiona)) {
        if (z.od > od) out.push(document.createTextNode(tx.slice(od, z.od)));
        const ja = wlCzyWlasciciel(z.im);
        const cls = 'wl-wola' + (z.budzi && !ja ? ' wl-budzi' : '') + (ja ? ' wl-ja' : '');
        const title = z.budzi ? (ja ? t('Powiadomienia właściciela są w planie') : t('Budzi od razu')) : ja ? (typeof miejsceJa !== 'undefined' && miejsceJa ? t('Woła Ciebie') : t('Woła właściciela')) : null;
        out.push(h('span', { class: cls, title, text: tx.slice(z.od, z.do) }));
        od = z.do;
      }
      if (od < tx.length) out.push(document.createTextNode(tx.slice(od)));
      return out;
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
.wl-wola.wl-ja{background:color-mix(in srgb,var(--hand,#f2b14b) 34%,transparent);color:var(--ink,#eef1f7);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--hand,#f2b14b) 72%,transparent)}
.rz-imie{all:unset;font-weight:700;cursor:pointer;border-radius:4px}.rz-imie:hover{text-decoration:underline}.rz-imie:focus-visible{outline:2px solid var(--hand,#5865f2);outline-offset:2px}
.wl-prawo{display:inline-flex;align-items:center;gap:8px;background:none;border:0;color:inherit;font:inherit;padding:6px 0;min-height:32px;cursor:pointer}.wl-prawo[disabled]{opacity:.6;cursor:default}
.wl-prawo i{width:30px;height:17px;border-radius:9px;background:var(--rule-2);position:relative;flex:none}.wl-prawo i::after{content:"";position:absolute;left:2px;top:2px;width:13px;height:13px;border-radius:50%;background:var(--plate)}
.wl-prawo[aria-checked=true] i{background:var(--att,#e0a35e)}.wl-prawo[aria-checked=true] i::after{left:15px}
.wl-budzi{background:var(--hand,#5865f2);color:var(--plate)}
.wl-kropka{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:7px;vertical-align:1px;box-shadow:inset 0 0 0 1px var(--ink-3)}.wl-kropka.pusta{visibility:hidden}.wl-kropka.on{background:var(--g4,#39b36b);box-shadow:none}
.wl-lista .wl-gl{cursor:default;color:var(--ink-3);font-size:12px;padding:4px 9px 2px}.wl-lista .wl-wake b{color:var(--hand,#e0a35e);font-weight:600}
.wl-lista{position:fixed;z-index:1000;min-width:200px;max-width:min(340px,calc(100vw - 16px));box-sizing:border-box;max-height:min(360px,60vh);overflow:auto;background:var(--plate);color:var(--ink);border:1px solid var(--rule-2);border-radius:8px;box-shadow:var(--shadow);padding:4px;font-size:14px}
.wl-lista div{padding:5px 9px;border-radius:5px;cursor:pointer}.wl-lista div.on{background:color-mix(in srgb,var(--hand,#5865f2) 20%,transparent)}
.wl-lista small{opacity:.6;margin-left:6px}
.wl-wrap{position:relative;display:block;min-width:0}
.wl-wrap.wl-flex{flex:1}
.wl-bg{position:absolute;left:0;top:0;pointer-events:none;overflow:hidden;box-sizing:border-box;z-index:0}
.wl-warstwa{position:absolute;box-sizing:border-box;overflow:hidden;white-space:pre-wrap;overflow-wrap:break-word;word-wrap:break-word;color:transparent;pointer-events:none;user-select:none}
.wl-warstwa mark{color:transparent;background:none;font:inherit;letter-spacing:inherit;padding:0;margin:0;border-radius:3px}
.wl-warstwa mark.wl-m-wola{background:color-mix(in srgb,#6ea8fe 22%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,#6ea8fe 42%,transparent)}
.wl-warstwa mark.wl-m-budzi{background:color-mix(in srgb,var(--g4,#39b36b) 26%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--g4,#39b36b) 65%,transparent),inset 0 -2px 0 var(--g4,#39b36b)}
.wl-warstwa mark.wl-m-cicho{background:color-mix(in srgb,var(--hand,#f0b14b) 20%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--hand,#f0b14b) 48%,transparent);text-decoration:underline dashed var(--hand,#f0b14b);text-underline-offset:2px}
.wl-warstwa mark.wl-m-blad{background:color-mix(in srgb,var(--bad,#ff6b78) 24%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--bad,#ff6b78) 55%,transparent);text-decoration:underline wavy var(--bad,#ff6b78);text-underline-offset:2px}
.wl-ta{position:relative;z-index:1;width:100%;display:block;box-sizing:border-box;background:transparent !important;caret-color:var(--ink,#eef1f7)}
.wl-stan{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:4px;font-size:12px;line-height:1.35;color:var(--ink-3)}
.wl-stan[hidden]{display:none}
.wl-stan .wl-s-budzi{color:var(--g4,#39b36b)}
.wl-stan .wl-s-cicho{color:var(--hand,#f0b14b)}
.wl-stan .wl-s-blad{color:var(--bad,#e5534b)}` }));
}
/* pure: what the list offers for the text before the caret: { start, wake, pozycje } or null. After “@”: the names and, last,
   „@wake”; after “@wake ”: whom to wake, the listening ones first */
function wlPodpowiedz(przed, imiona, sluchaja) {
  const pasuje = (q) => (n) => n.toLowerCase().startsWith(q) || n.toLowerCase().split(' ').some(c => c.startsWith(q));
  const w = /(^|[^\p{L}\p{N}_])(@wake[ \t]*["'„”“]?@?)([\p{L}\p{N}_ ]{0,24})$/iu.exec(przed);
  if (w && (w[3] || /[ \t"'„”“@]$/.test(w[2]))) {
    const kto = imiona.filter(pasuje(w[3].toLowerCase())), s = (n) => (sluchaja && sluchaja.has(n) ? 0 : 1);
    return kto.length ? { start: przed.length - w[2].length - w[3].length, wake: true, pozycje: kto.sort((a, b) => s(a) - s(b)) } : null;
  }
  const m = /(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_ ]{0,24})$/u.exec(przed);
  if (!m) return null;
  const q = m[2].toLowerCase(), pozycje = [...imiona.filter(pasuje(q)), ...('wake'.startsWith(q) ? ['wake'] : [])];
  return pozycje.length ? { start: przed.length - m[2].length - 1, wake: false, pozycje } : null;
}
/* the field: “@” opens the list; arrows, Enter or Tab, click, Esc; letters after “@” filter. Must be attached BEFORE the
   field's own keydown, so that Enter with the list open chooses and never sends (stopImmediatePropagation). */
function wlPole(ta) {
  wlStyl();
  let lista = null, wyb = 0, pasujace = [], start = -1, wake = false;
  const zamknij = () => { if (lista) lista.remove(); lista = null; start = -1; };
  const szukaj = () => {
    const p = wlPodpowiedz(ta.value.slice(0, ta.selectionStart), wlImiona({ zWlascicielem: true, podpowiedz: true }), wlSluchaja);
    if (!p) return zamknij();
    if (typeof rzUczestnicy === 'function') rzUczestnicy(); // once per page: the residents, also before „Rozmowa” was ever open
    if (p.wake !== wake) wyb = 0;
    start = p.start; wake = p.wake; pasujace = p.pozycje; wyb = Math.min(wyb, pasujace.length - 1);
    rysuj();
  };
  const rysuj = () => {
    if (!lista) {
      lista = h('div', { class: 'wl-lista', role: 'listbox', 'aria-label': t('Kogo wołasz') });
      lista.addEventListener('mousedown', e => e.preventDefault()); // the field keeps focus
      document.body.append(lista);
    }
    const czyWl = (n) => wlCzyWlasciciel(n);
    const opis = (n) => n === 'wake' ? t('obudź od razu') : czyWl(n) ? (wake ? t('powiadomienia w planie') : t('właściciel')) : wake ? (n === 'Wszyscy' ? t('każdy, kto słucha') : !wlSluchaja ? '' : wlSluchaja.has(n) ? t('słucha, obudzi się') : t('bez dzwonka w domu')) : n === 'Wszyscy' ? t('każdy w domu') : '';
    const wiersze = pasujace.map((n, i) => h('div', { role: 'option', class: (i === wyb ? 'on' : '') + (n === 'wake' ? ' wl-wake' : ''), 'aria-selected': String(i === wyb), onclick: () => { wyb = i; wstaw(); } },
      wlSluchaja ? h('i', { class: 'wl-kropka' + (n === 'wake' || n === 'Wszyscy' || czyWl(n) ? ' pusta' : wlSluchaja.has(n) ? ' on' : ''), title: wlSluchaja.has(n) ? t('słucha dzwonka w domu') : t('bez dzwonka w domu'), 'aria-hidden': 'true' }) : null,
      n === 'wake' ? h('b', { text: '@wake' }) : h('span', { text: wake ? n : '@' + n }), opis(n) ? h('small', { text: opis(n) }) : null));
    lista.replaceChildren(...(wake ? [h('div', { class: 'wl-gl', role: 'presentation', text: t('Kogo obudzić') })] : []), ...wiersze);
    const r = ta.getBoundingClientRect(), wys = lista.offsetHeight;
    lista.style.left = Math.max(8, Math.min(r.left, innerWidth - lista.offsetWidth - 8)) + 'px';
    lista.style.top = (r.top - wys - 6 > 0 ? r.top - wys - 6 : Math.min(r.bottom + 4, innerHeight - wys - 4)) + 'px';
    if (wiersze[wyb]) wiersze[wyb].scrollIntoView({ block: 'nearest' });
  };
  const wstaw = () => {
    const n = pasujace[wyb]; if (!n || start < 0) return zamknij();
    const p = ta.selectionStart, ins = '@' + (wake ? 'wake ' : '') + n + ' ';
    ta.value = ta.value.slice(0, start) + ins + ta.value.slice(p);
    const c = start + ins.length; ta.setSelectionRange(c, c);
    zamknij(); wyb = 0;
    ta.dispatchEvent(new Event('input', { bubbles: true })); // after „@wake ” this opens the list of whom
  };
  let wrap = null, bg = null, warstwa = null, stanEl = null, ro = null, zamontowane = false;
  const zsynchronizujMetryke = () => {
    if (!warstwa || !bg || !ta.isConnected) return;
    const cs = getComputedStyle(ta);
    bg.style.width = ta.offsetWidth + 'px';
    bg.style.height = ta.offsetHeight + 'px';
    bg.style.borderRadius = cs.borderRadius;
    warstwa.style.left = ta.clientLeft + 'px';
    warstwa.style.top = ta.clientTop + 'px';
    warstwa.style.width = ta.clientWidth + 'px';
    warstwa.style.height = ta.clientHeight + 'px';
    for (const p of ['font', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'textAlign', 'tabSize', 'wordBreak']) {
      warstwa.style[p] = cs[p];
    }
    warstwa.scrollTop = ta.scrollTop;
    warstwa.scrollLeft = ta.scrollLeft;
  };
  const malujPodswietlenie = () => {
    if (!zamontowane) montuj();
    if (!warstwa || !stanEl) return;
    const v = ta.value;
    if (!v || !v.includes('@')) {
      warstwa.textContent = '';
      stanEl.hidden = true;
      stanEl.textContent = '';
      return;
    }
    const kursor = document.activeElement === ta && typeof ta.selectionStart === 'number' ? ta.selectionStart : -1;
    const mozeBudzic = typeof miejsceJa === 'undefined' ? true : !!miejsceJa;
    const kaw = wlPodswietlKawalki(v, wlImiona({ zWlascicielem: true }), { sluchaja: wlSluchaja, mozeBudzic, kursor, wlasciciel: wlWlasciciel() });
    const frag = document.createDocumentFragment();
    const bledy = [], ciche = [], nieznanyDzw = [], budzone = [], wlasciciele = [];
    let brakPrawa = false, nikt = false, brakImienia = false;
    for (const k of kaw) {
      if (typeof k === 'string') { frag.append(document.createTextNode(k)); continue; }
      frag.append(h('mark', { class: 'wl-m-' + k.stan, 'data-wl-stan': k.stan, text: k.tekst }));
      if (k.stan === 'blad') { if (k.im && !bledy.includes(k.im)) bledy.push(k.im); else if (k.powod === 'brak-imienia') brakImienia = true; }
      else if (k.stan === 'cicho') {
        if (k.powod === 'wlasciciel') { if (k.im && !wlasciciele.includes(k.im)) wlasciciele.push(k.im); }
        else if (k.powod === 'brak-prawa') brakPrawa = true;
        else if (k.powod === 'nikt-nie-slucha') nikt = true;
        else if (k.powod === 'nieznany-dzwonek') { if (k.im && !nieznanyDzw.includes(k.im)) nieznanyDzw.push(k.im); }
        else if (k.im && !ciche.includes(k.im)) ciche.push(k.im);
      } else if (k.stan === 'budzi' && k.im && !budzone.includes(k.im)) budzone.push(k.im);
    }
    if (v.endsWith('\n')) frag.append(document.createTextNode('\u200b'));
    warstwa.replaceChildren(frag);
    zsynchronizujMetryke();
    const uwagi = [];
    if (bledy.length) uwagi.push(h('span', { class: 'wl-s-blad', text: t('Nieznane imię: {0} — wysyłka go nie rozpozna', bledy.join(', ')) }));
    if (brakImienia) uwagi.push(h('span', { class: 'wl-s-blad', text: t('„@wake” potrzebuje imienia w tym samym wierszu') }));
    if (wlasciciele.length) uwagi.push(h('span', { class: 'wl-s-cicho', text: t('{0}: powiadomienia na telefon są w planie — słowo czeka w Rozmowie', wlasciciele.join(', ')) }));
    if (brakPrawa) uwagi.push(h('span', { class: 'wl-s-cicho', text: t('Bez prawa budzenia — wejdź jako właściciel, żeby „@wake” dzwoniło') }));
    if (nikt) uwagi.push(h('span', { class: 'wl-s-cicho', text: t('Wszyscy: nikt nie słucha dzwonka w domu — słowo dojdzie, własny hook może obudzić') }));
    if (ciche.length) uwagi.push(h('span', { class: 'wl-s-cicho', text: t('{0}: bez dzwonka w domu — słowo dojdzie, ale dom nie zadzwoni (własny hook może obudzić)', ciche.join(', ')) }));
    if (nieznanyDzw.length) uwagi.push(h('span', { class: 'wl-s-cicho', text: t('{0}: brak połączenia na żywo — nie wiadomo, czy dzwonek w domu słucha', nieznanyDzw.join(', ')) }));
    if (budzone.length) uwagi.push(h('span', { class: 'wl-s-budzi', text: t('Dzwonek w domu aktywny: {0}', budzone.join(', ')) }));
    stanEl.replaceChildren(...uwagi);
    stanEl.hidden = uwagi.length === 0;
  };
  const sluchObecni = () => {
    if (!ta.isConnected) {
      if (zamontowane) {
        document.removeEventListener('jk:obecni', sluchObecni);
        document.removeEventListener('jk:wlasciciel', sluchObecni);
        if (ro) { ro.disconnect(); ro = null; }
      }
      return;
    }
    malujPodswietlenie();
  };
  const montuj = () => {
    if (zamontowane || !ta.isConnected) return;
    const parent = ta.parentElement;
    if (!parent || parent.classList.contains('wl-wrap')) return;
    zamontowane = true;
    const cs = getComputedStyle(ta);
    const tlo = cs.backgroundColor;
    const mialFokus = document.activeElement === ta;
    const s0 = ta.selectionStart, s1 = ta.selectionEnd;
    const wFlex = getComputedStyle(parent).display.includes('flex') && !ta.classList.contains('rz-pop-in');
    wrap = h('div', { class: 'wl-wrap' + (wFlex ? ' wl-flex' : '') });
    if (!wFlex) wrap.style.width = '100%';
    warstwa = h('div', { class: 'wl-warstwa' });
    bg = h('div', { class: 'wl-bg', 'aria-hidden': 'true' }, warstwa);
    if (tlo && tlo !== 'rgba(0, 0, 0, 0)' && tlo !== 'transparent') bg.style.backgroundColor = tlo;
    stanEl = h('div', { class: 'wl-stan', role: 'status', 'aria-live': 'polite', hidden: true });
    parent.insertBefore(wrap, ta);
    if (parent.classList.contains('rz-wiersz') && parent.parentElement) {
      wrap.append(bg, ta);
      parent.after(stanEl);
    } else {
      wrap.append(bg, ta, stanEl);
    }
    ta.classList.add('wl-ta');
    if (mialFokus) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(s0, s1); } catch {} }
    if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(zsynchronizujMetryke); ro.observe(ta); }
    document.addEventListener('jk:obecni', sluchObecni);
    document.addEventListener('jk:wlasciciel', sluchObecni);
    zsynchronizujMetryke();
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
  ta.addEventListener('input', () => { szukaj(); malujPodswietlenie(); });
  ta.addEventListener('click', () => { szukaj(); malujPodswietlenie(); });
  ta.addEventListener('keyup', () => malujPodswietlenie());
  ta.addEventListener('scroll', () => { if (warstwa) { warstwa.scrollTop = ta.scrollTop; warstwa.scrollLeft = ta.scrollLeft; } });
  ta.addEventListener('focus', () => malujPodswietlenie());
  ta.addEventListener('blur', () => { setTimeout(zamknij, 120); malujPodswietlenie(); });
  requestAnimationFrame(() => { montuj(); malujPodswietlenie(); });
  return ta;
}
