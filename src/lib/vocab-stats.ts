import { addDays, todayDateString, vnDateString } from "@/lib/date";
import { POINTS_PER_OBJECTIVE_ITEM, summarizeGrade } from "@/lib/vocab-grading";
import { formatDurationWords } from "@/lib/vocab-timer";
import { checkGrade, ITEMS_PER_PART, WRITING_MAX_SCORE, type VocabGrade } from "@/lib/vocab-types";

/**
 * Thống kê kết quả học từ vựng.
 *
 * Toàn bộ phép tính nằm ở đây, là hàm thuần, để kiểm thử được mà không cần
 * database. `vocab-store.ts` chỉ việc đọc các buổi đã chấm rồi chuyển vào.
 *
 * Mốc ngày tính theo giờ Việt Nam, giống lịch sử học, vì container chạy UTC.
 */

/** Một buổi học đã chấm, đọc thẳng từ database. */
export type StatsRow = {
  id: string;
  title: string;
  createdAt: string;
  score: number;
  gradeJson: string | null;
  durationSec: number | null;
};

export type TrendPoint = { id: string; title: string; date: string; score: number };

export type PartStat = {
  key: "multipleChoice" | "fillBlanks" | "writing";
  label: string;
  /** Điểm trung bình của phần này, làm tròn một chữ số thập phân. */
  average: number;
  max: number;
  /** Tỉ lệ điểm trung bình trên điểm tối đa, từ 0 đến 100. */
  percent: number;
};

export type DayStat = { date: string; sessions: number; durationSec: number };

export type VocabStats = {
  gradedCount: number;
  averageScore: number | null;
  bestScore: number | null;
  learnedWords: number;
  totalDurationSec: number;
  /** Số buổi có đo thời gian. Buổi làm trước khi có đồng hồ thì không có. */
  timedCount: number;
  averageDurationSec: number | null;
  trend: TrendPoint[];
  /** Số buổi đọc được kết quả chấm chi tiết, làm mẫu cho `parts`. */
  partSampleSize: number;
  parts: PartStat[];
  daily: DayStat[];
};

/** Số bài gần nhất vẽ trên biểu đồ điểm. */
export const TREND_SIZE = 20;
/** Số ngày gần nhất vẽ trên biểu đồ thời gian học. */
export const DAILY_RANGE = 14;

const PART_MAX = {
  multipleChoice: ITEMS_PER_PART * POINTS_PER_OBJECTIVE_ITEM,
  fillBlanks: ITEMS_PER_PART * POINTS_PER_OBJECTIVE_ITEM,
  writing: ITEMS_PER_PART * WRITING_MAX_SCORE,
} as const;

const PART_LABEL = {
  multipleChoice: "Chọn đáp án",
  fillBlanks: "Điền từ",
  writing: "Đặt câu",
} as const;

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function readGrade(json: string | null): VocabGrade | null {
  if (!json) return null;
  try {
    const value = JSON.parse(json);
    return checkGrade(value).ok ? (value as VocabGrade) : null;
  } catch {
    return null;
  }
}

/**
 * Gom thống kê từ các buổi đã chấm.
 *
 * Không giả định thứ tự đầu vào, tự sắp theo thời gian tạo. Kết quả chấm hỏng
 * chỉ bị bỏ khỏi phần điểm theo từng phần, vẫn được tính vào điểm tổng vì cột
 * `score` đã lưu riêng.
 */
export function buildVocabStats(
  rows: StatsRow[],
  learnedWords: number,
  today: string = todayDateString(),
): VocabStats {
  const ordered = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const scores = ordered.map((row) => row.score);

  const timed = ordered.filter((row) => row.durationSec !== null && row.durationSec > 0);
  const totalDurationSec = timed.reduce((sum, row) => sum + (row.durationSec ?? 0), 0);

  const trend = ordered.slice(-TREND_SIZE).map((row) => ({
    id: row.id,
    title: row.title,
    date: vnDateString(row.createdAt),
    score: row.score,
  }));

  const sums = { multipleChoice: 0, fillBlanks: 0, writing: 0 };
  let partSampleSize = 0;
  for (const row of ordered) {
    const grade = readGrade(row.gradeJson);
    if (!grade) continue;
    const summary = summarizeGrade(grade);
    sums.multipleChoice += summary.multipleChoice;
    sums.fillBlanks += summary.fillBlanks;
    sums.writing += summary.writing;
    partSampleSize += 1;
  }

  const parts: PartStat[] =
    partSampleSize === 0
      ? []
      : (["multipleChoice", "fillBlanks", "writing"] as const).map((key) => {
          const average = sums[key] / partSampleSize;
          return {
            key,
            label: PART_LABEL[key],
            average: roundTo(average, 1),
            max: PART_MAX[key],
            percent: Math.round((average / PART_MAX[key]) * 100),
          };
        });

  const firstDay = addDays(today, -(DAILY_RANGE - 1));
  const daily: DayStat[] = Array.from({ length: DAILY_RANGE }, (_, index) => ({
    date: addDays(firstDay, index),
    sessions: 0,
    durationSec: 0,
  }));
  const byDate = new Map(daily.map((day) => [day.date, day]));
  for (const row of ordered) {
    const day = byDate.get(vnDateString(row.createdAt));
    if (!day) continue;
    day.sessions += 1;
    day.durationSec += row.durationSec ?? 0;
  }

  return {
    gradedCount: ordered.length,
    averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    bestScore: scores.length ? Math.max(...scores) : null,
    learnedWords,
    totalDurationSec,
    timedCount: timed.length,
    averageDurationSec: timed.length ? Math.round(totalDurationSec / timed.length) : null,
    trend,
    partSampleSize,
    parts,
    daily,
  };
}

/** Làm tròn lên một mốc dễ đọc cho trục, ví dụ 7 thành 10, 23 thành 50. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 5) return 5;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) {
    if (step * magnitude >= value) return step * magnitude;
  }
  return 10 * magnitude;
}

/** Mô tả một ngày cho hộp số liệu và bảng, ví dụ "12 phút · 2 bài". */
export function describeDay(day: DayStat): string {
  if (day.sessions === 0) return "Không làm bài nào";
  const time = day.durationSec > 0 ? formatDurationWords(day.durationSec) : "chưa đo thời gian";
  return `${time} · ${day.sessions} bài`;
}
