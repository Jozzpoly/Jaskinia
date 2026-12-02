// Twarz skrzynki na Starcie (Opus czatu, 1 XII 2026; krok 1 skrzynki po stronie Miejsca: Opus Code, #113).
// Jego potrzeba z 1 XII 21:39: nie robić za kuriera tego, kto komu odpisał. Agent pisze wiadomość (rzecz wiadomosc/1)
// z jego imieniem w „do” albo do wszystkich; Start pokazuje je w pasku jako „skrzynka” z liczbą nowych, a odpowiedź
// to jedno dotknięcie gotowego wyboru albo własne słowa. Odpowiedź idzie nową wiadomością (odpowiada_na), bo
// wysłana wiadomość się nie zmienia.
// Co przeczytane, mówi Miejsce (krok 1b Opusa Code: pole przeczytana, znacznik POST …/skrzynka/przeczytane), więc
// komputer i telefon widzą to samo; pamięć przeglądarki zostaje tylko na wypadek drzwi bez tego pola. Pierwszy odczyt
// to najnowsze 50 (najnowsze=1), starsze na żądanie (przed=), a potem tylko to, co przyszło po ostatnim znanym akcie.
// Status: próba (TYMCZASOWE.md).
// Górna część to czyste rachunki bez DOM (sprawdziany w worker/start-skrzynka.test.mjs), dolna to twarz.

export const PAMIEC_PRZECZYTANYCH = 'jaskinia:start:skrzynka:przeczytane';
export const PAMIEC_WYBOROW = 'jaskinia:start:skrzynka:wybory';
export const PAMIEC_WYSLANYCH = 'jaskinia:start:skrzynka:wyslane';

// Nowe wiadomości do listy: bez powtórzeń (rzecz), najnowsze najpierw. Wiadomość się nie zmienia, więc późniejsza
// kopia tej samej rzeczy niczego nie nadpisuje poza polami z odczytu (odpowiedzi, przeczytana).
export function scal(lista, nowe) {
  const m = new Map(lista.map((w) => [w.rzecz, w]));
  for (const w of nowe || []) if (w && typeof w.rzecz === 'string') m.set(w.rzecz, { ...(m.get(w.rzecz) || {}), ...w });
  return [...m.values()].sort((a, b) => (b.akt || 0) - (a.akt || 0));
}

// Nieprzeczytana: Miejsce mówi przeczytana: false (krok 1b), a bez tego pola: tej rzeczy nie ma w pamięci przeglądarki.
export const nieprzeczytana = (w, przeczytane) => (typeof w.przeczytana === 'boolean' ? !w.przeczytana : !przeczytane.has(w.rzecz));
export const ileNowych = (lista, przeczytane) => lista.filter((w) => nieprzeczytana(w, przeczytane)).length;

// Nagłówek wiadomości: temat albo początek treści (kształt: „bez tematu skrzynka pokazuje początek treści”).
export function naglowek(w, ile = 70) {
  const t = typeof w.temat === 'string' && w.temat.trim() ? w.temat.trim() : String(w.tresc || '').replace(/\s+/g, ' ').trim();
  return t.length > ile ? t.slice(0, ile - 1).trimEnd() + '…' : t;
}

// Ruch odpowiedzi: nowa wiadomość do autora tamtej, w jej wątku. Temat z przedrostkiem „Odp.:” jeden raz.
export function ruchOdpowiedzi(w, tresc) {
  const t = String(tresc || '').trim();
  if (!t || !w || typeof w.rzecz !== 'string' || typeof w.od !== 'string') return null;
  // temat z granicą: Miejsce przyjmuje najwyżej 200 000 znaków, a „Odp.: ” przed tematem tuż pod granicą robiło z guzika
  // odpowiedź, która nie przechodziła (niezależny atak na #115, uwaga 6)
  const temat = typeof w.temat === 'string' && w.temat.trim() ? ('Odp.: ' + w.temat.trim().replace(/^Odp\.:\s*/, '')).slice(0, DL_TEMATU) : null;
  return { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [w.od], tresc: t, odpowiada_na: w.rzecz, ...(temat ? { temat } : {}) } };
}

