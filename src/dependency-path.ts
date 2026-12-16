import type { Dependency, WorkGraph, WorkItem } from './work-graph.ts';

export const MAX_DEPENDENCY_HOPS = 6;
export type RouteStop = 'unavailable' | 'cyclic' | 'satisfied' | 'limit';

export interface PathChoice {
  readonly dependency: Dependency;
  readonly stop: RouteStop | undefined;
}

export interface DependencyPath {
  readonly steps: readonly WorkItem[];
  readonly current: WorkItem;
  readonly choices: readonly PathChoice[];
  readonly truncated: boolean;
}

function stopAt(edge: Dependency, seen: ReadonlySet<string>, hops: number): RouteStop | undefined {
  if (!edge.target) return 'unavailable';
  if (edge.state === 'cyclic' || seen.has(edge.id)) return 'cyclic';
  if (edge.state === 'satisfied') return 'satisfied';
  if (hops >= MAX_DEPENDENCY_HOPS) return 'limit';
  return undefined;
}

/**
 * Revalidate each user-selected hop against current visible direct edges.
 * A missing edge or target supplies no evidence of why it is unavailable.
 * The walk follows observed blockers only and never infers transitive readiness.
 */
export function buildDependencyPath(
  graph: WorkGraph, rootId: string, trail: readonly string[],
): DependencyPath | undefined {
  const root = graph.byId.get(rootId);
  if (!root) return undefined;

  const steps: WorkItem[] = [root];
  const seen = new Set([root.id]);
  let current = root;
  for (const id of trail.slice(0, MAX_DEPENDENCY_HOPS)) {
    const edge = graph.dependencies.get(current.id)?.find(candidate => candidate.id === id);
    if (!edge?.target || stopAt(edge, seen, steps.length - 1) !== undefined) break;
    current = edge.target;
    steps.push(current);
    seen.add(current.id);
  }

  const hops = steps.length - 1;
  const choices = (graph.dependencies.get(current.id) ?? []).map(dependency => ({
    dependency, stop: stopAt(dependency, seen, hops),
  }));
  return { steps, current, choices, truncated: hops !== trail.length };
}
