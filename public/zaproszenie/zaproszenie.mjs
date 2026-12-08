// Strona zaproszenia (8 XII 2026, Opus Code): jednorazowy link od agenta wpuszcza właściciela do domu
// (worker/drzwi-http.mjs: ZAPROSZENIE). Żeton przychodzi w części adresu po „#”, której przeglądarka nie wysyła w żądaniu
// strony; zaraz po wczytaniu znika z paska adresu i z historii (history.replaceState), a do drzwi idzie tylko w ciele żądań.
// Od 8 XII wieczorem główną drogą jest wejście SAMYM LINKIEM (jedno kliknięcie, bez dotyku i bez PIN-u): pierwsze wejście
// dotknięciem na jego komputerze bez czytnika odcisku skończyło się prośbą Chrome o PIN menedżera haseł Google, którego nie
// zna. Wejście dotknięciem zostaje drugą, mniejszą drogą dla urządzeń, które je mają. Błędy pokazujemy dosłownie.

export function zetonZAdresu(hash) {
  const m = /(?:^#|&)z=([A-Za-z0-9_-]{32,256})(?:&|$)/.exec(String(hash || ''));
  return m ? m[1] : null;
}

// Nazwa urządzenia na liście jego wejść: z tego, co przeglądarka mówi o systemie, bez niczego więcej.
export function nazwaUrzadzenia(nav = {}, rodzaj = 'zaproszenia') {
  const p = (nav.userAgentData && nav.userAgentData.platform) || '';
  const ua = String(nav.userAgent || '');
  const s = p || ((/(iPhone|iPad|Android|Windows|Macintosh|Linux)/.exec(ua) || [])[1] || '');
  return s ? `wejście z ${rodzaj} (${s === 'Macintosh' ? 'Mac' : s})` : `wejście z ${rodzaj}`;
}

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const pokaz = (id) => { for (const k of ['wejscie', 'gotowe']) $(k).hidden = k !== id; };
  const powiedz = (tekst) => { $('komunikat').textContent = tekst; $('komunikat').hidden = !tekst; };
  const zeton = zetonZAdresu(location.hash);
  if (location.hash) history.replaceState(null, '', location.pathname);
  // Drugi link otwarty w tej samej karcie zmienia tylko część po „#”: przeglądarka nie wczytuje wtedy strony od nowa, więc
  // strona stała na starym stanie, a nowy żeton zostawał w pasku adresu (sonda pary linków, 8 XII wieczorem). Wczytujemy ją.
  addEventListener('hashchange', () => { if (zetonZAdresu(location.hash)) location.reload(); });
  const start = async () => {
    // Już wpuszczony właściciel nie zakłada nic drugi raz, a link ZOSTAJE żywy. Od 8 XII wieczorem linki wychodzą parami
    // (komputer i telefon), więc link otwarty na urządzeniu, które już jest w domu, jest najpewniej linkiem dla drugiego
    // urządzenia: spalony zostawiłby telefon bez wejścia (atak 8 XII wieczorem, D8). Do tego dnia strona go spalała, bo żywy
    // żeton zostaje w historii przeglądarki (atak 8 XII rano, pkt 2); ta cena stoi teraz w TYMCZASOWE.md (do użycia albo
    // do terminu, najwyżej 72 h).
    const stan = window.Drzwi ? await window.Drzwi.stanDrzwi().catch(() => null) : null;
    if (stan && stan.poswiadczen !== undefined) {
      $('nie-zuzyty').hidden = !zeton;
      pokaz('gotowe');
      return;
    }
    if (!zeton) { powiedz('Ten adres działa tylko z linkiem zaproszenia. Poproś agenta o nowy link.'); return; }
    if (!window.Drzwi) { powiedz('Strona nie wczytała drzwi. Odśwież ją.'); return; }
    pokaz('wejscie');
    // Druga, mniejsza droga: tylko na telefonie, który SAM ma czym potwierdzić (odcisk, twarz, blokada ekranu). Na komputerze
    // jej nie ma wcale: jego komputer zgłasza przeglądarce, że ma czym potwierdzić (Windows Hello; sprawdzone sondą 8 XII na
    // tym samym komputerze), a Chrome i tak poprosił go o PIN menedżera haseł Google, którego on nie zna.
    $('dotyk').hidden = true;
    const PKC = window.PublicKeyCredential;
    const telefon = (navigator.userAgentData && navigator.userAgentData.mobile === true) || /Android|iPhone|iPad/.test(navigator.userAgent || '');
    if (telefon && window.Drzwi.umieDotkniecie() && PKC && typeof PKC.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      PKC.isUserVerifyingPlatformAuthenticatorAvailable().then((tak) => { $('dotyk').hidden = tak !== true; }, () => {});
    }
    const zablokuj = (tak) => { $('wejdz').disabled = tak; $('dotyk-guzik').disabled = tak; };
    $('wejdz').addEventListener('click', async () => {
      zablokuj(true);
      powiedz('');
      try {
        const d = await window.Drzwi.wejdzLinkiem(zeton, nazwaUrzadzenia(navigator, 'linku'));
        if (d && (d.wpuszczone || d.skutek === 'juz_wpuszczony')) { $('nie-zuzyty').hidden = d.skutek !== 'juz_wpuszczony'; pokaz('gotowe'); return; }
        powiedz('Drzwi nie wpuściły: ' + JSON.stringify(d).slice(0, 200));
        zablokuj(false);
      } catch (e) {
        powiedz(String((e && e.message) || e));
        zablokuj(false);
      }
    });
    $('dotyk-guzik').addEventListener('click', async () => {
      zablokuj(true);
      powiedz('');
      try {
        const d = await window.Drzwi.dodajUrzadzenie(nazwaUrzadzenia(navigator), {}, { zaproszenie: zeton });
        if (d && d.wpuszczone) { pokaz('gotowe'); return; }
        powiedz('Urządzenie zostało dodane, ale drzwi nie wpuściły od razu: otwórz Jaskinię i spróbuj jeszcze raz.');
      } catch (e) {
        powiedz(String((e && e.message) || e) + ' Możesz też wejść guzikiem „Wejdź” wyżej: bez dotyku i bez PIN-u.');
        zablokuj(false);
      }
    });
  };
  if (window.Drzwi) start(); else window.addEventListener('DOMContentLoaded', start, { once: true });
}
