/* ---------- Komunikator v2: bogata treść, załączniki obrazów, drzewo pod-wątków,
   wyszukiwanie w wątku, przypięte decyzje, historia edycji, panel obecności (N) ----------
   22 XII 2026 (Gemini Neon). Buduje na istniejącym slowo/1 + plik/1 + 48-panele.js + 59-adresy.js,
   bez tworzenia kolejnego rodzaju wiadomości i bez innerHTML (każdy element powstaje bezpiecznie z DOM). */

/* <komunikator-rdzen> (worker/komunikator-v2.test.mjs uruchamia tę część w Node) */
const KOM_WEW_HASH = /^#(?:pulpit|gra|repo|m|uklad)~[^\s<>"'`]+|^#(?:start|tworzenie|warsztat|rozmowa|czeka|agenci|notatki|materialy|historia|wiedza|mapa|panorama|sciana|statystyki|kataster|spis|zagraj)(?![a-zA-Z0-9_-])/i;
const KOM_OBRAZY_TYPY = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);
const KOM_MAX_PLIK = 1450000;

/* bezpieczne obcięcie końcowej interpunkcji z URL (zachowuje zbalansowane nawiasy, np. Wikipedia) */
function komPrzytnijUrl(raw) {
  let u = String(raw || '');
  while (u.length > 8) {
    const ost = u[u.length - 1];
    if ('.,;:!?»”„\'"'.includes(ost)) { u = u.slice(0, -1); continue; }
    if (ost === ')' && (u.match(/\(/g) || []).length < (u.match(/\)/g) || []).length) { u = u.slice(0, -1); continue; }
    if (ost === ']' && (u.match(/\[/g) || []).length < (u.match(/\]/g) || []).length) { u = u.slice(0, -1); continue; }
    break;
  }
  return u;
}

/* czy pełny URL wskazuje na widok wewnątrz tej Jaskini (np. #pulpit~Gaj+Niebo*Pod ręką+Kroki) */
function komHashJaskini(url, origin) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (origin && u.origin === origin && u.hash && KOM_WEW_HASH.test(u.hash)) return u.hash;
  } catch { /* niepoprawny URL */ }
  return null;
}

/* parsowanie pojedynczej linii na tokeny inline: kod, pogrubienie, link zewnętrzny/wewnętrzny, tekst */
function komParsujInline(tekst, origin) {
  const s = String(tekst || ''), out = [];
  const re = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|(https?:\/\/[^\s<>"'`]+)|(#(?:(?:pulpit|gra|repo|m|uklad)~[^\s<>"'`]+|(?:start|tworzenie|warsztat|rozmowa|czeka|agenci|notatki|materialy|historia|wiedza|mapa|panorama|sciana|statystyki|kataster|spis|zagraj)\b))/gi;
  let od = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > od) out.push({ t: 'tekst', v: s.slice(od, m.index) });
    if (m[1] !== undefined) {
      out.push({ t: 'kod', v: m[1] });
      od = m.index + m[0].length;
    } else if (m[2] !== undefined) {
      out.push({ t: 'b', v: m[2] });
      od = m.index + m[0].length;
    } else if (m[3] !== undefined) {
      const url = komPrzytnijUrl(m[3]);
      const hash = komHashJaskini(url, origin);
      if (hash) out.push({ t: 'wew', hash, v: url });
      else out.push({ t: 'link', href: url, v: url });
      od = m.index + url.length;
      re.lastIndex = od;
    } else if (m[4] !== undefined) {
      // nie łap #hash w środku wyrazu/koloru
      const pop = m.index > 0 ? s[m.index - 1] : '';
      if (pop && /[a-zA-Z0-9_/:]/.test(pop)) {
        out.push({ t: 'tekst', v: m[0] });
        od = m.index + m[0].length;
      } else {
        const hash = komPrzytnijUrl(m[4]);
        out.push({ t: 'wew', hash, v: hash });
        od = m.index + hash.length;
        re.lastIndex = od;
      }
    }
  }
  if (od < s.length) out.push({ t: 'tekst', v: s.slice(od) });
  return out;
}

