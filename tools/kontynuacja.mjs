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
  const r = state.current_run;
  const evidence = state.evidence.map(item => [
    '### ' + item.id + ' — ' + item.status + ' / ' + item.level,
    '- SHA dowodu: \`' + item.tested_sha + '\`',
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
    .map(([key, value]) => '- **' + md(key) + ':** ' + md(value)).join('\n');

  return [
    '# KONTYNUACJA — Jaskinia',
    '',
    '> Ten widok jest generowany z \`KONTYNUACJA.json\`. Edytuj JSON, a następnie uruchom \`node tools/kontynuacja.mjs --render\`. CI sprawdza zgodność obu plików i spójność punktu wznowienia.',
    '',
    '## Karta przekazania',
    '',
    '- Run: \`' + h.run_id + '\` (' + h.handoff_kind + ')',
    '- Repo: [' + state.project + '](https://github.com/' + state.project + ')',
    '- Gałąź źródłowa: \`' + h.source_branch + '\`',
    '- Anchor stanu: \`' + h.state_anchor_sha + '\`',
    '- Baza: \`' + h.base_branch + '\` @ \`' + h.base_sha + '\`',
    '- Zapisano: ' + h.recorded_at,
    '',
    '## Po co istnieje Jaskinia',
    '',
    state.intent.north_star,
    '',
    '**Model roboczy:** ' + state.intent.working_model,
    '',
    '### Decyzje i granice, których nie wolno zgubić',
    '',
    list(state.intent.non_negotiables),
    '',
    '### Źródła intencji',
    '',
    sources,
    '',
    '**Zakres międzyprojektowy:** ' + state.intent.broader_scope_note,
    '',
    '## Aktywny run',
    '',
    '- Faza: \`' + r.phase + '\`',
    '- Status pracy: \`' + r.status + '\`; status produktu: \`' + r.product_status + '\`',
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

export function unexpectedDrift(paths) {
  return paths.filter(path => !ALLOWED_HANDOFF_DRIFT.has(path));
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
      if (SHA.test(item.tested_sha) && !isAncestor(item.tested_sha, state.handoff.state_anchor_sha)) {
        errors.push('evidence ' + item.id + ' points to a commit outside the recorded state ancestry');
      }
    }

    const changed = git(['diff', '--name-only', state.handoff.state_anchor_sha + '..HEAD']).split('\n').filter(Boolean);
    const unexpected = unexpectedDrift(changed);
    if (unexpected.length) errors.push('uncheckpointed drift after state anchor: ' + unexpected.join(', '));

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
