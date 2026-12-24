// Mieszkańcy mapy w każdej grze (24 XII 2026, Opus Code): `import { zycie } from 'jaskinia/mieszkancy'`.
// Jozz, 16 X: „jedna gra w wielu oknach, ale każde okno inna kamera/perspektywa”, inny npc. Mapa `mapa-klockow/2` trzyma w scenie, kto na niej mieszka
// (mieszkancy: id, nazwa, barwa, dom, cel, mowi), a gdzie kto właśnie jest, nie stoi nigdzie: to funkcja sceny i godziny. Każde okno liczy ją samo
// i wszystkim wychodzi to samo, więc ten sam Fable idzie tą samą ścieżką w grze wyspy i przed maską samochodu, na telefonie gościa też, a świat żyje
// także wtedy, gdy nikt na niego nie patrzy. Urodziło się to 23 XII w „Zejściu na wyspę”; tu ma jedno miejsce, żeby każda gra brała to samo.
//   const mapa = await jk.praca({ scena: id }), Z = zycie(mapa);           // albo własna praca w formacie mapy
//   Z.ludzie(obecni)  → każdy, kto jest teraz na mapie: [{ id, nazwa, barwa, x, y, h, k, co, plynie, mowi, mowiOd, prowadzi }]
//                       x, y w kolumnach mapy; h: wysokość stóp w klockach; k: kierunek w radianach (null: bez zmian); co: 'idzie' | 'stoi' | 'siedzi';
//                       mowiOd: od kiedy to mówi (ms; null: nie wiadomo); prowadzi: kto go właśnie prowadzi, a null znaczy, że żyje sam
//   Z.gdzie(m, ms)    → to samo dla jednego i o dowolnej chwili, także przyszłej; null: nie ma gdzie żyć
//   Z.pora(ms)        → godzina na tej mapie, 0 do 24
// Nic tu nie rysuje i nie zapisuje. Czas i godzinę zmian podaje praca (mapa.teraz, mapa.odKiedy), więc zegar w telefonie może się mylić.

const TAU = Math.PI * 2, MAX = 16, ZAJ = 13, KLOCKI = 'tzpkwdcslifo', STOI = 'lifo', STANY = ['stoi', 'idzie', 'siedzi']; // ZAJ: co tyle sekund mieszkaniec zaczyna następne zajęcie
const los = (i, s = 0) => { let h = Math.imul(i + 1, 374761393) + Math.imul(s + 11, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const h24 = x => (x % 24 + 24) % 24, slowo = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), BARWA = { test: x => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) };
const znane = k => [...String(k || '')].filter(l => KLOCKI.includes(l)).slice(0, MAX).join(''), grunt = k => k.length - (k && (k.at(-1) === 'w' || STOI.includes(k.at(-1))) ? 1 : 0);

