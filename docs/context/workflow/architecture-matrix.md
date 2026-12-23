# Workflow architecture matrix

## Purpose
v0 contract aligning workflow base modules with product consumption surfaces. Concrete workflows plug in via stable identities, state, actions, surface adapters, presenters, domain context refs, and handoffs so product surfaces evolve independently against the same contracts.

## Two-Layer Model

Layer 1 — workflow contract every concrete implementation provides:

| Contract module | Concrete implementation owns | Does not own |
|---|---|---|
| `Scenario registry` | Canonical `Scenario` records, manifest publication/hash, launch phase, enablement, TS registry validation | Scenario business semantics, product UX, canonical domain objects |
| `Workflow ledger` | `Capability`, `Entrypoint`, `WorkflowVersion`, `Run`, `Step`, `Artifact`, `Approval`, lifecycle state, canonical writes | UI rendering, downstream publication, RAG indexing, notification delivery |
| `Surface presenters` | Safe DTOs for chat, mobile, web, forum, RAG, notification, admin; exposure downgrade; action hints | Durable writes, projection-based permission decisions, downstream side effects |
| `Handoff ledger` | Handoff request/receipt identity, source refs, expected versions, idempotency, downstream owner status | Public draft generation, forum routing, indexing, knowledge curation, push delivery |
| `Governance gates` | Scenario/capability enablement, version publication, exposure/action policy, minimal evidence log, rollback, PBR/permission hooks | User-editable DAGs, unrestricted plugin marketplace, direct downstream mutation |

Layer 2 — product consumption surfaces:

| Surface | Primary job | Must use |
|---|---|---|
| `chat_workflow_control` | Collect lightweight scenario facts and run start requirements; start/drive workflow commands with strong confirmation | Scenario registry, Workflow ledger, Surface presenters, Action contract |
| `chat_dashboard_summary` | Summarize dashboard state on user request or controlled chat context | Surface presenters, dashboard-safe projection/summary API |
| `chat_citation` | Cite eligible workflow-derived sources | Handoff ledger, Governance gates, RAG/knowledge downstream APIs |
| `web_domain_workbench` | Maintain domain context via platform domain APIs and declared internal APIs | Canonical domain registry, Scenario registry, Domain context resolver |
| `web_run_workbench` | Handle in-run manual review and step interventions | Workflow ledger, Domain context resolver, declared internal APIs |
| `mobile_dashboard` | Show attention cards, status, safe previews, lightweight confirmations | Workflow ledger, Surface presenters, Action contract |
| `forum_publication` | Publish accepted public-ready drafts only | Handoff ledger, downstream public draft/forum owner |
| `rag_knowledge` | Retrieve/index accepted eligible sources only | Handoff ledger, downstream RAG/knowledge owner |
| `notification_push` | Deliver minimal lifecycle prompts | Handoff ledger, downstream notification owner |
| `admin_operator` | Govern scenarios, versions, recovery, policy, rebuilds | Scenario registry, Workflow ledger, Governance gates |
| `worker_runtime` | Execute steps and reconcile results into ledger | Scenario registry, Workflow ledger, Handoff ledger, Governance gates |

## Domain Context Contract

Canonical domain objects are platform-owned (external to workflows). Host products provide `canonical_domain_registry` and `DomainContextResolver` (MVP may be generic JSON-schema backed); workflows only reference, resolve, freeze, record evidence for, and reuse them.

| Data class | Meaning | Owner | Main consumers |
|---|---|---|---|
| `canonical_domain_object` | Cross-scenario object with schema, lifecycle, version, relation, permission, and evidence trail | Platform/domain registry | Web domain workbench, Admin, resolver |
| `canonical_ref` | Schema-versioned stable reference to a platform or owner object | Workflow contract (object owner stays external) | Workflow API/adapter, chat control, web workbenches, worker runtime |
| `context_snapshot` | Frozen safe view of resolved context at run start or step execution | Workflow ledger (via resolver) | Run replay, evidence, worker runtime, presenters |
| `context_binding` | Durable record linking run/step/artifact/approval/handoff to context ref/snapshot/version | Workflow ledger | Evidence, replay, deletion impact analysis, handoff gates |
| `run_start_requirements` | Parameters and context refs required to start one run | Workflow ledger | Chat workflow control, web domain workbench, web run workbench |
| `step_interventions` | Human correction, override, or manual work during a running workflow | Workflow ledger command/event | Web run workbench |

