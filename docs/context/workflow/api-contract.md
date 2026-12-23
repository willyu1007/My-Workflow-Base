# Workflow API contract

Standard API/adapter shape every concrete workflow must expose (REST examples; mappable to RPC or in-process ports). Product surfaces call standard adapters/APIs only, never private internals.

## Principles
- Scenario-neutral paths; validate `scenario_key` against Postgres canonical state and published contract hash.
- Commands reread canonical Postgres state before writing. Lists may read projections; confirmation/detail reads use API/Postgres.
- Every write carries idempotency, trace, and correlation metadata and returns canonical refs, aggregate versions, action availability, and outbox IDs.
- Scenario-specific payloads sit under `input`, `settings`, or `domain`.
- Canonical domain objects belong to the platform/domain layer; workflows consume them via `CanonicalRef` (`namespace` = canonical owner), resolver calls, snapshots, and context bindings. Authz stays outside the ref.
- Handoffs record requests/receipts only; downstream owners execute public draft, forum, indexing, knowledge, notification, and delivery side effects.
- Internal scenario APIs are contract-declared Web/Admin-only (forbidden to chat, mobile, forum, RAG, notification, public links, external clients).

## API ownership boundary

| API family | Owner | Owns | Allowed callers | Writes | Forbidden |
|---|---|---|---|---|---|
| `Domain registry API` | Platform/domain layer | Canonical domain objects, schemas, relations, lifecycle, snapshots, evidence/outbox | Web domain workbench, Admin, `DomainContextResolver`, controlled import/worker | Domain registry & outbox | Direct workflow DB access; chat/mobile direct mutation |
| `Workflow API / adapter` | Concrete workflow | Scenario, capability, run, step, artifact, approval, action availability, handoff, context binding | Chat workflow control, web run workbench, mobile dashboard, admin, worker runtime | Workflow ledger, refs/snapshots/bindings, workflow outbox | Domain mutation; private body exposure to low-trust surfaces |
| `Web internal scenario API` | Scenario + host Web/API | Heavy editors, import previews, diagnostics, validation, manual-intervention support | Web domain/run workbenches, admin | Via Domain registry API / Workflow API (contract-declared) | Chat/mobile/forum/RAG/notification callers; bypassing evidence/authz/idempotency/outbox |
| `Chat API` | Chat/product layer | Chat context, recommendations, start requirements, dashboard summaries, citation checks | Chat UI, controlled agent runtime | Via `ChatWorkflowAdapter` / Workflow API only (start reqs, strong-confirmed approve/reject/confirm) | Step interventions, intervention reminders, direct domain mutation or indexing |
| `Mobile dashboard API` | Product/workflow presenter | Dashboard cards, safe previews, action availability | Mobile app | Display projection + canonical reread before Workflow API commands | Projection mutation, direct indexing, L3/L4 private reads |
| `Handoff API` | Handoff ledger + downstream owner | Handoff request/receipt records | Workflow, downstream owner, admin replay | Workflow records request/receipt; downstream rereads/gates/executes | Private body in handoff payload; workflow performing downstream side effects |

## Minimal standard API closure

