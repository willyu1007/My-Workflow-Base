# Workflow surface contract

## Purpose
Scenario-neutral base contract for how workflow facts are consumed, edited, projected, cited, and handed off across product surfaces. The template is not a runtime service; concrete host workflows implement these object, adapter, API, and handoff contracts without one-off surface paths.

## Scope
- **In scope**: workflow consumption surfaces; scenario canonical ownership; editable workflow objects and action ownership; chat workflow control/dashboard summary/citation boundaries; mobile dashboard and web domain/run workbench boundaries; canonical domain registry consumption via context refs and resolver; generic handoff contract (forum, RAG/indexing, notification, delivery); notification/push payload rules; admin governance boundaries; scenario-module onboarding checklist.
- **Out of scope**: user-editable DAGs, plugin marketplace, arbitrary workflow code execution, provider routing strategy, final UI styling, scenario-only domain semantics.

## Workflow object model

```txt
Scenario -> DomainCapability -> WorkflowDefinition -> WorkflowVersion -> WorkflowRun
  -> WorkflowStep / WorkflowArtifact / WorkflowApproval / ActionAvailability / HandoffContract
```

Concrete host implementations own the ledger in canonical Postgres (`Scenario` record + attached versioned manifest/TS contract). Canonical domain objects live outside workflow in a platform/domain registry; workflow stores only context refs, snapshots, and bindings.

| Object | Canonical owner | Editable by | Notes |
|---|---|---|---|
| `Scenario` | Platform/API/Postgres | Admin / approved release | Status, owner, allowed user classes, manifest hash, policy version, aggregate version |
| `DomainCapability` | Platform/API/Postgres | Admin / seeded platform task | User-facing capability card and enablement unit |
| `WorkflowDefinition` | Platform/API/Postgres | Admin / approved release | Internal template identity (not user-editable) |
| `WorkflowVersion` | Platform/API/Postgres | Admin / approved release | Immutable runtime contract; runs bind to one version |
| `WorkflowRun` | Command API/Postgres | User commands; worker transitions | Canonical run ledger (never queue-owned) |
| `WorkflowStep` | Worker + Command API/Postgres | Worker claim/result; admin recovery | Canonical step state in Postgres |
| `WorkflowArtifact` | Command API/Postgres | Worker writes; user/admin approve, suppress, hand off, delete via commands | Raw private inputs are not artifacts unless modeled |
| `WorkflowApproval` | Command API/Postgres | User/admin confirmation commands | Never UI-only or projection-only |
| `ActionAvailability` | API presenter from Postgres | Not directly edited | UI hints only; Command API revalidates before write |
| `HandoffContract` | Workflow API + downstream owner | Source requests by canonical refs; downstream writes receipt | Template defines request/receipt shape only; downstream owns gates |
| `CanonicalRef` | Workflow contract (object owner external) | Selected via workflow API/adapter or Web domain workbench after policy checks | Schema-versioned pointer to platform/domain or scenario-local MVP record |
| `ContextSnapshot` | Workflow ledger (via resolver) | Created at run start or step execution | Frozen safe view for replay, evidence, deterministic execution |
| `ContextBinding` | Workflow ledger | Workflow API / worker runtime | Durable dependency link from run/step/artifact/approval/handoff to ref/snapshot/version |

Concrete workflow code never reads canonical domain tables directly; it resolves refs via `DomainContextResolver`:

```ts
type CanonicalRef = {
  schema_version: 1;
  namespace: string;
  object_type: string;
  object_id: string;
  version?: number;
};

type ResolvedDomainContext = {
  ref: CanonicalRef;
  resolved_version: number;
  snapshot_id: string;
  snapshot_schema_version: number;
  safe_payload: unknown;
};
```

Distinctions: `domain_context_refs` (workflow pointers to domain objects), `context_snapshots` (frozen safe views), `context_bindings` (durable evidence/replay dependency records), `run_start_requirements` (refs + params needed to start a run), `step_interventions` (in-run human correction/override/manual work).

## Surface matrix

