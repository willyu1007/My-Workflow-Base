import assert from "node:assert/strict";
import test from "node:test";
import {
  assertLookupScenarioDomainActionStepBindingExchangeV1,
  assertPrepareScenarioDomainActionResultV1,
  assertResolveScenarioSubjectContextInputV1,
  assertResolveScenarioSubjectContextResultActiveV1,
  assertResolveScenarioSubjectContextResultV1,
  assertScenarioCanonicalBindingPairExchangeV1,
  assertScenarioDomainActionClaimedStepDriverContextV1,
  assertScenarioDomainActionExactReplayV1,
  assertScenarioPresentationResultV1,
  assertScenarioPrivateInvocationV1,
  assertScenarioSafeTextV1,
} from "@host/workflow-contracts";
import { assertSchema, fixture } from "./scenario-fixtures.mjs";

test("BA-08 一份合法invocation envelope通过schema与runtime codec（不验detached签名）", () => {
  const input = fixture("private-invocation");
  assertSchema("scenario-private-invocation-v1", input, true);
  assert.doesNotThrow(() => assertScenarioPrivateInvocationV1(input));
});

test("BA-09 expires_at等于issued_at的invocation被拒绝（格式时限校验）", () => {
  const input = fixture("private-invocation");
  input.request.expires_at = input.request.issued_at;
  assertSchema("scenario-private-invocation-v1", input, true);
  assert.throws(() => assertScenarioPrivateInvocationV1(input));
});

test("BA-10 invocation 注入 principal role 字段被拒绝", () => {
  const input = fixture("private-invocation");
  input.principal.role = "administrator";
  assertSchema("scenario-private-invocation-v1", input, false);
  assert.throws(() => assertScenarioPrivateInvocationV1(input));
});

test("BA-11 一份 canonical binding pair 的 request/result 正确绑定", () => {
  const { request, result } = fixture("canonical-binding-pair");
  assertSchema("scenario-canonical-binding-pair-request-v1", request, true);
  assertSchema("scenario-canonical-binding-pair-result-v1", result, true);
  assert.doesNotThrow(() => assertScenarioCanonicalBindingPairExchangeV1(request, result));
});

test("BA-12 替换 scenario owner ref 的 binding pair 被拒绝", () => {
  const { request, result } = fixture("canonical-binding-pair");
  result.bindings[1].scenario_owner_ref.object_id = "subject_anchor_02";
  assertSchema("scenario-canonical-binding-pair-result-v1", result, true);
  assert.throws(() => assertScenarioCanonicalBindingPairExchangeV1(request, result), { code: "scenario_owner_mismatch" });
});

test("BA-13 一份合法 opaque ready subject context 可被消费", () => {
  const result = fixture("subject-context-provider").resolve_results[0];
  assertSchema("scenario-resolve-subject-context-result-v1", result, true);
  assert.doesNotThrow(() => assertResolveScenarioSubjectContextResultV1(result));
  assert.doesNotThrow(() => assertResolveScenarioSubjectContextResultActiveV1(result, "2026-08-05T10:10:00.000Z"));
});

test("BA-14 用 identity 字段伪造 subject target 被拒绝", () => {
  const input = fixture("subject-context-provider").resolve_input;
  input.subject_context_ref = { namespace: "example", object_type: "item", object_id: "1" };
  assertSchema("scenario-resolve-subject-context-input-v1", input, false);
  assert.throws(() => assertResolveScenarioSubjectContextInputV1(input));
});

test("BA-15 一份单一block kind的ready presentation通过schema与runtime codec", () => {
  const { presentation } = fixture("semantic-presentation");
  const result = {
    status: "ready",
    presentation: { ...presentation, blocks: [presentation.blocks[0]], navigation: [], actions: [] },
  };
  assertSchema("scenario-presentation-result-v1", result, true);
  assert.doesNotThrow(() => assertScenarioPresentationResultV1(result));
});

test("BA-16 safe-copy 中夹带 HTML 被拒绝", () => {
  const text = fixture("presentation-primitives").safe_text;
  text.value = "<strong>unsafe</strong>";
  assertSchema("scenario-safe-text-v1", text, false);
  assert.throws(() => assertScenarioSafeTextV1(text));
});

test("BA-17 一份声明零业务效果的合法prepare结果通过schema与runtime codec", () => {
  const result = fixture("domain-action-d1").prepare_results[0];
  assertSchema("prepare-scenario-domain-action-result-v1", result, true);
  assert.doesNotThrow(() => assertPrepareScenarioDomainActionResultV1(result));
});

test("BA-18 绑定到错误 Step 的 execute 被拒绝", () => {
  const { execution_bindings, execution_results } = fixture("domain-action-d1");
  const previous = execution_bindings[1];
  const wrong = structuredClone(previous);
  wrong.effect_identity.original_workflow_step_ref.object_id = "step_example_02";
  const original = execution_results[1];
  const replay = { ...structuredClone(original), disposition: "replayed" };
  assert.throws(() => assertScenarioDomainActionExactReplayV1(previous, wrong, original, replay), { code: "request_conflict" });
});

test("BA-19 bind 响应丢失后通过 body-free lookup 恢复原 Step", () => {
  const action = fixture("domain-action-d1");
  const { binding_evidence_hash, context_expires_at } = action.step_binding_results[0];
  const stored = {
    workflow_step_ref: structuredClone(action.step_assertion.workflow_step_ref),
    binding_evidence_hash,
    context_expires_at,
  };
  assert.doesNotThrow(() => assertLookupScenarioDomainActionStepBindingExchangeV1(
    action.binding_lookup_input, action.binding_lookup_results[0], stored,
  ));
});

test("BA-20 尚未绑定的 Step 不能被 claim", () => {
  const { claimed_step_driver, step_assertion } = fixture("domain-action-d1");
  assert.throws(() => assertScenarioDomainActionClaimedStepDriverContextV1(claimed_step_driver, {
    binding_published: false,
    workflow_step_ref: structuredClone(step_assertion.workflow_step_ref),
    action_contract_hash: step_assertion.action_contract_hash,
  }), { code: "claim_before_bind" });
});