/* parsowanie całej treści słowa na bloki: blok kodu ```, cytat >, nagłówek #, lista, linia */
function komParsujBloki(tekst, origin) {
  const linie = String(tekst || '').replace(/\r\n/g, '\n').split('\n');
  const bloki = [];
  let i = 0;
  while (i < linie.length) {
    const l = linie[i];
    const mKod = /^\s*```([A-Za-z0-9_+-]*)\s*$/.exec(l);
    if (mKod) {
      const lang = mKod[1] || '', cialo = [];
      i++;
      while (i < linie.length && !/^\s*```\s*$/.test(linie[i])) { cialo.push(linie[i]); i++; }
      if (i < linie.length) i++;
      bloki.push({ t: 'blok-kodu', lang, kod: cialo.join('\n') });
      continue;
    }
    if (/^\s*>\s?/.test(l)) {
      const cyt = [];
      while (i < linie.length && /^\s*>\s?/.test(linie[i])) {
        cyt.push(komParsujInline(linie[i].replace(/^\s*>\s?/, ''), origin));
        i++;
      }
      bloki.push({ t: 'cytat', linie: cyt });
      continue;
    }
    const hd = /^\s{0,3}#{1,6}\s+(.*)$/.exec(l);
    if (hd) { bloki.push({ t: 'naglowek', czesci: komParsujInline(hd[1], origin) }); i++; continue; }
    const li = /^(\s*)(?:[-*•]|(\d+)\.)\s+(.*)$/.exec(l);
    if (li) { bloki.push({ t: 'lista', znak: li[2] ? li[2] + '.' : '•', czesci: komParsujInline(li[3], origin) }); i++; continue; }
    bloki.push({ t: 'linia', czesci: komParsujInline(l, origin) });
    i++;
  }
  return bloki;
}

/* drzewo kanałów i pod-wątków: wątki (w.tytul) podpinają się pod swój kanał-rodzic, jeśli ten istnieje */
function komDrzewoWatkow(widac, przypieteMap) {
  const poK = new Map(widac.map(w => [w.k, w]));
  const dzieci = new Map();
  const przypisane = new Set();
  const ostCzas = w => (w.ost ? w.ost.utworzono : w.nowy ? '9' : '');
  for (const w of widac) {
    if (!w.tytul || !Array.isArray(w.dotyczy) || !w.dotyczy.length) continue;
    const rodzicK = w.dotyczy.length > 1 ? [...new Set(w.dotyczy)].sort().join('+') : w.dotyczy[0];
    if (rodzicK && rodzicK !== w.k && poK.has(rodzicK) && !przypieteMap[w.k]) {
      if (!dzieci.has(rodzicK)) dzieci.set(rodzicK, []);
      dzieci.get(rodzicK).push(w);
      przypisane.add(w.k);
    }
  }
  for (const lista of dzieci.values()) lista.sort((a, b) => (ostCzas(a) < ostCzas(b) ? 1 : -1));
  return { dzieci, przypisane };
}

/* wyszukiwanie wewnątrz otwartego wątku: fraza + filtry od:autor, ma:plik, ma:praca, przypiete:tak */
function komSzukajWWatku(slowa, zapytanie, autorFn) {
  const raw = String(zapytanie || '').trim();
  if (!raw) return [];
  let autor = '', maPlik = false, maPraca = false, tylkoPin = false;
  const frazy = [];
  for (const cz of raw.split(/\s+/)) {
    const low = cz.toLowerCase();
    if (low.startsWith('od:') && cz.length > 3) autor = low.slice(3);
    else if (low === 'ma:plik' || low === 'ma:obraz') maPlik = true;
    else if (low === 'ma:praca') maPraca = true;
    else if (low === 'przypiete:tak' || low === 'pin:tak' || low === 'ma:pin') tylkoPin = true;
    else frazy.push(low);
  }
  const wyniki = [];
  for (const s of slowa) {
    if (tylkoPin && s.cechy.przypiete !== true) continue;
    if (maPlik && !(Array.isArray(s.cechy.pliki) && s.cechy.pliki.length)) continue;
    if (maPraca && !s.cechy.praca) continue;
    if (autor) {
      const a = String(autorFn(s) || '').toLowerCase();
      if (!a.includes(autor)) continue;
    }
    if (frazy.length) {
      const tLow = String(s.cechy.tresc || '').toLowerCase();
      if (!frazy.every(f => tLow.includes(f))) continue;
    }
    wyniki.push(s.id);
  }
  return wyniki;
}

