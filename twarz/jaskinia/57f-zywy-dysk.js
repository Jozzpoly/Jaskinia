/* ---------- a folder of his disk, alive ----------
   Jozz, 19 Dec: „na teraz, to mam blendera, magicavoxel, blockbench, photoshop, ilustrator, asprite, itp itd”, „nie potrzebuję być we wszystkim lepszy od kazdego z nich, wiele z nich będę uzywał w ruznych formach
   i tak”; 27 Dec: „aby edytować na żywo”. Until now a file came in once and was a copy from that moment: the model he had just corrected in Blockbench had to be brought again by hand. Fable measured on 27 Dec that a page
   which was given the folder itself (not the files) may read it again after every save, without a question. So he shows a folder, or drops it here, once; he works in his own programs with twenty years in his hands, and
   what he saves there is a moment later here: in Materiały, and in every tool that says it can take the newer one (`e.jkZnowu` in its drop, worker/klocki-reka.mjs).
   Nothing leaves this browser: the folder is read, never written, and only the kinds the materials know (models and their pictures). A browser without it (Firefox, a phone) keeps the old „Folder”, read once.
   After a reload the browser may want one click before it lets the folder be read again; the chip says so. */
const DYSK = new Map(), DYSK_CO = 1500, DYSK_ILE = 8000, DYSK_GLEBOKO = 24; /* only against a folder that goes round in a circle, or the whole disk; what does not fit is said, not dropped in silence (his Blockbench folder: 55 models lay deeper than the six levels I had made up) */ // id → { id, hs: [the folder] or [the files dropped together], nazwa, stan: 'zyje' | 'czeka' | 'brak', pliki: rel → { rel, h, mt, size }, robi, jeszcze }
const dyskUmie = () => typeof window.showDirectoryPicker === 'function' && !phone, dyskZnany = n => MAT_MODEL.test(n) || MAT_SIDE.test(n);
const dyskBaza = (tryb, f) => new Promise((ok, zle) => { const o = indexedDB.open('jaskinia-dysk', 1); o.onupgradeneeded = () => o.result.createObjectStore('uchwyty', { keyPath: 'id' }); o.onerror = () => zle(o.error); o.onsuccess = () => { const db = o.result, tx = db.transaction('uchwyty', tryb), q = f(tx.objectStore('uchwyty')); tx.oncomplete = () => { db.close(); ok(q && q.result); }; tx.onerror = tx.onabort = () => { db.close(); zle(tx.error); }; }; });
const dyskMowi = () => document.dispatchEvent(new CustomEvent('jk:dysk'));

