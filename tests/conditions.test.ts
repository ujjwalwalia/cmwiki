import test from 'node:test';
import assert from 'node:assert/strict';
import { PITCHES, WEATHERS, readConditions } from '../src/lib/conditions';

test('conditions: every pitch and weather pair has advice', () => {
  for (const p of PITCHES) for (const w of WEATHERS) {
    const r = readConditions(p.id, w.id);
    assert.ok(r.verdict && r.plan, `${p.id} + ${w.id}`);
    assert.ok(r.seamTurn >= 0 && r.spinTurn >= 0);
  }
});

test('conditions: the reading matches the pitch & weather guide', () => {
  assert.equal(readConditions('green', 'overcast').seam, 'strongly helped');
  assert.equal(readConditions('dusty', 'hot').spin, 'strongly helped');
  assert.equal(readConditions('flat', 'sunny').bat, 'strongly helped');
  const even = readConditions('standard', 'sunny');
  assert.deepEqual([even.seam, even.spin, even.bat], ['neutral', 'neutral', 'helped']);
});