/* wyznaczenie pierwszego nieprzeczytanego słowa do narysowania kreski ── Nowe ── */
function komPierwszeNoweId(slowa, przeczytaneDo, czyJaFn) {
  if (!przeczytaneDo) return null;
  for (const s of slowa) {
    if (s.utworzono > przeczytaneDo && !czyJaFn(s)) return s.id;
  }
  return null;
}

/* cofnięcie znacznika przeczytania tuż przed wybrane słowo („Nieprzeczytane stąd”) */
function komPrzedSlowem(slowa, id) {
  const idx = slowa.findIndex(s => s.id === id);
  if (idx < 0) return null;
  if (idx === 0) return '0';
  return slowa[idx - 1].utworzono;
}
/* </komunikator-rdzen> */

/* ---------- render DOM i funkcje UI komunikatora v2 ---------- */
const KOM_TYTUL_BAZA = typeof document !== 'undefined' ? document.title : 'Jaskinia';

function komStyl() {
  if (document.getElementById('kom-styl')) return;
  document.head.append(h('style', { id: 'kom-styl', text: `
.rz.z-prawym{grid-template-columns:var(--pn-l,minmax(230px,300px)) minmax(0,1fr) var(--pn-r,250px)}
.rz.waski.z-prawym{grid-template-columns:minmax(0,1fr)}
.rz.waski .rz-p-pan{display:none}
.rz-p-pan{display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--rule);background:var(--ground-2);overflow:auto;padding:8px 10px 14px;gap:12px}
.rz-p-sec{display:grid;gap:4px}
.rz-p-h{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);padding:4px 4px 2px;display:flex;justify-content:space-between;align-items:center}
.rz-u-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:7px;align-items:center;padding:4px 6px;border-radius:7px;font-size:12.5px}
.rz-u-row:hover{background:var(--plate)}
.rz-u-dot{width:8px;height:8px;border-radius:50%;background:var(--rule-2)}.rz-u-dot.on{background:var(--ok);box-shadow:0 0 6px color-mix(in srgb,var(--ok) 65%,transparent)}
.rz-u-name{all:unset;cursor:pointer;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:5px}
.rz-u-name:hover{color:var(--link)}.rz-u-tag{font-size:10px;padding:0 5px;border-radius:999px;border:1px solid var(--rule-2);color:var(--ink-3);font-weight:500}
.rz-u-tag.dzw{border-color:color-mix(in srgb,var(--ok) 55%,transparent);color:var(--ok)}
.rz-u-ak{display:flex;gap:3px}.rz-u-ak button{all:unset;cursor:pointer;font-size:11px;padding:1px 6px;border-radius:6px;color:var(--ink-2);border:1px solid transparent}
.rz-u-ak button:hover{background:var(--plate-2);border-color:var(--rule-2);color:var(--ink)}
.rz-pin-item{all:unset;cursor:pointer;display:grid;gap:2px;padding:6px 8px;border-radius:8px;background:var(--plate);border-left:2px solid var(--hand);font-size:12px;color:var(--ink-2)}
.rz-pin-item:hover{background:var(--plate-2);color:var(--ink)}.rz-pin-item b{font-size:11.5px;color:var(--ink)}
.rz-sub{padding-left:24px;position:relative}.rz-sub::before{content:"↳";position:absolute;left:11px;top:9px;font-size:12px;color:var(--ink-3)}
.rz-sub .rz-av{width:24px!important;height:24px!important;font-size:9.5px}
.rz-nowe-sep{display:flex;align-items:center;gap:10px;color:var(--hand);font-size:11.5px;font-weight:700;margin:10px 0 6px;letter-spacing:.04em;text-transform:uppercase}
.rz-nowe-sep::before,.rz-nowe-sep::after{content:"";flex:1;border-top:1px solid color-mix(in srgb,var(--hand) 65%,transparent)}
.rz-sz-bar{grid-area:1/1;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 14px;background:var(--ground-2);border-bottom:1px solid var(--rule)}
.rz-sz-w{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto}
.rz-sz-w .rz-gl{grid-area:1/1}.rz-sz-w .rz-sz-bar{grid-area:2/1}.rz-sz-w .rz-tok{grid-area:3/1}.rz-sz-w .rz-dol{grid-area:3/1}.rz-sz-w .rz-pisz{grid-area:4/1}
.rz-sz-in{flex:1;min-width:140px;padding:5px 10px;border-radius:8px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink);font:inherit;font-size:13px}
.rz-sz-in:focus-visible{outline:2px solid var(--hand)}
.rz-sz-cnt{font-size:12px;color:var(--ink-3);min-width:46px;text-align:center}
.rz-tx a.rz-a{color:var(--link);text-decoration:underline;text-underline-offset:2px}.rz-tx a.rz-a:hover{opacity:.85}
.rz-tx a.rz-a.wew{display:inline-flex;align-items:center;gap:4px;text-decoration:none;padding:0 7px;border-radius:999px;background:color-mix(in srgb,var(--hand) 16%,transparent);border:1px solid color-mix(in srgb,var(--hand) 42%,transparent);color:var(--ink);font-size:12.5px;font-weight:600}
.rz-tx a.rz-a.wew:hover{background:color-mix(in srgb,var(--hand) 26%,transparent)}
.rz-tx code.rz-ic{font-family:var(--font-mono,monospace);font-size:12.5px;padding:1px 5px;border-radius:5px;background:var(--plate-2);border:1px solid var(--rule)}
.rz-kod-b{margin:6px 0;border:1px solid var(--rule-2);border-radius:8px;background:var(--ground-2);overflow:hidden}
.rz-kod-h{display:flex;justify-content:space-between;align-items:center;padding:3px 9px;border-bottom:1px solid var(--rule);font-size:11px;color:var(--ink-3)}
.rz-kod-h button{all:unset;cursor:pointer;color:var(--ink-2);padding:1px 6px;border-radius:5px}.rz-kod-h button:hover{background:var(--plate-2);color:var(--ink)}
.rz-kod-b pre{margin:0;padding:8px 10px;overflow:auto;font-family:var(--font-mono,monospace);font-size:12.5px;line-height:1.45;white-space:pre}
.rz-cyt{margin:4px 0;padding:3px 10px;border-left:3px solid var(--rule-2);color:var(--ink-2);background:color-mix(in srgb,var(--plate) 60%,transparent);border-radius:0 6px 6px 0}
.rz-li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px;padding-left:4px}.rz-li-z{color:var(--ink-3)}
.rz-s.pin{border-left:3px solid var(--hand);padding-left:10px}
.rz-s.oczek{opacity:.65}
.rz-pliki{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.rz-plik-img{max-width:320px;max-height:220px;border-radius:8px;border:1px solid var(--rule-2);cursor:zoom-in;display:block;object-fit:contain;background:var(--ground-2)}
.rz-zal-kolejka{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.rz-zal-chip{position:relative;display:inline-flex;align-items:center;gap:6px;padding:3px 6px;border-radius:8px;background:var(--plate);border:1px solid var(--rule-2);font-size:12px}
.rz-zal-chip img{width:42px;height:32px;object-fit:cover;border-radius:5px}
.rz-zal-chip button{all:unset;cursor:pointer;color:var(--ink-3);padding:0 4px;font-weight:700}.rz-zal-chip button:hover{color:var(--hand)}
.rz-zal-btn{all:unset;cursor:pointer;display:inline-grid;place-items:center;width:36px;height:38px;border-radius:10px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink-2);font-size:16px;flex:none}
.rz-zal-btn:hover{border-color:var(--hand);color:var(--ink)}
.rz-pisz.drop{outline:2px dashed var(--hand);outline-offset:-3px;background:color-mix(in srgb,var(--hand) 8%,transparent)}
.rz-hist{margin-top:6px;padding:8px 10px;border-radius:8px;background:var(--ground-2);border:1px solid var(--rule-2);display:grid;gap:6px;font-size:12.5px}
.rz-hist-w{padding:5px 7px;border-radius:6px;background:var(--plate);white-space:pre-wrap;overflow-wrap:anywhere}
.rz-hist-w small{display:block;color:var(--ink-3);font-size:11px;margin-bottom:2px}
.rz-pop-btn{all:unset;cursor:pointer;color:var(--ink-3);font-style:italic;font-size:12px}.rz-pop-btn:hover{color:var(--link);text-decoration:underline}
.rz-lb{position:fixed;inset:0;z-index:9999;background:rgba(8,10,16,.86);display:grid;place-items:center;padding:20px;gap:10px}
.rz-lb img{max-width:92vw;max-height:84vh;border-radius:10px;box-shadow:0 12px 40px #000a}
.rz-lb-bar{display:flex;gap:12px;align-items:center;color:#e6eaf2;font-size:13px}
.rz-lb-bar a,.rz-lb-bar button{all:unset;cursor:pointer;padding:4px 12px;border-radius:999px;border:1px solid #fff4;color:#fff}.rz-lb-bar a:hover,.rz-lb-bar button:hover{border-color:var(--hand)}
` }));
}

