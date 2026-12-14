import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const JSON_PATH = resolve(ROOT, 'KONTYNUACJA.json');
const MD_PATH = resolve(ROOT, 'KONTYNUACJA.md');

export const ALLOWED_HANDOFF_DRIFT = new Set([
  'AGENTS.md',
  'DROGI.md',
  'KONTYNUACJA.json',
  'KONTYNUACJA.md',
  'README.md',
  'TYMCZASOWE.md',
  '.github/workflows/ci.yml',
  'docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md',
  'docs/uczenie-z-pracy-z-organami.md',
  'package.json',
  'tools/kontynuacja.mjs',
  'tools/kontynuacja.test.mjs'
]);

const SHA = /^[0-9a-f]{40}$/i;
export function isSafeRepoRelativePath(path) {
  if (typeof path !== 'string' || path.length === 0 || path.startsWith('/') || path.includes('\\')) return false;
  return path.split('/').every(segment => segment && segment !== '.' && segment !== '..');
}
const iso = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function validateState(state) {
  const errors = [];
  if (!state || typeof state !== 'object' || Array.isArray(state)) return ['root must be an object'];
  if (state.schema_version !== 1) errors.push('schema_version must equal 1');
  if (typeof state.project !== 'string' || !state.project.trim()) errors.push('project is required');

  const h = state.handoff;
  if (!h || typeof h !== 'object') errors.push('handoff is required');
  else {
    for (const field of ['source_branch', 'base_branch', 'handoff_kind']) {
      if (typeof h[field] !== 'string' || !h[field].trim()) errors.push('handoff.' + field + ' is required');
    }
    for (const field of ['base_sha', 'state_anchor_sha']) {
      if (typeof h[field] !== 'string' || !SHA.test(h[field])) errors.push('handoff.' + field + ' must be a full 40-character SHA');
    }
    if (!iso(h.recorded_at)) errors.push('handoff.recorded_at must be an ISO timestamp');
    if (!Array.isArray(h.expected_changes)) {
      errors.push('handoff.expected_changes must be an array');
    } else {
      const seen = new Set();
      h.expected_changes.forEach((path, i) => {
        if (!isSafeRepoRelativePath(path)) errors.push('handoff.expected_changes[' + i + '] must be a safe repository-relative path');
        if (seen.has(path)) errors.push('handoff.expected_changes contains duplicate path: ' + path);
        seen.add(path);
      });
    }
  }

  const workstream = state.workstream;
  if (!workstream || !workstream.id || !workstream.title || !workstream.responsibility || !workstream.medium || !workstream.medium_role) {
    errors.push('workstream must identify this line, its responsibility and its medium role');
  }

  const intent = state.intent;
  if (!intent || typeof intent.north_star !== 'string' || !intent.north_star.trim()) errors.push('intent.north_star is required');
  if (!intent || !Array.isArray(intent.source_documents) || intent.source_documents.length === 0) errors.push('intent.source_documents must not be empty');
  if (intent && Array.isArray(intent.source_documents)) intent.source_documents.forEach((source, i) => {
    if (!source.label || !source.ref || !source.purpose) errors.push('intent.source_documents[' + i + '] requires label, ref and purpose');
  });

  const run = state.current_run;
  if (!run || typeof run.phase !== 'string' || typeof run.objective !== 'string') errors.push('current_run.phase and objective are required');
  if (!run || !Array.isArray(run.completed) || !Array.isArray(run.next_steps) || run.next_steps.length === 0) errors.push('current_run needs completed[] and non-empty next_steps[]');
  if (run && Array.isArray(run.next_steps)) run.next_steps.forEach((step, i) => {
    if (!step.id || !step.action || !step.acceptance) errors.push('current_run.next_steps[' + i + '] requires id, action and acceptance');
  });

  if (!Array.isArray(state.evidence) || state.evidence.length === 0) errors.push('evidence must not be empty');
  if (Array.isArray(state.evidence)) state.evidence.forEach((item, i) => {
    if (!item.id || !item.kind || !item.status || !item.level || !item.url || !item.limits) errors.push('evidence[' + i + '] is missing required fields');
    if (typeof item.tested_sha !== 'string' || !SHA.test(item.tested_sha)) errors.push('evidence[' + i + '].tested_sha must be a full SHA');
    if (typeof item.tested_ref !== 'string' || evidenceRefCandidates(item.tested_ref).length === 0) errors.push('evidence[' + i + '].tested_ref must be a valid branch ref');
    if (!iso(item.checked_at)) errors.push('evidence[' + i + '].checked_at must be an ISO timestamp');
    if (!Array.isArray(item.details) || item.details.length === 0) errors.push('evidence[' + i + '].details must not be empty');
  });

  if (!state.environment_snapshot || !iso(state.environment_snapshot.checked_at)) errors.push('environment_snapshot.checked_at is required');
  if (!state.recovery_contract || !Array.isArray(state.recovery_contract.first_read) || !Array.isArray(state.recovery_contract.required_checks) || !state.recovery_contract.resume_prompt) {
    errors.push('recovery_contract is incomplete');
  }
  return errors;
}