| API group | Required routes or adapter methods | Primary callers | Writes | Forbidden |
|---|---|---|---|---|
| Discovery | `GET /api/workflow/scenarios`, `GET /api/workflow/scenarios/{scenario_key}`, `GET /api/workflow/capabilities`, `GET /api/workflow/capabilities/{capability_key}` | Chat, web, mobile, admin | None (except admin settings) | Scenario-specific discovery APIs |
| Start requirements | `GET /api/workflow/start-requirements`, `ChatWorkflowAdapter.recommend`, `submit_start_requirements` | Chat workflow control, web domain/run workbenches | Optional declared draft/preview only | In-run step intervention; direct domain mutation |
| Run lifecycle | `POST /api/workflow/runs`, `GET /api/workflow/runs/{run_id}`, `GET /api/workflow/runs/{run_id}/timeline` | Chat, web run workbench, mobile, admin, worker runtime | Start run; read canonical state | Queue payload as source of truth |
| Command action | `POST /api/workflow/actions`, `ChatWorkflowAdapter.confirm_action` | Chat (strong confirm), web run workbench, mobile, admin | Approve, reject, retry, cancel, suppress, confirm, declared handoff | Writes without expected version & idempotency |
| Artifact preview | `GET /api/workflow/runs/{run_id}/artifacts`, `GET /api/workflow/artifacts/{artifact_id}/preview` | Chat citation, web, mobile, admin | None | L3/L4 private body to low-trust surfaces |
| Handoff | `POST /api/workflow/handoffs`, `POST /api/internal/workflow/handoffs/{handoff_id}/receipts` | Web, mobile, downstream owners, admin replay | Request handoff; record receipt refs | Direct writes to forum/knowledge/vector/notification |
| Dashboard | `GET /api/workflow/dashboard/cards`, `GET /api/workflow/dashboard/runs/{run_id}`, `ChatWorkflowAdapter.get_dashboard_summary` | Chat dashboard summary, mobile dashboard, web list views | None | Permission/approval/indexing/PBR decisions from projection |
| Chat citation | `ChatWorkflowAdapter.get_citation_package` or equivalent | Chat citation surface | None | Citations from private artifacts or projection-only state |
| Admin governance | `/api/admin/workflow/*` publish, enable, disable, rebuild, evidence | Admin/operator | Govern scenario/capability/version, rebuild, repair | Direct DB/projection/downstream mutation |
| Worker runtime port | `WorkflowRuntimePort` | Worker runtime only | Claim/complete/fail step, artifacts, approvals, standard events | Public/product surface access |

Invariants: standard APIs only for product surfaces; command envelopes with expected version + idempotency for durable writes; canonical Postgres reread before writes; internal APIs are Web/Admin-only and cannot replace closure.

### Start requirement read
`GET /api/workflow/start-requirements?scenario_key=example&capability_key=example_capability&entrypoint_key=authoring&surface=chat_workflow_control`

```ts
type WorkflowStartRequirementsResponse = {
  scenario_key: string; capability_key: string; entrypoint_key: string; workflow_version_id: string;
  requirements: Array<{
    requirement_key: string; schema_version: number; required: boolean; surface: string;
    safe_label: string; safe_help?: string; current_value_ref?: CanonicalRef; unavailable_reason?: string;
  }>;
  allowed_context_ref_types: Array<{
    namespace: string; object_type: string; resolver_key: string;
    owner_scope: "workspace" | "organization" | "platform" | "external";
  }>;
  action_availability: WorkflowActionAvailability[];
};
```

### Worker runtime port

```ts
export type WorkflowStepLease = {
  run_id: string; step_id: string; step_key: string; claim_token: string;
  aggregate_version: number; expires_at: string;
};
export type WorkflowArtifactDraft = {
  artifact_type: string; exposure_level: "L0" | "L1" | "L2" | "L3" | "L4";
  source_refs: CanonicalRef[]; storage_ref?: CanonicalRef; safe_title?: string; safe_summary?: string;
};
export type ContextBindingDraft = {
  target_ref: CanonicalRef; context_refs: CanonicalRef[]; snapshot_refs: CanonicalRef[];
  expected_versions?: Record<string, number>;
};
export type OutboxEventDraft = {
  event_type: string; aggregate_type: string; aggregate_id: string;
  aggregate_version: number; payload: WorkflowSignalPayload;
};
export type WorkflowStepResult = {
  run_id: string; step_id: string;
  status: "completed" | "failed" | "retry_requested" | "manual_review_required";
  aggregate_version: number; output_refs: CanonicalRef[];
};
export type WorkflowCompleteStepMaterializationInputV1 = {
  completion_contract_version: 1; run_id: string; step_id: string; expected_version: number;
  claim_token: string; status?: "completed" | "retry_requested" | "manual_review_required";
  output_refs: CanonicalRef[]; artifact_drafts?: WorkflowArtifactDraft[];
  context_bindings?: ContextBindingDraft[]; handoff_drafts?: WorkflowHandoffDraft[];
  event_drafts?: OutboxEventDraft[]; meta: WorkflowCommandMeta;
};
export type WorkflowStepMaterializationResultV1 = WorkflowStepResult & {
  completion_contract_version: 1; materialized_handoffs: MaterializedHandoff[];
};
export type WorkflowRuntimePort = {
  claim_step(input: {
    run_id: string; step_id: string; expected_version: number; worker_id: string; meta: WorkflowCommandMeta;
  }): Promise<WorkflowStepLease>;
  complete_step(
    input: WorkflowCompleteStepMaterializationInputV1,
  ): Promise<WorkflowCommandResponse<WorkflowStepMaterializationResultV1>>;
  fail_step(input: {
    run_id: string; step_id: string; expected_version: number;
    reason_code: string; retryable: boolean; meta: WorkflowCommandMeta;
  }): Promise<WorkflowCommandResponse<WorkflowStepResult>>;
};
```