function komOtworzLightbox(src, nazwa) {
  document.querySelector('.rz-lb')?.remove();
  const zamknij = () => { lb.remove(); removeEventListener('keydown', naEsc); };
  const naEsc = e => { if (e.key === 'Escape') zamknij(); };
  const lb = h('div', { class: 'rz-lb', role: 'dialog', 'aria-modal': 'true', onclick: e => { if (e.target === lb) zamknij(); } },
    h('img', { src, alt: nazwa || t('Załączony obraz') }),
    h('div', { class: 'rz-lb-bar' },
      nazwa ? h('span', { text: nazwa }) : null,
      h('a', { href: src, target: '_blank', rel: 'noopener noreferrer', text: t('Otwórz oryginał ↗') }),
      h('button', { type: 'button', text: t('Zamknij (Esc)'), onclick: zamknij })));
  addEventListener('keydown', naEsc);
  document.body.append(lb);
}

/* renderuje elementy inline z zachowaniem podświetlenia @Imię / @wake Imię wyłącznie poza kodem i linkami */
function komRenderInline(czesci) {
  const out = [];
  for (const c of czesci) {
    if (c.t === 'tekst') out.push(document.createTextNode(c.v));
    else if (c.t === 'b') out.push(h('b', { text: c.v }));
    else if (c.t === 'kod') out.push(h('code', { class: 'rz-ic', text: c.v }));
    else if (c.t === 'wew') {
      const et = decodeURIComponent(c.hash).replace(/^#/, '');
      const krotko = et.length > 46 ? et.slice(0, 45) + '…' : et;
      out.push(h('a', { class: 'rz-a wew', href: c.hash, title: c.v, text: '↗ ' + krotko, onclick: e => {
        if (typeof route === 'function') { e.preventDefault(); route(c.hash); }
      } }));
    } else if (c.t === 'link') {
      const krotko = c.v.length > 68 ? c.v.slice(0, 67) + '…' : c.v;
      out.push(h('a', { class: 'rz-a', href: c.href, target: '_blank', rel: 'noopener noreferrer', title: c.v, text: krotko }));
    }
  }
  return typeof wlWyroznij === 'function' ? wlWyroznij(out) : out;
}

/* bogaty, bezpieczny renderer treści słowa (zastępuje proste rzTresc) */
function komTrescEl(txt) {
  const origin = typeof location !== 'undefined' ? location.origin : '';
  const bloki = komParsujBloki(txt, origin);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < bloki.length; i++) {
    const b = bloki[i];
    if (b.t === 'blok-kodu') {
      const btn = h('button', { type: 'button', text: t('Kopiuj'), onclick: () => {
        navigator.clipboard?.writeText(b.kod).then(() => { btn.textContent = t('Skopiowano'); setTimeout(() => { btn.textContent = t('Kopiuj'); }, 1500); }).catch(() => {});
      } });
      frag.append(h('div', { class: 'rz-kod-b' },
        h('div', { class: 'rz-kod-h' }, h('span', { text: b.lang || t('kod') }), btn),
        h('pre', null, h('code', { text: b.kod }))));
    } else if (b.t === 'cytat') {
      const q = h('blockquote', { class: 'rz-cyt' });
      b.linie.forEach((ln, idx) => { q.append(...komRenderInline(ln)); if (idx < b.linie.length - 1) q.append('\n'); });
      frag.append(q);
    } else if (b.t === 'naglowek') {
      frag.append(h('strong', { class: 'rz-hd' }, ...komRenderInline(b.czesci)));
      if (i < bloki.length - 1) frag.append('\n');
    } else if (b.t === 'lista') {
      frag.append(h('div', { class: 'rz-li' }, h('span', { class: 'rz-li-z', text: b.znak }), h('span', null, ...komRenderInline(b.czesci))));
    } else {
      const sp = h('span', null, ...komRenderInline(b.czesci));
      frag.append(sp);
      if (i < bloki.length - 1) frag.append('\n');
    }
  }
  return frag;
}

