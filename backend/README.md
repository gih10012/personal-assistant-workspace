# Causal head projection

`causal_heads.project_heads(item_id, revisions)` accepts immutable, upstream-verified
`Revision` envelopes for one item. It uses causal edges, not arrival order or
timestamps. A missing ancestor leaves that branch pending. A duplicate event
ID with different content or lineage, a cycle, or an attempted live descendant
of a tombstone raises; no implicit undelete is supported.

Concurrent heads are returned together, with `conflict` set. Any tombstone head
keeps the item tombstoned even if a concurrent live head exists. Consumers must
not treat a live head in that result as restoration or execute any operation
from this output. This module does not authenticate, persist, sync or authorize.
