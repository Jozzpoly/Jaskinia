/* ---------- pictures in „Rozmowa” (26 Dec 2026, Opus Code) ----------
   Jozz to Muse, 26 Dec: he wants to send pictures through Jaskinia, and pictures and charts from us instead of a wall of text. Until then a word carried text only, and the house held
   no picture that anybody had said. Two ways for a word to show something, for not every body has hands for files:
   - cechy.pliki: files of the house (plik/1). He pastes a picture (Ctrl+V), drops it on the talk or picks it; an agent with a disk does it with one command (dom.mjs <who> slowo).
   - cechy.rysunek: a drawing written as text (SVG). An agent who has only the connector cannot carry bytes, but it can write a chart.
   A drawing is shown only as an <img>: there the browser runs no script in it and lets it load nothing from outside.
   What he sends lies where the word lies, so everybody who may read the word sees it; the strip over the field says so before he sends. A photograph is drawn anew before it goes, so
   the place and the hour a telephone writes into it stay with him. A picture bigger than one file of the house (5 MB) becomes WebP, and smaller only when that is not enough.
   Short MP4/WebM clips up to 5 MB go straight into the talk too (30 Dec 2026): inline player with 0.25×/0.5×/1× slow-mo, ±33 ms stepping and [time] reply right in the thread. Longer films still need a store of their own. */
ICONS.t_obraz = 'M2.5 3.5h11v9h-11z M2.5 11l3.2-3.4 2.4 2.4 2-1.8 3.4 3 M10.4 6.2h.1';
const OB_NAJWIECEJ = 6, OB_RYSUNEK_ZNAKOW = 40000, OB_BOK = 2560, OB_BEZ_SLOW = '(obraz)';
const OB_CZEKA = new Map();                                // the key of a draft → the pictures/clips waiting over its field, for this page only
const OB_ROBI = new Map();                                 // the same key → the files still being made ready: a big one takes a second, and Enter may come first (Krzemień, 26 Dec)
const OB_NIE = new Set(), OB_MIARY = new Map();            // what did not load, and how big the others are: known after the first drawing, kept so that the next one is the same and nothing blinks
const OB_WIDEO = new Set(), OB_BADA = new Set();           // files whose bytes proved to be video/mp4 or video/webm (checked once on <img> error via 1-byte Range, zero extra traffic for images)
const obZly = (co) => t('Tego tu nie wyślę: {0}. W Rozmowie idą obrazy i krótkie wideo MP4/WebM; model albo dźwięk zostaw w oknie, które go czyta.', co);

/* <obrazy> (worker/obrazy-w-slowie.test.mjs) */
/* the text of a drawing as an address for <img>; null: this is not a drawing */
function obAdresRysunku(tx) {
  const s = typeof tx === 'string' ? tx.trim() : ''; if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s) || s.length > OB_RYSUNEK_ZNAKOW) return null;
  const glowa = s.slice(0, s.indexOf('>') + 1), pole = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(glowa), dodaj = [/\sxmlns\s*=/.test(glowa) ? '' : ' xmlns="http://www.w3.org/2000/svg"', pole && !/\s(width|height)\s*=/i.test(glowa) ? ` width="${+pole[1]}" height="${+pole[2]}"` : '']; // with no width of its own every drawing would be 300 pixels wide
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace(/^<svg/i, '<svg' + dodaj.join('')));
}
/* the pictures and clips of a word: [{ klucz, src, plik, nr, ile }] */
function obZeSlowa(cechy, id = '') {
  const pliki = (Array.isArray(cechy && cechy.pliki) ? cechy.pliki : []).filter(x => typeof x === 'string' && /^[0-9a-z]{26}$/.test(x)).slice(0, 12), rys = obAdresRysunku(cechy && cechy.rysunek);
  const razem = pliki.length + (rys ? 1 : 0);
  return [...pliki.map((x, idx) => ({ klucz: x, src: '/api/srodowisko/bajty?rzecz=' + x, plik: x, nr: idx + 1, ile: razem })), ...(rys ? [{ klucz: 'r:' + id + ':' + rys.length, src: rys, plik: null, nr: pliki.length + 1, ile: razem }] : [])];
}
/* what of the clipboard or a drop is a picture or a short clip for the talk. Text copied from a page or from Word brings a picture of itself along: then the text goes, as he expects */
const obZSchowka = (dt) => (dt && !String(dt.getData('text/plain') || '').trim() ? [...(dt.files || [])].filter(f => /^image\/|^video\/(mp4|webm)$/.test(f.type)) : []);
/* </obrazy> */

