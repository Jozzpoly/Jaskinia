// Co ziemia wie o wodzie (28 XII 2026, Opus czatu). Prawa „Równiny” od początku liczą, gdzie jest sucho, gdzie mokro i gdzie ziemia jest żyzna,
// ale widział to dotąd tylko las. Tu ten sam rachunek wychodzi jako mała mapa dla obrazu: łąka i ziemia pokazują, ile mają wody.
// Mapa ma bok 64 (jedno oczko to 2 m wyspy), po cztery bajty: susza, mokradło, próchnica, piasek.
import { zacznij, nastawy } from './na-wyspie.mjs';
export function mapaWody(ziemia, deszcz, wym) {
  const s = zacznij(ziemia, { ...nastawy({}), deszcz, lat: 0 }, wym), { woda: w, g, pro } = s, N = g.nx * g.nz, o = new Uint8Array(N * 4), b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N; i++) { o[i * 4] = b(w.sucho[i]); o[i * 4 + 1] = b(w.mokro[i]); o[i * 4 + 2] = b(pro[i]); o[i * 4 + 3] = b(g.piasek[i]); }
  // Morze nie ma suszy, ale kępa na skale wystającej z wody ją ma: oczko z wodą bierze suszę od najbliższego lądu
  const lad = new Uint8Array(N); for (let i = 0; i < N; i++) lad[i] = g.wys[i] > g.poziom + 0.1 ? 1 : 0;
  for (let k = 0; k < 6; k++) { const nowe = []; for (let i = 0; i < N; i++) { if (lad[i]) continue; const a = i % g.nx; let n = 0, su = 0; for (const j of [a ? i - 1 : -1, a < g.nx - 1 ? i + 1 : -1, i - g.nx, i + g.nx]) if (j >= 0 && j < N && lad[j]) { n++; su += o[j * 4]; } if (n) nowe.push([i, su / n]); } for (const [i, su] of nowe) { o[i * 4] = su; lad[i] = 1; } }
  return { bok: g.nx, dane: o };
}
// Gdy na wyspie coś rośnie, o wodzie w ziemi mówi pień (uprawa/ogrod.mjs, `niebo`): dzień po dniu, metr po metrze. Prawa „Równiny” zostają tam, gdzie pień nie ma ziemi.
// Trawa żółknie dopiero, gdy z pierwszego metra zeszło więcej niż dwie trzecie wody. W pniu jest wieczne lato, więc zwykły deszcz (500 mm) dochodzi w ciągu roku do 189 z 255 na każdym z dwunastu ziaren pogody i ma zostać zielony, a susza (80 mm) po dwóch i pół miesiącu przekracza 205.
export function zSwiata(woda, n) {
  if (!n) return woda; const B = woda.bok, o = Uint8Array.from(woda.dane), byl = new Uint8Array(B * B), s = 128 / B;
  for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) { let ile = 0, su = 0, mo = 0; for (let z = Math.floor(b * s - n.z0); z < (b + 1) * s - n.z0; z++) for (let x = Math.floor(a * s - n.x0); x < (a + 1) * s - n.x0; x++) { if (x < 0 || z < 0 || x >= n.nx || z >= n.nz) continue; const i = (z * n.nx + x) * 2; if (!n.ziemia[i]) continue; ile++; su += n.ziemia[i]; mo += n.ziemia[i + 1]; } if (!ile) continue; const i = b * B + a; byl[i] = 1; o[i * 4] = Math.max(0, Math.min(255, (su / ile - 175) * 2.6)); o[i * 4 + 1] = Math.max(0, (mo / ile - 128) * 2); }
  for (let i = 0; i < B * B; i++) if (!byl[i]) { const a = i % B; let ile = 0, su = 0; for (const j of [a ? i - 1 : -1, a < B - 1 ? i + 1 : -1, i - B, i + B]) if (j >= 0 && j < B * B && byl[j]) { ile++; su += o[j * 4]; } if (ile) o[i * 4] = su / ile; }
  return { bok: B, dane: o };
}
export const ulewa = (deszcz) => Math.max(0, Math.min(1, (deszcz - 560) / 400));
// Strona okna: pyta wątek o mapę dla tylu milimetrów deszczu na rok, ile mówi suwak, a między mapami przechodzi płynnie. Gdy suwak ucieka szybciej,
// niż wątek liczy, liczy się tylko ostatnia prośba. `null` zamiast deszczu: pogody nie ma i obraz jest taki, jaki był.
export class Pogoda {
  constructor(kod, obraz, ruszylo) { this.kod = kod; this.obraz = obraz; this.ruszylo = ruszylo; this.nr = 0; this.klucz = ''; this.czeka = null; this.zajety = false; this.jest = null; this.cel = null; this.sila = 0; this.chceSile = 0; this.ulew = 0; this.chceUlew = 0; }
  _watek() { if (this.w) return this.w; const u = URL.createObjectURL(new Blob([this.kod], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = ({ data: m }) => { if (!m.woda) return; this.zajety = false; this.zPraw = m.woda; this.cel = zSwiata(m.woda, this.dzis); if (!this.jest || this.jest.bok !== m.woda.bok) this.jest = { bok: m.woda.bok, dane: Float32Array.from(m.woda.dane) }; this.trwa = true; this.ruszylo(); this._dalej(); }; this.w.onerror = () => { this.zajety = false; }; return this.w; }
  _dalej() { if (this.zajety || !this.czeka) return; const { ziemia, deszcz, wym } = this.czeka; this.czeka = null; this.zajety = true; const H = ziemia.H.slice(), F = ziemia.F.slice(); this._watek().postMessage({ co: 'woda', nr: ++this.nr, H, F, deszcz, wym }, [H.buffer, F.buffer]); }
  // dzisiejszy dzień z pnia albo nic; mokra ziemia ciemnieje tylko wtedy, gdy naprawdę pada
  dzien(n) { if (n === this.dzis) return; this.dzis = n; if (this.zPraw) this.cel = zSwiata(this.zPraw, n); this.chceUlew = n ? Math.min(1, n.mm / 12) : this.zSuwaka || 0; this.trwa = true; this.ruszylo(); }
  chce(deszcz, ziemia, ziemiaNr, wym) { const jest = typeof deszcz === 'number' && Number.isFinite(deszcz), k = jest ? ziemiaNr + ',' + deszcz : ''; if (k === this.klucz) return; this.klucz = k; this.chceSile = jest ? 1 : 0; this.trwa = true; this.ruszylo(); if (jest) { this.zSuwaka = ulewa(deszcz); if (!this.dzis) this.chceUlew = this.zSuwaka; this.czeka = { ziemia, deszcz: Math.max(0, Math.min(4000, deszcz)), wym }; this._dalej(); } else this.czeka = null; }
  // co klatkę; oddaje prawdę, dopóki coś się jeszcze zmienia
  klatka(dt) {
    if (!this.trwa || !this.jest) return false; const q = 1 - Math.exp(-dt * 7), { dane: a } = this.jest, b = this.cel.dane; let naj = 0; for (let i = 0; i < a.length; i++) { const r = b[i] - a[i]; a[i] += r * q; if (r > naj) naj = r; else if (-r > naj) naj = -r; }
    this.sila += (this.chceSile - this.sila) * q; this.ulew += (this.chceUlew - this.ulew) * q; const koniec = naj < 1 && Math.abs(this.chceSile - this.sila) < 0.01 && Math.abs(this.chceUlew - this.ulew) < 0.01; if (koniec) { a.set(b); this.sila = this.chceSile; this.ulew = this.chceUlew; this.trwa = this.zajety; } this.obraz.pogoda(this.sila > 0 ? { bok: this.jest.bok, dane: Uint8Array.from(a) } : null, this.sila, this.ulew); return true;
  }
}
