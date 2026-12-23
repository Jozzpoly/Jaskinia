// Wspólny początek prób wyspy (23 XII 2026): na domu u siebie kładzie oba narzędzia z plików i wyspę w dawnym zapisie, takim, jaki leży u Jozza.
import { readFileSync } from 'node:fs';
export async function polozWyspe(DOM, WYDRUK, WYSPA) {
  const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], nagl = { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' };
  const api = async (u, c, h = nagl) => (await fetch(DOM + u, { headers: h, ...(c ? { method: 'POST', body: JSON.stringify(c) } : {}) })).json();
  let n = 0; const op = () => 'wyspa-' + Date.now().toString(36) + '-' + n++, poloz = async (c) => { const r = await api('/api/srodowisko/ruch', { op: op(), co: 'poloz', ...c }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };
  const gosc = async (nazwa, plik, umowa) => { const k = await (await fetch(DOM + '/api/srodowisko/kod?op=' + op(), { method: 'POST', headers: { ...nagl, 'content-type': 'text/html' }, body: readFileSync(new URL('../../public/narzedzia/' + plik, import.meta.url), 'utf8') })).json(); return { nazwa, id: (await poloz({ rodzaj: 'gosc/1', cechy: { nazwa, opis: 'próba wyspy', kod: k.zapis, umowa, format: 'mapa-klockow/2', czyta: ['mapa-klockow/2'] } })).rzecz, kod: k.zapis }; };
  const znak = ' ' + String(Date.now() % 10000), mapa = await gosc('Edytor mapy' + znak, 'edytor-mapy/guest.html', 'okno/2'), gra = await gosc('Zejście na wyspę' + znak, 'zejscie/guest.html', 'okno/3');
  const stan = JSON.parse(readFileSync(WYSPA, 'utf8')).rzecz.cechy.stan, praca = await poloz({ rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wyspa mieszkańców', gosc: mapa.id, stan } });
  return { api, poloz, mapa, gra, praca, nagl };
}
export const az = async (f, ms = 8000) => { const t0 = Date.now(); for (;;) { const w = await f().catch(() => null); if (w) return Date.now() - t0; if (Date.now() - t0 > ms) return null; await new Promise((r) => setTimeout(r, 50)); } };