No executable instructions in queue payloads; resolve handlers from validated registry via canonical identity and contract hash. Completion is claim-bound (v1 input only, always returns `materialized_handoffs`). `claim_token` is transient — never persisted, hashed, logged, emitted, or returned.

## Standard headers

| Header | Required | Purpose |
|---|---:|---|
| `Authorization` | yes | User/session auth. |
| `X-Workspace-Id` | yes | Active workspace/tenant. |
| `X-Actor-Id` | yes (authenticated commands) | Human, agent, system, or workflow actor. |
| `X-Idempotency-Key` | yes (writes) | Deduplicate retries. |
| `X-Correlation-Id` | yes (writes) | Link action to downstream events. |
| `X-Trace-Id` | recommended | Distributed tracing. |
| `X-Client-Surface` | recommended | Client surface enum (`WorkflowCommandMeta.client_surface`). |

## Standard envelopes

```ts
export type WorkflowCommandMeta = {
  workspace_id: string; actor_id?: string; idempotency_key: string; correlation_id: string; trace_id?: string;
  client_surface:
    | "chat_workflow_control" | "chat_dashboard_summary" | "chat_citation"
    | "web_domain_workbench" | "web_run_workbench" | "mobile_dashboard"
    | "forum_publication" | "rag_knowledge" | "notification_push"
    | "admin_operator" | "worker_runtime" | "api";
};
export type ScenarioRecord = {
  scenario_id: string; scenario_key: string; display_name: string;
  status: "draft" | "active" | "disabled" | "archived"; owner_team: string;
  launch_phase: "dev" | "pilot" | "ga" | "disabled"; allowed_user_classes: string[];
  current_manifest_version: number; current_manifest_hash: string;
  policy_version: number; aggregate_version: number; metadata?: Record<string, unknown>;
  created_at: string; updated_at: string; published_at?: string; archived_at?: string;
};
export type WorkflowCommandResponse<T> = {
  ok: true; data: T; canonical_refs: CanonicalRef[];
  aggregate_versions: Record<string, number>;
  action_availability: WorkflowActionAvailability[]; outbox_event_ids: string[];
};
export type CanonicalRef = {
  schema_version: 1; namespace: string; object_type: string; object_id: string; version?: number;
};
export type ResolvedDomainContext = {
  ref: CanonicalRef; resolved_version: number; snapshot_id: string;
  snapshot_schema_version: number; safe_payload: unknown;
};
export type WorkflowActionAvailability = {
  action: string; available: boolean; reason_code: string;
  target_type: string; target_id: string; expected_version?: number;
};
export type WorkflowDashboardCard = {
  run_id: string; scenario_key: string; capability_key: string; entrypoint_key: string;
  title: string; status: string; progress_percent: number; current_step_label?: string;
  requires_attention: boolean; attention_reason?: string;
  action_availability: WorkflowActionAvailability[];
  artifact_summaries: Array<{
    artifact_id: string; artifact_type: string; exposure_level: "L0" | "L1" | "L2";
    safe_title?: string; safe_summary?: string;
  }>;
  aggregate_version: number; updated_at: string;
};
```

### Surface adapter contract

