import { useId } from 'react';
import { projectAcceptanceQueue } from './acceptance-queue.ts';
import type { AcceptanceQueueSource } from './acceptance-queue.ts';

/** This component has no action: it shows received business state only. */
export function AcceptanceQueue({ source }: { readonly source: AcceptanceQueueSource }) {
  const headingId = useId();
  const queue = projectAcceptanceQueue(source);
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>待验收</h2>
      <p>只展示当前授权视图中明确标记为待验收的事项，不表示任务已执行或通过验收。</p>
      {!queue.available ? <p>暂无可用的授权业务视图。</p> : queue.items.length === 0
        ? <p>当前视图中没有明确记录的待验收事项。</p> : (
          <ul>
            {queue.items.map(item => (
              <li key={item.id}>
                <strong>{item.title}</strong> <code>{item.displayId}</code>
                {item.nextStep && <p>下一步：{item.nextStep}</p>}
              </li>
            ))}
          </ul>
        )}
      {queue.omitted > 0 && <p>另有 {queue.omitted} 项未在此处展示。</p>}
    </section>
  );
}
