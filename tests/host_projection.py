"""Synthetic, offline fixture shared by the authorized host checks."""
import sys

from backend.browser_snapshot_v1 import project_browser_snapshot_v1


def projected(project, *, details):
    def item(identity, title, **overrides):
        row = dict(id=identity, title=title, project_id=project, status='ready',
                   deleted=False, conflicted=False, parent_id=None, dependencies=[])
        return dict(row, **overrides)

    raw = dict(
        items=[item('ROOT', '准备材料'), item('DEP', '确认日期', status='done'),
               item('TASK-42', '打印清单', parent_id='ROOT', dependencies=['DEP', 'hidden-id'],
                    description='hidden-description', execution_refs=['hidden-execution'],
                    plan='## 计划 ' + project + '\n- 校对 🗂️',
                    documents=[dict(id='note-1', title='清单说明', body='文档 ' + project + ' <text>',
                                    heads=['hidden-history'])])],
        agents=[], conflicts=[], replica={'path': 'hidden-replica'})
    fields = frozenset({'plan', 'documents'}) if details else frozenset()
    return project_browser_snapshot_v1(raw, bound_project_id=project, item_fields=fields)


if __name__ == '__main__':
    sys.stdout.buffer.write(projected(sys.argv[1], details=sys.argv[2] == 'details'))
