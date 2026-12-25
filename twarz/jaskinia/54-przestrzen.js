/* ---------- Przestrzeń (10 Dec 2026, Fable's line; twarz/przestrzen/PROJEKT.md, layer 1a) ----------
   A thin glue: the window kind `przestrzen`, a bridge to the shell, and the modules loaded with import() like 55-feedback.js
   and 52-przyrzady.js do. Drawing and the hand live in twarz/przestrzen/dom.mjs (copied to public/jaskinia/przestrzen/ by
   tools/twarz-zbuduj.mjs); the pure model and the save are model.mjs and stan.mjs next to it; donors stay where they are.
   The file is numbered 54, not 35 as first planned: TYPES is a const of 40-types.js and a file before it could not add
   to it (temporal dead zone). Status: trial (TYMCZASOWE.md). */
ICONS.t_przestrzen = 'M2 2.5h5v5H2z M9 2.5h5v3H9z M9 7.5h5v6H9z M2 9.5h5v4H2z';
NIE_Z_DANYCH.add('przestrzen'); // live data come in through naDane(), never by rebuilding the window under the hand
const PRZ = new Map();   // window id -> {inst, pasek}
const PRZ_STROJENIE = 'jaskinia:przestrzen:strojenie';
const PRZ_STROJ_SLUCH = new Set(); // okna Strojenia odświeżają się, gdy pokrętło zmienia się gdzie indziej
const PRZ_PASKI = new Map();
let przModuly = null, przZapis = null;
const przBaza = () => new URL('./', (document.querySelector('script[src*="jaskinia.js"]') || {}).src || location.href).href;
function przLaduj() {
  if (przModuly) return przModuly;
  const b = przBaza(), u = p => new URL(p, b).href;
  const im = p => import(u(p));
  przModuly = Promise.all([im('./przestrzen/model.mjs'), im('./przestrzen/stan.mjs'), im('./przestrzen/dom.mjs'), im('../reka-silnik.mjs'), im('../reka-wskaznik.mjs'),
    im('../start/uklad.mjs'), im('../start/drabina.mjs'), im('../start/kolor-zycia.mjs'), im('../warsztat/doganianie.mjs'), im('../pokretla.mjs').catch(() => null),
    im('./przestrzen/odczucie.mjs').catch(() => null), im('./przestrzen/slowo.mjs').catch(() => null), im('./przestrzen/uklady.mjs'), im('./przestrzen/zapis-zakladki.mjs')])
    .then(([model, stan, dom, reka, wskaznik, uklad, drabina, kolor, dogan, pokretla, odczucie, slowo, uklady, zakladka]) => {
      const M = model.utworzModel({ uklad, reka, drabina, kolor });
      const pok = new Map((pokretla && pokretla.POKRETLA || []).map(p => [p.nazwa, p.domyslna]));
      // Strojenie (oko 1b): wartości zmienione w oknie „Strojenie” leżą pod własnym kluczem i idą za właścicielem z resztą ustawień (46b-ustawienia.js)
      try { const z = JSON.parse(lsGet(PRZ_STROJENIE) || '{}'); for (const [n, v] of Object.entries(z)) if (pok.has(n)) pok.set(n, v); } catch { /* zły zapis: domyślne */ }
      // pokrętła: wartości domyślne z public/pokretla.mjs; zmiana z konsoli działa bez przeładowania:
      // window.__PRZ_POKRETLA.ustaw('odczucie.miesistosc', 1.6)
      window.__PRZ_POKRETLA = { wartosci: pok, dekl: (pokretla && pokretla.POKRETLA) || [], ustaw(n, v) { pok.set(n, v); for (const p of PRZ.values()) p.inst?.przeladuj(); for (const f of PRZ_STROJ_SLUCH) f(); } };
      return { M, stan, dom, reka, wskaznik, drabina, kolor, dogan, pok, odczucie, pokretla, slowo, uklady, zakladka };
    });
  return przModuly;
}
/* the tuning came from another device or tab: every knob takes its value from there, the rest goes back to its own */
function przStrojenieWez() {
  const P = window.__PRZ_POKRETLA; if (!P) return; let z = {}; try { z = JSON.parse(lsGet(PRZ_STROJENIE) || '{}'); } catch { z = {}; }
  for (const d of P.dekl) if (/^(odczucie\.|wyglad\.przestrzen\.)/.test(d.nazwa)) P.wartosci.set(d.nazwa, z && d.nazwa in z ? z[d.nazwa] : d.domyslna);
  P.ustaw('odczucie.miesistosc', P.wartosci.get('odczucie.miesistosc'));
}
/* the save of the view "Start": the owner writes to the house (stan.mjs), a guest keeps his moves in this browser (24 Dec: until then a reload took them), a page
   without a house (a file) too. One save per page, shared by all Przestrzeń windows. */
