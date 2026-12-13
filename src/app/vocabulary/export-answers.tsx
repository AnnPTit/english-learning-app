"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { parseAiJson } from "@/lib/vocab-json";
import { buildGradingPrompt, buildRepairPrompt, GRADE_SCHEMA } from "@/lib/vocab-prompts";
import { readDurationSec } from "@/lib/vocab-timer";
import { checkGrade, type VocabGrade, type VocabLesson } from "@/lib/vocab-types";
import { recordGrade } from "./actions";
import { CopyButton, downloadText, ErrorList, MAX_PASTE_BYTES, PANEL, readTextFile } from "./vocab-ui";

type Props = {
  lesson: VocabLesson;
  answers: unknown;
  sessionId: string;
  alreadyGraded: boolean;
  onGraded: (grade: VocabGrade) => void;
};

/**
 * Xuất bài làm để nhờ AI bên ngoài chấm, rồi nạp kết quả trở lại.
 *
 * Khối xuất ra gồm cả bài học, vì không có ngữ cảnh đó thì AI không biết đáp án
 * chuẩn của Part 1 và Part 2, cũng không biết Part 3 đang yêu cầu dùng từ nào.
 */
export function ExportAnswers({ lesson, answers, sessionId, alreadyGraded, onGraded }: Props) {
  const [raw, setRaw] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const payload = () => buildGradingPrompt(lesson, answers);

  async function apply(text: string) {
    setErrors([]);
    setBusy(true);
    try {
      if (new Blob([text]).size > MAX_PASTE_BYTES) {
        setErrors([`Dữ liệu dài hơn ${Math.round(MAX_PASTE_BYTES / 1024)} KB, vượt mức cho phép.`]);
        return;
      }

      let parsed: unknown;
      try {
        parsed = parseAiJson(text);
      } catch (e) {
        setErrors([e instanceof Error ? e.message : "Không đọc được JSON."]);
        return;
      }

      const result = checkGrade(parsed);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }

      // Người dùng đã bấm xác nhận ở đây rồi, nên nạp đè là có chủ ý. Nút chỉ
      // đổi chữ để nói rõ việc này ghi đè kết quả cũ.
      await recordGrade(sessionId, answers, parsed as VocabGrade, "IMPORT", readDurationSec(sessionId));
      onGraded(parsed as VocabGrade);
      setRaw("");
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Không lưu được kết quả chấm."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${PANEL} space-y-4`}>
      <div>
        <h2 className="font-semibold">Nhờ AI bên ngoài chấm</h2>
        <p className="mt-0.5 text-sm text-foreground/55">
          Khối dưới đây đã gồm tiêu chí chấm, nội dung bài học và bài làm của bạn. Dán nguyên vào
          AI, rồi mang JSON kết quả về đây.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <CopyButton tone="solid" label="Sao chép bài làm" text={payload} />
        <button
          type="button"
          onClick={() => downloadText(`bai-lam-${new Date().toISOString().slice(0, 10)}.txt`, payload())}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-950/15 px-3 py-1.5 text-xs font-medium text-foreground/70 transition-colors hover:bg-indigo-50"
        >
          <Download className="size-3.5" />
          Tải tệp .txt
        </button>
      </div>

      <div className="space-y-2">
        <label htmlFor="import-grade" className="block text-sm font-medium">
          Dán JSON kết quả chấm
        </label>
        <textarea
          id="import-grade"
          rows={4}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setErrors([]);
          }}
          className="w-full rounded-xl border border-indigo-950/15 p-2.5 font-mono text-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || raw.trim().length === 0}
            onClick={() => apply(raw)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
          >
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            {alreadyGraded ? "Ghi đè kết quả cũ" : "Lưu kết quả chấm"}
          </button>
          <label className="cursor-pointer rounded-lg border border-indigo-950/15 px-3 py-1.5 text-xs font-medium text-foreground/70 transition-colors hover:bg-indigo-50">
            Chọn tệp .json
            <input
              type="file"
              accept=".json,application/json,text/plain"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  const text = await readTextFile(file);
                  setRaw(text);
                  await apply(text);
                } catch (err) {
                  setErrors([err instanceof Error ? err.message : "Không đọc được tệp."]);
                }
              }}
            />
          </label>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="space-y-2">
          <ErrorList errors={errors} />
          <CopyButton
            label="Sao chép yêu cầu sửa"
            text={() => buildRepairPrompt(errors, raw.slice(0, 20_000), GRADE_SCHEMA)}
          />
        </div>
      )}
    </section>
  );
}
