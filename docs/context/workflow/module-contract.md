# Workflow module contract

Status: mixed (implemented vs target labelled explicitly). Convention: `../ecosystem/contract-status.md`.
Modules are controlled product modules (not user code or marketplace plugins); the base repo never loads or executes them.

## Implemented module shape

```ts
export type WorkflowScenarioModule = {
  manifest: ScenarioManifest;
  handlers: WorkflowHandlerRegistry;
  actions: WorkflowActionRegistry;
  adapters: WorkflowSurfaceAdapters & {
    chat_workflow_control: ChatWorkflowAdapter;
    worker_runtime: WorkflowRuntimePort;
  };
  presenters: WorkflowPresenters;
  policies: WorkflowPolicies;
  trusted_invocation_handlers: WorkflowTrustedInvocationHandlerRegistry;
  internal_api_handlers: WorkflowInternalApiRegistry;
};
export type WorkflowHandlerRegistry = Record<string, WorkflowStepHandler>;
export type WorkflowActionRegistry = Record<string, WorkflowActionHandler>;
export type WorkflowPresenterRegistry = Record<string, unknown>;
export type WorkflowTrustedInvocationHandlerRegistry = Record<string, WorkflowTrustedInvocationHandler>;
export type WorkflowInternalApiRegistry = Record<string, unknown>;
```

Boot registration: `registerWorkflowScenario(exampleScenarioModule);`.
- YAML (default) or equivalent TS constant declares keys; TS registries provide executable bindings. Never dynamically execute YAML.
- Manifest and registries must match 1:1 for every handler, action, adapter, presenter, policy, trusted invocation, and internal route key.

## Scenario manifest

```ts
export type ScenarioManifest = {
  manifest_version: number;
  scenario_key: string;
  scenario_record: ScenarioRecordBinding;
  owner: string;
  launch_phase: "dev" | "pilot" | "ga" | "disabled";
  allowed_user_classes: string[];
  capabilities: CapabilityManifest[];
  scenario_data: ScenarioDataManifest;
  artifact_policy: ArtifactPolicyManifest;
  action_availability: ActionPolicyManifest;
  surface_mapping: SurfaceMappingManifest;
  internal_api?: InternalApiManifest;
  handoffs: HandoffManifest[];
  event_registry: EventRegistryManifest;
  governance: GovernanceManifest;
};
export type ScenarioRecordBinding = {
  required_status: "draft" | "active" | "disabled" | "archived";
  display_name: string;
  owner_team: string;
  policy_version: number;
};
export type CapabilityManifest = {
  capability_key: string;
  label: string;
  description?: string;
  enablement_policy: "requires_workspace_activation" | "disabled";
  entrypoints: WorkflowEntrypointManifest[];
};
export type WorkflowEntrypointManifest = {
  entrypoint_key: string;
  label: string;
  workflow_version: number;
  input_schema_version: number;
  output_schema_version: number;
  allowed_step_types: WorkflowStepType[];
  steps: WorkflowStepManifest[];
};
export type WorkflowStepManifest = {
  step_key: string;
  step_type: WorkflowStepType;
  order: number;
  handler_key: string;
  retry_policy: "none" | "bounded_exponential" | "manual_only";
  timeout_ms?: number;
};
export type WorkflowStepType =
  | "domain_action" | "llm_generate" | "ocr_extract" | "structured_transform"
  | "evaluate" | "artifact_write" | "approval_gate" | "emit_event";
export type CanonicalRef = {
  schema_version: 1;
  namespace: string;
  object_type: string;
  object_id: string;
  version?: number;
};
export type CanonicalRefResolver = {
  resolve(input: {
    refs: CanonicalRef[];
    purpose: "workflow_start" | "step_execution" | "artifact_generation" | "handoff";
    actor_id?: string;
    workspace_id: string;
    expected_versions?: Record<string, number>;
  }): Promise<Array<{
    ref: CanonicalRef;
    resolved_version: number;
    snapshot_id: string;
    snapshot_schema_version: number;
    safe_payload: unknown;
  }>>;
};
export type ScenarioDataManifest = {
  context_ref_types: Array<{
    namespace: string;
    object_type: string;
    resolver_key: string;
    owner_scope: "workspace" | "organization" | "platform" | "external";
    canonical_required: boolean;
    scenario_local_allowed: boolean;
    snapshot_required: boolean;
  }>;
  run_start_requirements: Array<{
    requirement_key: string;
    schema_version: number;
    entrypoints: string[];
    surfaces: Array<"chat_workflow_control" | "web_domain_workbench" | "web_run_workbench">;
    required: boolean;
  }>;
  step_interventions: Array<{
    intervention_type: string;
    schema_version: number;
    step_keys: string[];
    surface: "web_run_workbench";
    handler_key: string;
  }>;
};
export type ArtifactPolicyManifest = {
  artifact_types: string[];
  exposure_levels: Record<"L0" | "L1" | "L2" | "L3" | "L4", string[]>;
  handoff_eligible: Record<string, string[]>;
};
export type ActionPolicyManifest = {
  shared_actions: string[];
  scenario_actions: string[];
  expected_version_required: boolean;
};
export type SurfaceMappingManifest = {
  chat_workflow_control?: Record<string, unknown>;
  chat_dashboard_summary?: Record<string, unknown>;
  chat_citation?: Record<string, unknown>;
  web_domain_workbench?: Record<string, unknown>;
  web_run_workbench?: Record<string, unknown>;
  mobile_dashboard?: Record<string, unknown>;
  forum_publication?: Record<string, unknown>;
  rag_knowledge?: Record<string, unknown>;
  notification_push?: Record<string, unknown>;
  admin_operator?: Record<string, unknown>;
};
export type GovernanceManifest = {
  admin_actions: string[];
  rollback: string;
  projection_review_required: boolean;
  evidence_records: string[];
  outbox_events: string[];
};
export type EventRegistryManifest = {
  standard_workflow_events: string[];
  scenario_internal_events: string[];
  event_payload_policy: {
    signal_version: 1;
    body: "no_body";
    pii: "no_pii";
    status_in_payload: false;
    presenter_output_in_payload: false;
    idempotency_key: "{event_type}:{aggregate_id}:{aggregate_version}";
  };
  producers: Record<string, {
    owner:
      | "workflow_ledger" | "approval_service" | "artifact_service" | "handoff_ledger"
      | "context_binding_owner" | "evidence_writer" | "platform_owner" | "scenario_module";
    write_boundary: "same_transaction" | "owner_api" | "handoff_receipt" | "scenario_internal";
  }>;
  consumers: Record<string, { allowed_events: string[]; forbidden_events: string[] }>;
};
export type InternalApiManifest = {
  routes: Array<{
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    owner_surface: "web_domain_workbench" | "web_run_workbench" | "admin_operator";
    command_class: "scenario_internal" | "workflow_fact_write";
    writes_workflow_facts: boolean;
    handler_key: string;
  }>;
};
export type HandoffManifest = {
  handoff_type: string;
  source_artifact_types: string[];
  requested_purposes: string[];
  downstream_owner: string;
  policy_key: string;
  receipt_required: boolean;
  handoff_key?: string;
  source_context_ref_types?: Array<{ namespace: string; object_type: string }>;
  materialization_mode: "workflow_step_complete_v1";
};
```

