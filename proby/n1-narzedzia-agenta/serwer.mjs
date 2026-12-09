#!/usr/bin/env node
// Narzędzia Jaskini w ręku agenta: serwer MCP na standardowym wejściu (próba n1, 5 XII 2026, Opus Code).
// Od 9 XII 2026 rdzeń (rejestr, narzędzia, wołanie Miejsca) leży w worker/mcp-narzedzia.mjs, bo te same narzędzia daje
// teraz sam Worker pod /mcp (wejście agentów). Tu zostaje tylko proces: stdin i stdout, jedna wiadomość na wiersz.
// Klucz tylko ze zmiennej środowiska (JASKINIA_KLUCZ), adres z JASKINIA_ADRES.
import { utworzSerwer } from '../../worker/mcp-narzedzia.mjs';
import { pathToFileURL } from 'node:url';

export * from '../../worker/mcp-narzedzia.mjs';

// Uruchomienie jako proces: czyta stdin wierszami, pisze odpowiedzi na stdout w kolejności przyjścia.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const serwer = utworzSerwer();
  let bufor = '';
  let kolejka = Promise.resolve();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (kawalek) => {
    bufor += kawalek;
    let i;
    while ((i = bufor.indexOf('\n')) >= 0) {
      const linia = bufor.slice(0, i).trim();
      bufor = bufor.slice(i + 1);
      if (!linia) continue;
      kolejka = kolejka.then(() => serwer.wiersz(linia)).then((odp) => { if (odp) process.stdout.write(JSON.stringify(odp) + '\n'); }, (e) => { process.stderr.write('błąd serwera: ' + (e && e.message) + '\n'); });
    }
  });
  process.stdin.on('end', () => { kolejka.then(() => process.exit(0)); });
}
