import test from 'node:test';
import assert from 'node:assert/strict';
import { filterVisibleWorkItems } from '../src/work-item-list.ts';
import { buildWorkGraph } from '../src/work-graph.ts';
import type { WorkItem } from '../src/work-graph.ts';

test('finds a nested visible item by title or ID without filtering its original graph', () => {
  const items: WorkItem[] = [
    { id: 'P', title: 'Parent', state: 'ready', dependencyIds: [] },
    { id: 'D', title: 'Hidden by the filter', state: 'done', dependencyIds: [] },
    { id: 'C-12', title: '设计 Child', state: 'ready', parentId: 'P', dependencyIds: ['D'] },
    { id: 'C-13', title: '设计 second', state: 'ready', parentId: 'P', dependencyIds: [] },
  ];
  assert.equal(filterVisibleWorkItems(items, '  '), items);
  assert.deepEqual(filterVisibleWorkItems(items, ' c-12 '), [items[2]]);
  assert.deepEqual(filterVisibleWorkItems(items, '设计'), [items[2], items[3]]);
  assert.deepEqual(filterVisibleWorkItems(items, 'done'), []);
  const graph = buildWorkGraph(items, ['done']);
  assert.equal(graph.displayParent.get('C-12'), 'P');
  assert.equal(graph.dependencies.get('C-12')?.[0].state, 'satisfied');
});