Every handoff declares `materialization_mode`; X0-C fatal activation rules also require a stable `handoff_key` and a declared source.

## Scenario canonical record

`Scenario` is a DB object; YAML alone cannot self-activate. Publish flow:
1. Create/update canonical `Scenario` via admin workflow APIs.
2. Validate `scenario.manifest.yaml` (or TS contract) against the module schema.
3. Verify `scenario_key` and `scenario_record` match canonical state.
4. Verify every contract registry key exists in TS and (5) every TS registry key is declared in the contract.
6. Run deterministic contract and journey tests.
7. Compute `contract_hash`.
8. Update `current_manifest_version`, `current_manifest_hash`, `policy_version`, `aggregate_version`.

Runtime rejects disabled scenarios, unknown contract hashes, stale expected versions, and boot-time registry mismatches.

## Target repository boundary

No direct ORM imports in services, controllers, presenters, or handlers.

```ts
export type ScenarioRepositoryFactory = (deps: {
  db: unknown;
  outbox: OutboxAppender;
  clock: Clock;
}) => ScenarioRepositories;
export type ScenarioRepositories = {
  capability: CapabilityRepository;
  runs: WorkflowRunRepository;
  artifacts: WorkflowArtifactRepository;
  context_resolver: DomainContextResolver;
};
```

## Step handler contract

```ts
export type WorkflowStepHandler = (
  input: WorkflowStepHandlerInput,
  deps: WorkflowStepHandlerDeps,
) => Promise<WorkflowStepHandlerResult>;
export type WorkflowStepHandlerInput = {
  workspace_id: string;
  actor_id?: string;
  scenario_key: string;
  capability_key: string;
  entrypoint_key: string;
  workflow_version_id: string;
  workflow_version: number;
  run_id: string;
  run_version: number;
  step_id: string;
  step_key: string;
  step_version: number;
  attempt_no: number;
  claim_token: string;
  input_refs: CanonicalRef[];
  trace_id?: string;
  correlation_id: string;
  causation_id?: string;
};
export type WorkflowStepHandlerDeps = {
  repositories: ScenarioRepositories;
  llm?: LlmGateway;
  ocr?: OcrGateway;
  object_storage?: ObjectStorageGateway;
  clock: Clock;
  logger: SafeLogger;
};
export type WorkflowStepHandlerResult =
  | {
      status: "succeeded";
      output_refs: CanonicalRef[];
      artifacts?: WorkflowArtifactDraft[];
      handoff_drafts?: WorkflowHandoffDraft[];
      outbox_events?: OutboxEventDraft[];
      action_availability?: WorkflowActionAvailability[];
    }
  | {
      status: "waiting_input" | "manual_review_required";
      reason_code: string;
      action_availability: WorkflowActionAvailability[];
    }
  | {
      status: "failed";
      failure_class: "retryable" | "fatal" | "cancelled";
      reason_code: string;
      safe_message?: string;
    };
```