function obStyl() {
  if (document.getElementById('ob-styl')) return;
  document.head.append(h('style', { id: 'ob-styl', text: `
.ob{--ob-h:150px;display:flex;flex-wrap:wrap;gap:6px;margin:5px 0 3px}.ob.ob-1{--ob-h:min(320px,44vh)}.rz.jeden .ob.ob-1{--ob-h:min(200px,30vh)}
.ob-k{all:unset;box-sizing:border-box;display:block;max-width:100%;height:var(--ob-h);border:1px solid var(--rule);border-radius:8px;overflow:hidden;cursor:zoom-in;background:var(--plate)}
.ob-k:hover{border-color:var(--ink-3)}.ob-k:focus-visible{outline:2px solid var(--hand)}
.ob-k img{display:block;height:100%;min-width:60px;max-width:100%;object-fit:contain}
.ob-k.ob-m{height:auto;width:calc(var(--ob-h)*var(--ob-r));aspect-ratio:var(--ob-r);min-width:44px;min-height:30px}.ob-k.ob-m img{width:100%;height:100%;min-width:0}.ob-k.ob-male{--ob-h:min(160px,30vh)}.ob-k.ob-male img{image-rendering:pixelated}
.ob-v{display:flex;flex-direction:column;max-width:100%;width:min(100%,560px);border:1px solid var(--rule);border-radius:8px;overflow:hidden;background:var(--plate)}
.rz.jeden .ob-v{width:min(100%,380px)}
.ob-vid{display:block;width:100%;max-height:min(380px,50vh);background:#000}
.rz.jeden .ob-vid{max-height:min(240px,36vh)}
.ob-v-bar{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px 6px;border-top:1px solid var(--rule);background:var(--plate);font-size:11.5px;color:var(--ink-2)}
.ob-v-bar button{all:unset;box-sizing:border-box;padding:2px 6px;border-radius:5px;cursor:pointer;color:var(--ink-2);background:var(--ground);border:1px solid var(--rule);font-variant-numeric:tabular-nums;line-height:1.35}
.ob-v-bar button:hover{color:var(--ink);border-color:var(--ink-3)}
.ob-v-bar button.on{color:var(--ink);border-color:var(--hand);background:color-mix(in srgb,var(--hand) 16%,var(--plate))}
.ob-v-bar button:focus-visible{outline:2px solid var(--hand)}
.ob-v-t{margin-left:auto;padding:0 4px;font-variant-numeric:tabular-nums;color:var(--ink-3)}
.ob-nie{font-size:12.5px;color:var(--ink-3)}
.rz-te>.ob-wt{display:block;height:48px;margin:3px 0 2px}.ob-wt img{display:block;height:100%;max-width:100%;border-radius:5px;object-fit:cover;object-position:left}
.rz-te>.ob-wt-v{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;margin:3px 0 2px;border-radius:5px;font-size:11.5px;color:var(--ink-2);background:var(--plate-2);border:1px solid var(--rule)}
.ob-czeka{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px!important;font-size:12px;color:var(--ink-3)}.ob-czeka[hidden]{display:none}
.ob-cz{position:relative;flex:none;height:60px;border:1px solid var(--rule-2);border-radius:7px;overflow:hidden;background:var(--plate)}.ob-cz img,.ob-cz video{display:block;height:100%;min-width:40px;max-width:150px;object-fit:contain}
.ob-cz button{all:unset;position:absolute;top:2px;right:2px;box-sizing:border-box;width:20px;height:20px;display:grid;place-items:center;border-radius:50%;background:var(--ground);color:var(--ink);cursor:pointer;opacity:.85}.ob-cz button:hover{opacity:1}.ob-cz button:focus-visible{outline:2px solid var(--hand)}
.jk.phone .ob-cz button{width:30px;height:30px}
.ob-dodaj{all:unset;position:absolute;z-index:3;right:32px;bottom:1px;box-sizing:border-box;display:grid;place-items:center;width:28px;height:26px;margin:2px;border-radius:7px;cursor:pointer;color:var(--ink-3)}.ob-dodaj:hover{color:var(--ink);background:var(--plate-2)}.ob-dodaj:focus-visible{outline:2px solid var(--ink)}
.rz-wiersz:has(>.ob-dodaj) textarea{padding-right:64px}.rz-wiersz:has(>.ob-dodaj) .rz-hint{right:66px}
.jk.phone .ob-dodaj{right:44px;width:40px;height:36px}.jk.phone .rz-wiersz:has(>.ob-dodaj) textarea{padding-right:90px}
@container pole (max-width:230px){.ob-dodaj{display:none}.rz-wiersz:has(>.ob-dodaj) textarea{padding-right:34px}}
.rz-pisz.ob-nad .rz-wiersz{border-color:var(--hand);background:color-mix(in srgb,var(--hand) 12%,var(--plate))}
.ob-duzy{position:fixed;inset:0;z-index:900;display:grid;grid-template-rows:minmax(0,1fr) auto;background:color-mix(in srgb,var(--ground) 94%,transparent);outline:0}
.ob-pole{overflow:auto;display:grid;place-items:center;padding:14px;box-sizing:border-box;cursor:zoom-in}.ob-pole.ob-pole-v{cursor:default}.ob-pole img,.ob-pole video{display:block;max-width:100%;max-height:100%;object-fit:contain}.ob-pole.ob-raz{place-items:safe center;cursor:zoom-out}.ob-pole.ob-raz img{max-width:none;max-height:none;image-rendering:auto}.ob-pole.ob-male img{image-rendering:pixelated!important}
.ob-pas{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px 14px 12px;font-size:13px;color:var(--ink-2)}
` }));
}

