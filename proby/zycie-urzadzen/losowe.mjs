// Losowe życia kilku urządzeń (25 XII 2026: druga para oczu Opusa czatu wymyśliła je i znalazła nimi okna, które stały tylko w kopii; tu przeniósł Opus czatu).
// Każde ziarno to inny dzień: okna, karteczki, pulpity w pulpitach, wzory, zamykanie, cofanie, odświeżanie i zrywana sieć na dwóch albo trzech urządzeniach. Na końcu pytania są trzy:
// czy wszystkie urządzenia widzą to samo, czy każda rzecz położona i nieusunięta gdzieś stoi, i czy żadne okno nie stoi na dwóch pulpitach naraz.
//   node proby/zycie-urzadzen/losowe.mjs <od> <do> [urządzeń=2] [ruchów=30]      liczy życia i mówi, w których coś zginęło
//   node proby/zycie-urzadzen/losowe.mjs skroc <ziarno> [urządzeń] [ruchów]     najkrótszy ciąg ruchów, który to pokazuje
// DRZEWO=<folder> bierze stronę z innego drzewa. ZDEJMUJ=1 dokłada ruch „zdejmuje rzecz z pulpitu” (inne dni pod tymi samymi numerami, więc osobno).
import { fileURLToPath } from 'node:url';
import { swiat, losowanie } from './pulpity.mjs';

