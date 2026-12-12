import assert from "node:assert/strict";
import test from "node:test";
import {
  assertPrepareScenarioProtectedInteractionExchangeV1,
  assertPrepareScenarioProtectedInteractionInputV1,
  assertReadScenarioProtectedDetailExchangeV1,
  assertScenarioProtectedContentCommitCompositionV1,
  assertScenarioProtectedDisplayLeaseV1,
} from "@host/workflow-contracts";
import { assertSchema, fixture } from "./scenario-fixtures.mjs";

const domain = fixture("domain-action-d1");
const { contract, carrier } = fixture("protected-interaction-e1");
const prepare = fixture("protected-interaction-e2");
const prepared = prepare.results[0].prepared_content;
const { committed_content: committed } = fixture("protected-interaction-e3");
const read = fixture("protected-interaction-e4");

function carrierContext(scope, requestHash, bindingHash) {
  return {
    carrier_scope: scope,
    protected_field_key: contract.protected_field_key,
    request_identity_hash: requestHash,
    workspace_ref: structuredClone(domain.step_assertion.workspace_ref),
    principal_binding_hash: "7".repeat(64),
    scenario_key: contract.scenario_key,
    action_key: contract.action_key,
    surface_key: "example.web",
    verified_keyed_binding_hash: bindingHash,
  };
}

function preparedContext(contentKind) {
  return {
    protected_content_ref: prepared.protected_content_ref,
    protected_content_version: prepared.protected_content_version,
    protected_field_key: contract.protected_field_key,
    content_kind: contentKind,
    accepted_carrier_binding_hash: prepare.input.carrier_binding.keyed_binding_hash,
    request_identity_hash: "e".repeat(64),
    verified_keyed_integrity_hash: prepared.keyed_integrity_hash,
    issued_at: prepared.issued_at,
    expires_at: prepared.expires_at,
  };
}

function prepareContext() {
  return {
    request_identity_hash: "e".repeat(64),
    carrier_binding_verification: carrierContext("prepare_input", "e".repeat(64), prepare.input.carrier_binding.keyed_binding_hash),
    prepared_content_verification: preparedContext(contract.content_kind),
    action_prepare_context: {
      scenario_key: domain.contract.scenario_key,
      ingress_key: "example.web",
      principal_binding_hash: "7".repeat(64),
      target_principal_binding_hash: "7".repeat(64),
      workspace_ref: structuredClone(domain.step_assertion.workspace_ref),
      target_workspace_ref: structuredClone(domain.step_assertion.workspace_ref),
      target_ref: prepare.input.action_prepare.target_ref,
      target_ref_class: domain.contract.target_ref_class,
      current_expected_version: prepare.input.action_prepare.expected_version,
      input_schema_key: domain.contract.input_schema_key,
      input_schema_version: domain.contract.input_schema_version,
      assert_action_input: value => assert.deepEqual(value, { example_mode: "neutral" }),
    },
  };
}

function assertPrepare(context) {
  assertPrepareScenarioProtectedInteractionExchangeV1(
    contract, domain.contract, prepare.input, prepare.results[0], carrier, context,
  );
}

test("BA-21 accepts a carrier bound to the original protected prepare request", () => {
  assert.doesNotThrow(() => assertPrepare(prepareContext()));
});

test("BA-22 控制 envelope 内直接夹带 protected body 被拒绝", () => {
  const input = structuredClone(prepare.input);
  input.action_prepare.action_input.body = "redacted";
  assertSchema("prepare-scenario-protected-interaction-input-v1", input, false);
  assert.throws(() => assertPrepareScenarioProtectedInteractionInputV1(input));
});

test("BA-23 替换 principal 的 protected carrier 被拒绝", () => {
  const context = prepareContext();
  context.carrier_binding_verification.principal_binding_hash = "8".repeat(64);
  assert.throws(() => assertPrepare(context), { code: "carrier_request_context_mismatch" });
});

const binding = domain.execution_bindings[0];

function commitContext() {
  return {
    submit_context: {
      submit_token: domain.submit_inputs[0].client_echo.submit_token,
      scenario_key: domain.contract.scenario_key,
      action_key: domain.contract.action_key,
      principal_binding_hash: "7".repeat(64),
      submit_context_expires_at: prepared.expires_at,
      now: "2026-08-05T00:03:00.000Z",
    },
    resolved_prepared_content: preparedContext(prepared.content_kind),
    execution_path_verification: {
      driver: "scenario_direct_empty_v1",
      submit_context_ref: structuredClone(binding.effect_identity.submit_context_ref),
    },
    commit_verification: {
      scenario_key: binding.effect_identity.scenario_key,
      action_key: binding.effect_identity.action_key,
      request_identity_hash: "e".repeat(64),
      accepted_carrier_binding_hash: prepare.input.carrier_binding.keyed_binding_hash,
      canonical_payload_hash: binding.canonical_payload_hash,
      protected_content_ref: committed.protected_content_ref,
      prepared_content_version: committed.prepared_content_version,
      committed_content_version: committed.committed_content_version,
      content_kind: committed.content_kind,
      verified_keyed_integrity_hash: committed.keyed_integrity_hash,
      committed_at: committed.committed_at,
    },
  };
}

function assertCommit(result, context) {
  const action = { ...domain.contract, driver: binding.effect_identity.driver };
  assertScenarioProtectedContentCommitCompositionV1(
    contract, action, domain.submit_inputs[0], prepared, binding, result, committed, context,
  );
}

test("BA-24 一次合法 prepared → committed 返回正确控制状态", () => {
  assert.doesNotThrow(() => assertCommit(domain.execution_results[0], commitContext()));
});

test("BA-25 unknown execution 不能被解释为 committed 内容", () => {
  const context = commitContext();
  delete context.commit_verification;
  assert.throws(() => assertCommit(domain.execution_results[3], context), { code: "commit_without_committed_effect" });
});

test("BA-26 显示lease有效窗口超过60秒时被codec拒绝（格式时限校验）", () => {
  const lease = structuredClone(read.results[0].display_lease);
  lease.expires_at = "2026-08-05T00:03:00.001Z";
  assertSchema("scenario-protected-display-lease-v1", lease, true);
  assert.throws(() => assertScenarioProtectedDisplayLeaseV1(lease), { code: "invalid_lifetime" });
});

test("BA-27 只有 locator 而没有当前资格不能读取 protected body", () => {
  const bindingHash = read.results[0].carrier_binding.keyed_binding_hash;
  const withoutLocatorVerification = {
    now: "2026-08-05T00:02:30.000Z",
    carrier_binding_verification: carrierContext("read_output", "9".repeat(64), bindingHash),
    decrypted_content_verification: {
      protected_content_ref: committed.protected_content_ref,
      protected_content_version: committed.committed_content_version,
      protected_field_key: contract.protected_field_key,
      content_kind: committed.content_kind,
      read_carrier_binding_hash: bindingHash,
      request_identity_hash: "9".repeat(64),
      verified_keyed_integrity_hash: committed.keyed_integrity_hash,
    },
  };
  assert.throws(() => assertReadScenarioProtectedDetailExchangeV1(
    contract, read.locator, read.input, committed, read.results[0], carrier, withoutLocatorVerification,
  ), { code: "invalid_object" });
});