async function dyskSpis(h, rel, gl, out) { // models and pictures in it, six folders deep; what git and node keep is not his work
  for await (const [n, x] of h.entries()) {
    if (n[0] === '.' || n === 'node_modules') continue; if (out.length >= DYSK_ILE) { if (dyskZnany(n)) out.ponad = (out.ponad || 0) + 1; continue; }
    if (x.kind === 'directory') { if (gl < DYSK_GLEBOKO) await dyskSpis(x, rel + n + '/', gl + 1, out); } else if (dyskZnany(n)) out.push([rel + n, x]);
  }
  return out;
}
const dyskPlik = async (Z, p) => { const f = await p.h.getFile(); return { name: p.rel.split('/').pop(), blob: f, rel: p.rel }; };
/* What changed since the last look. A file still being written (it changed a moment ago, or is empty) waits for the next look: Photoshop writes beside and renames, others write in place */
async function dyskZmiany(Z) {
  const jest = [], zm = [], byly = new Set(); let zaraz = false; for (const h of Z.hs) if (h.kind === 'file') jest.push([h.name, h]); else await dyskSpis(h, h.name + '/', 0, jest); for (const [r] of jest) byly.add(r);
  Z.ponad = jest.ponad || 0; for (const [rel, h] of jest) {
    let f; try { f = await h.getFile(); } catch { zaraz = true; continue; }
    const p = Z.pliki.get(rel); if (p && p.mt === f.lastModified && p.size === f.size) { p.h = h; continue; }
    if (!f.size || Math.abs(Date.now() - f.lastModified) < 200) { zaraz = true; continue; }
    const q = { rel, h, mt: f.lastModified, size: f.size }; Z.pliki.set(rel, q); zm.push(q);
  }
  for (const r of [...Z.pliki.keys()]) if (!byly.has(r)) Z.pliki.delete(r); // a file gone from the disk stays in the library: only he deletes there
  return { zm, zaraz };
}
async function dyskZajrzyj(Z, pierwszy = false) {
  if (Z.stan === 'czeka') return; if (Z.robi) { Z.jeszcze = true; return; } Z.robi = true; Z.jeszcze = false; let zaraz = false;
  try {
    const w = await dyskZmiany(Z); zaraz = w.zaraz; if (Z.stan !== 'zyje') { Z.stan = 'zyje'; dyskMowi(); } if (w.zm.length) await dyskWez(Z, w.zm, pierwszy);
    if (Z.ladne !== Z.pliki.size) { Z.ladne = Z.pliki.size; dyskMowi(); }
  } catch (err) {
    if (err && err.name === 'NotAllowedError') { Z.stan = 'czeka'; dyskMowi(); } else if (err && err.name === 'NotFoundError') { if (Z.stan !== 'brak') { Z.stan = 'brak'; dyskMowi(); } } /* unplugged or renamed: when it is back under the same name, the same handle works again (Neon, 27 Dec) */ else console.error(err);
  } finally { Z.robi = false; if (Z.jeszcze || zaraz) setTimeout(() => dyskZajrzyj(Z), 260); }
}
// „koło” in A/ and „koło” in B/ are two things. The name is counted from the whole folder at every save, not only when it first came in: saved alone, A's would become a third thing (Krzemień, 27 Dec)
function dyskImie(Z, rel) { const typ = r => (MAT_MODEL.test(r) ? 'm' : MAT_ZRODLO.test(r) ? 'z' : MAT_PIC.test(r) ? 'o' : ''), n = stem(baseName(rel)), rodzic = rel.split('/').slice(-2, -1)[0] || '', tyle = [...Z.pliki.keys()].filter(r => typ(r) === typ(rel) && stem(baseName(r)).toLowerCase() === n.toLowerCase()).length; return rodzic && (MAT_OGOLNE.test(n) || tyle > 1) ? rodzic + ' · ' + n : n; }
async function dyskWez(Z, zm, pierwszy) {
  const wszystkie = [...Z.pliki.values()], modele = new Set(zm.filter(p => MAT_MODEL.test(p.rel))), obrazy = zm.filter(p => MAT_PIC.test(p.rel)), kat = r => r.slice(0, r.lastIndexOf('/') + 1), obok = wszystkie.filter(p => !MAT_MODEL.test(p.rel));
  // a picture that a model names from outside (.gltf, .obj) is a new look of that model, not a picture of its own
  const nosza = zm.some(p => !MAT_MODEL.test(p.rel)) ? wszystkie.filter(p => /\.(gltf|obj)$/i.test(p.rel) && !modele.has(p) && zm.some(q => !MAT_MODEL.test(q.rel) && kat(q.rel).startsWith(kat(p.rel)))) : [];
  const czytaj = async l => { const o = []; for (const p of l) try { o.push(await dyskPlik(Z, p)); } catch { p.mt = -1; } return o; }, sides = modele.size || nosza.length ? await czytaj(obok) : [];
  const wez = async (l, sam) => { const byly = new Map([...(await matAll()).values()].filter(m => !m.gone).map(m => [m.id, m])), r = await matImport(sam ? l : [...l, ...sides], 'dysk:' + Z.nazwa, f => dyskImie(Z, f.rel || f.name), pierwszy && l.length > 1 ? (i, n, name) => dyskPostep(t('Wczytuję {0} z {1}: {2}', i, n, name)) : null); await dyskPo(r, byly, pierwszy); return r; };
  let doszlo = [], zle = []; const zbierz = r => { doszlo.push(...r.done.filter(x => !x.error && !x.again)); zle.push(...r.done.filter(x => x.error)); };
  const zabrane = new Set(), model = async l => { const r = await wez(l); zbierz(r); for (const x of r.done) if (!x.error) { const m = (await matAll()).get(x.id); for (const d of (m && m.deps) || []) zabrane.add(baseName(d.name).toLowerCase()); } }; // a texture saved together with its model came in with it (Neon)
  for (const p of nosza) { const l = await czytaj([p]); if (l.length) await model(l); }
  if (modele.size && pierwszy) await model(await czytaj([...modele])); else for (const p of modele) { const l = await czytaj([p]); if (l.length) await model(l); }
  const same = obrazy.filter(p => (modele.size && pierwszy ? MAT_ZRODLO.test(p.rel) : !zabrane.has(baseName(p.rel).toLowerCase()))); /* the first look at a folder of models takes no picture on its own: they are the models' textures. A drawing from Aseprite is his work, not somebody's texture */ if (same.length) zbierz(await wez(await czytaj(same), true));
  dyskPostep(''); if (zle.length) jtoast(t('nie dało się wczytać: {0} ({1})', zle.map(x => x.name).join(', '), zle[0].error), null, 9000);
  else if (pierwszy && Z.ponad) jtoast(t('W „{0}” jest więcej, niż uniosę na żywo: wziąłem pierwsze {1} plików, a {2} zostało. Wskaż mniejszy folder, wejdzie cały.', Z.nazwa, DYSK_ILE, Z.ponad), null, 12000);
  else if (doszlo.length) jtoast(pierwszy ? t('Folder „{0}” jest na żywo: {1}. Zapisz coś w swoim programie, a tu zmieni się samo.', Z.nazwa, tn(doszlo.length, 'rzecz', 'rzeczy', 'rzeczy')) : t('Z dysku: {0}', doszlo.slice(0, 3).map(x => x.name).join(', ') + (doszlo.length > 3 ? ' +' + (doszlo.length - 3) : '')), null, pierwszy ? 7000 : 2600);
}
const dyskPostep = tekst => document.dispatchEvent(new CustomEvent('jk:dysk-postep', { detail: tekst }));
/* A saved file is a new version of the same thing: windows that showed the last one show it, and the tools hear of it. While he works, every Ctrl+S would leave a version, so one from this disk younger than ten minutes gives
   its place to the next; what he had before he sat down to it stays. The same bytes as an older version mean that he went back in his program: then that one is the newest look again */
