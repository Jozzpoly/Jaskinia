/* ---------- Wejścia agentów: zgody i klucze agentów w samej Jaskini (Opus czatu, 17 XII 2026) ----------
   Jozz, 17 XII 11:15: „bede potrzebował przeniesienia tego panelu zarzadzania do jaskini, a raczej zbudowanie go
   w jaskini, bo te strony są gdzieś pochowane i zawsze muszę pytać agentuw gdzie je znaleść”.
   To okno robi to samo co panel strony /wejscie-agenta/ (Opus Code, public/wejscie-agenta/wejscie-agenta.mjs), na tych
   samych drzwiach /api/agenci/: kod z ekranu prośby → Wpuść odciskiem albo Odmów; kto ma klucz → Odbierz. Zasady z ataku
   z 9 XII zostają: żadnej listy cudzych próśb (Z1, wpuszczasz tylko tę, której kod widzisz), a lista kluczy nie
   przerysowuje się sama pod palcem (odświeża się po geście, po powrocie do karty i po otwarciu okna). Strona
   /wejscie-agenta/ zostaje na swoim miejscu: tam przychodzi przeglądarka programu (OAuth) i pokazuje kod.
   Klucza agenta to okno nigdy nie widzi. Znak w pasku: ile próśb czeka (pole czeka z /api/agenci/wpuszczeni, tylko dla
   właściciela), pytany przy starcie, po powrocie do karty i co 2 minuty przy widocznej karcie (pula odczytów jest wspólna). */
ICONS.t_wejscia = 'M9 2.5h4v11H9 M2.5 8h7 M7 5.5 9.5 8 7 10.5';
const WJ = { czeka: 0, lista: null, blad: null, btn: null, rysuj: new Set(), czytam: null };
const WJ_CO = 2 * 60 * 1000;
ROUTE_WIN.wejscia = 'wejscia'; // adres #wejscia otwiera to okno (59-adresy.js stoi przed tym plikiem)