const CO = { okno: 8, oknoNa: 8, karteczka: 8, srodek: 4, wejdz: 5, wyjdz: 3, idz: 8, zakladka: 2, kopia: 3, zapisz: 2, zeWzoru: 3, zamknij: 3, przywroc: 3, zamknijOkno: 3, cofnij: 8, ponow: 3, odswiez: 2, siec: 3, czekaj: 14 };
export function ruchy(ziarno, n, urzadzen, zdejmuj = !!process.env.ZDEJMUJ) {
  const r = losowanie(ziarno * 7919 + 1), l = Object.entries(zdejmuj ? { ...CO, zdejmij: 6 } : CO), suma = l.reduce((a, [, v]) => a + v, 0);
  return Array.from({ length: n }, () => { let x = r() * suma, co; for (const [k, v] of l) if ((x -= v) < 0) { co = k; break; } return { kto: Math.floor(r() * urzadzen), co, a: r(), b: r() }; });
}
const polozone = (sp) => (((sp.L.podloga || {}).d || {}).regula || {}).dodane || {};
// co stoi: „pulpit|rzecz”, karteczka po tekście, okno po swojej kartce albo rodzaju (identyfikator dostaje nowy, gdy to samo okno przyszło z dwóch stron: repair, 15-store.js); kosz liczy się osobno
function obraz(stan) {
  const stoi = new Set(), kosz = new Set(), okna = new Map(), spisz = (sp, na, zywy) => { for (const w of Object.values(polozone(sp))) if (w.r === 'notatka') na.add(sp.id + '|' + w.tekst); for (const [id, w] of Object.entries(sp.L.wins)) { na.add(sp.id + '|' + (w.type === 'notatki' && (w.st || {}).note ? 'kartka ' + w.st.note : 'okno ' + w.type)); if (zywy) okna.set(id, [...(okna.get(id) || []), sp.name]); } };
  for (const sp of stan.spaces) spisz(sp, stoi, true); for (const x of stan.trash) if (x.kind === 'space') spisz(x.data.sp, kosz, false); return { stoi, kosz, okna };
}
export async function zycie(ziarno, lista, urzadzen) {
  const S = swiat({ los: losowanie(ziarno), siec: 120 }), U = [], K = [], ma = new Set(), zdjete = new Set(), slad = [], wez = (l, x) => l[Math.floor(x * l.length)]; let nr = 0;
  for (let i = 0; i < urzadzen; i++) { U.push(S.urzadzenie('u' + i)); K.push(await S.otworz(U[i], { ms: 15000 })); if (!i) { K[0].reka.nowyPulpitZakladka('Warsztat'); K[0].reka.nowyPulpitZakladka('Drugi'); K[0].persist(); await S.czekaj(20000); for (const p of obraz(K[0].store).stoi) ma.add(p); } }
  for (const [i, m] of lista.entries()) {
    if (m.co === 'czekaj') { const ms = 200 + Math.floor(m.a * m.a * 30000); await S.czekaj(ms); slad.push(`${i} mija ${(ms / 1000).toFixed(1)} s`); continue; }
    if (m.co === 'siec') { U[m.kto].zasieg = !U[m.kto].zasieg; slad.push(`${i} u${m.kto}: sieć ${U[m.kto].zasieg ? 'wraca' : 'znika'}`); continue; }
    if (m.co === 'odswiez') { const sesja = await K[m.kto].zamknij(); K[m.kto] = await S.otworz(U[m.kto], { ms: 3000, sesja }); slad.push(`${i} u${m.kto}: odświeża`); continue; }
    const k = K[m.kto], st = k.store, przed = obraz(st), tu = k.space.name, okna = Object.keys(k.space.L.wins), inny = wez(st.spaces.filter((s) => s.id !== k.space.id), m.b), zKosza = wez(st.trash.filter((x) => x.kind === 'space'), m.a), wzor = wez(st.saved.filter((x) => x.kind === 'space'), m.a), wPulpicie = wez(Object.entries(polozone(k.space)).filter(([, w]) => w.r === 'pulpit'), m.a), okno = wez(okna, m.a); let co = '';
    switch (m.co) {
      case 'okno': co = `nowe okno ${k.reka.okno('notatki', { note: k.noteNew('N' + ++nr) })} na ${tu}`; break;
      case 'oknoNa': if (okno && inny) { co = `okno ${okno} z ${tu} na ${inny.name}`; k.reka.oknoNa(okno, inny.id); } break;
      case 'karteczka': co = `karteczka K${++nr} na ${tu}`; k.reka.poloz({ r: 'notatka', tekst: 'K' + nr }, 100 + Math.floor(m.a * 800), 100 + Math.floor(m.b * 500)); break;
      case 'srodek': co = `pulpit W${++nr} położony na ${tu}`; k.reka.nowyWSrodku('W' + nr); break;
      case 'wejdz': if (wPulpicie) { k.reka.wejdz(wPulpicie[0]); co = `wchodzi do ${k.space.name}`; } break;
      case 'wyjdz': k.reka.wyjdz(); co = `wychodzi na ${k.space.name}`; break;
      case 'idz': if (inny) { k.setSpace(inny.id); co = `przechodzi na ${inny.name}`; } break;
      case 'zakladka': co = `nowy pulpit Z${++nr}`; k.reka.nowyPulpitZakladka('Z' + nr); break;
      case 'kopia': co = `kopia ${tu}`; k.reka.kopia(k.space.id); break;
      case 'zapisz': co = `wzór z ${tu}`; k.reka.zapisz(k.space.id); break;
      case 'zeWzoru': if (wzor) { co = `pulpit ze wzoru „${wzor.name}”`; k.reka.zZapisu(wzor.id); } break;
      case 'zamknij': co = `zamyka pulpit ${tu}`; k.deleteSpace(k.space.id); break;
      case 'przywroc': if (zKosza) { co = `oddaje z kosza ${zKosza.data.sp.name}`; k.restoreTrash(zKosza.id); } break;
      case 'zamknijOkno': if (okno) { co = `zamyka okno ${okno} na ${tu}`; k.reka.zamknijOkno(okno); } break;
      case 'zdejmij': { const id = wez(Object.keys(polozone(k.space)), m.a); if (id) { co = `zdejmuje ${polozone(k.space)[id].tekst || polozone(k.space)[id].r} z ${tu}`; k.reka.zdejmij([id]); } break; }
      case 'cofnij': co = `Ctrl+Z na ${tu}`; k.undo(); break;
      case 'ponow': co = `Ctrl+Y na ${tu}`; k.redo(); break;
    }
    if (!co) continue; k.persist(); slad.push(`${i} u${m.kto}: ${co}`); const po = obraz(k.store); // co zeszło w tym ruchu i nie poszło w nim do kosza, usunął on sam
    for (const p of przed.stoi) if (!po.stoi.has(p) && !(po.kosz.has(p) && !przed.kosz.has(p))) { ma.delete(p); zdjete.add(p); } for (const p of po.stoi) if (!przed.stoi.has(p) && !(m.co === 'przywroc' && zdjete.has(p))) ma.add(p); // oddane z kosza, a zdjęte gdzie indziej ręką: wolno mu nie wrócić await S.czekaj(Math.floor(m.b * m.b * 1500));
  }
  // wszyscy mają zasięg, każdy coś zapisuje i każdy raz odświeża stronę
  for (const u of U) u.zasieg = true; const puk = async () => { for (let r = 0; r < 3; r++) for (const k of K) { k.noteNew('puk'); k.persist(); await S.czekaj(30000); } };
  await S.czekaj(400000); await puk(); for (let i = 0; i < urzadzen; i++) { const sesja = await K[i].zamknij(); K[i] = await S.otworz(U[i], { ms: 30000, sesja }); } await puk();
  const zle = [], widok = (k) => JSON.stringify(k.store.spaces.map((s) => [s.id, s.name, Object.keys(s.L.wins).sort(), Object.values(polozone(s)).map((w) => w.tekst || w.p).sort()]).sort());
  for (const [i, k] of K.entries()) {
    const o = obraz(k.store), gdziekolwiek = new Set([...o.stoi, ...o.kosz].map((p) => p.split('|')[1])); if (widok(k) !== widok(K[0])) zle.push(`u${i} widzi co innego niż u0`);
    for (const p of ma) { const x = p.split('|')[1]; if (!gdziekolwiek.has(x)) zle.push(`u${i}: ${x} nie stoi nigdzie`); }
    for (const [id, l] of o.okna) if (l.length > 1) zle.push(`u${i}: okno ${id} stoi na ${l.join(' i ')}`);
    for (const s of k.store.spaces) { const f = s.L.floats.map((x) => x.id); if (new Set(f).size !== f.length || f.some((id) => !s.L.wins[id])) zle.push(`u${i}: popsuty układ ${s.name}`); for (const w of Object.values(s.L.wins)) if (w.type === 'notatki' && w.st.note && !k.store.notes[w.st.note]) zle.push(`u${i}: okno na ${s.name} bez swojej kartki`); }
  }
  if (S.blad) zle.push(String(S.blad.stack || S.blad)); return { zle, slad };
}
export async function skroc(ziarno, urzadzen, n) { // zdejmuje ruchy, dopóki zło zostaje
  let l = ruchy(ziarno, n, urzadzen), w = await zycie(ziarno, l, urzadzen); if (!w.zle.length) return null;
  for (let g = 2; ;) { const c = Math.ceil(l.length / g); let krocej = false; for (let i = 0; i < l.length; i += c) { const q = [...l.slice(0, i), ...l.slice(i + c)], r = await zycie(ziarno, q, urzadzen).catch(() => null); if (r && r.zle.length) { l = q; w = r; krocej = true; g = Math.max(g - 1, 2); break; } } if (!krocej) { if (g >= l.length) return w; g = Math.min(l.length, g * 2); } }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [a, b, c, d] = process.argv.slice(2);
  if (a === 'skroc') { const w = await skroc(+b, +c || 2, +d || 30); console.log(w ? [...w.slad, '', ...w.zle.slice(0, 8)].join('\n') : 'w tym życiu nic nie zginęło'); }
  else { let ile = 0; const zle = []; for (let z = +a || 1; z < (+b || 100); z++) { ile++; const w = await zycie(z, ruchy(z, +d || 30, +c || 2), +c || 2).catch((e) => ({ zle: [String(e.message)] })); if (w.zle.length) zle.push(z + ': ' + w.zle[0]); } console.log(`żyć ${ile}, w których coś zginęło albo się rozjechało: ${zle.length}`); for (const x of zle.slice(0, 40)) console.log(x); process.exit(zle.length ? 1 : 0); }
}
