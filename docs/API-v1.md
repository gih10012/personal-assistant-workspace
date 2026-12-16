# Workspace API v1 (initial shared contract)

All endpoints are under `/api/v1`; all business reads/writes require a private
Bearer credential mapped to a subject and project scopes. Health alone is public.
Credentials and runtime data live outside Git. No endpoint executes business work.

`GET /health` returns service/version only. `GET /snapshot` returns
`{items: WorkItem[], agents: AgentObservation[], conflicts: Conflict[], replica: object}`.
`GET /items` returns `{items: WorkItem[]}`. `GET /items/{id}` returns one WorkItem.
`POST /items/{id}` accepts `{operation_id, expected_heads: string[], changes: object}`
and returns the resulting item; revision mismatch is HTTP409. Creation has empty
heads. Item id is stable; source mappings are immutable import keys.

WorkItem has `id`, `project_id`, `title`, `description`, `status`, `parent_id`,
`dependencies: string[]`, `owner`, `difficulty`, `priority`, `configured_model`,
`configured_effort`, `quota_policy`, `next_step`, `acceptance`, `plan` (Markdown),
`documents: [{id,title,body}]`, `discussion: [{id,author,body,at}]`, `result`,
`execution_refs: [{authority,task_id,epoch,thread_id,operation_id,evidence_ref}]`,
`source_refs: [{source,id}]`, `heads: string[]`, `conflicted: boolean`, `deleted`.
Missing optional fields have safe empty defaults. Status is one of backlog,
ready, in_progress, waiting_quota, waiting_owner, waiting_merge,
pending_acceptance, done, cancelled. Native completion never implies done.

`POST /agents/{id}` accepts the same write envelope. AgentObservation has id,
project_id, name, task_id, activity, configured_model/effort, observed_model/effort,
observed_at, evidence_ref, heads. Observations are timestamped and never called live.

`GET /events?after=N&limit=100` returns `{events: Event[], cursor: number}`.
`POST /sync` accepts `{events: Event[]}` authenticated as an enrolled peer, validates
source/project and causal ancestry, and returns accepted/duplicate/pending counts.
Event: `{id, node_id, subject, project_id, entity_type, entity_id, parents: string[],
operation_id, changes: object, created_at}`. Stable id and operation content cannot
change. Causal parents, never clocks, decide versions. Concurrent field values are
retained; disjoint changes merge automatically. Pending ancestors remain pending.
`POST /conflicts/{entity_id}/resolve` uses write envelope and requires the complete
current heads, author/source rationale, and explicit chosen changes. Resolution is
a new event citing both histories. Tombstones are retained and never silently
revived. No replication handler schedules native operations or copies auth files.

`GET /replica` reports local identity, degraded replica count, peer freshness and
explicit unimplemented leadership/handoff boundaries. Roles are authority-sourced
announcements, not global term comparisons. First slice may expose this boundary
without pretending election is implemented.

Unknown writes are inspected using `GET /operations/{operation_id}`; callers must
retain the original id and payload. Every query is project scoped. No raw path,
shell, rollout or arbitrary stdout interfaces. UI renders Markdown safely.
