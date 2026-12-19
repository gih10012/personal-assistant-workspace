import { useId } from 'react';
import type { ProjectedDocument } from './projected-snapshot-v1.ts';

/** Explicit, already scoped business display text, not execution evidence. */
export interface WorkItemDetails {
  readonly summary?: string;
  readonly purpose?: string;
  readonly scope?: string;
  readonly nextStep?: string;
  readonly acceptance?: string;
  readonly plan?: string;
  readonly result?: string;
  readonly documents?: readonly ProjectedDocument[];
}

export type WorkItemDetailsById = ReadonlyMap<string, WorkItemDetails>;

const fields = [
  ['nextStep', '下一步'],
  ['summary', '业务说明'],
  ['purpose', '目的'],
  ['scope', '范围'],
  ['acceptance', '验收要求或记录'],
  ['result', '业务结果'],
] as const;

export function WorkItemDetailPanel({ detail }: { readonly detail?: WorkItemDetails }) {
  const labelId = useId();
  return (
    <section className="business-detail" aria-labelledby={labelId}>
      <h3 id={labelId}>业务详情</h3>
      <dl>
        {fields.map(([key, label]) => {
          const text = detail?.[key];
          const supplied = typeof text === 'string' && text.trim().length > 0;
          if (key === 'summary' && !supplied) return null;
          return <div key={key}>
            <dt>{label}</dt>
            <dd className={supplied ? undefined : 'muted'}>{supplied ? text : '未返回'}</dd>
          </div>;
        })}
      </dl>
      {detail?.plan && <details>
        <summary>业务计划（Markdown 原文）</summary>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.plan}</pre>
      </details>}
      {detail?.documents && detail.documents.length > 0 && <>
        <h4>业务文档</h4>
        <ul>
          {detail.documents.map(doc => <li key={doc.id}>
            <details>
              <summary>{doc.title.trim() ? doc.title : doc.id}</summary>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{doc.body}</pre>
            </details>
          </li>)}
        </ul>
      </>}
      <p className="muted">只展示来源提供的内容，不从任务状态推断验收或结果。</p>
    </section>
  );
}
