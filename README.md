# Personal Assistant Workspace

A decentralized workspace for the owner's personal Mesh: durable business
tasks, subtasks, dependencies, agents, plans and documents.

The actual Mesh Leader owns implementation and delegates independent leaves.
This initial repository contains the approved handoff, not a completed Web app.
Development, merged code, deployment and acceptance are recorded separately.

## Approved first release

- React / TypeScript / Vite UI; Python 3.12 / FastAPI API; private node-local
  SQLite and document storage.
- List, board, expandable task tree and dependency view over the same business
  records; agent activity and configured versus actually observed model/effort.
- Task detail with purpose, scope, acceptance, owner, difficulty, priority,
  quota policy, plan, documents, discussion, outcomes and execution references.
- Versioned APIs shared by the UI and the `mesh-workspace` skill. Stable write
  operation IDs, optimistic revisions, authentication and private attachments.
- No permanent VPS or laptop primary. Eligible enrolled nodes keep their own
  durable replicas, follow Mesh Leader/backup selection and merge authenticated
  events after partition. Keep concurrent versions for agent reconciliation.
- Metadata merging never replays an execution, grants authority, clears an
  unknown effect or revives a revoked permission.

Public source does not make real tasks, documents, credentials, chats or native
rollouts public. Only synthetic examples belong in this repository.

See [AGENTS.md](AGENTS.md) and [PLAN.md](PLAN.md) before implementation.

Upstream contracts:
[stage](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/STAGE-WORKSPACE-2026-10-21.md),
[Leader governance](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/LEADER-GOVERNANCE-2026-10-21.md).
