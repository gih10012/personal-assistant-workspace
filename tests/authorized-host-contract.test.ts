import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { createAuthorizedWorkspaceView } from '../src/authorized-workspace-view.ts';
import type { AuthorizedWorkspaceBinding } from '../src/authorized-workspace-view.ts';
import { attachWorkspaceHostReader, WORKSPACE_SNAPSHOT_PATH } from '../src/workspace-host-reader.ts';
import { buildWorkGraph } from '../src/work-graph.ts';
import { filterVisibleWorkItems } from '../src/work-item-list.ts';

function projected(project: string, details: boolean) {
  return execFileSync('python3', ['-B', 'tests/host_projection.py', project, details ? 'details' : 'basic'],
    { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, PYTHONPATH: '.' } });
}

function snapshot(bytes: Uint8Array) {
  return new Response(bytes, { headers: { 'Content-Type': 'application/json; charset=UTF-8' } });
}

// Use the same reader, view and selection functions as the mounted host panel.
function mount() {
  const view = createAuthorizedWorkspaceView();
  let current: AuthorizedWorkspaceBinding | null = null;
  const pending: Array<{ signal: AbortSignal; reply: (response: Response) => void }> = [];
  const host = attachWorkspaceHostReader({
    setBinding(next) { current = next; view.setBinding(next); },
    unmount() { view.setBinding(null); },
  }, { snapshotPath: WORKSPACE_SNAPSHOT_PATH }, (url, init) => {
    assert.equal(url, '/workspace/api/snapshot');
    return new Promise(resolve => pending.push({ signal: init!.signal!, reply: resolve }));
  });
  const read = () => view.refresh(current);
  const presentation = () => view.presentation(current);
  return { ...host, read, pending, presentation };
}

test('Python projection through the trusted reader exposes granted task details and visible edges only', async () => {
  const host = mount();
  host.setAuthorizedProject('A');
  assert.equal(host.pending.length, 0);
  const bytes = projected('A', true);
  assert.doesNotMatch(bytes.toString(), /hidden-/);
  const read = host.read();
  host.pending.shift()!.reply(snapshot(bytes));
  assert.equal(await read, 'applied');
  const state = host.presentation();
  assert.equal(state.status, 'ready');
  const items = state.snapshot.items;
  const [item] = filterVisibleWorkItems(items, 'TASK-42');
  assert.equal(item.title, '打印清单');
  assert.equal(filterVisibleWorkItems(items, '打印')[0].id, item.id);
  assert.equal(item.parentId, 'ROOT');
  assert.deepEqual(items.find(i => i.id === item.id)?.detail, {
    plan: '## 计划 A\n- 校对 🗂️', documents: [{ id: 'note-1', title: '清单说明', body: '文档 A <text>' }],
  });
  assert.deepEqual(buildWorkGraph(items, ['done']).dependencies.get(item.id)?.map(d => [d.id, d.state]),
    [['DEP', 'satisfied']]);
  host.setAuthorizedProject('A'); // Same project, new session with narrower grants.
  assert.equal(host.presentation().status, 'not-loaded');
  const next = host.read();
  host.pending.shift()!.reply(snapshot(projected('A', false)));
  assert.equal(await next, 'applied');
  const reduced = host.presentation();
  assert.equal(reduced.status, 'ready');
  assert.equal(reduced.snapshot.items.find(i => i.id === 'TASK-42')?.detail, undefined);
  host.setAuthorizedProject(null);
  assert.equal(host.presentation().status, 'unavailable');
  assert.equal(await host.read(), 'discarded');
});

test('scope changes, late reads, invalid projections and denials cannot restore data', async () => {
  const host = mount();
  const a = projected('A', true);
  const b = projected('B', true);
  host.setAuthorizedProject('A');
  const late = host.read();
  const old = host.pending.shift()!;
  host.setAuthorizedProject('B');
  assert.equal(old.signal.aborted, true);
  const now = host.read();
  host.pending.shift()!.reply(snapshot(b));
  assert.equal(await now, 'applied');
  const before = host.presentation();
  assert.equal(before.status, 'ready');
  old.reply(snapshot(a));
  assert.equal(await late, 'discarded');
  assert.deepEqual(host.presentation(), before);
  const dangling = JSON.parse(b.toString());
  dangling.items.at(-1).dependencies.push('outside');
  for (const wrong of [a, Buffer.from('{'), Buffer.from(b.toString().replace('TASK-42', '../bad')),
    Buffer.from(JSON.stringify(dangling))]) {
    const read = host.read();
    host.pending.shift()!.reply(snapshot(wrong));
    assert.equal(await read, 'failed');
    assert.equal(host.presentation().status, 'not-loaded');
  }
  for (const status of [401, 403]) {
    host.setAuthorizedProject('B');
    const read = host.read();
    host.pending.shift()!.reply(new Response(null, { status }));
    assert.equal(await read, 'discarded');
    assert.equal(host.presentation().status, 'unavailable');
  }
  host.setAuthorizedProject('A');
  const afterExit = host.read();
  host.unmount();
  host.pending.shift()!.reply(snapshot(a));
  assert.equal(await afterExit, 'discarded');
  assert.equal(host.presentation().status, 'unavailable');
});
