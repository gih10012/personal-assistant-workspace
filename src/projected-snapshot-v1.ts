import type { WorkItem } from './work-graph.ts';

const LIVE = ['id', 'project_id', 'title', 'status', 'parent_id', 'dependencies', 'deleted', 'conflicted'];
const TOMBSTONE = ['id', 'project_id', 'deleted'];
const OPTIONAL = ['owner', 'configured_model', 'configured_effort', 'quota_policy',
  'description', 'next_step', 'acceptance', 'plan', 'result', 'difficulty', 'priority'];
const AGENT = ['id', 'project_id', 'task_id', 'activity', 'observed_at', 'name',
  'configured_model', 'configured_effort', 'observed_model', 'observed_effort'];
const STATES = new Set(['backlog', 'ready', 'in_progress', 'waiting_quota', 'waiting_owner',
  'waiting_merge', 'pending_acceptance', 'done', 'cancelled', 'unknown']);

export interface ProjectedSnapshotItem extends WorkItem {
  readonly recordedStatus?: string;
  readonly conflicted: boolean;
  readonly deleted: boolean;
}

export interface ProjectedSnapshotView {
  readonly relationshipCompleteness: 'unknown';
  readonly items: readonly ProjectedSnapshotItem[];
}

function invalid(): never {
  throw new Error('invalid_projected_workspace_snapshot_v1');
}

function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}

function exact(value: Record<string, unknown>, required: readonly string[], allowed = required): void {
  if (!required.every(key => Object.hasOwn(value, key))
      || Object.keys(value).some(key => !allowed.includes(key))) invalid();
}

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}

function validateSafeFields(row: Record<string, unknown>): void {
  if (Object.hasOwn(row, 'documents')) {
    if (!Array.isArray(row.documents)) return invalid();
    for (const value of row.documents) {
      const doc = object(value);
      exact(doc, ['id', 'title', 'body']);
      text(doc.id);
      if (typeof doc.title !== 'string' || typeof doc.body !== 'string') invalid();
    }
  }
}

/** Only for the server-redacted v1 snapshot from an already authorized read. */
export function parseProjectedSnapshotV1(value: unknown, expectedProjectId: string): ProjectedSnapshotView {
  const root = object(value);
  exact(root, ['items', 'agents', 'conflicts', 'replica']);
  exact(object(root.replica), []);
  if (!Array.isArray(root.items) || !Array.isArray(root.agents) || !Array.isArray(root.conflicts)) return invalid();
  text(expectedProjectId);
  // These rows are never returned. Reject mixed-project or raw expansions.
  for (const value of root.agents) {
    const row = object(value);
    exact(row, ['id', 'project_id'], AGENT);
    if (row.project_id !== expectedProjectId) return invalid();
    text(row.id);
  }
  for (const value of root.conflicts) {
    const row = object(value);
    exact(row, ['project_id', 'entity_type']);
    if (row.project_id !== expectedProjectId) return invalid();
    text(row.entity_type);
  }
  const seen = new Set<string>();
  const items = Array.from(root.items, value => {
    const row = object(value);
    const id = text(row.id);
    if (row.project_id !== expectedProjectId || seen.has(id)) return invalid();
    seen.add(id);
    if (row.deleted === true) {
      exact(row, TOMBSTONE);
      return { id, title: id, state: 'unknown', dependencyIds: [], deleted: true, conflicted: false };
    }
    exact(row, LIVE, [...LIVE, ...OPTIONAL, 'documents']);
    validateSafeFields(row);
    const title = text(row.title);
    const recordedStatus = text(row.status);
    if (row.deleted !== false || typeof row.conflicted !== 'boolean' || !STATES.has(recordedStatus)
        || !Array.isArray(row.dependencies)) return invalid();
    const parentId = row.parent_id === null ? undefined : text(row.parent_id);
    const dependencyIds = Array.from(row.dependencies, text);
    if (parentId === id || dependencyIds.includes(id) || new Set(dependencyIds).size !== dependencyIds.length) return invalid();
    // A visible, nonconflicted done record can satisfy a visible direct edge.
    // No state or absent edge proves the full relationship set or readiness.
    return { id, title, state: !row.conflicted && recordedStatus === 'done' ? 'done' : 'unknown',
      parentId, dependencyIds, recordedStatus, deleted: false, conflicted: row.conflicted };
  });
  return { items, relationshipCompleteness: 'unknown' };
}
