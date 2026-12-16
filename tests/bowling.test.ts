import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlan, validatePlan, phaseCounts, FORMATS, STRATEGIES } from '../src/lib/bowling';

for (const f of FORMATS) {
  for (const s of STRATEGIES) {
    test(`${s.label} plan is valid for ${f.label}`, () => {
      const plan = buildPlan(s.id, f.overs);
      assert.deepEqual(validatePlan(plan, f.overs), [], plan.map((b) => b + 1).join(','));
    });
  }
}

test('Standard puts B1 and B2 at the start and the death in T20', () => {
  const t20 = FORMATS[0];
  const plan = buildPlan('standard', 20);
  assert.deepEqual(plan.slice(0, 4), [0, 1, 0, 1]);
  assert.deepEqual(plan.slice(16), [0, 1, 0, 1]);
  const counts = phaseCounts(plan, t20);
  assert.equal(counts[0].death + counts[1].death, 4);
});