- Chat never performs `step_interventions` and never proactively reminds users about intervention tasks; it may summarize dashboard state while users choose next actions.
- Cross-workflow sharing uses domain context refs, snapshots, bindings, and domain events — never reading another workflow's private run/step state.
- `namespace` identifies the canonical owner; consumer routing, authorization snapshots, PII, and owner scope stay outside the ref and are revalidated in command/resolver context.

```txt
canonical_domain_registry
  -> CanonicalRefResolver
  -> workflow A records context binding/snapshot
  -> domain event / outbox
  -> workflow B resolves allowed refs through resolver and policy gates
```

```ts
type CanonicalRef = {
  schema_version: 1;
  namespace: string;
  object_type: string;
  object_id: string;
  version?: number;
};

// Concrete workflows never read the canonical domain registry directly.
type CanonicalRefResolver = {
  resolve(input: {
    refs: CanonicalRef[];
    purpose:
      | "workflow_start"
      | "step_execution"
      | "artifact_generation"
      | "handoff";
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
```

## Surface Contract Matrix

| Surface | Reads | Actions | Handoffs | Forbidden |
|---|---|---|---|---|
| `chat_workflow_control` | Enabled scenarios/capabilities, safe labels, input schema summaries, lightweight `domain_context_ref` summaries, `run_start_requirements`, current action availability when user explicitly asks to act | `start_run`, `submit_start_requirements`, policy-allowed context-ref selection/update via workflow API/adapter, user-initiated `approve`/`reject`/`confirm` with strong confirmation + canonical reread | None by default | `step_interventions`, proactive intervention reminders, internal Web/Admin APIs, direct domain registry mutation, light-hint run starts, private artifact bodies, writes without expected version and strong confirmation |
| `chat_dashboard_summary` | Dashboard-safe summary DTOs, counts, safe status labels, attention totals, high-level unavailable reasons | Open target links only; no durable workflow mutation | None | Approve/reject from summary, intervention reminders, private bodies, projection-derived permissions, steering task assignments |
| `chat_citation` | Accepted downstream source refs, citation presenter output, trust/provenance labels | Open cited source | Consumes accepted `indexing`/knowledge receipts | Citing projection or private/unreviewed artifacts, treating workflow output as human fact, skipping PBR/lifecycle/deletion checks |
| `web_domain_workbench` | Strong-read domain registry objects via Domain registry API, schema/validation state, declared input contracts, authorized history/provenance | Create/update/validate/import/merge/archive canonical or scenario-local domain objects via Domain registry API; manage sharing consent/policy inputs; prepare run start requirements | Usually none (may create refs used later by server handoff policy) | Private workflow identity, direct projection writes, bypassing permission/evidence/PBR, step overrides outside `web_run_workbench`, workflow-owned domain object store |
| `web_run_workbench` | Strong-read run/step detail, artifacts, approvals, target `domain_context_ref` snapshots/bindings, intervention history | `step_intervention`, manual review, override, retry, cancel, suppress, approve/reject/confirm, allowed handoffs | `public_draft`, `notification`, `external_delivery` (`indexing` is service-owned unless admin/policy driven) | Undocumented internal APIs, user workflow builder, prompt/tool/provider editing, raw private data in projection/outbox/handoff/evidence, hidden state outside ledger/context bindings |
| `mobile_dashboard` | Display projection cards, safe run summaries, L0–L2 previews, action availability hints, downstream status labels | Lightweight `approve`/`reject`/`confirm`/`retry`/`cancel`/create `public_draft` handoff where allowed, always after canonical reread | `public_draft` when allowed (`notification` downstream-owned; `indexing` service-owned) | Durable projection mutation, offline auto-replay, L3/L4 bodies, direct knowledge-base indexing action/handoff, private bodies in cache |
| `forum_publication` | Public draft downstream refs, source/provenance labels | Publish via forum/public draft owner after user confirmation | Consumes `public_draft` accepted/completed receipt | Direct workflow artifact publication, safe preview as public body, raw workflow artifact read for publication |
| `rag_knowledge` | Accepted indexing source refs, provenance refs, lifecycle/PBR state via downstream owner | Index, chunk, embed, promote, invalidate inside downstream owner | Consumes `indexing` receipts; receives server-created requests from sharing consent + policy | Direct raw artifact indexing, dashboard-triggered indexing action, private artifacts, retaining stale/deleted/withdrawn sources |
| `notification_push` | Notification handoff refs, safe labels, reason codes, target ids, timestamps | Delivery, read state, retry, device token handling inside downstream owner | Consumes `notification` request/receipt | Body/private data/prompt/provider payload, workflow lifecycle mutation, push payload as state authority |
| `admin_operator` | Strong scenario/capability/version/run/evidence/handoff reads; policy and manifest state | Evidence-backed publish/disable/rollback/rebuild/replay; inspect handoff failures by refs; manage service sharing policies | Inspect/replay by refs; admin-created handoff only when policy allows | Direct DB edits, direct projection/downstream mutation, default private body access, user DAG/prompt/toolchain editing |
| `worker_runtime` | Manifest hash, canonical run/step state, input refs, `DomainContextResolver`-resolved context refs, policy decisions | Claim/write step lifecycle, produce artifacts, request approval, emit bodyless events, record context bindings/snapshots, create policy-allowed handoffs | Service-created `indexing` and `notification`; `public_draft` only via allowed user/product action; downstream owns receipts | Direct downstream writes, raw body queue payloads, business state from BullMQ, direct domain registry reads, reading another workflow's private run state |

