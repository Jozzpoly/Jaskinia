// Pierwsze wejście do Miejsca pod adresem właściciela (ostatni odcinek, 1–2 XII 2026, Opus Code).
// Właściciel nie robi nic w Cloudflare ani w GitHubie (AGENTS.md, zasada 8). Ta strona losuje w jego przeglądarce
// jego hasło (crypto.getRandomValues) i liczy jego odcisk (SHA-256, crypto.subtle). Hasło zostaje u niego. Odcisk wkleja
// agentowi w czacie, a agent wpisuje go do ustawień Workera (KLUCZE, worker/klucze.mjs). Odcisk nie jest tajny: z niego
// hasła nie da się odtworzyć. Polityka strony (connect-src 'none') nie pozwala jej niczego wysłać.
// Hasło stoi zakryte, dopóki go nie odkryje (agenci robią zrzuty jego ekranu); kopiowanie działa bez odkrywania.

const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const losowe = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const ZAKRYTE = '•••••••• zakryte, „pokaż” odkrywa';

// Hasło właściciela (43 znaki base64url, 256 bitów) i linijka dla agenta: wartość KLUCZE z odciskiem hasła.
export async function wartosci(imie = 'jozz', los = losowe) {
  const klucz = b64url(los(32));
  const skrot = hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(klucz)));
  return { klucz, klucze: JSON.stringify({ [imie]: skrot }) };
}

// Twarz: tylko w przeglądarce, z elementami strony.
if (typeof document !== 'undefined') {
  let w = null;
  let odkryte = false;
  const rysuj = () => {
    document.getElementById('klucz').textContent = w && odkryte ? w.klucz : ZAKRYTE;
    document.getElementById('klucze').textContent = w ? w.klucze : '…';
    document.querySelector('button[data-pokaz="klucz"]').textContent = odkryte ? 'zakryj' : 'pokaż';
  };
  const pokaz = async () => { w = await wartosci(); odkryte = false; rysuj(); };
  const mignij = (b, tekst) => { const stary = b.dataset.stary || b.textContent; b.dataset.stary = stary; b.textContent = tekst; setTimeout(() => { b.textContent = stary; }, 2500); };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || !w) return;
    if (b.id === 'nowe') { await pokaz(); return; }
    if (b.id === 'wyczysc') {
      try { await navigator.clipboard.writeText(''); mignij(b, 'schowek pusty'); } catch { mignij(b, 'nie udało się; Win+V → Wyczyść wszystko'); }
      return;
    }
    if (b.dataset.pokaz) { odkryte = !odkryte; rysuj(); return; }
    const id = b.dataset.kopiuj;
    if (!id) return;
    try { await navigator.clipboard.writeText(w[id]); mignij(b, 'skopiowane'); } catch { mignij(b, 'pokaż, zaznacz i skopiuj ręcznie'); }
  });
  pokaz();
}
