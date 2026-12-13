"use client";

import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { countAnswered, TOTAL_QUESTIONS, type VocabAnswers } from "@/lib/vocab-grading";
import type { VocabLesson } from "@/lib/vocab-types";

/**
 * Ba phần bài tập, làm được bằng một tay trên điện thoại.
 *
 * Lựa chọn trắc nghiệm là nút chiếm hết bề ngang thay vì radio nhỏ, vì bấm
 * trúng một vòng tròn 13px khi đang cầm điện thoại một tay là chuyện khó. Bên
 * trong vẫn là `input type="radio"` thật, chỉ ẩn đi, nên trình đọc màn hình và
 * phím Tab vẫn hiểu đây là một nhóm lựa chọn.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

type Props = {
  lesson: VocabLesson;
  answers: VocabAnswers;
  onChange: (answers: VocabAnswers) => void;
  onSubmit: () => void;
  busy: boolean;
  /** Lối phụ "nhờ AI bên ngoài chấm", đặt dưới cùng. */
  footer?: ReactNode;
  /** Đồng hồ làm bài, hiện cạnh số câu đã làm. Bài đã chấm thì không có. */
  timer?: ReactNode;
};

/** Câu điền từ, với chỗ trống đổi thành chữ người dùng vừa gõ. */
function BlankSentence({ sentence, typed }: { sentence: string; typed: string }) {
  const [before, ...rest] = sentence.split("___");
  const after = rest.join("___");
  const filled = typed.trim() !== "";

  return (
    <span>
      {before}
      <span
        className={`mx-0.5 rounded px-1.5 py-0.5 font-medium ${
          filled ? "bg-brand/10 text-brand-dark" : "bg-indigo-950/5 text-foreground/40"
        }`}
      >
        {filled ? typed.trim() : "___"}
      </span>
      {after}
    </span>
  );
}

export function ExerciseForm({ lesson, answers, onChange, onSubmit, busy, footer, timer }: Props) {
  const done = countAnswered(answers);

  function setMultipleChoice(index: number, value: number) {
    onChange({ ...answers, multipleChoice: answers.multipleChoice.map((x, k) => (k === index ? value : x)) });
  }
  function setFillBlank(index: number, value: string) {
    onChange({ ...answers, fillBlanks: answers.fillBlanks.map((x, k) => (k === index ? value : x)) });
  }
  function setWriting(index: number, value: string) {
    onChange({ ...answers, writing: answers.writing.map((x, k) => (k === index ? value : x)) });
  }

  return (
    <section className="space-y-4">
      <div className="sticky top-0 z-10 -mx-4 bg-background/95 px-4 py-2 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-foreground/60">
          <span>
            Đã làm {done}/{TOTAL_QUESTIONS} câu
          </span>
          <span className="flex items-center gap-3">
            {timer}
            <span className="tabular-nums">{Math.round((done / TOTAL_QUESTIONS) * 100)}%</span>
          </span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-indigo-950/10">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-300"
            style={{ width: `${(done / TOTAL_QUESTIONS) * 100}%` }}
          />
        </div>
      </div>

      <div className={`${CARD} space-y-4`}>
        <h3 className="font-medium">Part 1 · Chọn đáp án</h3>
        {lesson.multipleChoice.map((question, index) => (
          <fieldset key={index} className="space-y-1.5">
            <legend className="mb-1.5 text-sm">
              <span className="font-medium">{index + 1}.</span> {question.question}
            </legend>
            {question.options.map((option, optionIndex) => {
              const picked = answers.multipleChoice[index] === optionIndex;
              return (
                <label
                  key={optionIndex}
                  className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                    picked
                      ? "border-brand bg-brand/10 text-brand-dark"
                      : "border-indigo-950/10 hover:bg-indigo-50"
                  }`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`mc-${index}`}
                    checked={picked}
                    onChange={() => setMultipleChoice(index, optionIndex)}
                  />
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      picked ? "bg-brand text-white" : "bg-indigo-950/5 text-foreground/50"
                    }`}
                  >
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span className="flex-1">{option}</span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>

      <div className={`${CARD} space-y-4`}>
        <h3 className="font-medium">Part 2 · Điền từ</h3>
        {lesson.fillBlanks.map((question, index) => (
          <div key={index} className="space-y-1.5">
            <p className="text-sm">
              <span className="font-medium">{index + 1}.</span>{" "}
              <BlankSentence sentence={question.sentence} typed={answers.fillBlanks[index] ?? ""} />
            </p>
            <input
              aria-label={`Đáp án câu ${index + 1} phần điền từ`}
              value={answers.fillBlanks[index] ?? ""}
              onChange={(event) => setFillBlank(index, event.target.value)}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full rounded-xl border border-indigo-950/15 px-3 py-2 outline-none focus:border-brand"
            />
          </div>
        ))}
      </div>

      <div className={`${CARD} space-y-4`}>
        <h3 className="font-medium">Part 3 · Đặt câu</h3>
        {lesson.writingPrompts.map((prompt, index) => (
          <div key={index} className="space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
              <span className="font-medium">{index + 1}.</span>
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-dark">
                {lesson.words[index].term}
              </span>
              <span className="text-xs text-foreground/50">{lesson.words[index].meaningVi}</span>
            </div>
            <p className="text-sm text-foreground/70">{prompt}</p>
            <textarea
              aria-label={`Câu của bạn cho từ ${lesson.words[index].term}`}
              rows={2}
              value={answers.writing[index] ?? ""}
              onChange={(event) => setWriting(index, event.target.value)}
              onInput={(event) => {
                // Ô tự giãn theo nội dung, để câu dài không phải cuộn trong một ô hai dòng.
                const element = event.currentTarget;
                element.style.height = "auto";
                element.style.height = `${element.scrollHeight}px`;
              }}
              className="w-full resize-none rounded-xl border border-indigo-950/15 p-2.5 outline-none focus:border-brand"
            />
          </div>
        ))}
      </div>

      {footer}

      {/* Ghim đáy, cộng thêm chiều cao thanh tab dưới và vùng an toàn của iPhone. */}
      <div
        className="sticky z-10 -mx-4 bg-background/95 px-4 py-3 backdrop-blur"
        style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}
      >
        <button
          type="button"
          disabled={busy}
          onClick={onSubmit}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {busy ? "Đang chấm" : "Nộp bài và chấm điểm"}
        </button>
      </div>
    </section>
  );
}
