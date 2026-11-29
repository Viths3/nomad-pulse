import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transition, uptime, safeWindow } from '../server/policy.js';
import { createDemo, simulate } from '../client/src/demo.js';
test('two failures open an incident and two successes resolve it without flapping', () => {
  const first = transition('up', false, 0, 3);
  assert.equal(first.status, 'up'); assert.equal(first.opened, false);
  const down = transition(first.status, false, first.failureStreak, first.successStreak);
  assert.equal(down.opened, true); assert.equal(down.status, 'down');
  assert.equal(transition('down', false, 2, 0).opened, false);
  const partial = transition('down', true, 3, 0);
  assert.equal(partial.status, 'down'); assert.equal(partial.resolved, false);
  const recovered = transition(partial.status, true, partial.failureStreak, partial.successStreak);
  assert.equal(recovered.status, 'up'); assert.equal(recovered.resolved, true);
});
test('no percentage is fabricated before the first sample; windows are bounded', () => {
  assert.equal(uptime([]), null); assert.equal(uptime([{ status: 'up' }, { status: 'down' }]), 50);
  assert.equal(safeWindow('7d'), 7); assert.equal(safeWindow('100000d'), 1);
});
test('simulation has an isolated incident lifecycle and starts without fake history', () => {
  const initial = createDemo(); assert.equal(initial.services[0].samples, 0);
  const down = simulate(initial, 'down'); assert.equal(initial.incidents.length, 0); assert.equal(down.incidents.length, 1);
  const again = simulate(down, 'down'); assert.equal(again.incidents.length, 1);
  const up = simulate(again, 'up'); assert.ok(up.incidents[0].resolvedAt); assert.equal(up.services[0].status, 'up');
  assert.equal(simulate(up, 'slow').services[0].checks.at(-1)?.ms, 2400);
});