function przZapisStart(mod) {
  if (przZapis) return przZapis;
  const api = p => new URL('/api/srodowisko/' + p, location.href).href;
  const czytaj = p => fetch(api(p), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})), koszt: r.headers.get('x-koszt'), date: r.headers.get('date') }));
  const pisz = (cialo, o = {}) => { const body = JSON.stringify(cialo);
    return fetch(api('ruch'), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body, keepalive: !!o.keepalive && body.length < 60000 })
      .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})), koszt: r.headers.get('x-koszt') })); };
  const lokalny = { czytaj: k => lsGet(k), pisz: (k, v) => lsSet(k, v) };
  const zrob = (widok, wlasciciel, bezDomu) => {
    const z = mod.stan.stanPrzestrzeni({ widok, czytaj: bezDomu ? () => Promise.resolve({ status: 404, odp: {} }) : czytaj, pisz, lokalny: bezDomu ? null : lokalny, wlasciciel,
      ja: wlasciciel ? 'właściciel' : null, dawcy: { ZnaneAkty: mod.dogan.ZnaneAkty },
      probyOdczytu: bezDomu ? [] : [700, 2200], pytajDalej: !bezDomu,
      powiedz: (kod, x) => { logEv(t('przestrzeń: {0}', kod)); void x; } });
    return z.start().catch(e => logEv(t('przestrzeń: odczyt nie wyszedł ({0})', String(e && e.message || e).slice(0, 80)))).then(() => ({ z, widok, wlasciciel, bezDomu,
        // his arrangements of Start (przestrzen/uklady.mjs): the owner's lie in the house next to it, a guest's in this browser; one list per page, as the save is
        uklady: mod.uklady.utworzUklady({ start: widok, czytaj, pisz, lokalny: bezDomu ? null : lokalny, wlasciciel: wlasciciel && !bezDomu }) }));
  };
  /* The house may keep silent just when the page opens (a train, a restart, the daily limit): the first question is asked again a few times, and when nothing answers, whoever needs Start next asks anew
     and the windows that stand without the house take it when it is back. One lost question used to make Start „bez domu” until the page was reloaded (the second line, 25 Dec) */
  const doSkutku = async p => { const od = Date.now(); for (const ms of [0, 600, 1800, 5000]) { if (ms) await new Promise(ok => setTimeout(ok, ms)); const r = await czytaj(p).catch(() => null); if (r && r.status && r.status !== 429 && r.status < 500) return r; if (Date.now() - od > 14000) break; } return null; };
  const ten = przZapis = (async () => {
    // siec: only until the house answers. Its families are not said to the other windows then: what holds there came from the house and stays
    const wKarcie = async (siec = false) => { const w = await zrob('bez-domu', false, true); if (!siec) rodzZeStartu(w.z); w.z.naZmiane(() => { w.ruszony = true; if (!siec) queueMicrotask(() => rodzZeStartu(w.z)); }); return siec ? Object.assign(w, { siec }) : w; };
    if (!hasMiejsce()) return wKarcie();
    const [ja, spis] = await Promise.all([askDoor(), doSkutku('spis?rodzaj=widok/1&gdzie.nazwa=Start&ile=20')]);
    if (!spis) { if (przZapis === ten) przZapis = null; przPonow(mod); return wKarcie(true); }
    // his own arrangements lie beside it as the same kind of thing (uklad.z = Start's id); one of them may be called „Start” too
    const w = spis && spis.status === 200 && Array.isArray(spis.odp.rzeczy) ? spis.odp.rzeczy.find(x => x && x.cechy && x.cechy.nazwa === 'Start' && !(x.cechy.uklad && (x.cechy.uklad.z || x.cechy.uklad.szkic))) : null;
    if (!w) return wKarcie();
    const wynik = await zrob(w.id, !!ja, false);
    const z = wynik.z, mow = () => { if (z.stan().wersja != null) rodzZeStartu(z); }; mow(); z.naZmiane(() => queueMicrotask(mow)); // his families hold in every window (54e-rodziny.js); a Start the house has not answered about yet knows none and says none
    // back to the tab: catch up with what other devices did (one pulse, then the difference only when the house moved)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (wynik.wlasciciel) z.schowaj(); return; }
      czytaj('puls').then(r => (r.status === 200 && Number.isInteger(r.odp.akt) ? z.dogon(r.odp.akt) : null))
        .then(d => { if (d && (d.zmieniony || d.scalono)) for (const p of PRZ.values()) p.inst?.naDane(); }).catch(() => {});
    });
    if (wynik.wlasciciel) addEventListener('pagehide', () => z.schowaj());
    setTimeout(przPoSieci, 0); return wynik;
  })();
  return ten;
}
/* Start stands without the house only because the house did not answer: it is asked again, less and less often, and when it does the windows are drawn anew */
let przPonowT = 0, przPonowIle = 0;
const przBezSieci = () => [...PRZ].filter(([, p]) => p.zp && p.zp.siec);
function przPonow(mod) {
  if (przPonowT) return;
  przPonowT = setTimeout(async () => { przPonowT = 0; if (!przBezSieci().length) { przPonowIle = 0; return; } if (!document.hidden) { przPonowIle++; const zp = await przZapisStart(mod).catch(() => null); if (zp && !zp.siec) { przPonowIle = 0; return; } } przPonow(mod); }, Math.min(600000, 15000 * 2 ** przPonowIle));
}
function przPoSieci() {
  for (const [id, p] of przBezSieci()) {
    const odnow = () => { if (PRZ.get(id) !== p) return; if (RT.get(id)) { RT.get(id).key = null; refreshWin(id); } else podlogaOdNowa(); };
    if (p.zp.ruszony) jtoast(t('Dom znowu odpowiada. To, co przestawiłeś na Starcie bez niego, jest tylko w tej karcie.'), { label: t('Weź Start z domu'), act: odnow }, 20000); else odnow();
  }
}
const przKolor = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/* `swoje`: the families as the data brought them, for Start, which keeps his over them in its own rule (54e-rodziny.js); a desk of a tab takes the ones that hold everywhere */
function przDane(swoje = false) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const rzeczy = REPOS.map(r => ({ id: ids[r.name] || r.name, nazwa: r.short || r.name, rodzina: (swoje && r.family0 !== undefined ? r.family0 : r.family) || '', repo: r, obraz: B.obrazGry(r),
    miary: { a28: wallMeasure(r, 'a28'), a90: wallMeasure(r, 'a90'), c: r.commits || 0, br: Array.isArray(r.branches) ? r.branches.length : 0 },
    zycie: r.last_ts ? new Date(r.last_ts * 1000).toISOString() : null }));
  const rodziny = ((swoje && rodzDane) || D.families || []).map(f => ({ id: f.id, nazwa: f.name || f.id }));
  // projects of no family stand in the data under a key of their own; on Start they lie loose, without a frame
  return { rzeczy, rodziny, bezRodziny: (rodziny.find(f => f.nazwa === 'Bez rodziny') || { id: '' }).id };
}
/* słowo prosto z serca (zlecenie W, 11 XII 2026): to, co słowo niesie, składa czysty moduł przestrzen/slowo.mjs (z testem w
   worker/przestrzen-slowo.test.mjs); tu tylko nazwy z danych Jaskini i oko chwili z okna. Rzeczy bez identyfikatora z domu
   klej zna po nazwie (przDane), więc właściciel nie może zostawić przy nich słowa w domu; gość i strona bez domu zostawiają
   uwagę w przeglądarce, tak jak Ctrl+., więc im identyfikatory niepotrzebne. */
