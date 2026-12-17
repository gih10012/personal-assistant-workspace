import test from 'node:test';
import assert from 'node:assert/strict';
import { observationAge } from '../src/agent-observation-time.ts';
import { parseProjectedSnapshotV1 } from '../src/projected-snapshot-v1.ts';

test('projects only same-project agent observations and does not turn old or unknown records into live activity', () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const agent = { id: 'agent', project_id: 'sample', task_id: 'not-an-inferred-task',
    name: 'Synthetic Agent', activity: 'Recorded activity', configured_model: 'config-model',
    configured_effort: 'config-effort', observed_model: 'observed-model',
    observed_effort: 'observed-effort', observed_at: '2026-01-01T11:59:59Z' };
  const payload = { items: [], agents: [agent, { id: 'unknown', project_id: 'sample', observed_at: null }],
    conflicts: [], replica: {} };
  const { agents } = parseProjectedSnapshotV1(payload, 'sample');
  assert.deepEqual(agents[0], { id: 'agent', name: 'Synthetic Agent', activity: 'Recorded activity',
    configuredModel: 'config-model', configuredEffort: 'config-effort', observedModel: 'observed-model',
    observedEffort: 'observed-effort', observedAt: '2026-01-01T11:59:59Z' });
  assert.equal(agents[1].observedModel, undefined);
  assert.equal(agents[1].configuredModel, undefined);
  assert.equal(observationAge(agents[0].observedAt, now), 'recent');
  assert.equal(observationAge('2026-01-01T11:55:00Z', now), 'stale');
  const shortlyAfterMidnight = Date.parse('2026-01-02T00:01:00Z');
  assert.equal(observationAge('2026-01-01T24:00:00Z', shortlyAfterMidnight), 'unknown');
  assert.equal(observationAge('2026-01-02T00:00:00Z', shortlyAfterMidnight), 'recent');
  assert.equal(observationAge('2026-01-02T00:00:00Z\n', shortlyAfterMidnight), 'unknown');
  for (const unknown of [agents[1].observedAt, '2026-01-01T12:01:00Z',
      '2025-02-31T01:00:00Z', '2026-01-01T11:55:00', 'malformed']) {
    assert.equal(observationAge(unknown, now), 'unknown');
  }
  for (const invalid of [[agent, agent], [{ ...agent, evidence_ref: 'synthetic' }],
      [{ ...agent, project_id: 'foreign' }], [{ ...agent, observed_at: 1 }]]) {
    assert.throws(() => parseProjectedSnapshotV1({ ...payload, agents: invalid }, 'sample'), /invalid_projected/);
  }
});
