# First delivery plan

Status: approved handoff; no Web implementation, deployment or acceptance yet.

1. Leader reads the complete governance and project contracts, records task
   difficulty/quality floor and splits independent branches with owners.
2. Define the shared WorkItem/Document/ExecutionReference/AgentObservation and
   replica-event API. Include task parents/dependencies, plans, revisions,
   stable operation IDs and explicit waiting/deployment/acceptance states.
3. Backend leaf: private local persistence, authenticated API, immutable events,
   causal conflict retention, explicit agent merge resolution, role/backup
   handoff and enrolled-peer incremental synchronization. No execution replay.
4. Frontend leaf: responsive Chinese workbench, list/board/task tree/dependency
   view, current agent work and task details with Markdown plans/documents.
   Use the shared contract and mark synthetic data as synthetic.
5. Integration leaf: mesh-workspace skill and actual runtime observations,
   idempotent original43-ID import, versioned authenticated background updates,
   weekly acceptance queue and visible replica freshness/conflicts.
6. Leader runs bounded local units/builds, self-debug fixes and reports a
   deployable version to Root. Root handles shared production cutover/publication.
   Keep browser/integration/failover/model acceptance in the weekly queue.

First acceptance batch: agent API edit appears in UI; subtask/plan/document
consistency; replica/role handoff; partition edits merge without data loss or
business replay; private data remains authenticated. Do not execute this batch
as incidental development checks.
