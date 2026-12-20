import assert from 'node:assert/strict';
import test from 'node:test';
import { attachWorkspaceHostReader, WORKSPACE_SNAPSHOT_PATH } from '../src/workspace-host-reader.ts';
import type { AuthorizedWorkspaceBinding } from '../src/authorized-workspace-view.ts';

const config = { snapshotPath: WORKSPACE_SNAPSHOT_PATH } as const;

test('uses only the fixed scoped GET, preserves abort and clears on current denial', async () => {
  const bindings: (AuthorizedWorkspaceBinding | null)[] = [];
  const controller = new AbortController();
  const host = attachWorkspaceHostReader({
    setBinding: b => bindings.push(b), unmount() {},
  }, config, async (url, init) => {
    assert.equal(url, '/workspace/api/snapshot');
    assert.deepEqual(init, { method: 'GET', mode: 'same-origin', credentials: 'same-origin',
      cache: 'no-store', redirect: 'error', headers: { Accept: 'application/json' },
      signal: controller.signal });
    return new Response(null, { status: 403 });
  });
  host.setAuthorizedProject('synthetic-A');
  await assert.rejects(bindings[0]!.read(controller.signal), /authorization lost/);
  assert.equal(bindings.at(-1), null);
});

test('late denial cannot revoke the new binding; lifecycle makes old reads unusable', async () => {
  const bindings: (AuthorizedWorkspaceBinding | null)[] = [];
  let release!: (response: Response) => void;
  let unmounted = false;
  const host = attachWorkspaceHostReader({
    setBinding: b => bindings.push(b), unmount: () => { unmounted = true; },
  }, config, () => new Promise<Response>(resolve => { release = resolve; }));
  host.setAuthorizedProject('synthetic-A');
  const first = bindings[0]!;
  const pending = first.read(new AbortController().signal);
  host.setAuthorizedProject('synthetic-A');
  assert.notEqual(bindings[1]!.session, first.session);
  release(new Response(null, { status: 401 }));
  await assert.rejects(pending, /cancelled/);
  assert.equal(bindings.length, 2);
  host.unmount();
  assert.equal(bindings.at(-1), null);
  assert.equal(unmounted, true);
});