```ts
type ChatWorkflowAdapter = {
  recommend(input: ChatRecommendInput): Promise<ChatWorkflowRecommendation[]>;
  submit_start_requirements(input: ChatStartRequirementsInput): Promise<WorkflowRunPreview>;
  start_run(input: ChatStartRunInput): Promise<WorkflowRunRef>;
  confirm_action(input: StrongConfirmActionInput): Promise<WorkflowActionResult>;
  get_dashboard_summary(input: ChatDashboardSummaryInput): Promise<ChatDashboardSummary>;
  get_citation_package(input: CitationInput): Promise<WorkflowCitationPackage>;
};
```

Chat must not call step handlers, repositories, internal Web/Admin APIs, or this template repo.

### Conflict exposure contract

```ts
type ConflictType =
  | "version_mismatch" | "schema_incompatible" | "permission_revoked" | "lifecycle_invalid"
  | "relation_changed" | "snapshot_missing" | "resolver_unavailable" | "policy_changed";
type ConflictResolutionStatus =
  | "continue_with_snapshot" | "re_resolved_and_rebound" | "waiting_input" | "manual_review_required"
  | "action_denied" | "step_failed_retryable" | "step_failed_final" | "handoff_blocked";
type ChatConflictSummary = {
  conflict_id: string; status: "blocked" | "unavailable" | "needs_review";
  severity: "info" | "warning" | "blocking";
  safe_title: string; safe_message: string; reason_code: string; target_link?: string;
};
type ResolutionAction =
  | "confirm_continue_snapshot" | "reselect_context" | "refresh_context" | "edit_domain_object"
  | "rerun_step" | "cancel_run" | "suppress_artifact" | "admin_repair";
type ConflictResolutionView = {
  conflict_id: string; type: ConflictType; status: ConflictResolutionStatus;
  severity: "info" | "warning" | "blocking";
  target_type: "run" | "step" | "artifact" | "approval" | "handoff" | "context";
  target_id: string; safe_title: string; safe_message: string; reason_code: string;
  resolution_surface: "web_run_workbench" | "web_domain_workbench" | "admin_operator" | "none";
  target_link?: string; allowed_resolution_actions: ResolutionAction[];
  context_ref?: CanonicalRef; expected_version?: number; actual_version?: number;
  affected_bindings?: Array<{ binding_id: string; target_type: string; target_id: string; snapshot_id: string }>;
};
type EvidenceRecord = {
  evidence_id: string; event_type: string; actor_id?: string; workspace_id: string;
  target_type: string; target_id: string; action: string;
  result: "succeeded" | "failed" | "denied";
  reason_code?: string; before_version?: number; after_version?: number;
  resolver_key?: string; policy_version?: number;
  correlation_id: string; trace_id?: string; created_at: string;
};
```

Exposure by trust level: Chat receives `ChatConflictSummary` only (summarize/block/link; no `context_ref`, versions, resolver errors, resolution actions, raw payloads, or evidence details). Web workbenches receive `ConflictResolutionView`. Admin receives `ConflictResolutionView` + evidence refs (raw evidence via allowlisted Admin/API reads only).

### Resolution action ownership

| Resolution action | Owner surface | Purpose | Chat |
|---|---|---|---:|
| `confirm_continue_snapshot` | `web_run_workbench` | Continue with existing snapshot. | no |
| `reselect_context` | `web_domain_workbench` / `web_run_workbench` | Select replacement context ref. | no |
| `refresh_context` | `web_run_workbench` | Rerun resolver and bind new snapshot. | no |
| `edit_domain_object` | `web_domain_workbench` | Mutate domain object via Domain registry API. | no |
| `rerun_step` | `web_run_workbench` / `admin_operator` | Re-execute step with expected versions. | no |
| `cancel_run` | `web_run_workbench` (mobile: light command) | Cancel run after strong confirmation. | no by default |
| `suppress_artifact` | `web_run_workbench` / `admin_operator` | Suppress or withdraw artifact. | no |
| `admin_repair` | `admin_operator` | Repair system drift (missing snapshots, resolver migration). | no |

Required fields: `target_type`, `target_id`, `conflict_id`, `expected_version`, `reason_code`, `actor_id`, `workspace_id`, `idempotency_key`, `correlation_id`, `client_surface`. Workers must not silently pick a resolution action; `admin_repair` writes a separate evidence record.