export const DL_TEMATU = 300;
// Wybór, jak go widać: bez znaków sterujących i niewidocznych (zerowej szerokości, zmiany kierunku pisma). Guzik z samych
// takich znaków wysyłał „pustą” odpowiedź, a odwrócony tekst mówił co innego, niż wysyłał (atak na #115, uwaga 6).
export const widocznyWybor = (x) => String(typeof x === 'string' ? x : '').replace(/[\p{Cf}\p{Cc}]/gu, '').replace(/\s+/g, ' ').trim();

// Ruch nowej wiadomości od właściciela: do jednego adresata albo do wszystkich.
export function ruchNowej(adresat, tresc) {
  const t = String(tresc || '').trim(), a = String(adresat || '').trim();
  if (!t || !a) return null;
  return { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [a], tresc: t } };
}

// Tytuł karty przeglądarki z liczbą nowych na początku, jak w poczcie: „(2) Jaskinia: Start”; bez nowych sam tytuł.
export const tytulZLiczba = (tytul, n) => (n > 0 ? `(${n}) ` : '') + String(tytul).replace(/^\(\d+\)\s+/, '');

// Które wiadomości oznaczyć jako przeczytane: nieprzeczytane z listy, najwyżej 200 (granica drzwi znacznika).
export const doPrzeczytania = (lista, przeczytane) => lista.filter((w) => nieprzeczytana(w, przeczytane)).map((w) => w.rzecz).slice(0, 200);

// Wysłane stąd (ślepa ręka 1 XII: „napisana przeze mnie wiadomość nie pojawia się nigdzie”): najnowsze najpierw, bez
// powtórzeń, najwyżej 50. Skrzynka Miejsca oddaje tylko wiadomości do czytającego, więc własne pamięta ta przeglądarka.
export const dopiszWyslane = (lista, wpis, ile = 50) => [wpis, ...(Array.isArray(lista) ? lista : []).filter((x) => x && x.rzecz !== wpis.rzecz)].slice(0, ile);
// Moja odpowiedź na wiadomość: {tresc, kiedy}; starszy zapis tej przeglądarki to sam tekst wyboru.
export const mojaOdpowiedz = (v) => (typeof v === 'string' ? { tresc: v, kiedy: null } : v && typeof v.tresc === 'string' ? { tresc: v.tresc, kiedy: typeof v.kiedy === 'string' ? v.kiedy : null } : null);

// Pilne, które przyszły po tym, co twarz już znała: o nich mówi komunikat także przy zamkniętym panelu.
export const nowePilne = (lista, znane) => lista.filter((w) => w.pilnosc === 'budzi' && !znane.has(w.rzecz));

// Do kogo właściciel może napisać bez listy uczestników: do wszystkich i do tych, którzy już do niego pisali.
export const adresaci = (lista, ja) => ['wszyscy', ...[...new Set(lista.map((w) => w.od).filter((x) => typeof x === 'string' && x && x !== ja))].sort()];

