import type { WorkItem } from './work-graph.ts';

type ViewStatus = 'ready' | 'loading' | 'pending' | 'conflict' | 'tombstoned';

export interface WorkItemV1View extends WorkItem {
  readonly recordedBusinessState: string;
  readonly viewStatus: ViewStatus;
  readonly revisionHeads: readonly { readonly eventId: string; readonly tombstone: boolean }[];
  readonly pendingEventIds: readonly string[];
  readonly missingPredecessorIds: readonly string[];
  readonly conflict: boolean;
  readonly tombstoned: boolean;
}

function invalid(): never {
  throw new Error('invalid_workspace_work_item_view');
}

function exact(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const object = value as Record<string, unknown>;
  if (Object.keys(object).length !== keys.length || !keys.every(key => Object.hasOwn(object, key))) return invalid();
  return object;
}

function nonempty(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return invalid();
  return value;
}

function ids(value: unknown): string[] {
  if (!Array.isArray(value)) return invalid();
  const list = Array.from(value, nonempty);
  if (new Set(list).size !== list.length) return invalid();
  return list;
}

/** Titles are injected by the already-authorized caller, never inferred from v1. */
export function parseWorkItemV1(input: unknown, titles: ReadonlyMap<string, string>): WorkItemV1View {
  const raw = exact(input, ['format', 'item_id', 'parent_id', 'dependency_ids',
    'recorded_business_state', 'revisions']);
  if (raw.format !== 'workspace-work-item-view/1') return invalid();
  const id = nonempty(raw.item_id);
  const parentId = raw.parent_id === null ? undefined : nonempty(raw.parent_id);
  const dependencyIds = ids(raw.dependency_ids);
  if (parentId === id || dependencyIds.includes(id)) return invalid();
  const recordedBusinessState = nonempty(raw.recorded_business_state);
  const revision = exact(raw.revisions, ['heads', 'pending_event_ids', 'missing_predecessor_ids',
    'conflict', 'tombstoned']);
  if (!Array.isArray(revision.heads)) return invalid();
  const revisionHeads = Array.from(revision.heads, entry => {
    const head = exact(entry, ['event_id', 'tombstone']);
    if (typeof head.tombstone !== 'boolean') return invalid();
    return { eventId: nonempty(head.event_id), tombstone: head.tombstone };
  });
  const pendingEventIds = ids(revision.pending_event_ids);
  const missingPredecessorIds = ids(revision.missing_predecessor_ids);
  const conflict = revisionHeads.length > 1;
  const tombstoned = revisionHeads.some(head => head.tombstone);
  const causalIds = [...revisionHeads.map(head => head.eventId), ...pendingEventIds, ...missingPredecessorIds];
  if (revision.conflict !== conflict || revision.tombstoned !== tombstoned
      || new Set(causalIds).size !== causalIds.length
      || Boolean(pendingEventIds.length) !== Boolean(missingPredecessorIds.length)) return invalid();

  const title = titles.get(id);
  if (title !== undefined) nonempty(title);
  const viewStatus: ViewStatus = tombstoned ? 'tombstoned' : conflict ? 'conflict' :
    pendingEventIds.length ? 'pending' : !revisionHeads.length || title === undefined ? 'loading' : 'ready';
  // The existing graph prohibits 'unknown' as a completed business state.
  return { id, title: title ?? id, state: viewStatus === 'ready' ? recordedBusinessState : 'unknown',
    parentId, dependencyIds, recordedBusinessState, viewStatus, revisionHeads, pendingEventIds,
    missingPredecessorIds, conflict, tombstoned };
}
