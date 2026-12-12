import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import addFormats from "ajv-formats";
import Ajv2020 from "ajv/dist/2020.js";

const read = url => JSON.parse(readFileSync(url, "utf8"));
const root = new URL("../../templates/host-runtime/packages/workflow-contracts/schemas/", import.meta.url);
const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
for (const name of readdirSync(root)) {
  if (name.endsWith(".schema.json")) ajv.addSchema(read(new URL(name, root)));
}

export function fixture(name) {
  return read(new URL(`../fixtures/scenario-${name}.valid.json`, import.meta.url));
}

// A structural pass can still be rejected by a semantic codec.
export function assertSchema(name, input, expected) {
  const validate = ajv.getSchema(`https://morethan.local/contracts/${name}.schema.json`);
  assert.ok(validate, `Missing schema: ${name}`);
  assert.equal(validate(input), expected, `${name}: ${JSON.stringify(validate.errors)}`);
}