- Queue payloads carry IDs only; strong-read canonical state via repositories.
- Never write projection/search/vector/notification systems directly.
- Never put raw private bodies in logs, metrics, queue payloads, or outbox payloads.
- External provider calls run outside DB transactions.
- Result writes reread current run/step status and expected versions.

## Action handler contract

Shared surfaces call `/api/workflow/actions`; handlers must return updated refs, aggregate versions, action availability, and outbox IDs.

```ts
export type WorkflowActionHandler = (
  input: WorkflowActionInput,
  deps: WorkflowActionDeps,
) => Promise<WorkflowActionResult>;
export type WorkflowActionInput = {
  action:
    | "start_run" | "submit_start_requirements" | "approve" | "reject" | "confirm"
    | "step_intervention" | "retry" | "request_manual_review" | "cancel" | "close"
    | "suppress" | "release" | "create_handoff" | string;
  target_type: string;
  target_id: string;
  expected_version?: number;
  reason_code: string;
  reason_text?: string;
  client_surface: string;
  workspace_id: string;
  actor_id: string;
  idempotency_key: string;
  correlation_id: string;
  trace_id?: string;
};
```

## Internal API handler contract

Optional, Web/Admin-only routes:
- Declare every route in `internal_api.routes` and bind to an `internal_api` registry key.
- Fact-writing routes use expected versions, canonical repositories, evidence logging, and outbox.
- Forbidden for chat, mobile dashboard, forum, RAG, notification, public links, or external clients.
- Must not mint private run, approval, artifact, or handoff identities.

## Trusted invocation handler contract

- `scenario_contracts.trusted_invocation.operations` bind exclusively to `trusted_invocation_handlers` (never step/action/presenter/policy/adapter/`internal_api_handlers`).
- Transport adapter MUST complete service-credential auth, detached signature verification, exact route lookup, clock-window checks, and one-time nonce consumption before building `WorkflowVerifiedScenarioInvocationV1`.
- Host MUST call `dispatchTrustedScenarioInvocation` only with verifier output; dispatcher revalidates closed invocation body, contract hash, manifest operation, ingress, and handler binding, strips auth/verification metadata (signatures, credentials, trust policies, public keys), and passes sanitized `{ invocation, declaration }`.

```ts
export type WorkflowVerifiedScenarioInvocationV1<TInput = unknown> = {
  invocation: ScenarioPrivateInvocationV1<TInput>;
  declaration: ScenarioTrustedInvocationDeclarationV1;
};
export type WorkflowTrustedInvocationHandler = (
  verified: WorkflowVerifiedScenarioInvocationV1,
) => Promise<unknown>;
```

## Presenter contract & surface adapters

`WorkflowRuntimePort` follows `api-contract.md`. `CanonicalRef` is defined in Scenario manifest above.

