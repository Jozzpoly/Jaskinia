// Strona okna: wie, kiedy las trzeba policzyć od nowa, a kiedy tylko pokazać inny rok. Stary las stoi, dopóki nie przyjdzie nowy, więc zmiana ziemi nie robi pustej wyspy.
import { nastawy, stojaZPraw, WERSJA } from './na-wyspie.mjs';
export const ruchPraw = (ruchy) => (Array.isArray(ruchy) ? ruchy : []).find((r) => r && r.co === 'prawa' && !r.ukryty && (r.v ?? 1) <= WERSJA) || null;
export class LasSam {
  constructor(kod, wzrosty, naNowy) { this.kod = kod; this.wzrosty = wzrosty; this.naNowy = naNowy; this.nr = 0; this.klucz = ''; this.lat = -1; this.stoi = []; this.rok = 0; this.liczy = false; this.ms = 0; }
  _robotnik() { if (this.w) return this.w; const u = URL.createObjectURL(new Blob([this.kod], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = ({ data: m }) => { if (m.nr !== this.nr || !this.id) return; this.liczy = !m.gotowe; this.rok = m.rok; this.ms = m.ms; this.stoi = stojaZPraw(m.spis, this.wzrosty, this.id); this.naNowy(m); }; this.w.onerror = (e) => { this.liczy = false; this.blad = String(e.message || e); this.naNowy({ blad: this.blad }); }; return this.w; }
  /* r: ruch `prawa` z listy albo null; ziemiaNr: numer, który rośnie, gdy ziemia drgnie */
  chce(r, ziemia, ziemiaNr, wym) {
    if (!r) { const bylo = this.stoi.length; this.id = null; this.klucz = ''; this.lat = -1; this.stoi = []; this.liczy = false; return !!bylo; }
    const n = nastawy(r), k = [ziemiaNr, n.ziarno, n.deszcz, n.skad].join(), pierwszy = !this.id; let inny = false; if (this.id !== r.id) { inny = this.stoi.length > 0; this.id = r.id; this.stoi = this.stoi.map((s) => ({ ...s, id: r.id })); } // ten sam las pod nowym numerem ruchu (powielona wyspa, cofnięcie i nowy klik) od razu słucha nowego
   
    if (k !== this.klucz) { this.klucz = k; this.lat = n.lat; this.liczy = true; const H = ziemia.H.slice(), F = ziemia.F.slice(); this._robotnik().postMessage({ co: 'swiat', nr: ++this.nr, H, F, r: n, lat: n.lat, wym, rosnie: pierwszy }, [H.buffer, F.buffer]); }
    else if (n.lat !== this.lat) { this.lat = n.lat; this.liczy = true; this._robotnik().postMessage({ co: 'lat', nr: ++this.nr, lat: n.lat }); }
    return inny; } // true: okno ma postawić od nowa to, co stoi
}