### Minimal evidence log

Append-only Postgres record (not an audit product, UI timeline, or outbox replacement):
- Required for: high-risk/irreversible commands (delete, withdraw, suppress, publish, permission/sharing-consent change, admin repair); approve/reject/confirm; conflict resolution actions & denied attempts; handoff request/receipt transitions; multi-workflow domain context mutations/rebindings.
- Not required for: ordinary reads, UI clicks, projection refreshes, presenter renders, worker heartbeats.
- Stores IDs, versions, reason codes, policy/resolver IDs, and trace metadata only (no private bodies, prompts/provider payloads, object keys, vectors, secrets, or full snapshots).
- Separate from outbox: evidence = authoritative action/reason; outbox = reliable downstream signal. Never substitute one for the other.

### Downstream signal payload

```ts
type DownstreamSignalPayload = {
  body: "no_body"; pii: "no_pii"; signal_version: 1;
  source_refs?: CanonicalRef[]; target_type?: string; target_id?: string;
  expected_versions?: Record<string, number>;
  handoff_id?: string;
  handoff_type?: "public_draft" | "indexing" | "notification" | "external_delivery" | string;
  requested_purpose?: string; reason_code?: string;
  invalidation_reason?: "deleted" | "withdrawn" | "hidden" | "visibility_changed" | string;
  consumer?: "projection" | "public_draft_forum" | "rag_knowledge" | "notification_push" | "search" | "vector_embedding" | "ppr_recommendation" | "admin_replay" | string;
};
```

Allowed hints: source refs/expected versions, target type/id, handoff type/id/purpose, invalidation reason, consumer/purpose hints.
Forbidden: raw workflow input, artifact/feedback/protected-subject/public-draft bodies, prompts, tool calls, provider payloads, model internals, memory text, object keys, signed URLs, tokens, secrets, vectors/embeddings, PBR internals, billing details, full snapshots. Downstream rereads canonical owner APIs for anything further.

### Event registry & standard payload schema

Three layers:
1. Platform events (`content.*`, `public_draft.*`, `publication.request.*`, `forum.*`, `knowledge.*`, `notification.*`, `personalization.*`, `projection.invalidate.requested`, evidence/audit).
2. Standard workflow events (only workflow events shared consumers may depend on):
   `workflow.run.created`, `workflow.run.updated` (terminal state lives in canonical `run.status`; no `workflow.run.completed` or `workflow.run.failed`),
   `workflow.step.started`, `workflow.step.completed`, `workflow.step.failed`, `workflow.step.retry_requested`, `workflow.step.manual_review_required`,
   `workflow.approval.requested`, `workflow.approval.resolved`,
   `workflow.artifact.created`, `workflow.artifact.updated`, `workflow.artifact.deleted`, `workflow.artifact.expired`,
   `workflow.handoff.requested`, `workflow.handoff.receipt_recorded`, `workflow.handoff.invalidated`,
   `workflow.context.bound`, `workflow.context.rebind_required`, `workflow.context.rebound`,
   `workflow.evidence.recorded`.
3. Scenario internal events (internal only; forbidden to shared consumers).

Producers emit in same transaction as canonical aggregate write using deterministic idempotency keys `{event_type}:{aggregate_id}:{aggregate_version}` (or `:{reason_code}` / `:{handoff_type}` suffix when one version emits multiple same-type events; random UUIDs forbidden). Do not emit platform events directly from workflow code except via owner API or handoff receipt path. Consumers reread canonical state before side effects and remain idempotent. No `run.status`/`step.status`/`approval.status`/`artifact.status` in payloads.

```ts
export type WorkflowSignalPayload = {
  body: "no_body"; pii: "no_pii"; signal_version: 1;
  run_id?: string; step_id?: string; artifact_id?: string; approval_id?: string;
  handoff_id?: string; context_binding_id?: string; evidence_id?: string;
  scenario_key?: string; capability_key?: string; entrypoint_key?: string; workflow_version_id?: string;
  target_type?: string; target_id?: string; source_refs?: CanonicalRef[];
  expected_versions?: Record<string, number>;
  handoff_type?: string; requested_purpose?: string;
  reason_code?: string; invalidation_reason?: string; client_surface?: string;
};
```