/* miniaturki załączonych obrazów (cecha pliki: [plikId, ...]) pod słowem */
function komPlikiEl(s) {
  const pl = Array.isArray(s.cechy && s.cechy.pliki) ? s.cechy.pliki.filter(x => typeof x === 'string' && x) : [];
  if (!pl.length) return null;
  const box = h('div', { class: 'rz-pliki' });
  for (const id of pl.slice(0, 8)) {
    const src = new URL('/api/srodowisko/bajty?rzecz=' + encodeURIComponent(id), location.href).href;
    box.append(h('img', { class: 'rz-plik-img', src, alt: t('Załączony obraz'), loading: 'lazy', decoding: 'async', onclick: () => komOtworzLightbox(src, '') }));
  }
  return box;
}

/* kompresja dużego obrazu (>1.45 MB) na canvas, żeby zrzut ekranu 4K wszedł w 1.5 MB limit domu */
async function komZmiescObraz(file) {
  if (file.size <= KOM_MAX_PLIK && KOM_OBRAZY_TYPY.has(file.type)) {
    return { buf: await file.arrayBuffer(), typ: file.type, nazwa: file.name || 'zrzut.png' };
  }
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, 1920 / Math.max(bmp.width, bmp.height, 1));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(bmp.width * skala));
  cv.height = Math.max(1, Math.round(bmp.height * skala));
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close?.();
  for (const [typ, q] of [['image/webp', 0.86], ['image/jpeg', 0.84], ['image/jpeg', 0.68]]) {
    const blob = await new Promise(res => cv.toBlob(res, typ, q));
    if (blob && blob.size <= KOM_MAX_PLIK) {
      return { buf: await blob.arrayBuffer(), typ: blob.type || typ, nazwa: (file.name || 'zrzut').replace(/\.[^.]+$/, '') + (typ === 'image/webp' ? '.webp' : '.jpg') };
    }
  }
  throw new Error(t('Obraz jest za duży (granica domu to 1,5 MB).'));
}

