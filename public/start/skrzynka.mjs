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
  const temat = typeof w.temat === 'string' && w.temat.trim() ? 'Odp.: ' + w.temat.trim().replace(/^Odp\.:\s*/, '') : null;
  return { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: [w.od], tresc: t, odpowiada_na: w.rzecz, ...(temat ? { temat } : {}) } };
}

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

// Pilne, które przyszły po tym, co twarz już znała: o nich mówi komunikat także przy zamkniętym panelu.
export const nowePilne = (lista, znane) => lista.filter((w) => w.pilnosc === 'budzi' && !znane.has(w.rzecz));

// Do kogo właściciel może napisać bez listy uczestników: do wszystkich i do tych, którzy już do niego pisali.
export const adresaci = (lista, ja) => ['wszyscy', ...[...new Set(lista.map((w) => w.od).filter((x) => typeof x === 'string' && x && x !== ja))].sort()];

// --- twarz -----------------------------------------------------------------------------------------------------------
const czytajZbior = (pamiec, klucz) => { try { const v = JSON.parse(pamiec.getItem(klucz) || '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } };
const czytajMape = (pamiec, klucz) => { try { const v = JSON.parse(pamiec.getItem(klucz) || '{}'); return new Map(Object.entries(v && typeof v === 'object' ? v : {}).filter(([, w]) => typeof w === 'string')); } catch { return new Map(); } };
const zapisz = (pamiec, klucz, wartosc) => { try { pamiec.setItem(klucz, JSON.stringify(wartosc)); } catch { /* bez pamięci przeglądarki liczba nowych wróci po przeładowaniu */ } };

export function zamontujSkrzynke({ drzwi, el, kiedy, komunikat, guzik, panel, pamiec = globalThis.localStorage }) {
  let lista = [], ostatni = 0, jest = false, czeka = null, biegnie = false, znowu = false, czyjaLista = null, odcisk = '';
  let najstarszy = null, starsze = false;
  const PIERWSZA = 50;
  let nowePrzyOtwarciu = new Set();
  // to, co ręka zaczęła w panelu, przeżywa przerysowanie (nowa wiadomość przychodzi w trakcie pisania odpowiedzi)
  const szkice = new Map(), rozwiniete = new Set();
  const przeczytane = czytajZbior(pamiec, PAMIEC_PRZECZYTANYCH);
  const wybory = czytajMape(pamiec, PAMIEC_WYBOROW);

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

  async function wyslij(ruch, coPowiedziec) {
    if (!ruch) return false;
    const o = await drzwi.ruch(ruch);
    if (!o.ok) { komunikat(o.blad, true); return false; }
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
    panel.textContent = '';
    const nowych = lista.filter((w) => nowePrzyOtwarciu.has(w.rzecz)).length;
    panel.append(el('h2', { tekst: 'Skrzynka' }),
      el('p', { klasa: 'ciche', tekst: lista.length ? `Wiadomości do Ciebie: ${lista.length}` + (nowych ? `, nowych od ostatniego otwarcia: ${nowych}` : '') + '. Odpowiedź idzie do autora, w jego wątku.' : 'Nic do Ciebie. Agent pisze tu wiadomość z Twoim imieniem albo do wszystkich, zamiast prosić Cię o przekazanie jej dalej.' }));
    // nowa wiadomość od właściciela: do wszystkich albo do kogoś, kto już tu pisał
    const doKogo = el('select', { 'aria-label': 'Do kogo' }, adresaci(lista, ja).map((a) => el('option', { value: a, tekst: a === 'wszyscy' ? 'do wszystkich' : 'do: ' + a })));
    const nowaTresc = poleZeSzkicem('nowa', { rows: '2', placeholder: 'Napisz', 'aria-label': 'Treść nowej wiadomości' });
    panel.append(rozwiniecie('nowa', 'napisz', 'Napisz', doKogo, nowaTresc,
      el('button', { tekst: 'Wyślij', klik: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        if (await wyslij(ruchNowej(doKogo.value, nowaTresc.value), 'Wysłane ' + (doKogo.value === 'wszyscy' ? 'do wszystkich.' : 'do: ' + doKogo.value + '.'))) { nowaTresc.value = ''; szkice.delete('nowa'); }
        b.disabled = false;
      } })));
    for (const w of lista) {
      const wybrany = wybory.get(w.rzecz) || null;
      const pole = poleZeSzkicem(w.rzecz, { rows: '2', placeholder: 'Twoja odpowiedź', 'aria-label': 'Odpowiedź do ' + w.od });
      panel.append(el('article', { klasa: 'wiadomosc' + (nowePrzyOtwarciu.has(w.rzecz) ? ' nowa' : '') + (w.pilnosc === 'budzi' ? ' budzi' : '') },
        el('p', { klasa: 'kto' }, el('b', { tekst: w.od }), ' · ' + kiedy(w.kiedy) + (Array.isArray(w.do) && w.do.includes('wszyscy') ? ' · do wszystkich' : '') + (w.pilnosc === 'budzi' ? ' · pilne' : '') + (w.odpowiedzi ? ' · odpowiedzi: ' + w.odpowiedzi : '')),
        el('h3', { tekst: naglowek(w) }),
        w.temat ? el('p', { klasa: 'tresc', tekst: w.tresc }) : (String(w.tresc || '').length > 70 ? el('p', { klasa: 'tresc', tekst: w.tresc }) : null),
        Array.isArray(w.wybory) && w.wybory.length ? el('div', { klasa: 'ruchy wybory' }, w.wybory.map((x) => el('button', { klasa: wybrany === x ? 'glowny' : null, 'aria-pressed': wybrany === x ? 'true' : 'false', tekst: x, title: wybrany === x ? 'Tak odpowiedziałeś (z tej przeglądarki)' : 'Odpowiedz jednym dotknięciem: „' + x + '”', klik: async (e) => {
          const b = e.currentTarget; b.disabled = true;
          if (await wyslij(ruchOdpowiedzi(w, x), 'Odpowiedź poszła do ' + w.od + ': „' + x + '”.')) { wybory.set(w.rzecz, x); zapisz(pamiec, PAMIEC_WYBOROW, Object.fromEntries(wybory)); rysuj(); } else b.disabled = false;
        } }))) : null,
        rozwiniecie('odp:' + w.rzecz, 'odpowiedz', 'odpowiedz', pole,
          el('button', { tekst: 'Wyślij odpowiedź', klik: async (e) => {
            const b = e.currentTarget; b.disabled = true;
            if (await wyslij(ruchOdpowiedzi(w, pole.value), 'Odpowiedź poszła do ' + w.od + '.')) { pole.value = ''; szkice.delete(w.rzecz); }
            b.disabled = false;
          } }))));
    }
    if (starsze) panel.append(el('button', { klasa: 'starsze', tekst: 'starsze wiadomości', klik: wczytajStarsze }));
    // ręka pisała w polu, które właśnie narysowało się od nowa: kursor wraca na koniec jej tekstu
    if (fokus) { const p = panel.querySelector('textarea[data-szkic="' + CSS.escape(fokus) + '"]'); if (p) { p.focus(); p.setSelectionRange(p.value.length, p.value.length); } }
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
  rysujGuzik();
  return { odswiez, zaplanuj, zamknij, otwarty: () => !panel.hidden };
}
