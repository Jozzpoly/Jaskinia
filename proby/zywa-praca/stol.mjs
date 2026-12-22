// Stół próby: dom u siebie z pięcioma oknami, prawdziwa mysz i to, co próba czyta z ekranu. Wspólny dla reka.mjs i reka-dom.mjs.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { otworz, pauza } from '../reka/cdp.mjs';
import { PRZYKLAD } from '../../worker/umowa-praca.mjs';

const TU = dirname(fileURLToPath(import.meta.url));
export async function stol([, , DOM, WYDRUK, ZRZUTY, SZER = '1745', WYS = '828']) {
  mkdirSync(ZRZUTY, { recursive: true });
  const LATARNIA = join(ZRZUTY, 'latarnia.html'); writeFileSync(LATARNIA, PRZYKLAD);
  const OKNA = JSON.parse(readFileSync(join(TU, 'okna.json'), 'utf8'));
  const poloz = (nazwa) => { const o = OKNA.find((x) => x.nazwa === nazwa), r = spawnSync(process.execPath, [join(TU, 'poloz.mjs'), DOM, WYDRUK, o.plik ? join(TU, o.plik) : LATARNIA, nazwa, o.opis, o.znak], { encoding: 'utf8' }); if (r.status) throw new Error('nie położone: ' + nazwa + ' ' + r.stdout + r.stderr); };
  for (const o of OKNA) poloz(o.nazwa);

  const X = await otworz({ szer: +SZER, wys: +WYS, zrzuty: ZRZUTY, wolnoPisac: true });
  let kod = {}; const kody = async () => { kod = {}; for (const r of (await (await fetch(DOM + '/api/srodowisko/spis?rodzaj=gosc/1&ile=100')).json()).rzeczy) if (r.cechy.okno) kod[r.cechy.nazwa] = r.cechy.kod; }; await kody();
  let dobrze = 0, razem = 0;
  const spr = (nazwa, tak, co) => { razem++; if (tak) dobrze++; console.log(tak ? 'TAK' : 'NIE', nazwa, tak ? '' : '— ' + JSON.stringify(co)); if (!tak) zle.push(nazwa); };
  const zle = [], strona = async () => { if (zle.length) console.log('    strona:', await X.js(`JSON.stringify({ klawisze: document.activeElement && (document.activeElement.title || document.activeElement.tagName), okna: [...document.querySelectorAll('section.win')].filter(s => s.offsetParent).map(s => (s.querySelector('iframe') || {}).title + (s.classList.contains('focused') ? '*' : '')), slowa: [...new Set([...document.querySelectorAll('[class*=toast]')].map(e => e.textContent))], wiadomosci: (window.__w || []).slice(-8) })`)); zle.length = 0; };
  await X.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `if (window.top === window) { window.__w = []; addEventListener('message', (e) => { const d = e.data; if (d && d.jaskinia === 1 && (d.type === 'klawisz' || d.type === 'blad' || (d.type === 'praca' && !['zmien', 'kroki'].includes(d.co)))) __w.push([d.type, d.co || d.tekst || d.key, Math.round(performance.now())].join(' ')); }); }` });
  const w = (okno, js, K = X) => K.wRamce('/gosc/' + kod[okno], js);
  const okno = (nazwa, n = 0) => X.js(`(() => { const f = [...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.title === ${JSON.stringify(nazwa)})[${n}]; if (!f) return null; const r = f.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
  const mysz = (type, x, y, o = {}) => X.cdp('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...o });
  async function ciagnij(a, b, krokow = 14) { await mysz('mouseMoved', ...a); await mysz('mousePressed', ...a); for (let i = 1; i <= krokow; i++) { await mysz('mouseMoved', a[0] + (b[0] - a[0]) * i / krokow, a[1] + (b[1] - a[1]) * i / krokow, { buttons: 1 }); await pauza(12); } await mysz('mouseReleased', ...b); await pauza(300); }
  const wOknie = async (nazwa, x, y, n = 0) => { const o = await okno(nazwa, n); return [o[0] + o[2] * x, o[1] + o[3] * y]; };
  // pole i gniazdko części w „Pod ręką”, w pikselach strony; grupy po drodze są rozwinięte
  const pole = async (nazwa, n = 0) => { const o = await okno('Pod ręką'), p = JSON.parse(await w('Pod ręką', `(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); const e = [...document.querySelectorAll('.cz')].filter(e => e.querySelector('.nz')?.textContent === ${JSON.stringify(nazwa)})[${n}]; if (!e) return 'null'; e.scrollIntoView({ block: 'center' }); const r = e.querySelector('.pole').getBoundingClientRect(), g = e.querySelector('.gn').getBoundingClientRect(); return JSON.stringify([r.x, r.y, r.width, r.height, g.x + g.width / 2, g.y + g.height / 2]); })()`)); return p && { x: o[0] + p[0], y: o[1] + p[1], w: p[2], h: p[3], gn: [o[0] + p[4], o[1] + p[5]] }; };
  const kroki = async () => JSON.parse(await w('Kroki', `JSON.stringify([...document.querySelectorAll('li')].map(l => l.className + '|' + l.querySelector('span').textContent))`));
  const panelMowi = () => w('Pod ręką', `document.querySelector('#n').textContent`);
  // barwa piksela na płótnie: czy obraz naprawdę się zmienił, a nie tylko stan. Karta graficzna rysuje ten sam gradient z różnicą jednego poziomu
  const PIKSEL = (x, y) => `(() => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(c.width * ${x} | 0, c.height * ${y} | 0, 1, 1).data; return [...d].slice(0, 3).join(); })()`;
  const piksel = (nazwa, x, y, K) => w(nazwa, PIKSEL(x, y), K), blisko = (a, b) => a.split(',').every((x, i) => Math.abs(x - b.split(',')[i]) <= 3);
  const gotowe = async (ile, K = X) => { await K.czekaj(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).filter(f => f.dataset.gotowe === '1').length >= ${ile}`, 30000); await pauza(900); };
  const srodek = (js) => X.js(`(() => { const e = ${js}; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + Math.min(r.width / 2, 60), r.y + r.height / 2]; })()`);
  const menuOkna = async (nazwa, pozycja) => { // „⋯” w nagłówku okna i pozycja o tej nazwie
    await X.klik(await srodek(`[...document.querySelectorAll('section.win iframe')].filter(f => f.offsetParent).find(f => f.title === ${JSON.stringify(nazwa)}).closest('section.win').querySelector('.b-more')`)); await pauza(450);
    const m = await srodek(`[...document.querySelectorAll('.jk-menu .mi')].find(b => b.textContent.includes(${JSON.stringify(pozycja)}))`);
    if (!m) throw new Error('nie ma w menu: ' + pozycja + '; jest: ' + await X.js(`[...document.querySelectorAll('.jk-menu .mi')].map(b => b.textContent).slice(0, 30).join(' | ')`)); await X.klik(m); await pauza(900);
  };
  const pulpit = async (x, ile, K = X) => { await K.idz(DOM + '/jaskinia/#pulpit~' + encodeURI(x)); await gotowe(ile, K); };
  const koniec = async () => { await strona(); spr('Z1. bez błędów strony', !X.bledy.length, X.bledy.slice(0, 3)); console.log(dobrze + '/' + razem); await X.zamknij(); process.exit(dobrze === razem ? 0 : 1); };
  return { X, DOM, WYDRUK, ZRZUTY, LATARNIA, PRZYKLAD, poloz, kody, spr, strona, w, okno, mysz, ciagnij, wOknie, pole, kroki, panelMowi, piksel, blisko, gotowe, srodek, menuOkna, pulpit, pauza, koniec };
}
