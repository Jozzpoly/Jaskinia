// Start, stan zwarty: jeden kafel przestawiony prawdziwą myszą rusza tylko to, czego ręka dotknęła (scena S2; 24 XII 2026, Opus czatu).
// node start-kafel.cjs <adres domu> <folder na zrzuty> [szer] [wys]; NODE_PATH do Playwrighta; świeży dom (npm run dom -- --od-nowa)
const { chromium } = require('playwright');
const [BAZA, ZRZUTY, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1920), +(process.argv[5] || 1080)];
let tak = 0, razem = 0; const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d !== undefined ? ' — ' + d : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: W, height: H } }); await ctx.addInitScript(() => { try { localStorage.setItem('jaskinia:hint', '1'); } catch {} });
  const p = await ctx.newPage(), bledy = []; p.on('pageerror', e => bledy.push(e.message.slice(0, 160)));
  await p.goto(BAZA + '/__dom/wejdz', { waitUntil: 'load' }); await p.goto(BAZA + '/jaskinia/#start', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  const komorki = () => p.evaluate(() => { const A = [...window.__PRZESTRZEN.values()].pop(), k = A.ciekly().komorki, n = A.nazwy(), w = [...document.querySelectorAll('.prz-scena')].find(e => e.offsetWidth).getBoundingClientRect(); return { t: A.t, od: [w.x, w.y], k: Object.fromEntries(Object.entries(k).map(([i, r]) => [n[i], [r.x, r.y, r.w, r.h]])) }; });
  const inne = (a, b2, bez) => Object.keys(a.k).filter(n => !bez.includes(n) && a.k[n].some((v, i) => Math.abs(v - (b2.k[n] || [])[i]) > 1));
  const nies = async (s, od, doo) => { const A = [s.od[0] + od[0], s.od[1] + od[1]], B = [s.od[0] + doo[0], s.od[1] + doo[1]]; await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move(A[0] + 10, A[1] + 6, { steps: 4 }); await p.mouse.move(B[0], B[1], { steps: 22 }); await p.waitForTimeout(350); const podglad = await p.evaluate(() => { const A = [...window.__PRZESTRZEN.values()].pop(), n = A.nazwy(); return Object.fromEntries(Object.entries(A.cele()).map(([i, r]) => [n[i], [r.x, r.y, r.w, r.h]])); }); await p.mouse.up(); await p.waitForTimeout(900); return podglad; };
  const w = (r, fx, fy) => [r[0] + r[2] * fx, r[1] + r[3] * fy], pod = (s, n, q) => { const r = s.k[n]; return q[0] >= r[0] && q[0] <= r[0] + r[2] && q[1] >= r[1] && q[1] <= r[1] + r[3]; };
  const s0 = await komorki(), naj = Object.entries(s0.k).sort((a, c) => c[1][2] * c[1][3] - a[1][2] * a[1][3]).map(x => x[0]); ok('K0. Start stoi w stanie zwartym, kafle są', s0.t === 1 && naj.length >= 20, naj.length); await p.screenshot({ path: ZRZUTY + '/kafel-0.png' });
  // 1. duży kafel przy brzegu małego: to był przypadek obcej ręki z 23 XII (planet-matter-lab w okolice MultiWorld)
  const duzy = s0.k['planet-matter-lab'] ? 'planet-matter-lab' : naj[0], maly = naj.filter(n => n !== duzy && s0.k[n][2] > 70 && s0.k[n][3] > 70).slice(-1)[0], q1 = w(s0.k[maly], 0.9, 0.5);
  await nies(s0, w(s0.k[duzy], 0.5, 0.75), q1); const s1 = await komorki(), r1 = inne(s0, s1, [duzy, maly]); await p.screenshot({ path: ZRZUTY + '/kafel-1.png' });
  ok('K1. duży projekt puszczony przy małym staje obok niego, pod ręką', pod(s1, duzy, q1), JSON.stringify([duzy, maly, s1.k[duzy].map(Math.round)])); ok('K2. poza nimi rusza się najwyżej trzy kafle (ci, którzy biorą puste pole)', r1.length <= 3, `${r1.length} z ${naj.length - 2}: ${r1.join(', ')}`);
  ok('K3. żaden z dwóch nie robi się paskiem', [duzy, maly].every(n => s1.k[n][2] >= 0.3 * s0.k[maly][2] && s1.k[n][3] >= 0.3 * s0.k[maly][3]), JSON.stringify([s1.k[duzy], s1.k[maly]].map(r => r.map(Math.round))));
  // 2. zamiana: puszczony na środek
  const [a, c] = [naj[1], naj[4]].filter(n => n !== duzy && n !== maly).length === 2 ? [naj[1], naj[4]] : [naj[2], naj[5]], q2 = w(s1.k[c], 0.5, 0.5); await nies(s1, w(s1.k[a], 0.5, 0.75), q2); const s2 = await komorki(), r2 = inne(s1, s2, [a, c]);
  ok('K4. puszczony na środek zamienia się polami, nikt inny nie drgnie', !r2.length && s2.k[a].every((v, i) => Math.abs(v - s1.k[c][i]) < 1) && s2.k[c].every((v, i) => Math.abs(v - s1.k[a][i]) < 1), JSON.stringify([a, c, r2])); await p.screenshot({ path: ZRZUTY + '/kafel-2.png' });
  const cofnij = async (kl) => { await p.mouse.move(s0.od[0] + s0.k[duzy][0] + 20, s0.od[1] + s0.k[duzy][1] + 40); await p.keyboard.press(kl); await p.waitForTimeout(1000); };
  await cofnij('Control+z'); await cofnij('Control+z'); const s3 = await komorki(); ok('K5. dwa razy Ctrl+Z oddaje układ sprzed ruchów co do piksela', !inne(s0, s3, []).length, inne(s0, s3, []).join(', '));
  await cofnij('Control+Shift+z'); await cofnij('Control+Shift+z'); await p.waitForTimeout(2500); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3500); const s4 = await komorki(); ok('K6. ponowione i po odświeżeniu strony właściciel ma to samo', !inne(s2, s4, []).length, inne(s2, s4, []).join(', '));
  // 3. droga powrotna: kafel ma pole miejsca, na które go puszczono, a prawy klik oddaje wszystkim wielkości z miary i zostawia sąsiadów
  const P = r => r[2] * r[3], styk = (s, n1, n2) => { const [q, r] = [s.k[n1], s.k[n2]], luz = (i, j) => Math.max(q[i], r[i]) - Math.min(q[i] + q[j], r[i] + r[j]); return luz(0, 2) < 12 && luz(1, 3) < 12; }, m4 = w(s4.k[duzy], 0.5, 0.75);
  await p.mouse.click(s4.od[0] + m4[0], s4.od[1] + m4[1], { button: 'right' }); await p.waitForTimeout(500); await p.screenshot({ path: ZRZUTY + '/kafel-3-menu.png' }); const poz = p.locator('.jk-menu .mi').filter({ hasText: 'Wszystkie wielkości z miary' }), jest = await poz.count(); ok('K8. menu kafla ma drogę powrotną', jest === 1, jest); if (jest) await poz.click(); await p.waitForTimeout(1300); const s5 = await komorki(); await p.screenshot({ path: ZRZUTY + '/kafel-4.png' });
  ok('K9. duży projekt jest znowu o tyle większy, ile mówi miara, i dalej stoi przy tym samym sąsiedzie', P(s5.k[duzy]) / P(s5.k[maly]) > 1.3 * P(s4.k[duzy]) / P(s4.k[maly]) && styk(s4, duzy, maly) && styk(s5, duzy, maly), JSON.stringify([P(s4.k[duzy]) / P(s4.k[maly]), P(s5.k[duzy]) / P(s5.k[maly])].map(x => +x.toFixed(2))));
  await cofnij('Control+z'); const s6 = await komorki(); ok('K10. Ctrl+Z oddaje układ sprzed tego', !inne(s4, s6, []).length, inne(s4, s6, []).join(', '));
  ok('K7. bez błędów strony', !bledy.length, bledy.join(' | ')); console.log(`${tak}/${razem}`); await b.close(); process.exit(tak === razem ? 0 : 1);
})();
