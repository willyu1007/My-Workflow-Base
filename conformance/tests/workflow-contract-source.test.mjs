import assert from "node:assert/strict";
import test from "node:test";
import { parseBlobBatch } from "../scripts/compute-workflow-contract-source-hash.mjs";

test("BA-46 a truncated second Git blob cannot pass a contract source check", () => {
  const header = "0".repeat(40) + " blob 5\n";
  // Five bytes including a multibyte character, a line break and a NUL.
  const blob = Buffer.from(header + "文\n\0\n");
  const response = Buffer.concat([blob, blob.subarray(0, -2)]);
  assert.throws(() => parseBlobBatch(response, ["first", "second"]), /truncated.*second/u);
});
