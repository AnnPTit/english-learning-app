"use client";

import { Check, LoaderCircle, RefreshCw, Timer, Volume2, X } from "lucide-react";
import { scoreTone, summarizeGrade, type ScoreTone, type VocabAnswers } from "@/lib/vocab-grading";
import { formatDuration } from "@/lib/vocab-timer";
import { WRITING_MAX_SCORE, type VocabGrade, type VocabLesson } from "@/lib/vocab-types";

/**
 * Kết quả chấm.
 *
 * Điểm từng phần do `summarizeGrade` cộng, không hỏi AI và cũng không cộng
 * ngay trong component: cộng sai thì người học mất lòng tin vào cả phần chấm.
 *
 * Câu trả lời hiển thị lấy từ bài làm đang giữ ở client, không lấy từ phản hồi
 * của AI, nên không có cách nào AI "kể lại" sai câu người học đã viết.
 *
 * Dùng chung cho kết quả do app chấm và kết quả nạp từ AI bên ngoài.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

const TONE_TEXT: Record<ScoreTone, string> = {
  low: "text-rose-600",
  mid: "text-amber-600",
  high: "text-emerald-600",
};

type Props = {
  lesson: VocabLesson;
  answers: VocabAnswers | null;
  grade: VocabGrade;
  /** Thời gian làm bài tính bằng giây, rỗng với buổi chưa đo. */
  durationSec?: number | null;
  /** Trang chi tiết chỉ xem lại, không có nút làm bài mới. */
  readOnly?: boolean;
  onRestart?: () => void;
  onPractice?: () => void;
  practiceBusy?: boolean;
};

