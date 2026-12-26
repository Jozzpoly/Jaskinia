// Każda litera i cyfra nad każdym narzędziem z domu, na pulpicie z oknami, bo tam otwiera je Jozz (26 XII 2026, Opus Code). Rano D, którym leciał w prawo nad wyspą, chowało mu wszystkie okna:
// autor sprawdzał samo W, i to na zakładce, na której skrót „Pokaż pulpit” nie działał. Tu nic nie może ruszyć okna; N i T są Jaskini (panel i półka), więc ich nie naciskamy.
// node proby/reka/litery-nad-oknem.mjs <adres domu u siebie> [która część z ilu, np. 1/2] [folder na zrzuty]; bez Playwrighta, ok. 9 s na narzędzie
import { otworz, pauza } from './cdp.mjs';
const [, , BAZA, CZESC = '1/1', OUT = null] = process.argv, [ktora, zIlu] = CZESC.split('/').map(Number), X = await otworz({ szer: 1600, wys: 900, zrzuty: OUT, wolnoPisac: true }); let tak = 0, razem = 0;
const ok = (n, c, d) => { razem++; if (c) tak++; console.log((c ? 'TAK ' : 'NIE ') + n + (d === undefined ? '' : ' — ' + JSON.stringify(d).slice(0, 300))); }, okna = () => X.js(`JSON.stringify([...document.querySelectorAll('.win')].filter((w) => w.offsetParent && w.getBoundingClientRect().width > 4).map((w) => { const r = w.getBoundingClientRect(); return [w.dataset.id, r.x, r.y, r.width, r.height].map((x) => (typeof x === 'number' ? Math.round(x) : x)).join(' '); }).concat(document.querySelector('.jk-wsz') ? ['wszystkie pulpity'] : []))`);
try {
  const l = (await (await fetch(BAZA + '/api/srodowisko/spis?rodzaj=gosc/1&ile=60')).json()).rzeczy.filter((r) => r.cechy.kod && !/^(Słowa|Lista rzeczy)$/.test(r.cechy.nazwa)).filter((_, i) => i % zIlu === ktora - 1);
  await X.idz(BAZA + '/__dom/wejdz'); await pauza(500);
  for (const r of l) {
    await X.idz('about:blank'); await pauza(150); await X.idz(BAZA + '/jaskinia/#pulpit'); await X.czekaj('window.__JASK && window.__JASK.store && window.__JASK.miejsceJa !== null', 25000); await pauza(1500);
    await X.js(`(() => { const J = window.__JASK; for (const i of Object.keys(J.L.wins)) J.closeW(i); const a = document.createElement('a'); a.href = '/rzecz/${r.id}'; document.querySelector('.jk').append(a); a.click(); a.remove(); })()`);
    await X.czekaj(`[...document.querySelectorAll('.win iframe')].some((x) => x.offsetParent && x.getBoundingClientRect().width > 150)`, 15000); await pauza(2200);
    const p = await X.js(`(() => { const b = [...document.querySelectorAll('.win iframe')].filter((x) => x.offsetParent).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
    await X.ruch(p[0] - 14, p[1]); await X.ruch(p[0], p[1]); await pauza(300); const przed = await okna(), zle = [];
    for (const k of 'wasdqerfcgxzvbuiopjklhmy0123456789') { await X.trzymaj([k], 45); await pauza(35); if ((await okna()) !== przed) { zle.push(k.toUpperCase()); if (OUT) await X.zrzut('litera-' + k); break; } }
    await X.klawisz(' ', 2); await pauza(700); const swiat = `document.activeElement?.tagName === 'IFRAME'`, naCalym = await X.js(swiat); await X.klawisz(' ', 2); await pauza(500); const poPowrocie = await X.js(swiat);
    ok(`„${r.cechy.nazwa}”: na całym ekranie i po powrocie klawisze ma dalej świat`, naCalym && poPowrocie && !(await X.js(`!!document.querySelector('.jk-wsz')`)), naCalym && poPowrocie ? undefined : { naCalym, poPowrocie });
    ok(`„${r.cechy.nazwa}”: żadna litera ani cyfra nie rusza okien`, !zle.length && przed !== '[]', zle.length ? { klawisz: zle, przed, po: await okna() } : undefined);
  }
} catch (e) { razem++; console.log('NIE próba stanęła — ' + String(e.stack || e).slice(0, 400)); } finally { await X.zamknij(); } console.log(`${tak}/${razem}`); process.exit(tak === razem ? 0 : 1);