const md = value => String(value ?? '').replaceAll('|', '\\|');
const list = values => values.map(value => '- ' + md(value)).join('\n');

export function renderMarkdown(state) {
  const h = state.handoff;
  const w = state.workstream;
  const r = state.current_run;
  const code = value => String.fromCharCode(96) + value + String.fromCharCode(96);
  const evidence = state.evidence.map(item => [
    '### ' + item.id + ' — ' + item.status + ' / ' + item.level,
    '- SHA dowodu: ' + code(item.tested_sha),
    '- Ref dowodu: ' + code(item.tested_ref),
    '- Sprawdzono: ' + item.checked_at,
    '- Źródło: ' + item.url,
    '- Zakres:',
    ...item.details.map(line => '  - ' + md(line)),
    '- Granice: ' + md(item.limits)
  ].join('\n')).join('\n\n');

  const sources = state.intent.source_documents.map(x => '- [' + md(x.label) + '](' + x.ref + ') — ' + md(x.purpose)).join('\n');
  const next = r.next_steps.map((x, i) => (i + 1) + '. **' + md(x.id) + ':** ' + md(x.action) + '\n   Kryterium: ' + md(x.acceptance)).join('\n');
  const limitations = Object.entries(state.environment_snapshot)
    .filter(([key]) => key !== 'checked_at')
    .map(([key, value]) => '- **' + md(key) + '**: ' + md(value)).join('\n');

  return [
    '# KONTYNUACJA — F1: Warsztat sekwencji obrazów',
    '',
    '> Ten widok jest generowany z KONTYNUACJA.json. Edytuj JSON, a następnie uruchom node tools/kontynuacja.mjs --render. CI sprawdza zgodność obu plików i spójność punktu wznowienia.',
    '',
    '## Karta przekazania',
    '',
    '- Run: ' + code(h.run_id) + ' (' + h.handoff_kind + ')',
    '- Repozytorium medium: [' + state.project + '](https://github.com/' + state.project + ')',
    '- Gałąź robocza: ' + code(h.source_branch),
    '- Anchor stanu: ' + code(h.state_anchor_sha),
    '- Baza: ' + code(h.base_branch) + ' @ ' + code(h.base_sha),
    '- Zapisano: ' + h.recorded_at,
    '',
    '### Jawny zakres zmian po anchorze',
    '',
    list(h.expected_changes.length ? h.expected_changes : ['(brak dodatkowych plików)']),
    '',
    '## Zakres tej linii',
    '',
    '- ID: ' + code(w.id),
    '- Linia: ' + w.title,
    '- Medium: **' + w.medium + '**',
    '- Rola medium: ' + w.medium_role,
    '',
    '## Cel F1 — warsztat sekwencji obrazów',
    '',
    state.intent.north_star,
    '',
    '**Odpowiedzialność linii:** ' + w.responsibility,
    '',
    '**Model pracy:** ' + state.intent.working_model,
    '',
    '**Rezultat docelowy:** ' + w.deliverable,
    '',
    '### Granice narzędzia',
    '',
    list(w.product_boundaries),
    '',
    '### Zasady, których nie wolno zgubić',
    '',
    list(state.intent.non_negotiables),
    '',
    '### Źródła intencji F1 i kontekstu medium',
    '',
    sources,
    '',
    '**Czego ta linia nie przejmuje:** ' + w.not_responsible_for,
    '',
    '**Granica projektowa:** ' + state.intent.broader_scope_note,
    '',
    '## Aktywny run',
    '',
    '- Faza: ' + code(r.phase),
    '- Status pracy: ' + code(r.status) + '; status produktu: ' + code(r.product_status),
    '- Cel: ' + r.objective,
    '',
    '### Co zostało zrobione',
    '',
    list(r.completed),
    '',
    '### Co pozostaje',
    '',
    next,
    '',
    '### Nierozstrzygnięte',
    '',
    list(r.unresolved),
    '',
    '## Rejestr dowodów',
    '',
    evidence,
    '',
    '## Ograniczenia środowiska w chwili zapisu',
    '',
    'Sprawdzone: ' + state.environment_snapshot.checked_at,
    '',
    limitations,
    '',
    '## Kontrakt odzyskiwania',
    '',
    'Nowa rozmowa ma odczytać:',
    '',
    list(state.recovery_contract.first_read),
    '',
    'Następnie ma zweryfikować:',
    '',
    list(state.recovery_contract.required_checks),
    '',
    '### Fraza wznowienia',
    '',
    '> ' + state.recovery_contract.resume_prompt,
    ''
  ].join('\n');
}

