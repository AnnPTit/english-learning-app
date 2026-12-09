"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, LoaderCircle, Volume2 } from "lucide-react";
import type { SessionSummary } from "@/lib/vocab-store";
import type { VocabGrade, VocabLesson } from "@/lib/vocab-types";
import { migrateLegacyHistory, recordGrade, startLessonSession } from "./actions";
import { ExportAnswers } from "./export-answers";
import { ImportLesson } from "./import-lesson";

/** Khoá localStorage của bản cũ, khi lịch sử còn nằm trong trình duyệt. */
const LEGACY_KEY = "daily-vocabulary-history-v1";
/** Đánh dấu đã hỏi chuyển dữ liệu cũ rồi, để không hỏi lại mỗi lần mở trang. */
const LEGACY_ASKED_KEY = "daily-vocabulary-migration-asked-v1";

const ITEMS = 5;
const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

type Props = { sessions: SessionSummary[]; learnedTerms: string[] };

export default function VocabularyClient({ sessions, learnedTerms }: Props) {
  const router = useRouter();

  const [lesson, setLesson] = useState<VocabLesson | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [grade, setGrade] = useState<VocabGrade | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showImport, setShowImport] = useState(false);

  const [mc, setMc] = useState<number[]>(Array(ITEMS).fill(-1));
  const [fill, setFill] = useState<string[]>(Array(ITEMS).fill(""));
  const [writing, setWriting] = useState<string[]>(Array(ITEMS).fill(""));

  async function callApi(action: string, extra: object = {}) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không thể kết nối AI");
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    // Danh sách loại trừ lấy từ server, nơi đã sắp theo thời gian giảm dần, nên
    // những từ vừa học luôn nằm trong danh sách.
    const data = await callApi("generate", { learned: learnedTerms });
    if (!data) return;

    setBusy(true);
    try {
      const { sessionId: id } = await startLessonSession(data.lesson, "APP");
      setSessionId(id);
      setLesson(data.lesson);
      setGrade(null);
      setMc(Array(ITEMS).fill(-1));
      setFill(Array(ITEMS).fill(""));
      setWriting(Array(ITEMS).fill(""));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được bài học.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!lesson || !sessionId) return;
    const answers = { multipleChoice: mc, fillBlanks: fill, writing };
    const data = await callApi("grade", { lesson, answers });
    if (!data) return;

    setBusy(true);
    try {
      await recordGrade(sessionId, answers, data.grade, "APP");
      setGrade(data.grade);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được kết quả chấm.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 p-4 pb-28">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Học từ vựng hàng ngày</h1>
          <p className="text-sm text-foreground/55">TOEIC 550 · Tiếng Anh cho Java/IT</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <button
            disabled={busy}
            onClick={generate}
            className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {busy ? "Đang xử lý" : "Tạo bằng AI của app"}
          </button>
          {/* Hai lối vào đứng ngang nhau, không giấu lối nào sau menu. */}
          <button
            type="button"
            onClick={() => setShowImport((open) => !open)}
            aria-expanded={showImport}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-dark underline underline-offset-2"
          >
            <ClipboardPaste className="size-3.5" />
            {showImport ? "Đóng phần nạp bài học" : "Nạp bài học có sẵn"}
          </button>
        </div>
      </header>

      <LegacyMigration onDone={() => router.refresh()} />

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {showImport && (
        <ImportLesson
          learnedTerms={learnedTerms}
          onUse={(imported, id) => {
            setLesson(imported);
            setSessionId(id);
            setGrade(null);
            setMc(Array(ITEMS).fill(-1));
            setFill(Array(ITEMS).fill(""));
            setWriting(Array(ITEMS).fill(""));
            setShowImport(false);
            setError("");
            router.refresh();
          }}
        />
      )}

      {!lesson && !showImport && (
        <section className={`${CARD} text-sm text-foreground/70`}>
          Nhận 5 từ mới, luyện tập và được chấm điểm. Bạn chọn để app gọi AI, hoặc tự nạp bài học
          sinh sẵn ở AI khác cho nhanh. Các từ đã học sẽ tự vào bộ thẻ Từ vựng hàng ngày để ôn lại
          theo lịch.
        </section>
      )}

      {lesson && (
        <>
          <section className="space-y-3">
            <h2 className="font-semibold">A · Từ vựng hôm nay</h2>
            {lesson.words.map((word, index) => (
              <article className={CARD} key={index}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold">{word.term}</h3>
                  <span className="text-xs text-foreground/50">
                    {word.partOfSpeech} · {word.ipa}
                  </span>
                  <button
                    type="button"
                    aria-label={`Phát âm ${word.term}`}
                    onClick={() => speechSynthesis.speak(new SpeechSynthesisUtterance(word.term))}
                    className="text-foreground/40 transition-colors hover:text-brand-dark"
                  >
                    <Volume2 className="size-4" />
                  </button>
                </div>
                <p>{word.meaningVi}</p>
                <p className="mt-1 text-sm text-foreground/60">{word.context}</p>
                <p className="text-sm">Đồng nghĩa: {word.synonyms.join(", ")}</p>
                <p className="mt-2 text-sm">
                  <i>{word.exampleEn}</i>
                  <br />
                  {word.exampleVi}
                </p>
              </article>
            ))}
          </section>

          <section className="space-y-3">
            <h2 className="font-semibold">B · Bài tập</h2>

            <div className={CARD}>
              <h3 className="font-medium">Part 1 · Chọn đáp án</h3>
              {lesson.multipleChoice.map((question, index) => (
                <fieldset key={index} className="my-3">
                  <legend>
                    {index + 1}. {question.question}
                  </legend>
                  {question.options.map((option, optionIndex) => (
                    <label key={optionIndex} className="mr-4 inline-flex gap-1">
                      <input
                        type="radio"
                        name={`mc${index}`}
                        checked={mc[index] === optionIndex}
                        onChange={() => setMc(mc.map((x, k) => (k === index ? optionIndex : x)))}
                      />
                      {String.fromCharCode(65 + optionIndex)}. {option}
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>

            <div className={CARD}>
              <h3 className="font-medium">Part 2 · Điền từ</h3>
              {lesson.fillBlanks.map((question, index) => (
                <label key={index} className="my-3 block">
                  {index + 1}. {question.sentence}
                  <input
                    className="ml-2 border-b border-indigo-300 px-2 py-1 outline-none"
                    value={fill[index]}
                    onChange={(e) => setFill(fill.map((x, k) => (k === index ? e.target.value : x)))}
                  />
                </label>
              ))}
            </div>

            <div className={CARD}>
              <h3 className="font-medium">Part 3 · Đặt câu</h3>
              {lesson.writingPrompts.map((prompt, index) => (
                <label key={index} className="my-3 block text-sm">
                  {index + 1}. Dùng “{lesson.words[index].term}”: {prompt}
                  <textarea
                    className="mt-1 w-full rounded-lg border border-indigo-950/15 p-2"
                    rows={2}
                    value={writing[index]}
                    onChange={(e) =>
                      setWriting(writing.map((x, k) => (k === index ? e.target.value : x)))
                    }
                  />
                </label>
              ))}
            </div>
          </section>

          <button
            disabled={busy}
            onClick={submit}
            className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {busy ? "Đang chấm" : "Nộp bài và chấm điểm"}
          </button>

          {sessionId && (
            <ExportAnswers
              lesson={lesson}
              answers={{ multipleChoice: mc, fillBlanks: fill, writing }}
              sessionId={sessionId}
              alreadyGraded={grade !== null}
              onGraded={(imported) => {
                setGrade(imported);
                setError("");
                router.refresh();
              }}
            />
          )}

          {grade && (
            <section className={`${CARD} space-y-2`}>
              <h2 className="text-lg font-semibold">Kết quả: {grade.score}/100</h2>
              <p>{grade.summary}</p>
              {grade.multipleChoice.map((item, index) => (
                <p key={index}>
                  Part 1 câu {index + 1}: {item.correct ? "Đúng" : "Sai"} — {item.feedback}
                </p>
              ))}
              {grade.fillBlanks.map((item, index) => (
                <p key={index}>
                  Part 2 câu {index + 1}: {item.correct ? "Đúng" : "Sai"} · đáp án: {item.expected} —{" "}
                  {item.feedback}
                </p>
              ))}
              {grade.writing.map((item, index) => (
                <article key={index} className="border-t pt-2">
                  <p>
                    Part 3 câu {index + 1} · {item.score}/10
                  </p>
                  <p>
                    {item.feedback} {item.errors.join("; ")}
                  </p>
                  <p>Gợi ý: {item.suggested}</p>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <section className={CARD}>
        <h2 className="font-semibold">Lịch sử học</h2>
        {sessions.length === 0 ? (
          <p className="mt-1 text-sm text-foreground/50">Chưa có phiên học.</p>
        ) : (
          sessions.map((session) => (
            <p key={session.id} className="mt-2 text-sm">
              {new Date(session.createdAt).toLocaleDateString("vi-VN")} · {session.terms.join(", ")}
              {session.score !== null ? ` · ${session.score}/100` : ""}
            </p>
          ))
        )}
      </section>
    </main>
  );
}

/** localStorage không tự đổi dưới chân app, nên không cần đăng ký lắng nghe gì. */
const subscribeToNothing = () => () => {};

/** Số buổi học cũ còn nằm trong trình duyệt và chưa được hỏi tới. */
function readLegacyCount(): number {
  try {
    if (localStorage.getItem(LEGACY_ASKED_KEY)) return 0;
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
    return Array.isArray(raw) ? raw.length : 0;
  } catch {
    // Dữ liệu cũ hỏng thì coi như không có gì để chuyển.
    return 0;
  }
}

/**
 * Lời mời chuyển lịch sử cũ từ localStorage vào tài khoản.
 *
 * Chỉ hiện khi trình duyệt này thật sự còn dữ liệu cũ và người dùng chưa trả
 * lời lần nào. Từ chối thì dữ liệu cũ vẫn nằm nguyên trong localStorage, app
 * chỉ thôi hỏi lại.
 */
function LegacyMigration({ onDone }: { onDone: () => void }) {
  // localStorage là trạng thái nằm ngoài React. Đọc nó bằng useSyncExternalStore
  // thay vì useEffect cộng setState: cách này không gây render dây chuyền, và
  // snapshot phía server trả 0 nên lần render đầu của server với của client
  // khớp nhau, không lệch lúc hydrate.
  const storedCount = useSyncExternalStore(subscribeToNothing, readLegacyCount, () => 0);
  const [answered, setAnswered] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const count = answered ? 0 : storedCount;

  if (result) {
    return (
      <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        Đã chuyển {result.imported} buổi học vào tài khoản
        {result.skipped > 0 ? `, bỏ qua ${result.skipped} buổi có dữ liệu hỏng` : ""}.
      </p>
    );
  }

  if (count === 0) return null;

  function accept() {
    startTransition(async () => {
      const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
      const outcome = await migrateLegacyHistory(raw);
      localStorage.removeItem(LEGACY_KEY);
      localStorage.setItem(LEGACY_ASKED_KEY, "done");
      setResult(outcome);
      onDone();
    });
  }

  function decline() {
    // Chỉ thôi hỏi lại. Dữ liệu cũ vẫn nằm nguyên trong localStorage.
    localStorage.setItem(LEGACY_ASKED_KEY, "declined");
    setAnswered(true);
  }

  return (
    <section className="space-y-2 rounded-xl border border-amber-900/15 bg-amber-50/60 p-3">
      <p className="text-sm text-amber-900">
        Trình duyệt này còn {count} buổi học cũ lưu ngoài tài khoản. Chuyển vào tài khoản thì chúng
        hiện được ở mọi thiết bị, và các từ trong đó cũng vào bộ thẻ để ôn lại.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={accept}
          className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          {pending ? "Đang chuyển" : "Chuyển vào tài khoản"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={decline}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-900/70"
        >
          Để sau
        </button>
      </div>
    </section>
  );
}
