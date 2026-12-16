import unittest

from backend.causal_heads import Revision
from backend.work_item_view import work_item_view


class WorkItemViewTest(unittest.TestCase):
    def test_projects_recorded_state_and_unresolved_revisions_separately(self):
        def event(event_id, parents=(), tombstone=False):
            return Revision(event_id, 'item', parents, 'a' * 64, tombstone)

        events = (event('root'), event('edit', ('root',)), event('delete', ('root',), True),
                  event('pending', ('missing',)), event('child', ('pending',)))
        fields = dict(parent_id='parent', dependency_ids=('z', 'a'), business_state='done')
        view = work_item_view('item', revisions=events, **fields)
        self.assertEqual(view, work_item_view('item', revisions=reversed(events), **fields))
        self.assertEqual(view, {
            'format': 'workspace-work-item-view/1', 'item_id': 'item',
            'parent_id': 'parent', 'dependency_ids': ['a', 'z'],
            'recorded_business_state': 'done',
            'revisions': {
                'heads': [{'event_id': 'delete', 'tombstone': True},
                          {'event_id': 'edit', 'tombstone': False}],
                'pending_event_ids': ['child', 'pending'],
                'missing_predecessor_ids': ['missing'],
                'conflict': True, 'tombstoned': True,
            },
        })