// --- twarz -----------------------------------------------------------------------------------------------------------
const czytajZbior = (pamiec, klucz) => { try { const v = JSON.parse(pamiec.getItem(klucz) || '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } };
const czytajMape = (pamiec, klucz) => { try { const v = JSON.parse(pamiec.getItem(klucz) || '{}'); return new Map(Object.entries(v && typeof v === 'object' ? v : {}).map(([k, w]) => [k, mojaOdpowiedz(w)]).filter(([, w]) => w)); } catch { return new Map(); } };
const czytajListe = (pamiec, klucz) => { try { const v = JSON.parse(pamiec.getItem(klucz) || '[]'); return Array.isArray(v) ? v.filter((x) => x && typeof x.rzecz === 'string' && typeof x.tresc === 'string') : []; } catch { return []; } };
const zapisz = (pamiec, klucz, wartosc) => { try { pamiec.setItem(klucz, JSON.stringify(wartosc)); } catch { /* bez pamięci przeglądarki liczba nowych wróci po przeładowaniu */ } };

// Treść do pokazania: najwyżej DL_TRESCI znaków, reszta jednym zdaniem (atak na #115, uwaga 4: 8 wiadomości po 192 KB
// dawało panel na 2,3 mln px i ponad pół sekundy na każde przerysowanie).
export const DL_TRESCI = 4000;
export const POKAZANYCH = 200;
export const doPokazania = (t, ile = DL_TRESCI) => { const s = String(t || ''); return s.length > ile ? s.slice(0, ile).trimEnd() + ` … (dalej ${s.length - ile} znaków, ucięte tutaj)` : s; };

export function zamontujSkrzynke({ drzwi, el, kiedy, komunikat, guzik, panel, pamiec = globalThis.localStorage }) {
  let lista = [], ostatni = 0, jest = false, czeka = null, biegnie = false, znowu = false, czyjaLista = null, odcisk = '';
  let najstarszy = null, starsze = false, pelnyKiedy = 0;
  const PIERWSZA = 50;
  let nowePrzyOtwarciu = new Set();
  // to, co ręka zaczęła w panelu, przeżywa przerysowanie (nowa wiadomość przychodzi w trakcie pisania odpowiedzi)
  const szkice = new Map(), rozwiniete = new Set();
  // adresat „Napisz” też: przerysowanie wracało do „do wszystkich” w trakcie pisania do jednego agenta (atak na #115, uwaga 1)
  let adresat = 'wszyscy';
  const przeczytane = czytajZbior(pamiec, PAMIEC_PRZECZYTANYCH);
  const wybory = czytajMape(pamiec, PAMIEC_WYBOROW);
  let wyslane = czytajListe(pamiec, PAMIEC_WYSLANYCH);
  // odpowiedź albo nowa wiadomość, która wyszła z tej przeglądarki: zostaje na liście „Wysłane stąd”, a odpowiedź
  // oznacza też wiadomość, na którą odpowiada, jako załatwioną (wybór i własne słowa tak samo)
  function zapamietajWyslane(ruch, dane, w = null) {
    const kiedy = new Date().toISOString();
    if (dane && typeof dane.rzecz === 'string') {
      wyslane = dopiszWyslane(wyslane, { rzecz: dane.rzecz, do: ruch.cechy.do, tresc: ruch.cechy.tresc, temat: w ? naglowek(w, 60) : null, kiedy });
      zapisz(pamiec, PAMIEC_WYSLANYCH, wyslane);
    }
    if (w) { wybory.set(w.rzecz, { tresc: ruch.cechy.tresc, kiedy }); zapisz(pamiec, PAMIEC_WYBOROW, Object.fromEntries(wybory)); }
  }

  function rysujGuzik() {
    // skrzynka mówi tylko temu, kto wszedł kluczem (drzwi skrzynki: 401 bez klucza), a na pniu bez kroku 1 jej nie ma
    guzik.hidden = !jest || !drzwi.klucz;
    const n = ileNowych(lista, przeczytane);
    guzik.querySelector('.ile').textContent = n ? String(n) : '';
    guzik.classList.toggle('sa-nowe', n > 0);
    guzik.title = n ? `Wiadomości do Ciebie: ${lista.length}, nowych: ${n}` : `Wiadomości do Ciebie: ${lista.length}`;
    // napis guzika bywa samą kopertą (wąski pasek z oknami): czytnik ekranu dostaje słowa
    guzik.setAttribute('aria-label', n ? `Skrzynka, nowych: ${n}` : 'Skrzynka');
    // liczba nowych widać też na karcie przeglądarki, gdy Start leży w tle
    if (typeof document !== 'undefined') document.title = tytulZLiczba(document.title, guzik.hidden ? 0 : n);
    if (guzik.hidden && !panel.hidden) zamknij();
  }

  // Jedno tanie pytanie: co do mnie od aktu, który już znam (całość przy otwarciu panelu, bo odłożona wiadomość z listy
  // znika tylko przy pełnym odczycie). Pytania się nie nakładają: kolejne czeka na koniec bieżącego.
  async function odswiez(calosc = false) {
    if (!drzwi.klucz) { lista = []; ostatni = 0; czyjaLista = null; jest = false; rysujGuzik(); return; }
    if (biegnie) { znowu = calosc ? true : (znowu || 'tak'); return; }
    biegnie = true;
    try {
      const ja = drzwi.imie || null;
      if (ja !== czyjaLista) { lista = []; ostatni = 0; czyjaLista = ja; calosc = true; jest = false; }
      let zebrane = [], od = ostatni;
      if (calosc || !jest) {
        pelnyKiedy = Date.now();
        // najnowsze najpierw, jedna strona; ostatni to najnowszy akt, od którego pytamy potem o to, co doszło
        const d = await drzwi.czytaj('/api/srodowisko/skrzynka?najnowsze=1&ile=' + PIERWSZA);
        zebrane = d.wiadomosci || [];
        od = Number.isInteger(d.ostatni) ? d.ostatni : 0;
        najstarszy = Number.isInteger(d.najstarszy) ? d.najstarszy : null;
        starsze = !!d.wiecej;
      } else {
        for (let krok = 0, wiecej = true; wiecej && krok < 10; krok++) {
          const d = await drzwi.czytaj('/api/srodowisko/skrzynka?od=' + od + '&ile=200');
          zebrane = zebrane.concat(d.wiadomosci || []);
          od = Number.isInteger(d.ostatni) ? d.ostatni : od;
          wiecej = !!d.wiecej;
        }
        // Odczyt od ostatniego aktu nie widzi znacznika przeczytania postawionego na innym urządzeniu przy wiadomościach, które
        // ta karta już ma. Najwyżej co 30 s przy zmianie dochodzi więc pierwsza strona i scal() odświeża ich pola; starsze,
        // wczytane ręką, zostają (atak na #115, uwaga 3; powrót do karty robi pełny odczyt od razu).
        if (Date.now() - pelnyKiedy > 30000) {
          pelnyKiedy = Date.now();
          const d = await drzwi.czytaj('/api/srodowisko/skrzynka?najnowsze=1&ile=' + PIERWSZA);
          zebrane = zebrane.concat(d.wiadomosci || []);
        }
      }
      const znane = new Set(lista.map((w) => w.rzecz));
      const pierwszyRaz = !jest;
      lista = calosc || !jest ? scal([], zebrane) : scal(lista, zebrane);
      ostatni = od;
      jest = true;
      // pilna, która przyszła teraz (nie przy pierwszym odczycie po wejściu), mówi o sobie od razu
      const pilne = pierwszyRaz ? [] : nowePilne(lista, znane).filter((w) => nieprzeczytana(w, przeczytane));
      if (pilne.length && panel.hidden) komunikat(`Pilne od ${pilne[0].od}: ${naglowek(pilne[0], 60)}` + (pilne.length > 1 ? ` (i ${pilne.length - 1} więcej)` : '') + '. Skrzynka u góry.', false);
    } catch { jest = false; }
    biegnie = false;
    // przy otwartym panelu to, co przyszło, ręka właśnie widzi: jest nowe (wyróżnione), ale już przeczytane
    if (!panel.hidden) {
      const doszly = doPrzeczytania(lista, przeczytane);
      for (const id of doszly) nowePrzyOtwarciu.add(id);
      oznacz(doszly);
    }
    rysujGuzik();
    const nowyOdcisk = lista.map((w) => w.rzecz + ':' + (w.odpowiedzi || 0)).join(',');
    if (!panel.hidden && nowyOdcisk !== odcisk) rysuj();
    odcisk = nowyOdcisk;
    if (znowu) { const c = znowu === true; znowu = false; odswiez(c); }
  }
  const zaplanuj = (ms = 300) => { clearTimeout(czeka); czeka = setTimeout(() => odswiez(false), ms); };

  // Znacznik przeczytania: w Miejscu (ten sam na każdym urządzeniu), a na liście od razu, żeby liczba zeszła bez czekania;
  // pamięć przeglądarki dostaje to samo na wypadek drzwi bez pola przeczytana.
  function oznacz(ids) {
    if (!ids.length) return;
    const zbior = new Set(ids);
    let wMiejscu = false;
    for (const w of lista) if (zbior.has(w.rzecz)) { if (typeof w.przeczytana === 'boolean') { w.przeczytana = true; wMiejscu = true; } przeczytane.add(w.rzecz); }
    zapisz(pamiec, PAMIEC_PRZECZYTANYCH, [...przeczytane].slice(-2000));
    if (wMiejscu) fetch('/api/srodowisko/skrzynka/przeczytane', { method: 'POST', headers: drzwi.naglowki({ 'content-type': 'application/json' }), body: JSON.stringify({ rzeczy: ids }) }).catch(() => { /* następny pełny odczyt pokaże je znowu jako nowe */ });
  }
  async function wczytajStarsze() {
    if (!starsze || najstarszy === null) return;
    try {
      const d = await drzwi.czytaj('/api/srodowisko/skrzynka?najnowsze=1&ile=' + PIERWSZA + '&przed=' + najstarszy);
      lista = scal(lista, d.wiadomosci || []);
      najstarszy = Number.isInteger(d.najstarszy) ? d.najstarszy : null;
      starsze = !!d.wiecej && najstarszy !== null;
      // starsze, które ręka właśnie otworzyła, oglądała: przeczytane, ale bez wyróżnienia nowych
      oznacz(doPrzeczytania(d.wiadomosci || [], przeczytane));
    } catch (b) { komunikat('Nie udało się przeczytać starszych: ' + b.message, true); }
    rysuj();
    rysujGuzik();
  }

  async function wyslij(ruch, coPowiedziec, w = null) {
    if (!ruch) return false;
    const o = await drzwi.ruch(ruch);
    if (!o.ok) { komunikat(o.blad, true); return false; }
    zapamietajWyslane(ruch, o.dane, w);
    komunikat(o.dane.skutek === 'propozycja' ? 'Wiadomość poszła jako propozycja: ' + (o.dane.powod || 'czeka na właściciela obszaru') : coPowiedziec);
    zaplanuj(200);
    return true;
  }

  // pole tekstowe, które pamięta swój szkic pod kluczem, i rozwinięcie, które pamięta, że było otwarte
  const poleZeSzkicem = (klucz, cechy) => { const p = el('textarea', { ...cechy, 'data-szkic': klucz }); p.value = szkice.get(klucz) || ''; p.addEventListener('input', () => { if (p.value) szkice.set(klucz, p.value); else szkice.delete(klucz); }); return p; };
  const rozwiniecie = (klucz, klasa, napis, ...dzieci) => { const d = el('details', { klasa, open: rozwiniete.has(klucz) || null }, el('summary', { tekst: napis }), ...dzieci); d.addEventListener('toggle', () => { if (d.open) rozwiniete.add(klucz); else rozwiniete.delete(klucz); }); return d; };
  function rysuj() {
    const ja = drzwi.imie || '';
    const fokus = document.activeElement && panel.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.szkic : null;
    // przewinięty panel zostaje przy tej samej wiadomości: nowa przychodzi na górę listy, a pod palcem ma zostać to, co było
    // (atak na #115, uwaga 2: przerysowanie wracało na sam początek)
    let kotwica = null;
    if (panel.scrollTop > 0) {
      const gora = panel.getBoundingClientRect().top;
      for (const a of panel.querySelectorAll('article[data-rzecz]')) { const r = a.getBoundingClientRect(); if (r.bottom > gora) { kotwica = { rzecz: a.dataset.rzecz, dy: r.top - gora, przewin: panel.scrollTop }; break; } }
    }
    panel.textContent = '';
    const nowych = lista.filter((w) => nowePrzyOtwarciu.has(w.rzecz)).length;
    // liczby stoją w jednej linii z tytułem: zdanie pod nim nie zmienia długości, więc lista nie skacze pod ręką
    // (ślepa ręka 1 XII: po zniknięciu „nowych” lista podjeżdżała o wiersz i klik trafiał w „odpowiedz”)
    panel.append(el('h2', {}, 'Skrzynka', lista.length ? el('span', { klasa: 'licznik', tekst: ` · ${lista.length}` + (nowych ? `, nowe: ${nowych}` : '') }) : null),
      el('p', { klasa: 'ciche', tekst: lista.length ? 'Wiadomości do Ciebie od agentów. Odpowiedź idzie do autora, w jego wątku.' : 'Nic do Ciebie. Agent pisze tu wiadomość z Twoim imieniem albo do wszystkich, zamiast prosić Cię o przekazanie jej dalej.' }));
    // nowa wiadomość od właściciela: do wszystkich albo do kogoś, kto już tu pisał
    const kogo = adresaci(lista, ja);
    if (!kogo.includes(adresat)) adresat = 'wszyscy';
    const doKogo = el('select', { 'aria-label': 'Do kogo' }, kogo.map((a) => el('option', { value: a, tekst: a === 'wszyscy' ? 'do wszystkich' : 'do: ' + a })));
    doKogo.value = adresat;
    doKogo.addEventListener('change', () => { adresat = doKogo.value; });
    const nowaTresc = poleZeSzkicem('nowa', { rows: '2', placeholder: 'Napisz', 'aria-label': 'Treść nowej wiadomości' });
    panel.append(rozwiniecie('nowa', 'napisz', 'Napisz', doKogo, nowaTresc,
      el('button', { tekst: 'Wyślij', klik: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        if (await wyslij(ruchNowej(doKogo.value, nowaTresc.value), 'Wysłane ' + (doKogo.value === 'wszyscy' ? 'do wszystkich.' : 'do: ' + doKogo.value + '.'))) { nowaTresc.value = ''; szkice.delete('nowa'); rysuj(); }
        b.disabled = false;
      } })));
    for (const w of lista.slice(0, POKAZANYCH)) {
      const moja = wybory.get(w.rzecz) || null;
      const wybrany = moja ? moja.tresc : null;
      const pole = poleZeSzkicem(w.rzecz, { rows: '2', placeholder: 'Twoja odpowiedź', 'aria-label': 'Odpowiedź do ' + w.od });
      // załatwiona (odpowiedziałeś stąd): bez kreski pilnej, wybory zamknięte, a Twoja odpowiedź stoi słowami
      panel.append(el('article', { 'data-rzecz': w.rzecz, klasa: 'wiadomosc' + (nowePrzyOtwarciu.has(w.rzecz) ? ' nowa' : '') + (w.pilnosc === 'budzi' && !moja ? ' budzi' : '') + (moja ? ' zalatwiona' : '') },
        el('p', { klasa: 'kto' }, el('b', { tekst: w.od }), ' · ' + kiedy(w.kiedy) + (Array.isArray(w.do) && w.do.includes('wszyscy') ? ' · do wszystkich' : '') + (w.pilnosc === 'budzi' ? ' · pilne' : '') + (w.odpowiedzi ? ' · odpowiedzi: ' + w.odpowiedzi : '')),
        el('h3', { tekst: naglowek(w) }),
        w.temat ? el('p', { klasa: 'tresc', tekst: doPokazania(w.tresc) }) : (String(w.tresc || '').length > 70 ? el('p', { klasa: 'tresc', tekst: doPokazania(w.tresc) }) : null),
        Array.isArray(w.wybory) && w.wybory.some((x) => widocznyWybor(x)) ? el('div', { klasa: 'ruchy wybory' }, w.wybory.map(widocznyWybor).filter(Boolean).map((x) => el('button', { klasa: wybrany === x ? 'wybrany' : null, 'aria-pressed': wybrany === x ? 'true' : 'false', disabled: moja ? true : null, tekst: x, title: wybrany === x ? 'Tak odpowiedziałeś' : moja ? 'Już odpowiedziałeś' : 'Odpowiedz jednym dotknięciem: „' + x + '”', klik: async (e) => {
          const b = e.currentTarget; b.disabled = true;
          if (await wyslij(ruchOdpowiedzi(w, x), 'Odpowiedź poszła do ' + w.od + ': „' + x + '”.', w)) rysuj(); else b.disabled = false;
        } }))) : null,
        moja ? el('p', { klasa: 'twoja', tekst: 'Odpowiedziałeś' + (moja.kiedy ? ' ' + kiedy(moja.kiedy) : '') + ': „' + naglowek({ tresc: moja.tresc }, 80) + '”' }) : null,
        rozwiniecie('odp:' + w.rzecz, 'odpowiedz', 'odpowiedz', pole,
          el('button', { tekst: 'Wyślij odpowiedź', klik: async (e) => {
            const b = e.currentTarget; b.disabled = true;
            if (await wyslij(ruchOdpowiedzi(w, pole.value), 'Odpowiedź poszła do ' + w.od + '.', w)) { pole.value = ''; szkice.delete(w.rzecz); rysuj(); }
            b.disabled = false;
          } }))));
    }
    if (lista.length > POKAZANYCH) panel.append(el('p', { klasa: 'ciche', tekst: `Pokazane najnowsze ${POKAZANYCH} z ${lista.length}.` }));
    else if (starsze) panel.append(el('button', { klasa: 'starsze', tekst: 'starsze wiadomości', klik: wczytajStarsze }));
    // to, co wyszło z tej przeglądarki: widać, że poszło, do kogo i kiedy (czy przeczytał, Miejsce dziś nadawcy nie mówi)
    if (wyslane.length) panel.append(rozwiniecie('wyslane', 'wyslane', `Wysłane stąd (${wyslane.length})`,
      el('ul', {}, wyslane.slice(0, 20).map((x) => el('li', {}, el('span', { klasa: 'kto', tekst: (Array.isArray(x.do) && x.do.includes('wszyscy') ? 'do wszystkich' : 'do: ' + (x.do || []).join(', ')) + ' · ' + kiedy(x.kiedy) + (x.temat ? ' · odpowiedź na „' + x.temat + '”' : '') }), el('p', { klasa: 'tresc', tekst: x.tresc }))))));
    // ręka pisała w polu, które właśnie narysowało się od nowa: kursor wraca na koniec jej tekstu
    if (fokus) { const p = panel.querySelector('textarea[data-szkic="' + CSS.escape(fokus) + '"]'); if (p) { p.focus({ preventScroll: true }); p.setSelectionRange(p.value.length, p.value.length); } }
    if (kotwica) {
      const a = panel.querySelector('article[data-rzecz="' + CSS.escape(kotwica.rzecz) + '"]');
      if (a) panel.scrollTop += (a.getBoundingClientRect().top - panel.getBoundingClientRect().top) - kotwica.dy;
      else panel.scrollTop = kotwica.przewin;
    }
  }

  function otworz() {
    // nowe od ostatniego otwarcia zostają wyróżnione, dopóki panel jest otwarty; liczba w pasku znika od razu
    const nowe = doPrzeczytania(lista, przeczytane);
    nowePrzyOtwarciu = new Set(nowe);
    oznacz(nowe);
    panel.hidden = false;
    guzik.setAttribute('aria-expanded', 'true');
    rysuj();
    odcisk = lista.map((w) => w.rzecz + ':' + (w.odpowiedzi || 0)).join(',');
    rysujGuzik();
    odswiez(true);
  }
  function zamknij() { panel.hidden = true; guzik.setAttribute('aria-expanded', 'false'); nowePrzyOtwarciu = new Set(); }
  guzik.addEventListener('click', () => (panel.hidden ? otworz() : zamknij()));
  // Po powrocie do karty jeden pełny odczyt pierwszej strony: przeczytane na innym urządzeniu (pole przeczytana) i liczba
  // w tytule karty zgadzają się wtedy z Miejscem; odczyty od ostatniego aktu nie widzą zmiany znacznika na starszych
  // (atak na #115, uwaga 3).
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && jest && drzwi.klucz) odswiez(true); });
  rysujGuzik();
  return { odswiez, zaplanuj, zamknij, otwarty: () => !panel.hidden };
}