| Event | `aggregate_type` | `aggregate_id` | Payload minimum |
|---|---|---|---|
| `workflow.run.created` | `workflow_run` | `run_id` | `scenario_key`, `capability_key`, `entrypoint_key`, `workflow_version_id` |
| `workflow.run.updated` | `workflow_run` | `run_id` | `reason_code?` |
| `workflow.step.started` / `completed` / `failed` / `retry_requested` / `manual_review_required` | `workflow_step` | `step_id` | `run_id`, `step_id`, `reason_code?` |
| `workflow.approval.requested` / `resolved` | `workflow_approval` | `approval_id` | `run_id?`, `approval_id`, `target_type`, `target_id`, `expected_versions?`, `reason_code?` |
| `workflow.artifact.created` / `updated` / `deleted` / `expired` | `workflow_artifact` | `artifact_id` | `run_id?`, `artifact_id`, `source_refs?`, `invalidation_reason?`, `reason_code?` |
| `workflow.handoff.requested` / `receipt_recorded` / `invalidated` | `workflow_handoff` | `handoff_id` | `handoff_id`, `handoff_type`, `source_refs`, `expected_versions`, `requested_purpose`, `reason_code?` |
| `workflow.context.bound` / `rebind_required` / `rebound` | `workflow_context_binding` | `context_binding_id` | `context_binding_id`, `run_id?`, `target_type`, `target_id`, `source_refs`, `expected_versions?`, `reason_code?` |
| `workflow.evidence.recorded` | `workflow_evidence` | `evidence_id` | `evidence_id`, `target_type`, `target_id`, `reason_code?` |

### Error response

```ts
type WorkflowErrorResponse = {
  ok: false;
  error: {
    code: string; message: string; retryable: boolean; reason_code?: string;
    target?: { type: string; id: string }; evidence_hints?: Record<string, unknown>;
  };
};
```

| Code | Meaning |
|---|---|
| `workflow_access_denied` | ACL or PBR denied. |
| `workflow_scenario_not_found` | Scenario unknown, archived, or disabled. |
| `workflow_capability_not_found` | Capability unknown or archived. |
| `workflow_capability_disabled` | Capability disabled for workspace/user. |
| `workflow_manifest_mismatch` | Manifest version/hash is not currently published. |
| `workflow_version_not_found` | No active/published version for entrypoint. |
| `workflow_version_conflict` | Expected version differs from canonical state. |
| `workflow_action_unavailable` | Action availability changed or state is stale. |
| `workflow_artifact_not_previewable` | Requested preview level disallowed. |
| `workflow_artifact_not_handoff_eligible` | Handoff type disallowed for artifact/state/purpose. |
| `workflow_handoff_rejected` | Downstream owner rejected handoff. |
| `workflow_internal_api_forbidden` | Internal scenario API forbidden for caller surface. |
| `workflow_input_invalid` | Input schema validation failed. |
| `workflow_rate_limited` | Quota or rate limit denied. |

## Scenario APIs
- `GET /api/workflow/scenarios?surface=chat_workflow_control&status=active` -> `ListScenariosResponse`:
```ts
type ListScenariosResponse = {
  scenarios: Array<{
    scenario_key: string; display_name: string; status: ScenarioRecord["status"];
    launch_phase: ScenarioRecord["launch_phase"]; enabled: boolean;
    unavailable_reason?: string; current_manifest_version: number;
  }>;
};
```
- `GET /api/workflow/scenarios/{scenario_key}` -> canonical record, enabled capabilities, published manifest metadata, allowed user classes, surface availability, safe governance summary (no secrets, handler code, private policies, or internal API internals).
- `POST /api/admin/workflow/scenarios/{scenario_key}/publish-manifest` -> validates manifest/TS contract, registry bindings, internal API allowlist, handoffs, capabilities, and deterministic tests before updating `Scenario`:
```json
{ "manifest_version": 3, "manifest_hash": "sha256:...", "dry_run": false, "change_summary": "..." }
```

