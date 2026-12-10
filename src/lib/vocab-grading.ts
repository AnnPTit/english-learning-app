/**
 * Chấm bài từ vựng: phần nào chấm chính xác được bằng code thì code làm, AI chỉ
 * nhận những câu cần đánh giá theo ngữ cảnh. Nhờ vậy prompt chấm ngắn hơn hẳn
 * và tổng điểm luôn cộng đúng.
 *
 * - Part 1 (trắc nghiệm): so chỉ số đáp án, lời giải thích lấy từ trường
 *   `explanation` đã sinh lúc tạo bài.
 * - Part 2 (điền từ): khớp đáp án sau khi chuẩn hoá thì đúng luôn; câu bỏ
 *   trống thì sai luôn; chỉ câu có trả lời nhưng lệch đáp án mới gửi AI xét
 *   xem có phải biến thể hợp lệ không.
 * - Part 3 (đặt câu): AI chấm, trừ câu bỏ trống được 0 điểm ngay.
 */

import { ITEMS_PER_PART, WRITING_MAX_SCORE, type VocabGrade, type VocabLesson } from "@/lib/vocab-types";
import type { AcceptResult } from "@/lib/cloudflare-ai";

export const POINTS_PER_OBJECTIVE_ITEM = 5;

export type VocabAnswers = { multipleChoice: number[]; fillBlanks: string[]; writing: string[] };

/** Những câu cần AI chấm, kèm id để ghép kết quả về đúng vị trí. */
export type AiGradingTask = {
  fillBlanks: { id: number; sentence: string; expected: string; answer: string }[];
  writing: { id: number; term: string; meaningVi: string; prompt: string; answer: string }[];
};

export type AiGradingResult = {
  fillBlanks: Map<number, { correct: boolean; feedback: string }>;
  writing: Map<number, { score: number; errors: string[]; suggested: string; feedback: string }>;
  summary: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textAt(list: unknown, index: number): string {
  const value = Array.isArray(list) ? list[index] : undefined;
  return typeof value === "string" ? value.trim() : "";
}

/** Đọc bài làm từ request, chấp nhận thiếu phần tử (coi như bỏ trống). */
export function readAnswers(raw: unknown): VocabAnswers {
  const source = isRecord(raw) ? raw : {};
  const range = Array.from({ length: ITEMS_PER_PART }, (_, i) => i);
  return {
    multipleChoice: range.map((i) => {
      const value = Array.isArray(source.multipleChoice) ? source.multipleChoice[i] : undefined;
      return Number.isInteger(value) ? (value as number) : -1;
    }),
    fillBlanks: range.map((i) => textAt(source.fillBlanks, i)),
    writing: range.map((i) => textAt(source.writing, i)),
  };
}

/** Bỏ khác biệt hoa thường, khoảng trắng thừa và dấu câu ở hai đầu. */
export function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“”.,!?;:]+|[\s"'“”.,!?;:]+$/g, "");
}

/** Tách bài làm thành phần code đã chấm xong và phần còn phải hỏi AI. */
export function planGrading(lesson: VocabLesson, answers: VocabAnswers) {
  const multipleChoice = lesson.multipleChoice.map((q, i) => {
    const correct = answers.multipleChoice[i] === q.answer;
    const rightOption = `${String.fromCharCode(65 + q.answer)}. ${q.options[q.answer]}`;
    const feedback = correct
      ? q.explanation || "Chính xác."
      : `${answers.multipleChoice[i] < 0 ? "Chưa chọn đáp án. " : ""}Đáp án đúng: ${rightOption}. ${q.explanation}`.trim();
    return { correct, feedback };
  });

  const task: AiGradingTask = { fillBlanks: [], writing: [] };

  const fillBlanks = lesson.fillBlanks.map((q, i) => {
    const answer = answers.fillBlanks[i];
    if (!answer) return { correct: false, expected: q.answer, feedback: "Chưa điền đáp án." };
    if (normalizeAnswer(answer) === normalizeAnswer(q.answer)) {
      return { correct: true, expected: q.answer, feedback: "Chính xác." };
    }
    task.fillBlanks.push({ id: i, sentence: q.sentence, expected: q.answer, answer });
    return null;
  });

  const writing = lesson.writingPrompts.map((prompt, i) => {
    const answer = answers.writing[i];
    const word = lesson.words[i];
    if (!answer) {
      return { score: 0, errors: [], suggested: word.exampleEn, feedback: "Chưa viết câu nên được 0 điểm. Gợi ý là câu ví dụ của từ này." };
    }
    task.writing.push({ id: i, term: word.term, meaningVi: word.meaningVi, prompt, answer });
    return null;
  });

  return { multipleChoice, fillBlanks, writing, task };
}

