import { mountAuthorizedWorkspace } from './WorkspaceHostPanel.tsx';
import { attachWorkspaceHostReader, WORKSPACE_SNAPSHOT_PATH } from './workspace-host-reader.ts';
import type { TrustedWorkspaceHostConfig } from './workspace-host-reader.ts';

/** Only the trusted authenticated route may call this; not the demo entry. */
export function mountTrustedWorkspaceHost(container: Element, config: TrustedWorkspaceHostConfig) {
  if (config.snapshotPath !== WORKSPACE_SNAPSHOT_PATH) {
    throw new Error('Unexpected Workspace snapshot route');
  }
  return attachWorkspaceHostReader(mountAuthorizedWorkspace(container), config);
}
