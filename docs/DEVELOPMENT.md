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