function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function Verdict({ correct }: { correct: boolean }) {
  return (
    <span
      className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
        correct ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
      }`}
    >
      {correct ? <Check className="size-3" /> : <X className="size-3" />}
    </span>
  );
}

function PartScore({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="flex-1 rounded-xl bg-indigo-950/5 px-2 py-2 text-center">
      <p className="text-xs text-foreground/55">{label}</p>
      <p className="text-sm font-semibold tabular-nums">
        {value}
        <span className="text-foreground/40">/{max}</span>
      </p>
    </div>
  );
}

export function GradeResult({
  lesson,
  answers,
  grade,
  durationSec,
  readOnly,
  onRestart,
  onPractice,
  practiceBusy,
}: Props) {
  const parts = summarizeGrade(grade);
  const tone = scoreTone(grade.score);

  return (
    <section className="space-y-3">
      <div className={`${CARD} space-y-3`}>
        <div className="text-center">
          <p className={`text-4xl font-semibold tabular-nums ${TONE_TEXT[tone]}`}>
            {grade.score}
            <span className="text-xl text-foreground/40">/100</span>
          </p>
          <p className="mt-1 text-sm text-foreground/70">{grade.summary}</p>
          {durationSec != null && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-2.5 py-1 text-xs text-foreground/65">
              <Timer className="size-3.5" aria-hidden />
              Thời gian làm bài <span className="tabular-nums">{formatDuration(durationSec)}</span>
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <PartScore label="Trắc nghiệm" value={parts.multipleChoice} max={25} />
          <PartScore label="Điền từ" value={parts.fillBlanks} max={25} />
          <PartScore label="Đặt câu" value={parts.writing} max={50} />
        </div>

        {parts.total !== grade.score && (
          <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            Điểm tổng ghi trong kết quả là {grade.score}, còn ba phần cộng lại ra {parts.total}. Bản
            chấm này đến từ AI bên ngoài nên hai số có thể lệch nhau.
          </p>
        )}
      </div>

      <div className={`${CARD} space-y-2`}>
        <h3 className="font-medium">Part 1 · Chọn đáp án</h3>
        {grade.multipleChoice.map((item, index) => {
          const question = lesson.multipleChoice[index];
          const picked = answers?.multipleChoice[index] ?? -1;
          return (
            <details key={index} open={!item.correct} className="rounded-xl bg-indigo-950/[0.03] p-2.5">
              <summary className="flex cursor-pointer items-start gap-2 text-sm">
                <Verdict correct={item.correct} />
                <span className="flex-1">
                  <span className="font-medium">{index + 1}.</span> {question.question}
                </span>
              </summary>
              <div className="mt-2 space-y-1 pl-7 text-sm">
                <p className={item.correct ? "text-emerald-700" : "text-rose-700"}>
                  Bạn chọn: {picked >= 0 ? question.options[picked] : "chưa chọn"}
                </p>
                {!item.correct && <p className="text-foreground/70">Đáp án đúng: {question.options[question.answer]}</p>}
                <p className="text-foreground/60">{item.feedback}</p>
              </div>
            </details>
          );
        })}
      </div>

      <div className={`${CARD} space-y-2`}>
        <h3 className="font-medium">Part 2 · Điền từ</h3>
        {grade.fillBlanks.map((item, index) => {
          const typed = answers?.fillBlanks[index]?.trim() ?? "";
          return (
            <details key={index} open={!item.correct} className="rounded-xl bg-indigo-950/[0.03] p-2.5">
              <summary className="flex cursor-pointer items-start gap-2 text-sm">
                <Verdict correct={item.correct} />
                <span className="flex-1">
                  <span className="font-medium">{index + 1}.</span>{" "}
                  {lesson.fillBlanks[index].sentence}
                </span>
              </summary>
              <div className="mt-2 space-y-1 pl-7 text-sm">
                <p className={item.correct ? "text-emerald-700" : "text-rose-700"}>
                  Bạn điền: {typed || "bỏ trống"}
                </p>
                {!item.correct && <p className="text-foreground/70">Đáp án: {item.expected}</p>}
                <p className="text-foreground/60">{item.feedback}</p>
              </div>
            </details>
          );
        })}
      </div>

      <div className={`${CARD} space-y-2`}>
        <h3 className="font-medium">Part 3 · Đặt câu</h3>
        {grade.writing.map((item, index) => (
          <details
            key={index}
            open={item.score < WRITING_MAX_SCORE}
            className="rounded-xl bg-indigo-950/[0.03] p-2.5"
          >
            <summary className="flex cursor-pointer items-center gap-2 text-sm">
              <span className="font-medium">{index + 1}.</span>
              <span className="flex-1">{lesson.words[index].term}</span>
              <span className="shrink-0 tabular-nums text-foreground/60">
                {item.score}/{WRITING_MAX_SCORE}
              </span>
            </summary>
            <div className="mt-2 space-y-1.5 text-sm">
              <p className="rounded-lg bg-white p-2 text-foreground/80">
                {answers?.writing[index]?.trim() || "Bạn chưa viết câu nào."}
              </p>
              {item.errors.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 text-rose-700">
                  {item.errors.map((error, k) => (
                    <li key={k}>{error}</li>
                  ))}
                </ul>
              )}
              {item.suggested && (
                <div className="flex items-start gap-1.5">
                  <p className="flex-1 italic text-emerald-700">Gợi ý: {item.suggested}</p>
                  <button
                    type="button"
                    aria-label="Phát âm câu gợi ý"
                    onClick={() => speak(item.suggested)}
                    className="shrink-0 rounded-full p-1 text-foreground/40 hover:text-brand-dark"
                  >
                    <Volume2 className="size-4" />
                  </button>
                </div>
              )}
              <p className="text-foreground/60">{item.feedback}</p>
            </div>
          </details>
        ))}
      </div>

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          {onPractice && (
            <button
              type="button"
              disabled={practiceBusy}
              onClick={onPractice}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
            >
              {practiceBusy ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {practiceBusy ? "Đang soạn" : "Luyện tập lại các từ này"}
            </button>
          )}
          {onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="rounded-xl border border-indigo-950/10 px-4 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-indigo-50"
            >
              Làm bài mới
            </button>
          )}
        </div>
      )}
    </section>
  );
}
