"""Pure projection of upstream-verified events for one workspace item."""

import re
from collections import defaultdict, deque
from dataclasses import dataclass


@dataclass(frozen=True)
class Revision:
    event_id: str
    item_id: str
    predecessors: tuple[str, ...]
    content_sha256: str
    tombstone: bool

    def __post_init__(self):
        if (type(self.event_id) is not str or not self.event_id
                or type(self.item_id) is not str or not self.item_id
                or type(self.predecessors) is not tuple
                or any(type(p) is not str or not p for p in self.predecessors)
                or len(set(self.predecessors)) != len(self.predecessors)
                or type(self.content_sha256) is not str
                or not re.fullmatch(r'[0-9a-f]{64}', self.content_sha256)
                or type(self.tombstone) is not bool):
            raise ValueError('invalid_revision')
        object.__setattr__(self, 'predecessors', tuple(sorted(self.predecessors)))


@dataclass(frozen=True)
class Projection:
    heads: tuple[Revision, ...]
    pending: tuple[str, ...]
    conflict: bool
    tombstoned: bool


def project_heads(item_id: str, revisions) -> Projection:
    """Return deterministic heads, blocking unknown ancestors and resurrection."""
    if type(item_id) is not str or not item_id:
        raise ValueError('invalid_item_id')
    events = {}
    for event in revisions:
        if type(event) is not Revision or event.item_id != item_id:
            raise ValueError('revision_item_mismatch')
        if event.event_id in events and events[event.event_id] != event:
            raise ValueError('revision_event_id_conflict')
        events[event.event_id] = event

    children = defaultdict(list)
    incoming = {}
    for event_id, event in events.items():
        known = [parent for parent in event.predecessors if parent in events]
        incoming[event_id] = len(known)
        for parent in known:
            children[parent].append(event_id)

    ready = deque(event_id for event_id, degree in incoming.items() if degree == 0)
    applied = set()
    heads = set()
    walked = 0
    while ready:
        event_id = ready.popleft()
        event = events[event_id]
        walked += 1
        if all(parent in applied for parent in event.predecessors):
            # An admitted live revision cannot inherit a deletion. This also
            # blocks a live merge of concurrent deletion and update branches.
            if not event.tombstone and any(events[p].tombstone for p in event.predecessors):
                raise ValueError('revision_resurrection_unsupported')
            applied.add(event_id)
            heads.difference_update(event.predecessors)
            heads.add(event_id)
        for child in children[event_id]:
            incoming[child] -= 1
            if incoming[child] == 0:
                ready.append(child)
    if walked != len(events):
        raise ValueError('revision_causal_cycle')

    ordered = tuple(events[event_id] for event_id in sorted(heads))
    return Projection(ordered, tuple(sorted(events.keys() - applied)),
                      len(ordered) > 1, any(event.tombstone for event in ordered))
