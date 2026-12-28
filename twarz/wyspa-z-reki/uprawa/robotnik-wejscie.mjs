// Robotnik ogrodu: w osobnym wątku trzyma mały pień FrameMattera (WebAssembly) z kawałkiem tej wyspy i liczy go doba po dobie.
// Oddaje stan roślin z każdej doby, więc suwak dnia w oknie tylko wybiera, a niczego nie liczy.
// Migawka świata to kopia jego pamięci: siew w setnej dobie nie każe liczyć stu dób od nowa.
let mod = null, ex = null, zlecenie = null, praca = null; const enk = new TextEncoder(), NAJ_MIGAWEK = 160e6; // bajtów na migawki: mały ogród ma je gęsto, a cała obsiana wyspa rzadko
const tekst = (t) => { const u = enk.encode(t), p = ex.alloc(u.length); new Uint8Array(ex.memory.buffer, p, u.length).set(u); return [p, u.length]; };
// Powrót to świeży pień z wlaną pamięcią. Wlewanie w stary zostawiało za każdym razem martwy kawałek: jego spis pamięci nie wie, co przybyło po migawce.
const migawka = () => new Uint8Array(ex.memory.buffer).slice(), nowyPien = () => { ex = new WebAssembly.Instance(mod, {}).exports; }, przywroc = (m) => { nowyPien(); const brak = m.length - ex.memory.buffer.byteLength; if (brak > 0) ex.memory.grow(brak / 65536); new Uint8Array(ex.memory.buffer).set(m); };
const start = async (gz) => { const b = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); mod = await WebAssembly.compile(b); };
/* ruchy: [[doba, 'siej 0 12 30\nsiej …'], …] rosnąco. Doby liczą się od zera; ruch z doby d wchodzi, zanim ta doba minie. */
function przygotuj(z) {
  const P = praca, ten = P && P.swiat === z.swiat; let od = 0; // `swieze`: okno nie ma już żadnego dnia, więc idziemy od pierwszego, choćby świat był ten sam
  if (ten && !z.swieze) { let i = 0; while (i < P.ruchy.length && i < z.ruchy.length && P.ruchy[i][0] === z.ruchy[i][0] && P.ruchy[i][1] === z.ruchy[i][1]) i++; const rozne = Math.min(P.ruchy[i]?.[0] ?? 1e9, z.ruchy[i]?.[0] ?? 1e9); od = rozne; }
  const m = ten ? [...P.migawki].reverse().find(([d]) => d <= od) : null;
  if (ten && !z.swieze && od >= P.doba) { P.ruchy = z.ruchy; P.nr = z.nr; return; } // zmieniło się coś, do czego jeszcze nie doszliśmy
  if (m) { przywroc(m[1]); praca = { ...P, nr: z.nr, ruchy: z.ruchy, doba: m[0], migawki: P.migawki.filter(([d]) => d <= m[0]) }; return; }
  nowyPien(); ex.okno_nowe(...tekst(z.swiat)); ex.okno_kroki(1); praca = { nr: z.nr, swiat: z.swiat, ruchy: z.ruchy, doba: 0, migawki: [[0, migawka()]] };
}
function licz() {
  if (zlecenie) { const z = zlecenie; zlecenie = null; przygotuj(z); praca.naj = z.naj; praca.od = praca.doba; }
  const P = praca; if (!P) return; if (P.doba > P.naj) { postMessage({ nr: P.nr, od: P.doba, dni: [], gotowe: true }); return; } const t0 = performance.now(), dni = [], od = P.doba;
  while (P.doba <= P.naj && performance.now() - t0 < 60) {
    if (P.doba % Math.max(15, Math.ceil(P.naj * ex.memory.buffer.byteLength / NAJ_MIGAWEK / 5) * 5) === 0 && P.migawki[P.migawki.length - 1][0] < P.doba) P.migawki.push([P.doba, migawka()]);
    for (const [d, l] of P.ruchy) if (d === P.doba) { ex.okno_ruch(...tekst(l)); ex.okno_kroki(1); }
    ex.okno_rosliny(); dni.push(new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer); ex.okno_uplyw(1); P.doba++;
  }
  postMessage({ nr: P.nr, od, dni, gotowe: P.doba > P.naj }, dni); if (P.doba <= P.naj || zlecenie) setTimeout(licz, 0);
}
onmessage = async ({ data: m }) => { try { if (m.co === 'pien') { await start(m.gz); postMessage({ co: 'jest' }); if (zlecenie) licz(); return; } const stoi = !zlecenie && (!praca || praca.doba > praca.naj); zlecenie = m; if (mod && stoi) licz(); } catch (e) { postMessage({ blad: String(e?.message || e) }); } };
