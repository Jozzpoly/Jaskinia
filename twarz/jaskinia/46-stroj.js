/* ---------- Strojenie: kolory motywu pod siebie, suwakami (sto-procent T2) ----------
   His words, 27 Oct: „gdyby dodać większą kontrolę nad kolorami (…) inni ewentualni ludzie bedą mogli to dostosowywać
   z agentami i osobiście, suwakami pod siebie”; 16 Nov: „to że mogę to konfigurować to jest bomba”. A blind hand, 16 Dec
   (S10): „Suwaków barw »pod siebie« nie ma, tylko wybór z listy”.
   A theme stays itself. The tuning is a small piece of data over it (prefs.stroj, one per theme and brightness, so the
   paper Kataster and the dark Jaskinia each keep their own), applied as the theme's own colour tokens moved in OKLCH:
   the accent's hue; the background's hue, colourfulness and lightness; the text's contrast; the life colours' hue and
   colourfulness. Nothing moves until a slider does, and „Jak w motywie” takes the layer off. */
const STROJ = {
  tlo: ['--ground', '--ground-2', '--plate', '--plate-2', '--plate-3', '--rule', '--rule-2'],
  tekst: ['--ink', '--ink-2', '--ink-3'],
  zycie: ['--g0', '--g1', '--g2', '--g3', '--g4', '--g5', '--z0', '--z1', '--z2', '--z3', '--z4', '--z5'],
  akcent: ['--hand'],
};
const STROJ_TOKENY = [...STROJ.tlo, ...STROJ.tekst, ...STROJ.zycie, ...STROJ.akcent];
// key, label, what it moves, min, max, step, value that changes nothing (the accent's is the theme's own hue)
const STROJ_SUWAKI = [
  ['ah', 'Akcent', 'odcień koloru ręki: zaznaczenie, uchwyty, ważne guziki', 0, 360, 1, null],
  ['th', 'Odcień tła', 'w którą stronę barwi się tło i blacha okien', -180, 180, 1, 0],
  ['tc', 'Barwność tła', 'od czystej szarości (0) do wyraźnego koloru', 0, 4, 0.05, 1],
  ['tl', 'Jasność tła', 'ciemniej albo jaśniej; tekst idzie za tłem', -0.15, 0.15, 0.005, 0],
  ['k', 'Kontrast tekstu', 'jak mocno tekst odcina się od tła', 0.6, 1.4, 0.02, 1],
  ['zh', 'Odcień życia', 'w którą stronę idą kolory życia (zieleń albo żar)', -180, 180, 1, 0],
  ['zc', 'Barwność życia', 'jak mocne są kolory życia', 0, 1.8, 0.02, 1],
];
const strojKlucz = () => {
  const de = document.documentElement;
  return (de.dataset.jk || 'jaskinia') + ':' + (de.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
};
const strojTu = () => (prefs.stroj || {})[strojKlucz()] || {};

/* sRGB (0..255) to OKLCH (Björn Ottosson's OKLab) */
function strojOklch(r, g, b) {
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), Bl = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * Bl);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * Bl);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * Bl);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { L, C: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180 / Math.PI) + 360) % 360 };
}
/* the theme's own colours (read with the tuning taken off): a token may be a colour, var() or color-mix(), so a hidden
   probe resolves it to a colour and a 1×1 canvas turns that into numbers */