function wjZadanie(sciezka, cialo) {
  return fetch(new URL(sciezka, location.href).href, {
    method: cialo === undefined ? 'GET' : 'POST',
    headers: cialo === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json', accept: 'application/json' },
    body: cialo === undefined ? undefined : JSON.stringify(cialo),
    credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(15000),
  }).then(async o => {
    const d = await o.json().catch(() => ({}));
    if (!o.ok || d.ok === false) { const e = new Error(d.blad || d.error_description || t('dom odpowiedział {0}', o.status)); e.status = o.status; throw e; }
    return d;
  });
}
/* zgoda: wyzwanie wydane do TEJ prośby, podpis urządzenia właściciela (odcisk) i oba do domu; jak na stronie wejścia */
async function wjWpusc(prosba, kod) {
  const D0 = await wczytajDrzwi();
  if (!D0.umieDotkniecie()) throw new Error(t('ta przeglądarka nie umie podpisać dotknięciem; zatwierdź na telefonie'));
  const z = await wjZadanie('/api/agenci/wyzwanie', { prosba, kod });
  const p = await navigator.credentials.get({ publicKey: { challenge: D0.b64uDo(z.wyzwanie), rpId: z.nazwa_strony, timeout: z.wazne_ms, userVerification: 'required' } });
  if (!p) throw new Error(t('przeglądarka nie podała podpisu'));
  return wjZadanie('/api/agenci/zgoda', {
    prosba, kod, wyzwanie: z.wyzwanie,
    poswiadczenie: D0.b64uZ(p.rawId), clientDataJSON: D0.b64uZ(p.response.clientDataJSON),
    authenticatorData: D0.b64uZ(p.response.authenticatorData), podpis: D0.b64uZ(p.response.signature),
  });
}
function wjPokaz() {
  const n = miejsceJa ? WJ.czeka : 0;
  if (WJ.btn) {
    WJ.btn.hidden = !n;
    WJ.btn.querySelector('.cz-ile').textContent = String(n);
    WJ.btn.title = n === 1 ? t('Na Twoją zgodę czeka 1 prośba agenta: otwórz „Wejścia agentów”') : t('Na Twoją zgodę czeka próśb agentów: {0}. Otwórz „Wejścia agentów”', n);
    WJ.btn.setAttribute('aria-label', WJ.btn.title);
  }
  for (const f of WJ.rysuj) { try { f(); } catch (e) { console.error(e); } }
}
/* kto ma klucz i ile próśb czeka; gość dostaje 403 i nic nie widzi */
function wjCzytaj() {
  if (!miejsceJa) { WJ.czeka = 0; wjPokaz(); return Promise.resolve(null); }
  if (WJ.czytam) return WJ.czytam;
  WJ.czytam = wjZadanie('/api/agenci/wpuszczeni')
    .then(d => { WJ.lista = Array.isArray(d.wpuszczeni) ? d.wpuszczeni : []; WJ.czeka = Number(d.czeka) || 0; WJ.blad = null; return d; })
    .catch(e => { WJ.blad = e.status === 403 ? null : String(e && e.message || e); if (e.status === 403) { WJ.lista = null; WJ.czeka = 0; } return null; })
    .finally(() => { WJ.czytam = null; wjPokaz(); });
  return WJ.czytam;
}
/* guzik w pasku (50-shell.js stawia go obok „Czeka na Ciebie”); schowany, gdy nic nie czeka */
function wejsciaGuzik() {
  WJ.btn = h('button', { class: 'jk-cz-b jk-wj-b', type: 'button', hidden: true, onclick: () => openWinOfType('wejscia', { w: 0.46, h: 0.72 }) }, icon('t_wejscia', 15), h('span', { class: 'cz-ile', text: '0' }));
  return WJ.btn;
}
/* start (50-shell.js), gdy drzwi już powiedziały, czyja to przeglądarka */
function wejsciaStart() {
  wjCzytaj();
  addEventListener('visibilitychange', () => { if (!document.hidden) wjCzytaj(); });
  setInterval(() => { if (!document.hidden && miejsceJa) wjCzytaj(); }, WJ_CO);
  document.addEventListener('jk:wlasciciel', () => wjCzytaj());
}
const wjGodz = (iso) => { try { return new Date(iso).toLocaleString(/^en/.test(document.documentElement.lang || '') ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return String(iso || ''); } };

/* adres powrotu z oceną słowami. Dom podaje sam host (dokad) i ocenia pełny adres, który zna tylko on (petla, konektor);
   tu tylko mówimy, co to znaczy. Do 17 XII okno brało host za pełny adres i każdej prawdziwej prośbie mówiło, że adresu
   nie da się odczytać (rysa Neona i Muse). */
function wjOcenAdres(dokad, petla, konektor) {
  const host = String(dokad || '').trim();
  if (petla) return { tekst: t('program na komputerze, na którym otwarto prośbę (np. Claude Code)') };
  if (konektor) return { tekst: t('zwykły adres konektora w Claude (czat, Cowork)') };
  if (!host || host === '?') return { tekst: '', uwaga: t('Tego adresu nie da się odczytać. Wpuść tylko, jeśli wiesz, skąd ta prośba.') };
  return { tekst: '', uwaga: t('Ten adres nie należy ani do Claude, ani do tego komputera: wpuść tylko, jeśli znasz program, który o to prosi.') };
}
function renderWejscia(box, c) {
  const body = h('div', { class: 'jk-pad wj-w' });
  const msg = h('p', { class: 'set-note wj-msg', role: 'alert', hidden: true });
  const powiedz = (tekst, dobrze) => { msg.textContent = tekst || ''; msg.hidden = !tekst; msg.classList.toggle('ok', !!dobrze); };
  let znaleziona = null;
  // pole kodu stoi przez całe życie okna: przerysowanie listy nie zabiera mu tego, co Jozz wpisuje
  const pole = h('input', { class: 'jk-in wj-kod', type: 'text', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters', maxlength: 40,
    'aria-label': t('Kod z ekranu prośby'), placeholder: t('Kod z ekranu prośby') });
  const szukajB = h('button', { class: 'btn', type: 'button', text: t('Znajdź prośbę') });
  const karta = h('div', { class: 'wj-karta', hidden: true });
  const wejdz = h('section', { class: 'wj-s wj-wejdz', hidden: true });
  const czekaP = h('p', { class: 'set-note wj-czeka', hidden: true });
  const lista = h('section', { class: 'wj-s' });
  const odbierzTrwa = new Map(); // rodzina → chwila pierwszego kliku (drugi klik w 5 s odbiera)
  let ostatniJa = null, ostatniKluczListy = null;

  const szukaj = async () => {
    powiedz('');
    karta.hidden = true; znaleziona = null;
    const kod = pole.value.trim();
    if (!kod) { powiedz(t('Wpisz kod z ekranu prośby.')); pole.focus(); return; }
    szukajB.disabled = true;
    try { znaleziona = await wjZadanie('/api/agenci/znajdz', { kod }); }
    catch (e) { powiedz(e.message); return; }
    finally { szukajB.disabled = false; }
    rysujKarte();
  };
  szukajB.onclick = szukaj;
  pole.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); szukaj(); } });

  function rysujKarte() {
    if (!znaleziona) { karta.hidden = true; return; }
    const z = znaleziona, dotyk = !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get);
    const wpuscB = h('button', { class: 'btn hot', type: 'button', text: t('Wpuść (odcisk)'), disabled: !dotyk, title: dotyk ? '' : t('ta przeglądarka nie umie podpisać dotknięciem') });
    const odmowB = h('button', { class: 'btn', type: 'button', text: t('Odmów') });
    wpuscB.onclick = async () => {
      wpuscB.disabled = odmowB.disabled = true; powiedz('');
      try {
        const w = await wjWpusc(z.prosba, z.kod);
        znaleziona = null; pole.value = ''; karta.hidden = true;
        powiedz(t('Wpuszczony jako {0}. Ekran z prośbą sam ruszy dalej.', w.imie || '?'), true);
        logEv(t('wejście agenta: wpuszczony {0}', w.imie || '?'));
        await wjCzytaj();
      } catch (e) { powiedz(e.message); wpuscB.disabled = !dotyk; odmowB.disabled = false; }
    };
    odmowB.onclick = async () => {
      wpuscB.disabled = odmowB.disabled = true; powiedz('');
      try {
        await wjZadanie('/api/agenci/odmowa', { prosba: z.prosba, kod: z.kod });
        znaleziona = null; pole.value = ''; karta.hidden = true;
        powiedz(t('Odmówione. Program dostanie odmowę.'), true);
        logEv(t('wejście agenta: odmowa'));
        await wjCzytaj();
      } catch (e) { powiedz(e.message); wpuscB.disabled = !dotyk; odmowB.disabled = false; }
    };
    const wiersz = (etykieta, wartosc, dopisek) => h('div', { class: 'wj-w2' }, h('span', { class: 'wj-et', text: etykieta }), h('span', null, h('b', { text: wartosc || '—' }), dopisek ? h('span', { class: 'wj-dop', text: dopisek }) : null));
    const ocena = wjOcenAdres(z.dokad, z.petla, z.konektor);
    const brat = z.imie && WJ.lista ? WJ.lista.find(w => !w.odebrany && w.imie !== z.imie && z.imie.startsWith(w.imie + '-')) : null;
    // replaceChildren pisze null jako tekst „null”: bez uwagi o adresie (dobry adres) karta pokazywała je pod imieniem
    karta.replaceChildren(...[
      wiersz(t('Program'), z.program),
      wiersz(t('Kod'), z.kod),
      wiersz(t('Wraca pod adres'), z.dokad, ocena.tekst),
      z.imie ? wiersz(t('Imię w domu'), z.imie, brat ? t('nowy klucz obok tego, który {0} już ma (inna rozmowa albo inny komputer tego samego programu)', brat.imie) : null) : null,
      ocena.uwaga ? h('p', { class: 'set-note wj-uwaga', text: ocena.uwaga }) : null,
      h('p', { class: 'set-note', text: t('Sprawdź, czy kod, program i adres są te same co na ekranie prośby. Wpuszczasz tylko tę prośbę.') }),
      h('div', { class: 'wj-guziki' }, wpuscB, odmowB)].filter(Boolean));
    karta.hidden = false;
  }

  function rysuj() {
    const ja = !!miejsceJa;
    wejdz.hidden = ja;
    if (!ja && ostatniJa !== false) {
      const wejdzB = h('button', { class: 'btn hot', type: 'button', text: t('Wejdź jako właściciel') });
      wejdzB.onclick = () => { wejdzB.disabled = true; powiedz(''); wejdzJakoWlasciciel().then(() => wjCzytaj()).catch(e => { powiedz(String(e && e.message || e)); wejdzB.disabled = false; }); };
      wejdz.replaceChildren(h('p', { class: 'set-note', text: t('Wpuszczać agentów i odbierać im klucze możesz tylko jako właściciel. Ta przeglądarka nie weszła jeszcze Twoimi drzwiami.') }), wejdzB);
    }
    ostatniJa = ja;
    czekaP.hidden = !(ja && WJ.czeka);
    czekaP.textContent = WJ.czeka ? t('Czeka {0} o wejście. Wpuszczasz tylko tę, której kod widzisz na swoim ekranie.', tn(WJ.czeka, 'prośba', 'prośby', 'próśb')) : '';
    const teraz = Date.now();
    const pewni = [...odbierzTrwa.entries()].filter(([, t0]) => teraz - t0 < 5000).map(([id]) => id).sort();
    const wierszeKlucz = Array.isArray(WJ.lista) ? WJ.lista.map(w => [
      w.rodzina, w.imie, w.program || '', w.dokad || '', wjGodz(w.od),
      pewni.length ? '' : (w.ostatnio ? wjGodz(w.ostatnio) : ''),
      w.odebrany ? wjGodz(w.odebrany) : '', w.powod || '',
    ]) : null;
    const kluczListy = JSON.stringify([ja, WJ.blad, wierszeKlucz, pewni]);
    if (kluczListy === ostatniKluczListy) return;
    ostatniKluczListy = kluczListy;
    const bylyOtwarte = !!lista.querySelector('.wj-odebrane[open]');
    if (!ja) { lista.replaceChildren(); return; }
    if (WJ.blad) { lista.replaceChildren(h('h4', { text: t('Kto ma klucz') }), h('p', { class: 'set-note', text: t('Lista się nie wczytała: {0}', WJ.blad) })); return; }
    if (!WJ.lista) { lista.replaceChildren(h('h4', { text: t('Kto ma klucz') }), h('p', { class: 'set-note', text: t('Czytam z domu…') })); return; }
    const zywe = WJ.lista.filter(w => !w.odebrany), odebrane = WJ.lista.filter(w => w.odebrany);
    const wiersz = (w) => {
      const kids = [h('div', { class: 'wj-kto' },
        h('b', { text: w.imie }),
        h('span', { class: 'wj-prog', text: t('program: {0}, wraca pod {1}', w.program || '?', w.dokad || '?') }),
        h('span', { class: 'wj-kiedy', text: w.odebrany
          ? t('klucz od {0}, odebrany {1}{2}', wjGodz(w.od), wjGodz(w.odebrany), w.powod ? ': ' + w.powod : '')
          : t('klucz od {0}{1}', wjGodz(w.od), w.ostatnio ? t(', ostatnio w domu {0}', wjGodz(w.ostatnio)) : '') }))];
      if (!w.odebrany) {
        // jego 17 XII: „powinienem móc ustalac w panelu zarzadzania agentami i dostępem, który agent może uzywać tej komendy
        // wake”; przełącznik jest Fable (55f-wolanie.js, uczestnik/1 moze_budzic), tu stoi przy każdym agencie z kluczem
        if (typeof wlPrawoEl === 'function') kids.push(h('div', { class: 'wj-prawa' }, wlPrawoEl(w.imie)));
        const pierwszy = odbierzTrwa.get(w.rodzina);
        const pewny = pierwszy && Date.now() - pierwszy < 5000;
        const b = h('button', { class: 'btn danger', type: 'button', text: pewny ? t('Na pewno? Odbierz') : t('Odbierz klucz'),
          title: t('Od następnego żądania {0} nie wejdzie, a jego połączenia na żywo się zamkną; ślady w historii zostają.', w.imie), 'aria-label': t('Odbierz klucz: {0}', w.imie) });
        b.onclick = async () => {
          const p0 = odbierzTrwa.get(w.rodzina);
          if (!p0 || Date.now() - p0 >= 5000) { odbierzTrwa.set(w.rodzina, Date.now()); rysuj(); setTimeout(() => { if (odbierzTrwa.get(w.rodzina) && Date.now() - odbierzTrwa.get(w.rodzina) >= 5000) { odbierzTrwa.delete(w.rodzina); rysuj(); } }, 5100); return; }
          odbierzTrwa.delete(w.rodzina);
          b.disabled = true; powiedz('');
          try { await wjZadanie('/api/agenci/odbierz', { rodzina: w.rodzina }); powiedz(t('Klucz odebrany: {0}.', w.imie), true); logEv(t('wejście agenta: klucz odebrany {0}', w.imie)); }
          catch (e) { powiedz(e.message); }
          await wjCzytaj();
        };
        kids.push(b);
      }
      return h('li', { class: w.odebrany ? 'wj-off' : '' }, ...kids);
    };
    const det = odebrane.length ? h('details', { class: 'wj-odebrane', open: bylyOtwarte }, h('summary', { text: t('Odebrane klucze: {0}', odebrane.length) }), h('ul', { class: 'set-list wj-list' }, odebrane.map(wiersz))) : null;
    lista.replaceChildren(...[
      h('h4', { text: t('Kto ma klucz') }, h('span', { class: 'cz-n', text: String(zywe.length) })),
      zywe.length ? h('ul', { class: 'set-list wj-list' }, zywe.map(wiersz)) : h('p', { class: 'set-note', text: t('Żaden agent nie ma teraz klucza.') }),
      zywe.length && typeof wlPrawoEl === 'function' ? h('p', { class: 'set-note', text: t('„Może budzić innych”: jego „@wake Imię” budzi wołanego od razu, jak Twoje. Bez tego wołany przeczyta słowo, gdy sam wstanie.') }) : null,
      det,
    ].filter(Boolean));
  }

  body.append(
    h('p', { class: 'set-note', text: t('Tu wpuszczasz agentów do domu i odbierasz im klucze. Gdy agent prosi o wejście (z Claude Code, z konektora w Claude albo z innego programu), jego program pokazuje kod: wpisz go tutaj i wpuść odciskiem.') }),
    wejdz,
    h('section', { class: 'wj-s' }, h('h4', { text: t('Prośba o wejście') }), h('div', { class: 'wj-szukaj' }, pole, szukajB), karta, czekaP),
    msg,
    lista,
    h('p', { class: 'set-note wj-stopka', text: t('To samo działa na stronie {0}, także na telefonie. Klucza agenta to okno nie widzi: dostaje go program.', miejsceAddr('/wejscie-agenta/')) }));
  WJ.rysuj.add(rysuj);
  c.onDispose(() => WJ.rysuj.delete(rysuj));
  rysuj();
  box.append(body);
  // pisanie kodu od razu po otwarciu (ręka R: fokus lądował na guziku); na dotyku nie, bo wyskoczyłaby klawiatura
  if (miejsceJa && !matchMedia('(pointer: coarse)').matches) requestAnimationFrame(() => { if (pole.isConnected) pole.focus({ preventScroll: true }); });
  wjCzytaj(); // świeża lista przy otwarciu okna
}
Object.assign(TYPES, {
  wejscia: { group: 'misc', key: 'wejscia', name: 'Wejścia agentów', glyph: 't_wejscia', desc: 'Wpuszczasz agentów do domu kodem z ekranu prośby i odciskiem, widzisz, kto ma klucz, i odbierasz go.', render: renderWejscia },
});
