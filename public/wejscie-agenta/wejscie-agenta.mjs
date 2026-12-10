// Strona zgody na wejście agenta (9 XII 2026, Opus Code; worker/agenci.mjs). Dwie role jednej strony:
// 1. Z parametrami OAuth w adresie: tu przychodzi przeglądarka, którą otworzył program agenta (Claude Code, konektor
//    w Claude, inny program z MCP). Strona zakłada prośbę w domu, pokazuje jej KOD i czeka na zgodę właściciela.
//    Zgoda to świeże dotknięcie (odcisk) tutaj albo na telefonie po wpisaniu kodu. Potem strona odsyła program z kodem.
// 2. Bez parametrów: panel właściciela. Kod z drugiego ekranu i Wpuść albo Odmów; lista kluczy agentów i Odbierz.
// Po niezależnym ataku z 9 XII: żadnej listy cudzych próśb do wpuszczenia (Z1), nic nie przerysowuje się pod palcem,
// a przy odmowie i błędzie strona nie odsyła sama pod obcy https (Z7).
// Klucza agenta ta strona nigdy nie widzi: dostaje go program, wymieniając kod u domu.
const D = window.Drzwi;
const $ = (id) => document.getElementById(id);
const pokaz = (id, tak = true) => { $(id).hidden = !tak; };
const komunikat = (t) => { $('komunikat').textContent = t || ''; pokaz('komunikat', !!t); };
const umieDotyk = () => !!(D && D.umieDotkniecie && D.umieDotkniecie());
const godz = (iso) => { try { return new Date(iso).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };
for (const e of document.querySelectorAll('.adres-panelu')) e.textContent = location.host + '/wejscie-agenta/';

async function zadanie(sciezka, cialo) {
  const o = await fetch(sciezka, {
    method: cialo === undefined ? 'GET' : 'POST',
    headers: cialo === undefined ? {} : { 'content-type': 'application/json' },
    body: cialo === undefined ? undefined : JSON.stringify(cialo),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const d = await o.json().catch(() => ({}));
  if (!o.ok || d.ok === false) {
    const e = new Error(d.blad || d.error_description || `dom odpowiedział ${o.status}`);
    e.status = o.status;
    if (typeof d.powrot === 'string') { e.powrot = d.powrot; e.petla = d.petla === true; }
    throw e;
  }
  return d;
}

// Zgoda: wyzwanie wydane do TEJ prośby (dom pamięta je w prośbie), podpis urządzenia właściciela i oba do domu.
async function wpusc(prosba, kod) {
  if (!umieDotyk()) throw new Error('ta przeglądarka nie umie podpisać dotknięciem; zatwierdź na telefonie');
  const z = await zadanie('/api/agenci/wyzwanie', { prosba, kod });
  const p = await navigator.credentials.get({
    publicKey: { challenge: D.b64uDo(z.wyzwanie), rpId: z.nazwa_strony, timeout: z.wazne_ms, userVerification: 'required' },
  });
  if (!p) throw new Error('przeglądarka nie podała podpisu');
  return zadanie('/api/agenci/zgoda', {
    prosba, kod,
    wyzwanie: z.wyzwanie,
    poswiadczenie: D.b64uZ(p.rawId),
    clientDataJSON: D.b64uZ(p.response.clientDataJSON),
    authenticatorData: D.b64uZ(p.response.authenticatorData),
    podpis: D.b64uZ(p.response.signature),
  });
}

// Powrót do programu: sam tylko na pętlę zwrotną (ten komputer); pod https link do kliknięcia (Z7).
function wrocDoProgramu(powrot, petla, poMs = 1500) {
  if (petla) { setTimeout(() => location.replace(powrot), poMs); return; }
  let host = '?';
  try { host = new URL(powrot).hostname; } catch { /* zostaje ? */ }
  $('wroc-host').textContent = host;
  $('wroc-link').href = powrot;
  pokaz('wroc');
}

// --- 1. prośba programu ---------------------------------------------------------------------------------------------
async function prosbaProgramu(q) {
  pokaz('prosba');
  const pola = {};
  for (const k of ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource']) if (q.has(k)) pola[k] = q.get(k);
  let d;
  try {
    d = await zadanie('/api/agenci/prosba', pola);
  } catch (e) {
    pokaz('prosba', false);
    komunikat('Tej prośby nie da się przyjąć: ' + e.message);
    if (e.powrot) { pokaz('odmowa'); wrocDoProgramu(e.powrot, e.petla, 4000); }
    return;
  }
  $('program').textContent = d.program;
  $('kod').textContent = d.kod;
  $('kod2').textContent = d.kod;
  $('dokad').textContent = d.petla ? `${d.dokad} (ten komputer)` : d.dokad;
  $('czeka').textContent = `Czekam na Twoją decyzję… (prośba ważna do ${godz(d.wazna_do)})`;
  pokaz('tu', umieDotyk());
  let skonczone = false;
  $('wpusc-tu').onclick = async () => {
    $('wpusc-tu').disabled = true;
    komunikat('');
    try { await wpusc(d.prosba, d.kod); await sprawdz(); } catch (e) { komunikat(e.message); } finally { $('wpusc-tu').disabled = false; }
  };
  $('odmow-tu').onclick = async () => {
    $('odmow-tu').disabled = true;
    try { await zadanie('/api/agenci/odmowa', { prosba: d.prosba, sekret: d.sekret }); await sprawdz(); } catch (e) { komunikat(e.message); $('odmow-tu').disabled = false; }
  };
  async function sprawdz() {
    if (skonczone) return;
    let s;
    try { s = await zadanie(`/api/agenci/prosba?id=${encodeURIComponent(d.prosba)}&sekret=${encodeURIComponent(d.sekret)}`); }
    catch (e) { skonczone = true; pokaz('prosba', false); komunikat(e.message); return; }
    if (s.status === 'czeka') return;
    skonczone = true;
    pokaz('prosba', false);
    if (s.status === 'zgoda') { $('imie').textContent = s.imie; pokaz('gotowe'); setTimeout(() => location.replace(s.powrot), 600); }
    else { pokaz('odmowa'); if (s.powrot) wrocDoProgramu(s.powrot, s.petla); }
  }
  // Pytamy także wtedy, gdy ta karta jest w tle: na komputerze właściciel patrzy wtedy w telefon (sonda 9 XII).
  const petla = setInterval(() => { if (skonczone) clearInterval(petla); else sprawdz(); }, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sprawdz(); });
}

// --- 2. panel właściciela -------------------------------------------------------------------------------------------
async function panel() {
  pokaz('panel');
  let znaleziona = null;
  const szukaj = async () => {
    komunikat('');
    pokaz('znaleziona', false);
    znaleziona = null;
    const kod = $('pole-kodu').value;
    if (!kod.trim()) { komunikat('Wpisz kod z ekranu prośby.'); return; }
    try { znaleziona = await zadanie('/api/agenci/znajdz', { kod }); } catch (e) { komunikat(e.message); return; }
    $('z-program').textContent = znaleziona.program;
    $('z-kod').textContent = znaleziona.kod;
    $('z-dokad').textContent = znaleziona.petla ? `${znaleziona.dokad} (komputer, na którym otwarto prośbę)` : znaleziona.dokad;
    $('z-imie').textContent = znaleziona.imie || '';
    $('z-wpusc').disabled = !umieDotyk();
    $('z-wpusc').title = umieDotyk() ? '' : 'ta przeglądarka nie umie podpisać dotknięciem';
    pokaz('znaleziona');
  };
  $('szukaj').onclick = szukaj;
  $('pole-kodu').addEventListener('keydown', (e) => { if (e.key === 'Enter') szukaj(); });
  $('z-wpusc').onclick = async () => {
    if (!znaleziona) return;
    $('z-wpusc').disabled = $('z-odmow').disabled = true;
    komunikat('');
    try {
      const w = await wpusc(znaleziona.prosba, znaleziona.kod);
      pokaz('znaleziona', false);
      $('pole-kodu').value = '';
      komunikat('');
      $('czeka-ile').textContent = `Wpuszczony jako ${w.imie}. Ekran z prośbą sam ruszy dalej.`;
      pokaz('czeka-ile');
      await odswiez();
    } catch (e) { komunikat(e.message); }
    finally { $('z-wpusc').disabled = !umieDotyk(); $('z-odmow').disabled = false; }
  };
  $('z-odmow').onclick = async () => {
    if (!znaleziona) return;
    try { await zadanie('/api/agenci/odmowa', { prosba: znaleziona.prosba, kod: znaleziona.kod }); pokaz('znaleziona', false); $('pole-kodu').value = ''; }
    catch (e) { komunikat(e.message); }
  };
  $('wejdz').onclick = async () => {
    $('wejdz').disabled = true;
    komunikat('');
    try { await D.wejdzDotknieciem(); await odswiez(); } catch (e) { komunikat(e.message); } finally { $('wejdz').disabled = false; }
  };
  async function odswiez() {
    let d;
    try { d = await zadanie('/api/agenci/wpuszczeni'); }
    catch (e) {
      if (e.status === 403) { pokaz('najpierw-wejdz'); pokaz('lista', false); if (!umieDotyk()) pokaz('wejdz', false); return; }
      komunikat(e.message); return;
    }
    pokaz('najpierw-wejdz', false);
    pokaz('lista');
    if (d.czeka && $('czeka-ile').hidden) { $('czeka-ile').textContent = `Na zgodę czeka teraz próśb: ${d.czeka}. Wpuszczasz tylko tę, której kod widzisz na swoim ekranie.`; pokaz('czeka-ile'); }
    const wp = $('wpuszczeni');
    wp.replaceChildren();
    for (const w of d.wpuszczeni) {
      const li = document.createElement('li');
      li.className = 'karta';
      const a = document.createElement('p');
      const b = document.createElement('strong'); b.textContent = w.imie;
      const n = document.createElement('bdi'); n.textContent = w.program;
      a.append(b, ' (program: ', n, `, wraca pod ${w.dokad})`);
      const c = document.createElement('p'); c.className = 'male';
      c.textContent = w.odebrany ? `Klucz od ${godz(w.od)}, odebrany ${godz(w.odebrany)}${w.powod ? ': ' + w.powod : ''}.` : `Klucz od ${godz(w.od)}${w.ostatnio ? `, ostatnio w domu ${godz(w.ostatnio)}` : ''}.`;
      li.append(a, c);
      if (!w.odebrany) {
        const g = document.createElement('p');
        const o = document.createElement('button'); o.textContent = 'Odbierz klucz';
        o.onclick = async () => {
          if (!confirm(`Odebrać klucz agentowi ${w.imie}? Od następnego żądania nie wejdzie, a jego połączenia na żywo się zamkną; jego dotychczasowe ślady zostają w historii.`)) return;
          o.disabled = true; komunikat('');
          try { await zadanie('/api/agenci/odbierz', { rodzina: w.rodzina }); } catch (e) { komunikat(e.message); }
          await odswiez();
        };
        g.append(o);
        li.append(g);
      }
      wp.append(li);
    }
    pokaz('nikt-nie-ma', !d.wpuszczeni.length);
  }
  await odswiez();
  // Lista kluczy odświeża się tylko po geście i po powrocie do karty, nigdy sama pod palcem (Z1).
  document.addEventListener('visibilitychange', () => { if (!document.hidden) odswiez(); });
}

const q = new URLSearchParams(location.search);
if (!D) komunikat('Nie wczytały się drzwi domu (/drzwi.js); przeładuj stronę.');
else if (q.has('client_id')) prosbaProgramu(q);
else panel();
