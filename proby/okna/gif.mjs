// Próba ręki (24 XII 2026, Opus Code): GIF Maker. Sześć klatek, wyrzucenie, odtwarzanie, GIF policzony dekoderem przeglądarki,
// cofnij i ponów guzikiem i klawiszami, a potem to samo okno po odświeżeniu strony: praca wraca z wyrzuconą klatką.
// Stoi sama (własny serwer na public/, bez domu): node proby/okna/gif.mjs <folder na zrzuty>
import { createServer } from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { join, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { otworz, pauza } from '../reka/cdp.mjs';
const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url)), ZRZUTY = process.argv[2] || null, ADRES = 'http://127.0.0.1:8951';
// gospodarz na miarę próby: prawdziwa pamięć okien (pamiec-okna.mjs) i gość z guest.html w piaskownicy, jak w domu
const GOSPODARZ = `<!doctype html><meta charset="utf-8"><title>gospodarz</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style>
<iframe sandbox="allow-scripts" src="/narzedzia/gif-maker/guest.html"></iframe><script type="module">
import { utworzPamiecOkien } from '/pamiec-okna.mjs';
const pamiec = utworzPamiecOkien({ sesja: sessionStorage }), okno = { id: 'o1', gosc: { id: 'gif' } }, f = document.querySelector('iframe'), daj = (m) => f.contentWindow.postMessage({ jaskinia: 1, ...m }, '*');
window.ZAPISY = 0;
addEventListener('message', async (e) => { if (e.source !== f.contentWindow || e.data?.jaskinia !== 1) return; const m = e.data;
  if (m.type === 'hello') { daj({ type: 'hi', umie: ['remember'] }); const w = await pamiec.wczytaj(okno); if (w) daj({ type: 'restore', state: w.state, at: w.at }); }
  if (m.type === 'remember') { const w = await pamiec.zapisz(okno, m.state); window.ZAPISY++; daj({ type: 'result', id: m.id, ...w }); } });
addEventListener('beforeunload', () => pamiec.splucz());
</script>`;
const TYPY = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css' };
const serwer = createServer((q, o) => {
  const droga = new URL(q.url, ADRES).pathname;
  if (droga === '/gospodarz') return o.writeHead(200, { 'content-type': TYPY['.html'] }).end(GOSPODARZ);
  const plik = join(PUBLIC, decodeURIComponent(droga));
  if (!plik.startsWith(PUBLIC) || !existsSync(plik) || !statSync(plik).isFile()) return o.writeHead(404).end();
  o.writeHead(200, { 'content-type': TYPY[extname(plik)] || 'application/octet-stream' }).end(readFileSync(plik));
});
await new Promise((tak) => serwer.listen(8951, '127.0.0.1', tak));

let ok = 0, raz = 0; const spr = (n, tak, co) => { raz++; if (tak) ok++; console.log(tak ? 'TAK' : 'NIE', n, '— ' + JSON.stringify(co ?? null).slice(0, 500)); };
const J = await otworz({ szer: 1200, wys: 900, port: 9961, zrzuty: ZRZUTY });
// sześć klatek po 64×48, każda w innym kolorze, z numerem
const WRZUC = `(async () => { const barwy = ['#c0392b', '#27ae60', '#2980b9', '#f1c40f', '#8e44ad', '#16a085'], t = new DataTransfer();
  for (let i = 0; i < 6; i++) { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'); x.fillStyle = barwy[i]; x.fillRect(0, 0, 64, 48); x.fillStyle = '#fff'; x.font = '24px sans-serif'; x.fillText(i + 1, 26, 32);
    t.items.add(new File([await new Promise((r) => c.toBlob(r, 'image/png'))], 'klatka_00' + (i + 1) + '.png', { type: 'image/png' })); }
  const p = document.getElementById('file-input'); p.files = t.files; p.dispatchEvent(new Event('change')); return true; })()`;
