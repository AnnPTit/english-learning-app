import { readAnswers, type VocabAnswers } from "@/lib/vocab-grading";
import { checkGrade, checkLesson, type VocabGrade, type VocabLesson } from "@/lib/vocab-types";

/**
 * Đọc một dòng VocabSession thành dữ liệu để hiển thị.
 *
 * Tách khỏi `vocab-store.ts` để kiểm thử được mà không cần database. Phần nào
 * hỏng thì trả `null` cho riêng phần đó kèm cờ báo, không ném lỗi: bài học và
 * kết quả chấm đều do AI sinh ra nên một bản ghi cũ hoàn toàn có thể không còn
 * đúng cấu trúc, và một buổi hỏng không được làm sập cả trang.
 */

export type VocabSourceValue = "APP" | "IMPORT";

/** Dữ liệu thô của một dòng VocabSession, đã đưa về kiểu thuần. */
export type SessionRow = {
  id: string;
  createdAt: string;
  gradedAt: string | null;
  title: string;
  lessonJson: string;
  answersJson: string | null;
  gradeJson: string | null;
  score: number | null;
  lessonSource: string;
  gradeSource: string | null;
  practiceOfId: string | null;
  durationSec: number | null;
};

export type SessionDetail = {
  id: string;
  createdAt: string;
  gradedAt: string | null;
  title: string;
  lesson: VocabLesson | null;
  /** Bài học lưu trong database không đọc được hoặc không còn đúng cấu trúc. */
  lessonBroken: boolean;
  answers: VocabAnswers | null;
  grade: VocabGrade | null;
  /** Đã có kết quả chấm nhưng không đọc được. */
  gradeBroken: boolean;
  score: number | null;
  lessonSource: VocabSourceValue;
  gradeSource: VocabSourceValue | null;
  practiceOfId: string | null;
  /** Thời gian làm bài tính bằng giây, rỗng nếu chưa đo được. */
  durationSec: number | null;
};

function parseJsonSafely(json: string | null): unknown {
  if (!json) return undefined;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function toSource(value: unknown): VocabSourceValue {
  return value === "IMPORT" ? "IMPORT" : "APP";
}

export function parseSessionDetail(row: SessionRow): SessionDetail {
  const rawLesson = parseJsonSafely(row.lessonJson);
  const lesson = checkLesson(rawLesson).ok ? (rawLesson as VocabLesson) : null;

  const rawGrade = parseJsonSafely(row.gradeJson);
  const grade = checkGrade(rawGrade).ok ? (rawGrade as VocabGrade) : null;

  const rawAnswers = parseJsonSafely(row.answersJson);

  return {
    id: row.id,
    createdAt: row.createdAt,
    gradedAt: row.gradedAt,
    title: row.title,
    lesson,
    lessonBroken: lesson === null,
    // `readAnswers` chịu được dữ liệu thiếu, câu nào vắng thì coi như bỏ trống.
    answers: rawAnswers === undefined ? null : readAnswers(rawAnswers),
    grade,
    // Chưa chấm thì không phải là hỏng, chỉ là chưa có.
    gradeBroken: row.gradeJson !== null && grade === null,
    score: row.score,
    lessonSource: toSource(row.lessonSource),
    gradeSource: row.gradeSource === null ? null : toSource(row.gradeSource),
    practiceOfId: row.practiceOfId,
    durationSec: row.durationSec,
  };
}
