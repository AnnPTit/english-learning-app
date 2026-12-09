"use client";

import { useState } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { parseAiJson } from "@/lib/vocab-json";
import { buildLessonPrompt, buildRepairPrompt, buildReplaceDuplicatesPrompt, LESSON_SHAPE } from "@/lib/vocab-prompts";
import type { DuplicateTerm } from "@/lib/vocab-store";
import { checkLesson, normalizeLesson, type VocabLesson } from "@/lib/vocab-types";
import { findLearnedDuplicates, startLessonSession } from "./actions";
import { CopyButton, ErrorList, MAX_PASTE_BYTES, PANEL, readTextFile } from "./vocab-ui";

type Checked = { lesson: VocabLesson; duplicates: DuplicateTerm[] };

type Props = {
  learnedTerms: string[];
  onUse: (lesson: VocabLesson, sessionId: string) => void;
};

/**
 * Nạp một bài học đã được sinh sẵn ở AI bên ngoài.
 *
 * Lối đi này tồn tại vì model miễn phí mà server đang gọi vừa chậm vừa hay trả
 * sai định dạng. Người dùng có sẵn AI mạnh hơn trong cửa sổ chat của họ, nên
 * app chỉ cần đưa đúng prompt rồi nhận lại kết quả.
 */
export function ImportLesson({ learnedTerms, onUse }: Props) {
  const [raw, setRaw] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setErrors([]);
    setChecked(null);
  }

  async function verify(text: string) {
    reset();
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

      // Sửa trước những lệch định dạng nhỏ mà AI nào cũng hay mắc: đáp án ghi
      // "C" thay vì 2, lựa chọn kèm tiền tố "A. ", câu điền từ dùng "_____".
      // Bắt người dùng quay lại xin AI sửa mấy chỗ đó thì phiền mà không được gì.
      const fixed = normalizeLesson(parsed);

      const result = checkLesson(fixed);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }

      const lesson = fixed as VocabLesson;
      const duplicates = await findLearnedDuplicates(lesson.words.map((word) => word.term));
      setChecked({ lesson, duplicates });
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Có lỗi khi kiểm tra dữ liệu."]);
    } finally {
      setBusy(false);
    }
  }

  async function use() {
    if (!checked) return;
    setBusy(true);
    try {
      const { sessionId } = await startLessonSession(checked.lesson, "IMPORT");
      onUse(checked.lesson, sessionId);
      setRaw("");
      reset();
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Không lưu được bài học."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${PANEL} space-y-4`}>
      <div>
        <h2 className="font-semibold">Nạp bài học có sẵn</h2>
        <p className="mt-0.5 text-sm text-foreground/55">
          Dùng AI bạn có sẵn để sinh bài học, rồi dán kết quả vào đây. Nhanh hơn và thường tốt hơn
          AI miễn phí mà app đang gọi.
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Bước 1 · Gửi prompt này cho AI</p>
        <p className="text-xs text-foreground/50">
          Prompt đã kèm {learnedTerms.length} từ bạn đã học, để AI không ra lại từ cũ.
        </p>
        <CopyButton
          tone="solid"
          label="Sao chép prompt"
          text={() => buildLessonPrompt(learnedTerms)}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="import-lesson" className="block text-sm font-medium">
          Bước 2 · Dán JSON mà AI trả về
        </label>
        <textarea
          id="import-lesson"
          rows={4}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            reset();
          }}
          placeholder="Dán vào đây. Có kèm ```json hay vài câu giải thích cũng không sao."
          className="w-full rounded-xl border border-indigo-950/15 p-2.5 font-mono text-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || raw.trim().length === 0}
            onClick={() => verify(raw)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
          >
            {busy && <LoaderCircle className="size-3.5 animate-spin" />}
            Kiểm tra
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
                  await verify(text);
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
            text={() => buildRepairPrompt(errors, raw.slice(0, 20_000), LESSON_SHAPE)}
          />
        </div>
      )}

      {checked && (
        <div className="space-y-3 rounded-xl border border-emerald-900/15 bg-emerald-50/50 p-3">
          <div>
            <p className="text-sm font-medium text-emerald-900">
              Bài học hợp lệ: {checked.lesson.title}
            </p>
            <p className="text-xs text-emerald-900/70">
              {checked.lesson.words.length} từ · {checked.lesson.multipleChoice.length} câu trắc
              nghiệm · {checked.lesson.fillBlanks.length} câu điền từ ·{" "}
              {checked.lesson.writingPrompts.length} đề đặt câu
            </p>
          </div>

          <ul className="space-y-1 text-sm">
            {checked.lesson.words.map((word) => {
              const duplicate = checked.duplicates.find(
                (d) => d.term.trim().toLowerCase() === word.term.trim().toLowerCase(),
              );
              return (
                <li key={word.term} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{word.term}</span>
                  <span className="text-xs text-foreground/55">{word.meaningVi}</span>
                  {duplicate && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                      <TriangleAlert className="size-3" />
                      đã học {new Date(duplicate.learnedAt).toLocaleDateString("vi-VN")}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          {checked.duplicates.length > 0 && (
            <p className="text-xs text-amber-900">
              Có {checked.duplicates.length} từ bạn đã học. Vẫn dùng được, vì một bài học bắt buộc
              đủ 5 từ nên không thể bỏ bớt. Muốn từ mới hoàn toàn thì nhờ AI sinh lại.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={use}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
            >
              {busy && <LoaderCircle className="size-3.5 animate-spin" />}
              Dùng bài học này
            </button>
            {checked.duplicates.length > 0 && (
              <CopyButton
                label="Sao chép yêu cầu thay từ trùng"
                text={() =>
                  buildReplaceDuplicatesPrompt(
                    checked.duplicates.map((d) => d.term),
                    learnedTerms,
                  )
                }
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