```ts
import type { WorkflowRuntimePort } from "@workflow/contracts/api";

export type WorkflowPresenters = {
  chat_workflow_control(input: ChatWorkflowControlInput): Promise<WorkflowControlView>;
  chat_dashboard_summary(input: PresenterInput): Promise<WorkflowDashboardSummary>;
  chat_citation(input: CitationInput): Promise<WorkflowCitationPackage>;
  web_domain_workbench(input: PresenterInput): Promise<WorkflowDomainWorkbench>;
  web_run_workbench(input: PresenterInput): Promise<WorkflowRunWorkbench>;
  dashboard_card(input: PresenterInput): Promise<WorkflowDashboardCard>;
  mobile_summary(input: PresenterInput): Promise<WorkflowMobileSummary>;
  admin_summary(input: PresenterInput): Promise<WorkflowAdminSummary>;
};
export type WorkflowActionAvailability = {
  action: string; available: boolean; reason_code: string;
  target_type: string; target_id: string; expected_version?: number;
};
export type WorkflowRunRef = {
  run_id: string; scenario_key: string; capability_key: string; entrypoint_key: string;
  workflow_version_id: string; status: string; aggregate_version: number;
};
export type PresenterInput = { workspace_id: string; actor_id?: string; target_ref: CanonicalRef; client_surface: string };
export type ChatWorkflowControlInput = PresenterInput & { thread_id?: string; message_id?: string };
export type CitationInput = { workspace_id: string; actor_id?: string; source_refs: CanonicalRef[]; purpose: string };
export type ChatRecommendInput = {
  workspace_id: string; actor_id?: string; thread_id: string;
  message_id?: string; purpose: string; max_results?: number;
};
export type ChatWorkflowRecommendation = {
  scenario_key: string; capability_key: string; entrypoint_key: string;
  safe_title: string; safe_summary?: string; start_requirements: WorkflowStartRequirement[];
};
export type WorkflowStartRequirement = {
  requirement_key: string; schema_version: number; required: boolean; safe_label: string; safe_help?: string;
};
export type ChatStartRequirementsInput = {
  workspace_id: string; actor_id?: string; scenario_key: string;
  capability_key: string; entrypoint_key: string; input: Record<string, unknown>;
};
export type WorkflowRunPreview = {
  scenario_key: string; capability_key: string; entrypoint_key: string;
  input_refs: CanonicalRef[]; action_availability: WorkflowActionAvailability[];
};
export type ChatStartRunInput = ChatStartRequirementsInput & {
  idempotency_key: string; correlation_id: string; expected_workflow_version?: number;
};
export type StrongConfirmActionInput = {
  workspace_id: string; actor_id?: string; action: string; target_type: string; target_id: string;
  expected_version: number; idempotency_key: string; correlation_id: string; reason_code: string;
};
export type ChatDashboardSummaryInput = { workspace_id: string; actor_id?: string; limit?: number };
export type WorkflowActionCommand = StrongConfirmActionInput & { client_surface: string; reason_text?: string };
export type WorkflowActionResult = {
  target: CanonicalRef; run?: WorkflowRunRef;
  affected_refs: CanonicalRef[]; action_availability: WorkflowActionAvailability[];
};
export type RunDetailInput = { workspace_id: string; actor_id?: string; run_id: string };
export type ArtifactPreviewInput = {
  workspace_id: string; actor_id?: string; artifact_id: string;
  requested_level: "L0" | "L1" | "L2" | "L3" | "L4";
};
export type WorkflowArtifactPreview = {
  artifact_id: string; run_id: string; artifact_type: string;
  exposure_level: "L0" | "L1" | "L2" | "L3" | "L4";
  safe_title?: string; safe_summary?: string; safe_preview?: string;
  unavailable_reason?: string; aggregate_version: number;
};
export type HandoffRequestInput = {
  workspace_id: string; actor_id?: string; handoff_type: string; source_refs: CanonicalRef[];
  requested_purpose: string; expected_versions?: Record<string, number>;
  idempotency_key: string; correlation_id: string; client_surface: string;
};
export type WorkflowHandoffResult = {
  handoff_id: string; handoff_type: string;
  status: "requested" | "accepted" | "rejected" | "duplicate" | "completed" | "failed";
  source_refs: CanonicalRef[]; downstream_refs: CanonicalRef[];
  reason_code?: string; aggregate_version: number;
};
export type ScenarioHandoffRequestSnapshot = {
  requestId: string; handoffKey: string; requestedPurpose: string;
  sourceContextRefs?: CanonicalRef[]; sourceArtifactRefs?: CanonicalRef[]; expiresAt?: string;
};
export type WorkflowHandoffDraft = {
  draft_key: string; handoff_key: string; requested_purpose: string;
  source_context_refs?: CanonicalRef[]; source_refs?: CanonicalRef[];
  expected_versions?: Record<string, number>; expires_at?: string;
};
export type ScenarioCommandDriverContext = {
  driverRef: CanonicalRef; contractHash: string; capabilityKey: string;
  entrypointKey: string; claimToken: string; expectedStepVersion: number;
};
export type WorkflowHandoffLifecycleStatusV1 = "requested" | "completed" | "stopped" | "failed";
export type MaterializedHandoff = {
  draft_key: string;
  handoff_ref: CanonicalRef & { namespace: "my_chat"; object_type: "workflow_handoff" };
  disposition: "created" | "existing";
};
export type DashboardCardListInput = { workspace_id: string; actor_id?: string; status?: string; limit?: number };
export type RunSummaryInput = { workspace_id: string; actor_id?: string; run_id: string };
export type WorkflowControlView = {
  recommendations: ChatWorkflowRecommendation[]; action_availability: WorkflowActionAvailability[];
};
export type WorkflowDashboardSummary = ChatDashboardSummary;
export type WorkflowCitationPackage = {
  source_refs: CanonicalRef[];
  safe_citations: Array<{ source_ref: CanonicalRef; safe_title: string; trust_label?: string }>;
};
export type WorkflowDomainWorkbench = {
  context_refs: CanonicalRef[]; action_availability: WorkflowActionAvailability[];
};
export type WorkflowRunWorkbench = {
  run: WorkflowRunRef; artifacts: WorkflowArtifactPreview[]; action_availability: WorkflowActionAvailability[];
};
export type WorkflowDashboardCard = {
  run_id: string; scenario_key: string; capability_key: string; entrypoint_key: string;
  title: string; status: string; requires_attention: boolean;
  action_availability: WorkflowActionAvailability[]; aggregate_version: number;
};
export type WorkflowMobileSummary = {
  run: WorkflowRunRef; cards: WorkflowDashboardCard[]; action_availability: WorkflowActionAvailability[];
};
export type WorkflowAdminSummary = {
  scenario_key?: string; capability_key?: string; status: string;
  findings?: WorkflowModuleValidationReport["findings"];
};
export type ModuleValidationInput = { scenario_key: string; activation_target: "dev" | "pilot" | "ga" | "disabled" };
export type PublishVersionInput = {
  scenario_key: string; capability_key?: string; manifest_version: number;
  contract_hash: string; dry_run: boolean; change_summary: string;
};
export type DisableCapabilityInput = { scenario_key: string; capability_key: string; reason_code: string };
export type EvidenceReadInput = { workspace_id: string; actor_id?: string; target_ref: CanonicalRef };
export type WorkflowEvidenceView = { evidence_refs: CanonicalRef[]; safe_summary: string };
export type WorkflowSurfaceAdapters = {
  chat_workflow_control: ChatWorkflowAdapter;
  web_run_workbench: WorkflowRunWorkbenchAdapter;
  mobile_dashboard: WorkflowDashboardAdapter;
  admin_operator: WorkflowAdminAdapter;
  worker_runtime: WorkflowRuntimePort;
};
export type WorkflowRunWorkbenchAdapter = {
  get_run_detail(input: RunDetailInput): Promise<WorkflowRunWorkbench>;
  execute_action(input: WorkflowActionCommand): Promise<WorkflowActionResult>;
  get_artifact_preview(input: ArtifactPreviewInput): Promise<WorkflowArtifactPreview>;
  create_handoff(input: HandoffRequestInput): Promise<WorkflowHandoffResult>;
};
export type WorkflowDashboardAdapter = {
  list_cards(input: DashboardCardListInput): Promise<WorkflowDashboardCard[]>;
  get_run_summary(input: RunSummaryInput): Promise<WorkflowMobileSummary>;
  execute_action(input: WorkflowActionCommand): Promise<WorkflowActionResult>;
};
export type WorkflowAdminAdapter = {
  validate_module(input: ModuleValidationInput): Promise<WorkflowModuleValidationReport>;
  publish_version(input: PublishVersionInput): Promise<WorkflowAdminSummary>;
  disable_capability(input: DisableCapabilityInput): Promise<WorkflowAdminSummary>;
  get_evidence(input: EvidenceReadInput): Promise<WorkflowEvidenceView>;
};
export type ChatWorkflowAdapter = {
  recommend(input: ChatRecommendInput): Promise<ChatWorkflowRecommendation[]>;
  submit_start_requirements(input: ChatStartRequirementsInput): Promise<WorkflowRunPreview>;
  start_run(input: ChatStartRunInput): Promise<WorkflowRunRef>;
  confirm_action(input: StrongConfirmActionInput): Promise<WorkflowActionResult>;
  get_dashboard_summary(input: ChatDashboardSummaryInput): Promise<ChatDashboardSummary>;
  get_citation_package(input: CitationInput): Promise<WorkflowCitationPackage>;
};
export type ChatConflictSummary = {
  conflict_id: string;
  status: "blocked" | "unavailable" | "needs_review";
  severity: "info" | "warning" | "blocking";
  safe_title: string; safe_message: string; reason_code: string; target_link?: string;
};
export type ChatDashboardSummary = {
  counts: { running: number; completed: number; blocked: number; needs_review: number; unavailable: number };
  conflicts: ChatConflictSummary[];
  links: Array<{ label: string; target_link: string }>;
};
export type ResolutionAction =
  | "confirm_continue_snapshot" | "reselect_context" | "refresh_context" | "edit_domain_object"
  | "rerun_step" | "cancel_run" | "suppress_artifact" | "admin_repair";
export type ResolutionActionRequest = {
  action: ResolutionAction;
  target_type: "run" | "step" | "artifact" | "approval" | "handoff" | "context";
  target_id: string; conflict_id: string; expected_version: number; reason_code: string;
  actor_id: string; workspace_id: string; idempotency_key: string; correlation_id: string;
  client_surface: "web_run_workbench" | "web_domain_workbench" | "admin_operator" | "mobile_dashboard";
};
export type EvidenceRecord = {
  evidence_id: string; event_type: string; actor_id?: string; workspace_id: string;
  target_type: string; target_id: string; action: string;
  result: "succeeded" | "failed" | "denied";
  reason_code?: string; before_version?: number; after_version?: number;
  policy_version?: number; resolver_key?: string;
  correlation_id: string; trace_id?: string; created_at: string;
};
```

