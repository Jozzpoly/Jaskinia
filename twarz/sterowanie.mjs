// Sterowanie w każdej grze (24 XII 2026, Opus Code): `import { sterowanie } from 'jaskinia/sterowanie'`.
// Ślepa ręka, która pisała „Łódkę” z samej umowy okna, i „Auto z części” mają osobno to samo: klawisze, strzałki, puszczanie wszystkiego, gdy okno
// traci klawiaturę, guziki na telefon, podpowiedź na dole. Pada i zmiany klawiszy nie miała żadna nowa gra, a powtórki przejazdu żadna poza autem.
// Tu gra mówi po ludzku, co się w niej robi, a reszta przychodzi z tego samego opisu:
//   const S = sterowanie({ gaz: { nazwa: 'Gaz i wstecz', os: ['KeyW', 'KeyS'] }, skret: { nazwa: 'Skręt', os: ['KeyD', 'KeyA'] },
//     skok: { nazwa: 'Skok', klawisz: 'Space' }, kamera: { nazwa: 'Kamera', klawisz: 'KeyC', rob: () => … } }, { odNowa: start });
//   S.gaz, S.skret  → od -1 do 1 (klawisze, drążek na telefonie, gałka pada)       S.skok → 0 albo 1       S.wcisnieto('skok') → true raz na naciśnięcie
//   S.krok()        → na początku każdego kroku fizyki, 60 na sekundę: z niego i z odNowa bierze się „Powtórz”, ten sam przejazd co do kroku
//   S.odNowa()      → start od nowa, gdy woła o niego sama gra (R i guzik są już z opcji odNowa)
// Klawisze człowieka zostają przy nim, w jego przeglądarce (słowo „klawisze” do Jaskini, twarz/jaskinia/52-przyrzady.js), a nie w scenie: gość nie dostaje cudzych.
// Klawisza, którego gra nie używa, moduł nie rusza, więc Ctrl+Z, N, T, cyfry zestawów i Shift+R dalej należą do Jaskini.

