// Pierwsze wejście do Miejsca pod adresem właściciela (ostatni odcinek, 1 XII 2026, Opus Code).
// Miejsce poza podglądem jest zamknięte, dopóki właściciel nie ustawi w Cloudflare dwóch sekretów: KLUCZE (JSON
// {imię: skrót SHA-256 klucza}, worker/klucze.mjs) i SEKRET_SESJI (co najmniej 16 znaków, worker/drzwi.mjs).
// Ta strona robi obie wartości w jego przeglądarce: klucz losuje crypto.getRandomValues, skrót liczy crypto.subtle,
// a polityka strony (connect-src 'none') nie pozwala jej niczego wysłać. Klucz zna tylko on; Cloudflare dostaje skrót.

const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const losowe = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Klucz właściciela (43 znaki base64url, 256 bitów), wartość KLUCZE i sekret sesji. Imię domyślne jak w Workerze.
export async function wartosci(imie = 'jozz', los = losowe) {
  const klucz = b64url(los(32));
  const skrot = hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(klucz)));
  return { klucz, klucze: JSON.stringify({ [imie]: skrot }), sekret: b64url(los(32)) };
}

// Twarz: tylko w przeglądarce, z elementami strony.
if (typeof document !== 'undefined') {
  const pokaz = async () => {
    const w = await wartosci();
    document.getElementById('klucz').textContent = w.klucz;
    document.getElementById('klucze').textContent = w.klucze;
    document.getElementById('sekret').textContent = w.sekret;
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'nowe') { await pokaz(); return; }
    const id = b.dataset.kopiuj;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(document.getElementById(id).textContent);
      b.textContent = 'skopiowane';
    } catch {
      b.textContent = 'zaznacz i skopiuj ręcznie';
    }
    setTimeout(() => { b.textContent = 'kopiuj'; }, 2500);
  });
  pokaz();
}
