"use client";

/**
 * Thanh ba bước của một buổi học.
 *
 * Bước Kết quả chỉ mở được khi đã có điểm, vì bấm vào một trang trống không nói
 * cho người học biết điều gì. Hai bước còn lại luôn qua lại được và không làm
 * mất câu đang làm dở, nên quay lại tra từ giữa chừng là chuyện bình thường.
 */

export type StudyStep = "words" | "exercise" | "result";

const STEPS: { id: StudyStep; label: string }[] = [
  { id: "words", label: "Từ vựng" },
  { id: "exercise", label: "Bài tập" },
  { id: "result", label: "Kết quả" },
];

type Props = {
  current: StudyStep;
  hasGrade: boolean;
  onChange: (step: StudyStep) => void;
};

export function StudySteps({ current, hasGrade, onChange }: Props) {
  return (
    <nav aria-label="Các bước của buổi học" className="flex gap-1.5">
      {STEPS.map((step, index) => {
        const active = step.id === current;
        const locked = step.id === "result" && !hasGrade;
        return (
          <button
            key={step.id}
            type="button"
            disabled={locked}
            aria-current={active ? "step" : undefined}
            onClick={() => onChange(step.id)}
            className={`flex-1 rounded-xl px-2 py-2 text-xs font-medium transition-colors ${
              active
                ? "bg-brand text-white"
                : locked
                  ? "bg-indigo-950/5 text-foreground/30"
                  : "bg-indigo-950/5 text-foreground/60 hover:bg-indigo-100"
            }`}
          >
            <span className="tabular-nums">{index + 1}</span> {step.label}
          </button>
        );
      })}
    </nav>
  );
}
