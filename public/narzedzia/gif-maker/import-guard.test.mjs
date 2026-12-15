import test from 'node:test';
import assert from 'node:assert/strict';
import { createImportGuard } from './import-guard.mjs';

test('a newer import invalidates results from an older import',()=>{
  const guard = createImportGuard();
  const older = guard.begin();
  assert.equal(guard.isCurrent(older),true);
  const newer = guard.begin();
  assert.equal(guard.isCurrent(older),false);
  assert.equal(guard.isCurrent(newer),true);
});

test('invalid tokens are never current',()=>{
  const guard = createImportGuard();
  guard.begin();
  assert.equal(guard.isCurrent(null),false);
  assert.equal(guard.isCurrent('1'),false);
});