## Shared Contracts

### Identity contract
Shared IDs across every surface:
`scenario_key`, `capability_key`, `entrypoint_key`, `workflow_version_id`, `run_id`, `step_id`, `artifact_id`, `approval_id`, `handoff_id`, `domain_context_ref`, `context_snapshot_id`.

Workflows store only context refs, snapshots, and bindings — never redefining workflow identity or presenting scenario-local records as cross-scenario canonical objects.

### State contract
Shared vocabulary: scenario status, capability enablement, run status, step status, artifact state and exposure level, approval status, action availability, handoff request/receipt status, domain context object version, context binding and snapshot version. Projections may cache display state, but confirmation and mutation paths must reread canonical state.

### Action contract
UI renders `ActionAvailability`. Writes go through standard commands with: target type/id, expected version, action class, reason code/text, client surface, actor/workspace ids, idempotency/correlation/trace ids.
- Chat actions require user initiation and strong confirmation; chat summaries are not action surfaces.
- Internal Web/Admin APIs require workflow-contract declaration and follow the same canonical write/action rules.

### Exposure contract

| Level | Meaning | Default surfaces |
|---|---|---|
| L0 | Metadata only | dashboard, notification, admin list |
| L1 | Safe summary | chat dashboard summary, dashboard, notification |
| L2 | Safe preview | mobile, web, public-draft entry |
| L3 | Strong-read detail | web workbench, authorized admin exception view |
| L4 | Not previewable | no body surface |

Never in L0–L2 payloads: raw private input, original file URLs/object keys, prompt bodies, provider payloads, vectors, secrets, tokens, private assessment/feedback bodies.

### Handoff contract
Concrete workflows create requests and record receipts; downstream owners implement behavior. Handoff payloads never include source body content.

| Handoff type | Downstream owner | Base sends | Downstream owns | Who may request |
|---|---|---|---|---|
| `public_draft` | public draft/forum module | source refs, expected versions, purpose, actor/workspace/trace metadata | reread, PBR, redaction, privacy, risk, user confirmation, forum publication | user/product action (mobile/web/chat control) when `ActionAvailability` allows |
| `indexing` | RAG/knowledge module | source refs, expected versions, retrieval purpose, sharing policy refs | lifecycle, permission, PBR, chunking, embedding, invalidation, trust labels | service/worker policy (sharing consent + artifact eligibility) |
| `notification` | notification module | target refs, reason code, safe labels, timestamps | inbox/read state, push rendering, delivery retry, device tokens | service/worker lifecycle policy |
| `external_delivery` | product downstream owner | source refs, destination refs, expected versions | destination authz, delivery side effects, rollback, receipts | web/admin/product action when policy allows |