## Capability APIs
- `GET /api/workflow/capabilities?scenario_key=example&surface=chat_workflow_control` -> `ListCapabilitiesResponse`:
```ts
type ListCapabilitiesResponse = {
  capabilities: Array<{
    scenario_key: string; capability_key: string; label: string; description?: string; enabled: boolean;
    entrypoints: Array<{
      entrypoint_key: string; label: string; input_schema_version: number;
      output_schema_version: number; supported_surfaces: string[];
    }>;
    unavailable_reason?: string;
  }>;
};
```
- `GET /api/workflow/capabilities/{capability_key}?scenario_key=example` -> current version, entrypoints, input schema summary, output/artifact policy, safe surface mappings.
- `POST /api/workflow/capabilities/{capability_key}/settings` (admin or policy-authorized only):
```json
{ "scenario_key": "example", "enabled": true, "settings": { "default_mode": "standard" } }
```

## Run APIs
- `POST /api/workflow/runs`:
```json
{
  "scenario_key": "example", "capability_key": "example_capability", "entrypoint_key": "authoring",
  "expected_workflow_version": 1, "input_schema_version": 1,
  "input": {
    "context_refs": [{ "schema_version": 1, "namespace": "example", "object_type": "example_context_object", "object_id": "ctx_123", "version": 4 }],
    "title": "Example run"
  },
  "client_surface": "chat_workflow_control"
}
```
```ts
type StartRunResponse = {
  run: WorkflowRunRef; dashboard_card?: WorkflowDashboardCard; next_actions: WorkflowActionAvailability[];
};
type WorkflowRunRef = {
  run_id: string; scenario_key: string; capability_key: string; entrypoint_key: string;
  workflow_version_id: string;
  status: "queued" | "running" | "waiting_approval" | "completed" | "failed" | "cancelled";
  aggregate_version: number;
};
```
- `GET /api/workflow/runs/{run_id}` -> strong read (confirmation, web workbench, deep link): run, steps, artifacts, approvals, action availability, context refs/snapshots/bindings.
- `GET /api/workflow/runs/{run_id}/timeline` -> display-safe timeline (mobile/web/chat dashboard).

## Action API
- `POST /api/workflow/actions` (shared actions in `surface-contract.md`; scenario actions declared in manifest):
```json
{
  "action": "approve", "target_type": "workflow_approval", "target_id": "approval_123",
  "expected_version": 3, "reason_code": "user_confirmed", "reason_text": "Looks good",
  "client_surface": "mobile_dashboard"
}
```
```ts
type ExecuteActionResponse = {
  target: CanonicalRef; run?: WorkflowRunRef;
  affected_refs: CanonicalRef[]; action_availability: WorkflowActionAvailability[];
};
```

## Artifact APIs
- `GET /api/workflow/runs/{run_id}/artifacts` -> IDs, types, status, exposure level, handoff eligibility by type, safe summary only.
- `GET /api/workflow/artifacts/{artifact_id}/preview?level=L2` -> server may downgrade level; L3 requires strong read + authz.
```ts
type WorkflowArtifactPreview = {
  artifact_id: string; run_id: string; artifact_type: string; status: string;
  exposure_level: "L0" | "L1" | "L2" | "L3" | "L4";
  safe_title?: string; safe_summary?: string; safe_preview?: string;
  unavailable_reason?: string; handoff_availability: Record<string, boolean>; aggregate_version: number;
};
```

