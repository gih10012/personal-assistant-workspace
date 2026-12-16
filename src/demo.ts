import type { WorkItem } from './work-graph.ts';

export const demoCompleteBusinessStates = ['已验收'] as const;

export const demoItems: readonly WorkItem[] = [
  { id: 'DEMO-01', title: '准备社团活动物料', state: '进行中', dependencyIds: ['DEMO-02', 'DEMO-03'] },
  { id: 'DEMO-02', title: '确认活动日期', state: '待确认', parentId: 'DEMO-01', dependencyIds: ['DEMO-06'] },
  { id: 'DEMO-03', title: '整理物料清单', state: '已验收', parentId: 'DEMO-01', dependencyIds: [] },
  { id: 'DEMO-04', title: '准备打印版', state: '等待依赖', parentId: 'DEMO-01', dependencyIds: ['DEMO-02', 'DEMO-05'] },
  { id: 'DEMO-05', title: '确认场地尺寸', state: '已验收', dependencyIds: [] },
];
