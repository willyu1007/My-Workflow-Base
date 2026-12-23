# Workflow v0 readiness checklist

| Area | Status | Rule |
|---|---|---|
| Base/runtime boundary | Pass | Template/scaffold only; hosts own runtime |
| Scenario neutrality | Pass | Education is seed example only; non-education proof uses `support-case-resolution` |
| Canonical identity | Pass | Shared scenario/capability/entrypoint/version/run/step/artifact/approval/handoff/contract-hash |
| Domain ownership | Pass | Host-owned registry; workflow uses `CanonicalRef`, snapshots, bindings |
| Chat boundary | Pass | No step interventions or proactive reminders |
| Web/Admin boundary | Pass | Internal scenario APIs manifest/TS-contract declared and Web/Admin-only |
| Handoff boundary | Pass | Request/receipt only; downstreams reread and own side effects |
| Event registry | Pass | Shared consumers use platform + standard `workflow.*` only |
| Event payloads | Pass | Refs-only, bodyless, no PII/status/presenter, deterministic idempotency |
| Downstream systems | Pass | Reread canonical owner state before side effects |
| Audit/evidence | Pass | Minimal evidence records for P0/P1 writes |
| Validator gates | Pass (contract) | `WF-MAN-*` fatal rules; host implements |
| Registry loader | Pass (scaffold) | Throws on validator failure/duplicate bindings; read-only maps + deep-frozen descriptors |
| API closure / skeleton / proof | Pass | Standard closure, scaffold, and second-scenario proof defined |

## Must-not-regress
Reject changes that introduce:
- base runtime loading, deployment, or DI ownership
- scenario-specific shared chat/mobile/forum/RAG/notification/public-link/external/worker-dispatch APIs
- shared consumers subscribing to scenario internal events
- `workflow.run.completed` / `workflow.run.failed` as shared events
- status fields, presenter output, raw bodies, vectors, object keys, signed URLs, or provider payloads in standard workflow events
- direct workflow writes to projection/forum/knowledge/search/vector/notification/PPR
- chat step interventions, intervention reminders, or dashboard knowledge-base indexing actions
- workflow ownership of cross-scenario canonical domain objects
- queue payloads carrying executable instructions
- validator/loader importing host DB, queue, provider, or downstream SDKs into contract packages

## Host readiness criteria
Host creates local contract/runtime packages from scaffold (never imports local paths from this repo); validator emits `WorkflowModuleValidationReport`; loader emits immutable `RegisteredWorkflowScenario`; seed journey harness passes; non-education scenario requires zero new shared product APIs.