export function evidenceRefCandidates(ref) {
  if (typeof ref !== 'string' || !ref.trim() || ref.startsWith('-') || ref.includes('\\\\')) return [];
  return ['refs/remotes/origin/' + ref, 'refs/heads/' + ref];
}

export function unexpectedDrift(paths, expectedChanges = []) {
  const expected = new Set(expectedChanges);
  return paths.filter(path => !ALLOWED_HANDOFF_DRIFT.has(path) && !expected.has(path));
}

export function missingExpectedChanges(paths, expectedChanges = []) {
  const actual = new Set(paths);
  return expectedChanges.filter(path => !actual.has(path));
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function isAncestor(older, newer) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', older, newer], { cwd: ROOT, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function check() {
  const errors = [];
  let state;
  try {
    state = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  } catch (error) {
    console.error('HANDOFF INVALID: cannot read KONTYNUACJA.json: ' + error.message);
    process.exitCode = 1;
    return;
  }

  const schemaErrors = validateState(state);
  if (schemaErrors.length) {
    console.error('HANDOFF INVALID / PROVISIONAL');
    for (const error of schemaErrors) console.error('- ' + error);
    process.exitCode = 1;
    return;
  }
  const rendered = renderMarkdown(state);
  const currentMarkdown = readFileSync(MD_PATH, 'utf8');
  if (rendered !== currentMarkdown) errors.push('KONTYNUACJA.md is stale; run node tools/kontynuacja.mjs --render');

  let head;
  try {
    head = git(['rev-parse', 'HEAD']);
    if (!isAncestor(state.handoff.state_anchor_sha, head)) errors.push('state_anchor_sha is not an ancestor of current HEAD');
    if (!isAncestor(state.handoff.base_sha, state.handoff.state_anchor_sha)) errors.push('base_sha is not an ancestor of state_anchor_sha');
    for (const item of state.evidence) {
      if (!SHA.test(item.tested_sha)) continue;
      const refs = evidenceRefCandidates(item.tested_ref);
      let evidenceHead = null;
      for (const ref of refs) {
        try {
          evidenceHead = git(['rev-parse', '--verify', ref + '^{commit}']);
          break;
        } catch {
          // A detached checkout may expose the branch only as a local head.
        }
      }
      if (!evidenceHead) {
        errors.push('evidence ' + item.id + ' tested_ref is not available in this checkout: ' + item.tested_ref);
      } else if (!isAncestor(item.tested_sha, evidenceHead)) {
        errors.push('evidence ' + item.id + ' SHA is not an ancestor of tested_ref ' + item.tested_ref);
      }
    }

    const changed = git(['diff', '--name-only', state.handoff.state_anchor_sha + '..HEAD']).split('\n').filter(Boolean);
    const unexpected = unexpectedDrift(changed, state.handoff.expected_changes);
    const missingExpected = missingExpectedChanges(changed, state.handoff.expected_changes);
    if (unexpected.length) errors.push('uncheckpointed drift after state anchor: ' + unexpected.join(', '));
    if (missingExpected.length) errors.push('declared handoff changes are missing from the diff: ' + missingExpected.join(', '));

    const dirty = git(['status', '--porcelain']);
    if (dirty) errors.push('working tree is not clean: ' + dirty.split('\n').slice(0, 8).join(', '));
  } catch (error) {
    errors.push('git verification failed: ' + error.message);
  }

  if (errors.length) {
    console.error('HANDOFF INVALID / PROVISIONAL');
    for (const error of errors) console.error('- ' + error);
    process.exitCode = 1;
    return;
  }

  console.log('HANDOFF PACKAGE: RECOVERABLE');
  console.log('- Current HEAD: ' + head);
  console.log('- State anchor: ' + state.handoff.state_anchor_sha);
  console.log('- Anchor ancestry: PASS');
  console.log('- Post-anchor drift: only the explicitly allowed handoff files');
  console.log('- KONTYNUACJA.md <-> KONTYNUACJA.json: synchronized');
  console.log('- Working tree: clean');
  console.log('NOTE: this validates repository continuity only; the next conversation must re-check remote CI, preview/runtime and current tool access.');
}

function main() {
  const mode = process.argv[2];
  if (mode === '--render') {
    const state = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
    const errors = validateState(state);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exitCode = 1;
      return;
    }
    writeFileSync(MD_PATH, renderMarkdown(state), 'utf8');
    console.log('Rendered KONTYNUACJA.md from KONTYNUACJA.json');
    return;
  }
  if (mode === '--check') return check();
  console.error('Usage: node tools/kontynuacja.mjs --render|--check');
  process.exitCode = 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
