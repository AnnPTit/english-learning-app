import { prisma } from "@/lib/prisma";
import { ensureCardsForWords } from "@/lib/vocab-cards";
import { buildLearnedRoots, termRootKey } from "@/lib/vocab-dedupe";
import { parseSessionDetail, type SessionDetail, type VocabSourceValue } from "@/lib/vocab-session";
import { buildVocabStats, type VocabStats } from "@/lib/vocab-stats";
import {
  checkGrade,
  checkLesson,
  normalizeTerm,
  type VocabGrade,
  type VocabLesson,
} from "@/lib/vocab-types";

/**
 * Nơi duy nhất chạm database cho phần học từ vựng.
 *
 * Bài học lưu nguyên văn dạng JSON vì nó là dữ liệu để đọc lại, không phải thứ
 * cần truy vấn theo từng trường. Việc tra từ đã học đi qua bảng
 * VocabLearnedWord, nơi mỗi từ đúng một dòng và có chỉ mục.
 */

export type { SessionDetail, VocabSourceValue };

/** Một dòng trong danh sách lịch sử học. Đã sẵn sàng gửi xuống client. */
export type SessionSummary = {
  id: string;
  createdAt: string;
  title: string;
  terms: string[];
  score: number | null;
  lessonSource: VocabSourceValue;
  gradeSource: VocabSourceValue | null;
  /** Buổi học gốc nếu đây là bài luyện tập. */
  practiceOfId: string | null;
  /** Thời gian làm bài tính bằng giây, rỗng nếu chưa đo được. */
  durationSec: number | null;
};

/** Một từ đã học trùng với từ đang định nạp vào. */
export type DuplicateTerm = { term: string; learnedAt: string };

/** Số từ đã học tối đa gửi kèm prompt, để prompt không phình vô hạn. */
export const MAX_EXCLUDED_TERMS = 500;

function parseLesson(json: string): VocabLesson | null {
  try {
    const value = JSON.parse(json);
    return checkLesson(value).ok ? (value as VocabLesson) : null;
  } catch {
    // Bản ghi cũ sinh ra bởi phiên bản schema trước có thể không còn hợp lệ.
    return null;
  }
}

/**
 * Các từ đã học gần đây nhất, dùng làm danh sách loại trừ khi sinh bài mới.
 *
 * Cố ý sắp theo thời gian giảm dần rồi mới cắt. Phiên bản trước cắt 500 phần tử
 * đầu của một mảng xếp tăng dần, nên khi lịch sử vượt 500 từ thì chính những từ
 * vừa học lại rơi khỏi danh sách và AI bắt đầu lặp lại chúng.
 */
export async function listLearnedTerms(userId: string, limit = MAX_EXCLUDED_TERMS): Promise<string[]> {
  const rows = await prisma.vocabLearnedWord.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { term: true },
  });
  return rows.map((row) => row.term);
}

/**
 * Những từ đã học có cùng gốc với một từ trong danh sách truyền vào, để
 * "postponed" cũng được cảnh báo khi đã học "postpone" (xem `termRootKey`).
 * Đọc hết từ đã học của người dùng vì khoá gốc từ không lưu trong database;
 * app cá nhân nên vài nghìn dòng vẫn nhanh.
 */
export async function findDuplicateTerms(userId: string, terms: string[]): Promise<DuplicateTerm[]> {
  const roots = buildLearnedRoots(terms);
  if (roots.size === 0) return [];

  const rows = await prisma.vocabLearnedWord.findMany({
    where: { userId },
    select: { term: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return rows
    .filter((row) => roots.has(termRootKey(row.term)))
    .map((row) => ({ term: row.term, learnedAt: row.createdAt.toISOString() }));
}

/** Lịch sử học, mới nhất trước. */
export async function listSessions(userId: string, limit = 60): Promise<SessionSummary[]> {
  const rows = await prisma.vocabSession.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    title: row.title,
    terms: parseLesson(row.lessonJson)?.words.map((word) => word.term) ?? [],
    score: row.score,
    lessonSource: row.lessonSource as VocabSourceValue,
    gradeSource: (row.gradeSource as VocabSourceValue | null) ?? null,
    practiceOfId: row.practiceOfId,
    durationSec: row.durationSec,
  }));
}

/**
 * Thống kê kết quả học cho trang `/vocabulary/stats`.
 *
 * Đọc mọi buổi đã chấm của người dùng. App cá nhân, mỗi ngày vài buổi, nên vài
 * năm cũng chỉ vài nghìn dòng; khi nào chậm thì mới cần giới hạn theo thời gian.
 */
export async function getVocabStats(userId: string): Promise<VocabStats> {
  const [rows, learnedWords] = await Promise.all([
    prisma.vocabSession.findMany({
      where: { userId, score: { not: null } },
      select: { id: true, title: true, createdAt: true, score: true, gradeJson: true, durationSec: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.vocabLearnedWord.count({ where: { userId } }),
  ]);

  return buildVocabStats(
    rows.map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.createdAt.toISOString(),
      score: row.score ?? 0,
      gradeJson: row.gradeJson,
      durationSec: row.durationSec,
    })),
    learnedWords,
  );
}

