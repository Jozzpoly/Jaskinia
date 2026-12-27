// Wybór pliku po namyśle (27 XII 2026, Opus Code). „+ Nowy”, siedem sekund patrzenia w menu, „Obrazek z dysku…” i nic, bez słowa: przeglądarka otwiera wybór pliku tylko w ciągu pięciu sekund od dotknięcia
// tej samej ramki, a menu rysuje Jaskinia, więc kliknięcie w nie jest dotknięciem Jaskini, nie narzędzia. Wtedy wybór otwiera Jaskinia, a pliki wracają tu do tego samego pola, ze zwykłym `change`.
// Narzędzie nic o tym nie wie: dalej robi input.click(). Folder (webkitdirectory) zostaje po staremu, bo ścieżki plików nie przechodzą między oknami.
// Prośbę przyjmuje twarz tylko zaraz po ręce w tym oknie albo w jego menu (twarz/jaskinia/52d-okno-rzecz.js, wyborPliku). Status: tymczasowe (TYMCZASOWE.md, wiersz „Wybór pliku po namyśle”).

export function klientPliku() {
  if (window.__jkPlik || parent === window) return;
  window.__jkPlik = 1;
  var click = HTMLInputElement.prototype.click, ile = 0, pola = {};
  HTMLInputElement.prototype.click = function () {
    var a = navigator.userActivation; if (this.type !== 'file' || this.disabled || this.webkitdirectory || !a || a.isActive) return click.call(this);
    pola[++ile] = this; parent.postMessage({ jaskinia: 1, type: 'wybor-pliku', nr: ile, accept: String(this.accept || ''), wiele: !!this.multiple }, '*');
  };
  addEventListener('message', function (e) {
    var d = e.data, el, dt; if (e.source !== parent || !d || d.jaskinia !== 1 || d.type !== 'wybor-pliku' || !(el = pola[d.nr])) return;
    delete pola[d.nr]; if (!d.pliki || !d.pliki.length) { el.dispatchEvent(new Event('cancel', { bubbles: true })); return; }
    dt = new DataTransfer(); [].forEach.call(d.pliki, function (f) { dt.items.add(f); }); el.files = dt.files;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

export const WSTAWKA_PLIKU = `<script id="jaskinia-plik">(function(){var __name=function(f){return f};(${klientPliku})();})();</script>`;
// Idzie do kodu, który ma pole na plik.
export const maPlik = (html) => /type\s*[:=]\s*\\?["']file\b/.test(html);
