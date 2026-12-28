// Murarz układa ściany w osobnym wątku (26 XII 2026, Opus czatu): kawałki ziemi i wzory rzeczy przychodzą do okna gotowe, a do tego czasu stoi stary kształt. Pomiar Neona na karcie Jozza: karta ma zapas (4 ms na klatkę),
// a okno zamierało na 830 ms przy przejściu na kostkę 6,25 cm, na 67–134 ms w marszu i na 165 ms po puszczeniu pędzla, bo wszystko to działo się między dwiema klatkami. Pod samym pędzlem układa dalej okno: tam liczy się ta klatka.
import { Ziemia } from './ruchy.mjs'; import { Niebo, kawalek, ustawOdmiany } from './sciany.mjs'; import { bryla } from './rzeczy.mjs';

// Strona wątku. Świat dostaje jako gołe tablice i niczego w nim nie zmienia, więc układa z niego to samo co do bajtu, co ułożyłoby okno.
export function murarz(wyslij) {
  let z = null, n = null; return (m) => {
    if (m.co === 'swiat') { z = Object.assign(Object.create(Ziemia.prototype), { H: m.H, F: m.F }); n = Object.assign(Object.create(Niebo.prototype), { z, M: m.M, S: m.S, C: m.C, L: m.L, zaj: m.zaj }); ustawOdmiany(new Map(m.odmiany)); }
    else if (m.co === 'kawalek') { const q = kawalek(z, n, m.i, m.j, m.k, { trawa: m.trawa }); wyslij({ co: 'kawalek', nr: m.nr, k: m.k, kiedy: m.kiedy, n: q.n, dane: q.dane, ymin: q.ymin, ymax: q.ymax }, [q.dane.buffer]); }
    // ziemia pod ręką, zanim padnie: świat z jednej wiadomości, a wszystkie jego kawałki wracają razem, żeby nie wymieniały się po jednym
    else if (m.co === 'duch') { const y = Object.assign(Object.create(Ziemia.prototype), { H: m.H, F: m.F }), l = m.lista.map(({ nr, i, j, k }) => { const q = kawalek(y, n, i, j, k, { trawa: 1 }); return { nr, k, n: q.n, dane: q.dane, ymin: q.ymin, ymax: q.ymax }; }); wyslij({ co: 'duch', nr: m.nr, l }, l.map((q) => q.dane.buffer)); }
    else if (m.co === 'bryla') { const b = bryla(m.wz, m.k, m.odm, m.maska), osiem = b.osiem ? b.osiem.slice() : naOsiem(b), karty = b.karty && b.karty.length ? b.karty.slice() : null; wyslij({ co: 'bryla', klucz: m.klucz, b: { n: b.n, k: b.k, osiem, karty, srodek: b.srodek, pudlo: b.pudlo } }, [osiem.buffer, ...(karty ? [karty.buffer] : [])]); }
  };
}
// ściana rzeczy ma pięć liczb, a karta bierze osiem; siódma mówi, czy kostka jest zwęglona
export const naOsiem = (b) => { const d = new Uint32Array(b.dane.buffer, b.dane.byteOffset, b.n * 5), o = new Uint32Array(b.n * 8); for (let i = 0; i < b.n; i++) { for (let k = 0; k < 5; k++) o[i * 8 + k] = d[i * 5 + k]; o[i * 8 + 6] = b.czarne?.[i] || 0; } return o; };

// Strona okna. Gdy wątku nie da się założyć albo padnie, `zyje` gaśnie i okno układa samo, jak przedtem.
export class Murarz {
  constructor(kod, drzewa, gotowe) { this.zyje = false; this.stary = true; try { const u = URL.createObjectURL(new Blob([kod], { type: 'text/javascript' })); this.w = new Worker(u); this.zyje = true; this.w.onmessage = ({ data: m }) => gotowe[m.co](m); this.w.onerror = (e) => { e.preventDefault?.(); this.zyje = false; this.blad = String(e.message || e); this.w.terminate(); gotowe.padl(this.blad); }; const b = drzewa.slice(); this.w.postMessage({ co: 'drzewa', bajty: b }, [b.buffer]); } catch (e) { this.blad = String(e.message || e); this.zyje = false; } }
  swiat(z, n, odmiany) { if (!this.stary) return; this.stary = false; const m = { co: 'swiat', M: n.M, H: z.H.slice(), F: z.F.slice(), S: n.S.slice(), C: n.C.slice(), L: n.L.slice(), zaj: n.zaj.slice(), odmiany: [...odmiany] }; this.w.postMessage(m, [m.H, m.F, m.S, m.C, m.L, m.zaj].map((t) => t.buffer)); }
  kawalek(m) { this.w.postMessage({ co: 'kawalek', ...m }); }
  bryla(m) { this.w.postMessage({ co: 'bryla', ...m }); }
  duch(m) { this.w.postMessage({ co: 'duch', ...m }, [m.H.buffer, m.F.buffer]); }
}
