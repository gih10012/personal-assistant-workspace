import assert from 'node:assert/strict';
import test from 'node:test';
import { buildWorkGraph } from '../src/work-graph.ts';
import type { WorkItem } from '../src/work-graph.ts';

test('original business IDs, exact completion, unknown/missing dependencies and cycles', () => {
  const item = (id: string, state: string, dependencyIds: readonly string[], parentId?: string): WorkItem =>
    Object.freeze({ id, title: id, state, dependencyIds, ...(parentId === undefined ? {} : { parentId }) });
  const data = Object.freeze([
    item('original.root', 'active', ['A', 'B', 'C', 'Z', 'missing']),
    item('A', 'verified-business-close', [], 'original.root'),
    item('B', 'closed', [], 'original.root'),
    item('C', 'unknown', [], 'original.root'),
    item('orphan', 'queued', [], 'missing-parent'),
    item('X', 'verified-business-close', ['Y'], 'Y'),
    item('Y', 'verified-business-close', ['X'], 'X'),
    item('Z', 'runner_completed', [], 'X'),
  ]);
  const graph = buildWorkGraph(data, ['verified-business-close']);
  assert.deepEqual(graph.roots.map(x => x.id), ['original.root', 'orphan', 'X', 'Y']);
  assert.deepEqual(graph.children.get('original.root')?.map(x => x.id), ['A', 'B', 'C']);
  assert.deepEqual([...graph.parentIssues], [['orphan', 'missing'], ['X', 'cyclic'], ['Y', 'cyclic']]);
  assert.equal(graph.displayParent.get('Z'), 'X');
  assert.equal(graph.byId.get('X')?.parentId, 'Y');
  assert.equal(graph.byId.get('B')?.state, 'closed');
  assert.deepEqual(graph.dependencies.get('original.root')?.map(x => [x.id, x.state]), [
    ['A', 'satisfied'], ['B', 'unconfirmed'], ['C', 'unconfirmed'], ['Z', 'unconfirmed'], ['missing', 'missing'],
  ]);
  assert.equal(graph.dependencies.get('X')?.[0].state, 'cyclic');
  assert.equal(graph.dependencies.get('Y')?.[0].state, 'cyclic');
  assert.throws(() => buildWorkGraph([data[0], data[0]], ['verified-business-close']), /ID/);
  assert.throws(() => buildWorkGraph(data, ['unknown']), /unknown/);
});
