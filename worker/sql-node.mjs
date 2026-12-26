// Tylko dla testów w Node: node:sqlite udające ctx.storage.sql z Durable Object, czyli exec(zapytanie, ...parametry)
// zwracające kursor z toArray(). Ten sam dialekt SQLite po obu stronach.
import { DatabaseSync } from 'node:sqlite';

// Granice bazy w Durable Object (dokumentacja Cloudflare, „SQL storage limits”), dużo ciaśniejsze niż w Node. Bez nich sprawdzian
// przechodził, a żywy dom odpowiadał błędem: 16 XII 2026 wzorzec LIKE z 64-znakowym kodem narzędzia zatrzymał wejście nowych wersji
// narzędzi („LIKE or GLOB pattern too complex”), bo Cloudflare przyjmuje najwyżej 50 bajtów, a Node 50 000.
// 17 XII 2026 (niezależny atak na workerd): do tego najwyżej 5 części UNION ALL i wyrażenie najwyżej 100 poziomów w głąb.
export const GRANICE_CLOUDFLARE = { likePatternLength: 50, variableNumber: 100, functionArg: 32, column: 100, sqlLength: 100000, length: 8000000, compoundSelect: 5, exprDepth: 100 };

export function sqlZNode(db = new DatabaseSync(':memory:')) {
  if (db.limits) Object.assign(db.limits, GRANICE_CLOUDFLARE); // starszy Node nie ma tego pokrętła; CI chodzi na Node 24, który ma
  let nr = 0;
  return {
    exec: (q, ...p) => {
      const rows = p.length || /^\s*(SELECT|INSERT|UPDATE|DELETE|PRAGMA|WITH)/i.test(q) ? db.prepare(q).all(...p) : (db.exec(q), []);
      return { toArray: () => rows };
    },
    // Odpowiednik ctx.storage.transactionSync(fn): wyjątek w fn cofa wszystkie jej zapisy (punkt zapisu SQLite).
    transakcja: (fn) => {
      const n = 'tr' + ++nr;
      db.exec(`SAVEPOINT ${n}`);
      try { const w = fn(); db.exec(`RELEASE ${n}`); return w; }
      catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; }
    },
  };
}
