import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/current-user";
import { askJson } from "@/lib/cloudflare-ai";
import { checkLesson, normalizeLesson, normalizeTerm, validLesson, type VocabLesson } from "@/lib/vocab-types";
import { acceptAiGrading, buildGrade, planGrading, readAnswers } from "@/lib/vocab-grading";
import { acceptPracticeExercises, previousQuestions } from "@/lib/vocab-practice";
import { buildInternalGradingPrompt, buildLessonPrompt, buildPracticePrompt } from "@/lib/vocab-prompts";
import { getSessionDetail } from "@/lib/vocab-store";

export const runtime = "nodejs";

/** Số từ đã học gửi kèm prompt. Gửi hết thì prompt phình dần theo thời gian. */
const LEARNED_TERMS_IN_PROMPT = 100;
/** Số từ đã học dùng để kiểm tra trùng phía server. */
const LEARNED_TERMS_TO_CHECK = 500;

/**
 * Danh sách từ đã học mà trang gửi lên, đã sắp từ mới nhất trước vì nó đi ra
 * từ `listLearnedTerms`. Cắt từ đầu mảng chính là giữ lại những từ gần đây
 * nhất, tức là đúng những từ cần tránh lặp.
 */
function readLearnedTerms(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, LEARNED_TERMS_TO_CHECK);
}

async function generateLesson(learned: string[]): Promise<VocabLesson> {
  const learnedSet = new Set(learned.map(normalizeTerm));
  return askJson<VocabLesson>({
    prompt: buildLessonPrompt(learned.slice(0, LEARNED_TERMS_IN_PROMPT)),
    maxTokens: 3072,
    temperature: 0.7,
    accept: (raw) => {
      const lesson = normalizeLesson(raw);
      if (!validLesson(lesson)) {
        const check = checkLesson(lesson);
        return { ok: false, problem: check.ok ? "sai cấu trúc" : check.errors.slice(0, 3).join("; ") };
      }

      const repeated = lesson.words.map((w) => w.term).filter((term) => learnedSet.has(normalizeTerm(term)));
      // Từ trùng không làm bài học hỏng, nên nếu lần gọi lại vẫn trùng thì dùng luôn.
      if (repeated.length) {
        return { ok: false, problem: `các từ này đã học rồi, hãy chọn từ khác: ${repeated.join(", ")}`, fallback: lesson };
      }
      return { ok: true, value: lesson };
    },
  });
}

async function gradeLesson(lesson: VocabLesson, rawAnswers: unknown) {
  const answers = readAnswers(rawAnswers);
  const plan = planGrading(lesson, answers);
  const { task } = plan;

  if (task.fillBlanks.length === 0 && task.writing.length === 0) {
    return buildGrade(plan, lesson, null);
  }

  const mcCorrect = plan.multipleChoice.filter((x) => x.correct).length;
  const fillCorrect = plan.fillBlanks.filter((x) => x?.correct).length;
  const objectiveSummary = `multiple choice ${mcCorrect}/5 correct; fill in the blank ${fillCorrect}/5 exactly correct before the items above are judged`;

  const judged = await askJson({
    prompt: buildInternalGradingPrompt(task, objectiveSummary),
    maxTokens: 2048,
    temperature: 0.2,
    accept: (raw) => acceptAiGrading(raw, task),
  });
  return buildGrade(plan, lesson, judged);
}

/**
 * Sinh một bộ bài tập mới cho đúng các từ của một buổi học cũ.
 *
 * Client chỉ gửi `sessionId`, nội dung bài học do server tự đọc từ database
 * theo người dùng đang đăng nhập. Nếu nhận bài học từ client thì ai cũng gửi
 * lên được một bài tuỳ ý rồi bảo đó là buổi học của mình.
 */
async function practiceLesson(userId: string, sessionId: unknown) {
  if (typeof sessionId !== "string" || !sessionId) return null;

  const original = await getSessionDetail(userId, sessionId);
  if (!original?.lesson) return null;

  const lesson = await askJson<VocabLesson>({
    prompt: buildPracticePrompt(original.lesson.words, previousQuestions(original.lesson)),
    maxTokens: 2048,
    temperature: 0.8,
    accept: (raw) => acceptPracticeExercises(raw, original.lesson as VocabLesson),
  });

  return { lesson, practiceOfId: original.id };
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();

    if (body.action === "generate") {
      const lesson = await generateLesson(readLearnedTerms(body.learned));
      return NextResponse.json({ lesson });
    }

    if (body.action === "practice") {
      const result = await practiceLesson(user.id, body.sessionId);
      if (!result) {
        return NextResponse.json({ error: "Không tìm thấy buổi học gốc." }, { status: 404 });
      }
      return NextResponse.json(result);
    }

    if (body.action === "grade" && body.answers) {
      if (!validLesson(body.lesson)) {
        return NextResponse.json({ error: "Bài học gửi lên không đúng cấu trúc." }, { status: 400 });
      }
      const grade = await gradeLesson(body.lesson, body.answers);
      return NextResponse.json({ grade });
    }

    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Lỗi xử lý AI." }, { status: 502 });
  }
}