function toScore(value: unknown): number {
  const number = typeof value === "string" ? Number.parseFloat(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) return Number.NaN;
  return Math.round(Math.min(WRITING_MAX_SCORE, Math.max(0, number)));
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

/**
 * Ghép kết quả model trả về với đúng câu đã gửi.
 *
 * Model được dặn trả lại `id` của từng câu. Khi nó trả về mà không kèm id nào
 * thì ghép theo thứ tự. Khi nó có trả id thì chỉ ghép theo id, không lùi về
 * ghép theo thứ tự nữa: lúc đó model bỏ sót một câu là mọi câu sau bị lệch một
 * chỗ, và câu này nhận nhận xét của câu khác mà không ai biết. Thiếu câu nào
 * thì `acceptAiGrading` báo thiếu và gọi lại model, như vậy an toàn hơn.
 */
function matchById(items: unknown[], ids: number[]): unknown[] {
  const taggedWithId = items.some((item) => isRecord(item) && Number.isFinite(Number(item.id)));
  if (!taggedWithId) return ids.map((_, position) => items[position]);
  return ids.map((id) => items.find((item) => isRecord(item) && Number(item.id) === id));
}

/**
 * Chuẩn hoá kết quả AI chấm và kiểm tra có đủ kết quả cho mọi câu đã gửi hay
 * chưa.
 */
export function acceptAiGrading(raw: unknown, task: AiGradingTask): AcceptResult<AiGradingResult> {
  if (!isRecord(raw)) return { ok: false, problem: "dữ liệu không phải JSON object" };

  const fillBlanks: AiGradingResult["fillBlanks"] = new Map();
  const fillItems = matchById(
    Array.isArray(raw.fillBlanks) ? raw.fillBlanks : [],
    task.fillBlanks.map((request) => request.id),
  );
  for (const [position, request] of task.fillBlanks.entries()) {
    const item = fillItems[position];
    const correct = isRecord(item) ? toBoolean(item.correct) : null;
    if (!isRecord(item) || correct === null) {
      return { ok: false, problem: `thiếu kết quả hợp lệ cho fillBlanks id ${request.id}` };
    }
    fillBlanks.set(request.id, { correct, feedback: typeof item.feedback === "string" ? item.feedback : "" });
  }

  const writing: AiGradingResult["writing"] = new Map();
  const writingItems = matchById(
    Array.isArray(raw.writing) ? raw.writing : [],
    task.writing.map((request) => request.id),
  );
  for (const [position, request] of task.writing.entries()) {
    const item = writingItems[position];
    const score = isRecord(item) ? toScore(item.score) : Number.NaN;
    if (!isRecord(item) || Number.isNaN(score)) {
      return { ok: false, problem: `thiếu điểm hợp lệ (0 đến 10) cho writing id ${request.id}` };
    }
    const errors = Array.isArray(item.errors)
      ? item.errors.filter((e): e is string => typeof e === "string" && e.trim() !== "")
      : typeof item.errors === "string" && item.errors.trim()
        ? [item.errors]
        : [];
    writing.set(request.id, {
      score,
      errors,
      suggested: typeof item.suggested === "string" ? item.suggested : "",
      feedback: typeof item.feedback === "string" ? item.feedback : "",
    });
  }

  const summary = typeof raw.summary === "string" ? raw.summary.trim() : "";
  if (!summary) return { ok: false, problem: "thiếu summary" };
  return { ok: true, value: { fillBlanks, writing, summary } };
}

/** Ghép phần code chấm với phần AI chấm, rồi cộng tổng điểm bằng code. */
export function buildGrade(
  plan: ReturnType<typeof planGrading>,
  lesson: VocabLesson,
  ai: AiGradingResult | null,
): VocabGrade {
  const fillBlanks = plan.fillBlanks.map((item, i) => {
    if (item) return item;
    const judged = ai?.fillBlanks.get(i);
    return {
      correct: judged?.correct ?? false,
      expected: lesson.fillBlanks[i].answer,
      feedback: judged?.feedback ?? "",
    };
  });

  const writing = plan.writing.map(
    (item, i) => item ?? ai?.writing.get(i) ?? { score: 0, errors: [], suggested: "", feedback: "" },
  );

  const objectiveCorrect =
    plan.multipleChoice.filter((x) => x.correct).length + fillBlanks.filter((x) => x.correct).length;
  const score = objectiveCorrect * POINTS_PER_OBJECTIVE_ITEM + writing.reduce((sum, x) => sum + x.score, 0);

  return {
    score,
    multipleChoice: plan.multipleChoice,
    fillBlanks,
    writing,
    summary: ai?.summary ?? "Bạn chưa viết câu nào ở Part 3, hãy thử đặt câu với từng từ mới để ghi nhớ lâu hơn.",
  };
}

/** Điểm từng phần, do code cộng lại từ kết quả chấm. */
export type GradeSummary = {
  multipleChoice: number;
  fillBlanks: number;
  writing: number;
  /** Tổng ba phần. Với bài do app chấm, con số này luôn bằng `grade.score`. */
  total: number;
};

/**
 * Cộng điểm từng phần từ một `VocabGrade`.
 *
 * Giao diện không tự cộng và cũng không hỏi AI, vì cộng sai thì người học mất
 * lòng tin vào toàn bộ phần chấm. Kết quả nạp từ AI bên ngoài có thể cho tổng
 * lệch với `grade.score` mà nó tự khai, nên nơi hiển thị phải tự so hai số.
 */
export function summarizeGrade(grade: VocabGrade): GradeSummary {
  const multipleChoice =
    grade.multipleChoice.filter((item) => item.correct).length * POINTS_PER_OBJECTIVE_ITEM;
  const fillBlanks =
    grade.fillBlanks.filter((item) => item.correct).length * POINTS_PER_OBJECTIVE_ITEM;
  const writing = grade.writing.reduce((sum, item) => sum + item.score, 0);
  return { multipleChoice, fillBlanks, writing, total: multipleChoice + fillBlanks + writing };
}

/** Tổng số câu của một bài, gồm cả ba phần. */
export const TOTAL_QUESTIONS = ITEMS_PER_PART * 3;

/**
 * Số câu người học đã làm.
 *
 * Part 1 tính là đã làm khi đã chọn một đáp án. Part 2 và Part 3 tính là đã làm
 * khi có ký tự khác khoảng trắng, nên gõ vài dấu cách không được tính.
 */
export function countAnswered(answers: VocabAnswers): number {
  const chosen = answers.multipleChoice.filter((value) => value >= 0).length;
  const filled = answers.fillBlanks.filter((value) => value.trim() !== "").length;
  const written = answers.writing.filter((value) => value.trim() !== "").length;
  return chosen + filled + written;
}

/** Mức điểm, để giao diện chọn màu. Dưới 50 là yếu, từ 80 trở lên là tốt. */
export type ScoreTone = "low" | "mid" | "high";

export function scoreTone(score: number): ScoreTone {
  if (score >= 80) return "high";
  if (score >= 50) return "mid";
  return "low";
}