### Downstream information matrix
Outbox payloads are routing signals, not DTOs — downstream owners must reread canonical state before acting.

| Downstream owner | Trigger signals | Canonical reread source | Required signal fields | Forbidden payload | Invalidation behavior |
|---|---|---|---|---|---|
| `projection` | `workflow.run.*`, `workflow.step.*`, `workflow.approval.*`, `workflow.artifact.*`, `workflow.handoff.*`, lifecycle invalidations | Workflow ledger + surface presenters | `aggregate_type`, `aggregate_id`, `aggregate_version`, `workspace_id`, `actor_id`, `event_id`, `reason_code?` | Private bodies, permission/PBR detail, prompts, provider payloads, object keys | Upsert/tombstone/delete rows by aggregate refs; never authority |
| `public_draft_forum` | `workflow.handoff.requested` (`handoff_type=public_draft`), accepted/completed receipts | Handoff ledger, artifact/content refs, privacy checks, public draft owner | `handoff_id`, `handoff_type`, `source_refs`, `expected_versions`, `requested_purpose`, `actor_id`, `workspace_id` | Raw artifact body, private inputs, pre-redacted public body, routing choices | Invalidate draft/request and require reread on source delete/withdraw/hide/version change |
| `rag_knowledge` | `workflow.handoff.requested` (`handoff_type=indexing`), lifecycle invalidations, knowledge receipts | Knowledge owner, artifact/content refs, retrieval policy, privacy/PBR, generation records | `handoff_id`, `source_refs`, `expected_versions`, `requested_purpose`, `sharing_policy_ref?`, `reason_code?` | Raw private artifact, unreviewed body, prompt/provider payload, vectors | Mark sources/chunks/embeddings stale/invalidated; reject stale/deleted/withdrawn on retrieval |
| `notification_push` | `workflow.run.updated` (completed/failed), `workflow.approval.requested`, `workflow.artifact.created/updated`, handoff unavailable signals | Notification owner rereads source facts and writes canonical notification | `target_type`, `target_id`, `reason_code`, `actor_id`, `workspace_id`, `deep_link_ref?` | Private bodies, protected subject data, prompt/provider payload, device tokens | Owner manages read state, retry, cancellation; push is never state authority |
| `search` | Public/eligible content or artifact lifecycle changes, publication receipts | Content/forum/public draft owner, or knowledge owner | `source_refs`, `source_revision_id?`, `visibility`, `invalidation_reason?`, `workspace_id` | Source body in outbox, private URLs, permission internals | Remove/reindex by refs after reread; disable search for stale/non-public sources |
| `vector_embedding` | Accepted knowledge chunks, embedding rebuild requests, source invalidations | Knowledge chunks/embeddings and retrieval policy | `chunk_id?`, `source_id?`, `embedding_profile_key?`, `invalidation_reason?` | Embedding vectors in outbox, raw chunk body outside knowledge owner | Recompute/invalidate by chunk/source refs; deleted source clears vectors & caches |
| `ppr_recommendation` | Personalization events, forum/content lifecycle invalidations, projection invalidation requests | Personalization event/edge/snapshot owner | `personalization_event_id?`, `target_type`, `target_id`, `purpose`, `consumer`, `invalidation_reason?` | Permission decisions, private body, ranking rationale as policy | Aggregate/invalidate ranking edges/snapshots; PPR never authorizes visibility |
| `admin_replay` | Dead letter, rebuild request, evidence record, handoff exception | Outbox, evidence log, canonical owner repositories | `event_id`, `aggregate_type`, `aggregate_id`, `trace_id`, `correlation_id`, `reason_code?` | Private bodies by default, secrets, prompt/provider bodies | Replay from canonical state + idempotency keys; admin repair writes separate evidence |

### Event registry boundary
Shared consumers (chat, mobile, forum, RAG, notification, search/vector, PPR) depend only on platform and standard workflow events, never scenario-specific event names.

