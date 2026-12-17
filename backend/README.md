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

## Authorized browser snapshot view

The API's private snapshot is not a browser response. Once an existing trusted
host has verified its subject, unique project and read grant, and restricted
the input rows to what that subject can read, use
`browser_snapshot_v1.project_browser_snapshot_v1` for the browser wire format.
It requires the server-established `bound_project_id`. Optional item and
agent fields are omitted by default; the server may pass explicit, reviewed
`frozenset` field grants only when those fields are authorized on every
affected row. The projector is not a free-text secret detector.

The result is UTF-8 JSON for `src/projected-snapshot-v1.ts`, not an authorization
proof. Only scoped display fields are retained. Paths, credentials, execution
and raw conflict details do not belong in a view. Relationships to records
outside the visible live set are omitted; exhaustiveness is unknown.
A deleted record only carries its ID, project and deletion flag. Invalid and
mixed-project input fails as one snapshot rather than returning partial results.
An explicit visible item conflict is retained as a conflict flag even if the
item summary disagrees; that record cannot fulfill a dependency or enter the
ready-for-acceptance list on the basis of the conflicting status.

This module performs no I/O, route binding, credential handling, logging,
persistence or deployment. The owner-scoped host remains responsible for
authorization and keeping the synthetic entry separate.