/** Buổi học này có thuộc người dùng này không. Dùng để kiểm tra quyền trước khi ghi. */
export async function sessionBelongsToUser(userId: string, sessionId: string): Promise<boolean> {
  const row = await prisma.vocabSession.findFirst({
    where: { id: sessionId, userId },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Toàn bộ nội dung của một buổi học, cho trang chi tiết.
 *
 * Lọc theo cả `userId` lẫn `id`, và trả `null` khi không có dòng nào khớp. Nhờ
 * vậy id của người khác và id không tồn tại cho ra cùng một kết quả, nên trang
 * gọi hàm này không vô tình tiết lộ id nào đang tồn tại.
 */
export async function getSessionDetail(userId: string, sessionId: string): Promise<SessionDetail | null> {
  const row = await prisma.vocabSession.findFirst({ where: { id: sessionId, userId } });
  if (!row) return null;

  return parseSessionDetail({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    gradedAt: row.gradedAt?.toISOString() ?? null,
    title: row.title,
    lessonJson: row.lessonJson,
    answersJson: row.answersJson,
    gradeJson: row.gradeJson,
    score: row.score,
    lessonSource: row.lessonSource,
    gradeSource: row.gradeSource,
    practiceOfId: row.practiceOfId,
    durationSec: row.durationSec,
  });
}

/**
 * Ghi nhận một bài học vừa được mở, dù do AI của app sinh hay người dùng nạp
 * vào: tạo buổi học, ghi các từ vào danh sách đã học, và tạo thẻ để ôn.
 *
 * Các bước chạy tuần tự chứ không trong một transaction, vì chúng đều viết lại
 * được mà không sinh dữ liệu thừa: khoá `(userId, termKey)` là duy nhất nên
 * việc ghi từ là upsert, còn việc tạo thẻ thì kiểm tra thẻ sẵn có trước. Chạy
 * lại sau một lần hỏng giữa chừng cho ra đúng kết quả cũ.
 */
export async function startSession(
  userId: string,
  lesson: VocabLesson,
  lessonSource: VocabSourceValue,
  createdAt?: Date,
  practiceOfId?: string | null,
): Promise<string> {
  const session = await prisma.vocabSession.create({
    data: {
      userId,
      title: lesson.title,
      lessonJson: JSON.stringify(lesson),
      lessonSource,
      practiceOfId: practiceOfId ?? null,
      ...(createdAt ? { createdAt } : {}),
    },
    select: { id: true },
  });

  const keys = lesson.words.map((word) => normalizeTerm(word.term));
  const existing = await prisma.vocabLearnedWord.findMany({
    where: { userId, termKey: { in: keys } },
    select: { termKey: true, cardId: true },
  });
  const linked = new Map(
    existing.filter((row) => row.cardId).map((row) => [row.termKey, row.cardId as string]),
  );

  const links = await ensureCardsForWords(userId, lesson.words, linked);
  const cardByKey = new Map(links.map((link) => [link.termKey, link.cardId]));

  for (const word of lesson.words) {
    const termKey = normalizeTerm(word.term);
    await prisma.vocabLearnedWord.upsert({
      where: { userId_termKey: { userId, termKey } },
      // Từ gặp lại chỉ cập nhật thẻ và thời điểm gặp. Giữ nguyên sessionId và
      // createdAt của lần đầu, vì đó là thứ hiển thị trong cảnh báo trùng.
      update: { cardId: cardByKey.get(termKey) ?? null },
      create: {
        userId,
        term: word.term.trim(),
        termKey,
        cardId: cardByKey.get(termKey) ?? null,
        sessionId: session.id,
        ...(createdAt ? { createdAt } : {}),
      },
    });
  }

  return session.id;
}

/** Lưu bài làm và kết quả chấm cho một buổi học đã mở. */
export async function saveGrade(
  userId: string,
  sessionId: string,
  answers: unknown,
  grade: VocabGrade,
  gradeSource: VocabSourceValue,
  durationSec: number | null = null,
): Promise<void> {
  if (!checkGrade(grade).ok) throw new Error("Kết quả chấm không đúng cấu trúc.");

  // Lọc theo cả userId để không ai chấm nhờ vào buổi học của người khác.
  const result = await prisma.vocabSession.updateMany({
    where: { id: sessionId, userId },
    data: {
      answersJson: JSON.stringify(answers),
      gradeJson: JSON.stringify(grade),
      score: Math.round(grade.score),
      gradeSource,
      gradedAt: new Date(),
      // Nạp lại kết quả chấm từ AI bên ngoài thì không có số đo mới, giữ số cũ.
      ...(durationSec !== null ? { durationSec } : {}),
    },
  });

  if (result.count === 0) throw new Error("Không tìm thấy buổi học này.");
}

/** Buổi học cũ đọc ra từ localStorage, trước khi được chuyển vào database. */
export type LegacyEntry = { date?: unknown; lesson?: unknown; answers?: unknown; grade?: unknown };

export type MigrationResult = { imported: number; skipped: number };

/**
 * Chuyển lịch sử cũ trong localStorage vào tài khoản.
 *
 * Bỏ qua bản ghi hỏng thay vì dừng cả lần chuyển, vì dữ liệu cũ do AI sinh ra
 * nên hoàn toàn có thể có buổi không còn đúng cấu trúc.
 */
export async function importLegacyHistory(
  userId: string,
  entries: LegacyEntry[],
): Promise<MigrationResult> {
  let imported = 0;
  let skipped = 0;

  // Chuyển theo thứ tự cũ nhất trước, để thời điểm học đầu tiên của mỗi từ
  // được ghi đúng.
  const ordered = [...entries].sort((a, b) => String(a.date ?? "").localeCompare(String(b.date ?? "")));

  for (const entry of ordered) {
    if (!checkLesson(entry.lesson).ok) {
      skipped += 1;
      continue;
    }

    const lesson = entry.lesson as VocabLesson;
    const parsedDate = typeof entry.date === "string" ? new Date(entry.date) : null;
    const createdAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined;

    try {
      const sessionId = await startSession(userId, lesson, "APP", createdAt);
      if (checkGrade(entry.grade).ok) {
        await saveGrade(userId, sessionId, entry.answers ?? null, entry.grade as VocabGrade, "APP");
      }
      imported += 1;
    } catch {
      skipped += 1;
    }
  }

  return { imported, skipped };
}