| Registry layer | Examples | Who may consume | Rule |
|---|---|---|---|
| Platform events | `content.*`, `public_draft.*`, `publication.request.*`, `forum.*`, `knowledge.*`, `notification.*`, `personalization.*`, `projection.invalidate.requested`, evidence/audit events | Platform owners and downstream systems | Owned by the platform module, not workflow |
| Standard workflow events | `workflow.run.created`, `workflow.run.updated`, `workflow.step.*`, `workflow.approval.*`, `workflow.artifact.*`, `workflow.handoff.*`, `workflow.context.*`, `workflow.evidence.recorded` | Shared product consumers and downstream systems | Cross-scenario contract; consumers reread canonical workflow state |
| Scenario internal events | `{scenario_key}.{capability_key}.{aggregate}.{verb}` | Concrete workflow internals, tests, migration bridges | Declared by manifest/TS contract; never a shared consumer dependency |

### Event ownership registry
Aggregate owners emit outbox signals in the same transaction as the aggregate write whenever possible.

| Event family | Producer owner | Write boundary | Allowed consumers | Forbidden consumers |
|---|---|---|---|---|
| Platform events | Platform owner | Owner command transaction | Owner downstreams and declared integration readers | Workflow modules emitting directly (must use owner APIs or handoff receipts) |
| `workflow.run.*` | Workflow ledger command/service | Same transaction as `Run` write | Projection, notification source reader, admin replay | Scenario-specific downstream side effects |
| `workflow.step.*` | Workflow worker/ledger write path | Same transaction as `Step` write | Projection, admin replay | Notification, RAG, search, vector, PPR direct side effects |
| `workflow.approval.*` | Workflow approval command/service | Same transaction as `Approval` write | Projection, notification source reader, admin replay | Chat dashboard summary direct writes; scenario-internal shared deps |
| `workflow.artifact.*` | Workflow artifact repository/service | Same transaction as `Artifact` write | Projection, notification source reader, handoff policy evaluator, admin replay | Direct RAG/search/vector indexing without handoff |
| `workflow.handoff.*` | Handoff ledger service | Same transaction as `Handoff` write/receipt | Public draft/forum, RAG/knowledge, notification, admin replay | Workflow writing forum, knowledge, vector, search, or push directly |
| `workflow.context.*` | Context binding/resolver owner | Same transaction as binding/rebind write | Workflow replay, admin, downstream invalidation evaluator | Chat/mobile direct context-detail consumption |
| `workflow.evidence.recorded` | Evidence log writer | Same transaction as evidence append where possible | Admin/replay/compliance tooling | Projection, chat, mobile, RAG, search, vector, PPR by default |
| Scenario internal events | Scenario module | Scenario-owned transaction/handler | Scenario internals, deterministic tests, migration bridge | Shared product consumers and downstream systems |

- During migration, scenarios may dual-emit internal and standard events; shared consumers subscribe only to platform + standard events, and side effects must be idempotent without treating payloads as business bodies.
- Terminal run states emit `workflow.run.updated` (consumers reread `run.status`; no `workflow.run.completed` or `workflow.run.failed`).
- Standard payloads follow `WorkflowSignalPayload`: `body=no_body`, `pii=no_pii`, `signal_version=1`, aggregate/source refs, expected versions, purpose/reason, trace metadata; no canonical status fields or presenter output.

### Sharing consent and knowledge policy
Dashboards never expose direct knowledge-base indexing actions. Products may expose consent settings (`allow_anonymized_learning`, `contribute_to_shared_knowledge`, `data_sharing_consent`) as policy input only; the server evaluates artifact eligibility, lifecycle, privacy, PBR, deletion state, and downstream acceptance before creating an `indexing` handoff.

### Presenter contract
Scenario presenters emit stable surface DTOs (hiding canonical domain schemas and scenario-private payloads) containing: source refs, safe labels, exposure level, action availability (where actionable), unavailable reason codes, provenance/trust labels (where relevant), and no raw private bodies unless L3 is explicitly authorized.

## Acceptance Rule
A scenario is plug-in ready only when the matrix can be filled without adding a new product-surface API. If a new consumer path is required, extend the base contract first.
