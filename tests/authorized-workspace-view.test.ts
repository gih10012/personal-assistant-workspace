import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthorizedWorkspaceView } from '../src/authorized-workspace-view.ts';

test('composes authorized session lifetime and project redaction without stale presentation', async () => {
  const fixture = (project: string) => ({ items: [{ id: 'synthetic', project_id: project,
    title: 'Synthetic', status: 'unknown', parent_id: null, dependencies: [], deleted: false, conflicted: false }],
  agents: [], conflicts: [], replica: {} });
  const view = createAuthorizedWorkspaceView();
  const session = Symbol();
  const a = { session, projectId: 'a' };
  const b = { session, projectId: 'b' };
  assert.equal(view.presentation(a).status, 'unavailable');
  let calls = 0;
  let finish!: (value: unknown) => void;
  let oldSignal: AbortSignal | undefined;
  view.setBinding({ ...a, read: async signal => {
    calls++;
    if (calls === 1) return fixture('a');
    oldSignal = signal;
    return new Promise(resolve => { finish = resolve; });
  } });
  assert.equal(calls, 0);
  assert.equal(await view.refresh(a), 'applied');
  assert.equal(view.presentation(a).status, 'ready');
  assert.equal(view.presentation(b).status, 'unavailable');
  assert.equal(view.presentation({ ...a, session: Symbol() }).status, 'unavailable');
  const old = view.refresh(a);
  view.setBinding({ ...b, read: async () => fixture('a') });
  assert.equal(oldSignal?.aborted, true);
  finish(fixture('a'));
  assert.equal(await old, 'discarded');
  assert.equal(view.presentation(b).status, 'not-loaded');
  assert.equal(await view.refresh(b), 'failed');
  assert.equal(view.presentation(b).status, 'not-loaded');
  view.setBinding(null);
  assert.equal(view.presentation(b).status, 'unavailable');
  assert.equal(await view.refresh(b), 'discarded');
});
