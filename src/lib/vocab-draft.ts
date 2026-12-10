import { readAnswers, type VocabAnswers } from "@/lib/vocab-grading";

/**
 * Nháp bài làm, giữ trong localStorage của trình duyệt.
 *
 * Mục đích hẹp: mở lại app sau khi lỡ tắt thì không phải gõ lại từ đầu. Nháp
 * gắn với một buổi học cụ thể, nên hai buổi không giẫm lên nhau, và nháp bị xoá
 * ngay khi buổi đó đã chấm xong.
 *
 * Phần đọc và ghi tách khỏi phần parse, để parse kiểm thử được mà không cần
 * trình duyệt.
 */

export function draftKey(sessionId: string): string {
  return `vocab-draft-v1-${sessionId}`;
}

/** Đọc một chuỗi nháp. Hỏng hay thiếu phần tử thì vẫn trả về bài làm rỗng chỗ đó. */
export function parseDraft(raw: string | null): VocabAnswers | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    return readAnswers(value);
  } catch {
    return null;
  }
}

/** Bài làm còn trắng hoàn toàn thì không đáng lưu. */
export function isBlankDraft(answers: VocabAnswers): boolean {
  return (
    answers.multipleChoice.every((value) => value < 0) &&
    answers.fillBlanks.every((value) => value.trim() === "") &&
    answers.writing.every((value) => value.trim() === "")
  );
}

export function readDraftRaw(sessionId: string | null): string | null {
  if (!sessionId || typeof window === "undefined") return null;
  try {
    return localStorage.getItem(draftKey(sessionId));
  } catch {
    return null;
  }
}

export function writeDraft(sessionId: string, answers: VocabAnswers): void {
  if (typeof window === "undefined") return;
  try {
    if (isBlankDraft(answers)) {
      localStorage.removeItem(draftKey(sessionId));
      return;
    }
    localStorage.setItem(draftKey(sessionId), JSON.stringify(answers));
  } catch {
    // Hết dung lượng hoặc trình duyệt chặn: mất nháp không đáng làm hỏng buổi học.
  }
}

export function clearDraft(sessionId: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(draftKey(sessionId));
  } catch {
    // Không xoá được thì thôi.
  }
}
