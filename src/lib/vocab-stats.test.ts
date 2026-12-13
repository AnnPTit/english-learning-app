import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVocabStats, DAILY_RANGE, describeDay, niceCeil, TREND_SIZE, type StatsRow } from "@/lib/vocab-stats";
import { checkGrade, type VocabGrade } from "@/lib/vocab-types";

/** Ket qua cham hop le: dung `mc` cau trac nghiem, `fill` cau dien tu, moi cau viet `writing` diem. */
function makeGrade(mc: number, fill: number, writing: number): VocabGrade {
  const grade: VocabGrade = {
    score: mc * 5 + fill * 5 + writing * 5,
    summary: "Tot",
    multipleChoice: Array.from({ length: 5 }, (_, i) => ({ correct: i < mc, feedback: "" })),
    fillBlanks: Array.from({ length: 5 }, (_, i) => ({ correct: i < fill, expected: "x", feedback: "" })),
    writing: Array.from({ length: 5 }, () => ({ score: writing, errors: [], suggested: "", feedback: "" })),
  };
  assert.equal(checkGrade(grade).ok, true);
  return grade;
}

function makeRow(overrides: Partial<StatsRow> = {}): StatsRow {
  return {
    id: "s1",
    title: "Bai hoc",
    createdAt: "2026-12-12T03:00:00.000Z",
    score: 70,
    gradeJson: JSON.stringify(makeGrade(4, 3, 8)),
    durationSec: 600,
    ...overrides,
  };
}

const TODAY = "2026-12-13";

test("khong co buoi nao thi tra ve thong ke rong", () => {
  const stats = buildVocabStats([], 0, TODAY);
  assert.equal(stats.gradedCount, 0);
  assert.equal(stats.averageScore, null);
  assert.equal(stats.bestScore, null);
  assert.equal(stats.averageDurationSec, null);
  assert.deepEqual(stats.parts, []);
  assert.equal(stats.trend.length, 0);
  assert.equal(stats.daily.length, DAILY_RANGE);
  assert.ok(stats.daily.every((day) => day.sessions === 0));
});

test("diem trung binh, diem cao nhat va thoi gian chi tinh buoi co do", () => {
  const stats = buildVocabStats(
    [
      makeRow({ id: "a", score: 60, durationSec: 300 }),
      makeRow({ id: "b", score: 91, durationSec: null }),
      makeRow({ id: "c", score: 80, durationSec: 900 }),
    ],
    42,
    TODAY,
  );
  assert.equal(stats.gradedCount, 3);
  assert.equal(stats.averageScore, 77);
  assert.equal(stats.bestScore, 91);
  assert.equal(stats.learnedWords, 42);
  assert.equal(stats.timedCount, 2);
  assert.equal(stats.totalDurationSec, 1_200);
  assert.equal(stats.averageDurationSec, 600);
});

test("bieu do diem sap theo thoi gian va chi giu cac bai gan nhat", () => {
  const rows = Array.from({ length: TREND_SIZE + 5 }, (_, i) =>
    makeRow({
      id: `s${i}`,
      score: i,
      createdAt: new Date(Date.UTC(2026, 10, 1 + i, 3)).toISOString(),
    }),
  ).reverse();
  const { trend } = buildVocabStats(rows, 0, TODAY);
  assert.equal(trend.length, TREND_SIZE);
  assert.equal(trend[0].id, "s5");
  assert.equal(trend.at(-1)?.id, `s${TREND_SIZE + 4}`);
});

test("diem theo tung phan tinh trung binh va bo qua ket qua cham hong", () => {
  const stats = buildVocabStats(
    [
      makeRow({ gradeJson: JSON.stringify(makeGrade(5, 4, 10)) }),
      makeRow({ gradeJson: JSON.stringify(makeGrade(3, 2, 6)) }),
      makeRow({ gradeJson: "{hong" }),
    ],
    0,
    TODAY,
  );
  assert.equal(stats.partSampleSize, 2);
  const [mc, fill, writing] = stats.parts;
  assert.deepEqual(
    [mc.key, mc.average, mc.max, mc.percent],
    ["multipleChoice", 20, 25, 80],
  );
  assert.deepEqual([fill.average, fill.percent], [15, 60]);
  assert.deepEqual([writing.average, writing.max, writing.percent], [40, 50, 80]);
});

test("gom theo ngay gio Viet Nam trong 14 ngay gan nhat", () => {
  const stats = buildVocabStats(
    [
      // 18 gio UTC ngay 12 la 1 gio sang ngay 13 o Viet Nam.
      makeRow({ createdAt: "2026-12-12T18:00:00.000Z", durationSec: 120 }),
      makeRow({ createdAt: "2026-12-13T02:00:00.000Z", durationSec: 180 }),
      makeRow({ createdAt: "2026-12-12T03:00:00.000Z", durationSec: null }),
      // Qua cu, nam ngoai khoang ve bieu do.
      makeRow({ createdAt: "2026-11-01T03:00:00.000Z", durationSec: 999 }),
    ],
    0,
    TODAY,
  );
  assert.equal(stats.daily[0].date, "2026-11-30");
  const today = stats.daily.at(-1);
  assert.deepEqual(today, { date: TODAY, sessions: 2, durationSec: 300 });
  assert.deepEqual(stats.daily.at(-2), { date: "2026-12-12", sessions: 1, durationSec: 0 });
});

test("niceCeil lam tron len moc de doc", () => {
  assert.equal(niceCeil(0), 5);
  assert.equal(niceCeil(3), 5);
  assert.equal(niceCeil(7), 10);
  assert.equal(niceCeil(23), 50);
  assert.equal(niceCeil(100), 100);
  assert.equal(niceCeil(101), 200);
});

test("describeDay noi ro ngay khong hoc va ngay chua do thoi gian", () => {
  assert.equal(describeDay({ date: TODAY, sessions: 0, durationSec: 0 }), "Không làm bài nào");
  assert.equal(describeDay({ date: TODAY, sessions: 2, durationSec: 0 }), "chưa đo thời gian · 2 bài");
  assert.equal(describeDay({ date: TODAY, sessions: 1, durationSec: 720 }), "12 phút · 1 bài");
});
