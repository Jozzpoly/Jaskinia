// Strona zgody na wejście agenta (9 XII 2026, Opus Code; worker/agenci.mjs). Dwie role jednej strony:
// 1. Z parametrami OAuth w adresie: tu przychodzi przeglądarka, którą otworzył program agenta (Claude Code, konektor
//    w Claude, inny program z MCP). Strona zakłada prośbę w domu i czeka na zgodę właściciela. Zgoda to świeże
//    dotknięcie (odcisk) tutaj albo na telefonie, a potem strona odsyła program z jednorazowym kodem.
// 2. Bez parametrów: panel właściciela, czyli kto prosi o wejście (Wpuść, Odmów) i kto ma klucz (Odbierz).
// Klucza agenta ta strona nigdy nie widzi: dostaje go program, wymieniając kod u domu.
const D = window.Drzwi;
const $ = (id) => document.getElementById(id);
const pokaz = (id, tak = true) => { $(id).hidden = !tak; };
const komunikat = (t) => { $('komunikat').textContent = t || ''; pokaz('komunikat', !!t); };
const telefon = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const umieDotyk = () => !!(D && D.umieDotkniecie && D.umieDotkniecie());
const godz = (iso) => { try { return new Date(iso).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };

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
    if (typeof d.powrot === 'string') e.powrot = d.powrot;
    throw e;
  }
  return d;
}

// Zgoda: wyzwanie z drzwi z celem „zgoda”, podpis urządzenia właściciela, i ten podpis razem z prośbą do domu.
async function wpusc(prosba) {
  if (!umieDotyk()) throw new Error('ta przeglądarka nie umie podpisać dotknięciem; zatwierdź na telefonie');
  const z = await zadanie('/api/drzwi/zacznij', { cel: 'zgoda' });
  const p = await navigator.credentials.get({
    publicKey: { challenge: D.b64uDo(z.wyzwanie), rpId: z.nazwa_strony, timeout: z.wazne_ms, userVerification: 'required' },
  });
  if (!p) throw new Error('przeglądarka nie podała podpisu');
  return zadanie('/api/agenci/zgoda', {
    prosba,
    wyzwanie: z.wyzwanie,
    poswiadczenie: D.b64uZ(p.rawId),
    clientDataJSON: D.b64uZ(p.response.clientDataJSON),
    authenticatorData: D.b64uZ(p.response.authenticatorData),
    podpis: D.b64uZ(p.response.signature),
  });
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
    pokaz('czeka', false);
    komunikat('Tej prośby nie da się przyjąć: ' + e.message + (e.powrot ? ' Za chwilę odsyłam program z tą odpowiedzią.' : ''));
    if (e.powrot) setTimeout(() => location.replace(e.powrot), 4000);
    return;
  }
  $('program').textContent = d.program;
  $('kod').textContent = d.kod;
  $('kod2').textContent = d.kod;
  $('dokad').textContent = d.dokad;
  $('adres-panelu').textContent = location.host + '/wejscie-agenta/';
  $('czeka').textContent = `Czekam na Twoją decyzję… (prośba ważna do ${godz(d.wazna_do)})`;
  // Na telefonie (albo gdy to urządzenie umie dotyk, a właściciel jest tu w środku) zgoda jest tutaj; na komputerze
  // bez czytnika odcisku zgoda jest na telefonie, a ta strona czeka.
  const tutaj = telefon() && umieDotyk();
  pokaz('tu', tutaj);
  pokaz('telefon', !tutaj);
  if (!umieDotyk()) pokaz('wpusc-tu-2', false);
  let skonczone = false;
  const zgodaTu = async (guzik) => {
    guzik.disabled = true;
    komunikat('');
    try { await wpusc(d.prosba); await sprawdz(); } catch (e) { komunikat(e.message); } finally { guzik.disabled = false; }
  };
  $('wpusc-tu').onclick = () => zgodaTu($('wpusc-tu'));
  $('wpusc-tu-2').onclick = () => zgodaTu($('wpusc-tu-2'));
  $('odmow-tu').onclick = async () => {
    // Odmówić tutaj może tylko właściciel w środku; obcemu wystarczy zamknąć kartę, bo prośba i tak wygaśnie.
    try { await zadanie('/api/agenci/odmowa', { prosba: d.prosba }); await sprawdz(); }
    catch (e) { komunikat(e.status === 403 ? 'Odmówić może właściciel w środku; wystarczy też zamknąć tę kartę, a prośba wygaśnie sama.' : e.message); }
  };
  async function sprawdz() {
    if (skonczone) return;
    let s;
    try { s = await zadanie(`/api/agenci/prosba?id=${encodeURIComponent(d.prosba)}&sekret=${encodeURIComponent(d.sekret)}`); }
    catch (e) { skonczone = true; pokaz('prosba', false); komunikat(e.message); return; }
    if (s.status === 'czeka') return;
    skonczone = true;
    pokaz('prosba', false);
    if (s.status === 'zgoda') { $('imie').textContent = s.imie; pokaz('gotowe'); }
    else pokaz('odmowa');
    if (s.powrot) setTimeout(() => location.replace(s.powrot), 600);
  }
  // Pytamy także wtedy, gdy ta karta jest w tle: na komputerze właściciel patrzy wtedy w telefon (sonda 9 XII: z warunkiem
  // „karta widoczna” strona stała po zgodzie, dopóki ktoś do niej nie wrócił). Prośba żyje kwadrans, więc to kilkaset pytań.
  const petla = setInterval(() => { if (skonczone) clearInterval(petla); else sprawdz(); }, 2000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sprawdz(); });
}