const przNazwa = () => { const m = new Map(przDane().rzeczy.map(r => [r.id, r.nazwa])); return id => m.get(id) || id; };
function slowoPowod(mod, ids) {
  const w = mod.slowo.mozeZostawicSlowo({ ids, nazwa: przNazwa(), dom: !!miejsceJa });
  if (w.ok) return null;
  return w.powod === 'nic' ? t('Nic nie jest zaznaczone.') : t('Ta rzecz nie ma jeszcze identyfikatora w domu, więc słowo nie ma przy czym leżeć.');
}
function slowoOpt(mod, zp, inst, ids, at) {
  const a = inst.api;
  const dod = mod.slowo.okoPrzestrzeni({ widok: zp.bezDomu ? null : zp.widok, t: a.t, kamera: a.kamera(), lupa: a.lupa, zaznaczone: a.zaznaczone });
  const dolozOko = oko => mod.slowo.dolozOko(oko, dod);
  // bez zaznaczenia (puste miejsce, Ctrl+. nad Przestrzenią): słowo o tym widoku; w domu leży przy rzeczy widoku
  if (!ids.length) {
    const w = zp.bezDomu ? null : zp.widok, nazwa = t('widok „{0}”', zp.nazwa ? zp.nazwa() : 'Start');
    return { dotyczy: w && mod.slowo.JEST_ID_DOMU.test(w) ? [w] : [], nazwy: [nazwa], przy: nazwa, pominiete: '', dolozOko, at };
  }
  const p = mod.slowo.przyRzeczach({ ids, nazwa: przNazwa() });
  return { dotyczy: p.dotyczy, nazwy: p.nazwy, przy: mod.slowo.napisPrzy(p.nazwy), pominiete: p.pominiete.length ? p.pominiete.join(', ') : '', dolozOko, at };
}
/* Ctrl+. nad Przestrzenią (kursor albo fokus w jej oknie): zawsze to samo okno słowa (R2, 15 XII: Muse raz dostał stare okno
   „Powiedz agentom”); przy zaznaczonych, a bez zaznaczenia przy widoku; okno staje przy kursorze */
function przSlowoZKlawisza() {
  for (const [id, p] of PRZ) {
    const a = p.inst && p.inst.api, box = p.box;
    if (!a || !box || !przModuly || !przSlowoMod) continue;
    if (!(box.matches(':hover') || box.contains(document.activeElement))) continue;
    const z = Array.isArray(a.zaznaczone) ? a.zaznaczone : [];
    const ids = z.length && !slowoPowod(przSlowoMod, z) ? z : [];
    return { box, opt: slowoOpt(przSlowoMod, p.zp, p.inst, ids, a.punkt || null) };
  }
  return null;
}
/* A window „Przestrzeń” and the desk under the windows (54c-podloga.js) are one thing: this function, with a `c` that a window or the desk answers for. The desk says in `c.podloga` what it
   does its own way: { zapis(mod) → where what lies on it is kept, powloka(x) → its answers instead of a window's, gotowe(inst) } */
/* „Pokaż, gdzie to stoi”: serce na ekranie jedzie do rzeczy (nazwa repozytorium albo identyfikator z domu) i rzecz błyska.
   false, gdy serca nie widać albo tej rzeczy w nim nie ma. Wołają: nowy projekt (Opus Code) i okno „Rozmowa”. */
