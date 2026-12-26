# Personal Assistant Workspace

A decentralized workspace for the owner's personal Mesh: durable business
tasks, subtasks, dependencies, agents, plans and documents.

**开发先查[共用开发登记簿](https://github.com/gih10012/personal-assistant-mesh/blob/coordination/amita/SWARM-LOG.md)，再看 [PLAN.md](PLAN.md)。** 当前目标是登录后打开一条真实授权任务，
查看计划和文档。默认 Vite 页面使用合成数据。真实宿主接入和验收仍待完成。
请复用已有实现，先查[交付清单](docs/BRANCHES-2026-12-19.md)。

The network Mesh Leader owns the application. The development coordinator
integrates changes from independent branches and records delivery evidence.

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

## Read-only task tree, board and dependency chain

These views share Workspace business records, but do not implement the full workbench. The
default route uses only synthetic `DEMO-*` records. Expand “准备社团活动物料”,
select “准备打印版”, then use “定位” to reveal and focus its pending dependency
“确认活动日期”. Switch to “看板” to see the same selected item by its
source status, then return to “任务树” to reveal its original hierarchy.
A missing dependency is shown by original ID rather than silently being treated
as ready. The board is read-only: selecting a card does not change its status.
Select “依赖链” to inspect visible upstream blockers without changing the selection.
The walk follows only source-provided direct unresolved edges, up to six hops;
missing and inaccessible references are not distinguished without source evidence.
Run `node --test tests/dependency-path.test.ts` for the focused offline fixture.
The selected item can also display an optional, caller-supplied detail record
keyed by its original ID: purpose, scope, next step, acceptance and result.
Missing fields are shown as “未返回”, even when a synthetic item is accepted.
Business details are plain text and remain separate from the source status.

The reusable `TaskWorkbench` accepts the caller's business `WorkItem[]` and a
separate, explicit list of completed **business** states. It has no implicit
source, network call, authentication, persistence, or writes. Rendered state
and IDs come from the source; dependency checks never authorize execution.
Missing parents and hierarchy cycles are surfaced without changing original
relations. The demonstration is not connected to AMITA or production.

With Node.js 24 and the pinned npm dependencies available:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open the local URL printed by Vite. `npm run build` type-checks and builds the
static demo. With Node.js 24 and Python 3.12 (`python3`) available, `npm test`
runs all TypeScript tests, including a synthetic snapshot produced by the real
Python projector. It requires no installed npm packages. For a browser check
of the [authorized host panel](docs/DEVELOPMENT.md#isolated-host-checks), use
the separate local fixture. These checks need no real session or deployment.

Upstream contracts:
[stage](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/STAGE-WORKSPACE-2026-10-21.md),
[Leader governance](https://github.com/gih10012/personal-assistant-mesh/blob/main/docs/LEADER-GOVERNANCE-2026-10-21.md).