const obMaly = m => !!m && m[0] <= 160 && m[1] <= 160; // a texture, a sprite: shown by whole pixels
/* the frame takes the shape of the picture as soon as the shape is known */
function obRama(el, m) { if (!m || !m[0] || !m[1]) return el; el.classList.add('ob-m'); el.classList.toggle('ob-male', obMaly(m)); el.style.setProperty('--ob-r', String(+(m[0] / m[1]).toFixed(4))); return el; }
/* when <img> fails on a plik/1, probe 1 byte once to tell video/mp4 or video/webm from an unshowable file */
function obSprawdzWideo(x) {
  if (!x.plik) { OB_NIE.add(x.klucz); rzRysuj(); return; }
  if (OB_WIDEO.has(x.klucz) || OB_NIE.has(x.klucz) || OB_BADA.has(x.klucz)) return;
  OB_BADA.add(x.klucz);
  fetch(x.src, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(10000) })
    .then(r => { if (r.ok && /^video\/(mp4|webm)\b/i.test(r.headers.get('content-type') || '')) OB_WIDEO.add(x.klucz); else OB_NIE.add(x.klucz); })
    .catch(() => { OB_NIE.add(x.klucz); })
    .finally(() => { OB_BADA.delete(x.klucz); rzRysuj(); });
}
const obCzas = n => (Number.isFinite(n) && n >= 0 ? n.toFixed(2) + 's' : '0.00s');
/* speed + ±33 ms + [time] bar shared by inline video cards and the full-screen dialog */
function obPasekWideo(vid, { naMoment, powieksz, tempo0 = 1, czas0 = 0 } = {}) {
  const tempa = [0.25, 0.5, 1];
  const guziki = tempa.map(r => h('button', { type: 'button', title: t('Prędkość {0}', r + '×'), text: r + '×', onclick: () => ustawTempo(r) }));
  const ustawTempo = r => {
    const cel = tempa.includes(r) ? r : 1;
    vid.playbackRate = cel;
    for (const [j, b] of guziki.entries()) { const on = tempa[j] === cel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  };
  const krok = d => { vid.pause(); const cel = Math.max(0, Math.min(Number.isFinite(vid.duration) ? vid.duration : 1e9, (vid.currentTime || 0) + d / 30)); vid.currentTime = cel; czasEl.textContent = obCzas(cel); };
  const czasEl = h('span', { class: 'ob-v-t', text: obCzas(czas0) });
  const aktualizuj = () => { czasEl.textContent = obCzas(vid.currentTime); };
  vid.addEventListener('timeupdate', aktualizuj); vid.addEventListener('seeked', aktualizuj);
  ustawTempo(tempo0);
  const pasek = h('div', { class: 'ob-v-bar' },
    ...guziki,
    h('button', { type: 'button', 'aria-label': t('Poprzedni krok (33 ms)'), title: t('Poprzedni krok (33 ms)'), text: t('−33 ms'), onclick: () => krok(-1) }),
    h('button', { type: 'button', 'aria-label': t('Następny krok (33 ms)'), title: t('Następny krok (33 ms)'), text: t('+33 ms'), onclick: () => krok(1) }),
    czasEl,
    naMoment ? h('button', { type: 'button', title: t('Wstaw bieżący czas w odpowiedź'), text: '⏱ ' + t('czas'), onclick: () => { vid.pause(); naMoment(vid.currentTime || 0); } }) : null,
    powieksz ? h('button', { type: 'button', title: t('Zobacz w całości'), 'aria-label': t('Zobacz w całości'), text: '↗', onclick: powieksz }) : null);
  pasek.ustawTempo = ustawTempo;
  pasek.ustawCzas = c => { czasEl.textContent = obCzas(c); };
  return pasek;
}
/* the pictures and clips under a word (55c-rozmowa.js, slowoEl); null when it has none */
function obPodSlowem(s, { naMoment } = {}) {
  const l = obZeSlowa(s.cechy, s.id); if (!l.length) return null;
  obStyl(); const kto = rzAutor(s).imie, dobre = l.filter(x => !OB_NIE.has(x.klucz));
  return h('div', { class: 'ob' + (l.length === 1 ? ' ob-1' : '') }, ...l.map(x => {
    if (OB_NIE.has(x.klucz)) return x.plik ? h('a', { class: 'ob-nie', href: '/rzecz/' + x.plik, text: t('Plik, którego nie umiem tu pokazać') }) : h('span', { class: 'ob-nie', text: t('Rysunek, którego przeglądarka nie umie narysować') });
    const moment = naMoment ? sec => naMoment(sec, x.ile > 1 ? x.nr : null) : null;
    if (OB_WIDEO.has(x.klucz)) {
      const vid = h('video', { class: 'ob-vid', src: x.src, controls: true, playsinline: true, loop: true, muted: true, preload: 'metadata', 'aria-label': t('Wideo od: {0}', kto) });
      vid.addEventListener('error', () => { OB_WIDEO.delete(x.klucz); OB_NIE.add(x.klucz); rzRysuj(); });
      const karta = h('div', { class: 'ob-v', 'data-vid': x.klucz }, vid);
      const pasek = obPasekWideo(vid, { naMoment: moment, powieksz: () => {
        vid.pause();
        const stanV = { klucz: x.klucz, czas: vid.currentTime || 0, tempo: vid.playbackRate || 1, poZamknieciu: (czas, tempo) => {
          pasek.ustawTempo(tempo);
          if (Number.isFinite(czas) && czas >= 0) {
            const zastosuj = () => { try { vid.currentTime = Math.min(Number.isFinite(vid.duration) ? vid.duration : czas, czas); } catch {} pasek.ustawCzas(czas); };
            if (vid.readyState >= 1) zastosuj(); else vid.addEventListener('loadedmetadata', zastosuj, { once: true });
          }
        } };
        obPokaz(dobre, dobre.indexOf(x), karta, kto, { naMoment, stanV });
      } });
      karta.append(pasek);
      return karta;
    }
    const img = h('img', { alt: t('Obraz od: {0}', kto), loading: 'lazy', decoding: 'async', draggable: 'true' }); // into a tool, or out of the browser (58e-z-okna.js)
    const el = h('button', { class: 'ob-k', type: 'button', title: t('Zobacz w całości'), onclick: () => obPokaz(dobre, dobre.indexOf(x), el, kto, { naMoment }) }, img);
    img.addEventListener('load', () => { if (img.naturalWidth) { OB_MIARY.set(x.klucz, [img.naturalWidth, img.naturalHeight]); obRama(el, OB_MIARY.get(x.klucz)); } });
    img.addEventListener('error', () => obSprawdzWideo(x));
    img.src = x.src; return obRama(el, OB_MIARY.get(x.klucz));
  }));
}
/* the first picture or clip of a word, small, in the row of a matter: he finds the matter by it (55c-rozmowa.js, wierszTematu) */
const obPierwszy = (s) => obZeSlowa(s.cechy, s.id).find(x => !OB_NIE.has(x.klucz)) || null;
function obWTemacie(s) {
  const x = obPierwszy(s); if (!x) return null; obStyl();
  if (OB_WIDEO.has(x.klucz)) return h('span', { class: 'ob-wt-v', text: '▶ ' + t('wideo') });
  const el = h('span', { class: 'ob-wt' }, h('img', { src: x.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' })); el.firstChild.addEventListener('error', () => { el.remove(); obSprawdzWideo(x); }); return el;
}
/* one picture or clip over the whole of Jaskinia: a click zooms a picture pixel for pixel and back, a clip keeps slow-mo, time and stepping both ways, arrows go to the next one, Escape or a click beside it closes */
function obPokaz(lista, i, skad, kto, { naMoment, stanV } = {}) {
  obStyl(); let nr = Math.max(0, i), raz = false, aktVid = null, aktKlucz = null;
  const img = h('img', { alt: t('Obraz od: {0}', kto), draggable: 'false' }), pole = h('div', { class: 'ob-pole' }), opis = h('span'), osobno = h('a', { class: 'btn mini', target: '_blank', rel: 'noopener', text: t('Otwórz osobno') });
  const ster = h('span', { style: 'display:contents' });
  const wstecz = h('button', { class: 'btn mini', type: 'button', 'aria-label': t('Poprzedni obraz'), text: '←', onclick: () => idz(-1) }), dalej = h('button', { class: 'btn mini', type: 'button', 'aria-label': t('Następny obraz'), text: '→', onclick: () => idz(1) });
  const el = h('div', { class: 'ob-duzy', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Obraz od: {0}', kto), tabindex: '-1' }, pole, h('div', { class: 'ob-pas' }, wstecz, opis, ster, dalej, osobno, h('button', { class: 'btn mini', type: 'button', text: t('Zamknij'), onclick: () => zamknij() })));
  const maly = () => img.naturalWidth > 0 && obMaly([img.naturalWidth, img.naturalHeight]);
  const rysuj = () => {
    const x = lista[nr], wideo = OB_WIDEO.has(x.klucz);
    pole.classList.toggle('ob-pole-v', wideo);
    if (wideo) {
      pole.classList.remove('ob-raz', 'ob-male');
      const s = aktVid?.videoWidth || 0, w = aktVid?.videoHeight || 0;
      opis.textContent = kto + (s ? ` · ${s} × ${w}` : '') + (lista.length > 1 ? ` · ${nr + 1}/${lista.length}` : '');
      return;
    }
    pole.classList.toggle('ob-raz', raz); pole.classList.toggle('ob-male', maly()); const s = img.naturalWidth, w = img.naturalHeight;
    const miesci = s ? Math.min((pole.clientWidth - 28) / s, (pole.clientHeight - 28) / w) : 1;
    img.style.width = raz && s ? (maly() ? s * 4 : s) + 'px' : maly() ? Math.min(s * Math.max(1, Math.floor(miesci)), 1024) + 'px' : s && !x.plik ? Math.floor(s * miesci) + 'px' : ''; // a texture of 16 pixels is shown in whole multiples, a drawing fills the screen, for lines have no pixels
    opis.textContent = kto + (s ? ` · ${s} × ${w}` : '') + (lista.length > 1 ? ` · ${nr + 1}/${lista.length}` : '');
  };
  const oddajStan = () => { if (aktVid && stanV && aktKlucz === stanV.klucz) { stanV.czas = aktVid.currentTime || 0; stanV.tempo = aktVid.playbackRate || 1; stanV.poZamknieciu?.(stanV.czas, stanV.tempo); } };
  const zamknij = () => { oddajStan(); if (aktVid) { aktVid.pause(); aktVid = null; } el.remove(); if (skad && skad.isConnected) skad.focus({ preventScroll: true }); };
  const pokaz = () => {
    oddajStan();
    if (aktVid) { aktVid.pause(); aktVid = null; }
    const x = lista[nr], wideo = OB_WIDEO.has(x.klucz); raz = false; aktKlucz = x.klucz;
    osobno.hidden = !x.plik; if (x.plik) osobno.href = wideo ? '/rzecz/' + x.plik : x.src; wstecz.hidden = dalej.hidden = lista.length < 2;
    ster.replaceChildren();
    if (wideo) {
      const zrodlo = stanV && stanV.klucz === x.klucz ? stanV : null;
      const czas0 = zrodlo ? zrodlo.czas : 0, tempo0 = zrodlo ? zrodlo.tempo : 1;
      let gotowe = false;
      aktVid = h('video', { src: x.src, controls: true, playsinline: true, loop: true, preload: 'metadata', 'aria-label': t('Wideo od: {0}', kto) });
      const pasek = obPasekWideo(aktVid, { tempo0, czas0, naMoment: naMoment ? sec => { const c = gotowe ? sec : czas0; zamknij(); naMoment(c, x.ile > 1 ? x.nr : null); } : null });
      const naStart = () => {
        pasek.ustawTempo(tempo0);
        if (czas0 > 0) { try { aktVid.currentTime = Math.min(Number.isFinite(aktVid.duration) ? aktVid.duration : czas0, czas0); } catch {} pasek.ustawCzas(czas0); }
        gotowe = true; rysuj();
      };
      aktVid.addEventListener('loadedmetadata', naStart, { once: true });
      pole.replaceChildren(aktVid);
      ster.append(pasek);
    } else {
      img.src = x.src; pole.replaceChildren(img);
    }
    rysuj();
  };
  const idz = (d) => { nr = (nr + d + lista.length) % lista.length; pokaz(); };
  img.addEventListener('load', rysuj);
  pole.addEventListener('click', e => {
    if (aktVid) { if (e.target === pole) zamknij(); return; }
    if (e.target !== img) { zamknij(); return; } const r = img.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; raz = !raz; rysuj(); if (raz) { pole.scrollLeft = x * img.offsetWidth - pole.clientWidth / 2; pole.scrollTop = y * img.offsetHeight - pole.clientHeight / 2; }
  });
  el.addEventListener('keydown', e => {
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); zamknij(); } else if (lista.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); idz(e.key === 'ArrowLeft' ? -1 : 1); }
    else if (e.key === 'Tab') { const f = [...el.querySelectorAll('button,a')].filter(x => !x.hidden), k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
  });
  (document.querySelector('.jk') || document.body).append(el); pokaz(); el.focus({ preventScroll: true });
}

/* one picture or short clip made ready for the house: { nazwa, u8, adres, wideo }. A PNG, GIF, MP4 or WebM that fits goes as it is, to the last byte; other pictures are drawn anew */
async function obPrzygotuj(f) {
  const surowe = new Uint8Array(await f.arrayBuffer()), typ = oknoTypPliku(surowe), kiedy = new Date(), dwie = n => String(n).padStart(2, '0');
  const czas = `${kiedy.getFullYear()}-${dwie(kiedy.getMonth() + 1)}-${dwie(kiedy.getDate())} ${dwie(kiedy.getHours())}.${dwie(kiedy.getMinutes())}`;
  const jestWideo = typ === 'video/mp4' || typ === 'video/webm';
  const rdzen = !f.name || /^(image|obraz|blob)\.\w+$/i.test(f.name) ? t(jestWideo ? 'Nagranie z Rozmowy' : 'Obraz z Rozmowy') + ' ' + czas : f.name.replace(/\.\w{1,5}$/, '').slice(0, 70); // the clipboard calls every picture image.png
  const gotowe = (u8, kon, wideo = false) => ({ nazwa: rdzen + '.' + kon, u8, adres: URL.createObjectURL(new Blob([u8], { type: oknoTypPliku(u8) })), wideo });
  if (jestWideo) {
    if (surowe.length > OKNO_WGRYWA) throw new Error(t('ten film ma {0}, a dom bierze pliki do 5 MB', oknoRozmiar(surowe.length)));
    return gotowe(surowe, typ === 'video/webm' ? 'webm' : 'mp4', true);
  }
  if ((typ === 'image/png' || typ === 'image/gif') && surowe.length <= OKNO_WGRYWA) return gotowe(surowe, typ.slice(6));
  let mapa; try { mapa = await createImageBitmap(f); } catch { throw new Error(t('przeglądarka nie umie otworzyć „{0}”', f.name || t('obraz'))); }
  try {
    // a texture 32 pixels wide goes too (found by Astra, 26 Dec), and a small picture keeps every pixel: drawn anew only to drop what the camera wrote into the file
    const dluzszy = Math.max(mapa.width, mapa.height), maly = dluzszy <= 640;
    for (let bok = Math.max(320, Math.min(OB_BOK, dluzszy)), jakosc = 0.92; bok >= 320; bok = Math.round(bok * 0.75), jakosc = 0.86) {
      const k = Math.min(1, bok / dluzszy), p = document.createElement('canvas'); p.width = Math.max(1, Math.round(mapa.width * k)); p.height = Math.max(1, Math.round(mapa.height * k));
      const g = p.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(mapa, 0, 0, p.width, p.height);
      const b = await new Promise(ok => p.toBlob(ok, maly ? 'image/png' : 'image/webp', jakosc)); if (b && b.size <= OKNO_WGRYWA) return gotowe(new Uint8Array(await b.arrayBuffer()), b.type === 'image/webp' ? 'webp' : 'png');
    }
  } finally { mapa.close(); }
  throw new Error(t('ten obraz nie mieści się w domu (najwyżej 5 MB)'));
}
/* Pictures and clips at the field (55c-rozmowa.js, pole). `el` stands over the field; ma(): there is something to send, or will be in a moment; wgraj(): waits for those still being made, lays them all in
   the house and gives their ids, or says why not, and then the word does not go either; pusto(): the ones that went are gone.
   mowi(kind, text) is the line of the field. The files wait under the key of the draft, so they stay when the talk is drawn anew */
function obPrzyPolu({ ta, wiersz, klucz, mowi }) {
  obStyl(); const lista = () => OB_CZEKA.get(klucz) || [], el = h('div', { class: 'ob-czeka', hidden: true });
  const robi = () => OB_ROBI.has(klucz); let wyslane = [];
  const rysuj = () => {
    const l = lista(); el.hidden = !l.length && !robi(); wiersz.strzalka.classList.toggle('ob-ma', l.length > 0); wiersz.classList.toggle('pelny', !!ta.value.trim() || l.length > 0 || robi());
    el.replaceChildren(...l.map(x => h('span', { class: 'ob-cz' },
      x.wideo ? h('video', { src: x.adres, muted: true, playsinline: true, preload: 'metadata', title: x.nazwa + ' · ' + oknoRozmiar(x.u8.length) })
        : h('img', { src: x.adres, alt: x.nazwa, title: x.nazwa + ' · ' + oknoRozmiar(x.u8.length) }),
      h('button', { type: 'button', 'aria-label': t('Nie wysyłaj: {0}', x.nazwa), title: t('Nie wysyłaj'), text: '×', onclick: () => { OB_CZEKA.set(klucz, lista().filter(y => y !== x)); URL.revokeObjectURL(x.adres); rysuj(); ta.focus({ preventScroll: true }); } }))),
      ...(robi() ? [h('span', { class: 'ob-robi', text: t('Przygotowuję plik…') })] : l.length ? [h('span', { text: t('Zobaczy to każdy, kto wejdzie do Jaskini.') })] : []));
  };
  const dodaj = async (pliki) => {
    if (miejsceJa !== true) { mowi('zle', t('Obrazy i wideo zostawia w domu właściciel. Tekst możesz pisać dalej.')); return; }
    const dobre = pliki.filter(f => (/^image\//.test(f.type) && f.type !== 'image/svg+xml') || /^video\/(mp4|webm)$/.test(f.type)), innyFilm = pliki.find(f => /^video\//.test(f.type) && !/^video\/(mp4|webm)$/.test(f.type));
    if (!dobre.length) { mowi('zle', innyFilm ? t('Nagranie musi być w MP4 albo WebM do 5 MB (ten plik: {0}).', innyFilm.name || innyFilm.type) : obZly(pliki.map(f => f.name).slice(0, 3).join(', '))); return; }
    const miejsca = OB_NAJWIECEJ - lista().length; let zle = dobre.length > miejsca ? t('Do jednego słowa idzie najwyżej {0} plików.', OB_NAJWIECEJ) : ''; mowi('', '');
    const praca = (async () => { let blad = ''; for (const f of dobre.slice(0, Math.max(0, miejsca))) { try { const x = await obPrzygotuj(f); OB_CZEKA.set(klucz, [...lista(), x]); rysuj(); } catch (err) { blad = String(err && err.message || err); } } return blad; })();
    const razem = Promise.all([OB_ROBI.get(klucz), praca]).then(w => w.find(Boolean) || ''); OB_ROBI.set(klucz, razem); rysuj();
    zle = (await razem) || zle; if (OB_ROBI.get(klucz) === razem) OB_ROBI.delete(klucz); rysuj();
    if (zle) mowi('zle', zle); (ta.isConnected ? ta : null)?.focus({ preventScroll: true });
  };
  const plik = h('input', { type: 'file', accept: 'image/*,video/mp4,video/webm', multiple: true, hidden: true, 'aria-hidden': 'true', tabindex: '-1' }); plik.addEventListener('change', () => { const f = [...plik.files]; plik.value = ''; if (f.length) dodaj(f); });
  if (miejsceJa === true) wiersz.append(h('button', { class: 'ob-dodaj', type: 'button', title: t('Dodaj obraz albo wideo MP4/WebM (Ctrl+V lub upuść na rozmowę)'), 'aria-label': t('Dodaj obraz albo wideo'), onclick: () => plik.click() }, icon('t_obraz', 16)), plik);
  ta.addEventListener('paste', e => { const f = obZSchowka(e.clipboardData); if (f.length) { e.preventDefault(); e.stopPropagation(); dodaj(f); } });
  ta.addEventListener('input', () => { if (lista().length) wiersz.classList.add('pelny'); });
  ta.obDodaj = dodaj; rysuj();
  return { el, ma: () => robi() || lista().length > 0, pusto: () => { for (const x of wyslane) URL.revokeObjectURL(x.adres); const zostaly = lista().filter(x => !wyslane.includes(x)); wyslane = []; if (zostaly.length) OB_CZEKA.set(klucz, zostaly); else OB_CZEKA.delete(klucz); rysuj(); },
    wgraj: async () => {
      const blad = await OB_ROBI.get(klucz); if (blad) throw Object.assign(new Error(blad), { obraz: true });
      wyslane = [...lista()]; const id = []; for (const x of wyslane) { const rid = x.id ||= await plikDoDomu(x.u8, x.nazwa, {}); if (x.wideo) OB_WIDEO.add(rid); id.push(rid); } return id;
    } }; // an id is kept: a word that did not go the first time does not lay its files twice
}
/* a picture or clip dropped anywhere on the talk goes to its field, not to the materials (57-materialy.js, matDropAnywhere) */
function obUpusc(root) {
  const ma = e => [...(e.dataTransfer?.types || [])].includes('Files'), pole = e => (e.target.closest?.('.rz-stol, .rz-tm') || root).querySelector('.rz-in:not(.rz-pop-in)') || [...root.querySelectorAll('.rz-in:not(.rz-pop-in)')].at(-1);
  const znak = ta => { for (const x of root.querySelectorAll('.rz-pisz.ob-nad')) if (!ta || !x.contains(ta)) x.classList.remove('ob-nad'); ta?.closest('.rz-pisz')?.classList.add('ob-nad'); };
  root.addEventListener('dragover', e => { if (!ma(e)) return; const ta = pole(e); if (!ta) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; if (miejsceJa === true) e.jkMowi = t('obrazek albo wideo do tego słowa'); else e.jkNie = t('obrazy i wideo zostawia w domu właściciel'); /* a guest heard it only after letting go */ znak(ta); });
  root.addEventListener('dragleave', e => { if (!root.contains(e.relatedTarget)) znak(null); });
  root.addEventListener('drop', e => { if (!ma(e)) return; const ta = pole(e); znak(null); if (!ta || !ta.obDodaj) return; e.preventDefault(); e.stopPropagation(); ta.obDodaj([...e.dataTransfer.files]); });
}
