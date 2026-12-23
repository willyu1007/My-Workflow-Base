# Scenario module template

Starter scaffold for adding a controlled concrete workflow based on the workflow base contracts (`My-Workflow-Base` is not a runtime dependency).

## Repository governance ownership

This starter distributes no task bundle, project hub, Task ID, or agent skill. The consuming repo owns its governance installation and opens its own integration task when durable tracking is needed; generated source and verification artifacts remain product scaffolding, not repository identity.

## Required contract fields

Default artifact: `scenario.manifest.yaml` (or an equivalent TypeScript contract constant with identical fields):
`manifest_version`, `scenario_key`, `scenario_record`, `owner`, `launch_phase`, `allowed_user_classes`, `capabilities`, `scenario_data`, `artifact_policy`, `action_availability`, `handoffs`, `surface_mapping`, `internal_api`, `event_registry`, `governance`, `verification`.

## Required checks

- Domain context refs declare a resolver key; canonical domain objects belong to the host platform/domain registry.
- Canonical `Scenario` record exists before activation and stores the published contract hash/version.
- Manifest/TS handler, action, adapter, presenter, and policy keys match TS registries; business layers never import Prisma directly.
- Durable writes use the workflow Command API, Postgres transaction, and outbox.
- `scenario_artifact.logical_paths` covers every executable Owner path in the release (including external Owner API, authorization, repository, Prisma adapter, or migration packages); hashing only the manifest/public package is insufficient qualification evidence.
- High-risk writes append minimal evidence records (no audit UI, review queue, or reporting workflow required for MVP activation).
- Outbox payloads are ref-only signals; downstream owners reread canonical state before projection, publication, indexing, notification, search/vector, PPR, or replay side effects.
- Shared consumers depend only on platform and standard `workflow.*` events (scenario internal events are declared internals); standard payloads enforce `signal_version=1`, `body=no_body`, `pii=no_pii`, deterministic idempotency keys, and explicit producer/consumer declarations.
- Worker and handoff payloads carry canonical refs, versions, trace/correlation metadata, and retry hints only; artifact exposure levels are declared explicitly; downstream modules own public/forum/RAG/indexing/notification/external delivery after handoff acceptance.
- Mobile dashboard uses display projection + canonical reread before writes; web workbenches use Domain registry API, Workflow API/adapter, and owner strong reads; internal Web/Admin APIs are contract-declared and never called by chat/mobile/forum/RAG/notification.
- Trusted private operations register only in `trusted_invocation_handlers`. Transport adapters MUST authenticate the service credential and verify signature, route, clock, and nonce before constructing `WorkflowVerifiedScenarioInvocationV1`; the dispatcher does not verify signatures and never forwards raw auth material.
- Chat workflow control, dashboard summary, and citation modes are separately defined; chat never performs `step_interventions` (owned by Web run workbench); admin governs publication, policy, exceptions, and rebuilds without becoming a user DAG builder.
- Deterministic tests and one end-to-end journey harness exist before activation.

## Validation gates

Run the manifest validator in CI, registration, or admin dry-run before enabling a scenario beyond local dev; report rule id, severity, manifest path, owner, and remediation.

Minimum fatal checks:
- `scenario_key` matches a canonical `Scenario` record; contract hash/version stored before pilot/GA activation.
- Step, action, adapter, presenter, policy, trusted invocation, internal API handlers, and tests match manifest declarations.
- Internal APIs are Web/Admin-only; chat neither declares nor consumes `step_interventions`.
- Handoffs declare downstream owner, policy key, and receipt requirement.
- `event_registry.producers` and `event_registry.consumers` never route shared consumers to scenario internal events; standard event payloads are refs-only with deterministic idempotency.
- P0/P1 writes declare evidence records; projection field changes have a projection review record.