// co widać: nazwy po kolei (wyrzucona z minusem), liczniki, guziki
const STAN = `(() => ({ lista: [...document.querySelectorAll('.frame-row')].map((r) => (r.classList.contains('off') ? '-' : '') + r.querySelector('.frame-name').textContent.slice(9, 10)).join(' '),
  numery: [...document.querySelectorAll('.frame-index')].map((x) => x.textContent).join(' '), biezaca: document.querySelector('.frame-row.current .frame-name')?.textContent.slice(9, 10) ?? null,
  licznik: document.getElementById('sequence-count').textContent, z: document.getElementById('total-frames').textContent, czas: document.getElementById('loop-length').textContent,
  cofnij: !document.getElementById('undo-button').disabled, ponow: !document.getElementById('redo-button').disabled }))()`;
const stan = () => J.js(STAN), rzad = (n, co) => `.frame-row:nth-child(${n}) ${co}`, guzik = (n, tytul) => J.js(`(() => { const b = document.querySelectorAll('.frame-row')[${n - 1}].querySelector('[title="${tytul}"]'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
const KLAWISZE = { z: ['KeyZ', 90], y: ['KeyY', 89], Delete: ['Delete', 46], Backspace: ['Backspace', 8] };
const klawisz = async (key, mod = 0) => { const [code, vk] = KLAWISZE[key]; for (const type of ['rawKeyDown', 'keyUp']) await J.cdp('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, modifiers: mod }); await pauza(250); };
const CTRL = 2, CMD = 4, SHIFT = 8;
async function gif() {
  await J.js(`window.__gify = []; window.__url ||= URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { if (b.type === 'image/gif') __gify.push(b); return __url(b); }; 1`);
  await J.klik('#export-button'); await J.czekaj('window.__gify.length > 0');
  return J.js(`(async () => { const d = new ImageDecoder({ data: await __gify[0].arrayBuffer(), type: 'image/gif' }); await d.tracks.ready; await d.completed; const barwy = [];
    for (let i = 0; i < d.tracks.selectedTrack.frameCount; i++) { const { image } = await d.decode({ frameIndex: i }); const c = new OffscreenCanvas(image.displayWidth, image.displayHeight).getContext('2d'); c.drawImage(image, 0, 0); barwy.push([...c.getImageData(2, 2, 1, 1).data].slice(0, 3).join(',')); image.close(); }
    return { klatek: barwy.length, barwy, opis: document.getElementById('result-info').textContent }; })()`);
}
const zaladuj = async () => { await J.js(WRZUC); await J.czekaj(`document.querySelectorAll('.frame-row').length === 6 && !document.getElementById('preview-image').hidden`); };
try {
  await J.idz(ADRES + '/narzedzia/gif-maker/index.html'); await J.czekaj(`document.getElementById('preview-state')?.textContent === 'Brak klatki'`); await pauza(300); await zaladuj();
  let s = await stan(); spr('G1. sześć klatek, nie ma czego cofać', s.lista === '1 2 3 4 5 6' && !s.cofnij && !s.ponow, s);
  await J.klik(rzad(3, '.out-button')); s = await stan(); spr('G2. dobra klatka wyrzucona: zostaje na miejscu, bez numeru, liczniki bez niej', s.lista === '1 2 -3 4 5 6' && s.numery === '01 02  03 04 05' && s.licznik === '5 klatek · wyrzucone: 1' && s.z === '/ 5' && s.cofnij, s);
  await J.klik('#play-button'); const widziane = new Set(); for (let i = 0; i < 24; i++) { widziane.add(await J.js(`document.querySelector('.frame-row.current .frame-name')?.textContent.slice(9, 10)`)); await pauza(90); } await J.klik('#play-button');
  spr('G3. odtwarzanie przechodzi po włączonych i omija wyrzuconą', !widziane.has('3') && widziane.size >= 4, [...widziane]);
  let g = await gif(); spr('G4. GIF ma 5 klatek, bez niebieskiej trzeciej', g.klatek === 5 && !g.barwy.some((b) => { const [r, z, n] = b.split(',').map(Number); return r < 90 && n > 150 && z < 160; }), g);
  await J.klik('#undo-button'); s = await stan(); spr('G5. „Cofnij” przywraca klatkę na jej miejsce', s.lista === '1 2 3 4 5 6' && s.ponow && !s.cofnij && s.biezaca === '3', s);
  await J.klik('#redo-button'); s = await stan(); spr('G6. „Ponów” wyrzuca ją znowu', s.lista === '1 2 -3 4 5 6' && !s.ponow, s);
  await J.klik(rzad(3, '.back-button')); s = await stan(); spr('G7. „wróć” przy klatce', s.lista === '1 2 3 4 5 6', s);
  await J.klik(await guzik(1, 'Przenieś niżej')); s = await stan(); const po = s.lista; await klawisz('z', CTRL); s = await stan(); const cof = s.lista; await klawisz('y', CTRL); s = await stan(); const pon = s.lista; await klawisz('z', CMD); await klawisz('z', CMD | SHIFT); s = await stan();
  spr('G8. przesunięcie: Ctrl+Z, Ctrl+Y, Cmd+Z i Cmd+Shift+Z', po === '2 1 3 4 5 6' && cof === '1 2 3 4 5 6' && pon === po && s.lista === po, [po, cof, pon, s.lista]);
  await J.klik(rzad(4, '.frame-name')); await klawisz('Delete'); const d1 = await stan(); await klawisz('Backspace'); const d2 = await stan();
  spr('G9. Delete i Backspace wyrzucają bieżącą, zaznaczenie idzie na następną włączoną', d1.lista === '2 1 3 -4 5 6' && d1.biezaca === '5' && d2.lista === '2 1 3 -4 -5 6' && d2.biezaca === '6', [d1, d2]);
  await J.klik('#filename-input'); await J.cdp('Input.insertText', { text: 'x' }); await klawisz('Backspace'); await klawisz('z', CTRL); s = await stan();
  spr('G10. w polu z nazwą Backspace i Ctrl+Z należą do pola', s.lista === d2.lista, s);
  await J.js(`(() => { const s = document.getElementById('candidate-select'); s.value = '__manual__'; s.dispatchEvent(new Event('change')); })()`); await pauza(200); const so = await stan(); await J.klik('#undo-button'); s = await stan();
  spr('G11. sortowanie po nazwach zostawia wyrzucone, a cofnięcie oddaje poprzednią kolejność', so.lista === '1 2 3 -4 -5 6' && s.lista === d2.lista, [so.lista, s.lista]);
  for (let i = 0; i < 8; i++) await klawisz('Delete'); s = await stan(); const ost = await J.js(`(() => { const b = [...document.querySelectorAll('.out-button')]; return { ile: b.length, wygaszony: b[0]?.disabled, tytul: b[0]?.title }; })()`);
  spr('G12. ostatniej włączonej nie da się wyrzucić ani klawiszem, ani guzikiem', s.z === '/ 1' && ost.ile === 1 && ost.wygaszony, [s, ost]);
  for (let i = 0; i < 3; i++) await J.klik('#undo-button'); await J.js(`scrollTo(0, 0); document.querySelector('.sequence-panel').scrollIntoView(); document.getElementById('frame-list').scrollTop = 0`); await pauza(300); await J.zrzut('gif-1200');

  // to samo w oknie z gospodarzem: praca wraca po odświeżeniu
  await J.idz(ADRES + '/gospodarz'); const wr = (w) => J.wRamce('guest.html', w), az = async (w) => { for (let i = 0; i < 150; i++) { if (await wr(w).catch(() => false)) return true; await pauza(100); } throw new Error('nie doczekałem się w ramce: ' + w); };
  await az(`document.getElementById('preview-state')?.textContent === 'Brak klatki'`); await pauza(400); await wr(WRZUC); await az(`document.querySelectorAll('.frame-row').length === 6`); await pauza(1200);
  const zapisow = await J.js('ZAPISY'); await wr(`document.querySelectorAll('.out-button')[1].click()`); await J.czekaj(`ZAPISY > ${zapisow}`); await pauza(500);
  await J.cdp('Page.reload'); await pauza(500); await az(`document.querySelectorAll('.frame-row').length === 6`); await pauza(500); s = await wr(STAN); const zdanie = await wr(`document.getElementById('pamiec-zdanie').textContent`);
  spr('G13. po odświeżeniu praca wraca z wyrzuconą klatką (guest.html w piaskownicy)', s.lista === '1 -2 3 4 5 6' && s.z === '/ 5' && !s.cofnij, [s, zdanie]);
  await wr(`document.querySelector('.back-button').click()`); await pauza(200); const w1 = await wr(STAN); await wr(`document.getElementById('undo-button').click()`); await pauza(200); const w2 = await wr(STAN);
  spr('G14. po powrocie „wróć” i „Cofnij” działają też w wersji domowej', w1.lista === '1 2 3 4 5 6' && w2.lista === '1 -2 3 4 5 6', [w1.lista, w2.lista]);
  await J.zrzut('gif-dom');
  // uszkodzona klatka: blokuje GIF jak dotąd, da się ją pominąć i to też się cofa
  await J.idz(ADRES + '/narzedzia/gif-maker/index.html'); await J.czekaj(`document.getElementById('preview-state')?.textContent === 'Brak klatki'`); await pauza(300);
  await J.js(WRZUC.replace('const p = document', "t.items.add(new File(['to nie png'], 'klatka_007.png', { type: 'image/png' })); const p = document")); await J.czekaj(`document.querySelectorAll('.frame-row').length === 7`); await pauza(300);
  const zablokowany = () => J.js(`document.getElementById('export-button').disabled`), u0 = await zablokowany(); await J.klik(rzad(7, '.out-button')); const u1 = await zablokowany(), s1 = await stan(); await J.klik('#undo-button'); const u2 = await zablokowany(), s2 = await stan();
  spr('G16. uszkodzona: pominięcie odblokowuje GIF, cofnięcie ją oddaje', u0 && !u1 && u2 && s1.z === '/ 6' && s2.z === '/ 7', [u0, u1, u2, s1.lista, s2.lista]);
  await J.idz(ADRES + '/narzedzia/gif-maker/index.html?selftest=1'); await J.czekaj('document.documentElement.dataset.selftest');
  spr('G17. wbudowany ?selftest=1', (await J.js('document.documentElement.dataset.selftest')) === 'pass', await J.js(`document.getElementById('selftest-state').textContent`));
  // telefon: szerokość 390 i palec
  await J.cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await J.cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await J.idz(ADRES + '/narzedzia/gif-maker/index.html'); await J.czekaj(`document.getElementById('preview-state')?.textContent === 'Brak klatki'`); await pauza(400); await zaladuj();
  await J.js(`document.querySelectorAll('.out-button')[1].click()`); await pauza(300); await J.js(`document.querySelector('.sequence-panel').scrollIntoView(); document.getElementById('frame-list').scrollTop = 0`); await pauza(300);
  const miary = await J.js(`(() => ({ szer: document.documentElement.scrollWidth, male: [...document.querySelectorAll('.tiny-button, .history-row .button')].map((b) => Math.round(b.getBoundingClientRect().height)).filter((h) => h < 32).length, nazwa: Math.round(document.querySelector('.frame-name').getBoundingClientRect().width) }))()`);
  spr('G18. przy 390 nic nie wystaje w bok, guziki listy mają co najmniej 32 px', miary.szer <= 390 && !miary.male && miary.nazwa > 80, miary); await J.zrzut('gif-390');
} catch (e) { console.log('PRZERWANE', e.message); raz++; } finally { console.log('błędy', JSON.stringify(J.bledy).slice(0, 900)); await J.zamknij(); serwer.close(); }
console.log(ok + '/' + raz); process.exitCode = ok === raz ? 0 : 1;