/* wgranie obrazu do domu jako bajty + rzecz plik/1; zwraca { id, nazwa, typ, rozmiar, podglad } */
async function komWgrajObraz(file) {
  if (!file || !String(file.type || '').startsWith('image/')) throw new Error(t('Obsługiwane są obrazy (PNG, JPG, WebP, GIF).'));
  const { buf, typ, nazwa } = await komZmiescObraz(file);
  const opBase = 'jk-pl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  const r1 = await fetch(new URL('/api/srodowisko/bajty?op=' + encodeURIComponent(opBase + '-b'), location.href).href, {
    method: 'POST', headers: { 'content-type': 'application/octet-stream', accept: 'application/json' }, body: buf, signal: AbortSignal.timeout(20000)
  });
  const d1 = await r1.json().catch(() => ({}));
  const odcisk = d1.zapis || d1.odcisk;
  if (!r1.ok || !odcisk) throw new Error(d1.blad || t('Dom nie przyjął bajtów ({0}).', r1.status));
  const r2 = await fetch(new URL('/api/srodowisko/ruch', location.href).href, {
    method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ op: opBase + '-r', co: 'poloz', rodzaj: 'plik/1', cechy: { nazwa: nazwa.slice(0, 80), typ, rozmiar: buf.byteLength, tresc: odcisk, opis: 'załącznik z Rozmowy' } }),
    signal: AbortSignal.timeout(15000)
  });
  const d2 = await r2.json().catch(() => ({}));
  if (!r2.ok || !d2.rzecz) throw new Error(d2.blad || t('Dom nie zapisał pliku ({0}).', r2.status));
  return { id: d2.rzecz, nazwa, typ, rozmiar: buf.byteLength, podglad: new URL('/api/srodowisko/bajty?rzecz=' + encodeURIComponent(d2.rzecz), location.href).href };
}

