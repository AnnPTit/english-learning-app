"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import {
  findDuplicateTerms,
  importLegacyHistory,
  saveGrade,
  sessionBelongsToUser,
  startSession,
  type DuplicateTerm,
  type LegacyEntry,
  type MigrationResult,
  type VocabSourceValue,
} from "@/lib/vocab-store";
import { sanitizeDurationSec } from "@/lib/vocab-timer";
import { checkGrade, checkLesson, type VocabGrade, type VocabLesson } from "@/lib/vocab-types";

/**
 * Mọi thao tác ở đây lấy người dùng từ phiên đăng nhập, không bao giờ nhận
 * userId từ client. Dữ liệu client gửi lên cũng được kiểm lại bằng đúng bộ luật
 * dùng cho luồng AI, vì client có thể gửi bất cứ thứ gì.
 */

function assertSource(value: unknown): VocabSourceValue {
  return value === "IMPORT" ? "IMPORT" : "APP";
}

/**
 * Ghi nhận một bài học vừa mở, trả về id buổi học để dùng khi nộp bài.
 *
 * `practiceOfId` chỉ được ghi sau khi xác nhận buổi gốc đúng là của người này,
 * nếu không ai cũng gắn bài luyện tập của mình vào buổi học của người khác.
 */
export async function startLessonSession(
  lesson: VocabLesson,
  source: VocabSourceValue,
  practiceOfId?: string | null,
): Promise<{ sessionId: string }> {
  const user = await getCurrentUser();

  const check = checkLesson(lesson);
  if (!check.ok) throw new Error(`Bài học không đúng cấu trúc: ${check.errors.join("; ")}`);

  let practiceOf: string | null = null;
  if (typeof practiceOfId === "string" && practiceOfId) {
    if (!(await sessionBelongsToUser(user.id, practiceOfId))) {
      throw new Error("Không tìm thấy buổi học gốc.");
    }
    practiceOf = practiceOfId;
  }

  const sessionId = await startSession(user.id, lesson, assertSource(source), undefined, practiceOf);
  revalidatePath("/vocabulary");
  revalidatePath("/");
  return { sessionId };
}

/**
 * Lưu bài làm và kết quả chấm.
 *
 * `durationSec` do đồng hồ ở client đo nên chỉ là số tham khảo: giá trị không
 * hợp lệ thì bỏ qua, không làm hỏng việc lưu điểm.
 */
export async function recordGrade(
  sessionId: string,
  answers: unknown,
  grade: VocabGrade,
  source: VocabSourceValue,
  durationSec?: number | null,
): Promise<void> {
  const user = await getCurrentUser();

  const check = checkGrade(grade);
  if (!check.ok) throw new Error(`Kết quả chấm không đúng cấu trúc: ${check.errors.join("; ")}`);

  await saveGrade(user.id, sessionId, answers, grade, assertSource(source), sanitizeDurationSec(durationSec));
  revalidatePath("/vocabulary");
}

/** Chuyển lịch sử cũ còn nằm trong localStorage của trình duyệt vào tài khoản. */
export async function migrateLegacyHistory(entries: LegacyEntry[]): Promise<MigrationResult> {
  const user = await getCurrentUser();

  if (!Array.isArray(entries)) return { imported: 0, skipped: 0 };
  // Chặn một lần dán quá lớn làm nghẽn server.
  const result = await importLegacyHistory(user.id, entries.slice(0, 500));

  revalidatePath("/vocabulary");
  revalidatePath("/");
  return result;
}

/** Những từ trong bài học định nạp mà người dùng đã học rồi. */
export async function findLearnedDuplicates(terms: string[]): Promise<DuplicateTerm[]> {
  const user = await getCurrentUser();
  if (!Array.isArray(terms)) return [];
  return findDuplicateTerms(user.id, terms.filter((t) => typeof t === "string").slice(0, 50));
}
