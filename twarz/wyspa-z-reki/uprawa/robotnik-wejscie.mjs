// Robotnik ogrodu: w osobnym wątku trzyma mały pień FrameMattera (WebAssembly) z całą tą wyspą i liczy ją doba po dobie.
// Oddaje stan roślin z każdej doby, więc suwak dnia w oknie tylko wybiera, a niczego nie liczy.
// Migawka świata to kopia jego pamięci: siew w setnej dobie nie każe liczyć stu dób od nowa.
let mod = null, ex = null, zlecenie = null, praca = null; const enk = new TextEncoder(), NAJ_MIGAWEK = 260e6; // bajtów na migawki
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
  nowyPien(); ex.okno_nowe(...tekst(z.swiat)); ex.okno_kroki(1); praca = { nr: z.nr, swiat: z.swiat, rzeczy: z.rzeczy, ruchy: z.ruchy, doba: 0, migawki: [[0, migawka()]] };
}
// Ogień nie mieści się w dobie: gdy pada iskra, świat idzie tikami gry, aż zgaśnie. Klatka co dwanaście tików to trzy liczby na roślinę: numer, ciało, żar.
const KROK_OGNIA = 12, NAJ_OGNIA = 5400, ZAR = 300, rosliny = () => { ex.okno_rosliny(); return new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer; };
/* `iskra x z` nie jest słowem pnia: ręka celuje w ziemię, a zapala się to, co stoi najbliżej, najwyżej metr dalej. */
const iskry = (l) => l.replace(/^iskra (\d+) (\d+)$/gm, (_, x, z) => { const a = new Int32Array(rosliny()); let naj = 17, c = null; for (let i = 0; i < a.length; i += 16) { const e = (a[i + 2] - x) ** 2 + (a[i + 4] - z) ** 2; if (a[i + 5] > 200 && e < naj) { naj = e; c = i; } } return c === null ? '' : [1, 2, 3].map((y) => `zar ${a[c + 2]} ${a[c + 3] + y} ${a[c + 4]} 120000`).join('\n'); });
/* Rzeczy przy polu: tylko te, które ogień ruszył. [numer, ile kostek, kostki…], a kogo pień już nie ma, ten wraca z zerem. */
const rzeczy = (ile) => { ex.okno_rzeczy(); const v = new Int32Array(new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer), o = [], jest = new Set(); for (let i = 0; i < v.length;) { const n = v[i + 1], k = Math.max(0, n); if (v[i] <= ile) { jest.add(v[i]); if (n >= 0) o.push(v[i], n, ...v.subarray(i + 2, i + 2 + n)); } i += 2 + k; } for (let q = 1; q <= ile; q++) if (!jest.has(q)) o.push(q, 0); return Int32Array.from(o).buffer; };
/* Odłamki: bez tych, które spadły z rzeczy spoza listy (resztki roślin też mają swoje adresy). */
const odlamki = (ile) => { ex.okno_odlamki(); const v = new Int32Array(new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer), o = []; for (let i = 0; i < v.length;) { const n = 13 + v[i + 12]; if (v[i + 1] >= 1 && v[i + 1] <= ile) o.push(...v.subarray(i, i + n)); i += n; } return Int32Array.from(o).buffer; };
function pozar(d, ile) { const start = rosliny(), klatki = [], rz = [], odl = []; let cisza = 0; for (let t = 0; t < NAJ_OGNIA && cisza < 10; t += KROK_OGNIA) { ex.okno_kroki(KROK_OGNIA); const a = new Int32Array(rosliny()), k = new Int32Array(a.length / 16 * 3); let g = false; for (let i = 0, j = 0; i < a.length; i += 16, j += 3) { k[j] = a[i]; k[j + 1] = a[i + 5]; k[j + 2] = a[i + 13]; if (a[i + 13] > ZAR) g = true; } klatki.push(k.buffer); odl.push(odlamki(ile)); if (klatki.length % 5 === 1) { const r = new Int32Array(rzeczy(ile)); rz.push(r.buffer); for (let i = 0; i < r.length && !g; i += 2 + r[i + 1]) for (let q = 0; q < r[i + 1]; q++) if ((r[i + 2 + q] >> 21) * 16 > ZAR) { g = true; break; } } cisza = g ? 0 : cisza + 1; } rz.push(rzeczy(ile)); return { d, start, klatki, rz, odl }; }
function licz() {
  if (zlecenie) { const z = zlecenie; zlecenie = null; przygotuj(z); praca.naj = z.naj; praca.od = praca.doba; }
  const P = praca; if (!P) return; if (P.doba > P.naj) { postMessage({ nr: P.nr, od: P.doba, dni: [], gotowe: true }); return; } const t0 = performance.now(), dni = [], nieba = [], pozary = [], od = P.doba;
  while (P.doba <= P.naj && performance.now() - t0 < 60) {
    // Cała wyspa waży 30 do 200 MB, więc kopii jest tyle, ile się mieści: pierwsza, najświeższa i te, które dzielą czas najrówniej.
    if (P.doba - P.migawki[P.migawki.length - 1][0] >= 10) { P.migawki.push([P.doba, migawka()]); const M = P.migawki; while (M.length > 3 && M.reduce((s, [, m]) => s + m.length, 0) > NAJ_MIGAWEK) { let naj = 1; for (let i = 2; i < M.length - 2; i++) if (M[i + 1][0] - M[i - 1][0] < M[naj + 1][0] - M[naj - 1][0]) naj = i; M.splice(naj, 1); } }
    for (const [d, l] of P.ruchy) if (d === P.doba) {
      const z = iskry(l);
      if (!z.trim()) continue;
      ex.okno_ruch(...tekst(z)); ex.okno_kroki(1);
      // Pudło znika z tekstu, więc też zmienia napis. Tylko rzeczywisty żar ma uruchomić dodatkowe tiki pożaru.
      if (/^zar /m.test(z)) pozary.push(pozar(d, P.rzeczy || 0));
    }
    ex.okno_rosliny(); dni.push(new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer); ex.okno_uplyw(1); ex.okno_dzien(); nieba.push(new Uint8Array(ex.memory.buffer, ex.out_ptr(), ex.out_len()).slice().buffer); P.doba++;
  }
  postMessage({ nr: P.nr, od, dni, nieba, pozary, gotowe: P.doba > P.naj }, [...dni, ...nieba, ...pozary.flatMap((q) => [q.start, ...q.klatki, ...q.rz, ...q.odl])]); if (P.doba <= P.naj || zlecenie) setTimeout(licz, 0);
}
onmessage = async ({ data: m }) => { try { if (m.co === 'pien') { await start(m.gz); postMessage({ co: 'jest' }); if (zlecenie) licz(); return; } const stoi = !zlecenie && (!praca || praca.doba > praca.naj); zlecenie = m; if (mod && stoi) licz(); } catch (e) { postMessage({ blad: String(e?.message || e) }); } };
