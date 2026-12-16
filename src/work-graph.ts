/** Business display contract, never a scheduler or an execution model. */
export interface WorkItem {
  readonly id: string;
  readonly title: string;
  readonly state: string;
  readonly parentId?: string;
  readonly dependencyIds: readonly string[];
}

export type DependencyState = 'satisfied' | 'unconfirmed' | 'missing' | 'cyclic';
export type ParentIssue = 'missing' | 'cyclic';

export interface Dependency {
  readonly id: string;
  readonly state: DependencyState;
  readonly target?: WorkItem;
}

export interface WorkGraph {
  readonly byId: ReadonlyMap<string, WorkItem>;
  readonly roots: readonly WorkItem[];
  readonly children: ReadonlyMap<string, readonly WorkItem[]>;
  readonly displayParent: ReadonlyMap<string, string>;
  readonly parentIssues: ReadonlyMap<string, ParentIssue>;
  readonly dependencies: ReadonlyMap<string, readonly Dependency[]>;
}

function returnsToOrigin(
  origin: string,
  start: string,
  next: (id: string) => readonly string[],
): boolean {
  const pending: string[] = [start];
  const seen = new Set<string>();
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (id === origin) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const other of next(id)) pending.push(other);
  }
  return false;
}

/**
 * Source order is retained. A missing or cyclic parent is detached only in
 * this view. A declared completed business state satisfies a direct edge;
 * execution records, nondeclared states, absent targets, and cycles do not.
 * Successful dependency checks confer neither permission nor execution.
 */
export function buildWorkGraph(
  items: readonly WorkItem[],
  completeBusinessStates: readonly string[],
): WorkGraph {
  const complete = new Set(completeBusinessStates);
  if ([...complete].some(state => !state.trim() || state.trim().toLowerCase() === 'unknown')) {
    throw new Error('终态声明不能包含空值或 unknown');
  }
  const byId = new Map<string, WorkItem>();
  for (const item of items) {
    if (!item.id.trim() || byId.has(item.id)) throw new Error('任务 ID 为空或重复，不能可靠展示工作树');
    byId.set(item.id, item);
  }

  const roots: WorkItem[] = [];
  const children = new Map<string, WorkItem[]>();
  const displayParent = new Map<string, string>();
  const parentIssues = new Map<string, ParentIssue>();
  const dependencies = new Map<string, Dependency[]>();
  const parentOf = (id: string): readonly string[] => {
    const parentId = byId.get(id)?.parentId;
    return parentId === undefined ? [] : [parentId];
  };
  const depsOf = (id: string) => byId.get(id)?.dependencyIds ?? [];

  for (const item of items) {
    const { id, parentId } = item;
    if (parentId === undefined) roots.push(item);
    else {
      const issue = !byId.has(parentId) ? 'missing' :
        returnsToOrigin(id, parentId, parentOf) ? 'cyclic' : undefined;
      if (issue !== undefined) {
        parentIssues.set(id, issue);
        roots.push(item);
      } else {
        displayParent.set(id, parentId);
        const siblings = children.get(parentId);
        if (siblings) siblings.push(item);
        else children.set(parentId, [item]);
      }
    }
    dependencies.set(id, [...new Set(item.dependencyIds)].map(depId => {
      const target = byId.get(depId);
      if (!target) return { id: depId, state: 'missing' };
      if (returnsToOrigin(id, depId, depsOf)) return { id: depId, state: 'cyclic', target };
      return { id: depId, state: complete.has(target.state) ? 'satisfied' : 'unconfirmed', target };
    }));
  }
  return { byId, roots, children, displayParent, parentIssues, dependencies };
}
