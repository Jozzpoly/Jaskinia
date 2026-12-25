/* ---------- the same library in the house ----------
   What he brought from Blockbench lived in one browser: the phone did not have it, and no game in the house could build with it (his need 472). „Zostaw w domu"
   lays his models there after one question, and any other Jaskinia of his takes them back. A file in the house is one file, so a model that needs others beside
   it (.gltf with a .bin, .obj with pictures) stays here, and the window says so. The tools read the same files (jk.plik, jaskinia/modele).
   A model is known by what is in it, not by its name and size: a cube moved by one pixel in Blockbench gives a file exactly as long as before (the second eyes,
   24 Dec). The house names bytes by the SHA-256 of its own record of them (worker/miejsce.mjs, przygotujZapis), and the same can be counted here */
let MAT_DOM = null, matDomRobi = false; // MAT_DOM: { tresci, rozmiary, najnowsze: name → the newest file under it }; null: not asked yet
const MAT_ODCISK = new Map(), matImie = n => String(n || '').toLowerCase(), matPlikNazwa = m => m.name + '.' + extOf(m.main.name);
document.addEventListener('jk:materialy', ev => { if (ev.detail && ev.detail.dom && ev.detail.other) MAT_DOM = null; }); // another tab of his laid something there
/* <mat-dom> (worker/materialy-w-domu.test.mjs) */
async function matDom(swiezo = false) {
  if (MAT_DOM && !swiezo) return MAT_DOM;
  const w = { tresci: new Set(), rozmiary: new Set(), najnowsze: new Map() }; let mam = 0;
  for (let k = 0; hasMiejsce() && k < 20; k++) {
    const { d, status } = await rzGet('/api/srodowisko/spis?rodzaj=plik/1&ile=500' + (mam ? '&pomin=' + mam : '') + '&pola=id,cechy.nazwa,cechy.rozmiar,cechy.tresc');
    if (!d || !Array.isArray(d.rzeczy)) throw new Error(t('Dom nie powiedział teraz, co w nim leży ({0}).', status)); // a silent house is not an empty one
    for (const x of d.rzeczy) { const c = x.cechy || {}, n = matImie(c.nazwa); if (!MAT_MODEL.test(n)) continue; w.tresci.add(c.tresc); w.rozmiary.add(c.rozmiar); if (!w.najnowsze.has(n)) w.najnowsze.set(n, { id: x.id, nazwa: c.nazwa, rozmiar: c.rozmiar, tresc: c.tresc }); }
    mam += d.rzeczy.length; if (!d.rzeczy.length || mam >= (d.razem || 0)) break;
  }
  return (MAT_DOM = w);
}
async function matOdcisk(sha) { // the name these bytes have in the house
  if (!MAT_ODCISK.has(sha)) { const b64 = await new Promise(async (ok, zle) => { try { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => zle(r.error); r.readAsDataURL(await fileBlob(sha)); } catch (err) { zle(err); } }); MAT_ODCISK.set(sha, await sha256(new Blob(['bajty/1\n' + b64]))); }
  return MAT_ODCISK.get(sha);
}
async function matZnaki(modele, dom) { const w = new Map(); for (const m of modele) if (m.main && dom.rozmiary.has(m.main.size)) w.set(m.id, await matOdcisk(m.main.sha)); return w; } // counted only where the size says it may lie there
/* what goes to the house, what may be brought from it (the newest under each name, also newer than the one here), and what has to stay here */
function matRoznica(lokalne, wszystkie, dom, znaki) {
  const modele = lokalne.filter(m => m.kind === 'model' && m.main), nowe = modele.filter(m => !dom.tresci.has(znaki.get(m.id))), zostaja = nowe.filter(m => arr(m.deps).length > 0 || m.main.size > OKNO_WGRYWA), mam = new Set(wszystkie.map(m => znaki.get(m.id)).filter(Boolean)), nazwy = new Set(modele.map(m => matImie(matPlikNazwa(m))));
  return { doDomu: nowe.filter(m => !zostaja.includes(m)).sort((a, b) => a.main.size - b.main.size), zostaja, stad: [...dom.najnowsze.values()].filter(x => !mam.has(x.tresc)).map(x => ({ ...x, nowsza: nazwy.has(matImie(x.nazwa)) })) };
}
/* one after another, the smallest first. The same content asked for twice within the hour (an answer lost on the way, two windows) is one thing: the house knows it by op */
async function matZostaw(lista, krok) {
  let ile = 0;
  try {
    const dom = await matDom(true); // another window or tab may have laid some of them a moment ago
    for (const m of lista) {
      krok(ile + 1, lista.length, m.name); const o = await matOdcisk(m.main.sha), nazwa = matPlikNazwa(m);
      if (!dom.tresci.has(o)) { const id = await plikDoDomu(new Uint8Array(await (await fileBlob(m.main.sha)).arrayBuffer()), nazwa, { obszar: null }, 'mat-' + o.slice(0, 32) + '-' + Math.floor(Date.now() / 3600e3)); dom.tresci.add(o); dom.rozmiary.add(m.main.size); dom.najnowsze.set(matImie(nazwa), { id, nazwa, rozmiar: m.main.size, tresc: o }); }
      ile++;
    }
  } catch (err) { throw Object.assign(new Error(ile ? t('Dom przerwał po {0} z {1}: {2}', ile, lista.length, String(err && err.message || err).slice(0, 160)) : t('Dom przerwał: {0}', String(err && err.message || err).slice(0, 160))), { ile }); }
  return ile;
}
/* each model comes in by itself: one that did not come does not throw away those that did */
async function matWez(lista, krok) {
  const w = { done: [], skipped: [], nie: [] }; let i = 0;
  for (const x of lista) {
    krok(++i, lista.length, x.nazwa);
    try { const r = await fetch(new URL('/api/srodowisko/bajty?rzecz=' + encodeURIComponent(x.id), location.href).href, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(r.status); const q = await matImport([{ name: x.nazwa, blob: await r.blob() }], 'dom'); w.done.push(...q.done); w.skipped.push(...q.skipped); }
    catch { w.nie.push(x.nazwa); if (w.nie.length > 4 && !w.done.length) break; } // the house is not answering at all
  }
  return w;
}
/* </mat-dom> */
/* the strip under the tiles; it draws itself again when the library or the house changes, in every window and tab */
function matDomPas(host, sel, say) {
  let nr = 0; const nazwyKrotko = l => { const n = l.slice(0, 4).map(m => m.name); return n.join(', ') + (l.length > 4 ? ' ' + t('i jeszcze {0}', l.length - 4) : ''); };
  const rysuj = async (swiezo = false) => {
    const ten = ++nr; if (!hasMiejsce()) { host.replaceChildren(); return; }
    if (matDomRobi) { for (const b of host.querySelectorAll('button')) b.disabled = true; return; }
    let dom, r; try { if (miejsceJa === null) await askDoor(); dom = await matDom(swiezo); const wszystkie = [...(await matAll()).values()].filter(m => !m.gone && m.kind === 'model' && m.main); r = matRoznica(await matList(), wszystkie, dom, await matZnaki(wszystkie, dom)); }
    catch (err) { if (ten === nr && host.isConnected) host.replaceChildren(h('p', { class: 'mt-note' }, String(err && err.message || err) + ' ', h('button', { class: 'jk-chip', type: 'button', onclick: () => rysuj(true) }, h('span', { text: t('Zapytaj jeszcze raz') })))); return; }
    if (ten !== nr || !host.isConnected || matDomRobi) return; const { doDomu, zostaja, stad } = r, wl = miejsceJa === true, waga = l => oknoRozmiar(l.reduce((a, x) => a + (x.main ? x.main.size : x.rozmiar || 0), 0));
    const praca = async co => { // one window of one tab at a time
      if (matDomRobi) { jtoast(t('Chwila, poprzednie jeszcze idą.')); return; } matDomRobi = true; for (const b of host.querySelectorAll('button')) b.disabled = true;
      const zrob = () => co((i, n, nazwa) => say(t('{0} z {1}: {2}', i, n, nazwa)));
      try { if (navigator.locks) await navigator.locks.request('jaskinia-materialy-dom', { ifAvailable: true }, l => { if (!l) throw new Error(t('Druga karta Jaskini właśnie to robi.')); return zrob(); }); else await zrob(); }
      catch (err) { jtoast(String(err && err.message || err).slice(0, 220), null, 9000); } finally { matDomRobi = false; say(''); matEmit({ dom: true }); }
    };
    const wez = l => praca(async krok => { const w = await matWez(l, krok); if (w.done.length) matSay(w, sel); if (w.nie.length) { MAT_DOM = null; jtoast(t('Nie przyszły z domu: {0}.', w.nie.slice(0, 5).join(', ')), null, 9000); } });
    const zostaw = ev => askPop(ev.currentTarget, { title: t('Zostaw w domu'), text: t('{0} ({1}): {2}. Potem masz je też na telefonie, a gry i edytory w Jaskini mogą z nich budować. Zobaczy je każdy, kto wejdzie do Jaskini, i agenci.', tn(doDomu.length, 'model', 'modele', 'modeli'), waga(doDomu), nazwyKrotko(doDomu)), ok: t('Zostaw w domu'), okClass: '', cancel: t('Nie') }, () => praca(async krok => { const n = await matZostaw(doDomu, krok); jtoast(t('W domu: {0}', tn(n, 'model', 'modele', 'modeli'))); }));
    host.replaceChildren(...[
      wl && doDomu.length ? h('button', { class: 'btn mt-dodomu', type: 'button', onclick: zostaw }, icon('t_materialy', 14), h('span', { text: t('Zostaw w domu ({0})', doDomu.length) })) : null,
      stad.length ? h('h4', { text: t('W domu, a nie w tej przeglądarce') }) : null,
      stad.length ? h('div', { class: 'jk-chips' }, stad.length > 1 ? h('button', { class: 'jk-chip', type: 'button', onclick: () => wez(stad) }, icon('plus', 13), h('span', { text: t('Weź wszystkie') }), h('small', { text: tn(stad.length, 'model', 'modele', 'modeli') + ' · ' + waga(stad) })) : null, stad.slice(0, 60).map(x => h('button', { class: 'jk-chip', type: 'button', title: x.nazwa, 'data-dom-plik': x.id, onclick: () => wez([x]) }, icon('t_materialy', 13), h('span', { text: stem(x.nazwa) }), h('small', { text: (x.nowsza ? t('nowsza wersja') + ' · ' : '') + oknoRozmiar(x.rozmiar || 0) }))), stad.length > 60 ? h('span', { class: 'mt-note', text: t('i jeszcze {0}', stad.length - 60) }) : null) : null,
      wl && zostaja.length ? h('p', { class: 'mt-note', text: t('Zostają tylko tutaj, bo mają pliki obok albo ważą ponad 1,5 MB: {0}. Zapisane jako .bbmodel albo .glb wejdą całe.', nazwyKrotko(zostaja)) }) : null,
      wl && !doDomu.length && !zostaja.length && !stad.length && dom.tresci.size ? h('p', { class: 'mt-note', text: t('Wszystkie te modele leżą też w domu.') }) : null].filter(Boolean));
  };
  rysuj(true); return rysuj;
}
