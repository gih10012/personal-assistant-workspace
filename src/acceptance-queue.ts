import type { ProjectedSnapshotView } from './projected-snapshot-v1.ts';
import type { WorkItemDetailsById } from './WorkItemDetails.tsx';

export type AcceptanceQueueSource =
  | { readonly kind: 'authorized-projection'; readonly snapshot: ProjectedSnapshotView;
      readonly detailsById?: WorkItemDetailsById }
  | { readonly kind: 'demo' | 'unavailable' };

export interface AcceptanceQueueItem {
  readonly id: string;
  readonly title: string;
  readonly displayId: string;
  readonly nextStep?: string;
}

export interface AcceptanceQueueView {
  readonly available: boolean;
  readonly items: readonly AcceptanceQueueItem[];
  readonly omitted: number;
  readonly page: number;
  readonly pageCount: number;
}

const LIMIT = 50;
function display(value: string, max: number): string {
  // Bound rendering without splitting a code point.
  if (value.length <= max) return value;
  const prefix = value.slice(0, max);
  return prefix.replace(/[\uD800-\uDBFF]$/, '') + '…';
}

/** Business records only; this is not readiness, execution, or acceptance. */
export function projectAcceptanceQueue(source: AcceptanceQueueSource, requestedPage = 0): AcceptanceQueueView {
  if (source.kind !== 'authorized-projection') {
    return { available: false, items: [], omitted: 0, page: 0, pageCount: 0 };
  }
  const eligible = source.snapshot.items.filter(row =>
    row.recordedStatus === 'pending_acceptance' && row.deleted === false && row.conflicted === false);
  const pageCount = Math.ceil(eligible.length / LIMIT);
  const page = Number.isFinite(requestedPage)
    ? Math.max(0, Math.min(Math.trunc(requestedPage), pageCount - 1)) : 0;
  const items: AcceptanceQueueItem[] = [];
  for (const row of eligible.slice(page * LIMIT, (page + 1) * LIMIT)) {
    const text = source.detailsById?.get(row.id)?.nextStep;
    const nextStep = typeof text === 'string' && text.trim() ? display(text.trim(), 512) : undefined;
    items.push({ id: row.id, displayId: display(row.id, 96), title: display(row.title, 200), nextStep });
  }
  return { available: true, items, omitted: eligible.length - items.length, page, pageCount };
}
