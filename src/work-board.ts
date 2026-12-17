import type { WorkGraph, WorkItem } from './work-graph.ts';

export interface StatusCard {
  readonly item: WorkItem;
  readonly blockerCount: number;
}

export interface StatusGroup {
  readonly state: string;
  readonly cards: readonly StatusCard[];
}

/** Group by exact source state, in first-seen order. Never infer a lifecycle. */
export function buildBusinessBoard(
  graph: WorkGraph,
  displayState: (item: WorkItem) => string = item => item.state,
): readonly StatusGroup[] {
  const states = new Map<string, StatusCard[]>();
  for (const item of graph.byId.values()) {
    const card = {
      item,
      blockerCount: (graph.dependencies.get(item.id) ?? []).filter(edge => edge.state !== 'satisfied').length,
    };
    const state = displayState(item);
    const cards = states.get(state);
    if (cards) cards.push(card);
    else states.set(state, [card]);
  }
  return [...states].map(([state, cards]) => ({ state, cards }));
}