let strojSonda = null, strojPedzel = null;
function strojCzytaj() {
  if (!strojSonda || !strojSonda.isConnected) {
    strojSonda = document.createElement('span');
    strojSonda.style.display = 'none';
    (document.body || document.documentElement).append(strojSonda);
  }
  if (!strojPedzel) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; strojPedzel = cv.getContext('2d', { willReadFrequently: true }); }
  const out = {};
  for (const k of STROJ_TOKENY) {
    strojSonda.style.color = '';
    strojSonda.style.color = `var(${k})`;
    const c = getComputedStyle(strojSonda).color;
    if (!c) continue;
    const g = strojPedzel;
    g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = c; g.fillRect(0, 0, 1, 1);
    const [r, gg, b, a] = g.getImageData(0, 0, 1, 1).data;
    if (a < 250) continue; // a see-through token is left as the theme has it
    out[k] = strojOklch(r, gg, b);
  }
  return out;
}
const strojBarwa = (L, C, h) => `oklch(${clamp(L, 0, 1).toFixed(4)} ${Math.max(0, C).toFixed(4)} ${(((h % 360) + 360) % 360).toFixed(2)})`;
/* the layer on: called after every change of the look (applyLook) and of a slider */
function strojZastosuj() {
  const de = document.documentElement;
  for (const k of STROJ_TOKENY) de.style.removeProperty(k);
  const s = strojTu();
  if (!Object.keys(s).length) return;
  const b = strojCzytaj(), plate = b['--plate'];
  // a grey has no hue of its own: it takes the plate's (or a night blue when the plate is grey too)
  const hTla = plate && plate.C > 0.004 ? plate.h : 255;
  const th = s.th || 0, tc = s.tc ?? 1, tl = s.tl || 0, k = s.k ?? 1, zh = s.zh || 0, zc = s.zc ?? 1;
  // (a grey given colourfulness starts from a hint of colour, so the slider tints it smoothly)
  if (th || tc !== 1 || tl) for (const n of STROJ.tlo) { const c = b[n]; if (c) de.style.setProperty(n, strojBarwa(c.L + tl, c.C * tc + (c.C < 0.004 ? 0.01 * Math.max(0, tc - 1) : 0), (c.C > 0.004 ? c.h : hTla) + th)); }
  if (plate && (k !== 1 || tl)) for (const n of STROJ.tekst) { const c = b[n]; if (c) de.style.setProperty(n, strojBarwa(plate.L + tl + (c.L - plate.L) * k, c.C, c.h)); }
  if (s.ah != null && b['--hand']) { const c = b['--hand']; de.style.setProperty('--hand', strojBarwa(c.L, Math.max(c.C, 0.09), s.ah)); }
  if (zh || zc !== 1) for (const n of STROJ.zycie) { const c = b[n]; if (c) de.style.setProperty(n, strojBarwa(c.L, c.C * zc, c.h + zh)); }
}
/* one slider moved (v null: back to the theme's own) */
function strojUstaw(k, v) {
  const key = strojKlucz(), all = { ...(prefs.stroj || {}) }, s = { ...(all[key] || {}) };
  const zero = STROJ_SUWAKI.find(x => x[0] === k)?.[6];
  if (v == null || (zero != null && Math.abs(v - zero) < 1e-9)) delete s[k]; else s[k] = v;
  if (Object.keys(s).length) all[key] = s; else delete all[key];
  prefs.stroj = Object.keys(all).length ? all : undefined;
  if (!prefs.stroj) delete prefs.stroj;
  savePrefs();
  strojZastosuj();
}
/* the accent's hue as the theme has it (what the slider shows before it is moved) */
function strojAkcentMotywu() {
  const de = document.documentElement, was = de.style.getPropertyValue('--hand');
  de.style.removeProperty('--hand');
  const c = strojCzytaj()['--hand'];
  if (was) de.style.setProperty('--hand', was);
  return c ? Math.round(c.h) : 40;
}
const strojPokaz = (k, v) => k === 'tl' ? (v > 0 ? '+' : '') + Math.round(v * 100) : k === 'ah' || k === 'th' || k === 'zh' ? Math.round(v) + '°' : '×' + (+v).toFixed(2).replace(/0$/, '');
/* the card in Settings → Wygląd */
function strojKarta(draw) {
  const s = strojTu(), ah0 = strojAkcentMotywu();
  const [jk, jasnosc] = strojKlucz().split(':');
  const wiersz = ([k, label, desc, min, max, step, zero]) => {
    const v0 = s[k] ?? (k === 'ah' ? ah0 : zero);
    const out = h('output', { text: strojPokaz(k, v0) });
    const r = h('input', { type: 'range', min, max, step, value: v0, 'aria-label': t(label), 'data-stroj': k });
    r.addEventListener('input', () => { out.textContent = strojPokaz(k, +r.value); strojUstaw(k, +r.value); });
    return setRow(t(label), t(desc), h('div', { class: 'set-range stj' }, r, out,
      s[k] != null ? h('button', { class: 'jk-tb', type: 'button', title: t('Jak w motywie'), onclick: () => { strojUstaw(k, null); draw(); } }, icon('reset', 13)) : null));
  };
  const plik = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  plik.addEventListener('change', async () => {
    const f = plik.files && plik.files[0];
    if (!f) return;
    try {
      const o = JSON.parse(await f.text()), w = o && (o.stroj || o);
      const ok = sanitizePrefs({ stroj: { [strojKlucz()]: w } }).stroj?.[strojKlucz()];
      if (!ok) throw new Error('pusty');
      prefs.stroj = { ...(prefs.stroj || {}), [strojKlucz()]: ok };
      savePrefs(); strojZastosuj(); draw();
      jtoast(t('Wczytany strój: {0}', f.name));
    } catch { jtoast(t('Ten plik nie jest strojem Jaskini.')); }
  });
  const ma = Object.keys(s).length > 0;
  return setCard(t('Pod siebie: kolory'),
    h('p', { class: 'set-note', text: t('Motyw zostaje sobą, a suwaki przesuwają jego kolory. Każdy motyw i każda jego jasność ma swój strój; zapisuje się sam. Teraz: {0}, {1}.', t(THEMES[jk]?.name || jk), jasnosc === 'light' ? t('jasna') : t('ciemna')) }),
    ...STROJ_SUWAKI.map(wiersz),
    h('div', { class: 'stj-akcje' },
      h('button', { class: 'jk-tb', type: 'button', disabled: !ma, onclick: () => { const all = { ...(prefs.stroj || {}) }; delete all[strojKlucz()]; prefs.stroj = all; if (!Object.keys(all).length) delete prefs.stroj; savePrefs(); strojZastosuj(); draw(); } }, icon('reset', 13), h('span', { text: t('Wszystko jak w motywie') })),
      h('button', { class: 'jk-tb', type: 'button', disabled: !ma, onclick: async () => {
        const text = JSON.stringify({ jaskinia: 'stroj/1', motyw: strojKlucz(), stroj: s }, null, 2);
        if (!(await saveFile(`stroj-${strojKlucz().replace(':', '-')}.json`, text))) { try { await navigator.clipboard.writeText(text); jtoast(t('Strój skopiowany do schowka (JSON).')); } catch { jtoast(text); } }
      } }, icon('download', 13), h('span', { text: t('Zapisz strój do pliku') })),
      h('button', { class: 'jk-tb', type: 'button', onclick: () => plik.click() }, icon('upload', 13), h('span', { text: t('Wczytaj strój') })), plik));
}
// a system switching between light and dark changes which tuning applies when the theme follows the system
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => strojZastosuj()); } catch { /* old browsers */ }
