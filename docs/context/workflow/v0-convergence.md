# Workflow v0 convergence

Base template and contract source (not a deployed runtime). Concrete implementations adopt these contracts and expose standard surface adapters.

## Decisions

### 1. Scenario is canonical state
Minimum fields: `scenario_id`, `scenario_key`, `display_name`, `status` (`draft|active|disabled|archived`), `owner_team`, `launch_phase` (`pilot` is not a lifecycle status), `allowed_user_classes`, `current_manifest_version`, `current_manifest_hash`, `policy_version`, `aggregate_version`, `metadata_json`, `created_at`, `updated_at`, `published_at`, `archived_at`. Runtime APIs reject unknown, disabled, or contract-mismatched scenarios.

### 2. Internal APIs are Web/Admin-only
Namespace under `/api/internal/scenarios/{scenario_key}/...` (or equivalent host-only group), declare every route in the manifest, enforce canonical authz/evidence/idempotency/outbox, never expose to chat/mobile/forum/RAG/notification/public-link/external clients, and never redefine workflow run/step/approval/artifact/handoff identity. Shared surfaces consume `/api/workflow/*` or standard adapters.

### 3. One canonical contract artifact + TS registries
Designate exactly one canonical contract (YAML manifest OR equivalent TS constant — never independently maintained duplicates). Host loads contract + `handlerRegistry`, `actionRegistry`, `presenters`, `policies`, `repositories`. Validation fails on unbound contract keys, undeclared TS bindings, or capability/hash mismatch.

### 4. Handoff contract only
Base defines request/receipt shape by canonical refs only (source refs, expected versions, handoff type, requested purpose, client surface, actor/workspace/trace/correlation/idempotency metadata). Downstream owners own reread, permission/PBR, redaction, privacy, safety, delivery, indexing, publication, deletion, rollback, and receipts.

### 5. Platform-owned canonical domain registry
Workflow consumes cross-scenario domain objects only through:
- `CanonicalRef` (sole workflow-facing ref; `namespace` = canonical owner; carries no consumer/authz context)
- `CanonicalRefResolver` (host resolver + policy gate)
- `ContextSnapshot` (frozen safe view)
- `ContextBinding` (ledger dependency record)

### 6. Minimal evidence log (separate from outbox)
Postgres append-only records for: irreversible/public-impacting commands (delete, withdraw, suppress, publish, permission/sharing-consent change, admin repair), workflow state-changing approve/reject/confirm, conflict resolution & denied attempts, handoff request/receipt transitions, multi-workflow domain context mutation/rebinding. Fields: ids, versions, reason codes, policy/resolver keys, actor/workspace ids, trace/correlation metadata. Never store private bodies, prompt/provider payloads, object keys, vectors, secrets, or full before/after snapshots. Not required for reads, clicks, renders, or heartbeats.

### 7. Outbox carries refs-only signals
Outbox is distribution, not content transport. Downstream owners reread canonical state before any side effect. Forbidden payload: private/public-draft bodies, raw artifacts, prompt/provider payloads, memory text, object keys, signed URLs, vectors, permission/PBR internals, billing details, full before/after snapshots. Shared consumers must not require scenario internal events.

### 8. Three-layer event registry
1. **Platform events** (outside workflow): `content.*`, `public_draft.*`, `publication.request.*`, `forum.*`, `knowledge.*`, `notification.*`, `personalization.*`, `projection.invalidate.requested`, evidence/audit events.
2. **Standard workflow events** (shared consumer contract):
   `workflow.run.created`, `workflow.run.updated`, `workflow.step.started`, `workflow.step.completed`, `workflow.step.failed`, `workflow.step.retry_requested`, `workflow.step.manual_review_required`, `workflow.approval.requested`, `workflow.approval.resolved`, `workflow.artifact.created`, `workflow.artifact.updated`, `workflow.artifact.deleted`, `workflow.artifact.expired`, `workflow.handoff.requested`, `workflow.handoff.receipt_recorded`, `workflow.handoff.invalidated`, `workflow.context.bound`, `workflow.context.rebind_required`, `workflow.context.rebound`, `workflow.evidence.recorded`.
   Run terminal states use `workflow.run.updated` + canonical `run.status` (no `workflow.run.completed` / `workflow.run.failed`).
