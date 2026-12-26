import type { WorkItem } from './work-graph.ts';

const LIVE = ['id', 'project_id', 'title', 'status', 'parent_id', 'dependencies', 'deleted', 'conflicted'];
const TOMBSTONE = ['id', 'project_id', 'deleted'];
const OPTIONAL = ['owner', 'configured_model', 'configured_effort', 'quota_policy',
  'description', 'next_step', 'acceptance', 'plan', 'result', 'difficulty', 'priority'];
const AGENT = ['id', 'project_id', 'task_id', 'activity', 'observed_at', 'name',
  'configured_model', 'configured_effort', 'observed_model', 'observed_effort'];
const STATES = new Set(['backlog', 'ready', 'in_progress', 'waiting_quota', 'waiting_owner',
  'waiting_merge', 'pending_acceptance', 'done', 'cancelled', 'unknown']);

export interface ProjectedDocument {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}

export interface ProjectedSnapshotItem extends WorkItem {
  readonly recordedStatus?: string;
  readonly detail?: Readonly<{ summary?: string; nextStep?: string; acceptance?: string; plan?: string; result?: string; documents?: readonly ProjectedDocument[] }>;
  readonly conflicted: boolean;
  readonly deleted: boolean;
}

export interface ProjectedAgentObservation {
  readonly id: string;
  readonly activity?: string;
  readonly name?: string;
  readonly configuredModel?: string;
  readonly configuredEffort?: string;
  readonly observedModel?: string;
  readonly observedEffort?: string;
  readonly observedAt?: string;
}

export interface ProjectedSnapshotView {
  readonly relationshipCompleteness: 'unknown';
  readonly items: readonly ProjectedSnapshotItem[];
  readonly agents: readonly ProjectedAgentObservation[];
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

export function isWorkspaceIdentifier(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value);
}

// Match the server's UTF-16 length accounting. A valid surrogate pair is one
// Unicode code point outside this range; an unpaired half cannot be projected.
function bounded(value: unknown, limit: number, budget: { remaining: number }): string {
  if (typeof value !== 'string' || value.length > limit || /[\ud800-\udfff]/u.test(value)) return invalid();
  budget.remaining -= value.length;
  if (budget.remaining < 0) return invalid();
  return value;
}

function optionalDisplayText(row: Record<string, unknown>, key: string, maximum: number, budget: { remaining: number }): string | undefined {
  if (!Object.hasOwn(row, key)) return undefined;
  const value = bounded(row[key], maximum, budget);
  return value.trim() ? value : undefined;
}

function readDocuments(row: Record<string, unknown>, budget: { remaining: number }): readonly ProjectedDocument[] | undefined {
  if (!Object.hasOwn(row, 'documents')) return undefined;
  if (!Array.isArray(row.documents) || row.documents.length > 128) return invalid();
  const ids = new Set<string>();
  return Array.from(row.documents, value => {
    const doc = object(value);
    exact(doc, ['id', 'title', 'body']);
    const id = bounded(doc.id, 128, budget);
    if (!isWorkspaceIdentifier(id) || ids.has(id)) return invalid();
    ids.add(id);
    return { id, title: bounded(doc.title, 8192, budget), body: bounded(doc.body, 262144, budget) };
  });
}

