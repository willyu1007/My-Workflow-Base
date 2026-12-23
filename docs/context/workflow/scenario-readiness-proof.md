# Workflow scenario readiness proof

A new scenario plugs in only if it needs zero new shared chat/mobile/forum/RAG/notification/search/vector/PPR/external APIs.

## Seed vs non-education proof

| Dimension | `learning-review` (seed example) | `support-case-resolution` (non-education proof) |
|---|---|---|
| Capability / entrypoint | `work_item_review` / `review_submission` | `case_triage_and_response` / `draft_response_plan` |
| Context refs | `participant_group`, `work_item`, `rubric_or_policy`, `submission_ref` | `support_case`, `customer_account`, `policy_article`, `prior_resolution_ref` |
| Web interventions | manual correction, override, re-evaluation | adjust classification, edit plan, override escalation |
| Artifacts | `review_summary`, `feedback_report`, `evidence_notes` | `case_summary`, `response_plan`, `risk_note` |
| Handoffs | `public_draft`, `indexing`, `notification` | `indexing`, `notification`, `external_delivery` |
| Shared closure | `Scenario`, `DomainContextResolver`, `WorkflowRuntimePort`, `ChatWorkflowAdapter`, `workflow.*`, handoff request/receipt | Same — zero scenario-specific shared APIs |

## Per-scenario delta
- **Allowed**: canonical `Scenario` + contract hash, manifest/TS contract, capabilities/entrypoints, context ref types/resolver keys, step/action handlers, adapters/presenters, policies, scenario-internal events, repos, journey fixtures.
- **Forbidden**: new shared product APIs, `{scenario_key}.*` in shared consumers, bodies in outbox/handoff, direct downstream writes, workflow-owned canonical domain objects, chat step interventions/reminders, dashboard knowledge-indexing buttons, executable queue payloads, unregistered handlers, or skipping projection review.

Base passes when both scenarios fit the five base modules, canonical identity chain, API/adapter closure, validator/loader rules, handoff contract, and refs-only `workflow.*` events without editing shared product-surface APIs.
