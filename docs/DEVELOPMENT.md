# Development ownership

Runtime identities, task mappings, native model observations and worker receipts
are private operational records stored outside this repository.

Reserve work in the [shared log](https://github.com/gih10012/personal-assistant-mesh/blob/coordination/amita/SWARM-LOG.md) first.
Read [the current delivery plan](../PLAN.md) before opening a branch.
The original WS identifiers below track the same PAM-008 work. A historical
branch names a source of changes. Start integration from the current main
and compare its tree before importing anything.

| Work | Owner | Existing evidence | Next decision |
|---|---|---|---|
| WS-API | Project Leader | [API v1](API-v1.md) | Confirm the authenticated project and response fields. |
| WS-BACKEND | Backend specialist | Original implementation up to `8472a07`, including `5de0a3d` | Check the private store and scoped projection against the current contract. |
| WS-FRONTEND | Host specialist | Main contains the demo, authorized panel and session guard. | Connect the authenticated host, including revocation. |
| WS-SKILL | Integration specialist | Local CLI and import history up to `b6219e3` | Compare a real client request to the API in an isolated project before a write. |
| WS-INTEGRATE | Original coordinator | [Source inventory](BRANCHES-2026-12-19.md) | Show one authorized record on the actual host. |
| WS-HANDOFF | Network Leader | Replica and conflict requirements retained | Rejoin two trusted replicas without replay. |
| WS-ACCEPT | Network Leader | One coordinated acceptance window | Report the running revision and observed result separately. |

The historical local commits may be unavailable from a cloud checkout. Ask
the repository integrator for the reviewed source once, keep the item waiting
and continue an independent task. Never export a working database or credentials.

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

### Candidate same-origin host wiring

An authenticated host can use `mountTrustedWorkspaceHost(element,
{snapshotPath: '/workspace/api/snapshot'})` from `src/TrustedWorkspaceHost.tsx`.
Call `setAuthorizedProject(projectId)` only after verified session/read-grant
changes, and `setAuthorizedProject(null)` synchronously on logout, expiry or
loss of grant; call `unmount()` on route exit. A current 401 or 403 also clears
the binding, without allowing old responses to revoke a newer binding.
The route path is fixed and credentials stay browser-managed. No browser
query or token selects project scope. This helper is not a real host or
deployment; the trusted session, matching same-origin endpoint and one
verified project grant still have to be supplied by the operator.

### Isolated host checks

From the repository root, run `npm test` with Node.js 24 and Python 3.12.
The host contract test loads the Python projector's actual UTF-8 output into
the same-origin reader and session gate. It covers narrower grants, stale
responses and malformed or mixed-project snapshots. Run
`python3 -m unittest discover -s backend` for the Python unit tests.

With the pinned npm dependencies, Python Playwright and Chromium already
available, run `python3 -m tests.authorized_host_browser`. Vite builds
`mountTrustedWorkspaceHost` in memory. An isolated browser intercepts the
synthetic origin and fixed read route without starting a server. The check
selects a nested task by ID, expands the plan and document, inspects its
dependency, and delays completed reads until after a narrower grant or
logout. It also checks 401/403 responses and teardown. Production login,
authorization and deployment still need independent verification.