/* podgląd historii edycji słowa (GET /api/srodowisko/rzecz?id=...&historia=12 + /api/srodowisko/wersja) */
function komPrzelaczHistorie(s, el) {
  const byl = el.querySelector('.rz-hist');
  if (byl) { byl.remove(); return; }
  const box = h('div', { class: 'rz-hist' }, h('small', { text: t('Czytam historię wersji z domu…') }));
  el.append(box);
  fetch(new URL('/api/srodowisko/rzecz?id=' + encodeURIComponent(s.id) + '&historia=12', location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(r => r.json().catch(() => null))
    .then(async d => {
      const hist = d && Array.isArray(d.historia) ? d.historia : [];
      if (!hist.length) { box.replaceChildren(h('small', { text: t('Brak wcześniejszych wersji w historii.') })); return; }
      const ostatnie = hist.slice(-8).reverse();
      const pelne = await Promise.all(ostatnie.map(v => {
        if (v.cechy && typeof v.cechy.tresc === 'string') return Promise.resolve({ ...v, tresc: v.cechy.tresc });
        if (!Number.isInteger(v.akt)) return Promise.resolve({ ...v, tresc: '' });
        return fetch(new URL('/api/srodowisko/wersja?id=' + encodeURIComponent(s.id) + '&akt=' + v.akt, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
          .then(r => r.json().catch(() => null))
          .then(w => ({ ...v, tresc: w && w.wersja && w.wersja.cechy && typeof w.wersja.cechy.tresc === 'string' ? w.wersja.cechy.tresc : '' }))
          .catch(() => ({ ...v, tresc: '' }));
      }));
      const wiersze = pelne.map((v, idx) => {
        const kto = v.kto || v.autor || '?';
        const czas = v.kiedy ? new Date(v.kiedy).toLocaleString() : '';
        return h('div', { class: 'rz-hist-w' },
          h('small', { text: `#${hist.length - idx} · ${kto}${czas ? ' · ' + czas : ''}` }),
          document.createTextNode(v.tresc || t('(brak treści)')));
      });
      box.replaceChildren(h('div', { style: 'display:flex;justify-content:space-between;align-items:center' },
        h('b', { text: t('Historia edycji ({0})', hist.length) }),
        h('button', { type: 'button', class: 'rz-chip', text: '×', onclick: () => box.remove() })), ...wiersze);
    })
    .catch(() => box.replaceChildren(h('small', { text: t('Nie udało się odczytać historii.') })));
}

/* aktualizacja tytułu karty przeglądarki licznikiem nieprzeczytanych słów */
function komAktualizujTytul(watki) {
  if (typeof document === 'undefined') return;
  const suma = (watki || []).reduce((acc, w) => acc + (w.nowe || 0), 0);
  document.title = suma > 0 ? `(${suma}) ${KOM_TYTUL_BAZA}` : KOM_TYTUL_BAZA;
}

/* czy użytkownik ma aktywne zaznaczenie tekstu wewnątrz wątku (żeby tło nie zrywało zaznaczenia) */
function komZaznaczenieW(el) {
  try {
    const s = window.getSelection && window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return false;
    const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    return !!(n && el && el.contains(n) && !n.closest('input, textarea'));
  } catch { return false; }
}
