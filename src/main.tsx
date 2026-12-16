import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { demoCompleteBusinessStates, demoDetails, demoItems } from './demo.ts';
import { TaskWorkbench } from './TaskWorkbench.tsx';
import './styles.css';

const mount = document.getElementById('root');
if (!mount) throw new Error('Missing application mount');

createRoot(mount).render(
  <StrictMode>
    <main>
      <header className="intro">
        <p className="kicker">PERSONAL ASSISTANT WORKSPACE</p>
        <h1>工作事项</h1>
        <p className="intro-copy">用任务树浏览层级，或用看板按业务状态查看依赖。</p>
        <p className="chip demo">合成演示 · 未连接真实工作区</p>
      </header>
      <TaskWorkbench items={demoItems} completeBusinessStates={demoCompleteBusinessStates} detailsById={demoDetails} />
    </main>
  </StrictMode>,
);
