import assert from "node:assert/strict";
import { test } from "node:test";
import { niceCeil } from "@/lib/chart-scale";

test("niceCeil lam tron len moc de doc", () => {
  assert.equal(niceCeil(0), 5);
  assert.equal(niceCeil(3), 5);
  assert.equal(niceCeil(7), 10);
  assert.equal(niceCeil(23), 50);
  assert.equal(niceCeil(100), 100);
  assert.equal(niceCeil(101), 200);
});