/** Only for the server-redacted v1 snapshot from an already authorized read. */
export function parseProjectedSnapshotV1(value: unknown, expectedProjectId: string): ProjectedSnapshotView {
  const root = object(value);
  exact(root, ['items', 'agents', 'conflicts', 'replica']);
  exact(object(root.replica), []);
  if (!Array.isArray(root.items) || !Array.isArray(root.agents) || !Array.isArray(root.conflicts)) return invalid();
  if (!isWorkspaceIdentifier(expectedProjectId) || root.items.length > 1000 ||
      root.agents.length > 256 || root.conflicts.length > 1000) return invalid();
  const budget = { remaining: 3_000_000 };
  const identifier = (value: unknown) => {
    if (!isWorkspaceIdentifier(value)) return invalid();
    return bounded(value, 128, budget);
  };
  const checkProject = (row: Record<string, unknown>) => {
    if (identifier(row.project_id) !== expectedProjectId) invalid();
  };
  const read = (row: Record<string, unknown>, key: string, maximum = 262_144) =>
    optionalDisplayText(row, key, maximum, budget);
  const agentIds = new Set<string>();
  const agents = Array.from(root.agents, value => {
    const row = object(value);
    exact(row, ['id', 'project_id'], AGENT);
    checkProject(row);
    const id = identifier(row.id);
    if (agentIds.has(id)) return invalid();
    agentIds.add(id);
    // Validated wire linkage is deliberately not retained or used to infer work.
    if (Object.hasOwn(row, 'task_id') && row.task_id !== null) identifier(row.task_id);
    return { id, name: read(row, 'name', 8_192),
      activity: read(row, 'activity', 262_144),
      configuredModel: read(row, 'configured_model', 8_192),
      configuredEffort: read(row, 'configured_effort', 8_192),
      observedModel: read(row, 'observed_model', 8_192),
      observedEffort: read(row, 'observed_effort', 8_192),
      observedAt: row.observed_at === null ? undefined : read(row, 'observed_at', 80) };
  });
  // Conflict details are never returned. Reject mixed-project or raw expansions.
  for (const value of root.conflicts) {
    const row = object(value);
    exact(row, ['project_id', 'entity_type']);
    checkProject(row);
    if (row.entity_type !== 'item' && row.entity_type !== 'agent') return invalid();
  }
  const seen = new Set<string>();
  const items: ProjectedSnapshotItem[] = Array.from(root.items, value => {
    const row = object(value);
    checkProject(row);
    const id = identifier(row.id);
    if (seen.has(id)) return invalid();
    seen.add(id);
    if (row.deleted === true) {
      exact(row, TOMBSTONE);
      return { id, title: id, state: 'unknown', dependencyIds: [], deleted: true, conflicted: false };
    }
    exact(row, LIVE, [...LIVE, ...OPTIONAL, 'documents']);
    const documents = readDocuments(row, budget);
    const title = text(bounded(row.title, 8192, budget));
    const recordedStatus = text(row.status);
    if (row.deleted !== false || typeof row.conflicted !== 'boolean' || !STATES.has(recordedStatus)
        || !Array.isArray(row.dependencies) || row.dependencies.length > 256) return invalid();
    const parentId = row.parent_id === null ? undefined : identifier(row.parent_id);
    const dependencyIds = Array.from(row.dependencies, identifier);
    if (parentId === id || dependencyIds.includes(id) || new Set(dependencyIds).size !== dependencyIds.length) return invalid();
    // Validate optional wire fields even when this view does not display them.
    for (const key of ['owner', 'configured_model', 'configured_effort', 'quota_policy']) read(row, key, 8192);
    if (Object.hasOwn(row, 'priority') && (typeof row.priority !== 'number' ||
        !Number.isInteger(row.priority) || row.priority < 0 || row.priority > 10)) return invalid();
    if (Object.hasOwn(row, 'difficulty') && (typeof row.difficulty !== 'string' ||
        !['', 'D1', 'D2', 'D3'].includes(row.difficulty))) return invalid();
    const summary = read(row, 'description');
    const nextStep = read(row, 'next_step');
    const acceptance = read(row, 'acceptance');
    const plan = read(row, 'plan');
    const result = read(row, 'result');
    const detail = {
      ...(summary === undefined ? {} : { summary }),
      ...(nextStep === undefined ? {} : { nextStep }),
      ...(acceptance === undefined ? {} : { acceptance }),
      ...(plan === undefined ? {} : { plan }),
      ...(result === undefined ? {} : { result }),
      ...(documents === undefined || documents.length === 0 ? {} : { documents }),
    };
    // A visible, nonconflicted done record can satisfy a visible direct edge.
    // No state or absent edge proves the full relationship set or readiness.
    return { id, title, state: !row.conflicted && recordedStatus === 'done' ? 'done' : 'unknown',
      parentId, dependencyIds, recordedStatus, deleted: false, conflicted: row.conflicted,
      ...(Object.keys(detail).length === 0 ? {} : { detail }) };
  });
  // The projector omits relationships to inaccessible rows. Never let a
  // dangling reference surface an out-of-scope ID in the graph or task list.
  for (const item of items) {
    if ((item.parentId !== undefined && !seen.has(item.parentId)) ||
        item.dependencyIds.some(id => !seen.has(id))) return invalid();
  }
  return { items, agents, relationshipCompleteness: 'unknown' };
}
