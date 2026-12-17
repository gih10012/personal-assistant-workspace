import copy
import json
import unittest

from backend.browser_snapshot_v1 import project_browser_snapshot_v1


class BrowserSnapshotTests(unittest.TestCase):
    def test_only_scoped_safe_dto_is_returned_or_everything_is_rejected(self):
        live = dict(id='A', project_id='p', title='Known', status='pending_acceptance',
                    deleted=False, conflicted=False, parent_id='hidden', dependencies=['hidden', 'B', 'D'],
                    description='not entitled', next_step='do review', discussions=['private'],
                    execution_refs=['private'], documents=[dict(id='text', title='Doc', body='body', heads=['private'])])
        second = dict(id='B', project_id='p', title='Other', status='done', deleted=False,
                      conflicted=False, parent_id=None, dependencies=[])
        dead = dict(id='D', project_id='p', deleted=True, title='old private title')
        agent = dict(id='N', project_id='p', task_id='hidden', name='Visible', evidence_ref='private')
        conflict = dict(project_id='p', entity_type='item', entity_id='A', detail='private')
        raw = dict(items=[live, second, dead], agents=[agent], conflicts=[conflict], replica={'path': 'private'})

        def render(value):
            return json.loads(project_browser_snapshot_v1(
                value, bound_project_id='p', item_fields=frozenset({'next_step', 'documents'}),
                agent_fields=frozenset({'name', 'task_id'})))

        expected = {k: live[k] for k in ('id', 'project_id', 'title', 'status', 'deleted', 'conflicted', 'next_step')}
        expected.update(conflicted=True, parent_id=None, dependencies=['B'], documents=[dict(id='text', title='Doc', body='body')])
        self.assertEqual(dict(items=[expected, second, dict(id='D', project_id='p', deleted=True)],
                              agents=[dict(id='N', project_id='p', task_id=None, name='Visible')],
                              conflicts=[dict(project_id='p', entity_type='item')], replica={}), render(raw))
        self.assertNotIn('next_step', json.loads(project_browser_snapshot_v1(raw, bound_project_id='p'))['items'][0])
        for list_key in ('items', 'agents', 'conflicts'):
            mixed = copy.deepcopy(raw)
            mixed[list_key][-1]['project_id'] = 'mixed-do-not-echo'
            with self.assertRaisesRegex(ValueError, '^invalid_workspace_snapshot_projection_input$'):
                render(mixed)
        for changes in (dict(dependencies=['B', 'B']), dict(title=''), dict(next_step={'raw': 'private'}),
                        dict(conflicted=None), dict(parent_id='A')):
            malformed = copy.deepcopy(raw)
            malformed['items'][0].update(changes)
            with self.assertRaisesRegex(ValueError, '^invalid_workspace_snapshot_projection_input$'):
                render(malformed)
        with self.assertRaises(ValueError):
            project_browser_snapshot_v1(raw, bound_project_id='p', item_fields=frozenset({'execution_refs'}))
