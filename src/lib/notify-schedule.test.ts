import assert from "node:assert/strict";
import { test } from "node:test";
import { dueJobs, msUntilNextMinute, vnMinuteKey } from "@/lib/notify-schedule.mjs";

test("vnMinuteKey tinh theo gio Viet Nam", () => {
  assert.equal(vnMinuteKey(new Date("2026-12-14T02:00:30Z")), "2026-12-14T09:00");
  assert.equal(vnMinuteKey(new Date("2026-12-14T17:05:00Z")), "2026-12-15T00:05");
});

test("dueJobs luon co nhac rieng le, chi them ban tong hop luc 9:00 va 16:30 gio VN", () => {
  assert.deepEqual(dueJobs(new Date("2026-12-14T01:59:59Z")), ["reminders"]);
  assert.deepEqual(dueJobs(new Date("2026-12-14T02:00:00Z")), ["reminders", "summary"]);
  assert.deepEqual(dueJobs(new Date("2026-12-14T02:00:59Z")), ["reminders", "summary"]);
  assert.deepEqual(dueJobs(new Date("2026-12-14T02:01:00Z")), ["reminders"]);
  assert.deepEqual(dueJobs(new Date("2026-12-14T09:30:10Z")), ["reminders", "summary"]);
  assert.deepEqual(dueJobs(new Date("2026-12-14T16:30:00Z")), ["reminders"]);
});

test("msUntilNextMinute cho thoi gian cho toi dau phut ke tiep", () => {
  assert.equal(msUntilNextMinute(new Date("2026-12-14T02:00:00.000Z")), 60_050);
  assert.equal(msUntilNextMinute(new Date("2026-12-14T02:00:59.900Z")), 150);
});
