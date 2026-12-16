/**
 * An opaque lifetime marker supplied by the trusted owner/project session
 * host. Use a new symbol on every authenticated session/scope change.
 * This is not an identity, Bearer token, or proof of authorization.
 */
export type SnapshotSession = symbol;

export type AuthorizedSnapshotRead<T> = (signal: AbortSignal) => Promise<T>;
export type SnapshotReadOutcome = 'applied' | 'discarded' | 'failed';

export interface SnapshotView<T> {
  // These synchronous presentation callbacks must not throw or store private data.
  clear(): void;
  commit(snapshot: T): void;
}

/**
 * Last-current-generation projection of one already-authorized read at a time.
 * This owns no transport, credentials, routes, clock, or snapshot cache.
 * The host reports session replacement, logout, and expiry synchronously via
 * setSession (null when unavailable), and supplies the current scoped reader.
 */
export function createSnapshotSessionGate<T>(view: SnapshotView<T>) {
  let session: SnapshotSession | null | undefined;
  let generation = 0;
  let active: AbortController | undefined;

  function setSession(next: SnapshotSession | null): void {
    if (session === next) return;
    const previous = active;
    session = next;
    generation += 1;
    active = undefined;
    // Clear before old abort listeners can run, and invalidate before either.
    try {
      view.clear();
    } finally {
      previous?.abort();
    }
  }

  async function refresh(
    requestSession: SnapshotSession,
    read: AuthorizedSnapshotRead<T>,
  ): Promise<SnapshotReadOutcome> {
    if (typeof requestSession !== 'symbol' || requestSession !== session) return 'discarded';
    const previous = active;
    const controller = new AbortController();
    const requestGeneration = ++generation;
    active = controller;
    const isCurrent = () => session === requestSession && generation === requestGeneration &&
      active === controller && !controller.signal.aborted;
    previous?.abort();
    if (!isCurrent()) return 'discarded';

    let snapshot: T;
    try {
      snapshot = await read(controller.signal);
    } catch {
      // Only the current failed read may blank the view. No stale fallback,
      // retries or transport/auth details are emitted.
      if (!isCurrent()) return 'discarded';
      active = undefined;
      view.clear();
      return 'failed';
    }

    if (!isCurrent()) return 'discarded';
    active = undefined;
    view.commit(snapshot);
    return 'applied';
  }

  return { setSession, refresh };
}
