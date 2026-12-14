import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateState, renderMarkdown, unexpectedDrift, evidenceRefCandidates, missingExpectedChanges, isSafeRepoRelativePath } from './kontynuacja.mjs';

const good = {
  schema_version:1,
  project:'Jozzpoly/Jaskinia',
  workstream:{
    id:'F1-sekwencje-obrazu',title:'Warsztat sekwencji obrazów',
    responsibility:'Local PNG sequence tool.',medium:'Jaskinia',
    medium_role:'Host only.',deliverable:'Timed GIF and future video.',
    not_responsible_for:'Platform development.',product_boundaries:['Local processing.']
  },
  handoff:{
    run_id:'test-run',source_branch:'experiment/test',base_branch:'main',
    base_sha:'4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9',
    state_anchor_sha:'0aeda3deb1208a0eb3be282a4e480685cfb1299c',
    recorded_at:'2026-12-14T01:51:39Z',handoff_kind:'ACTIVE_WORK',expected_changes:[]
  },
  intent:{
    north_star:'An open shared home.',
    working_model:'Tools and problem spaces co-evolve.',
    non_negotiables:['Do not overclaim evidence.'],
    source_documents:[{label:'Issue',ref:'https://github.com/Jozzpoly/Jaskinia/issues/211',purpose:'Owner intent.'}],
    broader_scope_note:'A project-specific handoff.'
  },
  current_run:{
    phase:'continuity',status:'ACTIVE',product_status:'PARTIAL',objective:'Test handoff validation.',
    completed:['One fact'],next_steps:[{id:'next',action:'Do the next thing.',acceptance:'A concrete result.'}],
    unresolved:['One unknown']
  },
  evidence:[{
    id:'ci',kind:'github-actions',status:'PASS',level:'CI',
    tested_sha:'0aeda3deb1208a0eb3be282a4e480685cfb1299c',
    tested_ref:'main',
    checked_at:'2026-12-14T01:51:00Z',
    url:'https://github.com/Jozzpoly/Jaskinia/actions/runs/49194063134',
    details:['Tests passed.'],limits:'No UI proof.'
  }],
  environment_snapshot:{checked_at:'2026-12-14T01:51:39Z',local_checkout:'Unavailable.'},
  recovery_contract:{first_read:['KONTYNUACJA.json'],required_checks:['Check HEAD.'],resume_prompt:'Recover and verify first.'}
};

test('accepts a complete handoff state',()=>{
  assert.deepEqual(validateState(good),[]);
});

test('rejects abbreviated or malformed commit identifiers',()=>{
  const broken=structuredClone(good);
  broken.handoff.state_anchor_sha='0aeda3';
  assert.ok(validateState(broken).some(error=>error.includes('full 40-character SHA')));
});

test('rejects a handoff without a concrete next step',()=>{
  const broken=structuredClone(good);
  broken.current_run.next_steps=[];
  assert.ok(validateState(broken).some(error=>error.includes('non-empty next_steps')));
});

test('renders a human-readable view from the canonical state',()=>{
  const rendered=renderMarkdown(good);
  assert.match(rendered,/generowany z/);
  assert.match(rendered,/0aeda3deb1208a0eb3be282a4e480685cfb1299c/);
  assert.match(rendered,/A concrete result/);
});

test('allows only known handoff files to differ after the state anchor',()=>{
  assert.deepEqual(unexpectedDrift(['KONTYNUACJA.json','tools/kontynuacja.mjs']),[]);
  assert.deepEqual(unexpectedDrift(['public/jaskinia/jaskinia.js']),['public/jaskinia/jaskinia.js']);
});

test('requires a workstream distinct from its hosting medium',()=>{
  const broken=structuredClone(good);
  delete broken.workstream;
  assert.ok(validateState(broken).some(error=>error.includes('workstream')));
});

test('requires an exact source branch for every evidence item',()=>{
  const broken=structuredClone(good);
  delete broken.evidence[0].tested_ref;
  assert.ok(validateState(broken).some(error=>error.includes('tested_ref')));
});

test('resolves evidence ancestry against the branch that produced it',()=>{
  assert.deepEqual(evidenceRefCandidates('probe/frame-maker-gif-now'),[
    'refs/remotes/origin/probe/frame-maker-gif-now',
    'refs/heads/probe/frame-maker-gif-now'
  ]);
  assert.deepEqual(evidenceRefCandidates('-f'),[]);
});

test('renders the F1 workstream and states that Jaskinia is the medium',()=>{
  const rendered=renderMarkdown(good);
  assert.match(rendered,/F1.*Warsztat sekwencji obrazów/);
  assert.match(rendered,/Host only/);
  assert.match(rendered,/Local PNG sequence tool/);
});

test('declares exact one-run code changes without opening a permanent wildcard',()=>{
  const declared=['public/narzedzia/gif-maker/app.mjs'];
  const actual=[...declared,'KONTYNUACJA.json'];
  assert.deepEqual(unexpectedDrift(actual,declared),[]);
  assert.deepEqual(missingExpectedChanges(actual,declared),[]);
  assert.deepEqual(unexpectedDrift([...actual,'worker/index.mjs'],declared),['worker/index.mjs']);
});

test('rejects stale expected-change declarations',()=>{
  assert.deepEqual(missingExpectedChanges(['KONTYNUACJA.json'],['public/narzedzia/gif-maker/app.mjs']),['public/narzedzia/gif-maker/app.mjs']);
});

test('rejects unsafe or duplicate expected-change paths',()=>{
  const broken=structuredClone(good);
  broken.handoff.expected_changes=['../private/file','public/index.html','public/index.html','/tmp/file','bad\\\\path'];
  const errors=validateState(broken);
  assert.ok(errors.some(error=>error.includes('safe repository-relative path')));
  assert.ok(errors.some(error=>error.includes('duplicate path')));
  assert.equal(isSafeRepoRelativePath('public/narzedzia/gif-maker/app.mjs'),true);
  assert.equal(isSafeRepoRelativePath('../outside.md'),false);
});

test('renders the declared transition scope in the recovery document',()=>{
  const copy=structuredClone(good);
  copy.handoff.expected_changes=['public/narzedzia/gif-maker/app.mjs'];
  assert.ok(renderMarkdown(copy).includes('public/narzedzia/gif-maker/app.mjs'));
});