Invariants:
- vNext types do not replace `HandoffRequestInput` or `WorkflowHandoffResult`; `WorkflowHandoffLifecycleStatusV1` is distinct from legacy status, and `created`/`existing` is materialization disposition only.
- `claimToken` is transient call evidence — forbidden from snapshots, drafts, materialized results, contract hashes, logs, and presenter/output DTOs.
- Chat depends on `ChatWorkflowAdapter` only; conflicts use `ChatConflictSummary` only (no context refs, versions, resolver errors, resolution actions, raw payloads, or evidence details). Chat must not submit `ResolutionActionRequest` (expose `target_link` only).
- Resolution actions are Web/Admin-only (except lightweight commands like `cancel_run` where mobile is allowed).
- Minimal append-only `EvidenceRecord` required for high-risk resolution actions, denied attempts, handoff transitions, and multi-workflow domain context mutations. IDs/versions/reason codes/keys/trace only — no private bodies, prompts, provider payloads, object keys, vectors, secrets, or full snapshots.
- Projection presenters: L0-L2 only. Web workbench / admin exception presenters: L3 only after authz. Always include reason codes for unavailable actions; never expose raw provider payloads, object keys, prompts, vectors, secrets, or tokens.

## Policy contract

```ts
export type WorkflowPolicies = {
  can_start_run(input: PolicyInput): Promise<PolicyDecision>;
  can_preview_artifact(input: ArtifactPolicyInput): Promise<PolicyDecision>;
  can_create_handoff(input: HandoffPolicyInput): Promise<PolicyDecision>;
  can_admin_govern(input: AdminPolicyInput): Promise<PolicyDecision>;
};
export type PolicyDecision = {
  allowed: boolean; reason_code: string; policy: string; evidence_hints?: Record<string, unknown>;
};
export type HandoffPolicyInput = ArtifactPolicyInput & {
  handoff_type: string; requested_purpose: string; source_refs: CanonicalRef[];
};
```