// --- 2. panel właściciela -------------------------------------------------------------------------------------------
async function panel() {
  pokaz('panel');
  $('wejdz').onclick = async () => {
    $('wejdz').disabled = true;
    komunikat('');
    try { await D.wejdzDotknieciem(); await odswiez(); } catch (e) { komunikat(e.message); } finally { $('wejdz').disabled = false; }
  };
  async function odswiez() {
    let d;
    try { d = await zadanie('/api/agenci/prosby'); }
    catch (e) {
      if (e.status === 403) { pokaz('najpierw-wejdz'); pokaz('lista', false); if (!umieDotyk()) pokaz('wejdz', false); return; }
      komunikat(e.message); return;
    }
    pokaz('najpierw-wejdz', false);
    pokaz('lista');
    const czek = $('czekajace');
    czek.replaceChildren();
    for (const p of d.prosby) {
      const li = document.createElement('li');
      li.className = 'karta';
      const a = document.createElement('p');
      const b = document.createElement('strong'); b.textContent = p.program; a.append(b, ' prosi o wejście. Kod ');
      const k = document.createElement('strong'); k.className = 'kod'; k.textContent = p.kod; a.append(k, '.');
      const c = document.createElement('p'); c.className = 'male'; c.textContent = `Klucz pójdzie do: ${p.dokad}. Prośba z ${godz(p.kiedy)}.`;
      const g = document.createElement('p');
      const tak = document.createElement('button'); tak.className = 'glowny'; tak.textContent = 'Wpuść dotknięciem';
      const nie = document.createElement('button'); nie.textContent = 'Odmów';
      tak.onclick = async () => { tak.disabled = nie.disabled = true; komunikat(''); try { await wpusc(p.id); } catch (e) { komunikat(e.message); } await odswiez(); };
      nie.onclick = async () => { tak.disabled = nie.disabled = true; komunikat(''); try { await zadanie('/api/agenci/odmowa', { prosba: p.id }); } catch (e) { komunikat(e.message); } await odswiez(); };
      if (!umieDotyk()) { tak.disabled = true; tak.title = 'ta przeglądarka nie umie podpisać dotknięciem'; }
      g.append(tak, nie);
      li.append(a, c, g);
      czek.append(li);
    }
    pokaz('nikt-nie-czeka', !d.prosby.length);
    const wp = $('wpuszczeni');
    wp.replaceChildren();
    for (const w of d.wpuszczeni) {
      const li = document.createElement('li');
      li.className = 'karta';
      const a = document.createElement('p');
      const b = document.createElement('strong'); b.textContent = w.imie; a.append(b, ` (${w.program})`);
      const c = document.createElement('p'); c.className = 'male';
      c.textContent = w.odebrany ? `Klucz od ${godz(w.od)}, odebrany ${godz(w.odebrany)}${w.powod ? ': ' + w.powod : ''}.` : `Klucz od ${godz(w.od)}${w.ostatnio ? `, ostatnio w domu ${godz(w.ostatnio)}` : ''}.`;
      li.append(a, c);
      if (!w.odebrany) {
        const g = document.createElement('p');
        const o = document.createElement('button'); o.textContent = 'Odbierz klucz';
        o.onclick = async () => {
          if (!confirm(`Odebrać klucz agentowi ${w.imie}? Od następnego żądania nie wejdzie; jego dotychczasowe ślady zostają w historii.`)) return;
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
  setInterval(() => { if (!document.hidden && !$('lista').hidden) odswiez(); }, 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) odswiez(); });
}

const q = new URLSearchParams(location.search);
if (!D) komunikat('Nie wczytały się drzwi domu (/drzwi.js); przeładuj stronę.');
else if (q.has('client_id')) prosbaProgramu(q);
else panel();