async function dyskPo(r, byly, pierwszy) {
  for (const x of r.done) {
    const m = !x.error && (await matAll()).get(x.id); if (!m) continue; const root = m.root || m.id, stara = [...byly.values()].filter(q => (q.root || q.id) === root && q.id !== x.id).sort((a, b) => (b.ver || 1) - (a.ver || 1))[0];
    if (x.again ? pierwszy || !stara || (stara.ver || 1) < (m.ver || 1) : pierwszy && !stara) continue;
    if (x.again && stara) { await matPatch(x.id, q => { q.ver = (stara.ver || 1) + 1; }); matEmit({ changed: [] }); } // he went back to it: it is the newest one again, in the list too (Kornik)
    if (stara) matEmit({ zDysku: { byl: stara.id, id: x.id } }); if (stara && !x.again && /^dysk:/.test(stara.from || '') && !stara.ruch && Date.now() - (stara.added || 0) < 600e3) { await matPatch(stara.id, q => { q.gone = Date.now(); q.goneWhy = 'dysk'; }); matEmit({ changed: [] }); }
    niesNowsze(x.id);
  }
}

async function dyskPilnuj(Z) {
  Z.stan = 'zyje'; dyskMowi(); await dyskZajrzyj(Z, !Z.pliki.size);
  if (typeof FileSystemObserver === 'function' && !Z.obs) try { Z.obs = new FileSystemObserver(() => { clearTimeout(Z.t); Z.t = setTimeout(() => dyskZajrzyj(Z), 120); }); for (const h of Z.hs) await Z.obs.observe(h, { recursive: h.kind === 'directory' }); } catch { Z.obs = null; } // the browser tells by itself; the slow look stays, for what it misses
}
async function dyskDodaj(h, znane = false) {
  const hs = [].concat(h); for (const Z of DYSK.values()) if (Z.hs.length === hs.length && (await Promise.all(hs.map((q, i) => Z.hs[i].isSameEntry(q).catch(() => false)))).every(Boolean)) { if (Z.stan !== 'zyje') await dyskWznow(Z); else await dyskZajrzyj(Z); return Z; }
  const Z = { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), hs, nazwa: (hs[0].name || 'folder') + (hs.length > 1 ? ' +' + (hs.length - 1) : ''), stan: 'zyje', pliki: new Map() }; DYSK.set(Z.id, Z);
  await dyskBaza('readwrite', s => s.put({ id: Z.id, hs, nazwa: Z.nazwa, od: Date.now() })).catch(err => console.error(err)); if (znane) await dyskZmiany(Z); /* just brought in by the drop itself */ await dyskPilnuj(Z);
  if (!Z.pliki.size) jtoast(t('W tym folderze nie ma modeli ani obrazków. Pilnuję go i tak: co tu zapiszesz, pojawi się samo.')); return Z;
}
async function dyskWybierz() { let h = null; try { h = await window.showDirectoryPicker({ id: 'jaskinia', mode: 'read' }); } catch (err) { if (err && err.name !== 'AbortError') jtoast(t('Przeglądarka nie dała tego folderu: {0}', err.message)); return null; } return dyskDodaj(h); }
async function dyskWznow(Z) { let s = 'denied'; try { for (const h of Z.hs) if ((s = await h.requestPermission({ mode: 'read' })) !== 'granted') break; } catch (err) { console.error(err); } if (s === 'granted') await dyskPilnuj(Z); else jtoast(t('Przeglądarka nie dała tego folderu: {0}', Z.nazwa)); }
async function dyskOdlacz(Z) { DYSK.delete(Z.id); if (Z.obs) Z.obs.disconnect(); await dyskBaza('readwrite', s => s.delete(Z.id)).catch(() => {}); dyskMowi(); jtoast(t('„{0}” nie jest już na żywo. Modele zostają w Materiałach.', Z.nazwa), { label: t('Cofnij'), act: () => dyskDodaj(Z.hs) }); }
/* dropped from the disk: the browser gives the folder or the file itself, so it is alive from the first moment. Asked at once, in the drop, or it is gone */
const dyskUpuszczone = dt => (dyskUmie() ? Promise.all([...(dt.items || [])].filter(i => i.kind === 'file' && i.getAsFileSystemHandle).map(i => i.getAsFileSystemHandle().catch(() => null))).then(l => l.filter(Boolean)) : Promise.resolve([]));

