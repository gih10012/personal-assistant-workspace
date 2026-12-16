import { parseProjectedSnapshotV1 } from './projected-snapshot-v1.ts';
import type { ProjectedSnapshotView } from './projected-snapshot-v1.ts';
import { createSnapshotSessionGate } from './snapshot-session-gate.ts';
import type { AuthorizedSnapshotRead, SnapshotReadOutcome, SnapshotSession } from './snapshot-session-gate.ts';

export interface WorkspaceViewScope {
  readonly session: SnapshotSession;
  readonly projectId: string;
}

export interface AuthorizedWorkspaceBinding extends WorkspaceViewScope {
  readonly read: AuthorizedSnapshotRead<unknown>;
}

export type WorkspacePresentation =
  | { readonly status: 'unavailable' | 'not-loaded' }
  | { readonly status: 'ready'; readonly snapshot: ProjectedSnapshotView };

/**
 * Host-owned reader, not an authentication mechanism or transport. Supply and
 * clear bindings synchronously before presenting a new session. For a UI,
 * pass its current marker and project to presentation on every render so
 * even a not-yet-applied host transition cannot show the prior view.
 * Refresh only in response to an explicit read action.
 */
export function createAuthorizedWorkspaceView() {
  let current: AuthorizedWorkspaceBinding | null = null;
  let gateSession: symbol | null = null;
  let snapshot: ProjectedSnapshotView | undefined;
  const gate = createSnapshotSessionGate<ProjectedSnapshotView>({
    clear: () => { snapshot = undefined; },
    commit: value => { snapshot = value; },
  });

  function matches(scope: WorkspaceViewScope | null): boolean {
    return current !== null && scope !== null &&
      current.session === scope.session && current.projectId === scope.projectId;
  }

  function setBinding(next: AuthorizedWorkspaceBinding | null): void {
    const valid = next !== null && typeof next.session === 'symbol' &&
      typeof next.projectId === 'string' && next.projectId.trim() !== '' && typeof next.read === 'function';
    const normalized = valid ? { session: next.session, projectId: next.projectId, read: next.read } : null;
    if (normalized === null ? current === null : matches(normalized) && current?.read === normalized.read) return;
    current = normalized;
    gateSession = normalized === null ? null : Symbol('authorized-workspace-view');
    gate.setSession(gateSession);
  }

  function presentation(scope: WorkspaceViewScope | null): WorkspacePresentation {
    if (!matches(scope)) return { status: 'unavailable' };
    return snapshot === undefined ? { status: 'not-loaded' } : { status: 'ready', snapshot };
  }

  async function refresh(scope: WorkspaceViewScope | null): Promise<SnapshotReadOutcome> {
    const binding = current;
    const marker = gateSession;
    if (!matches(scope) || binding === null || marker === null) return 'discarded';
    return gate.refresh(marker, async signal =>
      parseProjectedSnapshotV1(await binding.read(signal), binding.projectId));
  }

  return { setBinding, presentation, refresh };
}
