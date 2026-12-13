import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createTimer,
  elapsedOf,
  formatDuration,
  formatDurationWords,
  MAX_DURATION_SEC,
  parseTimerElapsed,
  pauseTimer,
  resumeTimer,
  sanitizeDurationSec,
  timerKey,
  toDurationSec,
} from "@/lib/vocab-timer";

test("dong ho cong don qua nhieu doan chay va bo qua luc dung", () => {
  let timer = createTimer();
  timer = resumeTimer(timer, 1_000);
  assert.equal(elapsedOf(timer, 31_000), 30_000);

  timer = pauseTimer(timer, 31_000);
  // Luc dung, thoi gian troi qua khong duoc tinh.
  assert.equal(elapsedOf(timer, 500_000), 30_000);

  timer = resumeTimer(timer, 500_000);
  timer = pauseTimer(timer, 510_000);
  assert.equal(elapsedOf(timer, 999_999), 40_000);
});

test("resume hai lan khong lam mat moc bat dau, pause khi dang dung khong doi gi", () => {
  const running = resumeTimer(createTimer(5_000), 100);
  assert.equal(resumeTimer(running, 9_000), running);
  const paused = createTimer(5_000);
  assert.equal(pauseTimer(paused, 9_000), paused);
});

test("dong ho he thong bi chinh lui thi khong tru bot thoi gian", () => {
  const timer = resumeTimer(createTimer(10_000), 50_000);
  assert.equal(elapsedOf(timer, 40_000), 10_000);
});

test("toDurationSec lam tron giay va loai gia tri vo ly", () => {
  assert.equal(toDurationSec(61_400), 61);
  assert.equal(toDurationSec(0), null);
  assert.equal(toDurationSec(300), null);
  assert.equal(toDurationSec(Number.NaN), null);
  assert.equal(toDurationSec((MAX_DURATION_SEC + 1) * 1000), null);
});

test("sanitizeDurationSec chi nhan so nguyen trong khoang hop le", () => {
  assert.equal(sanitizeDurationSec(125), 125);
  assert.equal(sanitizeDurationSec(0), null);
  assert.equal(sanitizeDurationSec(12.5), null);
  assert.equal(sanitizeDurationSec("125"), null);
  assert.equal(sanitizeDurationSec(MAX_DURATION_SEC + 1), null);
});

test("formatDuration hien thi phut giay va them gio khi can", () => {
  assert.equal(formatDuration(0), "00:00");
  assert.equal(formatDuration(65), "01:05");
  assert.equal(formatDuration(3_725), "1:02:05");
});

test("formatDurationWords noi theo cach tu nhien", () => {
  assert.equal(formatDurationWords(0), "0 phút");
  assert.equal(formatDurationWords(20), "dưới 1 phút");
  assert.equal(formatDurationWords(12 * 60), "12 phút");
  assert.equal(formatDurationWords(3_600), "1 giờ");
  assert.equal(formatDurationWords(3_900), "1 giờ 5 phút");
});

test("parseTimerElapsed chiu duoc du lieu hong", () => {
  assert.equal(parseTimerElapsed(null), 0);
  assert.equal(parseTimerElapsed("abc"), 0);
  assert.equal(parseTimerElapsed("-5"), 0);
  assert.equal(parseTimerElapsed("4200"), 4_200);
  assert.equal(parseTimerElapsed(String(10 ** 12)), MAX_DURATION_SEC * 1000);
});

test("timerKey gan dong ho voi dung mot buoi hoc", () => {
  assert.equal(timerKey("abc"), "vocab-timer-v1-abc");
  assert.notEqual(timerKey("abc"), timerKey("xyz"));
});
