/* ---------- what stands on this map, and what this machine stands on (24 Dec 2026, Opus Code) ----------
   A car keeps in its scene the id of the map it drives on, and of the models it is made of. The house reads that by itself at every save (worker/uzywa.mjs) and says it with
   the list of works. So in the menu of the map's window stands „Na tej mapie”: the car, the drone, the airship, each a click away, beside the map; and in the machine's menu
   „Stoi na: Duża wyspa” leads back. No tool wrote a word about another one: a game nobody has made yet has this from its first save, under whatever name it keeps the id.
   What the reader may not see is not in the list the house gives him, so it is not here either. */
/* <kto-tu> (worker/kto-tu-twarz.test.mjs runs this part by itself) */
const KTO_TU = 6;
const uzyteWScenie = stan => { try { return [...new Set(arr((JSON.stringify(stan) || '').match(/"[0-9a-z]{26}"/g)).map(x => x.slice(1, -1)))]; } catch { return []; } };
/* lista: the works of the house he sees (pracaZ), each with what it uses; id: this one; wScenie: what its scene holds right now, when it stands in a window. A version an agent laid
   beside a work is left out while the work itself is on the list: it is one machine, and its versions are in its own menu */
function ktoTuZwiazki(lista, id, wScenie = null) {
  const ja = lista.find(x => x.id === id), moje = new Set(wScenie || (ja ? ja.uzywa : [])), stoja = id ? lista.filter(x => x.id !== id && arr(x.uzywa).includes(id)) : [], sa = new Set(stoja.map(x => x.id));
  return { stoja: stoja.filter(x => !(x.z && x.z !== x.id && sa.has(x.z))), uzywa: lista.filter(x => x.id !== id && moje.has(x.id)) };
}
const ktoTuDom = q => (q.dom || (q.zrodlo && !q.zrodlo.dawna && q.zrodlo) || {}).id || null; // the thing in the house a living work is: his own, or the shared one he builds in
function ktoTuMenu(id, p) {
  praceCzytaj(); if (!PRACE.lista) return []; // it is asked for when a work comes into a window (zywaCtx); an old list is asked for anew and serves the next look
  const tu = (p.dom || p.zrodlo || {}).id || null, teraz = new Map([...ZYWE.values()].filter(q => q !== p && ktoTuDom(q) && zywaKto(q).length).map(q => [ktoTuDom(q), uzyteWScenie(q.d.stan)])); // a machine in the window beside has just been put on this map: the house hears of it in a moment, he sees it now. One whose window is closed waits in memory as he left it, so of that one the house knows more (Fable, 25 Dec: a car moved to another island in a second tab stood on this map until a reload)
  const l = praceLista().map(x => (teraz.has(x.id) ? { ...x, uzywa: teraz.get(x.id) } : x)), z = ktoTuZwiazki(l, tu, uzyteWScenie(p.d.stan)), mapa = f => /^mapa/.test(f || '');
  const czym = x => [(guestNow(x.gosc) || {}).tytul, x.jego ? (miejsceJa === true ? t('Ty') : 'Jozz') : x.od].filter(Boolean).join(' · '), poz = (x, label, desc) => ({ label, desc, icon: 't_praca', act: () => ktoTuOtworz(x, id) }), reszta = z.stoja.length - KTO_TU;
  return [z.stoja.length ? { sep: true } : null, z.stoja.length ? { head: mapa(p.format || (l.find(x => x.id === tu) || {}).format) ? t('Na tej mapie') : t('Używają tego') } : null, ...z.stoja.slice(0, KTO_TU).map(x => poz(x, x.nazwa, czym(x))),
    reszta > 0 ? { note: t('i jeszcze {0}: są w Warsztacie', reszta) } : null, z.uzywa.length ? { sep: true } : null, ...z.uzywa.slice(0, 3).map(x => poz(x, mapa(x.format) ? t('Stoi na: {0}', x.nazwa) : t('Używa: {0}', x.nazwa), t('otwórz obok')))].filter(Boolean);
}
/* </kto-tu> */
/* It opens the way a link to it does, and then stands beside the window he asked from, both in sight. One that stood already only comes to the front; a guest, who looks at one thing
   at a time, goes over to it, and the same menu leads him back */
async function ktoTuOtworz(x, id) {
  const byly = new Set(allIds()), nid = await RZECZ_OTWIERA.siedlisko({ id: x.id }, { id: x.id, miejsce: [] }).catch(err => (console.error(err), null)); if (!nid) return oknoRzeczy({ id: x.id });
  const f = L.floats.findIndex(o => o.id === nid); if (phone || byly.has(nid) || f < 0 || !L.wins[id] || L.wins[nid].st.oglad) return nid;
  if (isFloat(id)) zywaDwaObok(id, nid, 0.485); else { L.floats.splice(f, 1); if (L.max) { L.max = null; L.lens = false; } winBeside(id, nid, 'right', 0.5); afterChange(); }
  focusWin(nid); return nid;
}