3. **Scenario internal events**: `{scenario_key}.{capability_key}.{aggregate}.{verb}` — forbidden in shared chat/mobile/forum/RAG/notification/search/vector/PPR consumers.

### 9. Standard event payload & idempotency
`WorkflowSignalPayload`: `body="no_body"`, `pii="no_pii"`, `signal_version=1`, aggregate/source refs, expected versions, handoff type/requested purpose, reason/invalidation code, client surface. No canonical status fields or presenter summaries.
Default idempotency key: `{event_type}:{aggregate_id}:{aggregate_version}` (append deterministic suffix like `reason_code`, `handoff_type`, or `target_id` if multiple per version; random UUIDs forbidden).

### 10. Event ownership
| Event family | Producer owner | Shared consumer stance |
|---|---|---|
| Platform events | Platform owner | Trigger via owner APIs or handoff receipts |
| `workflow.run.*` | Workflow ledger command/service | Reread run state |
| `workflow.step.*` | Workflow worker/ledger write path | Reread step state; no direct downstream side effects |
| `workflow.approval.*` | Workflow approval command/service | Reread approval state |
| `workflow.artifact.*` | Workflow artifact repository/service | Indexing/search/vector require handoff + downstream policy |
| `workflow.handoff.*` | Handoff ledger service | Downstream accepts/rejects via receipts |
| `workflow.context.*` | Context binding/resolver owner | Refs + invalidation only |
| `workflow.evidence.recorded` | Evidence log writer | Admin/replay/compliance only |
| Scenario internal events | Scenario module | Forbidden for shared consumers |

### 11. Validator-enforced activation
Fatal checks block pilot/GA (report: rule id, severity, path, owner, remediation): canonical `Scenario` + contract hash/version; complete handler/action/presenter/policy/internal-API/test bindings; Web/Admin-only internal APIs; chat excluded from `step_interventions`; declared handoffs with downstream owner/policy key/receipt; event ownership & refs-only payload; no scenario internal events in shared consumer allowlists; evidence for P0/P1 writes; projection review before projected field changes; deterministic tests + 1 journey harness.

### 12. Host-owned fail-fast registry loading
Register validated modules at boot/deploy; never execute YAML as code. Dispatch key: `(scenario_key, capability_key, entrypoint_key, workflow_version_id, step_key, handler_key, contract_hash)`. Fail fast on missing bindings. Disabled modules allow replay/rollback/migration only (no new runs).

### 13. Standard API closure
Required groups: discovery, start requirements, run lifecycle, action command, artifact preview, handoff request/receipt, dashboard summary, chat citation, admin governance, worker runtime ports. Transport (REST/RPC/in-process) is host choice.

### 14. Non-runtime skeleton
Contract packages export types and pure helpers only; host runtime owns repos, DI, routing, workers, outbox, evidence, handoff, CI/admin; scenario modules own handlers, actions, adapters, presenters, policies, fixtures, journeys; downstream owners own side effects.

### 15. Readiness & drift gates
- Proven by a non-education second scenario without adding shared product-surface APIs: see `scenario-readiness-proof.md`.
- Semantic drift checks must pass: see `v0-readiness-checklist.md`.

## Module acceptance bar
1. Canonical `Scenario` record exists and is enabled for target workspace/user class.
2. Single YAML manifest or TS contract validates with published hash.
3. TS registries bind every declared handler/action/adapter/presenter/policy key.
4. Internal APIs (if any) are contract-declared and Web/Admin-only.
5. Runs/steps/approvals/artifacts/actions/context bindings/handoffs use shared workflow identities.
6. Canonical domain context resolves only through host `DomainContextResolver`.
7. Handoff requests carry refs and metadata only (no private bodies).
8. Deterministic journey harness proves `start -> step -> artifact -> surface -> handoff receipt`.