Unknown policy, missing purpose, stale lifecycle, or unsupported surface defaults to deny.

## Event contract

Emit only registered names. Payloads are bodyless, refs-only, no PII, no canonical status fields; consumers reread canonical state.

Three layers:
1. **Platform events**: owned outside workflow (content, public draft, publication, forum, knowledge, notification, personalization, projection invalidation, evidence/audit). Triggered only via owner API or handoff receipt.
2. **Standard workflow events** (sole workflow events shared consumers may depend on):
   `workflow.run.created`, `workflow.run.updated` (terminal state lives in canonical `run.status`; no `workflow.run.completed` or `workflow.run.failed`),
   `workflow.step.started`, `workflow.step.completed`, `workflow.step.failed`, `workflow.step.retry_requested`, `workflow.step.manual_review_required`,
   `workflow.approval.requested`, `workflow.approval.resolved`,
   `workflow.artifact.created`, `workflow.artifact.updated`, `workflow.artifact.deleted`, `workflow.artifact.expired`,
   `workflow.handoff.requested`, `workflow.handoff.receipt_recorded`, `workflow.handoff.invalidated`,
   `workflow.context.bound`, `workflow.context.rebind_required`, `workflow.context.rebound`,
   `workflow.evidence.recorded`.
3. **Scenario internal events**: `{scenario_key}.{capability_key}.{aggregate}.{verb}` (e.g. `example.authoring.artifact.generated`). Forbidden for shared chat, mobile, forum, RAG, notification, PPR, and search consumers.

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

| Event family | Aggregate | Producer owner | Required payload refs | Allowed shared consumers |
|---|---|---|---|---|
| Platform events | — | Platform owner | — | Owner downstreams, declared readers |
| `workflow.run.created` | `workflow_run` | Workflow ledger | `scenario_key`, `capability_key`, `entrypoint_key`, `workflow_version_id` | Projection, notification reader, admin replay |
| `workflow.run.updated` | `workflow_run` | Workflow ledger | `reason_code?` | Projection, notification reader, admin replay |
| `workflow.step.*` | `workflow_step` | Worker/ledger write path | `run_id`, `step_id`, `reason_code?` | Projection, admin replay |
| `workflow.approval.*` | `workflow_approval` | Approval command/service | `approval_id`, `target_type`, `target_id`, `expected_versions?` | Projection, notification reader, admin replay |
| `workflow.artifact.*` | `workflow_artifact` | Artifact repo/service | `artifact_id`, `run_id?`, `source_refs?`, `invalidation_reason?` | Projection, notification reader, handoff policy evaluator, admin replay |
| `workflow.handoff.*` | `workflow_handoff` | Handoff ledger service | `handoff_id`, `handoff_type`, `source_refs`, `expected_versions`, `requested_purpose` | Public draft/forum, RAG/knowledge, notification, admin replay |
| `workflow.context.*` | `workflow_context_binding` | Context binding/resolver owner | `context_binding_id`, `target_type`, `target_id`, `source_refs` | Workflow replay, admin, downstream invalidation evaluator |
| `workflow.evidence.recorded` | `workflow_evidence` | Evidence log writer | `evidence_id`, `target_type`, `target_id` | Admin/replay/compliance tooling |
| Scenario internal events | — | Scenario module | — | None (no shared consumers) |

- Envelope metadata: `correlation_id`, `causation_id`, `trace_id`, actor/workspace IDs, and deterministic idempotency key `{event_type}:{aggregate_id}:{aggregate_version}` (optional deterministic suffix when one version emits multiple same-type events; random UUIDs forbidden).
- Forbidden payload data: raw input/artifact bodies, private feedback, protected subject data, prompts, provider payloads, memory text, object keys, signed URLs, tokens, secrets, vectors, embedding text, PBR internals, billing details, full before/after snapshots.
- Manifest must declare `event_registry.producers` and `event_registry.consumers`.

## Standard API closure

| Adapter/API group | Required capability | Shared consumers |
|---|---|---|
| Discovery | scenario/capability list and detail | Chat, web, mobile, admin |
| Start requirements | pre-run requirement read, preview, start run | Chat workflow control, web workbenches |
| Run lifecycle | start/detail/timeline | Chat, web run workbench, mobile, admin, worker runtime |
| Action command | approve/reject/retry/cancel/suppress/confirm/create handoff with expected version | Chat (strong confirm), web run workbench, mobile, admin |
| Artifact preview | list and preview by exposure level | Chat citation, web, mobile, admin |
| Handoff | request and receipt ledger operations | Web, mobile, downstream owners, admin replay |
| Dashboard | display cards, safe summaries, target links | Chat dashboard summary, mobile dashboard, web list views |
| Admin governance | validate, publish, enable/disable, rebuild, evidence | Admin/operator |
| Worker runtime | claim/complete/fail step via canonical identity | Worker runtime only |

