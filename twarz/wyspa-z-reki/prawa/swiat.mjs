// Las, który rośnie sam na ziemi ułożonej ręką. Te same prawa co w „Równinie” (Opus Code, 26 XII): wszędzie padają te same nasiona, a o miejscu decydują światło, woda, ziemia i wichury.
// Świat jest funkcją ziemi i czterech liczb: ziarno, deszcz, strona, z której pada, i lata. Ten sam zapis daje w każdym oknie co do drzewa ten sam las.
//
// Wersja 1 jest zamrożona: `sprawdzian` w prawa.test.mjs trzyma jej odcisk. Kto zmieni prawa, dokłada wersję 2 obok, bo po zmianie siedem na dziesięć drzew stoi gdzie indziej (policzyła Astra),
// a autor nie prosił, żeby mu ktoś przesadził las.
import { Woda } from './woda.mjs'; import { Drzewa, Swiatlo, prawo, rokLasu, siew } from './las.mjs'; import { Prochnica, poczatkowa } from './gleba.mjs'; import { Kornik } from './kornik.mjs'; import { GAT, NG } from './gatunki.mjs'; import { los } from './los.mjs';
const WICHURY = 0.05, RZADKO = 0.25; // jedna wielka wichura na dwadzieścia lat; ile nasion naprawdę próbuje
export class Swiat {
  constructor(M, g, { ziarno = 5, deszcz = 500, skad = 270, max = 24000 } = {}) { this.g = g; this.ziarno = ziarno; this.X = g.X; this.Z = g.Z; this.rok = 0; this.P = prawo(M); const { X, Z } = g, N = g.nx * g.nz, w = (this.woda = new Woda(g)); this.pro = poczatkowa(g); this.prochnica = new Prochnica(N); this.kornik = new Kornik(X, Z); this.D = new Drzewa(max); this.S = new Swiatlo(X, Z, Math.floor(g.poziom - 1), Math.max(48, g.szczyt - g.poziom + 42));
    w.deszcz({ ile: deszcz, zanika: 0, skad }); for (let k = 0; k < 14; k++) w.rok(this.D, this.pro, 60);
    this.sw = { ziarno: ziarno * 1000 + 7, X, Z, wys: (x, z) => g.wys[w.kom(x, z)], kom: (x, z) => w.kom(x, z), miejsce: w.miejsce, siewki: w.siewki, wiatr: [0.86, -0.5], umarl() {} }; const n = Math.round(X * Z / 30); for (let k = 0; k < n; k++) this._nasiono(Math.floor(los(k, ziarno, 3) * NG), 2 + los(k, ziarno, 1) * (X - 4), 2 + los(k, ziarno, 2) * (Z - 4), Math.floor(los(k, ziarno, 4) * 1e9), los(k, ziarno, 5)); }
  _nasiono(g, x, z, zi, u) { if (u < this.woda.siewki[this.woda.kom(x, z) * NG + g]) this.D.dodaj(g, x, z, this.sw.wys(x, z), zi, this.rok); }
  dalej() { const R = ++this.rok, { D, S, P, woda, sw, pro } = this; woda.rok(D, pro, 30); sw.rok = R; const b = los(sw.ziarno, R, 901); sw.moc = los(sw.ziarno, R, 900) < WICHURY ? 1.4 + b * b : 0; rokLasu(D, S, P, sw);
    const je = this.kornik.rok(D, woda, sw.ziarno, R, 1); if (je) { let j = 0; for (let i = 0; i < D.n; i++) { if (je(i)) continue; if (i !== j) D.przenies(i, j); j++; } D.n = j; }
    const ile = GAT.map((g) => g.ile); GAT.forEach((g) => { g.ile *= RZADKO; }); siew(D, S, P, sw); GAT.forEach((g, i) => { g.ile = ile[i]; });
    for (let k = 0, n = Math.max(6, Math.round(70 * this.X * this.Z / 409600)); k < n; k++) this._nasiono(Math.floor(los(k, R, sw.ziarno + 5) * NG), 2 + los(k, R, sw.ziarno + 6) * (this.X - 4), 2 + los(k, R, sw.ziarno + 7) * (this.Z - 4), Math.floor(los(k, R, sw.ziarno + 8) * 1e9), los(k, R, sw.ziarno + 9)); // z daleka zawsze coś przyleci
    this.prochnica.rok(D, pro, woda); return this; }
  // odcisk widzi każdy bajt każdego drzewa, także gatunek (pierwsza wersja go pomijała, znalazła Astra), wodę, żyzność i kornika
  odcisk() { let h = 2166136261; const m = (a) => { const w = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w[i], 16777619) ^ (h >>> 13); h = Math.imul(h ^ w.length, 16777619); }, k = this.D.kopia(); for (const n of Object.keys(k).sort()) if (ArrayBuffer.isView(k[n])) m(k[n]); m(this.pro); m(this.woda.h); m(this.kornik.jest); return (h >>> 0).toString(16) + ':' + this.D.n; }
}
