"""Versioned, read-only projection of authorized internal work-item data."""

from backend.causal_heads import project_heads


def work_item_view(item_id, *, parent_id, dependency_ids, business_state, revisions):
    """Project facts supplied by the caller; no execution or approval inferred.

    The caller must already authorize the item, related IDs, and revisions.
    Business state remains a separate recorded fact, not a causal outcome.
    """
    if (type(item_id) is not str or not item_id
            or (parent_id is not None and (type(parent_id) is not str or not parent_id
                                          or parent_id == item_id))
            or type(dependency_ids) is not tuple
            or any(type(dep) is not str or not dep or dep == item_id for dep in dependency_ids)
            or len(set(dependency_ids)) != len(dependency_ids)
            or type(business_state) is not str or not business_state):
        raise ValueError('invalid_work_item_view_input')

    events = tuple(revisions)
    projection = project_heads(item_id, events)
    known = {event.event_id for event in events}
    missing = {parent for event in events for parent in event.predecessors if parent not in known}
    return {
        'format': 'workspace-work-item-view/1',
        'item_id': item_id,
        'parent_id': parent_id,
        'dependency_ids': sorted(dependency_ids),
        'recorded_business_state': business_state,
        'revisions': {
            'heads': [{'event_id': head.event_id, 'tombstone': head.tombstone}
                      for head in projection.heads],
            'pending_event_ids': list(projection.pending),
            'missing_predecessor_ids': sorted(missing),
            'conflict': projection.conflict,
            'tombstoned': projection.tombstoned,
        },
    }
