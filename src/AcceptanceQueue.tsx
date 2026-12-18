import { useEffect, useId, useState } from 'react';
import { projectAcceptanceQueue } from './acceptance-queue.ts';
import type { AcceptanceQueueSource } from './acceptance-queue.ts';

/** Pagination changes only the local presentation of the received snapshot. */
export function AcceptanceQueue({ source }: { readonly source: AcceptanceQueueSource }) {
  const headingId = useId();
  const [requestedPage, setPage] = useState(0);
  const queue = projectAcceptanceQueue(source, requestedPage);
  useEffect(() => {
    if (requestedPage !== queue.page) setPage(queue.page);
  }, [requestedPage, queue.page]);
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
      {queue.pageCount > 1 && <nav aria-label="待验收分页">
        <button type="button" disabled={queue.page === 0} onClick={() => setPage(queue.page - 1)}>上一页</button>
        <span role="status">第 {queue.page + 1} 页，共 {queue.pageCount} 页</span>
        <button type="button" disabled={queue.page + 1 >= queue.pageCount}
          onClick={() => setPage(queue.page + 1)}>下一页</button>
      </nav>}
    </section>
  );
}