Scenario-specific APIs extend Web/Admin only and cannot replace the standard closure.

## Validation contract

Host runs validator in CI, module registration, or admin dry-run over: manifest/TS contract, TS registries, host registry snapshots (scenarios, resolvers, downstream owners, events, allowed surfaces), and projection review records.

```ts
export type WorkflowModuleValidationReport = {
  scenario_key: string; manifest_version: number; contract_hash?: string;
  activation_target: "dev" | "pilot" | "ga" | "disabled";
  status: "pass" | "warn" | "fail";
  findings: Array<{
    rule_id: string; severity: "fatal" | "warning" | "info";
    path: string; message: string; owner: "scenario" | "host" | "downstream"; remediation: string;
  }>;
};
export const workflowHostCapabilities = ["workflow_handoff_materialization_v1"] as const;
export type WorkflowHostValidationSnapshot = {
  host_capabilities?: Array<(typeof workflowHostCapabilities)[number]>;
};
```

Fatal findings block pilot/GA. Absent/empty `host_capabilities` disables vNext materialization.

<!-- VALIDATOR-RULE-INVENTORY:START -->
| Rule id | Severity | Check |
|---|---|---|
| `WF-MAN-001` | Fatal | Canonical `Scenario` record is present. |
| `WF-MAN-002` | Fatal | Canonical `Scenario` status matches `scenario_record.required_status`. |
| `WF-MAN-003` | Fatal | Canonical current manifest hash matches the computed module contract hash. |
| `WF-MAN-010` | Fatal | Every declared step handler is registered. |
| `WF-MAN-011` | Fatal | Every declared scenario action handler is registered. |
| `WF-MAN-020` | Fatal | Internal API route owners are restricted to Web/Admin surfaces. |
| `WF-MAN-021` | Fatal | Every declared internal API handler is registered. |
| `WF-MAN-030` | Fatal | Every declared domain context resolver is present in the host snapshot. |
| `WF-MAN-031` | Fatal | `step_interventions` are restricted to `web_run_workbench`; chat does not declare or consume them. |
| `WF-MAN-040` | Fatal | Every declared handoff requires a downstream receipt. |
| `WF-MAN-041` | Fatal | Every declared handoff policy key is registered by the scenario module. |
| `WF-MAN-042` | Fatal | Every handoff downstream owner is registered in the host snapshot. |
| `WF-MAN-043` | Fatal | A handoff omits `materialization_mode`. |
| `WF-MAN-044` | Fatal | A `workflow_step_complete_v1` handoff has no non-empty stable `handoff_key`. |
| `WF-MAN-045` | Fatal | A `workflow_step_complete_v1` handoff declares no non-empty artifact or context source type. |
| `WF-MAN-046` | Fatal | At least one vNext handoff exists but the host snapshot does not enable `workflow_handoff_materialization_v1`. |
| `WF-MAN-047` | Fatal | A non-empty `handoff_key` is declared more than once. |
| `WF-MAN-048` | Fatal | `materialization_mode` is not the supported `workflow_step_complete_v1` value. |
| `WF-MAN-050` | Fatal | Event payload policy is refs-only and bodyless. |
| `WF-MAN-051` | Fatal | Every standard workflow event is registered by the host. |
| `WF-MAN-052` | Fatal | Every platform event is registered by the host. |
| `WF-MAN-060` | Fatal | Every governance outbox event is registered. |
| `WF-MAN-061` | Fatal | Every governance outbox event declares a producer. |
| `WF-MAN-062` | Fatal | Shared consumers do not depend on scenario-internal events. |
| `WF-MAN-063` | Fatal | Each non-wildcard consumer allow-list event is registered. |
| `WF-MAN-070` | Fatal | A required projection review exists before pilot or GA activation. |
| `WF-MAN-080` | Fatal | Deterministic tests and a journey harness are declared. |
| `WF-MAN-090` | Fatal | Run-start requirements use only host-supported surfaces. |
| `WF-MAN-091` | Fatal | Surface mappings use only host-supported surfaces. |
| `WF-MAN-092` | Fatal | The chat workflow control adapter is present when mapped. |
| `WF-MAN-093` | Fatal | The web run workbench adapter is present when mapped. |
| `WF-MAN-094` | Fatal | The mobile dashboard adapter is present when mapped. |
| `WF-MAN-095` | Fatal | The admin operator adapter is present when mapped. |
| `WF-MAN-099` | Fatal | The manifest version is supported by the Host SDK. |
| `WF-MAN-100` | Fatal | The federated manifest pins Base, Host SDK, ABI range, and a lowercase SHA-256 source hash. |
| `WF-MAN-101` | Fatal | The federated step type registry is non-empty. |
| `WF-MAN-102` | Fatal | Every durable step type has exactly one registry definition. |
| `WF-MAN-103` | Fatal | Every step type uses a runtime kind from the closed Base registry. |
| `WF-MAN-104` | Fatal | Scenario-owned step types use the scenario namespace. |
| `WF-MAN-105` | Fatal | Step policy flags come from the closed Base registry. |
| `WF-MAN-106` | Fatal | Entrypoint allow-lists reference declared step types only. |
| `WF-MAN-107` | Fatal | Durable steps reference declared step types only. |
| `WF-MAN-108` | Fatal | A durable step's runtime kind matches its step type definition. |
| `WF-MAN-109` | Fatal | Federated handoffs use a standard workflow handoff type. |
| `WF-MAN-110` | Fatal | Owner integration declares the versioned command, event, receipt, lookup, and authentication contracts. |
| `WF-MAN-111` | Fatal | The Host enables `scenario_federation_v1`. |
| `WF-MAN-112` | Fatal | Generation steps require the Host `generation_ticket_v1` capability. |
| `WF-MAN-113` | Fatal | A federated manifest has no unknown top-level fields. |
| `WF-MAN-114` | Fatal | A step type definition has no unknown fields. |
| `WF-MAN-115` | Fatal | The release launch phase is from the closed Base registry. |
| `WF-MAN-116` | Fatal | The required Scenario lifecycle status is from the closed Host registry. |
| `WF-MAN-117` | Fatal | Capability enablement policy is `requires_workspace_activation` or `disabled`. |
| `WF-MAN-118` | Fatal | The closed Scenario contract dependency and declaration envelope is valid. |
| `WF-MAN-119` | Fatal | The Host supports every exact Scenario contract capability dependency. |
| `WF-MAN-120` | Fatal | Scenario declaration handlers do not alias legacy implementation registries. |
| `WF-MAN-121` | Fatal | Scenario operation keys and endpoints do not alias legacy entrypoints or routes. |
| `WF-MAN-122` | Fatal | Scenario product-surface keys do not alias legacy surface mappings. |
| `WF-MAN-123` | Fatal | Scenario domain-action keys do not alias legacy action availability. |
| `WF-MAN-124` | Fatal | Every trusted invocation operation has a dedicated `trusted_invocation_handlers` binding. |
| `WF-MAN-125` | Fatal | Every dedicated trusted invocation handler is declared by one canonical operation. |
<!-- VALIDATOR-RULE-INVENTORY:END -->

