import type { WorkItem } from './work-graph.ts';
import type { WorkItemDetailsById } from './WorkItemDetails.tsx';

export const demoCompleteBusinessStates = ['已验收'] as const;

export const demoItems: readonly WorkItem[] = [
  { id: 'DEMO-01', title: '准备社团活动物料', state: '进行中', dependencyIds: ['DEMO-02', 'DEMO-03'] },
  { id: 'DEMO-02', title: '确认活动日期', state: '待确认', parentId: 'DEMO-01', dependencyIds: ['DEMO-06'] },
  { id: 'DEMO-03', title: '整理物料清单', state: '已验收', parentId: 'DEMO-01', dependencyIds: [] },
  { id: 'DEMO-04', title: '准备打印版', state: '等待依赖', parentId: 'DEMO-01', dependencyIds: ['DEMO-02', 'DEMO-05'] },
  { id: 'DEMO-05', title: '确认场地尺寸', state: '已验收', dependencyIds: [] },
];

export const demoDetails: WorkItemDetailsById = new Map([
  ['DEMO-01', {
    purpose: '按演示活动安排备齐物料。',
    scope: '仅包括样例中的纸张、清单和打印件。',
    nextStep: '先确认活动日期，再核对打印份数。',
    acceptance: '对照演示清单核对种类及数量。',
  }],
  ['DEMO-03', {
    purpose: '列出示例活动需要的物料。',
    acceptance: '演示记录：清单条目已经逐项核对。',
  }],
  ['DEMO-04', {
    purpose: '准备能直接交付打印的示例文件。',
    nextStep: '等待日期确认，再核对版面。',
  }],
]);
