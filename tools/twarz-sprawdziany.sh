#!/usr/bin/env bash
# Sprawdziany starej Jaskini uruchomione na kodzie twarzy z tego repo (Opus czatu, 8 XII 2026).
# W kopii roboczej repo Jozz-Cave-Workbench (41b54c9) podmienia src/ na twarz/ stąd, buduje stronę jej własnym
# tools/render.py (z jej danymi z data/library.json, więc różnice to tylko różnice kodu) i puszcza jej tools/jk*_test.mjs.
#   tools/twarz-sprawdziany.sh <klon Jozz-Cave-Workbench> <katalog roboczy> [<kroje: katalog z @fontsource-variable>] [testy...]
set -euo pipefail
STARA="$1"; ROB="$2"; KROJE="${3:-}"; shift 3 || shift $#
TU="$(cd "$(dirname "$0")/.." && pwd)"
TESTY=("$@"); [ ${#TESTY[@]} -eq 0 ] && TESTY=(jk_test jk2_test jk4_test jk5_test jk6_test jk61_test jk62_test jk63_test jk64_test jk641_test jk8_test jk9_test)
rm -rf "$ROB"; git -C "$STARA" worktree prune; git -C "$STARA" worktree add -q --detach "$ROB" 41b54c9
cp "$TU/twarz/app.js" "$TU/twarz/style.css" "$ROB/src/"
cp "$TU/twarz/jaskinia/"*.js "$ROB/src/jaskinia/"
cp "$TU/twarz/jaskinia.css" "$TU/twarz/index.html" "$TU/twarz/version.txt" "$ROB/src/jaskinia/"
cp "$TU/twarz/vendor/swiat3d.js" "$ROB/src/vendor/"
# sprawdziany starej z opisanymi zmianami tam, gdzie zachowanie zmieniło się celowo; tu leżą jako *_sprawdzian.mjs, żeby
# `node --test` (CI) ich nie zbierał (potrzebują strony złożonej w kopii starej), a w kopii starej wracają pod swoje nazwy
cp "$TU/twarz/sprawdziany/serve.mjs" "$ROB/tools/"
for f in "$TU/twarz/sprawdziany/"*_sprawdzian.mjs; do b="$(basename "$f" _sprawdzian.mjs)"; cp "$f" "$ROB/tools/${b}_test.mjs"; done
mkdir -p "$ROB/node_modules/@fontsource-variable/anybody/files" "$ROB/node_modules/@fontsource-variable/recursive/files"
cp "$TU/twarz/kroje/"anybody-*.woff2 "$ROB/node_modules/@fontsource-variable/anybody/files/"
cp "$TU/twarz/kroje/"recursive-*.woff2 "$ROB/node_modules/@fontsource-variable/recursive/files/"
G="$(npm root -g)"; ln -sfn "$G/playwright" "$ROB/node_modules/playwright"; ln -sfn "$G/playwright-core" "$ROB/node_modules/playwright-core" 2>/dev/null || true
( cd "$ROB" && python3 tools/render.py --app jaskinia >/dev/null && python3 tools/render.py --app jaskinia --host web >/dev/null )
# gospodarz okien nowej Jaskini obok strony: goście z Miejsca (jk9) rozmawiają przez ten sam moduł co na żywym adresie
cp "$TU/public/gospodarz-okna.mjs" "$TU/public/siedlisko-most.mjs" "$ROB/dist/"
for t in "${TESTY[@]}"; do
  ( cd "$ROB" && timeout 900 node "tools/$t.mjs" > "$ROB/_wynik-$t.txt" 2>&1 ) || true
  podsum="$(grep -E '[0-9]+ passed, [0-9]+ failed' "$ROB/_wynik-$t.txt" | tail -1 || true)"
  echo "== $t: ${podsum:-brak podsumowania (pełny wynik: $ROB/_wynik-$t.txt)}"
  grep -E '^ *(FAIL|✗|not ok)' "$ROB/_wynik-$t.txt" | head -12 || true
done
