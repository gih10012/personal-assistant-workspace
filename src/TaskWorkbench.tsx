import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Dependency, WorkItem } from './work-graph.ts';
import { buildWorkGraph } from './work-graph.ts';
import { buildBusinessBoard } from './work-board.ts';
import { filterVisibleWorkItems } from './work-item-list.ts';
import { DependencyPathView } from './DependencyPathView.tsx';
import { WorkItemDetailPanel } from './WorkItemDetails.tsx';
import type { WorkItemDetailsById } from './WorkItemDetails.tsx';

type WorkspaceView = 'tree' | 'list' | 'board' | 'dependencies';

export interface TaskWorkbenchProps {
  readonly items: readonly WorkItem[];
  readonly completeBusinessStates: readonly string[];
  readonly detailsById?: WorkItemDetailsById;
  readonly sourceStatesById?: ReadonlyMap<string, string>;
  readonly conflictedIds?: ReadonlySet<string>;
  readonly limitedRelationships?: boolean;
}

const dependencyLabels: Record<Dependency['state'], string> = {
  satisfied: '已满足', unconfirmed: '未确认完成', missing: '依赖未返回', cyclic: '循环依赖',
};

export function TaskWorkbench({
  items, completeBusinessStates, detailsById, sourceStatesById, conflictedIds, limitedRelationships = false,
}: TaskWorkbenchProps) {
  const result = useMemo(() => {
    try { return { graph: buildWorkGraph(items, completeBusinessStates) }; }
    catch (error) {
      return { error: error instanceof Error ? error.message : '无法读取任务树' };
    }
  }, [items, completeBusinessStates]);
  const graph = result.graph;
  const statusGroups = useMemo(() => graph ? buildBusinessBoard(graph, item =>
    sourceStatesById?.get(item.id) ?? item.state) : [], [graph, sourceStatesById]);
  const [view, setView] = useState<WorkspaceView>('tree');
  const [listQuery, setListQuery] = useState('');
  const listed = useMemo(() => filterVisibleWorkItems(items, listQuery), [items, listQuery]);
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

  function expandAncestors(id: string) {
    const parents = graph?.displayParent;
    if (!parents) return;
    setExpanded(before => {
      const next = new Set(before);
      for (let parent = parents.get(id); parent !== undefined; parent = parents.get(parent)) {
        next.add(parent);
      }
      return next;
    });
  }

  function reveal(id: string) {
    expandAncestors(id);
    setSelectedId(id);
    setFocusId(id);
  }

  function switchView(next: WorkspaceView) {
    if (next === 'tree' && item) expandAncestors(item.id);
    setView(next);
  }

  function selectButton(task: WorkItem, blockers: number, variant: 'tree' | 'list' | 'board' = 'tree') {
    return (
      <button className={variant === 'board' ? 'task-select board-card' : 'task-select'} type="button"
          aria-current={item?.id === task.id || undefined} onClick={() => setSelectedId(task.id)} ref={element => {
            if (element) selectors.current.set(task.id, element);
            else selectors.current.delete(task.id);
          }}>
        <span>{task.title}</span>
        {variant !== 'tree' && <code>{task.id}</code>}
        {blockers > 0 && <span className="chip warning">{blockers} 项依赖待核对</span>}
      </button>
    );
  }

  function rows(items: readonly WorkItem[]): ReactElement[] {
    return items.map(task => {
      const nested = graph!.children.get(task.id) ?? [];
      const open = expanded.has(task.id);
      const groupId = idPrefix + '-children-' + Array.from(task.id, char => char.codePointAt(0)!.toString(16)).join('-');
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
            {selectButton(task, blockers)}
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
    <div className={'workspace-grid' + (view === 'board' ? ' board-grid' : '')}>
      <section aria-labelledby={idPrefix + '-items'} className="panel">
        <div className="panel-top">
          <h2 id={idPrefix + '-items'}>{view === 'tree' ? '任务树' : view === 'board' ? '业务看板' : view === 'list' ? '任务列表' : '依赖链'}</h2>
          <span className="muted">{items.length} 项</span>
          <div className="view-selector" role="group" aria-label="展示方式">
            <button type="button" aria-pressed={view === 'tree'} onClick={() => switchView('tree')}>任务树</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => switchView('list')}>列表</button>
            <button type="button" aria-pressed={view === 'board'} onClick={() => switchView('board')}>看板</button>
            <button type="button" aria-pressed={view === 'dependencies'}
              onClick={() => switchView('dependencies')}>依赖链</button>
          </div>
        </div>
        {view === 'tree' ? <ul className="tree">{rows(graph.roots)}</ul> :
          view === 'list' ? <>
            <label htmlFor={idPrefix + '-list-search'}>按标题或原始 ID 筛选</label>
            <input id={idPrefix + '-list-search'} type="search" value={listQuery} onChange={event => setListQuery(event.target.value)} />
            <p role="status" className="muted">{listed.length === 0 ? '没有匹配的事项。' : '匹配 ' + listed.length + ' 项。'}</p>
            {listed.length > 0 && <ul className="tree">
              {listed.map(task => <li key={task.id}>{selectButton(task,
                (graph.dependencies.get(task.id) ?? []).filter(dep => dep.state !== 'satisfied').length, 'list')}</li>)}
            </ul>}
          </> :
          view === 'dependencies' ? <DependencyPathView key={item.id} graph={graph} rootId={item.id}
            sourceStatesById={sourceStatesById} conflictedIds={conflictedIds} /> :
          <>
            <p className="muted board-caption">按业务源显示的状态分组。点击卡片查看依赖。</p>
            <div className="status-board">
              {statusGroups.map((group, index) => {
                const labelId = idPrefix + '-state-' + index;
                return (
                  <section className="status-column" aria-labelledby={labelId} key={group.state}>
                    <header><h3 id={labelId}>{group.state.trim() ? group.state :
                      '空白状态 ' + JSON.stringify(group.state)}</h3>
                      <span className="muted">{group.cards.length} 项</span></header>
                    <ul role="list">{group.cards.map(card => (
                      <li key={card.item.id}>{selectButton(card.item, card.blockerCount, 'board')}</li>
                    ))}</ul>
                  </section>
                );
              })}
            </div>
          </>}
      </section>
      <section aria-labelledby={idPrefix + '-details'} className="panel">
        <p className="kicker">业务事项</p>
        <h2 id={idPrefix + '-details'}>{item.title}</h2>
        <dl className="facts"><div><dt>原始 ID</dt><dd><code>{item.id}</code></dd></div>
          <div><dt>业务状态</dt><dd className="chip">{sourceStatesById?.get(item.id) ?? item.state}</dd></div></dl>
        {conflictedIds?.has(item.id) && <p className="notice" role="status">业务源记录有冲突，不能据此确认完成或验收。</p>}
        <WorkItemDetailPanel detail={detailsById?.get(item.id)} />
        {issue && <p className="notice" role="status">{issue === 'missing' ? '父任务未返回' : '父子层级成环'}：
          <code>{item.parentId}</code>。仅调整展示位置，原关联未改动。</p>}
        <div className="panel-top"><h3>依赖检查</h3>
          <span className={blocking.length > 0 ? 'chip warning' : 'chip good'}>
            {blocking.length > 0 ? blocking.length + ' 项未满足' : limitedRelationships ? '可见范围内未见阻塞' : '当前未见依赖阻塞'}
          </span>
        </div>
        {dependencies.length === 0 && <p className="muted">{limitedRelationships ? '此视图未收到可见依赖。' : '输入记录未列出依赖。'}</p>}
        {dependencies.length > 0 && <ul className="dependency-list">
          {dependencies.map(dep => <li key={dep.id}>
            <div><strong>{dep.target?.title ?? '依赖任务未返回'}</strong>
              <p><code>{dep.id}</code>{dep.target && <> · 业务状态：{sourceStatesById?.get(dep.target.id) ?? dep.target.state}</>}</p></div>
            {dep.target && conflictedIds?.has(dep.id) && <small>业务源记录有冲突，不能据此确认完成。</small>}
            <span className={dep.state === 'satisfied' ? 'chip good' : 'chip warning'}>
              {dependencyLabels[dep.state]}
            </span>
            {view !== 'dependencies' && dep.target && <button type="button" className="jump" onClick={() => reveal(dep.id)}
              aria-label={'定位依赖任务 ' + dep.target.title}>定位 ↗</button>}
            {!dep.target && <small>请从业务源核对原 ID</small>}
          </li>)}
        </ul>}
        <p className="muted note">{limitedRelationships ? '未返回的关系仍然未知。' : ''}只读检查。依赖满足不表示已执行或已获授权。</p>
      </section>
    </div>
  );
}
