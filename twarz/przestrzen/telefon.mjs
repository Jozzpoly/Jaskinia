// Pulpit na telefonie (24 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-telefon.test.mjs, ręka: proby/reka/telefon-pulpit.cjs.
//
// Układ z komputera ma półtora tysiąca pikseli szerokości; na telefonie widać było jego lewy górny róg z kaflami uciętymi w pół, a to, co sam położył, stało poza ekranem.
// Telefon ma więc swój porządek tego samego układu, jak ekran z ikonami: trzy kolumny, karteczka i obrazek na całą szerokość, na górze to, co położył, niżej projekty rodzina po rodzinie.
// Zapisuje się sama kolejność (`regula.telefon` = [id rzeczy]), nie piksele: nic na nic nie zachodzi, każda szerokość pasuje, a miejsca z komputera zostają nietknięte. Jedzie z układem jak reszta reguły.

const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
export const ODSTEP = 8, BRZEG = 12, GORA = 14;
const naCaly = (r) => !!r.dodane && (r.dodane.r === 'notatka' || (r.dodane.r === 'rzecz' && r.dodane.k === 'plik'));

// Kolejność: to, co ułożył palec, tak jak ułożył. Czego w niej nie ma: położone na początek (zobaczy je od razu), projekty na koniec.
export function porzadekTelefonu(rzeczy, kolejnosc = null) {
  const zna = new Map((Array.isArray(kolejnosc) ? kolejnosc : []).map((id, i) => [id, i])), czas = (r) => Date.parse(r.zycie || '') || 0, ile = new Map();
  for (const r of rzeczy) if (!r.dodane) ile.set(r.rodzina || '', (ile.get(r.rodzina || '') || 0) + 1);
  const luzem = (r) => !r.rodzina || !!r.luzem, polozone = rzeczy.filter((r) => r.dodane && !zna.has(r.id)), znane = rzeczy.filter((r) => zna.has(r.id)).sort((a, b) => zna.get(a.id) - zna.get(b.id));
  const projekty = rzeczy.filter((r) => !r.dodane && !zna.has(r.id)).sort((a, b) => luzem(a) - luzem(b) || (luzem(a) ? 0 : ile.get(b.rodzina) - ile.get(a.rodzina) || (a.rodzina < b.rodzina ? -1 : a.rodzina > b.rodzina ? 1 : 0)) || czas(b) - czas(a) || (a.id < b.id ? -1 : 1));
  return [...polozone, ...znane, ...projekty].map((r) => r.id);
}
// ile pikseli potrzebuje karteczka na całą szerokość; pismo 14 px, w wierszu tyle znaków, ile się mieści
export function wysokoscKarteczki(tekst, szer) {
  const wWierszu = Math.max(12, Math.floor((szer - 30) / 7.7)), wierszy = String(tekst || '').split('\n').reduce((s, l) => s + Math.max(1, Math.ceil(l.length / wWierszu)), 0);
  return Math.round(tnij(wierszy * 19 + 30, 62, 460));
}
export function ekranTelefonu(rzeczy, szer, kolejnosc = null) {
  const W = Math.max(200, szer), kol = W < 480 ? 3 : 4, w = (W - 2 * BRZEG - (kol - 1) * ODSTEP) / kol, h = Math.round(tnij(w * 0.74, 66, 98)), poId = new Map(rzeczy.map((r) => [r.id, r])), porzadek = porzadekTelefonu(rzeczy, kolejnosc), prostokaty = new Map();
  let i = 0, y = GORA;
  for (const id of porzadek) {
    const r = poId.get(id);
    if (naCaly(r)) { if (i) { i = 0; y += h + ODSTEP; } const hh = r.dodane.r === 'notatka' ? wysokoscKarteczki(r.dodane.tekst, W - 2 * BRZEG) : Math.round((W - 2 * BRZEG) * 0.56); prostokaty.set(id, { x: BRZEG, y, w: W - 2 * BRZEG, h: hh }); y += hh + ODSTEP; continue; }
    prostokaty.set(id, { x: BRZEG + i * (w + ODSTEP), y, w, h }); if (++i === kol) { i = 0; y += h + ODSTEP; }
  }
  return { prostokaty, porzadek, wys: y + (i ? h + ODSTEP : 0) + BRZEG };
}
// Palec puszcza `ids` w punkcie p (środek niesionej rzeczy): stają przed albo za tą, nad którą są; reszta się rozsuwa.
export function przestawNaTelefonie(ekran, ids, p) {
  const niesione = ids.filter((id) => ekran.prostokaty.has(id)), reszta = ekran.porzadek.filter((id) => !niesione.includes(id)); if (!niesione.length || !reszta.length) return ekran.porzadek;
  if (p.y > Math.max(...reszta.map((id) => { const r = ekran.prostokaty.get(id); return r.y + r.h; }))) return [...reszta, ...niesione]; // pod wszystkim: na koniec
  let naj = null; for (const id of reszta) { const r = ekran.prostokaty.get(id), dx = Math.max(r.x - p.x, 0, p.x - r.x - r.w), dy = Math.max(r.y - p.y, 0, p.y - r.y - r.h), d = Math.hypot(dx, dy * 1.6); if (!naj || d < naj.d - 0.01) naj = { d, id, r }; }
  const szeroka = naj.r.w > 1.8 * Math.min(...reszta.map((id) => ekran.prostokaty.get(id).w)), za = szeroka ? p.y > naj.r.y + naj.r.h / 2 : p.x > naj.r.x + naj.r.w / 2, i = reszta.indexOf(naj.id) + (za ? 1 : 0);
  return [...reszta.slice(0, i), ...niesione, ...reszta.slice(i)];
}
