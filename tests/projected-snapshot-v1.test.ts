import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProjectedSnapshotV1 } from '../src/projected-snapshot-v1.ts';
import { buildWorkGraph } from '../src/work-graph.ts';

test('projects redacted v1 only and does not turn hidden relationships into evidence', () => {
  const core = { project_id: 'sample', title: 'Synthetic title', status: 'done', parent_id: null,
    dependencies: [], deleted: false, conflicted: true };
  const payload = { items: [
    { ...core, id: 'conflict' },
    { id: 'gone', project_id: 'sample', deleted: true },
    { ...core, id: 'unrecognized', status: 'unknown', conflicted: false },
    { ...core, id: 'consumer', status: 'ready', conflicted: false, dependencies: ['conflict', 'gone', 'unrecognized'],
      description: 'Recorded description', next_step: 'Next action', acceptance: 'Review output',
      result: '   ', plan: 'Not part of the displayed details' },
  ], agents: [{ id: 'agent', project_id: 'sample', observed_at: null }],
  conflicts: [{ project_id: 'sample', entity_type: 'item' }], replica: {} };
  const view = parseProjectedSnapshotV1(payload, 'sample');
  assert.equal(view.relationshipCompleteness, 'unknown');
  assert.equal(view.items[0].recordedStatus, 'done');
  const graph = buildWorkGraph(view.items, ['done']);
  assert.deepEqual(graph.dependencies.get('consumer')?.map(edge => edge.state), ['unconfirmed', 'unconfirmed', 'unconfirmed']);
  assert.equal(view.items[2].recordedStatus, 'unknown');
  assert.equal(view.items[2].state, 'unknown');
  assert.equal(view.items[3].state, 'unknown');
  assert.equal(Object.hasOwn(view.items[3], 'description'), false);
  assert.deepEqual(view.items[3].detail, {
    summary: 'Recorded description', nextStep: 'Next action', acceptance: 'Review output',
  });
  assert.equal(Object.hasOwn(view.items[1], 'detail'), false);
  assert.throws(() => parseProjectedSnapshotV1({ ...payload, items: [
    { ...payload.items[3], result: { raw: 'synthetic' } },
  ] }, 'sample'), /invalid_projected/);
  assert.throws(() => parseProjectedSnapshotV1({ ...payload, items: [
    { ...payload.items[2], status: 'arbitrary' },
  ] }, 'sample'), /invalid_projected/);
  assert.throws(() => parseProjectedSnapshotV1({ ...payload,
    agents: [{ id: 'agent', project_id: 'different' }] }, 'sample'), /invalid_projected/);
  assert.throws(() => parseProjectedSnapshotV1({ ...payload, items: [
    { ...payload.items[0], execution_refs: [] },
  ] }, 'sample'), /invalid_projected/);
  assert.equal(view.items[1].title, 'gone');
  assert.throws(() => parseProjectedSnapshotV1(payload, 'different'), /invalid_projected/);
  assert.throws(() => parseProjectedSnapshotV1({ ...payload, items: [
    { ...payload.items[1], title: 'stale tombstone content' },
  ] }, 'sample'), /invalid_projected/);
});
