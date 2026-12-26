import type { AuthorizedWorkspaceBinding } from './authorized-workspace-view.ts';
import { isWorkspaceIdentifier } from './projected-snapshot-v1.ts';

interface MountedPanel {
  setBinding(binding: AuthorizedWorkspaceBinding | null): void;
  unmount(): void;
}

export const WORKSPACE_SNAPSHOT_PATH = '/workspace/api/snapshot';

export interface TrustedWorkspaceHostConfig {
  readonly snapshotPath: typeof WORKSPACE_SNAPSHOT_PATH;
}

// The projector emits at most 8 MiB of UTF-8. Count decoded transport bytes
// even if HTTP compression hides the actual size or Content-Length is absent.
async function readSnapshot(response: Response, signal: AbortSignal): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Workspace snapshot unavailable');
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let remaining = 8 * 1024 * 1024;
    let body = '';
    while (true) {
      const chunk = await reader.read();
      if (signal.aborted) throw new Error();
      if (chunk.done) break;
      remaining -= chunk.value.byteLength;
      if (remaining < 0) throw new Error();
      body += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    cancel();
    throw new Error('Workspace snapshot unavailable');
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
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
    if (!isWorkspaceIdentifier(projectId)) {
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
        const body = await readSnapshot(response, signal);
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