/* the strip in Materiały */
function dyskPas(host) {
  const rysuj = () => host.replaceChildren(...(DYSK.size ? [h('h4', { text: t('Na żywo z Twojego dysku') }), h('div', { class: 'jk-chips' }, [...DYSK.values()].map(Z => h('button', { class: 'jk-chip mt-dysk ' + Z.stan, type: 'button', 'data-dysk': Z.id,
    title: Z.stan === 'zyje' ? t('Co zapiszesz w tym folderze, zmienia się tutaj samo. Kliknij, żeby odłączyć') : Z.stan === 'czeka' ? t('Przeglądarka po odświeżeniu chce jednego kliknięcia, zanim znów go przeczyta') : t('Nie ma go już na dysku'),
    onclick: ev => { if (Z.stan === 'czeka') dyskWznow(Z); else openMenu(ev.currentTarget, [{ head: Z.nazwa }, { label: t('Zajrzyj teraz'), act: () => { Z.pliki.forEach(p => { p.mt = -1; }); dyskZajrzyj(Z); } }, { label: t('Odłącz'), desc: t('modele zostają w Materiałach'), act: () => dyskOdlacz(Z) }]); } },
    h('i', { class: 'mt-kropka' }), h('span', { text: Z.nazwa }), h('small', { text: Z.stan === 'zyje' ? tn(Z.pliki.size, 'plik', 'pliki', 'plików') : Z.stan === 'czeka' ? t('wznów') : t('nie ma go') }))))] : []));
  document.addEventListener('jk:dysk', rysuj); rysuj(); return () => document.removeEventListener('jk:dysk', rysuj);
}

/* the look every second and a half, while he may be looking; a hidden page looks as soon as he comes back */
setInterval(() => { if (!document.hidden) for (const Z of DYSK.values()) if (Z.stan === 'zyje' && !Z.obs) dyskZajrzyj(Z); }, DYSK_CO); setInterval(() => { for (const Z of DYSK.values()) if (Z.obs || Z.stan === 'brak') dyskZajrzyj(Z); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const Z of DYSK.values()) dyskZajrzyj(Z); }); addEventListener('focus', () => { for (const Z of DYSK.values()) dyskZajrzyj(Z); });
(async () => { if (!dyskUmie()) return; const l = await dyskBaza('readonly', s => s.getAll()).catch(() => []); for (const x of l || []) { const Z = { id: x.id, hs: x.hs, nazwa: x.nazwa, stan: 'czeka', pliki: new Map() }; DYSK.set(Z.id, Z); let s = 'prompt'; try { for (const q of x.hs) if ((s = await q.queryPermission({ mode: 'read' })) !== 'granted') break; } catch { /* the folder's disk is away */ } if (s === 'granted') dyskPilnuj(Z); } if (l && l.length) dyskMowi(); })();
window.__jkDysk = { DYSK, dodaj: dyskDodaj, zajrzyj: () => Promise.all([...DYSK.values()].map(Z => dyskZajrzyj(Z))) }; // for the tests and for an agent looking at what Jozz sees
