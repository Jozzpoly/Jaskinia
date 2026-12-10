/* ---------- Przestrzeń (10 Dec 2026, Fable's line; twarz/przestrzen/PROJEKT.md, layer 1a) ----------
   A thin glue: the window kind `przestrzen`, a bridge to the shell, and the modules loaded with import() like 55-feedback.js
   and 52-przyrzady.js do. Drawing and the hand live in twarz/przestrzen/dom.mjs (copied to public/jaskinia/przestrzen/ by
   tools/twarz-zbuduj.mjs); the pure model and the save are model.mjs and stan.mjs next to it; donors stay where they are.
   The file is numbered 54, not 35 as first planned: TYPES is a const of 40-types.js and a file before it could not add
   to it (temporal dead zone). Status: trial (TYMCZASOWE.md). */
ICONS.t_przestrzen = 'M2 2.5h5v5H2z M9 2.5h5v3H9z M9 7.5h5v6H9z M2 9.5h5v4H2z';
NIE_Z_DANYCH.add('przestrzen'); // live data come in through naDane(), never by rebuilding the window under the hand
const PRZ = new Map();   // window id -> {inst, pasek}
const PRZ_PASKI = new Map();
let przModuly = null, przZapis = null;
const przBaza = () => new URL('./', (document.querySelector('script[src*="jaskinia.js"]') || {}).src || location.href).href;
function przLaduj() {
  if (przModuly) return przModuly;
  const b = przBaza(), u = p => new URL(p, b).href;
  const im = p => import(u(p));
  przModuly = Promise.all([im('./przestrzen/model.mjs'), im('./przestrzen/stan.mjs'), im('./przestrzen/dom.mjs'), im('../reka-silnik.mjs'), im('../reka-wskaznik.mjs'),
    im('../start/uklad.mjs'), im('../start/drabina.mjs'), im('../start/kolor-zycia.mjs'), im('../warsztat/doganianie.mjs'), im('../pokretla.mjs').catch(() => null),
    im('./przestrzen/odczucie.mjs').catch(() => null)])
    .then(([model, stan, dom, reka, wskaznik, uklad, drabina, kolor, dogan, pokretla, odczucie]) => {
      const M = model.utworzModel({ uklad, reka, drabina, kolor });
      const pok = new Map((pokretla && pokretla.POKRETLA || []).map(p => [p.nazwa, p.domyslna]));
      // pokrętła: wartości domyślne z public/pokretla.mjs; zmiana z konsoli działa bez przeładowania:
      // window.__PRZ_POKRETLA.ustaw('odczucie.miesistosc', 1.6)
      window.__PRZ_POKRETLA = { wartosci: pok, ustaw(n, v) { pok.set(n, v); for (const p of PRZ.values()) p.inst?.przeladuj(); } };
      return { M, stan, dom, reka, wskaznik, drabina, kolor, dogan, pok, odczucie };
    });
  return przModuly;
}
/* the save of the view "Start": the owner writes to the house (stan.mjs), a guest keeps his moves in this tab, a page
   without a house (a file) too. One save per page, shared by all Przestrzeń windows. */
