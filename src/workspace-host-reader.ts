import type { AuthorizedWorkspaceBinding } from './authorized-workspace-view.ts';

interface MountedPanel {
  setBinding(binding: AuthorizedWorkspaceBinding | null): void;
  unmount(): void;
}

export const WORKSPACE_SNAPSHOT_PATH = '/workspace/api/snapshot';

export interface TrustedWorkspaceHostConfig {
  readonly snapshotPath: typeof WORKSPACE_SNAPSHOT_PATH;
}

export function attachWorkspaceHostReader(
  panel: MountedPanel,
  config: TrustedWorkspaceHostConfig,
  request: typeof fetch = globalThis.fetch.bind(globalThis),
) {
  if (config.snapshotPath !== WORKSPACE_SNAPSHOT_PATH) {
    throw new Error('Unexpected Workspace snapshot route');
  }
  let current: AuthorizedWorkspaceBinding | null = null;
  let disposed = false;

  function setAuthorizedProject(projectId: string | null) {
    if (disposed) return;
    if (typeof projectId !== 'string' || !projectId.trim()) {
      current = null;
      panel.setBinding(null);
      return;
    }
    const binding: AuthorizedWorkspaceBinding = {
      session: Symbol('trusted-workspace-host'),
      projectId,
      async read(signal) {
        if (current !== binding || signal.aborted) throw new Error('Workspace read cancelled');
        const response = await request(WORKSPACE_SNAPSHOT_PATH, {
          method: 'GET',
          mode: 'same-origin',
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
          headers: { Accept: 'application/json' },
          signal,
        });
        if (current !== binding || signal.aborted) throw new Error('Workspace read cancelled');
        if (response.status === 401 || response.status === 403) {
          setAuthorizedProject(null);
          throw new Error('Workspace read authorization lost');
        }
        if (response.status !== 200 || response.redirected ||
            !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
          throw new Error('Workspace snapshot unavailable');
        }
        const body: unknown = await response.json();
        if (current !== binding || signal.aborted) throw new Error('Workspace read cancelled');
        return body;
      },
    };
    current = binding;
    panel.setBinding(binding);
  }

  function unmount() {
    if (disposed) return;
    setAuthorizedProject(null);
    disposed = true;
    panel.unmount();
  }

  return { setAuthorizedProject, unmount };
}
