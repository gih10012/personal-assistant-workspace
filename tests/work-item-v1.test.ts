import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWorkItemV1 } from '../src/work-item-v1.ts';
import { buildWorkGraph } from '../src/work-graph.ts';

// Produced by the public backend work_item_view with synthetic Revision inputs.
const blocked = {
  "format": "workspace-work-item-view/1",
  "item_id": "item",
  "parent_id": "parent",
  "dependency_ids": [
    "source"
  ],
  "recorded_business_state": "closed",
  "revisions": {
    "heads": [
      {
        "event_id": "delete",
        "tombstone": true
      },
      {
        "event_id": "edit",
        "tombstone": false
      }
    ],
    "pending_event_ids": [
      "pending"
    ],
    "missing_predecessor_ids": [
      "absent"
    ],
    "conflict": true,
    "tombstoned": true
  }
};
const ready = {
  "format": "workspace-work-item-view/1",
  "item_id": "item",
  "parent_id": "parent",
  "dependency_ids": [
    "source"
  ],
  "recorded_business_state": "closed",
  "revisions": {
    "heads": [
      {
        "event_id": "root",
        "tombstone": false
      }
    ],
    "pending_event_ids": [],
    "missing_predecessor_ids": [],
    "conflict": false,
    "tombstoned": false
  }
};

test('preserves v1 business facts without satisfying uncertain dependencies', () => {
  const titles = new Map([['item', 'Trusted item title']]);
  const item = parseWorkItemV1(blocked, titles);
  assert.equal(item.recordedBusinessState, 'closed');
  assert.equal(item.viewStatus, 'tombstoned');
  assert.equal(item.conflict, true);
  assert.deepEqual(item.pendingEventIds, ['pending']);
  assert.deepEqual(item.missingPredecessorIds, ['absent']);
  assert.equal(item.parentId, 'parent');
  assert.deepEqual(item.dependencyIds, ['source']);
  const dependent = { id: 'downstream', title: 'Downstream', state: 'open', dependencyIds: ['item'] };
  const edge = (target: typeof item) => buildWorkGraph([target, dependent], ['closed']).dependencies.get('downstream')?.[0]?.state;
  assert.equal(edge(item), 'unconfirmed');
  assert.equal(edge(parseWorkItemV1(ready, titles)), 'satisfied');
  assert.equal(parseWorkItemV1(ready, new Map()).viewStatus, 'loading');
  assert.throws(() => parseWorkItemV1({ ...ready, format: 'unsupported' }, titles), /invalid_workspace/);
  assert.throws(() => parseWorkItemV1({ ...blocked, revisions: { ...blocked.revisions, tombstoned: false } }, titles), /invalid_workspace/);
});
