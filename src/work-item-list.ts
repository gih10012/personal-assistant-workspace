import type { WorkItem } from './work-graph.ts';

/** Filter only titles and IDs from the supplied visible items, preserving source order. */
export function filterVisibleWorkItems(items: readonly WorkItem[], query: string): readonly WorkItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter(item => item.title.toLowerCase().includes(needle) || item.id.toLowerCase().includes(needle));
}