Rerun the integration-lock verifier after any Owner authorization, execution, persistence, or migration change (an unchanged hash indicates a lock-coverage defect unless the change is provably outside the release's executable path). Timeboxed migration bridges may warn during pilot only if not exposed as shared surface contracts.

## Registry loader expectations

Host-owned registry loader behavior:
- Load approved modules at deploy/boot only (never from user input or per-request dynamic code) and fail fast on fatal validation findings.
- Keep YAML/TS contracts declarative; executable bindings come from TS registries.
- Register a descriptor with scenario identity, contract hash, capabilities, handlers, actions, adapters, presenters, policies, handoffs, event registry, and validation report.
- Resolve worker handlers from canonical run identity + stored contract hash; expose only standard adapters/presenters to shared surfaces; dispatch verified scenario-private operations via the trusted invocation registry with exact manifest route/operation binding.
- Mount internal APIs for declared Web/Admin surfaces only; keep disabled modules available solely for replay, rollback, or controlled migration.

## Standard API closure

Concrete scenarios fit the host workflow API/adapter closure: discovery (scenario/capability list & detail), start requirements (read/preview/start), run lifecycle (start/detail/timeline), action commands (approve/reject/retry/cancel/suppress/confirm/create declared handoff with expected versions), artifact preview (by exposure level), handoff ledger (request/receipt), dashboard (safe cards/summaries/links), chat citation (eligible package only), admin governance (validate/publish/enable/disable/rebuild/evidence), and worker runtime (claim/complete/fail from canonical identity).

Scenario-specific APIs are restricted to declared Web/Admin internal APIs and cannot become chat, mobile, forum, RAG, notification, public-link, external-client, or worker-dispatch contracts.

## Required runtime files

```txt
packages/<scenario-key>-scenario/
  scenario.manifest.yaml
  src/module.ts
  src/repositories.ts
  src/registry.ts
  src/handlers/*.ts
  src/actions/*.ts
  src/adapters/*.ts
  src/presenters.ts
  src/policies.ts
  tests/<scenario-key>.journey.test.ts
```

`module.ts` wires repositories, handlers, presenters, adapters, and policies into the concrete workflow. Do not copy host registry loader, route, worker, outbox, or downstream owner code into the scenario folder (see `docs/context/workflow/implementation-skeleton.md`). Copy the lightweight TS stubs under `src/` and `tests/`, then rename keys, imports, bindings, and fixtures to host conventions.

## Minimal manifest skeleton

```yaml
manifest_version:
scenario_key:
scenario_record:
  display_name:
  required_status:
  owner_team:
  policy_version:
owner:
launch_phase:
allowed_user_classes: []

capabilities:
  - capability_key:
    label:
    description:
    enablement_policy:
    entrypoints: []

scenario_data:
  context_ref_types: []
  run_start_requirements: []
  step_interventions: []

artifact_policy:
  artifact_types: []
  exposure_levels:
    L0: []
    L1: []
    L2: []
    L3: []
    L4: []
  handoff_eligible:
    public_draft: []
    indexing: []

action_availability:
  shared_actions: []
  scenario_actions: []
  expected_version_required: true

handoffs:
  - handoff_type:
    source_artifact_types: []
    requested_purposes: []
    downstream_owner:
    policy_key:
    receipt_required: true
    handoff_key: stable_handoff_key
    source_context_ref_types:
      - namespace: owner.namespace
        object_type: canonical_object_type
    materialization_mode: workflow_step_complete_v1

surface_mapping:
  chat_workflow_control:
  chat_dashboard_summary:
  chat_citation:
  web_domain_workbench:
  web_run_workbench:
  mobile_dashboard:
  forum_publication:
  rag_knowledge:
  notification_push:
  admin_operator:

internal_api:
  routes: []

event_registry:
  standard_workflow_events: []
  scenario_internal_events: []
  event_payload_policy:
    signal_version: 1
    body: no_body
    pii: no_pii
    status_in_payload: false
    presenter_output_in_payload: false
    idempotency_key: "{event_type}:{aggregate_id}:{aggregate_version}"
  producers: {}
  consumers: {}

governance:
  admin_actions: []
  rollback:
  projection_review_required:
  evidence_records: []
  outbox_events: []

verification:
  deterministic_tests: []
  journey_harness:
```

Every handoff declares `materialization_mode`, a stable `handoff_key`, and at least one source type; activation also requires the host to enable `workflow_handoff_materialization_v1`. The validator fails closed on an omitted mode (`WF-MAN-043`), missing key/source/capability or duplicate key (`WF-MAN-044`–`WF-MAN-047`), and unknown or null mode (`WF-MAN-048`).
