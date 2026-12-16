import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDependencyPath, MAX_DEPENDENCY_HOPS } from '../src/dependency-path.ts';
import { buildWorkGraph } from '../src/work-graph.ts';
import type { WorkItem } from '../src/work-graph.ts';

const work = (id: string, state: string, dependencyIds: string[]): WorkItem => ({
  id, title: id, state, dependencyIds,
});

test('walks only verified visible blocker edges, stops at unknown boundaries and preserves the root', () => {
  const source = [
    work('original.root', 'active', ['wait-B', 'hidden-ref', 'complete', 'loop']),
    work('wait-B', 'unknown', ['wait-C']),
    work('wait-C', 'active', ['hidden-C']),
    work('complete', 'accepted', []),
    work('loop', 'active', ['loop']),
    work('unrelated', 'active', []),
  ];
  const graph = buildWorkGraph(source, ['accepted']);
  const direct = buildDependencyPath(graph, 'original.root', [])!;
  assert.deepEqual(direct.choices.map(c => [c.dependency.id, c.dependency.state, c.stop]), [
    ['wait-B', 'unconfirmed', undefined],
    ['hidden-ref', 'missing', 'unavailable'],
    ['complete', 'satisfied', 'satisfied'],
    ['loop', 'unconfirmed', undefined],
  ]);
  assert.equal(direct.choices[1].dependency.target, undefined);
  const walk = buildDependencyPath(graph, 'original.root', ['wait-B', 'wait-C', 'hidden-C'])!;
  assert.deepEqual(walk.steps.map(item => item.id), ['original.root', 'wait-B', 'wait-C']);
  assert.equal(walk.current.id, 'wait-C');
  assert.equal(walk.truncated, true);
  assert.equal(walk.choices[0].stop, 'unavailable');
  assert.equal(buildDependencyPath(graph, 'original.root', ['unrelated'])?.current.id, 'original.root');
  assert.equal(buildDependencyPath(graph, 'original.root', ['complete'])?.current.id, 'original.root');
  assert.equal(buildDependencyPath(graph, 'original.root', ['loop', 'loop'])?.choices[0].stop, 'cyclic');
  assert.equal(buildDependencyPath(graph, 'unknown-root', []), undefined);
  assert.strictEqual(walk.steps[0], source[0]);

  const chain = Array.from({ length: MAX_DEPENDENCY_HOPS + 3 }, (_, index) =>
    work('N' + index, 'active', index < MAX_DEPENDENCY_HOPS + 2 ? ['N' + (index + 1)] : []));
  const bounded = buildDependencyPath(buildWorkGraph(chain, ['accepted']), 'N0', chain.slice(1).map(x => x.id))!;
  assert.equal(bounded.steps.length, MAX_DEPENDENCY_HOPS + 1);
  assert.equal(bounded.choices[0].stop, 'limit');
  assert.equal(bounded.truncated, true);
});
