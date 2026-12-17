import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createAuthorizedWorkspaceView } from './authorized-workspace-view.ts';
import type { AuthorizedWorkspaceBinding, WorkspacePresentation } from './authorized-workspace-view.ts';
import type { ProjectedSnapshotView } from './projected-snapshot-v1.ts';
import { TaskWorkbench } from './TaskWorkbench.tsx';
import { AgentObservationsView } from './AgentObservationsView.tsx';
import { AcceptanceQueue } from './AcceptanceQueue.tsx';
import type { WorkItemDetails } from './WorkItemDetails.tsx';
import './styles.css';

type ReadPhase = 'idle' | 'reading' | 'failed';

export function WorkspaceReady({ snapshot }: { readonly snapshot: ProjectedSnapshotView }) {
  const active = snapshot.items.filter(item => !item.deleted);
  const removed = snapshot.items.filter(item => item.deleted);
  const sourceStates = new Map(active.map(item => [item.id, item.recordedStatus ?? 'unknown']));
  const details = new Map<string, WorkItemDetails>();
  const conflicts = new Set<string>();
  for (const item of active) {
    if (item.detail) details.set(item.id, item.detail);
    if (item.conflicted) conflicts.add(item.id);
  }
  return <>
    <p className="muted">只显示当前授权范围内已返回的记录。业务状态不代表依赖已满足。</p>
    <TaskWorkbench items={active} completeBusinessStates={['done']} detailsById={details}
      sourceStatesById={sourceStates} conflictedIds={conflicts} limitedRelationships />
    <div className="panel">
      <AcceptanceQueue source={{ kind: 'authorized-projection', snapshot, detailsById: details }} />
    </div>
    <div className="panel">
      <p className="muted">时间标签按本次展示计算，不会自动更新。</p>
      <AgentObservationsView agents={snapshot.agents} nowMs={Date.now()} />
    </div>
    {removed.length > 0 && <details className="panel">
      <summary>已删除的记录（{removed.length}）</summary>
      <ul>{removed.map(item => <li key={item.id}><code>{item.id}</code></li>)}</ul>
    </details>}
  </>;
}

interface PanelProps {
  readonly phase: ReadPhase;
  readonly presentation: WorkspacePresentation;
  readonly onRefresh: () => void;
}

export function WorkspaceHostPanel({ phase, presentation, onRefresh }: PanelProps) {
  return (
    <main>
      <header className="intro">
        <p className="kicker">PERSONAL ASSISTANT WORKSPACE</p>
        <h1>工作事项</h1>
        <p className="intro-copy">由已授权宿主提供只读工作区，不会自动读取或回退到示例。</p>
        {presentation.status !== 'unavailable' && <button type="button" className="jump"
          onClick={onRefresh} disabled={phase === 'reading'}>
          {phase === 'reading' ? '读取中…' : '读当前项目'}
        </button>}
      </header>
      {presentation.status === 'unavailable' ? <p role="status">当前没有可用的项目读取授权。</p>
        : phase === 'reading' ? <p role="status">正在读取当前项目。</p>
          : phase === 'failed' ? <p role="alert">未能读取当前项目。未保留任何旧记录。</p>
            : presentation.status === 'ready' ? <WorkspaceReady snapshot={presentation.snapshot} />
              : <p role="status">还未读取。请点击「读当前项目」。</p>}
    </main>
  );
}

/**
 * Mount only from a trusted host's authenticated route, NOT from the demo
 * entry or untrusted browser events. Supply (and revoke) bindings directly
 * on verified host session/read-grant transitions. This owns no transport,
 * authentication, local storage, implicit fetch, or background polling.
 */
export function mountAuthorizedWorkspace(container: Element) {
  const root = createRoot(container);
  const view = createAuthorizedWorkspaceView();
  let binding: AuthorizedWorkspaceBinding | null = null;
  let generation = 0;
  let phase: ReadPhase = 'idle';
  let disposed = false;

  // On an actual host scope change remove prior DOM synchronously. The
  // generation also remounts selection/focus and fences late continuations.
  function render() {
    if (disposed) return;
    const presentation = view.presentation(binding);
    flushSync(() => root.render(<WorkspaceHostPanel key={generation} phase={phase}
      presentation={presentation} onRefresh={refresh} />));
  }

  async function refresh() {
    const requested = binding;
    const started = generation;
    if (disposed || requested === null || phase === 'reading') return;
    phase = 'reading';
    render();
    const result = await view.refresh(requested);
    if (disposed || started !== generation) return;
    phase = result === 'failed' ? 'failed' : 'idle';
    render();
  }

  function setBinding(value: AuthorizedWorkspaceBinding | null) {
    if (disposed) return;
    const next = value !== null && typeof value.session === 'symbol' &&
      typeof value.projectId === 'string' && value.projectId.trim() !== '' && typeof value.read === 'function'
      ? { session: value.session, projectId: value.projectId, read: value.read } : null;
    if (binding === null ? next === null : next !== null && binding.session === next.session &&
      binding.projectId === next.projectId && binding.read === next.read) return;
    binding = next;
    generation += 1;
    phase = 'idle';
    view.setBinding(next);
    render();
  }

  function unmount() {
    if (disposed) return;
    disposed = true;
    binding = null;
    view.setBinding(null);
    flushSync(() => root.unmount());
  }

  render();
  return { setBinding, unmount };
}
