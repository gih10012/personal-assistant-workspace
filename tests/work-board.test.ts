import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBusinessBoard } from '../src/work-board.ts';
import { buildWorkGraph } from '../src/work-graph.ts';
import type { WorkItem } from '../src/work-graph.ts';

test('the board groups exact business states, preserves IDs and keeps existing blockers', () => {
  const source: readonly WorkItem[] = Object.freeze([
    Object.freeze({ id: 'original.root', title: 'Main', state: 'active', dependencyIds: ['A', 'B', 'missing'] }),
    Object.freeze({ id: 'A', title: 'A', state: 'accepted', parentId: 'original.root', dependencyIds: [] }),
    Object.freeze({ id: 'B', title: 'B', state: 'runner_completed', dependencyIds: ['B'] }),
    Object.freeze({ id: 'Case', title: 'C', state: 'Active', dependencyIds: [] }),
    Object.freeze({ id: 'Child', title: 'D', state: 'active', parentId: 'original.root', dependencyIds: ['A'] }),
    Object.freeze({ id: 'Unknown', title: 'E', state: '', dependencyIds: [] }),
  ]);
  const grouping = buildBusinessBoard(buildWorkGraph(source, ['accepted']));
  assert.deepEqual(grouping.map(group => [group.state, group.cards.map(card => [card.item.id, card.blockerCount])]), [
    ['active', [['original.root', 2], ['Child', 0]]],
    ['accepted', [['A', 0]]],
    ['runner_completed', [['B', 1]]],
    ['Active', [['Case', 0]]],
    ['', [['Unknown', 0]]],
  ]);
  assert.strictEqual(grouping[0].cards[1].item, source[4]);
  assert.equal(grouping[0].cards[1].item.parentId, 'original.root');
});
