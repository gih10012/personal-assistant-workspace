# Workspace implementation contract

**Before creating a worktree**, read the latest [shared work log](https://github.com/gih10012/personal-assistant-mesh/blob/coordination/amita/SWARM-LOG.md)
on the Mesh repository's `coordination/amita` branch. Reserve one row with the
original task ID, owner, purpose, expected result, repository, base SHA, planned
branch and start time. Confirm the remote row before starting. Update the same
row immediately when work starts, changes hands, stalls, ships or stops.
Include the commit or PR, verification and next action. If a worker lacks
write access, the coordinator records and confirms the entry for it.
Never force-push the log. Refresh the file and merge just your row on conflict.

Start with [the current handoff](PLAN.md) and the Mesh
[Dot guide](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/SWARM.md).
The owner paused Dot's development team. Only an explicit owner resume
allows the original Astra to resume dispatch. Do not create another team,
reopen old work or infer a restart from a schedule or a quota reset.

The real network Mesh Leader is project owner. Root supplies this approved
contract and serialized shared operations; Root's bootstrap is not a Leader
implementation. Preserve the Leader/project's native memory and operation IDs.

## Work and model policy

Grade each business task and execution leaf before dispatch: D1 routine or
bounded multi-step non-development, D2 bounded ordinary development, D3 advanced
development/architecture/security/consistency. Record rationale, risk, priority,
model, effort and quota policy separately. Use the [current Mesh policy](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/LEADER-GOVERNANCE-RUNTIME.md)
for model and effort. Compare local and cloud routes by verified capability,
budget, load and availability. Keep original checkpoints if no route qualifies.
An old model preference is not a standing assignment.

Local unit tests/builds and daily self-debugging may run. Unit-tested changes
may deploy before acceptance. Integration trials, model comparisons, GUI/fault
drills and acceptance go to the Leader's weekly queue, preferably in the 24h
before the actual weekly reset; default Sunday20:00 Asia/Shanghai when unknown.
Do not perform extra model turns merely to validate model choice or burn quota.
School evaluation remains paused and is not part of this project.

## Architecture and data

Use React/TypeScript/Vite, Python3.12/FastAPI and node-local private SQLite.
Business issues are the stable fact source; Mesh task/epoch/thread/attempt are
linked execution records, not a competing task list. Preserve all original Mesh
43 IDs/dependencies in idempotent import/source mappings.

Each eligible trusted node can own a persistent replica. Follow Mesh leadership
and backup selection; no permanent VPS/PC primary. Initial target two replicas,
single-replica degradation visible. Existing Mesh election is authority-local,
so cross-node view/role/backup handoff must be implemented honestly, not inferred
from heartbeats. Do not separately elect a permanent Web administrator.

Use authenticated incremental event synchronization with stable source and
operation identities, causal predecessors and revisions. Merge non-conflicting
records automatically; retain concurrent versions and have an agent resolve
them with references to both. Missing model capacity leaves a pending merge.
No wall-clock last-writer-wins, live database file overwrite, automatic external
execution from sync, auth copying or old permission/unknown resurrection.

Task API writes are authenticated, idempotent and version checked. UI and
mesh-workspace skill use the same API. Do not expose arbitrary shell, raw paths,
native stdout, credentials or rollouts. Source is public; runtime data is private.
This phase does not claim native-thread migration or WeChat public endpoint HA.

## Collaboration and delivery

Independent leaves use separate Git branches/worktrees: backend/replication,
frontend visualization and skill/integration. Agree the API contract first.
Coordinate shared deployment/credentials/account/GUI mutations with Root.
Do not modify or copy the private EaseCation Mobius project; only its inspected
product ideas inform this project. Retain unrelated owner changes.

Record actual commits, unit checks, remaining risks, deployed versions and pending
acceptance. A queued task, configured model or running process is not execution
proof. An uncertain write is inspected under its original identity, never
resubmitted under a replacement ID. Do not clear upstream old guards to proceed.