| Surface | Reads | Can edit or trigger | Must not do |
|---|---|---|---|
| Chat workflow control | Standard chat adapter + Command API | Select/submit allowed context refs, collect run start requirements, start workflow, user-initiated approve/reject/confirm after strong confirmation | `step_interventions`, intervention reminders, light-hint starts, internal APIs, direct domain mutation, direct run writes |
| Chat dashboard summary | Dashboard-safe summary DTOs | Open target links only | Mutate workflow facts, approve/reject from summary, remind about step interventions, expose private bodies |
| Chat citation | RAG/knowledge retrieval via accepted downstream refs + PBR | Cite eligible workflow-derived sources with trust labels and source refs | Cite from projection, present workflow output as human fact, cite private artifacts, skip lifecycle/PBR checks |
| Web domain workbench | Domain registry API, resolver previews, schema/validation state, declared internal APIs | Create/update/validate/import/merge/archive canonical or scenario-local domain objects via Domain registry API; manage sharing consent and run start requirements | Override running steps, bypass evidence/permission/PBR, write projection directly, create private workflow identity or workflow-owned domain DB |
| Web run workbench | API/Postgres strong reads; run/step/artifact/approval detail; context refs/snapshots/bindings | Step interventions, manual review, override, retry, cancel, suppress, approve/reject/confirm, allowed handoffs | Become workflow builder/admin studio, bypass Command API, expose raw provider/prompt payloads, export internal APIs to other surfaces |
| Mobile dashboard | Display projection for cards; API/Postgres reread for confirmation | Open run, inspect safe previews, approve/reject/confirm/retry/cancel/create `public_draft` handoff where allowed | Mutate card state directly, queue offline durable actions, show L3/L4 bodies, decide permission/PBR from projection, expose direct indexing actions/handoffs |
| Forum | Public draft and forum command APIs | Publish only after public-ready draft, routing, and user confirmation | Publish workflow artifacts directly, use safe preview as public body, bypass redaction/risk review |
| RAG/Knowledge | Knowledge/RAG API over eligible source refs | Index eligible artifacts passing lifecycle/PBR/privacy gates; accept service-created indexing handoffs | Index raw submissions, private assessments, original uploads, prompt/provider payloads, unreviewed outputs; accept dashboard-triggered indexing commands |
| Notification/push | Downstream notification API + workflow handoff refs | Accept notification handoff and push minimal target metadata | Include bodies, protected subject data, object keys, approval policy, PBR details, prompts, or provider data; treat workflow as notification store |
| Admin governance | API/Postgres strong reads and evidence-backed commands | Publish/deprecate versions, enable/disable capabilities, inspect exceptions, run dry-run rebuilds, adjust policy | Direct DB edits, edit user DAGs/prompts/toolchains, mutate projections as authority |
| Worker/runtime | Postgres claim/read/write + outbox | Claim steps, write lifecycle, produce artifacts, emit events | Treat queue as truth, carry raw private bodies in queue payloads, write downstream projections directly |

## Internal API boundary
Allowed for scenario-specific Web/Admin tools (heavy editors, diagnostics, migration previews, imports, detail panels):
- Must be declared in the scenario manifest/TS contract and namespaced under the scenario.
- Must enforce the same auth, evidence logging, idempotency, expected-version, and outbox rules as shared commands.
- Forbidden for chat, mobile dashboard, forum, RAG, notification, public links, and external clients.
- Must not redefine run, step, approval, artifact, action, or handoff identity; workflow-fact writes must update canonical state and emit the same shared events.

## Chat contract

### Workflow control mode
Requires a strong interaction to start runs or execute user-initiated approve/reject/confirm:
- Show capability label, purpose, required inputs, and applicable cost/quota state; collect/confirm parameters; restate visibility, destination, reversibility, and expected outputs.
- For approve/reject/confirm, restate target object, current version, impact, visibility, reversibility, and stale-state handling.
- Call `ChatWorkflowAdapter` or Command API with idempotency and correlation metadata.
- Light hints (e.g., suggestion chips) may only escalate into this flow, never start runs. Chat never performs `step_interventions`.

### Dashboard summary mode
Consumes safe summary DTOs only: counts by status, safe scenario/capability labels, high-level attention totals, safe unavailable reasons, and target links. Never sends intervention reminders, assigns next actions, exposes private bodies, or writes workflow facts.

### Chat conflict exposure
Chat consumes only `ChatConflictSummary` (summarize blocked/unavailable/review-needed counts, block unavailable actions with a safe reason, link to web/mobile targets). Forbidden in chat: full `ConflictType`/`ConflictResolutionStatus`, domain context refs or raw domain payload, expected/actual version diff, resolver error detail, allowed resolution actions, evidence details.