function pokazRzecz(co) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  for (const p of PRZ.values()) {
    const a = p.inst && p.inst.api;
    if (!a || !a.pokazRzecz || !p.box.isConnected || !p.box.clientWidth) continue;
    if ((ids[co] && a.pokazRzecz(ids[co])) || a.pokazRzecz(co)) return true;
  }
  return false;
}
let przSlowoMod = null;
/* What stands on a tile is his to compose, as on the wall (30-wall.js, O9): every part always, when it fits, or never. A right click on a part, the panel T
   and the window's menu say the same thing; one rule for the whole Start (regula.sklad), saved and undone with the layout. The name is never hidden. */
const SKLAD_KAFLI = [
  ['obraz', 'obraz'], ['znak', 'znak projektu'], ['zycie', 'życie i wiek'], ['opis', 'co to jest'], ['ostatni', 'co się ostatnio zmieniło'], ['wykres', 'wykres aktywności'],
  ['granie', '„Zagraj”'], ['ustalenia', 'ustalenia do decyzji'], ['czeka', 'ustalenia całym zdaniem'], ['krok', 'następny krok'], ['pr', 'co jest w drodze'], ['cytat', 'stan z notatek agentów'],
];
const SKLAD_GOTOWE = [
  ['Obrazy', 'nazwa, obraz i „Zagraj”; projekt bez obrazu pokazuje swoje słoje', { ...Object.fromEntries(SKLAD_KAFLI.filter(([k]) => k !== 'granie').map(([k]) => [k, 'nigdy'])), obraz: 'zawsze' }],
  ['Same nazwy', 'nazwa i barwa życia', Object.fromEntries(SKLAD_KAFLI.map(([k]) => [k, 'nigdy']))],
  ['Ile się zmieści', 'im większy kafel, tym więcej na nim', {}],
];
const skladKafliUstaw = (api, k, v) => api.ustawSklad({ [k]: v }, t('kafle: {0} — {1}', t(SKLAD_KAFLI.find(x => x[0] === k)?.[1] || k), t(SKLAD_STAN.find(x => x[0] === v)?.[1] || v)));
const skladTenSam = (a, b) => SKLAD_KAFLI.every(([k]) => skl(a, k) === skl(b, k));
function skladKafliMenu(api) {
  const sk = () => api.regula.sklad;
  return [{ head: t('Co pokazują kafle') },
    ...SKLAD_GOTOWE.map(([n, d, s]) => ({ label: t(n), desc: t(d), checked: skladTenSam(sk(), s), act: () => api.ustawSklad(s, t('kafle: {0}', t(n)), { odNowa: true }) })), { sep: true },
    ...SKLAD_KAFLI.map(([k, name]) => ({ label: t(name), desc: t(SKLAD_STAN.find(x => x[0] === skl(sk(), k))[1]), sub: b => openMenu(b, skladMenu(sk(), k, (k1, v) => skladKafliUstaw(api, k1, v), SKLAD_KAFLI, 'Na kaflach: {0}')) }))];
}
/* T: the left panel, as on the wall. Closed, it leaves nothing on the screen; on the phone the same choices stand in the window's menu. */
// it stands in its place before Start measures its window: a mosaic first cut for a window 270 px narrower kept those cuts, and Ctrl+Z gave back another one (start-kafel.cjs, K5)
function skladPanel(c, wrap, tBox, tIn, daj) {
  const cT = { get win() { const w = c.win, pp = ((w.st ||= {}).panele ||= {}); if (!pp.l) pp.l = { w: 270, zw: true }; return w; }, save: () => c.save(), onDispose: f => c.onDispose(f) };
  const panelT = panelOkna(cT, { root: wrap, panel: tBox, strona: 'l', klucz: 'l', nazwa: t('Skład kafli'), min: 220, max: 440, dom: 270, klawisz: 't' });
  c.panelT?.(panelT);
  let bylo = null, ostatnio = '';
  const rysuj = () => {
    const api = daj();
    if (!api || tBox.classList.contains('zw')) { ostatnio = ''; if (tIn.firstChild) tIn.replaceChildren(); return; }
    const sk = api.regula.sklad, znak = JSON.stringify([sk || 0, api.przelacznikiUkladu().map(p => p.jest)]);
    if (znak === ostatnio) return;
    ostatnio = znak;
    const f0 = (tIn.contains(document.activeElement) ? document.activeElement.dataset.f : null) || bylo; bylo = null;
    const przed = e => { if (document.activeElement === e.currentTarget) bylo = e.currentTarget.dataset.f || null; };
    const narz = (ic, label, hint, act) => h('button', { class: 'wt-b', type: 'button', onclick: act }, icon(ic, 14), h('span', { text: label }), hint ? h('kbd', { text: hint }) : null);
    tIn.replaceChildren(
      h('h3', { class: 'wt-h', text: t('Co pokazują kafle') }),
      h('div', { class: 'wt-got' }, SKLAD_GOTOWE.map(([n, d, s]) => h('button', { type: 'button', 'data-f': 'g:' + n, title: t(d), 'aria-pressed': String(skladTenSam(sk, s)), class: skladTenSam(sk, s) ? 'on' : '', onclick: e => { przed(e); api.ustawSklad(s, t('kafle: {0}', t(n)), { odNowa: true }); } }, t(n)))),
      ...skladRzedy(SKLAD_KAFLI, sk, (k, v) => skladKafliUstaw(api, k, v), przed),
      h('p', { class: 'wt-tip', text: t('To samo daje prawy klik na części kafla. Nazwa zostaje zawsze.') }),
      h('h3', { class: 'wt-h', text: t('Start') }),
      api.uklady() ? narz('layers', t('Układy…'), 'U', () => api.uklady().otworz()) : null,
      api.nowyProjekt ? narz('plus', t('Nowy projekt…'), null, () => api.nowyProjekt()) : null,
      narz('fit', t('Pokaż wszystko'), 'Home', () => api.pokazWszystko()),
      ...api.przelacznikiUkladu().map(p => h('div', { class: 'wt-row' }, h('span', { class: 'wt-l', text: t(p.nazwa) }), h('div', { class: 'wt-seg', role: 'radiogroup', 'aria-label': t(p.nazwa), title: t(p.opis) }, [[true, 'tak'], [false, 'nie']].map(([v, label]) =>
        h('button', { type: 'button', role: 'radio', 'data-f': p.klucz + ':' + v, 'aria-checked': String(p.jest === v), class: p.jest === v ? 'on' : '', onclick: e => { przed(e); api.ustawRegule(p.klucz, v); } }, t(label)))))),
      h('p', { class: 'wt-tip', text: t('K: stały i ciekły · U: układy · T chowa ten panel') }));
    if (f0) requestAnimationFrame(() => { if (tIn.isConnected) tIn.querySelector(`[data-f="${CSS.escape(f0)}"]`)?.focus({ preventScroll: true }); });
  };
  const mo = new MutationObserver(rysuj); mo.observe(tBox, { attributes: true, attributeFilter: ['class'] }); c.onDispose(() => mo.disconnect());
  rysuj();
  return rysuj;
}
const PRZ_START = 'jaskinia:start:otwieraj';
function renderPrzestrzen(box, c) {
  const id = c.id;
  const pasek = PRZ_PASKI.get(id) || h('span', { class: 'prz-pasek' });
  PRZ_PASKI.set(id, pasek);
  const czeka = h('p', { class: 'jk-pad prz-czeka', text: t('Przestrzeń się wczytuje…') });
  box.append(czeka);
  let zywa = true, inst = null;
  c.onDispose(() => { zywa = false; inst?.zniszcz(); PRZ.delete(id); window.__PRZESTRZEN?.delete(id); });
  c.onSt?.(st => inst?.naSt(st));
  const pdl = c.podloga || null;
  przLaduj().then(mod => Promise.resolve(pdl && pdl.zapis ? pdl.zapis(mod) : przZapisStart(mod)).then(zp => [mod, zp])).then(([mod, zp]) => {
    if (!zywa) return;
    czeka.remove();
    const powloka = {
      t: (s, ...a) => t(s, ...a), wlasciciel: zp.wlasciciel, widokId: zp.bezDomu ? null : zp.widok, bezDomu: zp.bezDomu, mozeStart: true,
      st: () => c.win.st, zapiszOko: patch => { Object.assign(c.win.st, patch); c.save(); },
      krok: (label, n) => { if (c.commit(label, () => { c.win.st.krok = n; })) H().undo[H().undo.length - 1].start = id; }, // after a reload the house takes this one back (50-shell.js)
      widok: () => c.view(), ustawWidok: v => c.setView(v), dane: () => przDane(!(pdl && pdl.zapis)),
      zaznacz: n => c.select(n), karta: n => { c.select(n); c.openType('karta', { free: true, lens: true }); },
      otworz: typ => c.openType(typ, { free: true }),
      zagrajA: r => B.playA(r, { class: 'prz-zagraj', title: t('Zagraj: {0}', r.short) }, B.playIcon(), h('span', { text: t('Zagraj') })),
      zagraj: r => { if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r)); },
      zywyKafel, kafelOtwarty: zkOtwarty, zywyMozliwy: zkMozliwy, // 54d-zywe-kafle.js: a laid thing with room lives, and says what moved
      ...startPowloka(), // what else may lie on Start and how it opens (54b-na-starcie.js)
      zamknijMenu: closeMenus, menu: (items, at, poZamknieciu = null) => { openMenu(null, items, at || { x: innerWidth / 2 - 160, y: innerHeight / 3 }); if (poZamknieciu) oknoPoZamknieciu(poZamknieciu); }, podmenu: (b, items) => openMenu(b, items), nazwij: (label, v, ok, at) => promptPop(null, label, v, ok, false, at || { x: innerWidth / 2 - 140, y: innerHeight / 3 }), busy: on => c.busy(on), telefon: c.phone,
      pokretlo: n => mod.pok.get(n),
      paleta: () => ({ plyta: przKolor('--plate'), plyta2: przKolor('--plate-2'), zywe: przKolor('--g4') || przKolor('--h5'), dawne: przKolor('--g1') || przKolor('--cold'),
        tekst: przKolor('--ink'), tekst2: przKolor('--ink-2'), tlo: przKolor('--ground'), reka: przKolor('--hand'), zimny: przKolor('--h0') || przKolor('--cold'),
        rampa: ['--h0', '--h1', '--h2', '--h3', '--h4', '--h5'].map(przKolor), tusze: ['--ink', '--hk1', '--hk2', '--hk3', '--hk4', '--hk5'].map(przKolor) }),
      // oko 1b: prawda o projekcie z tych samych źródeł co stara Mapa i Ściana (app.js: heatOf, ago, sigil; 30-wall.js: ustalenia)
      wiekDni: r => (r.last_ts ? (B.SNAP - r.last_ts) / B.DAY : null),
      kiedy: ts => (ts ? B.ago(ts) : t('bez commitów')), ruchKadru: B.ruchKadru,
      ile: (n, a, b, c) => tn(n, a, b, c),
      znak: (r, size) => B.sigil(r, size), zdanie: r => B.zdanieO(r),
      aktywnosc: (r, n) => { const end = Math.floor(B.SNAP / B.DAY), v = []; for (let i = n - 1; i >= 0; i--) v.push((r.days || {})[new Date((end - i) * B.DAY * 1000).toISOString().slice(0, 10)] || 0); return v; },
      ustalenia: r => { const fs = (r.findings || []).filter(f => (f.sev === 'high' || f.sev === 'mid') && f.who !== 'agent'), czeka = B.doDecyzji(r);
        return { czeka: czeka.length, wysokie: czeka.some(f => f.sev === 'high'), zdecydowane: fs.length - czeka.length, zdania: czeka.slice().sort((a, b) => (a.sev === 'high' ? 0 : 1) - (b.sev === 'high' ? 0 : 1)).map(f => ({ tekst: String(f.title || '').replace(/`/g, ''), wysokie: f.sev === 'high' })) }; },
      graWOknie: () => gamesInWindow(),
      mozeCofnac: () => H().undo.length > 0,
      powiedz: s0 => jtoast(s0), powiedzZ: (s0, akcja) => jtoast(s0, akcja, 9000),
      zagrajObok: r => { if (B.HOOK.play?.(r, { beside: true }) !== true) B.openUrl(B.adresGry(r)); },
      // R16 (Opus czatu, 16 XII; Fable oddała to 15 XII 22:14): kafel niesiony nad innym oknem mówi przy ręce, co zrobi
      // puszczenie, a puszczony tam robi to w tamtym oknie (50-shell.js: dropOver, dropThing). Liczy się okno, które oko
      // widzi pod ręką: Przestrzeń nad innym oknem nie oddaje mu rzeczy, które ręka niesie w jej własnym środku.
      nadOknem: (name, x, y) => (name && (c.overOther(x, y) || rekaNadZakladkaJest(x, y)) ? c.dropOver(name, x, y) : c.dropOver(null)),
      upusc: (name, x, y) => !!name && (c.overOther(x, y) || rekaNadZakladkaJest(x, y)) && c.drop(name, x, y) === true,
      // słowo prosto z serca (zlecenie W): „Zostaw słowo przy …” z menu rzeczy, rodziny i pustego miejsca; okno pisania jest to samo co pod Ctrl+. (55-feedback.js)
      slowoMozna: ids => (!mod.slowo ? t('Słowo z serca się nie wczytało.') : ids.length ? slowoPowod(mod, ids) : null),
      // at: punkt na ekranie (prawy klik albo kursor), przy którym staje okno pisania
      slowo: (ids, rodzaj, at) => { const o = inst && mod.slowo ? slowoOpt(mod, zp, inst, ids, at) : null; if (o) uwagaPop(box, null, o); },
      // the menu line says where the word goes: the owner's to the house and the agents, a guest's stays in this browser (as the dialog says)
      slowoOpis: () => (miejsceJa ? t('agenci dostaną je razem z tym, na co teraz patrzysz') : hasMiejsce() ? t('jesteś gościem: nie dojdzie, póki nie wejdziesz jako właściciel') : t('ta strona nie ma domu: zostanie w tej przeglądarce')),
      // „Zacznij tu nowy projekt…” w menu pustego miejsca: zapala się, gdy okno nowego projektu jest (55d-nowy-projekt.js, Opus Code)
      mozeNowyProjekt: () => typeof nowyProjekt === 'function',
      nowyProjekt: at => nowyProjekt(at),
      // napis „gość: tylko w tej przeglądarce” w pasku prowadzi do tych samych drzwi co okno słowa
      wejdz: hasMiejsce() && !zp.wlasciciel && !zp.bezDomu ? () => wejdzJakoWlasciciel().then(() => jtoast(t('Jesteś w środku jako właściciel: słowa idą już do agentów. Układ Przestrzeni zacznie zapisywać się w domu po przeładowaniu strony.'), { label: t('Przeładuj'), act: () => location.reload() }, 12000))
        .catch(e => jtoast(t('Drzwi nie wpuściły: {0}', String(e && e.message || e).slice(0, 160)), null, 9000)) : null,
      startTutaj: v => { if (v === undefined) return lsGet(PRZ_START) === '1'; lsSet(PRZ_START, v ? '1' : '0'); jtoast(v ? t('Jaskinia będzie się otwierać na zakładce „Start”.') : t('Jaskinia otwiera się tam, gdzie ją zostawisz.')); return v; },
    };
    let rysujT = null; if (pdl) Object.assign(powloka, pdl.powloka({ mod, zp, pasek, inst: () => inst }));
    powloka.poRegule = () => rysujT?.(); powloka.imie = kto => wlZLoginu(kto);
    powloka.skladMenu = (k, sk, ustaw) => skladMenu(sk, k, (k1, v) => ustaw(k1, v, t('kafle: {0} — {1}', t(SKLAD_KAFLI.find(x => x[0] === k1)?.[1] || k1), t(SKLAD_STAN.find(x => x[0] === v)?.[1] || v))), SKLAD_KAFLI, 'Na kaflach: {0}');
    const od = mod.odczucie && mod.odczucie.utworzOdczucie ? mod.odczucie.utworzOdczucie({ pokretlo: powloka.pokretlo }) : null;
    const tIn = h('div', { class: 'wpn-in' }), tBox = h('aside', { class: 'wpn-l', 'aria-label': t('Panel T: skład kafli') }, tIn), miejsce = h('div', { class: 'prz-miejsce' });
    const wrap = c.phone || pdl ? miejsce : h('div', { class: 'wall-wrap prz-wrap' }, tBox, miejsce);
    box.append(wrap);
    if (wrap !== miejsce) rysujT = skladPanel(c, wrap, tBox, tIn, () => inst && inst.api);
    inst = mod.dom.utworzPrzestrzen({ box: miejsce, model: mod.M, Reka: mod.reka.Reka, podepnijReke: mod.wskaznik.podepnijReke, drabina: mod.drabina,
      barwyZycia: mod.kolor.barwyZycia, mieszajHex: mod.kolor.mieszajHex, kolor: mod.kolor, odczucie: od, zapis: zp.z, powloka, pasek, winId: id, uklady: zp.uklady || null });
    PRZ.set(id, { inst, pasek, box, zp, pasOkien: powloka.pasekOkien, podloga: !!pdl, start: !pdl || !pdl.zapis }); przSlowoMod = mod; startPasRysuj();
    rysujT?.();
    if (!pdl || !pdl.zapis) (window.__PRZESTRZEN = window.__PRZESTRZEN || new Map()).set(id, inst.api); // the hand's trials look for Start here
    // what was laid from another tab lies down when Start is on the screen again (behind a tab it has no size, so no place to put it)
    let naEkranie = false; const roS = new ResizeObserver(() => { const w = miejsce.clientWidth > 0; if (w && !naEkranie && !(pdl && pdl.zapis)) requestAnimationFrame(() => { if (zywa) startWez(inst.api, miejsce); }); naEkranie = w; }); roS.observe(miejsce); c.onDispose(() => roS.disconnect());
    updateHead(id); pdl?.gotowe?.(inst);
  }).catch(err => { console.error(err); czeka.textContent = t('Przestrzeń nie dała się wczytać: {0}', String(err && err.message || err)); });
}
/* Strojenie (oko 1b, umowa § 7): mięsistość i wygląd Przestrzeni jako okno powłoki, które stawia się obok Przestrzeni.
   Presety Spokój / Rzemiosło / Soczyście z odczucie.mjs (PRESETY_ODCZUCIA; fala tylko w Soczyście), wyłączniki efektów,
   liczby z deklaracji (public/pokretla.mjs: odczucie.* i wyglad.przestrzen.*), „Kopiuj dla agentów”. Zmiana działa od razu
   (__PRZ_POKRETLA.ustaw); wartości idą za właścicielem, a okno mówi to wprost. Dawca układu: public/srodowisko.js. */
function renderStrojenie(box, c) {
  const wrap = h('div', { class: 'jk-pad prz-str' }, h('p', { class: 'prz-czeka', text: t('Strojenie się wczytuje…') }));
  box.append(wrap);
  let zywe = true;
  const odswiez = () => { if (zywe) rysuj(); };
  c.onDispose(() => { zywe = false; PRZ_STROJ_SLUCH.delete(odswiez); });
  let mod = null;
  const zapisz = () => { const dekl = mod.pokretla.POKRETLA, z = {}; for (const d of dekl) if (/^(odczucie\.|wyglad\.przestrzen\.)/.test(d.nazwa) && JSON.stringify(mod.pok.get(d.nazwa)) !== JSON.stringify(d.domyslna)) z[d.nazwa] = mod.pok.get(d.nazwa); lsSet(PRZ_STROJENIE, JSON.stringify(z)); };
  const ustaw = (n, v) => { window.__PRZ_POKRETLA.ustaw(n, v); zapisz(); };
  function rysuj() {
    const dekl = mod.pokretla.POKRETLA.filter(d => /^(odczucie\.|wyglad\.przestrzen\.)/.test(d.nazwa) && d.typ !== 'cien');
    const PR = (mod.odczucie && mod.odczucie.PRESETY_ODCZUCIA) || {};
    const wart = n => mod.pok.get(n);
    const presety = h('div', { class: 'prz-str-pr' }, Object.entries(PR).map(([k, p0]) => h('button', { class: 'jk-tb prz-g', type: 'button', text: t(p0.nazwa), title: t('Preset „{0}”: nakłada swoje wartości na pokrętła odczucia', t(p0.nazwa)),
      onclick: () => { for (const [n, v] of Object.entries(p0.wartosci)) if (mod.pok.has(n)) mod.pok.set(n, v); mod.pok.set('odczucie.fala', k === 'soczyscie'); window.__PRZ_POKRETLA.ustaw('odczucie.miesistosc', wart('odczucie.miesistosc')); zapisz(); rysuj(); } })),
      h('button', { class: 'jk-tb prz-g', type: 'button', text: t('Domyślne'), onclick: () => { for (const d of dekl) mod.pok.set(d.nazwa, d.domyslna); window.__PRZ_POKRETLA.ustaw('odczucie.miesistosc', wart('odczucie.miesistosc')); zapisz(); rysuj(); } }));
    const suwak = (d) => { const z = d.zakres || { od: 0, do: 1, krok: 0.01 }, v = Number(wart(d.nazwa));
      const lb = h('span', { class: 'prz-str-v', text: `${+v.toFixed(3)}${d.jednostka ? ' ' + d.jednostka : ''}` });
      const i = h('input', { type: 'range', min: String(z.od), max: String(z.do), step: String(z.krok || 0.01), value: String(v), 'aria-label': d.nazwa });
      i.addEventListener('input', () => { lb.textContent = `${+Number(i.value).toFixed(3)}${d.jednostka ? ' ' + d.jednostka : ''}`; ustaw(d.nazwa, Number(i.value)); });
      return h('label', { class: 'prz-str-l', title: d.opis || '' }, h('span', { class: 'prz-str-n', text: d.nazwa.replace(/^(odczucie|wyglad\.przestrzen)\./, '') }), i, lb); };
    const przel = (d) => { const i = h('input', { type: 'checkbox' }); i.checked = !!wart(d.nazwa); i.addEventListener('change', () => ustaw(d.nazwa, i.checked));
      return h('label', { class: 'prz-str-l prz-str-w', title: d.opis || '' }, i, h('span', { class: 'prz-str-n', text: d.nazwa.replace(/^(odczucie|wyglad\.przestrzen)\./, '') })); };
    const glowny = dekl.find(d => d.nazwa === 'odczucie.miesistosc');
    const info = dekl.find(d => d.nazwa === 'wyglad.przestrzen.informacje');
    const grupy = new Map();
    for (const d of dekl) { if (d === glowny || d === info) continue; const g = (d.grupa || '').replace(/^Odczucie \/ /, ''); if (!grupy.has(g)) grupy.set(g, []); grupy.get(g).push(d); }
    wrap.replaceChildren(
      h('p', { class: 'prz-str-lead', text: t('Zmiana działa od razu w każdej otwartej Przestrzeni.') + ' ' + ustZdanie(false) }),
      presety,
      glowny ? h('div', { class: 'prz-str-glowny' }, suwak(glowny)) : null,
      info ? h('div', { class: 'prz-str-glowny' }, (() => { const e = przel(info); e.querySelector('.prz-str-n').textContent = t('Informacje przy przesuwaniu (położenie, przesunięcie, wymiary)'); return e; })()) : null,
      ...[...grupy].map(([g, ds]) => h('details', { class: 'prz-str-g', open: /Mięsistość$|Przestrzeń/.test(g) ? true : null }, h('summary', { text: t(g) }),
        ds.filter(d => d.typ === 'tak-nie').map(przel), ds.filter(d => d.typ === 'liczba' || d.typ === 'czas').map(suwak))),
      h('div', { class: 'prz-str-st' }, h('button', { class: 'jk-tb prz-g', type: 'button', text: t('Kopiuj dla agentów'), title: t('Wartości jako JSON do schowka'),
        onclick: () => { const z = {}; for (const d of dekl) z[d.nazwa] = wart(d.nazwa); B.copyText(JSON.stringify(z, null, 1), t('Skopiowane: {0} pokręteł jako JSON.', Object.keys(z).length)); } })));
  }
  przLaduj().then(m => { if (!zywe) return; mod = m; PRZ_STROJ_SLUCH.add(odswiez); rysuj(); }).catch(err => { wrap.textContent = t('Strojenie nie dało się wczytać: {0}', String(err && err.message || err)); });
}
Object.assign(TYPES, {
  strojenie: { group: 'misc', name: 'Strojenie', glyph: 't_przestrzen', desc: 'Mięsistość i wygląd Przestrzeni: suwak, presety Spokój / Rzemiosło / Soczyście, wyłączniki efektów, „Kopiuj dla agentów”.', render: renderStrojenie },
  przestrzen: { group: 'all', name: 'Przestrzeń', glyph: 't_przestrzen', fill: true, noZoom: true, key: 'przestrzen',
    desc: 'Twoje projekty w dwóch stanach: stały (tam, gdzie je położysz) i ciekły (wypełniają okno, ważniejsze większe). K przełącza.',
    stKey: st => (st && st.v) || 1, // the window keeps its own state (t, step of undo): no rebuild for it, onSt says it
    menu: id => { const m = PRZ.get(id)?.inst?.api?.menuOkna?.(); return m ? [{ sep: true }, !L.podloga || L.podloga.sama ? { label: t('Połóż pod okna: Start staje się pulpitem'), desc: t('ten sam Start, tylko pod oknami; reszta stoi, gdzie stała, a Ctrl+Z oddaje'), icon: 't_przestrzen', act: () => podlogaZeStartu(id) } : null, ...m.polozenie, { sep: true }, ...m.uklady, { label: t('Co pokazują kafle…'), icon: 'eye', desc: t('każda część: zawsze, gdy się zmieści, nigdy; prawy klik na części kafla robi to samo'), sub: b => openMenu(b, skladKafliMenu(PRZ.get(id).inst.api)) }, { label: t('Rozmiar'), desc: m.miara.teraz, sub: b => openMenu(b, [{ head: t('Rozmiar') }, ...m.miara.wybor]) }, ...m.przelaczniki] : []; },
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
