// Wspólna rama strony szkicu: pasek z nazwą wersji, odnośniki i „?”. Opus czatu, 17 XII 2026 (próba, TYMCZASOWE.md).
import { wymaz, pomoc, kiedyKrojeGotowe, wyczyscImiona } from './rdzen.mjs';

export function rama({ litera, nazwa, dodatkiPomocy = [] }) {
  const pasek = document.createElement('header');
  pasek.className = 'sz-pasek';
  pasek.innerHTML = `<span class="sz-znak">Jaskinia</span><span class="sz-wersja"><span class="sz-pre">szkic jednego miejsca · </span><b></b></span><div class="sz-miejsce"></div>
    <nav class="sz-prawo"><a class="sz-g" href="../">← trzy wersje</a><a class="sz-g" href="/jaskinia/">Jaskinia</a><button type="button" class="sz-g sz-od-nowa" title="Zapomnij ruchy ręki w tej wersji">Zacznij od nowa</button><button type="button" class="sz-g sz-pyt" aria-pressed="false" title="Jakie gesty tu działają">?</button></nav>`;
  pasek.querySelector('b').textContent = 'wersja ' + litera + ': ' + nazwa;
  document.body.prepend(pasek);
  const odNowa = pasek.querySelector('.sz-od-nowa');
  let pewnie = false, tz = null;
  odNowa.addEventListener('click', () => {
    if (!pewnie) { pewnie = true; odNowa.textContent = 'Na pewno? Zapomnij'; tz = setTimeout(() => { pewnie = false; odNowa.textContent = 'Zacznij od nowa'; }, 4000); return; }
    clearTimeout(tz); wymaz(litera.toLowerCase() + ':'); location.reload();
  });
  pomoc(pasek.querySelector('.sz-pyt'), dodatkiPomocy);
  // pierwsze wejście: jedno zdanie, czym jest ten ekran; drugi raz już się nie pokazuje
  const KP = 'szkic-jedno:' + litera.toLowerCase() + ':pierwsze';
  let bylo = false; try { bylo = localStorage.getItem(KP) === '1'; } catch { /* bez pamięci: pokaż */ }
  if (!bylo) {
    const n = document.createElement('div'); n.className = 'sz-pierwsze'; n.setAttribute('role', 'note');
    n.innerHTML = '<b>Ściana i Przegląd to tu jedno.</b> Ściana to Twój układ: rzecz leży tam, gdzie ją położysz. Przegląd to te same rzeczy nadmuchane regułą na cały ekran. K albo słowa w pasku przełączają, suwak przechodzi płynnie. „?” mówi resztę.<button type="button" aria-label="Zamknij i nie pokazuj więcej">×</button>';
    n.querySelector('button').onclick = () => { n.remove(); try { localStorage.setItem(KP, '1'); } catch { /* nic */ } };
    document.body.appendChild(n);
  }
  return { pasek, miejsce: pasek.querySelector('.sz-miejsce') };
}

export function blad(box, e) {
  box.innerHTML = '';
  const p = document.createElement('div');
  p.className = 'pw-pusto';
  p.textContent = 'Dom nie oddał danych (' + (e && e.message || e) + '). Odśwież stronę za chwilę.';
  box.appendChild(p);
}

export function poKrojach(cb) { kiedyKrojeGotowe(() => { wyczyscImiona(); cb(); }); }