const PION = { KeyW: 1, ArrowUp: 1, KeyI: 1, KeyS: -1, ArrowDown: -1, KeyK: -1 }, POZIOM = { KeyD: 1, ArrowRight: 1, KeyL: 1, KeyA: -1, ArrowLeft: -1, KeyJ: -1 };
const DRUGI = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight', ShiftLeft: 'ShiftRight', ControlLeft: 'ControlRight', AltLeft: 'AltRight', Enter: 'NumpadEnter' }; // drugi klawisz tej samej rzeczy, jeżeli gra nie ma dla niego czego innego
const SKROT = { ' ': 'Space', spacja: 'Space', space: 'Space', shift: 'ShiftLeft', ctrl: 'ControlLeft', control: 'ControlLeft', alt: 'AltLeft', enter: 'Enter', tab: 'Tab', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const NAPIS = { Space: ['spacja', 'space'], ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Backspace: '⌫', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' };
const SLOWA = {
  pl: { tytul: 'Klawisze', jak: 'Kliknij klawisz i naciśnij nowy. Zostaje u Ciebie, w tej przeglądarce.', czekam: 'naciśnij…', wroc: 'Wróć do zwykłych', zamknij: 'Zamknij', zmien: 'Kliknij: zmień klawisze', nowa: 'Od nowa', panel: '{0} otwiera panel w Jaskini. Naciśnij jeszcze raz, jeśli ma być tutaj.', cyfra: '{0} wybiera w Jaskini zestaw suwaków. Naciśnij jeszcze raz, jeśli ma być tutaj.', zamiana: '{0}: teraz {1}.', bez: 'brak', galka: 'gałka', drazek: 'drążek' },
  en: { tytul: 'Keys', jak: 'Click a key and press a new one. It stays with you, in this browser.', czekam: 'press…', wroc: 'Back to the usual ones', zamknij: 'Close', zmien: 'Click to change the keys', nowa: 'Start over', panel: '{0} opens a panel in Jaskinia. Press it again if you want it here.', cyfra: '{0} picks a set of sliders in Jaskinia. Press it again if you want it here.', zamiana: '{0}: now {1}.', bez: 'none', galka: 'stick', drazek: 'stick' },
};
const kod = (k) => { k = String(k); return /^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : /^\d$/.test(k) ? 'Digit' + k : SKROT[k.toLowerCase()] || k; }, lista = (x) => (Array.isArray(x) ? x : x === undefined || x === null || x === '' ? [] : [x]).map(kod);
const przytnij = (v, a, b) => Math.min(b, Math.max(a, v)), z2 = (v) => Math.round(v * 50) / 50, JK = () => (typeof window !== 'undefined' && window.jk) || null, DOK = () => (typeof document !== 'undefined' ? document : null);
export const napisKlawisza = (k, en = false) => { const n = NAPIS[k]; return !k ? '' : Array.isArray(n) ? n[en ? 1 : 0] : n || k.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num\u00a0'); };

// Kto umie powtórzyć przejazd, mówi to przy powitaniu. Wita się jk.praca, w swojej chwili, więc dopisujemy się do jej słów, zamiast witać drugi raz.
let powitanie = null, dopisz = null;
function sluchajPowitania() { const jk = JK(); if (!jk || !jk.mow || jk.__ster) return; jk.__ster = 1; const mow = jk.mow; jk.mow = function (t, d) { if (t === 'hello') { powitanie = d || {}; if (dopisz) d = dopisz(powitanie); } return mow.call(jk, t, d); }; }
sluchajPowitania();

export function sterowanie(opis, opcje = {}) {
  sluchajPowitania(); const jk = JK(), W = typeof window !== 'undefined' ? window : globalThis, blad = (x) => { if (jk) jk.mow('blad', { tekst: 'sterowanie: ' + x }); else console.warn('sterowanie: ' + x); };
  let A = [], mapa = new Map(), moje = null, jezyk = 'pl', tryb = 'klawisze', UI = null, wcisniete = new Set(), palce = {}, pad = {}, padByl = {}, padT = -1; // co jest naciśnięte: klawisze, palce, pad
  let naKrok = false, w = {}, nacisniete = new Set(), stuk = new Set(), program = null, tasma = [], czysta = true, oddana = -1, od = null, ogloszone = false, hiUmie = []; // co widzi gra w tym kroku i co z tego zostaje na taśmie
  const OPCJE = ['odNowa', 'miejsce', 'sygnaly', 'dotyk', 'podpowiedz'], obce = Object.keys(opcje).filter((k) => !OPCJE.includes(k)); if (obce.length) blad('nie znam opcji: ' + obce.join(', ') + '; znam: ' + OPCJE.join(', '));

  /* ---------- czynności: z opisu gry, a na nim klawisze człowieka ---------- */
  function przyjmij(o) {
    A = Object.entries(o || {}).map(([n, c]) => {
      if (n in METODY) throw new Error(`sterowanie: „${n}” to słowo tego modułu; nazwij czynność inaczej`); c = typeof c === 'string' ? { klawisz: c } : c || {};
      const zle = Object.keys(c).filter((k) => !['nazwa', 'krotko', 'os', 'klawisz', 'rob'].includes(k)); if (zle.length) blad(`„${n}”: nie znam ${zle.join(', ')}; znam: nazwa, krotko, os, klawisz, rob`);
      const strony = c.os ? [lista(c.os[0]), lista(c.os[1])] : [lista(c.klawisz)], k0 = strony[0][0]; if (!k0 && !c.rob) blad(`„${n}” nie ma klawisza`);
      return { n, nazwa: String(c.nazwa || n), krotko: c.krotko, rob: c.rob, os: !!c.os, strony, kier: !c.os ? null : PION[k0] ? 'pion' : POZIOM[k0] ? 'poziom' : null, znak: PION[k0] || POZIOM[k0] || 1, kody: [] };
    });
    if (opcje.odNowa && !A.some((a) => a.rob === opcje.odNowa) && !A.some((a) => a.strony.some((s) => s.includes('KeyR')))) A.push({ n: '@od-nowa', nazwa: '', rob: opcje.odNowa, os: false, strony: [['KeyR']], kier: null, znak: 1, kody: [] });
    let i = 0; for (const a of A) a.pole = a.rob ? null : ['gaz', 'hamulec', 'skret'].includes(a.n) ? a.n : i < 8 ? 'k' + ++i : null; // jak czynność nazywa się na taśmie: gaz, hamulec i skręt po swojemu, reszta w kanałach k1 do k8 (umowa wejscie/1)
    rozdaj(); if (UI) UI.rysuj();
  }
  function rozdaj() { // klawisz robi jedną rzecz: najpierw to, co wybrał człowiek, potem zwykłe klawisze gry, na końcu strzałki i drugi Shift
    mapa = new Map(); const daj = (a, i, k) => { if (k && !mapa.has(k)) { mapa.set(k, { a, i }); a.kody[i].push(k); } }, swoj = (a, i) => (moje && Array.isArray(moje[a.n]) && typeof moje[a.n][i] === 'string' ? moje[a.n][i] : null), kazda = (f) => { for (const a of A) a.strony.forEach((s, i) => f(a, i, s)); };
    for (const a of A) a.kody = a.strony.map(() => []); kazda((a, i) => { if (swoj(a, i) !== null) daj(a, i, swoj(a, i)); }); kazda((a, i, s) => { if (swoj(a, i) === null) s.forEach((k) => daj(a, i, k)); }); kazda((a, i, s) => s.forEach((k) => daj(a, i, DRUGI[k])));
  }
  const suma = (a) => { let v = (palce[a.n] || 0) + (pad[a.n] || 0); a.kody.forEach((l, i) => { if (l.some((k) => wcisniete.has(k))) v += i ? -1 : 1; }); return przytnij(v, a.os ? -1 : 0, 1); };
  const nacisk = (a) => { stuk.add(a.n); if (UI) UI.uzyte(a); }, wykonaj = (a) => { if (UI) UI.uzyte(a); if (a.rob === opcje.odNowa) METODY.odNowa(); else a.rob(); }, ustawTryb = (t) => { if (tryb !== t) { tryb = t; if (UI) UI.rysuj(); } };
  const przejmij = () => { if (program) koniecProgramu(false, 'prowadzi człowiek'); }; // ręka na sterach kończy powtórkę: auto jest znowu jego

  /* ---------- klawiatura ---------- */
  const trzyma = (x) => [...wcisniete].some((k) => k.startsWith(x)), pisze = (e) => { const t = (e.composedPath && e.composedPath()[0]) || e.target; return !!t && (/^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|color|button|submit|reset|file|image)$/.test(t.type)) || !!t.isContentEditable); };
  function wDol(e) {
    if (UI && UI.klawisz(e)) return; const c = mapa.get(e.code); if (!c || pisze(e)) return; const { a } = c, sam = /^(Control|Alt|Shift)/.test(e.code);
    if (!sam && (e.metaKey || (e.ctrlKey && !trzyma('Control')) || (e.altKey && !trzyma('Alt')))) return; // skrót Jaskini albo przeglądarki, a nie gra
    if (a.rob && !sam && e.shiftKey && !trzyma('Shift')) return; // Shift+R w Jaskini powtarza przejazd
    if (e.preventDefault) e.preventDefault(); if (a.rob) { if (!e.repeat) { ustawTryb('klawisze'); wykonaj(a); } return; }
    if (wcisniete.has(e.code)) return; if (!e.repeat) { ustawTryb('klawisze'); nacisk(a); przejmij(); } wcisniete.add(e.code); // samo powtórzenie: klawisz był trzymany, gdy okno na chwilę oddało klawiaturę
  }
  const wGore = (e) => { wcisniete.delete(e.code); if (/^(Meta|OS)/.test(e.code)) wcisniete.clear(); }, pusc = () => { wcisniete.clear(); pad = {}; }; // z Meta przeglądarka gubi puszczenia
  W.addEventListener('keydown', wDol, true); W.addEventListener('keyup', wGore, true); W.addEventListener('blur', pusc); if (DOK()) document.addEventListener('visibilitychange', () => { if (document.hidden) { pusc(); palce = {}; stuk.clear(); } });

  /* ---------- pad: lewa gałka i krzyżak to kierunki, spusty to gaz, guziki po kolei ---------- */
  function czytajPad() {
    const t = Date.now(); if (t - padT < 5) return; padT = t; let p = null; try { p = [...(W.navigator?.getGamepads?.() || [])].find((x) => x && x.connected); } catch { /* okno bez zgody na pada */ }
    if (!p || (DOK()?.hasFocus && !document.hasFocus())) { pad = {}; padByl = {}; return; } // dwa okna gry naraz: pad prowadzi to, w którym jest ręka
    const g = (i) => (p.buttons[i] ? p.buttons[i].value || (p.buttons[i].pressed ? 1 : 0) : 0), o = (i) => { const v = p.axes[i] || 0; return Math.abs(v) < 0.14 ? 0 : v; }, tak = (i) => (g(i) > 0.5 ? 1 : 0), n = {}, osie = A.filter((a) => a.os), wozek = osie.find((a) => a.n === 'gaz'), pion = osie.find((a) => a.kier === 'pion' && a !== wozek), poziom = osie.find((a) => a.kier === 'poziom'), reszta = osie.filter((a) => a !== wozek && a !== pion && a !== poziom);
    if (poziom) n[poziom.n] = poziom.znak * przytnij(o(0) + tak(15) - tak(14), -1, 1); if (wozek) n[wozek.n] = wozek.znak * (g(7) - g(6)); if (pion) n[pion.n] = pion.znak * przytnij(tak(12) - tak(13) - o(1), -1, 1); if (reszta[0]) n[reszta[0].n] = -o(3); if (reszta[1]) n[reszta[1].n] = o(2);
    const G = guzikiPada(); for (const [a, i] of G) if (!a.rob) n[a.n] = tak(i); const rusza = A.filter((a) => Math.abs(n[a.n] || 0) > 0.3 && !(Math.abs(padByl[a.n] || 0) > 0.3)), teraz = { ...n }; pad = n;
    if (rusza.length) { ustawTryb('pad'); rusza.forEach(nacisk); przejmij(); } const robi = G.filter(([a, i]) => a.rob && (teraz['!' + a.n] = tak(i)) && !padByl['!' + a.n]); padByl = teraz; for (const [a] of robi) { ustawTryb('pad'); wykonaj(a); }
  }
  const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3'], guzikiPada = () => { const r = A.filter((a) => a.rob), nowa = r.find((a) => a.rob === opcje.odNowa), wolne = [0, 1, 2, 3, 5, 4, 10, 11]; return [...A.filter((a) => !a.rob && !a.os).map((a) => [a, wolne.shift()]), ...(nowa ? [[nowa, 9]] : []), ...r.filter((a) => a !== nowa).map((a, i) => [a, i ? wolne.shift() : 8])].filter(([, i]) => i !== undefined); };

  /* ---------- ten sam przejazd jeszcze raz (umowa okna: play, record, stop; format wejscie/1) ---------- */
  const naTasme = (a, v) => (a.n === 'skret' || a.n === 'gaz' ? v * a.znak : v), nazwaTasmy = () => String((powitanie && powitanie.name) || DOK()?.title || 'Gra'); // na taśmie gaz jest dodatni naprzód, a skręt w prawo, jak w gotowych przejazdach Jaskini
  function nagraj(z) {
    const o = {}; for (const a of A) if (a.pole && z[a.n]) o[a.pole] = naTasme(a, z[a.n]); const k = JSON.stringify(o), ost = tasma[tasma.length - 1];
    if (!tasma.length && !czysta && opcje.miejsce) { try { od = opcje.miejsce(); } catch { od = null; } } // jechał dalej po powtórce albo po ratunku: taśma pamięta, skąd
    if (ost && ost.k === k) ost.o.kroki++; else if (tasma.length < 5000) tasma.push({ k, o: { kroki: 1, ...o } });
  }
  const programZTasmy = () => ({ schemat: 'wejscie/1', nazwa: nazwaTasmy(), ...(od ? { od } : {}), odcinki: tasma.map((x) => ({ ...x.o })) }), mozna = () => (czysta || !!od) && tasma.some((x) => Object.keys(x.o).length > 1);
  const nowaTasma = (tak) => { tasma = []; oddana = -1; od = null; czysta = tak; }, oddajTasme = () => { if (jk && naKrok && !program && mozna() && oddana !== tasma.length && hiUmie.includes('przejazd')) jk.mow('recorded', { ok: true, program: programZTasmy() }); };
  const serie = () => { let v; try { v = opcje.sygnaly && opcje.sygnaly(); } catch { v = null; } return Object.entries(v || {}).filter(([, x]) => Number.isFinite(x)); }, opisSerii = (k) => { const m = /^(.*\S)\s+(km\/h|m\/s²?|cm|km|m|°|s|%|kg|t|N|Nm|Hz|rad\/s|pkt)$/.exec(k); return { klucz: k, nazwa: m ? m[1] : k, jednostka: m ? m[2] : '' }; };
  const probka = (P) => { const l = Object.fromEntries(serie()); P.serie ||= Object.keys(l); P.probki.push([P.k / 60, ...P.serie.map((k) => l[k] ?? null)].map((x) => (x === null ? null : Math.round(x * 1000) / 1000))); };
  function koniecProgramu(tak, powod) {
    const P = program; program = null; if (!P) return; nowaTasma(false); if (!tak) return jk.mow('played', { id: P.id, ok: false, error: powod }); probka(P);
    jk.mow('played', { id: P.id, ok: true, przebieg: { schemat: 'przebieg/1', program: { schemat: 'wejscie/1', nazwa: P.nazwa }, kolumny: ['t', ...P.serie], serie: [{ klucz: 't', nazwa: 'czas', jednostka: 's' }, ...P.serie.map(opisSerii)], probki: P.probki, koniec: { t: Math.round(P.k / 60 * 100) / 100 } } });
  }
  const zacznij = (skad) => { w = {}; stuk.clear(); nacisniete = new Set(); if (skad) opcje.odNowa(skad); else opcje.odNowa(); };
  function graj(d) {
    const l = ((d.program && d.program.odcinki) || []).map((o) => { const x = { kroki: Math.max(1, Math.round(Number.isFinite(o.kroki) ? o.kroki : (Number(o.s) || 0) * 60)) }; for (const a of A) if (a.pole) { const v = Number(o[a.pole] ?? (a.pole === 'skret' ? o.skret_tempo : 0)) || 0; if (v) x[a.n] = naTasme(a, przytnij(v, a.os ? -1 : 0, 1)); } return x; });
    if (!l.length) return jk.mow('played', { id: d.id, ok: false, error: 'pusty program' }); if (program) koniecProgramu(false, 'nowy start'); else oddajTasme(); nowaTasma(true); zacznij(d.program.od); program = { id: d.id, nazwa: String(d.program.nazwa || ''), odc: l, i: 0, zostalo: l[0].kroki, k: 0, probki: [], serie: null };
  }
  function oglos() { // „umiem powtórzyć”: dopiero gdy gra naprawdę woła krok() i ma skąd zacząć
    if (!jk || !opcje.odNowa || ogloszone) return; ogloszone = true; const gaz = A.some((a) => a.n === 'gaz'), razem = (a, b) => [...new Set([...(a || []), ...b])];
    dopisz = (d) => ({ ...d, umie: razem(d.umie, ['play', 'record', 'stop']), programy: razem(d.programy, gaz ? ['wejscie/1'] : []) }); // gotowe przejazdy Jaskini (rozpęd, hamowanie, slalom) mają sens tam, gdzie jest gaz
    jk.na('hi', (d) => { hiUmie = d.umie || []; }); jk.na('play', graj); jk.na('stop', () => { if (program) koniecProgramu(false, 'prowadzi człowiek'); }); jk.na('od-startu', () => METODY.odNowa());
    jk.na('record', (d) => { const tak = !program && mozna(); if (tak) oddana = tasma.length; jk.mow('recorded', tak ? { id: d.id, ok: true, program: programZTasmy() } : { id: d.id, ok: false, error: 'od ostatniego startu nic tu nie zrobiono' }); });
    if (powitanie) jk.mow('hello', powitanie); else setTimeout(() => { if (!powitanie) jk.mow('hello', { name: nazwaTasmy(), version: '1', umie: [], programy: [] }); }, 900);
  }
  if (jk && opcje.sygnaly) setInterval(() => { if (DOK()?.hidden) return; const l = serie(); if (l.length) jk.mow('signals', { values: Object.fromEntries(l) }); }, 250);

  /* ---------- słowa dla gry ---------- */
  const nieMa = (n) => new Error(`sterowanie: nie ma czynności „${String(n)}”; są: ${A.filter((a) => a.nazwa).map((a) => a.n).join(', ')}`), METODY = {
    krok() {
      if (!naKrok) { naKrok = true; oglos(); } czytajPad(); const z = {}, P = program;
      if (P) { const o = P.odc[P.i]; if (!o) { koniecProgramu(true); return METODY.krok(); } if (P.k % 3 === 0) probka(P); P.k++; for (const a of A) if (a.pole) z[a.n] = o[a.n] || 0; if (--P.zostalo <= 0) { P.i++; P.zostalo = (P.odc[P.i] || {}).kroki || 0; } }
      else { for (const a of A) if (!a.rob) z[a.n] = z2(suma(a)) || (!a.os && stuk.has(a.n) ? 1 : 0); stuk.clear(); nagraj(z); } // naciśnięte i puszczone między dwoma krokami też się liczy
      nacisniete = new Set(Object.keys(z).filter((n) => Math.abs(z[n]) > 0.5 && !(Math.abs(w[n] || 0) > 0.5))); w = z;
    },
    wcisnieto(n) { if (!A.some((a) => a.n === n)) throw nieMa(n); if (naKrok) return nacisniete.has(n); czytajPad(); return stuk.delete(n); },
    odNowa() { if (!opcje.odNowa) return; if (program) koniecProgramu(false, 'nowy start'); else oddajTasme(); nowaTasma(true); zacznij(); },
    zmien(o) { przyjmij(o); }, // maszyna, która dostała nowe części, ma nowe czynności
    klawisz(n) { const a = A.find((x) => x.n === n); if (!a) throw nieMa(n); return slowem(a); }, // co teraz nacisnąć, słowem: „spacja”, „W S”, na telefonie nazwa guzika, na padzie „A”
    przypisz(n, i, k) { const a = A.find((x) => x.n === n); if (!a) throw nieMa(n); return przypisz(a, i, kod(k)); }, // dla gry, która ma własny ekran ustawień; panel robi to samo
    pokaz() { if (UI) UI.panel(true); }, get powtorka() { return !!program; }, get tryb() { return tryb; },
  };
  const kolejno = (a) => (!a.os ? [0] : (a.kier === 'poziom') === a.znak > 0 ? [1, 0] : [0, 1]); // na oczach zawsze lewy przed prawym, a górny przed dolnym, choćby gra liczyła odwrotnie
  const nazwa = (a) => a.nazwa || SLOWA[jezyk].nowa, krotko = (a) => { const n = String(a.krotko || nazwa(a)); return n.length <= 9 ? n : n.split(/\s+/)[0].slice(0, 9); };
  function slowem(a) { const T = SLOWA[jezyk]; if (tryb === 'dotyk') return a.os ? T.drazek : krotko(a); if (tryb === 'pad') { const g = guzikiPada().find(([x]) => x === a); return a.os ? (a.n === 'gaz' ? 'RT LT' : T.galka) : g ? PAD[g[1]] : ''; } return kolejno(a).map((i) => napisKlawisza(a.kody[i][0], jezyk === 'en')).filter(Boolean).join(' '); }

  /* ---------- jego klawisze: u niego, nie w scenie ---------- */
  const SKLEP = 'jk-klawisze:' + (W.location ? W.location.pathname : ''), wezMoje = (d) => { moje = d && typeof d === 'object' && Object.keys(d).length ? d : null; rozdaj(); if (UI) UI.rysuj(); }; // co trzyma, trzyma dalej: odpowiedź Jaskini bywa później niż jego pierwszy klawisz
  const zPrzegladarki = () => { try { wezMoje(JSON.parse(localStorage.getItem(SKLEP))); } catch { /* piaskownica nie ma pamięci */ } }, doPrzegladarki = () => { try { if (moje) localStorage.setItem(SKLEP, JSON.stringify(moje)); else localStorage.removeItem(SKLEP); } catch { /* jak wyżej */ } };
  const zapisz = (d) => { wezMoje(d); if (jk) jk.pytaj('klawisze', { moje }).catch(doPrzegladarki); else doPrzegladarki(); };
  // nowy klawisz dla tej strony tej czynności; kto go miał, dostaje stary, więc nic nie zostaje bez klawisza. Oddaje, komu się przy tym zmieniło
  function przypisz(a, i, k) { const d = JSON.parse(JSON.stringify(moje || {})), stary = a.kody[i][0] || '', byl = mapa.get(k), pole = (x) => (d[x.n] ||= x.strony.map(() => null)); if (byl && byl.a === a && byl.i === i) return null; pole(a)[i] = k; const zamiana = !!byl && byl.a.kody[byl.i][0] === k; if (zamiana) pole(byl.a)[byl.i] = stary; zapisz(d); return zamiana ? { a: byl.a, k: stary } : null; }

  przyjmij(opis); if (jk) { jk.na('klawisze', (d) => wezMoje(d.moje)); jk.pytaj('klawisze').then((d) => { if (d && d.jezyk === 'en') jezyk = 'en'; wezMoje(d && d.moje); }, zPrzegladarki); } else zPrzegladarki();
  if (DOK()?.body) UI = ekran({ opcje, get A() { return A; }, get tryb() { return tryb; }, get T() { return SLOWA[jezyk]; }, get en() { return jezyk === 'en'; }, get moje() { return moje; }, nazwa, krotko, slowem, kolejno, przypisz, zapisz, ustawTryb, wykonaj, nacisk, przejmij, palce: (n, v) => { if (v) palce[n] = v; else delete palce[n]; } });
  return new Proxy({}, { get(_, n) { if (typeof n !== 'string' || n === 'then' || n === 'toJSON') return undefined; if (n in METODY) return METODY[n]; const a = A.find((x) => x.n === n); if (!a) throw nieMa(n); if (naKrok) return w[n] || 0; czytajPad(); return suma(a); }, has: (_, n) => n in METODY || A.some((a) => a.n === n) });
}

/* ---------- to, co widać: podpowiedź i panel klawiszy, a na telefonie drążek i guziki ----------
   Stoi w osobnym drzewie (shadow DOM), więc style gry i te tutaj nic o sobie nie wiedzą. Gra może to unieść ponad swoje napisy: --jk-ster-dol, --jk-ster-bok. */
const STYL = `:host{position:fixed;inset:0;z-index:50;pointer-events:none;font:600 13px/1.25 var(--jk-kroj,system-ui),system-ui,sans-serif;color:#fff;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}*{box-sizing:border-box}[hidden]{display:none!important}
button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pod,.ik,.pan{position:absolute;left:calc(var(--jk-ster-bok,12px) + env(safe-area-inset-left,0px));bottom:calc(var(--jk-ster-dol,12px) + env(safe-area-inset-bottom,0px))}
.pod{display:flex;flex-wrap:wrap;gap:5px 13px;align-items:center;max-width:calc(100% - 24px);padding:7px 12px;border-radius:13px;background:#14161bcc;text-align:left}.pod span{display:inline-flex;gap:3px;align-items:center;white-space:nowrap}.pod span i{font-style:normal;margin-left:3px;font-weight:550}.pod .znam{opacity:.38}
kbd,.kap{font:800 11.5px/1 var(--jk-kroj,system-ui),system-ui,sans-serif;min-width:21px;height:21px;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;background:#f7f4ec;color:#1b1407;box-shadow:inset 0 -2px 0 #b9b29f}
.ik{width:34px;height:34px;border-radius:11px;background:#14161bb8;opacity:.42;display:grid;place-items:center}.ik:hover,.ik:focus-visible{opacity:1}.ik svg{width:20px;height:20px}
.pan{width:min(340px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;scrollbar-width:none;padding:13px 14px;border-radius:17px;background:#14161bf5;border:1px solid #ffffff22;box-shadow:0 14px 40px #0007;pointer-events:auto;display:grid;gap:3px}.pan h2{font:750 15px/1.2 var(--jk-kroj-tytul,var(--jk-kroj,system-ui)),system-ui,sans-serif;margin:0}.pan p{margin:0;font-weight:500;color:#ffffffbd;padding-bottom:5px}.pan .uw{color:#f3c14b;min-height:21px;padding:4px 0 0}
.pan .g{display:flex;align-items:center;justify-content:space-between}.pan .w{display:flex;align-items:center;gap:7px;min-height:37px;border-top:1px solid #ffffff14}.pan .w b{flex:1;font-weight:620}.kap{min-width:36px;height:27px;font-size:13px;border-radius:8px}.kap:hover{background:#fff}.kap.cz{background:#f3c14b;box-shadow:none}.kap.pu{background:#3a414d;color:#ffffffc0;box-shadow:none}.st{padding:8px 11px;border-radius:10px;background:#ffffff18}.st:hover{background:#ffffff2b}
.dr{position:absolute;bottom:calc(20px + var(--jk-ster-dol,0px) + env(safe-area-inset-bottom,0px));border-radius:80px;background:#14161b80;border:1.5px solid #ffffff40;touch-action:none;pointer-events:auto}.dr.l{left:calc(18px + env(safe-area-inset-left,0px))}.dr.p{right:calc(18px + env(safe-area-inset-right,0px))}.dr.oba{width:136px;height:136px}.dr.poziom{width:150px;height:80px}.dr.pion{width:80px;height:150px}.dr::before{content:"";position:absolute;inset:-20px;border-radius:100px}
.dr u{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px;border-radius:50%;background:#ffffffe0;box-shadow:0 3px 12px #0006}.dr small,.gu small{position:absolute;left:-20px;right:-20px;text-align:center;font:650 11.5px/1 var(--jk-kroj,system-ui),system-ui,sans-serif;text-shadow:0 1px 3px #000c;pointer-events:none}.dr small{top:-17px}.gu small{bottom:-14px}
.gu{position:absolute;border-radius:50%;background:#14161b9c;border:1.5px solid #ffffff59;touch-action:none;display:grid;place-items:center;font-weight:750;text-shadow:0 1px 2px #0008}.gu.on{background:#f3c14b;color:#1b1407;text-shadow:none;border-color:#f3c14b}.gor{position:absolute;right:calc(62px + env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px));display:flex;gap:7px}.gor button{padding:10px 13px;border-radius:13px;background:#14161ba8;border:1px solid #ffffff33}
@media(max-height:300px){.dr{bottom:calc(12px + var(--jk-ster-dol,0px) + env(safe-area-inset-bottom,0px))}.dr.oba{width:116px;height:116px}.dr.poziom{width:140px;height:70px}.dr.pion{width:72px;height:112px}.gor button{padding:8px 11px}}`; // w prawym górnym rogu na całym ekranie stoi guzik Jaskini; telefon bokiem zostawia grze dwieście pikseli wysokości
const h = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...d.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e; };
const mala = (s) => (/^.[A-ZĄĆĘŁŃÓŚŹŻ]/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)), KLAWIATURA = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"><rect x="2.5" y="6" width="19" height="12.5" rx="2.6"/><path d="M6.5 10h.01M10.2 10h.01M13.9 10h.01M17.6 10h.01M6.5 14.3h.01M17.6 14.3h.01M10 14.3h4"/></svg>';

