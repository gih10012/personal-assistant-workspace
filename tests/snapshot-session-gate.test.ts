import assert from 'node:assert/strict';
import test from 'node:test';
import { createSnapshotSessionGate } from '../src/snapshot-session-gate.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('logout, session switch, expiry, and reordered reads never display a stale snapshot', async () => {
  const sessionA = Symbol();
  const sessionB = Symbol();
  let shown: string | undefined;
  const events: string[] = [];
  const gate = createSnapshotSessionGate<string>({
    clear() { shown = undefined; events.push('clear'); },
    commit(snapshot) { shown = snapshot; events.push(snapshot); },
  });
  assert.deepEqual(events, []);
  const inaccessible = () => { assert.fail('reader called without a current session'); };
  assert.equal(await gate.refresh(sessionA, inaccessible), 'discarded');
  assert.equal(await gate.refresh(undefined as unknown as symbol, inaccessible), 'discarded');

  gate.setSession(sessionA);
  assert.equal(await gate.refresh(sessionA, async () => 'synthetic-A'), 'applied');
  assert.equal(shown, 'synthetic-A');
  const lateA = deferred<string>();
  let signalA: AbortSignal | undefined;
  let displayedAtAbort: string | undefined = 'abort-not-called';
  const pendingA = gate.refresh(sessionA, signal => {
    signalA = signal;
    signal.addEventListener('abort', () => { displayedAtAbort = shown; });
    return lateA.promise; // An abort-insensitive adapter can still finish.
  });
  gate.setSession(null);
  assert.equal(signalA?.aborted, true);
  assert.equal(displayedAtAbort, undefined);
  assert.equal(shown, undefined);

  gate.setSession(sessionB);
  assert.equal(await gate.refresh(sessionB, async () => 'synthetic-B'), 'applied');
  lateA.resolve('synthetic-late-A');
  assert.equal(await pendingA, 'discarded');
  assert.equal(shown, 'synthetic-B');

  const olderB = deferred<string>();
  let obsoleteSignal: AbortSignal | undefined;
  const obsolete = gate.refresh(sessionB, signal => { obsoleteSignal = signal; return olderB.promise; });
  assert.equal(await gate.refresh(sessionB, async () => 'synthetic-new-B'), 'applied');
  assert.equal(obsoleteSignal?.aborted, true);
  olderB.reject(new Error('synthetic obsolete transport failure'));
  assert.equal(await obsolete, 'discarded');
  assert.equal(shown, 'synthetic-new-B');

  const oldSuccess = deferred<string>();
  const delayed = gate.refresh(sessionB, () => oldSuccess.promise);
  assert.equal(await gate.refresh(sessionB, async () => { throw new Error('synthetic current failure'); }), 'failed');
  assert.equal(shown, undefined);
  oldSuccess.resolve('synthetic-older-B');
  assert.equal(await delayed, 'discarded');
  assert.equal(shown, undefined);

  const expired = deferred<string>();
  let expirySignal: AbortSignal | undefined;
  const pendingAtExpiry = gate.refresh(sessionB, signal => { expirySignal = signal; return expired.promise; });
  gate.setSession(null); // Trusted host reports expiry, not a local timer.
  assert.equal(expirySignal?.aborted, true);
  expired.resolve('synthetic-expired-B');
  assert.equal(await pendingAtExpiry, 'discarded');
  assert.deepEqual(events, ['clear', 'synthetic-A', 'clear', 'clear', 'synthetic-B', 'synthetic-new-B', 'clear', 'clear']);
  assert.equal(shown, undefined);
});