// praca: to, co oddaje jk.praca (własna albo druga scena). starty: gra, która sama wie, gdzie stoi rysowana postać, prowadzi tę pamięć po swojemu
export function zycie(praca, { starty: cudzeStarty = null } = {}) {
  const starty = cudzeStarty || new Map(), polecone = new Map(); // nowe polecenie zaczyna się tam, gdzie ktoś właśnie stoi
  let N = 0, mapa = [], pelna = new Uint8Array(0), stan = null, zeStanu = null, spisM = [], patrzeOd = 0, nowyGrunt = false, liczone = -1e15, sprawdzone = -1e15, mial = {};
  const chwila = () => (praca.teraz ? praca.teraz() : Date.now()), odKiedy = cz => (praca.odKiedy ? praca.odKiedy(cz) : null), naMapie = (x, y) => x >= 0 && y >= 0 && x < N && y < N, idx = (x, y) => (y | 0) * N + (x | 0);
  function mieszkancy() { const l = stan && stan.mieszkancy; if (l === zeStanu) return spisM; zeStanu = l; const byli = new Set(); return (spisM = (Array.isArray(l) ? l : []).filter(m => m && typeof m.id === 'string' && m.id && !byli.has(m.id) && byli.add(m.id)).slice(0, 40).map(m => ({ ...m, nazwa: slowo(m.nazwa, 30) || m.id.slice(0, 30), barwa: BARWA.test(m.barwa) ? m.barwa : '#e8e8f0', dom: m.dom && Number.isFinite(m.dom.x) && Number.isFinite(m.dom.y) && Math.abs(m.dom.x) < 200 && Math.abs(m.dom.y) < 200 ? m.dom : null }))); }
  let dawne = null; // polecenia sprzed zmiany sceny: licząc, gdzie ktoś był, pytamy o dawne, a dom zna już tylko czas nowego
  let zegar = null; // { t: ms, pora wtedy, tempo, z: co stało w scenie jako pora }
  const poraO = ms => (zegar ? h24(zegar.pora + zegar.tempo * (ms - zegar.t) / 60000) : 12);
  function zegarZeSceny(s) { // od czego liczyć godzinę: z zapisu, a gdy ktoś przestawił porę bez okna, od chwili, którą zna dom
    const t = chwila(), tp = x => Math.min(60, Math.max(0, +x || 0)), q = tp(s.tempo), z = s.zegar, op = odKiedy('pora'), byla = zegar ? poraO(t) : null; let n;
    if (z && Number.isFinite(z.t) && Number.isFinite(z.pora) && z.z === s.pora && z.t < t + 60000) n = { t: z.t, pora: z.pora, tempo: tp(z.tempo) };
    else if (op && !(zegar && zegar.z !== s.pora && zegar.op === op)) n = { t: op, pora: h24(+s.pora || 0), tempo: q };
    else if (zegar && zegar.z === s.pora) n = zegar; else n = { t: zegar ? t : Math.floor(t / 43200000) * 43200000, pora: h24(+s.pora || 0), tempo: q }; // przestawione tu przed chwilą; a w scenie, której nikt jeszcze nie ruszył, od stałej godziny wspólnej dla wszystkich
    if (n.tempo !== q) { const o = odKiedy('tempo'), od = o && o > n.t ? o : t; n = { t: od, pora: h24(n.pora + n.tempo * (od - n.t) / 60000), tempo: q }; } // zmieniło się tempo: godzina zostaje, płynie inaczej
    zegar = { t: n.t, pora: n.pora, tempo: q, z: s.pora, op }; if (byla === null || Math.abs(((poraO(t) - byla + 36) % 24) - 12) > .02) plany.clear();
  }
  const hasz = id => { let h = 7; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 8; }, pocz = (h, n) => n * ZAJ + los(h + n, 21) * 6, ktore = (h, s) => { const n = Math.floor(s / ZAJ); return s < pocz(h, n) ? n - 1 : n; };
  const chodnik = i => { const e = mapa[i].at(-1); return !!mapa[i] && e !== 'l' && e !== 'i' && e !== 'o'; }, pkt = (i, h) => [i % N + .5 + (los(i + h, 3) - .5) * .3, (i / N | 0) + .5 + (los(i + h, 4) - .5) * .3];
  let kawalki = null; const szlaki = new Map(), plany = new Map(), widziane = new Map(), domki = new Map(); // kawalki: części wyspy, między którymi nie ma przejścia
  function podziel() { const c = new Int16Array(N * N).fill(-1), s = []; let nr = 0; for (let i = 0; i < N * N; i++) { if (c[i] >= 0 || !chodnik(i)) continue; c[i] = nr; s.push(i); while (s.length) { const b = s.pop(), x = b % N, y = b / N | 0; for (const [a, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (naMapie(x + a, y + d)) { const q = (y + d) * N + x + a; if (c[q] < 0 && chodnik(q) && Math.abs(pelna[q] - pelna[b]) < 2) { c[q] = nr; s.push(q); } } } nr++; } return c; }
  const naBrzeg = x => (Number.isFinite(+x) ? Math.min(N - .5, Math.max(.5, +x)) : N / 2);
  function sucheObok(nr, x, y) { x = naBrzeg(x); y = naBrzeg(y); let n = -1, b = 1e9; for (let i = 0; i < N * N; i++) if (kawalki[i] === nr && mapa[i].at(-1) !== 'w') { const d = Math.hypot(i % N + .5 - x, (i / N | 0) + .5 - y); if (d < b) { b = d; n = i; } } return n; }
  function szlak(od, cel, h) { // { p: punkty, s: droga do każdego, i: kolumny }: najtańsza droga po jednym klocku w górę i w dół, przez wodę niechętnie
    if (!(od >= 0 && cel >= 0)) return null; const klucz = od + '>' + cel + '#' + h; let w = szlaki.get(klucz); if (w !== undefined) return w; if (szlaki.size > 900) szlaki.clear();
    const d = new Float32Array(N * N).fill(1e9), z = new Int16Array(N * N).fill(-1), za = new Uint8Array(N * N), kub = [[od]]; d[od] = 0; let nk = 0; // kubełki co ćwierć kroku: tania kolejka, a droga wychodzi u każdego ta sama
    while (nk < kub.length) { const l = kub[nk]; if (!l || !l.length) { nk++; continue; } const b = l.pop(); if (za[b]) continue; if (b === cel) break; za[b] = 1; const x = b % N, y = b / N | 0;
      for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { if (!a && !c || !naMapie(x + a, y + c)) continue; const i = (y + c) * N + x + a; if (za[i] || !chodnik(i) || Math.abs(pelna[i] - pelna[b]) > 1) continue; if (a && c && [y * N + x + a, (y + c) * N + x].some(q => !chodnik(q) || Math.abs(pelna[q] - pelna[b]) > 1)) continue; const q = d[b] + (a && c ? 1.42 : 1) + Math.abs(pelna[i] - pelna[b]) * .4 + (mapa[i].at(-1) === 'w' ? 7 : 0); if (q < d[i]) { d[i] = q; z[i] = b; (kub[Math.floor(q * 4)] ||= []).push(i); } } }
    if (d[cel] > 1e8) w = null; else { const o = []; for (let i = cel; i >= 0; i = i === od ? -1 : z[i]) o.push(i); o.reverse(); const p = o.map(i => pkt(i, h)), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); w = { p, s, i: o }; } szlaki.set(klucz, w); return w;
  }
  function domek(m) { // kolumna, przy której mieszka; bez domu w scenie dostaje własną z imienia
    let w = domki.get(m.id); if (w) return w; const h = hasz(m.id), x = m.dom ? +m.dom.x : N / 2 + (los(h, 41) - .5) * N * .5, y = m.dom ? +m.dom.y : N / 2 + (los(h, 42) - .5) * N * .5; let i = -1, b = 1e9; for (let q = 0; q < N * N; q++) if (kawalki[q] >= 0 && mapa[q].at(-1) !== 'w') { const d = Math.hypot(q % N + .5 - x, (q / N | 0) + .5 - y); if (d < b) { b = d; i = q; } } w = { h, i, nr: i < 0 ? -1 : kawalki[i], x: i % N + .5, y: (i / N | 0) + .5 }; domki.set(m.id, w); return w;
  }
  const wGoscie = (h, n) => los(h + n, 3) < .26;
  function chce(m, n, sam) { // co robi w n-tym zajęciu, gdyby zdążył: noc w domu, świeża budowa, odwiedziny, spacer po okolicy, w której kręci się przez parę minut
    const d = domek(m), h = d.h, t = pocz(h, n), r = s => los(h + n, s), p = poraO(t * 1000); if (d.i < 0) return null; if (p > 21.4 || p < 5.4) return { i: d.i, co: 'siedzi' };
    const o = stan.ostatnio; if (Array.isArray(o) && o.every(Number.isFinite) && t * 1000 > o[2] && t * 1000 - o[2] < 45000 && Math.hypot(o[0] - d.x, o[1] - d.y) < 20 && r(1) < .8) { const a = r(2) * TAU; return { i: sucheObok(d.nr, o[0] + Math.sin(a) * 1.9, o[1] + Math.cos(a) * 1.9), co: 'stoi', na: [o[0], o[1]] }; }
    const g = Math.floor((n - 1) / 9), a = los(h + g, 31) * TAU, s = 1 + los(h + g, 32) * 11, ox = d.x + Math.sin(a) * s, oy = d.y + Math.cos(a) * s;
    if (wGoscie(h, n)) { if (sam) return null; const l = mieszkancy().filter(q => q.id !== m.id), q = l[r(4) * l.length | 0]; if (q) { const c = q.id === 'jozz' ? gdzieStal(q) : chce(q, ktore(hasz(q.id), t + 3), true), i = c && (c.i ?? -1); if (i >= 0 && kawalki[i] === d.nr && Math.hypot(i % N - ox, (i / N | 0) - oy) < 15) { const b = r(5) * TAU, x = i % N + .5, y = (i / N | 0) + .5; return { i: sucheObok(d.nr, x + Math.sin(b) * 1.3, y + Math.cos(b) * 1.3), co: 'stoi', na: [x, y] }; } } }
    const b = r(5) * TAU, k = .5 + r(6) * 5; return { i: sucheObok(d.nr, ox + Math.sin(b) * k, oy + Math.cos(b) * k), co: r(7) < .22 ? 'siedzi' : 'stoi' };
  }
  function odCel(m) { if (dawne && dawne.has(m.id)) return dawne.get(m.id) * 1000; const c = m.cel, k = m.id + ':' + c.x + ',' + c.y, a = 'mieszkancy/:' + m.id + '/cel/', d = Math.max(Number.isFinite(c.od) ? c.od : 0, odKiedy(a + 'x') || 0, odKiedy(a + 'y') || 0); if (d) return d; if (!widziane.has(k)) widziane.set(k, patrzeOd && chwila() - patrzeOd > 1500 ? chwila() : 1); return widziane.get(k); }
  const gdzieStal = m => { const g = stan.gdzie && stan.gdzie[m.id], x = Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1]) && Math.abs(g[0]) < 200 && Math.abs(g[1]) < 200 ? g : m.dom ? [m.dom.x, m.dom.y] : [N / 2, N / 2]; return { i: naMapie(x[0], x[1]) ? idx(x[0], x[1]) : -1, x: x[0], y: x[1], t: Number.isFinite(g && g[2]) ? g[2] / 1000 : 0 }; };
  function przerwy(m, h) { // ostatnie prowadzenie i ostatnie polecenie: od kiedy, dokąd i do którego zajęcia
    const l = [], g = gdzieStal(m), c = m.cel; if (g.t) l.push({ od: g.t, x: g.x, y: g.y, i: g.i, n: ktore(h, g.t + 1) + 1 });
    if (c && Number.isFinite(+c.x) && Number.isFinite(+c.y)) { const od = odCel(m) / 1000; l.push({ od, x: +c.x, y: +c.y, cel: true, n: ktore(h, od + 45) + 1 }); }
    return l.sort((a, b) => b.od - a.od);
  }
  function przed(m, h, n) { const o = przerwy(m, h).find(q => q.n === n), nr = domek(m).nr; return o ? { i: o.cel ? sucheObok(nr, o.x, o.y) : o.i >= 0 && kawalki[o.i] === nr ? o.i : sucheObok(nr, o.x, o.y) } : gdzieSkonczy(m, h, n - 1); }
  function gdzieSkonczy(m, h, n) { // gdzie kończy n-te zajęcie. Co dziewiąte nie patrzy wstecz, więc nikt nie musi liczyć od początku świata
    const k = m.id + ':' + n; let z = plany.get(k); // z przedziałem: „neon1” w kroku 2 to nie „neon” w kroku 12
    if (z !== undefined) return z; if (plany.size > 1500) plany.clear(); z = chce(m, n);
    if (z && n % 9) { const p = przed(m, h, n); const ile = (pocz(h, n + 1) - pocz(h, n)) * 1.65; if (p && p.i !== z.i && Math.hypot(p.i % N - z.i % N, (p.i / N | 0) - (z.i / N | 0)) > ile * .6) { const d = szlak(p.i, z.i, h); if (!d) z = { i: p.i, co: 'stoi' }; else if (d.s.at(-1) > ile) { let q = d.s.length - 1; while (q > 0 && d.s[q] > ile) q--; z = { i: d.i[q], co: 'stoi' }; } } } if (z && !(z.i >= 0)) z = null; plany.set(k, z); return z;
  }
  function naSzlaku(d, s, k) { // k: co robi u celu
    if (s < d.s.at(-1)) { let q = 1; while (d.s[q] < s) q++; const a = d.p[q - 1], b = d.p[q], u = (s - d.s[q - 1]) / Math.max(.001, d.s[q] - d.s[q - 1]); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, k: Math.atan2(b[0] - a[0], b[1] - a[1]), co: 'idzie' }; }
    const e = d.p.at(-1), a = d.p.at(-2); return { x: e[0], y: e[1], k: k.na ? Math.atan2(k.na[0] - e[0], k.na[1] - e[1]) : a ? Math.atan2(e[0] - a[0], e[1] - a[1]) : los(d.i[0], 5) * TAU, co: k.co || 'stoi' };
  }
  function wPlanie(m, h, t) { const n = ktore(h, t), a = przed(m, h, n), b = gdzieSkonczy(m, h, n); if (!a || !b || !(b.i >= 0)) return null; const d = szlak(a.i, b.i, h); if (!d) return naSzlaku({ p: [pkt(b.i, h)], s: [0], i: [b.i] }, 0, b); return naSzlaku(d, (t - pocz(h, n)) * Math.max(1.75, d.s.at(-1) / ((pocz(h, n + 1) - pocz(h, n)) * .72)), b); }
  function gdzieJest(m, t) { // t w sekundach; null, gdy nie ma gdzie żyć
    if (!kawalki || kawalki.length !== N * N) { kawalki = podziel(); szlaki.clear(); plany.clear(); domki.clear(); } if (m.id === 'jozz') { const g = gdzieStal(m); return { x: g.x, y: g.y, k: null, co: 'stoi' }; } // on sam nie chodzi: stoi tam, gdzie skończył
    const h = hasz(m.id), l = przerwy(m, h), o = l.find(q => q.od <= t && t < pocz(h, q.n)); if (!o) return wPlanie(m, h, t); if (!o.cel) return { x: o.x, y: o.y, k: null, co: 'stoi' };
    const s = l.find(q => q !== o && q.od <= o.od && o.od < pocz(h, q.n)), tu = starty.get(m.id), p = tu && tu.od === o.od ? tu : s && !s.cel ? s : wPlanie(m, h, o.od), nr = domek(m).nr; if (!p || !naMapie(p.x, p.y)) return null; const od = kawalki[idx(p.x, p.y)] === nr ? idx(p.x, p.y) : sucheObok(nr, p.x, p.y), d = szlak(od, sucheObok(nr, o.x, o.y), h); return d ? naSzlaku(d, (t - o.od) * 2.2, { co: 'stoi' }) : wPlanie(m, h, t);
  }
  // Scena się zmieniła: najpierw, gdzie według dawnego planu stoi ten, kto właśnie dostał polecenie, potem nowa mapa i nowe plany
  function zeSceny() {
    const s = praca.stan, pierwszy = !stan, cele = [];
    if (!cudzeStarty && !pierwszy) {
      const nowe = []; for (const m of Array.isArray(s.mieszkancy) ? s.mieszkancy : []) if (m && m.cel && Number.isFinite(+m.cel.x) && Number.isFinite(+m.cel.y)) { const od = odCel(m) / 1000; if (polecone.get(m.id) !== od) nowe.push([m.id, od]); }
      dawne = new Map(polecone); try { for (const [id, od] of nowe) { const b = mieszkancy().find(q => q.id === id), g = b && gdzieJest(b, od); if (g) cele.push([id, { od, x: g.x, y: g.y }]); } } finally { dawne = null; } for (const [id, od] of nowe) polecone.set(id, od);
    }
    stan = s; patrzeOd ||= chwila(); for (const [id, x] of cele) starty.set(id, x); if (pierwszy) for (const m of mieszkancy()) if (m.cel) polecone.set(m.id, odCel(m) / 1000);
    const n = Number.isInteger(s.rozmiar) && s.rozmiar > 3 && s.rozmiar <= 64 ? s.rozmiar : 28; if (n !== N) { N = n; mapa = new Array(N * N).fill(''); pelna = new Uint8Array(N * N); }
    let k = s.kolumny; if (!k) { k = {}; if (s.mapa && Array.isArray(s.mapa.wiersze)) s.mapa.wiersze.forEach((r, y) => String(r).trim().split(/\s+/).forEach((q, x) => { if (q !== '.') k[x + ',' + y] = q; })); }
    for (let i = 0; i < N * N; i++) { const q = znane(k[i % N + ',' + (i / N | 0)]); if (q !== mapa[i]) { mapa[i] = q; pelna[i] = grunt(q); nowyGrunt = true; } }
    zegarZeSceny(s); if (s.mieszkancy !== mial.m || s.gdzie !== mial.g || s.ostatnio !== mial.o) { mial = { m: s.mieszkancy, g: s.gdzie, o: s.ostatnio }; plany.clear(); domki.clear(); }
  }
  function swieze() {
    if (!praca.stan) return false; const t = chwila(); if (praca.stan !== stan) zeSceny(); else if (Math.abs(t - sprawdzone) > 500) { sprawdzone = t; zegarZeSceny(stan); }
    if (nowyGrunt && Math.abs(t - liczone) > 500) { nowyGrunt = false; liczone = t; szlaki.clear(); plany.clear(); domki.clear(); kawalki = podziel(); } return true; // kto maluje mapę bez przerwy, nie każe wszystkim liczyć dróg przy każdej kresce
  }
  const miejsceZ = p => Array.isArray(p) && p.length >= 4 && p.slice(0, 5).every(Number.isFinite) && Math.abs(p[0]) < 200 && Math.abs(p[1]) < 200 && Math.abs(p[2]) < 200;
  const wysoko = (x, y) => { if (!naMapie(x, y)) return 1; const k = mapa[idx(x, y)], g = pelna[idx(x, y)]; return k.at(-1) === 'w' ? Math.max(g, k.length - 1.35) : g; }, plynie = (x, y) => naMapie(x, y) && mapa[idx(x, y)].at(-1) === 'w';
  // Pamięć tego, czego scena jeszcze nie wie: kto kogo prowadził i gdzie go zostawił (dom zapisuje to do czterech sekund później) i od kiedy ktoś mówi swoje
  const zostawieni = new Map(), slowa = new Map(), znaki = new Map();
  function ludzie(obecni = [], ms = chwila()) { // obecni: lista z naObecnych; kogo ktoś prowadzi, ten jest tam, gdzie tamten go postawił, a gość ma własną postać
    if (!swieze()) return []; const w = [], zajeci = new Map(), teraz = chwila(), spis = mieszkancy();
    const mowa = (kto, tekst, od) => { const t = slowo(tekst, 160).trim(), b = slowa.get(kto); if (!t) { slowa.delete(kto); return { mowi: '', mowiOd: null }; } if (!b || b.t !== t) slowa.set(kto, { t, od: b || od === undefined ? teraz : null }); return { mowi: t, mowiOd: od || slowa.get(kto).od }; };
    // po kolei według okna, nie według tego, kto odezwał się ostatni: gdy dwoje prowadzi tego samego, nie miga między nimi
    for (const o of (Array.isArray(obecni) ? obecni : []).filter(q => q && q.x && typeof q.x === 'object' && typeof q.x.m === 'string' && miejsceZ(q.x.p)).sort((a, b) => (String(a.o) < String(b.o) ? -1 : 1))) {
      const x = o.x, gosc = x.m === 'gosc', m = gosc ? null : o.pisze !== false && spis.find(q => q.id === x.m); if (gosc ? x.auto : !m || zajeci.has(m.id)) continue; const [a, b, h, k, co] = x.p, id = gosc ? 'gosc@' + o.o : m.id;
      if (m) { const z = x.p.join(), b2 = znaki.get(o.o); if (!b2 || b2.z !== z) znaki.set(o.o, { z, od: teraz }); else if (teraz - b2.od > 40000) continue; } // okno prowadzącego śpi albo jest schowane: mieszkaniec wraca do siebie
      const g = { x: a, y: b, h, k, co: STANY[co] || 'stoi', plynie: plynie(a, b), ...mowa(id, x.t), prowadzi: slowo(o.imie || o.kto, 40) || 'gość' };
      if (m) { zajeci.set(id, g); zostawieni.set(id, { x: a, y: b, h, t: teraz }); } else w.push({ id, nazwa: (o.pisze === false ? slowo(o.imie, 24) : slowo(x.n, 24) || slowo(o.imie, 24)) || 'Gość', barwa: BARWA.test(x.b) ? x.b : '#e8e8f0', ...g }); // kto tylko patrzy, nosi imię, które dał mu dom, a nie to, które sam sobie wpisał
    }
    for (const m of spis) {
      let g = zajeci.get(m.id); const p = zostawieni.get(m.id);
      if (!g && p) { const s = stan.gdzie && stan.gdzie[m.id]; if (teraz - p.t > 6000 || (Array.isArray(s) && s[2] >= p.t - 2500)) zostawieni.delete(m.id); else g = { x: p.x, y: p.y, h: p.h, k: null, co: 'stoi', plynie: plynie(p.x, p.y), prowadzi: null }; }
      if (!g || !g.prowadzi) { const z = g || gdzieJest(m, ms / 1000); if (!z) continue; g = { h: wysoko(z.x, z.y), plynie: plynie(z.x, z.y), prowadzi: null, ...z, ...mowa(m.id, m.mowi, odKiedy('mieszkancy/:' + m.id + '/mowi')) }; } else if (!g.mowi) Object.assign(g, mowa(m.id + '#', m.mowi, odKiedy('mieszkancy/:' + m.id + '/mowi')));
      w.push({ id: m.id, nazwa: m.nazwa, barwa: m.barwa, ...g });
    }
    if (znaki.size > 200) znaki.clear(); if (slowa.size > 400) slowa.clear(); return w;
  }
  return { ludzie, mieszkancy: () => (swieze() ? mieszkancy().map(m => ({ ...m })) : []), wysoko: (x, y) => (swieze() ? wysoko(x, y) : 1), gdzie: (m, ms = chwila()) => { if (!swieze()) return null; const q = typeof m === 'string' ? mieszkancy().find(x => x.id === m) : m; return q ? gdzieJest(q, ms / 1000) : null; }, pora: (ms = chwila()) => (swieze() ? poraO(ms) : 12), odCel: m => (swieze(), odCel(m)) };
}
