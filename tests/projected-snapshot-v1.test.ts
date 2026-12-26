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
      result: '   ', plan: 'Authorized plan' },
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
    summary: 'Recorded description', nextStep: 'Next action', acceptance: 'Review output', plan: 'Authorized plan',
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

test('keeps bounded explicitly projected documents on their task only', () => {
  const row = (id: string) => ({ id, project_id: 'p', title: 'Task', status: 'ready',
    parent_id: null, dependencies: [], deleted: false, conflicted: false });
  const doc = { id: 'note', title: 'Notes', body: 'A line\nAnother line' };
  const snapshot = (documents: unknown) => ({ items: [
    { ...row('first'), documents }, row('second'),
    { id: 'deleted', project_id: 'p', deleted: true },
  ], agents: [], conflicts: [], replica: {} });
  const { items } = parseProjectedSnapshotV1(snapshot([doc]), 'p');
  assert.deepEqual(items[0].detail?.documents, [doc]);
  assert.equal(items[1].detail?.documents, undefined);
  assert.equal(items[2].detail?.documents, undefined);
  assert.throws(() => parseProjectedSnapshotV1(snapshot([doc, doc]), 'p'));
  assert.throws(() => parseProjectedSnapshotV1(snapshot([{ ...doc, body: 'x'.repeat(262145) }]), 'p'));
});

test('keeps explicitly projected plan source without deriving a plan for other tasks', () => {
  const row = (id: string) => ({ id, project_id: 'p', title: 'Task', status: 'ready',
    parent_id: null, dependencies: [], deleted: false, conflicted: false });
  const plan = '## Scope\n- Check prototype <draft>\n';
  const snapshot = (value: unknown) => ({ items: [
    { ...row('planned'), plan: value }, row('unspecified'), { ...row('blank'), plan: ' \n ' },
  ], agents: [], conflicts: [], replica: {} });
  const { items } = parseProjectedSnapshotV1(snapshot(plan), 'p');
  assert.deepEqual(items.map(item => item.detail?.plan), [plan, undefined, undefined]);
  assert.throws(() => parseProjectedSnapshotV1(snapshot('x'.repeat(262145)), 'p'), /invalid_projected/);
  assert.throws(() => parseProjectedSnapshotV1(snapshot({ body: plan }), 'p'), /invalid_projected/);
});

test('enforces the projector identifier, collection and display bounds, including omitted metadata', () => {
  const row = { id: 'A', project_id: 'p', title: 'Task', status: 'ready',
    parent_id: null, dependencies: [], deleted: false, conflicted: false };
  const snapshot = { items: [row], agents: [], conflicts: [], replica: {} };
  const reject = (item: object) => assert.throws(() => parseProjectedSnapshotV1({
    ...snapshot, items: [{ ...row, ...item }],
  }, 'p'), /invalid_projected/);
  for (const item of [
    { id: 'p/' }, { id: 'x'.repeat(129) }, { parent_id: '../x' }, { dependencies: ['x\n'] },
    { parent_id: 'outside' }, { dependencies: ['outside'] },
    { dependencies: Array.from({ length: 257 }, (_, n) => 'D' + n) },
    { documents: [{ id: 'not allowed', title: '', body: '' }] },
    { title: '😀'.repeat(4097) }, { plan: '\uD800' }, { owner: { raw: 'hidden' } },
    { configured_model: 'm'.repeat(8193) }, { priority: true }, { priority: 11 }, { difficulty: 'D4' },
  ]) reject(item);
  for (const invalid of [
    { agents: [{ project_id: 'p', id: 'bad/id' }] },
    { agents: [{ project_id: 'p', id: 'one', task_id: 'bad/id' }] },
    { conflicts: [{ project_id: 'p', entity_type: 'other' }] },
    { conflicts: Array(1001).fill({ project_id: 'p', entity_type: 'item' }) },
    { items: Array.from({ length: 1001 }, (_, n) => ({ ...row, id: 'item' + n })) },
  ]) assert.throws(() => parseProjectedSnapshotV1({ ...snapshot, ...invalid }, 'p'), /invalid_projected/);
  const plan = '😀'.repeat(131072);
  const items = Array.from({ length: 12 }, (_, n) => ({ ...row, id: 'item' + n, plan }));
  assert.throws(() => parseProjectedSnapshotV1({ ...snapshot, items }, 'p'), /invalid_projected/);
  assert.equal(parseProjectedSnapshotV1({ ...snapshot, items: items.slice(0, 11) }, 'p').items.length, 11);
});