`WF-MAN-046` emits once per host snapshot even across multiple handoffs. Omitted `materialization_mode` fails via `WF-MAN-043`; unknown/null via `WF-MAN-048`.

| Phase | Gate |
|---|---|
| `dev` | Manifest parses; registries may be incomplete in local dev fixtures only. |
| `pilot` | All fatal rules pass; migration bridges documented and timeboxed. |
| `ga` | All fatal rules pass; no shared consumer depends on bridge events; rollback & replay proven. |
| `disabled` | Registered only for historical replay, migration, or controlled rollback. |

## Registry loader contract

- Load approved modules at boot only (never from user input / per-request dynamic code); validate before registration; fail fast on fatal findings.
- Registry is read-only/deep-frozen after boot; activation changes go through scenario/version records and deploy.
- Route product surfaces through standard adapters/presenters; mount internal APIs for declared Web/Admin surfaces only; dispatch private ops via `trusted_invocation_handlers` only.
- Throws on failed validator report, duplicate `scenario_key`, duplicate canonical handler-binding key, or failed exact binding lookup (no separate rule ID family).

```ts
export type RegisteredWorkflowScenario = {
  scenario_key: string; manifest_version: number; contract_hash: string;
  launch_phase: "dev" | "pilot" | "ga" | "disabled";
  capabilities: CapabilityManifest[];
  scenario_record: ScenarioRecordBinding;
  handlers: WorkflowHandlerRegistry;
  actions: WorkflowActionRegistry;
  adapters: WorkflowSurfaceAdapters;
  presenters: WorkflowPresenters;
  policies: WorkflowPolicies;
  trusted_invocation_handlers: WorkflowTrustedInvocationHandlerRegistry;
  internal_api_handlers: WorkflowInternalApiRegistry;
  handoffs: HandoffManifest[];
  event_registry: EventRegistryManifest;
  validation_report: WorkflowModuleValidationReport;
};
```

Runtime resolution identity: `scenario_key`, `capability_key`, `entrypoint_key`, `workflow_version_id`, `step_key`, `handler_key`, `contract_hash`. Workers verify stored `contract_hash` and workflow version before executing; surface routing rereads canonical state before durable writes.

## Activation gates

1. Canonical `Scenario` exists and matches `scenario_key`.
2. Manifest validates with published version/hash.
3. Repository interfaces exist.
4. API commands use standard envelopes.
5. Step handlers registered for every step.
6. Action handlers registered for every declared scenario action.
7. Presenters exist for all declared surfaces.
8. Policies default-deny unsupported paths.
9. Internal APIs (if any) are contract-declared and Web/Admin-only.
10. Handoff types registered; receipts required where declared.
11. Outbox events registered, bodyless, classified as platform / standard workflow / scenario internal.
12. Event producers/consumers declared; no shared consumer depends on scenario internal events.
13. Registry loader registers module and resolves all bindings by canonical workflow identity.
14. Projection fields reviewed.
15. Deterministic tests pass.
16. Journey harness proves `start -> step -> artifact -> surface consumption`.
