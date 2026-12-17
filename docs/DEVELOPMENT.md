# Development ownership

Runtime identities, task mappings, native model observations and worker receipts
are private operational records stored outside this repository.

Stable leaves (all D3, high risk, priority8; qualified gpt-6.1-sol/max requested,
wait at checkpoint if quota unavailable; never substitute a weaker model):

| ID | Owner | Branch | Dependency | Next/evidence |
|---|---|---|---|---|
| WS-API | project Leader | workspace/leader | none | API-v1.md committed before leaves |
| WS-BACKEND | backend specialist | workspace/backend | WS-API | private persistence/API/causal units |
| WS-FRONTEND | frontend specialist | workspace/frontend | WS-API | Chinese React workbench/build |
| WS-SKILL | integration specialist | workspace/skill | WS-API | API CLI/skill/import units |
| WS-INTEGRATE | project Leader | workspace/leader | all leaves | review commits, units/build, private candidate |
| WS-HANDOFF | project Leader | workspace/leader | backend | actual eligible second replica, role handoff pending |
| WS-ACCEPT | project Leader | weekly queue | integrated candidate | no GUI/A2A/fault drill this development turn |

Source code is public; task data, observations, authentication and execution
receipts remain private. Configured versus observed model must remain separate;
requested model is not proof of actual native selection. Installation/deployment
and owner acceptance are separate statuses. No school business is inspected.

### Authorized Workspace host panel

The default Vite entry remains the labelled synthetic example. An existing,
authenticated Workspace host may explicitly mount the independent export
`mountAuthorizedWorkspace(element)` from `src/WorkspaceHostPanel.tsx`.
Nothing in this module logs in, selects a URL, requests automatically, persists
content, or changes a deployment. Do not expose a general bridge or let
untrusted page events, query parameters, or storage create a binding.

From the authenticated route's own lifecycle, call `setBinding({session,
projectId, read})` outside React render/effects. Use a fresh opaque symbol on
each session/scope change. The trusted host owns the stable, scoped, cancellable
reader of the existing server-projected API v1 response, not a browser Bearer
or an unprojected backend. The server-side DTO contract is documented in
[the backend guide](../backend/README.md#authorized-browser-snapshot-view).
Call `setBinding(null)` synchronously on logout,
expiry, or read-grant loss, and `unmount()` when leaving the route. There is no
implicit request or fallback. A verified gateway and read grant are still
prerequisites; this source does not create either.

Reported task status is independent from conservative dependency state. Absent
relationships are unknown. The acceptance list only shows explicit,
non-conflicted pending records returned in scope; it has no action. The agent
view distinguishes configured and timestamped observed model/effort and reports
facts from a snapshot, not live availability.
