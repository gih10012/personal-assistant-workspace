import { useEffect, useId, useRef, useState } from 'react';
import type { WorkGraph } from './work-graph.ts';
import { buildDependencyPath, MAX_DEPENDENCY_HOPS } from './dependency-path.ts';

export function DependencyPathView({ graph, rootId, sourceStatesById, conflictedIds }: {
  graph: WorkGraph; rootId: string; sourceStatesById?: ReadonlyMap<string, string>;
  conflictedIds?: ReadonlySet<string>;
}) {
  const [trail, setTrail] = useState<readonly string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const willFocus = useRef(false);
  const id = useId();
  const path = buildDependencyPath(graph, rootId, trail);

  useEffect(() => {
    if (!willFocus.current) return;
    willFocus.current = false;
    heading.current?.focus();
  }, [trail]);

  if (!path) return <p role="status">已选事项未返回，无法查看它的依赖。</p>;

  function visit(next: readonly string[]) {
    willFocus.current = true;
    setTrail(next);
  }

  const visibleTrail = path.steps.slice(1).map(item => item.id);
  return (
    <div className="dependency-path">
      <p className="muted">逐项查看直接依赖，不更改详情中的已选事项。最多向上追踪 {MAX_DEPENDENCY_HOPS} 步。</p>
      <nav aria-label="已查看的依赖路径">
        <ol className="dependency-crumbs" role="list">
          {path.steps.map((step, index) => <li key={step.id}>
            {step.id === path.current.id
              ? <span aria-current="step">{step.title} <code>{step.id}</code></span>
              : <button type="button" className="jump" onClick={() => visit(visibleTrail.slice(0, index))}>
                  返回 {step.title} <code>{step.id}</code>
                </button>}
          </li>)}
        </ol>
      </nav>
      {path.truncated && <p role="status" className="notice">原路径已无法继续，停在当前仍可核对的事项。</p>}
      <section aria-labelledby={id + '-edge-list'}>
        <h3 id={id + '-edge-list'} ref={heading} tabIndex={-1}>直接依赖 · {path.current.title}</h3>
        {path.choices.length === 0 && <p className="muted">输入记录未列出直接依赖，不表示可执行。</p>}
        {path.choices.length > 0 && <ul className="dependency-list" role="list">
          {path.choices.map(({ dependency: edge, stop }) => {
            const status = edge.target ? sourceStatesById?.get(edge.target.id) ?? edge.target.state : undefined;
            return <li key={edge.id}>
              <div>
                <strong>{edge.target?.title ?? '依赖事项未返回'}</strong>
                <p><code>{edge.id}</code>{edge.target &&
                  <> · 业务状态：{status?.trim() ? status : '未知（空状态）'}</>}</p>
                {edge.target && conflictedIds?.has(edge.id) && <small>业务源记录有冲突，不能据此确认完成。</small>}
                {stop === 'unavailable' && <small>缺失与不可见无法区分；不能视为已满足。</small>}
                {stop === 'limit' && <small>已达路径上限。此依赖仍未确认完成。</small>}
              </div>
              <span className={stop === 'satisfied' ? 'chip good' : 'chip warning'}>
                {stop === 'satisfied' ? '已满足' : stop === 'cyclic' ? '循环依赖' :
                  stop === 'unavailable' ? '未返回' :
                  (!status?.trim() || status.trim().toLowerCase() === 'unknown') ?
                    '业务状态未知' : '未确认完成'}
              </span>
              {stop === undefined && edge.target && <button type="button" className="jump"
                aria-label={'查看依赖 ' + edge.target.title + ' ' + edge.id}
                onClick={() => visit([...visibleTrail, edge.id])}>看上游 ↗</button>}
            </li>;
          })}
        </ul>}
      </section>
      <p className="muted note">仅显示来源确认的关系。路径终点不等于就绪、已执行或已获授权。</p>
    </div>
  );
}
