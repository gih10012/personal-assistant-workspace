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

test('rejects oversized or malformed UTF-8 before accepting a snapshot', { timeout: 5000 }, async () => {
  const bindings: (AuthorizedWorkspaceBinding | null)[] = [];
  const headers = { 'Content-Type': 'application/json' };
  let cancelled = false;
  const tooLarge = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(8 * 1024 * 1024).fill(32));
      controller.enqueue(new TextEncoder().encode('{}'));
      // Further data is irrelevant once the producer's byte limit is crossed.
    },
    cancel() { cancelled = true; },
  });
  const responses = [
    new Response(Uint8Array.of(34, 255, 34), { headers }),
    new Response(tooLarge, { headers }),
    new Response('{"id":"a"}', { headers: { 'Content-Type': 'text/html' } }),
  ];
  const host = attachWorkspaceHostReader({
    setBinding: b => bindings.push(b), unmount() {},
  }, config, async () => responses.shift()!);
  host.setAuthorizedProject('project');
  for (let i = 0; i < 3; i++) {
    await assert.rejects(bindings[0]!.read(new AbortController().signal), /snapshot unavailable/);
  }
  assert.equal(cancelled, true);
  host.setAuthorizedProject('../invalid');
  assert.equal(bindings.at(-1), null);
});

test('preserves a split UTF-8 sequence and cancels a pending body on revocation', { timeout: 5000 }, async () => {
  const bindings: (AuthorizedWorkspaceBinding | null)[] = [];
  const bytes = new TextEncoder().encode('{"title":"清单"}');
  let cancelled = false;
  const streams = [
    new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 11));
        controller.enqueue(bytes.slice(11));
        controller.close();
      },
    }),
    new ReadableStream({ cancel() { cancelled = true; } }),
  ];
  const host = attachWorkspaceHostReader({
    setBinding: b => bindings.push(b), unmount() {},
  }, config, async () => new Response(streams.shift(), { headers: { 'Content-Type': 'application/json' } }));
  host.setAuthorizedProject('project');
  const controller = new AbortController();
  assert.deepEqual(await bindings[0]!.read(controller.signal), { title: '清单' });
  const pending = bindings[0]!.read(controller.signal);
  await Promise.resolve();
  host.setAuthorizedProject(null);
  controller.abort();
  await assert.rejects(pending);
  assert.equal(cancelled, true);
});