## Handoff APIs
- `POST /api/workflow/handoffs` -> returns canonical source/downstream refs only; downstream rereads and owns gates/side effects/receipts.
```json
{
  "handoff_type": "public_draft",
  "source_refs": [
    { "kind": "workflow_artifact", "id": "artifact_123", "version": 4 },
    { "kind": "workflow_run", "id": "run_123", "version": 8 }
  ],
  "requested_purpose": "forum_publication",
  "client_surface": "mobile_dashboard",
  "expected_versions": { "workflow_artifact:artifact_123": 4, "workflow_run:run_123": 8 },
  "metadata": { "reason_code": "user_requested_public_draft" }
}
```
```ts
type WorkflowHandoffResponse = {
  handoff: {
    handoff_id: string; handoff_type: string;
    status: "requested" | "accepted" | "rejected" | "duplicate";
    source_refs: CanonicalRef[]; downstream_owner?: string; downstream_refs: CanonicalRef[];
    reason_code?: string; safe_message?: string; aggregate_version: number;
  };
  run?: WorkflowRunRef; action_availability: WorkflowActionAvailability[];
};
```
- `POST /api/internal/workflow/handoffs/{handoff_id}/receipts` -> downstream owners only; records `accepted`/`rejected`/`duplicate`/`completed`/`failed` with downstream refs and safe reason codes (no private bodies).
- Notification handoff uses `handoff_type=notification` (workflow owns no device tokens, push rendering, retry, or read state; IDs/safe labels/reason codes/timestamps/refs only).

## Dashboard & Chat APIs
- `GET /api/workflow/dashboard/cards?status=attention&limit=30` -> display projection only; never for authz, approval, public draft, or indexing decisions (no direct knowledge-base indexing action).
- `GET /api/workflow/dashboard/runs/{run_id}` -> display-safe detail + action hints; confirmation must reread `/api/workflow/runs/{run_id}` or send `expected_version`.
- `POST /api/workflow/chat/control` (`{ thread_id, message_id, purpose, max_results }`) -> recommendations & required params only; never starts a run without strong-confirmed command + idempotency + expected version.
- `GET /api/workflow/chat/dashboard-summary` -> display-only counts/statuses/safe labels/target links (no private bodies, intervention reminders, or durable writes).

## Admin APIs

Mutating endpoints append evidence records; no raw private bodies by default.
```http
GET /api/admin/workflow/scenarios
POST /api/admin/workflow/scenarios/{scenario_key}/publish-manifest
POST /api/admin/workflow/scenarios/{scenario_key}/enable
POST /api/admin/workflow/scenarios/{scenario_key}/disable
GET /api/admin/workflow/capabilities
POST /api/admin/workflow/capabilities/{capability_key}/publish-version
POST /api/admin/workflow/capabilities/{capability_key}/deprecate-version
POST /api/admin/workflow/capabilities/{capability_key}/enable
POST /api/admin/workflow/capabilities/{capability_key}/disable
GET /api/admin/workflow/runs/{run_id}/evidence
POST /api/admin/workflow/rebuilds/dry-run
POST /api/admin/workflow/rebuilds/apply
```

## Internal scenario API boundary

Host-only Web/Admin routes (`GET|POST /api/internal/scenarios/{scenario_key}/...`), excluded from shared product contract. Must be declared in manifest; fact writes go through canonical ledger + outbox/formal events:
```yaml
internal_api:
  routes:
    - method: POST
      path: /api/internal/scenarios/example/import-preview
      owner_surface: web_domain_workbench
      command_class: scenario_internal
      writes_workflow_facts: false
```

## Required call sequences

- **Chat-triggered run**: chat message -> `POST /api/workflow/chat/control` -> select capability -> strong interaction collects params -> `POST /api/workflow/runs` -> summary to chat -> outbox updates dashboard/notifications.
- **Mobile approval**: dashboard card -> open approval -> `GET /api/workflow/runs/{run_id}` -> `POST /api/workflow/actions` (`expected_version`) -> reread canonical -> write approval/run/artifact + outbox -> eventual projection update.
- **Public draft handoff**: artifact preview L2 -> `POST /api/workflow/handoffs` (`public_draft`) -> downstream rereads refs -> privacy/PBR/redaction/risk checks -> user confirms draft -> downstream records receipt -> forum publication flow.
- **Indexing handoff**: eligible artifact -> consent + eligibility policy check -> `POST /api/workflow/handoffs` (`indexing`) -> indexing owner rereads refs -> lifecycle/PBR/privacy/provenance checks -> records receipt -> available via RAG/knowledge API only.
- **Worker step execution**: ids-only queue message -> claim step in Postgres -> load handler -> strong-read inputs via repositories -> external calls outside DB txn -> reread status/version -> write step/artifact/evidence/outbox.
