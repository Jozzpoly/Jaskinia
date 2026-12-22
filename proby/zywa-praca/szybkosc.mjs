// Ile kosztuje jeden ruch myszy przy dużym stanie: narzędzie i strona Jaskini. node proby/zywa-praca/szybkosc.mjs
import { jaskinia, NARZEDZIE } from '../../worker/praca-zywa-stol.mjs';
for (const n of [500, 2000, 10000, 30000]) {
  const J = jaskinia(), a = J.okno('a', `const l = []; for (let i = 0; i < ${n}; i++) l.push({ id: 'k' + i, x: i, y: i * 2, barwa: '#ffffff', nazwa: 'klocek ' + i }); window.p = await jk.praca({ nazwa: 'D', poczatek: { klocki: l } });`); await a.gotowe; J.dotknij('a');
  a.zdarzenie('pointerdown'); let narz = 0, dom = 0; for (let i = 0; i < 40; i++) { let t0 = performance.now(); a.p.zmien((s) => { s.klocki[7].x = i + 100; }); if (i > 9) narz += performance.now() - t0; t0 = performance.now(); await J.spokoj(); if (i > 9) dom += performance.now() - t0; } a.zdarzenie('pointerup'); await J.spokoj();
  console.log(`${n} rzeczy: narzędzie ${(narz / 30).toFixed(1)} ms, strona Jaskini z przesyłką ${(dom / 30).toFixed(1)} ms na jeden ruch`); for (const p of J.ZYWE.values()) clearTimeout(p.tm);
}
process.exit(0);