function ekran(R) {
  const korzen = h('div', { id: 'jk-ster' }), D = korzen.attachShadow({ mode: 'open' }), pod = h('button', { class: 'pod', type: 'button', onclick: () => panel(true) }), ik = h('button', { class: 'ik', type: 'button', hidden: true, onclick: () => panel(true) }), pan = h('div', { class: 'pan', hidden: true, role: 'dialog' }), dot = h('div', { hidden: true });
  ik.innerHTML = KLAWIATURA; D.append(h('style', {}, STYL), pod, ik, pan, dot); document.body.append(korzen); for (const z of ['pointerdown', 'mousedown', 'wheel', 'click', 'touchstart']) korzen.addEventListener(z, (e) => e.stopPropagation(), { passive: true }); // gra nie bierze dotknięcia guzika za swoje
  let czeka = null, uwaga = '', znane = new Set(), schowana = false, zegar = 0, znakDotyku = ''; const cicho = R.opcje.podpowiedz === false;
  // podpowiedź stoi, póki nie widać, że gracz już umie: użyta czynność blednie, a po wszystkich (albo dwanaście sekund po ostatniej nowej) zostaje sam znaczek
  function uzyte(a) {
    if (znane.has(a.n)) return; znane.add(a.n); if (schowana) return; const el = pod.querySelector(`[data-n="${CSS.escape(a.n)}"]`); if (el) el.classList.add('znam');
    if (!a.rob) { clearTimeout(zegar); zegar = setTimeout(() => { schowana = true; rysuj(); }, R.A.every((x) => x.rob || znane.has(x.n)) ? 1600 : 12000); }
  }
  function rysuj() {
    const T = R.T, dotyk = R.tryb === 'dotyk', otwarty = !pan.hidden; pod.title = ik.title = T.zmien; ik.setAttribute('aria-label', T.tytul); pod.hidden = cicho || dotyk || otwarty || schowana; ik.hidden = cicho || dotyk || otwarty || !schowana; dot.hidden = !dotyk || otwarty;
    pod.replaceChildren(...R.A.filter((a) => R.slowem(a)).map((a) => h('span', { 'data-n': a.n, class: znane.has(a.n) ? 'znam' : null }, R.slowem(a).split(' ').map((x) => h('kbd', {}, x)), h('i', {}, mala(R.nazwa(a)))))); if (otwarty) rysujPanel(); else if (dotyk) rysujDotyk();
  }
  ik.addEventListener('pointerenter', () => { ik.hidden = true; pod.hidden = false; }); pod.addEventListener('pointerleave', () => { if (schowana) rysuj(); }); // najedź na znaczek, a powie jeszcze raz
  function panel(tak) { czeka = null; uwaga = ''; pan.hidden = !tak; rysuj(); if (!tak && D.activeElement) D.activeElement.blur(); }
  function rysujPanel() {
    const T = R.T, kapa = (a, i) => { const k = a.kody[i][0], ta = !!czeka && czeka.n === a.n && czeka.i === i, napis = napisKlawisza(k, R.en) || T.bez; return h('button', { class: 'kap' + (ta ? ' cz' : k ? '' : ' pu'), type: 'button', 'data-n': a.n, 'data-i': i, 'aria-label': R.nazwa(a) + ': ' + napis, onclick: () => { czeka = ta ? null : { n: a.n, i, raz: '' }; uwaga = ''; rysujPanel(); } }, ta ? T.czekam : napis); };
    pan.setAttribute('aria-label', T.tytul); pan.replaceChildren(h('div', { class: 'g' }, h('h2', {}, T.tytul), h('button', { class: 'st', type: 'button', 'aria-label': T.zamknij, title: T.zamknij + ' (Esc)', onclick: () => panel(false) }, '✕')), h('p', {}, T.jak),
      ...R.A.filter((a) => a.strony.some((s) => s.length)).map((a) => h('div', { class: 'w' }, h('b', {}, R.nazwa(a)), R.kolejno(a).map((i) => kapa(a, i)))), h('p', { class: 'uw', role: 'status' }, uwaga), ...(R.moje ? [h('button', { class: 'st', type: 'button', onclick: () => { czeka = null; uwaga = ''; R.zapisz(null); } }, T.wroc)] : []));
  }
  function klawisz(e) { // true: ten klawisz należał do panelu
    const T = R.T, wstaw = (s, ...x) => s.replace(/\{(\d)\}/g, (_, i) => x[i]), k = e.code; if (!czeka) { if (k !== 'Escape' || pan.hidden) return false; e.preventDefault(); e.stopImmediatePropagation(); panel(false); return true; }
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return true; if (k === 'Escape') { czeka = null; uwaga = ''; rysujPanel(); return true; } if (!k || /^(Meta|OS|F\d|Tab|CapsLock|ContextMenu|PrintScreen)/.test(k)) return true;
    const cyfra = /^Digit[1-9]$/.test(k); if ((cyfra || k === 'KeyN' || k === 'KeyT') && czeka.raz !== k) { czeka.raz = k; uwaga = wstaw(cyfra ? T.cyfra : T.panel, napisKlawisza(k)); rysujPanel(); return true; } // te klawisze robią coś w samej Jaskini: bierze je dopiero drugie naciśnięcie
    const { n, i } = czeka, a = R.A.find((x) => x.n === n); czeka = null; const z = a && R.przypisz(a, i, k); uwaga = z ? wstaw(T.zamiana, R.nazwa(z.a), napisKlawisza(z.k, R.en) || T.bez) : ''; rysujPanel(); return true;
  }

  /* telefon: kierunki pod lewym kciukiem, guziki pod prawym. Kto ma gaz, prowadzi dwoma kciukami jak w „Aucie z części”: lewy skręca, prawy daje gaz */
  function wskaz(el, f, koniec) { let id = null; const pusc = (e) => { if (e.pointerId === id) { id = null; koniec(); } }; el.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* palec już wyszedł */ } f(e, true); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) f(e, false); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, pusc); return el; }
  function drazek(strona, X, Y) { // X, Y: czynności w bok i w górę; jednej może nie być
    const u = h('u'), el = h('div', { class: `dr ${strona} ${X && Y ? 'oba' : X ? 'poziom' : 'pion'}`, 'data-n': [X, Y].filter(Boolean).map((a) => a.n).join(' ') }, h('small', {}, [X, Y].filter(Boolean).map((a) => R.krotko(a)).join(' · ')), u); let sx = 0, sy = 0, Z = 46; const juz = {};
    const daj = (a, v) => { if (!a) return; if (Math.abs(v) < 0.12) v = 0; R.palce(a.n, v * a.znak); if (v && !juz[a.n]) { R.nacisk(a); R.przejmij(); } juz[a.n] = !!v; };
    return wskaz(el, (e, pierwszy) => { const r = el.getBoundingClientRect(); if (pierwszy) { Z = Math.min(46, Math.max(r.width, r.height) / 2 - 15); sx = r.x + r.width / 2; sy = r.y + r.height / 2; if (Math.hypot(e.clientX - sx, e.clientY - sy) < 30) { sx = e.clientX; sy = e.clientY; } } let x = X ? (e.clientX - sx) / Z : 0, y = Y ? (sy - e.clientY) / Z : 0; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } u.style.transform = `translate(${x * Z}px,${-y * Z}px)`; daj(X, x); daj(Y, y); }, () => { u.style.transform = ''; daj(X, 0); daj(Y, 0); });
  }
  function guzik(a, plus, znak) { const napis = znak || R.krotko(a), el = h('button', { class: 'gu', type: 'button', 'data-n': a.n, 'aria-label': R.nazwa(a), style: napis.length > 5 ? `font-size:${napis.length > 7 ? 10.5 : 12}px` : null }, napis, znak && plus < 0 ? h('small', {}, R.krotko(a)) : null); return wskaz(el, (e, pierwszy) => { if (!pierwszy) return; el.classList.add('on'); R.palce(a.n, plus); R.nacisk(a); R.przejmij(); }, () => { el.classList.remove('on'); R.palce(a.n, 0); }); }
  // środki guzików od prawego dolnego rogu [w bok, w górę], w kolejności, w jakiej sięga kciuk. Okno gry bywa niskie i wąskie, więc guzik staje na pierwszym miejscu, które jest wolne
  const LUK = [[63, 65], [148, 60], [62, 150], [137, 133], [212, 60], [205, 130], [62, 232], [130, 210], [276, 60], [270, 130], [205, 205], [62, 310], [130, 285], [340, 60]];
  function rysujDotyk() {
    const zn = R.A.map((a) => a.n + a.nazwa).join('|') + R.en + innerWidth + 'x' + innerHeight; if (zn === znakDotyku) return; znakDotyku = zn; const osie = R.A.filter((a) => a.os), poziom = osie.find((a) => a.kier === 'poziom'), pion = osie.find((a) => a.kier === 'pion'), dwa = !!poziom && !!pion && (R.opcje.dotyk === 'dwa kciuki' || (pion.n === 'gaz' && R.opcje.dotyk !== 'jeden drążek')), robi = R.A.filter((a) => a.rob);
    dot.replaceChildren(...[dwa ? drazek('l', poziom, null) : (poziom || pion) && drazek('l', poziom, pion), dwa && drazek('p', null, pion), robi.length > 0 && h('div', { class: 'gor' }, robi.map((a) => h('button', { type: 'button', 'data-n': a.n, onclick: () => R.wykonaj(a) }, R.krotko(a))))].filter(Boolean));
    const zajete = [...dot.children].map((e) => { const q = e.getBoundingClientRect(); return [q.left, q.top - (e.className === 'gor' ? 0 : 18), q.right, q.bottom]; }), dol = parseFloat(getComputedStyle(korzen).getPropertyValue('--jk-ster-dol')) || 0, wolne = (x, y, r) => x - r > 3 && y - r > 3 && zajete.every(([a, b, c, d]) => Math.hypot(x - przytnij(x, a, c), y - przytnij(y, b, d)) > r + 5);
    [...R.A.filter((a) => !a.os && !a.rob).map((a) => [a, 1]), ...osie.filter((a) => a !== poziom && a !== pion).flatMap((a) => [[a, 1, '▲'], [a, -1, '▼']])].slice(0, 8).forEach(([a, plus, znak], i) => {
      const r = i ? 30 : 39, q = LUK.map(([x, y]) => [innerWidth - x, innerHeight - y - dol]).find(([x, y]) => wolne(x, y, r)); if (!q) return; const el = guzik(a, plus, znak); Object.assign(el.style, { left: q[0] - r + 'px', top: q[1] - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' }); dot.append(el); zajete.push([q[0] - r, q[1] - r, q[0] + r, q[1] + r]);
    });
  }
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') R.ustawTryb('dotyk'); }, true); addEventListener('resize', () => { if (R.tryb === 'dotyk') rysuj(); }); if (matchMedia('(pointer: coarse)').matches) R.ustawTryb('dotyk'); rysuj();
  return { rysuj, uzyte, panel, klawisz };
}