function przZapisStart(mod) {
  if (przZapis) return przZapis;
  const api = p => new URL('/api/srodowisko/' + p, location.href).href;
  const czytaj = p => fetch(api(p), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})), koszt: r.headers.get('x-koszt') }));
  const pisz = (cialo, o = {}) => { const body = JSON.stringify(cialo);
    return fetch(api('ruch'), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body, keepalive: !!o.keepalive && body.length < 60000 })
      .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})), koszt: r.headers.get('x-koszt') })); };
  const lokalny = { czytaj: k => lsGet(k), pisz: (k, v) => lsSet(k, v) };
  const zrob = (widok, wlasciciel, bezDomu) => {
    const z = mod.stan.stanPrzestrzeni({ widok, czytaj: bezDomu ? () => Promise.resolve({ status: 404, odp: {} }) : czytaj, pisz, lokalny: wlasciciel ? lokalny : null, wlasciciel,
      ja: wlasciciel ? 'właściciel' : null, dawcy: { ZnaneAkty: mod.dogan.ZnaneAkty },
      powiedz: (kod, x) => { logEv(t('przestrzeń: {0}', kod)); void x; } });
    return z.start().catch(e => logEv(t('przestrzeń: odczyt nie wyszedł ({0})', String(e && e.message || e).slice(0, 80)))).then(() => ({ z, widok, wlasciciel, bezDomu }));
  };
  przZapis = (async () => {
    if (!hasMiejsce()) return zrob('bez-domu', false, true);
    const [ja, spis] = await Promise.all([askDoor(), czytaj('spis?rodzaj=widok/1').catch(() => null)]);
    const w = spis && spis.status === 200 && Array.isArray(spis.odp.rzeczy) ? spis.odp.rzeczy.find(x => x && x.cechy && x.cechy.nazwa === 'Start') : null;
    if (!w) return zrob('bez-domu', false, true);
    const wynik = await zrob(w.id, !!ja, false);
    const z = wynik.z;
    // back to the tab: catch up with what other devices did (one pulse, then the difference only when the house moved)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (wynik.wlasciciel) z.schowaj(); return; }
      czytaj('puls').then(r => (r.status === 200 && Number.isInteger(r.odp.akt) ? z.dogon(r.odp.akt) : null))
        .then(d => { if (d && (d.zmieniony || d.scalono)) for (const p of PRZ.values()) p.inst?.naDane(); }).catch(() => {});
    });
    if (wynik.wlasciciel) addEventListener('pagehide', () => z.schowaj());
    return wynik;
  })();
  return przZapis;
}
const przKolor = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function przDane() {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const rzeczy = REPOS.map(r => ({ id: ids[r.name] || r.name, nazwa: r.short || r.name, rodzina: r.family || '', repo: r,
    miary: { a28: wallMeasure(r, 'a28'), a90: wallMeasure(r, 'a90'), c: r.commits || 0, br: Array.isArray(r.branches) ? r.branches.length : 0 },
    zycie: r.last_ts ? new Date(r.last_ts * 1000).toISOString() : null }));
  const rodziny = (D.families || []).map(f => ({ id: f.id, nazwa: f.name || f.id }));
  return { rzeczy, rodziny };
}
const PRZ_START = 'jaskinia:start:otwieraj';
function renderPrzestrzen(box, c) {
  const id = c.id;
  const pasek = PRZ_PASKI.get(id) || h('span', { class: 'prz-pasek' });
  PRZ_PASKI.set(id, pasek);
  const czeka = h('p', { class: 'jk-pad prz-czeka', text: t('Przestrzeń się wczytuje…') });
  box.append(czeka);
  let zywa = true, inst = null;
  c.onDispose(() => { zywa = false; inst?.zniszcz(); PRZ.delete(id); });
  c.onSt?.(st => inst?.naSt(st));
  przLaduj().then(mod => przZapisStart(mod).then(zp => [mod, zp])).then(([mod, zp]) => {
    if (!zywa) return;
    czeka.remove();
    const powloka = {
      t: (s, ...a) => t(s, ...a), widokId: zp.bezDomu ? null : zp.widok, bezDomu: zp.bezDomu, mozeStart: true,
      st: () => c.win.st, zapiszOko: patch => { Object.assign(c.win.st, patch); c.save(); },
      krok: (label, n) => c.commit(label, () => { c.win.st.krok = n; }),
      widok: () => c.view(), ustawWidok: v => c.setView(v), dane: przDane,
      zaznacz: n => c.select(n), karta: n => { c.select(n); c.openType('karta', { free: true, lens: true }); },
      zagrajA: r => B.playA(r, { class: 'prz-zagraj', title: t('Zagraj: {0}', r.short) }, B.playIcon(), h('span', { text: t('Zagraj') })),
      zagraj: r => { if (B.HOOK.play?.(r) !== true) B.openUrl(r.pages); },
      menu: (items, at) => openMenu(null, items, at), busy: on => c.busy(on), telefon: c.phone,
      pokretlo: n => mod.pok.get(n),
      paleta: () => ({ plyta: przKolor('--plate'), plyta2: przKolor('--plate-2'), zywe: przKolor('--g4') || przKolor('--h5'), dawne: przKolor('--g1') || przKolor('--cold'),
        tekst: przKolor('--ink'), tekst2: przKolor('--ink-2'), tlo: przKolor('--ground'), reka: przKolor('--hand'), zimny: przKolor('--h0') || przKolor('--cold'),
        rampa: ['--h0', '--h1', '--h2', '--h3', '--h4', '--h5'].map(przKolor), tusze: ['--ink', '--hk1', '--hk2', '--hk3', '--hk4', '--hk5'].map(przKolor) }),
      // oko 1b: prawda o projekcie z tych samych źródeł co stara Mapa i Ściana (app.js: heatOf, ago, sigil; 30-wall.js: ustalenia)
      wiekDni: r => (r.last_ts ? (B.SNAP - r.last_ts) / B.DAY : null),
      kiedy: ts => (ts ? B.ago(ts) : t('bez commitów')),
      ile: (n, a, b, c) => tn(n, a, b, c),
      znak: (r, size) => B.sigil(r, size),
      aktywnosc: (r, n) => { const end = Math.floor(B.SNAP / B.DAY), v = []; for (let i = n - 1; i >= 0; i--) v.push((r.days || {})[new Date((end - i) * B.DAY * 1000).toISOString().slice(0, 10)] || 0); return v; },
      ustalenia: r => { const fs = (r.findings || []).filter(f => f.sev === 'high' || f.sev === 'mid'), czeka = fs.filter(f => !B.decision[f.id]);
        return { czeka: czeka.length, wysokie: czeka.some(f => f.sev === 'high'), zdecydowane: fs.length - czeka.length, zdania: czeka.slice().sort((a, b) => (a.sev === 'high' ? 0 : 1) - (b.sev === 'high' ? 0 : 1)).map(f => ({ tekst: String(f.title || '').replace(/`/g, ''), wysokie: f.sev === 'high' })) }; },
      graWOknie: () => gamesInWindow(),
      mozeCofnac: () => H().undo.length > 0,
      powiedz: s0 => jtoast(s0),
      zagrajObok: r => { if (B.HOOK.play?.(r, { beside: true }) !== true) B.openUrl(r.pages); },
      startTutaj: v => { if (v === undefined) return lsGet(PRZ_START) === '1'; lsSet(PRZ_START, v ? '1' : '0'); jtoast(v ? t('Jaskinia będzie się otwierać na zakładce „Start”.') : t('Jaskinia otwiera się tam, gdzie ją zostawisz.')); return v; },
    };
    const od = mod.odczucie && mod.odczucie.utworzOdczucie ? mod.odczucie.utworzOdczucie({ pokretlo: powloka.pokretlo }) : null;
    inst = mod.dom.utworzPrzestrzen({ box, model: mod.M, Reka: mod.reka.Reka, podepnijReke: mod.wskaznik.podepnijReke, drabina: mod.drabina,
      barwyZycia: mod.kolor.barwyZycia, mieszajHex: mod.kolor.mieszajHex, kolor: mod.kolor, odczucie: od, zapis: zp.z, powloka, pasek, winId: id });
    PRZ.set(id, { inst, pasek });
    (window.__PRZESTRZEN = window.__PRZESTRZEN || new Map()).set(id, inst.api);
    updateHead(id);
  }).catch(err => { console.error(err); czeka.textContent = t('Przestrzeń nie dała się wczytać: {0}', String(err && err.message || err)); });
}
Object.assign(TYPES, {
  przestrzen: { group: 'all', name: 'Przestrzeń', glyph: 't_przestrzen', fill: true, noZoom: true, key: 'przestrzen',
    desc: 'Twoje projekty w dwóch stanach: stały (tam, gdzie je położysz) i ciekły (wypełniają okno, ważniejsze większe). K przełącza.',
    stKey: st => (st && st.v) || 1, // the window keeps its own state (t, step of undo): no rebuild for it, onSt says it
    render: renderPrzestrzen, ctx: c => [PRZ_PASKI.get(c.id) || (PRZ_PASKI.set(c.id, h('span', { class: 'prz-pasek' })), PRZ_PASKI.get(c.id))] },
});
/* the look changed (theme, light/dark, life ramp: 45-settings.js applyLook sets data-* on <html>): colours follow without
   a reload (oko 1b; nobody called inst.paleta() before) */
new MutationObserver(() => requestAnimationFrame(() => { for (const p of PRZ.values()) p.inst?.paleta(); }))
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-jk', 'data-theme', 'data-life'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { for (const p of PRZ.values()) p.inst?.paleta(); });
/* live data (53-dane-zywe.js): the Przestrzeń takes them in place, without a rebuild and without shuffling; a window under
   the hand waits for the end of the gesture (dom.mjs) */
{
  const przyjmij0 = window.__JASK_DANE.przyjmij;
  window.__JASK_DANE.przyjmij = n => { const ok0 = przyjmij0(n); if (ok0) for (const p of PRZ.values()) { try { p.inst?.naDane(); } catch (e) { console.error(e); } } return ok0; };
}
