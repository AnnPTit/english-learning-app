import type { AcceptResult } from "@/lib/cloudflare-ai";
import { checkLesson, normalizeLesson, validLesson, type VocabLesson } from "@/lib/vocab-types";

/**
 * Ghép bài luyện tập: năm từ lấy nguyên văn từ buổi học gốc, phần bài tập lấy
 * từ model.
 *
 * Model chỉ được giao phần sinh câu hỏi. Nếu nó tự ý trả thêm `words` thì phần
 * đó bị bỏ qua, nên một bài luyện tập không bao giờ đổi từ, đổi nghĩa hay đổi
 * phiên âm so với buổi gốc.
 */

const PRACTICE_PREFIX = "Luyện tập: ";

/**
 * Tiêu đề bài luyện tập, do code đặt chứ không hỏi model.
 *
 * Luyện tập của một bài luyện tập không chồng thêm tiền tố, nếu không tiêu đề
 * sẽ dài dần thành "Luyện tập: Luyện tập: ...".
 */
export function practiceTitle(originalTitle: string): string {
  const base = originalTitle.startsWith(PRACTICE_PREFIX)
    ? originalTitle.slice(PRACTICE_PREFIX.length)
    : originalTitle;
  return `${PRACTICE_PREFIX}${base.trim()}`;
}

/** Các câu hỏi của buổi gốc, gửi kèm prompt để model tránh lặp lại. */
export function previousQuestions(lesson: VocabLesson): string[] {
  return [
    ...lesson.multipleChoice.map((item) => item.question),
    ...lesson.fillBlanks.map((item) => item.sentence),
  ];
}

/**
 * Kiểm tra phần bài tập model trả về rồi ghép thành một bài học hoàn chỉnh.
 *
 * Dùng đúng `normalizeLesson` và `checkLesson` của luồng sinh bài mới, không
 * viết bộ luật thứ hai: hai đường mà hai bộ luật thì sớm muộn một bên nhận dữ
 * liệu mà bên kia từ chối.
 */
export function acceptPracticeExercises(
  raw: unknown,
  original: VocabLesson,
): AcceptResult<VocabLesson> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, problem: "dữ liệu không phải JSON object" };
  }

  const exercises = raw as Record<string, unknown>;
  const merged = normalizeLesson({
    title: practiceTitle(original.title),
    // Năm từ của buổi gốc, không nhận `words` do model trả về.
    words: original.words,
    multipleChoice: exercises.multipleChoice,
    fillBlanks: exercises.fillBlanks,
    writingPrompts: exercises.writingPrompts,
  });

  if (!validLesson(merged)) {
    const check = checkLesson(merged);
    return { ok: false, problem: check.ok ? "sai cấu trúc" : check.errors.slice(0, 3).join("; ") };
  }
  return { ok: true, value: merged };
}
