import unittest

from backend.causal_heads import Revision, project_heads


class CausalProjectionTest(unittest.TestCase):
    def test_pending_concurrent_deletion_and_original_identity(self):
        def rev(event_id, parents=(), tombstone=False, sha='a'):
            return Revision(event_id, 'item', parents, sha * 64, tombstone)

        base = rev('base')
        deleted = rev('delete', ('base',), True)
        stale = rev('edit', ('base',))
        pending = rev('pending', ('missing',))
        pending_child = rev('child', ('pending',))
        events = [pending_child, stale, deleted, pending, base, base]
        result = project_heads('item', events)
        self.assertEqual(result, project_heads('item', reversed(events)))
        self.assertEqual(result.heads, (deleted, stale))
        self.assertEqual(result.pending, ('child', 'pending'))
        self.assertTrue(result.conflict)
        self.assertTrue(result.tombstoned)
        with self.assertRaisesRegex(ValueError, '^revision_event_id_conflict$'):
            project_heads('item', events + [rev('base', sha='b')])
        with self.assertRaisesRegex(ValueError, '^revision_resurrection_unsupported$'):
            project_heads('item', events + [rev('merge', ('edit', 'delete'))])
