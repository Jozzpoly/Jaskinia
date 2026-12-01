// Pierwsze wejście do Miejsca pod adresem właściciela (ostatni odcinek, 1 XII 2026, Opus Code).
// Miejsce poza podglądem jest zamknięte, dopóki właściciel nie ustawi w Cloudflare dwóch sekretów: KLUCZE (JSON
// {imię: skrót SHA-256 klucza}, worker/klucze.mjs) i SEKRET_SESJI (co najmniej 16 znaków, worker/drzwi.mjs).
// Ta strona robi obie wartości w jego przeglądarce: klucz losuje crypto.getRandomValues, skrót liczy crypto.subtle,
// a polityka strony (connect-src 'none') nie pozwala jej niczego wysłać. Klucz zna tylko on; Cloudflare dostaje skrót.
// Po ataku Opusa czatu (1 XII): wartości są zakryte, dopóki ich nie odkryje (agenci robią zrzuty jego ekranu), kopiowanie
// działa bez odkrywania, a guzik czyści schowek (historia schowka Windows trzyma to, co skopiowane).

const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const losowe = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const ZAKRYTE = '•••••••• zakryte, „pokaż” odkrywa';

// Klucz właściciela (43 znaki base64url, 256 bitów), wartość KLUCZE i sekret sesji. Imię domyślne jak w Workerze.
export async function wartosci(imie = 'jozz', los = losowe) {
  const klucz = b64url(los(32));
  const skrot = hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(klucz)));
  return { klucz, klucze: JSON.stringify({ [imie]: skrot }), sekret: b64url(los(32)) };
}

// Twarz: tylko w przeglądarce, z elementami strony. Wartości żyją w pamięci karty, na ekranie stoją zakryte.
if (typeof document !== 'undefined') {
  let w = null;
  const odkryte = new Set();
  const rysuj = () => {
    for (const id of ['klucz', 'klucze', 'sekret']) {
      document.getElementById(id).textContent = w && odkryte.has(id) ? w[id] : ZAKRYTE;
      const p = document.querySelector(`button[data-pokaz="${id}"]`);
      if (p) p.textContent = odkryte.has(id) ? 'zakryj' : 'pokaż';
    }
  };
  const pokaz = async () => { w = await wartosci(); odkryte.clear(); rysuj(); };
  const mignij = (b, tekst) => { const stary = b.dataset.stary || b.textContent; b.dataset.stary = stary; b.textContent = tekst; setTimeout(() => { b.textContent = stary; }, 2500); };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || !w) return;
    if (b.id === 'nowe') { await pokaz(); return; }
    if (b.id === 'wyczysc') {
      try { await navigator.clipboard.writeText(''); mignij(b, 'schowek pusty'); } catch { mignij(b, 'nie udało się; Win+V → Wyczyść wszystko'); }
      return;
    }
    if (b.dataset.pokaz) {
      const id = b.dataset.pokaz;
      if (odkryte.has(id)) odkryte.delete(id); else odkryte.add(id);
      rysuj();
      return;
    }
    const id = b.dataset.kopiuj;
    if (!id) return;
    try { await navigator.clipboard.writeText(w[id]); mignij(b, 'skopiowane'); } catch { mignij(b, 'pokaż, zaznacz i skopiuj ręcznie'); }
  });
  pokaz();
}
