/* ---------- the same library in the house ----------
   What he brought from Blockbench lived in one browser: the phone did not have it, and no game in the house could build with it (his need 472). „Zostaw w domu"
   lays his models there after one question, and any other Jaskinia of his takes them back. A file in the house is one file, so a model that needs others beside
   it (.gltf with a .bin, .obj with pictures) stays here, and the window says so. The tools read the same files (jk.plik, jaskinia/modele) */
let MAT_DOM = null; // key → { id, nazwa, rozmiar }; null: not asked yet
const matKlucz = (nazwa, rozmiar) => String(nazwa || '').toLowerCase() + '|' + rozmiar;
async function matDom(swiezo = false) {
  if (MAT_DOM && !swiezo) return MAT_DOM; if (!hasMiejsce()) return (MAT_DOM = new Map());
  const { d } = await rzGet('/api/srodowisko/spis?rodzaj=plik/1&ile=500&pola=id,cechy.nazwa,cechy.rozmiar'), m = new Map();
  for (const x of arr(d && d.rzeczy)) { const c = x.cechy || {}; if (MAT_MODEL.test(c.nazwa || '') && !m.has(matKlucz(c.nazwa, c.rozmiar))) m.set(matKlucz(c.nazwa, c.rozmiar), { id: x.id, nazwa: c.nazwa, rozmiar: c.rozmiar }); }
  return (MAT_DOM = m);
}
/* <mat-dom> what goes to the house, what may be brought from it, and what has to stay here (worker/materialy-w-domu.test.mjs) */
function matRoznica(lokalne, dom) {
  const modele = lokalne.filter(m => m.kind === 'model' && m.main), jest = new Set(modele.map(m => matKlucz(m.main.name, m.main.size)));
  const zostaja = modele.filter(m => !dom.has(matKlucz(m.main.name, m.main.size)) && (arr(m.deps).length > 0 || m.main.size > OKNO_WGRYWA));
  return { doDomu: modele.filter(m => !dom.has(matKlucz(m.main.name, m.main.size)) && !zostaja.includes(m)).sort((a, b) => a.main.size - b.main.size), zostaja, stad: [...dom].filter(([k]) => !jest.has(k)).map(([, x]) => x) };
}
/* </mat-dom> */
async function matZostaw(lista, krok) { // one after another, the smallest first; what the house did not take is said in its own words
  let ile = 0; for (const m of lista) {
    krok(++ile, lista.length, m.name); const u8 = new Uint8Array(await (await fileBlob(m.main.sha)).arrayBuffer()), id = await plikDoDomu(u8, m.main.name);
    if (MAT_DOM) MAT_DOM.set(matKlucz(m.main.name, m.main.size), { id, nazwa: m.main.name, rozmiar: m.main.size });
  } return ile;
}
async function matWez(lista, krok) {
  const pliki = []; for (const x of lista) { krok(pliki.length + 1, lista.length, x.nazwa); const r = await fetch(new URL('/api/srodowisko/bajty?rzecz=' + encodeURIComponent(x.id), location.href).href, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(x.nazwa + ': ' + r.status); pliki.push({ name: x.nazwa, blob: await r.blob() }); }
  return matImport(pliki, 'dom');
}
/* the strip under the tiles; it draws itself again when the library or the house changes */
function matDomPas(host, sel, say) {
  let robi = false;
  const rysuj = async (swiezo = false) => {
    if (!hasMiejsce()) { host.replaceChildren(); return; }
    let dom; try { if (miejsceJa === null) await askDoor(); dom = await matDom(swiezo); } catch { host.replaceChildren(); return; }
    const { doDomu, zostaja, stad } = matRoznica(await matList(), dom); if (!host.isConnected) return; const wl = miejsceJa === true, waga = l => oknoRozmiar(l.reduce((a, x) => a + (x.main ? x.main.size : x.rozmiar || 0), 0));
    const praca = async (co) => { if (robi) return; robi = true; try { await co((i, n, nazwa) => say(t('{0} z {1}: {2}', i, n, nazwa))); } catch (err) { jtoast(t('Dom przerwał: {0}', String(err && err.message || err).slice(0, 160)), null, 9000); } finally { robi = false; say(''); rysuj(); } };
    const wez = l => praca(async krok => { matSay(await matWez(l, krok), sel); });
    host.replaceChildren(...[
      wl && doDomu.length ? h('button', { class: 'btn mt-dodomu', type: 'button', onclick: ev => askPop(ev.currentTarget, { title: t('Zostaw w domu'), text: t('{0} ({1}). Potem masz je też na telefonie, a gry i edytory w Jaskini mogą z nich budować. Zobaczy je też znajomy z linku i agent, bo dom jest otwarty.', tn(doDomu.length, 'model', 'modele', 'modeli'), waga(doDomu)), ok: t('Zostaw w domu'), okClass: '', cancel: t('Nie') }, () => praca(async krok => { const n = await matZostaw(doDomu, krok); jtoast(t('W domu: {0}', tn(n, 'model', 'modele', 'modeli'))); })) }, icon('t_materialy', 14), h('span', { text: t('Zostaw w domu ({0})', doDomu.length) })) : null,
      stad.length ? h('h4', { text: t('W domu, a nie w tej przeglądarce') }) : null,
      stad.length ? h('div', { class: 'jk-chips' }, stad.length > 1 ? h('button', { class: 'jk-chip', type: 'button', onclick: () => wez(stad) }, icon('plus', 13), h('span', { text: t('Weź wszystkie') }), h('small', { text: waga(stad) })) : null, stad.slice(0, 60).map(x => h('button', { class: 'jk-chip', type: 'button', title: x.nazwa, onclick: () => wez([x]) }, icon('t_materialy', 13), h('span', { text: stem(x.nazwa) }), h('small', { text: oknoRozmiar(x.rozmiar || 0) })))) : null,
      wl && zostaja.length ? h('p', { class: 'mt-note', text: t('Zostają tylko tutaj, bo mają pliki obok albo ważą ponad 1,5 MB: {0}. Zapisane jako .bbmodel albo .glb wejdą całe.', zostaja.map(m => m.name).slice(0, 6).join(', ')) }) : null,
      wl && !doDomu.length && !stad.length && dom.size ? h('p', { class: 'mt-note', text: t('Wszystkie te modele leżą też w domu.') }) : null].filter(Boolean));
  };
  rysuj(true); return rysuj;
}