| Internal status | Chat status | Chat behavior |
|---|---|---|
| `waiting_input` | `blocked` | Summarize and link to target |
| `manual_review_required` | `needs_review` | Summarize and link to web review |
| `action_denied` | `unavailable` | Explain unavailable state safely |
| `step_failed_retryable` | `unavailable` | Explain temporary unavailable state |
| `step_failed_final` | `blocked` | Summarize and link to target |
| `handoff_blocked` | `unavailable` | Explain downstream unavailable state |
| `continue_with_snapshot` | omitted by default | Show only if user asks for status details |
| `re_resolved_and_rebound` | omitted by default | Usually hidden |

## Resolution action ownership
Web/Admin capabilities only; chat receives only `target_link` in `ChatConflictSummary`.

| Resolution action | Owner surface | Notes |
|---|---|---|
| `confirm_continue_snapshot` | Web run workbench | User confirms continuing with existing snapshot |
| `reselect_context` | Web domain workbench / Web run workbench | User selects replacement context |
| `refresh_context` | Web run workbench | Reruns resolver and binds new snapshot |
| `edit_domain_object` | Web domain workbench | Via Domain registry API |
| `rerun_step` | Web run workbench / Admin | Requires expected version + evidence logging |
| `cancel_run` | Web run workbench / Mobile light action | Strong confirmation; not a chat conflict-resolution action |
| `suppress_artifact` | Web run workbench / Admin | High-risk; no chat execution |
| `admin_repair` | Admin only | Missing snapshot, resolver drift, policy migration |

Execution requirements: include target, conflict id, expected version, reason code, actor/workspace ids, idempotency key, correlation id, and client surface; workers never silently choose a resolution action; admin repair writes separate evidence.

### Citation mode
Allowed only for artifacts in an eligible retrieval path after verifying: valid lifecycle, current enough source version, permission and PBR approval for current purpose, visible trust label and workflow authorship, and rejection of deleted/withdrawn/hidden/expired/blocked sources.

## Artifact exposure levels

| Level | Meaning | Allowed consumers |
|---|---|---|
| L0 `metadata_only` | Type, status, count, unavailable reason, ids | Mobile, Web, Admin, notifications |
| L1 `safe_summary` | Safe title/short summary, no private body | Mobile, Web, chat dashboard summary, notification |
| L2 `safe_preview` | Content-backed preview-eligible output | Mobile, Web, public-draft entry |
| L3 `strong_read_detail` | Authorized full detail from API/Postgres | Web domain workbench, Web run workbench, Admin exception view |
| L4 `not_previewable` | No UI body preview | All surfaces show unavailable state only |

Never in L0–L2 payloads: original uploads, raw submissions, raw extracted text, private evaluation, protected subject feedback, prompt bodies, provider payloads, object keys, vectors, secrets, tokens.

## Action model
UI displays `ActionAvailability`; Command API rereads canonical state and rejects stale, forbidden, expired, deleted, or purpose-denied writes (projection hints and push payloads are never authority).

- **Required request fields**: target type/id, expected aggregate version (when available), action type, reason code (+ optional text), client surface, trace id, correlation id, idempotency key (for writes).
- **Allowed shared action classes**: `start_run`, `approve`, `reject`, `confirm`, `submit_start_requirements`, `step_intervention`, `retry`, `request_manual_review`, `cancel`, `close`, `suppress`, `release`, `create_handoff`. Scenario-specific commands rendered on shared surfaces must map to a shared class.

## Public draft and forum boundary
Artifacts enter forum only via a ref-only `handoff_type=public_draft` request containing source refs (`workflow_artifact_id`, `workflow_run_id`, expected versions), requested purpose, client surface, and trace/correlation/idempotency ids. Never include raw artifact body, private inputs, protected subject data, raw extracted text, private evaluation body, file URL/object key, prompt/provider data, routing choices, or pre-redacted public text. The public draft module owns reread, PBR, redaction, privacy/risk checks, generation records, evidence/outbox, user confirmation, routing, forum publication, and receipt.

## RAG and indexing boundary
Artifacts are not retrievable by default. Only server-side policy, worker lifecycle, or admin/governance paths create `handoff_type=indexing` (never direct dashboard indexing actions). Downstream acceptance requires: explicit indexing eligibility, content-backed source refs, valid lifecycle status, permission + PBR approval for target purpose, privacy/safety checks, deletion/withdrawal invalidation path, and source version + provenance links. Outputs stay visibly labeled as workflow-authored (never human experience). Higher-level consent settings (`allow_anonymized_learning`, `contribute_to_shared_knowledge`, `data_sharing_consent`) are policy inputs, not indexing commands.

