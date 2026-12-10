import assert from "node:assert/strict";
import { test } from "node:test";
import { vnDateString } from "@/lib/date";

test("vnDateString doi mot thoi diem sang ngay lich theo gio Viet Nam", () => {
  assert.equal(vnDateString("2026-12-09T16:30:00Z"), "2026-12-09");
  assert.equal(vnDateString("2026-12-09T17:30:00Z"), "2026-12-10");
});
