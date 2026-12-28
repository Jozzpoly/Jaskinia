// Las liczy się w osobnym wątku, więc ręka nigdy na niego nie czeka. Spis drzew zostaje co pięć lat, dlatego suwak wieku chodzi po latach, które już były, od razu.
import { Ziemia } from '../ruchy.mjs'; import { zacznij, spis } from './na-wyspie.mjs'; import { mapaWody } from './pogoda.mjs';
export const CO_ILE = 5;
export function robotnik(wyslij, { teraz = () => performance.now(), potem = (f) => setTimeout(f, 0), kawalek = 40 } = {}) {
  let z = null; const oddaj = (rok) => { const s = z.spisy.get(rok).slice(); z.ost = teraz(); wyslij({ nr: z.nr, rok, gotowe: rok === z.cel, spis: s, ms: Math.round(teraz() - z.od) }, [s.buffer]); };
  function krok(q) { if (q !== z) return; const t0 = teraz(); if (!z.swiat) { z.swiat = zacznij(z.ziemia, z.r, z.wym); z.spisy.set(0, spis(z.swiat)); } while (z.swiat.rok < z.cel && teraz() - t0 < kawalek) { z.swiat.dalej(); if (z.swiat.rok % CO_ILE === 0 || z.swiat.rok === z.cel) z.spisy.set(z.swiat.rok, spis(z.swiat)); }
    if (z.spisy.has(z.cel)) { z.chodzi = false; return oddaj(z.cel); } if (z.rosnie && teraz() - z.ost > 110) oddaj(z.swiat.rok - z.swiat.rok % CO_ILE); potem(() => krok(q)); }
  return (m) => { if (m.co === 'woda') { const ziemia = Object.assign(Object.create(Ziemia.prototype), { H: m.H, F: m.F }), o = mapaWody(ziemia, m.deszcz, m.wym); return wyslij({ nr: m.nr, woda: o }, [o.dane.buffer]); }
    if (m.co === 'swiat') { const ziemia = Object.assign(Object.create(Ziemia.prototype), { H: m.H, F: m.F }); z = { nr: m.nr, ziemia, r: m.r, wym: m.wym, cel: m.lat, rosnie: !!m.rosnie, spisy: new Map(), swiat: null, od: teraz(), ost: teraz(), chodzi: true }; krok(z); }
    else if (m.co === 'lat' && z) { z.cel = m.lat; if (z.swiat && z.swiat.rok > z.cel && !z.spisy.has(z.cel)) z.swiat = null; /* rok spoza spisu, wpisany nie suwakiem: świat nie umie się cofać, więc idzie od nasion */ z.nr = m.nr; z.od = teraz(); z.rosnie = true; if (z.spisy.has(z.cel)) oddaj(z.cel); else if (!z.chodzi) { z.chodzi = true; krok(z); } } };
}
