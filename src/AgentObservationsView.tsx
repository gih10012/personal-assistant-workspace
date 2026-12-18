import { useId } from 'react';
import type { ProjectedAgentObservation } from './projected-snapshot-v1.ts';
import { observationAge } from './agent-observation-time.ts';

export interface AgentObservationsViewProps {
  readonly agents: readonly ProjectedAgentObservation[];
  readonly nowMs: number;
}

export function AgentObservationsView({ agents, nowMs }: AgentObservationsViewProps) {
  const heading = useId();
  const labels = { recent: '近 5 分钟的观测', stale: '观测已过时', unknown: '观测时间未知或不可用' } as const;
  return <section aria-labelledby={heading}>
    <h2 id={heading}>代理工作观测</h2>
    <p>这是已记录的观察，不代表代理在线、任务仍在运行或已完成。</p>
    {agents.length === 0 ? <p>本次快照未返回代理观测。</p> : <ul>
      {agents.map(agent => {
        const age = observationAge(agent.observedAt, nowMs);
        return <li key={agent.id}>
          <h3>{agent.name ?? '未命名代理'}</h3>
          <p>{labels[age]}{age !== 'unknown' && agent.observedAt
            ? <>：<time dateTime={agent.observedAt}>{agent.observedAt}</time></> : null}</p>
          <dl>
            <dt>观测记录 ID</dt><dd><code>{agent.id}</code></dd>
            <dt>记录的活动</dt><dd>{agent.activity ?? '未记录'}</dd>
            <dt>配置的模型</dt><dd>{agent.configuredModel ?? '未记录'}</dd>
            <dt>配置的推理强度</dt><dd>{agent.configuredEffort ?? '未记录'}</dd>
            <dt>观测的模型</dt><dd>{agent.observedModel ?? '未观测'}</dd>
            <dt>观测的推理强度</dt><dd>{agent.observedEffort ?? '未观测'}</dd>
          </dl>
        </li>;
      })}
    </ul>}
  </section>;
}