## Notification and projection boundary
Display-only; workflows emit notification handoffs and bodyless events without owning push rendering, retries, device tokens, or notification storage.
- **Allowed projection fields**: ids/versions, run/step/approval/artifact statuses, safe labels/summaries, timestamps, attention reason codes, action availability hints, tombstone metadata.
- **Forbidden projection/push fields**: raw workflow input, private subject/grouping details, raw source/extracted text, original upload URLs/object keys, prompt bodies, provider request/response bodies, private evaluation bodies, permission/PBR decision detail, approval policy internals, evidence internals, private memory text, vectors, secrets, tokens.

## Admin governance boundary
- **May**: enable/disable capabilities; publish/deprecate/roll back workflow versions; inspect run/projection/indexing/notification exceptions via allowlisted metadata; run dry-run-first rebuild/replay; adjust policy/eligibility gates via evidence-backed commands.
- **Must not**: edit user DAGs, prompts, toolchains, or provider config; directly mutate projection/search/vector/personalization stores as authority; inspect private bodies by default; bypass public-draft, PBR, privacy, safety, or evidence gates.

## MVP evidence log boundary
Minimal compliance/debugging substrate for P0/P1 writes (not an audit UI/review queue/reporting product).
- **Write for**: high-risk/irreversible commands (delete, withdraw, suppress, publish, permission/sharing-consent change, admin repair); state-changing approve/reject/confirm; conflict resolution actions and denied attempts; handoff request/receipt transitions; multi-workflow domain context mutation/rebinding.
- **Skip for**: ordinary reads, UI clicks, display-only projection refreshes, presenter renders, routine worker heartbeats.
- **Payload**: ids, versions, reason codes, policy/resolver keys, trace/correlation metadata only (never private bodies, prompt/provider payloads, object keys, vectors, secrets, or full before/after snapshots).
- **Separation**: evidence log (authoritative action record) and outbox (downstream delivery) stay distinct even when appended in the same Postgres transaction.

## Handoff contract

```ts
type WorkflowHandoffRequest = {
  handoff_id: string;
  handoff_type:
    | "public_draft"
    | "indexing"
    | "notification"
    | "external_delivery"
    | string;
  source_refs: CanonicalRef[];
  expected_versions: Record<string, number>;
  requested_purpose: string;
  client_surface: string;
  actor_id: string;
  workspace_id: string;
  idempotency_key: string;
  correlation_id: string;
  trace_id?: string;
  metadata?: Record<string, unknown>;
};

type WorkflowHandoffReceipt = {
  handoff_id: string;
  handoff_type: string;
  status: "accepted" | "rejected" | "duplicate" | "completed" | "failed";
  downstream_owner: string;
  downstream_refs: CanonicalRef[];
  reason_code?: string;
  safe_message?: string;
  received_at: string;
};
```

Handoff payloads never carry private bodies; downstream refs stay opaque unless a downstream presenter exposes a safe view.

## Scenario module onboarding checklist
Required before adding a scenario:
- scenario key, owner, launch phase, allowed user classes
- canonical `Scenario` record fields, status transitions, contract publish process
- YAML manifest or TS contract version + published hash
- TS handler/action/adapter/presenter/policy registry keys
- capability manifest (labels + enablement policy) and immutable workflow entrypoint version metadata
- versioned input/output schemas; domain context ref requirements + resolver bindings
- Command API actions + expected version gates; worker step handlers + idempotency strategy
- artifact types, exposure levels, handoff eligibility; action availability presenter
- mappings for mobile dashboard, web domain/run workbenches, chat (workflow control, dashboard summary, citation), and notification/push event types
- internal Web/Admin APIs (if any); admin governance + rollback controls
- outbox event names + no-body payload policy; projection review note (if schema/projection changes)
- deterministic tests + at least one end-to-end journey harness

## Non-negotiable rules
- Postgres is canonical; realtime stores are projection/transient only.
- `Scenario` is canonical state; manifests declare scenarios but cannot activate without a matching published `Scenario` record.
- All durable writes go through Command API/Postgres + outbox.
- Outbox payloads carry refs, versions, purpose/reason, and trace metadata only; downstream owners reread canonical state before side effects.
- Shared consumers depend on platform and standard `workflow.*` events only (never scenario internal events).
- Permission, evidence/audit, billing, PBR, publication, and indexing decisions read canonical Postgres.
- Queue, outbox, projection, notification, and push payloads must never become hidden content stores.
- Workflow output is labeled workflow-authored and never masquerades as human experience.
- Public exposure, retrieval, indexing, notification, and external delivery require downstream handoff acceptance and receipt.
