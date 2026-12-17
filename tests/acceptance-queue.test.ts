import assert from 'node:assert/strict';
import test from 'node:test';
import { projectAcceptanceQueue } from '../src/acceptance-queue.ts';
import { parseProjectedSnapshotV1 } from '../src/projected-snapshot-v1.ts';

test('only explicit live pending acceptance in authorized projection is shown', () => {
  const live = (id: string, status: string, conflicted = false) => ({
    id, project_id: 'p', title: 'Title ' + id, status, parent_id: null,
    dependencies: [], deleted: false, conflicted,
  });
  const snapshot = parseProjectedSnapshotV1({
    agents: [], conflicts: [], replica: {},
    items: [live('pending', 'pending_acceptance'), live('merge', 'waiting_merge'),
      live('done', 'done'), live('unknown', 'unknown'), live('conflict', 'pending_acceptance', true),
      { id: 'deleted', project_id: 'p', deleted: true },
      ...Array.from({ length: 50 }, (_, index) => live('more-' + index, 'pending_acceptance'))],
  }, 'p');
  const result = projectAcceptanceQueue({ kind: 'authorized-projection', snapshot,
    detailsById: new Map([['pending', { nextStep: '  Check <evidence>  ' }],
      ['merge', { nextStep: 'Not an acceptance item' }]]) });
  assert.equal(result.available, true);
  assert.equal(result.items.length, 50);
  assert.equal(result.omitted, 1);
  assert.deepEqual(result.items[0], { id: 'pending', displayId: 'pending', title: 'Title pending',
    nextStep: 'Check <evidence>' });
  assert.equal(result.items[1]?.nextStep, undefined);
  assert.equal(result.items.some(item => ['merge', 'done', 'unknown', 'conflict', 'deleted'].includes(item.id)), false);
  assert.deepEqual(projectAcceptanceQueue({ kind: 'demo' }), { available: false, items: [], omitted: 0 });
  assert.deepEqual(projectAcceptanceQueue({ kind: 'unavailable' }), { available: false, items: [], omitted: 0 });
});
