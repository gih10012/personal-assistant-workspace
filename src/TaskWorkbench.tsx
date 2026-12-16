import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Dependency, WorkItem } from './work-graph.ts';
import { buildWorkGraph } from './work-graph.ts';

export interface TaskWorkbenchProps {
  readonly items: readonly WorkItem[];
  readonly completeBusinessStates: readonly string[];
}

const dependencyLabels: Record<Dependency['state'], string> = {
  satisfied: '已满足', unconfirmed: '未确认完成', missing: '依赖未返回', cyclic: '循环依赖',
};

export function TaskWorkbench({ items, completeBusinessStates }: TaskWorkbenchProps) {
  const result = useMemo(() => {
    try { return { graph: buildWorkGraph(items, completeBusinessStates) }; }
    catch (error) {
      return { error: error instanceof Error ? error.message : '无法读取任务树' };
    }
  }, [items, completeBusinessStates]);
  const graph = result.graph;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [selectedId, setSelectedId] = useState<string>();
  const [focusId, setFocusId] = useState<string>();
  const selectors = useRef(new Map<string, HTMLButtonElement>());
  const idPrefix = useId();

  const item = (selectedId !== undefined ? graph?.byId.get(selectedId) : undefined) ?? graph?.roots[0];

  useEffect(() => {
    if (focusId === undefined) return;
    selectors.current.get(focusId)?.focus();
    setFocusId(undefined);
  }, [focusId]);

  if (!graph) return <p role="alert">{result.error}</p>;
  if (!item) return <p role="status">没有可展示的业务事项。</p>;

  function toggle(id: string) {
    setExpanded(before => {
      const next = new Set(before);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function reveal(id: string) {
    const parents = graph?.displayParent;
    if (!parents) return;
    setExpanded(before => {
      const next = new Set(before);
      for (let parent = parents.get(id); parent !== undefined; parent = parents.get(parent)) {
        next.add(parent);
      }
      return next;
    });
    setSelectedId(id);
    setFocusId(id);
  }

  function rows(items: readonly WorkItem[]): ReactElement[] {
    return items.map(task => {
      const nested = graph!.children.get(task.id) ?? [];
      const open = expanded.has(task.id);
      const groupId = idPrefix + '-children-' + Array.from(task.id, char => char.codePointAt(0)!.toString(16)).join('-');
      const chosen = item?.id === task.id;
      const blockers = (graph!.dependencies.get(task.id) ?? []).filter(dep => dep.state !== 'satisfied').length;
      return (
        <li key={task.id}>
          <div className="task-row">
            {nested.length > 0
              ? <button className="twisty" type="button" aria-expanded={open}
                  aria-controls={groupId} aria-label={(open ? '收起' : '展开') + ' ' + task.title}
                  onClick={() => toggle(task.id)}>
                  <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                </button>
              : <span className="twisty-space" aria-hidden="true" />}
            <button className="task-select" type="button" aria-current={chosen || undefined}
                onClick={() => setSelectedId(task.id)} ref={element => {
                  if (element) selectors.current.set(task.id, element);
                  else selectors.current.delete(task.id);
                }}>
              <span>{task.title}</span>
              {blockers > 0 && <span className="chip warning">{blockers} 项依赖待核对</span>}
            </button>
          </div>
          {nested.length > 0 && <ul id={groupId} className="tree children" hidden={!open}>
            {open && rows(nested)}
          </ul>}
        </li>
      );
    });
  }

  const dependencies = graph.dependencies.get(item.id) ?? [];
  const blocking = dependencies.filter(dep => dep.state !== 'satisfied');
  const issue = graph.parentIssues.get(item.id);
  return (
    <div className="workspace-grid">
      <section aria-label="任务树" className="panel">
        <div className="panel-top">
          <h2>任务树</h2><span className="muted">{items.length} 项</span>
        </div>
        <ul className="tree">{rows(graph.roots)}</ul>
      </section>
      <section aria-labelledby={idPrefix + '-details'} className="panel">
        <p className="kicker">业务事项</p>
        <h2 id={idPrefix + '-details'}>{item.title}</h2>
        <dl className="facts"><div><dt>原始 ID</dt><dd><code>{item.id}</code></dd></div>
          <div><dt>业务状态</dt><dd className="chip">{item.state}</dd></div></dl>
        {issue && <p className="notice" role="status">{issue === 'missing' ? '父任务未返回' : '父子层级成环'}：
          <code>{item.parentId}</code>。仅调整展示位置，原关联未改动。</p>}
        <div className="panel-top"><h3>依赖检查</h3>
          <span className={blocking.length > 0 ? 'chip warning' : 'chip good'}>
            {blocking.length > 0 ? blocking.length + ' 项未满足' : '当前未见依赖阻塞'}
          </span>
        </div>
        {dependencies.length === 0 && <p className="muted">输入记录未列出依赖。</p>}
        {dependencies.length > 0 && <ul className="dependency-list">
          {dependencies.map(dep => <li key={dep.id}>
            <div><strong>{dep.target?.title ?? '依赖任务未返回'}</strong>
              <p><code>{dep.id}</code>{dep.target && <> · 业务状态：{dep.target.state}</>}</p></div>
            <span className={dep.state === 'satisfied' ? 'chip good' : 'chip warning'}>
              {dependencyLabels[dep.state]}
            </span>
            {dep.target && <button type="button" className="jump" onClick={() => reveal(dep.id)}
              aria-label={'定位依赖任务 ' + dep.target.title}>定位 ↗</button>}
            {!dep.target && <small>请从业务源核对原 ID</small>}
          </li>)}
        </ul>}
        <p className="muted note">只读检查。依赖满足不表示已执行或已获授权。</p>
      </section>
    </div>
  );
}
