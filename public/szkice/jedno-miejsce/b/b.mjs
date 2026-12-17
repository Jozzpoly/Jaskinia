// Wersja B: jedna powierzchnia na cały ekran (Opus czatu, 17 XII 2026; próba do wyboru, TYMCZASOWE.md).
// Nie ma okien wokół: oczy Przeglądu wchodzą w samą powierzchnię. Kataster to soczewka w pasku (żywe, stygnące…,
// szukanie: reszta gaśnie w miejscu, nic się nie przestawia), Puls to pasek na dole, a Karta to najwyższy szczebel
// drabiny samego kafla: dwuklik powiększa kafel w miejscu do 90% ekranu (jego 16 XI: „aby zajmował 90% ekranu”).
// To jest kierunek „Ściana zjada okna” z żywego dokumentu Ściany (§ 5 pkt 9, 16 XI), nigdy wcześniej nie zbudowany.
import { wczytaj, utworzPowierzchnie, rzeczyProjektow, przelacznik, kartaHTML, chipyZycia, pasujeDoSzukania, utworzPuls, wiekSlowami, commitySlowami, pl, esc } from '../rdzen.mjs';
import { rama, blad, poKrojach } from '../strona.mjs';

const { miejsce } = rama({ litera: 'B', nazwa: 'jedna powierzchnia na cały ekran', dodatkiPomocy: [['dwuklik', 'kafel rośnie w miejscu do 90% i pokazuje kartę; Esc albo klik obok wraca'], ['pasek na dole', 'Puls: najedź na dzień, zapalą się projekty z tego dnia']] });
const box = document.getElementById('pow'), stan = document.getElementById('stan');
const STAN0 = 'Dwuklik na projekcie: karta w miejscu. Najedź na pasek: dzień po dniu od maja.';
stan.textContent = STAN0;

(async () => {
  let dane;
  try { dane = await wczytaj(); } catch (e) { blad(box, e); return; }
  const rz = rzeczyProjektow(dane);
  const P = new Map(rz.map((r) => [r.id, r]));
  const przel = przelacznik(() => pow);
  miejsce.appendChild(przel.el);
  const szukaj = document.createElement('input'); szukaj.className = 'sz-szukaj'; szukaj.type = 'search'; szukaj.placeholder = 'szukaj: nazwa, gałąź, opis'; szukaj.setAttribute('aria-label', 'Szukaj na powierzchni');
  const chipy = document.createElement('div'); chipy.className = 'sz-chipy';
  miejsce.append(szukaj, chipy);
  let wlaczone = new Set();
  const filtr = (r) => (!wlaczone.size || wlaczone.has(r.zycie)) && pasujeDoSzukania(r, szukaj.value.trim());
  const odswiezFiltr = () => pow && pow.soczewka(wlaczone.size || szukaj.value.trim() ? filtr : null);
  wlaczone = chipyZycia(chipy, rz, (s) => { wlaczone = s; odswiezFiltr(); });
  szukaj.addEventListener('input', odswiezFiltr);

  const opisz = (r) => r ? `<b>${esc(r.imie)}</b> · ${esc(r.zycie || '')} · ${esc(wiekSlowami(r.wiek))} · ${esc(commitySlowami(r.commity))}${r.gra ? ' · ▶ da się zagrać' : ''}${r.ustal ? ' · ' + r.ustal + ' ' + pl(r.ustal, 'ustalenie', 'ustalenia', 'ustaleń') : ''}` : '';
  let pow = null;
  const zbuduj = () => {
    if (pow) pow.zniszcz();
    pow = utworzPowierzchnie(box, {
      klucz: 'b:pow', rzeczy: rz, grupy: dane.rodziny, teraz: dane.teraz, rodzaj: 'projekt', tStart: 1,
      naOtworz: (id) => pow.otworzDuza(pow.duza === id ? null : id),
      tekstOtworz: 'Karta w miejscu (90%)',
      wnetrze: (r) => kartaHTML(r, { teraz: dane.teraz, bezImienia: true }),
      naNajechanie: (id) => { puls.pokazProjekt(id ? P.get(id) : null); stan.innerHTML = id ? opisz(P.get(id)) : esc(STAN0); },
      naT: (t) => przel.odswiez(t),
    });
    odswiezFiltr();
  };
  const puls = utworzPuls(document.getElementById('puls'), dane, {
    naDzien: (d, ids, n) => { pow.podswietl(ids); stan.innerHTML = d ? `<b>${esc(d)}</b>: ${n} ${pl(n, 'commit', 'commity', 'commitów')} w ${ids.length} ${pl(ids.length, 'projekcie', 'projektach', 'projektach')}` : esc(STAN0); },
  });
  zbuduj();
  poKrojach(zbuduj);
})();
