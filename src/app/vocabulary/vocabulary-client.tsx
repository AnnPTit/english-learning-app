"use client";

import { useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, LoaderCircle, Sparkles } from "lucide-react";
import { clearDraft, parseDraft, readDraftRaw, writeDraft } from "@/lib/vocab-draft";
import { countAnswered, readAnswers, TOTAL_QUESTIONS, type VocabAnswers } from "@/lib/vocab-grading";
import type { SessionDetail, SessionSummary } from "@/lib/vocab-store";
import { readDurationSec } from "@/lib/vocab-timer";
import type { VocabGrade, VocabLesson } from "@/lib/vocab-types";
import { recordGrade, startLessonSession } from "./actions";
import { ExportAnswers } from "./export-answers";
import { ImportLesson } from "./import-lesson";
import { AiError, AiWaiting } from "./components/ai-waiting";
import { ExerciseForm } from "./components/exercise-form";
import { ExerciseTimer, finishExerciseTimer } from "./components/exercise-timer";
import { GradeResult } from "./components/grade-result";
import { LegacyMigration } from "./components/legacy-migration";
import { SessionList } from "./components/session-list";
import { StudySteps, type StudyStep } from "./components/study-steps";
import { WordCarousel } from "./components/word-carousel";

/**
 * Màn học từ vựng.
 *
 * Buổi học đang mở do đường dẫn quyết định (`/vocabulary?session=...`), không
 * phải do state của component. Nhờ vậy ba lối vào một buổi học, tạo mới, nạp từ
 * ngoài và luyện tập lại, đều đi chung một đường, và bấm tải lại trang không
 * làm mất buổi đang học.
 */

const EMPTY_ANSWERS: VocabAnswers = readAnswers({});
const DRAFT_DEBOUNCE_MS = 500;

/** Nháp nằm ngoài React và không tự đổi dưới chân app. */
const subscribeToNothing = () => () => {};

type Props = {
  sessions: SessionSummary[];
  learnedTerms: string[];
  session: SessionDetail | null;
  initialStep: StudyStep;
};

export default function VocabularyClient({ sessions, learnedTerms, session, initialStep }: Props) {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const [localGrade, setLocalGrade] = useState<VocabGrade | null>(null);
  const [localDuration, setLocalDuration] = useState<number | null>(null);
  const [answers, setAnswers] = useState<VocabAnswers | null>(null);
  const [step, setStep] = useState<StudyStep>(initialStep);

  // Đổi buổi học thì chỉnh state ngay trong lúc render, không dùng effect. Đây
  // là cách React khuyên dùng khi state phải theo prop, và cũng là cách duy
  // nhất không vướng rule react-hooks/set-state-in-effect.
  const [adoptedId, setAdoptedId] = useState<string | null>(session?.id ?? null);
  if ((session?.id ?? null) !== adoptedId) {
    setAdoptedId(session?.id ?? null);
    setLocalGrade(null);
    setLocalDuration(null);
    setAnswers(null);
    setStep(initialStep);
    setConfirmSubmit(false);
  }

  const sessionId = session?.id ?? null;
  const lesson = session?.lesson ?? null;
  const grade = localGrade ?? session?.grade ?? null;
  const durationSec = localDuration ?? session?.durationSec ?? null;

  // Nháp đọc bằng useSyncExternalStore: lần render trên server trả null nên
  // không lệch lúc hydrate, sau đó React tự render lại với giá trị thật.
  const draftRaw = useSyncExternalStore(
    subscribeToNothing,
    () => readDraftRaw(sessionId),
    () => null,
  );
  const draftAnswers = useMemo(() => parseDraft(draftRaw), [draftRaw]);
  const currentAnswers = answers ?? draftAnswers ?? session?.answers ?? EMPTY_ANSWERS;

  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function updateAnswers(next: VocabAnswers) {
    setAnswers(next);
    setConfirmSubmit(false);
    if (!sessionId) return;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => writeDraft(sessionId, next), DRAFT_DEBOUNCE_MS);
  }

  function goToStep(next: StudyStep) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function openSession(id: string, at: StudyStep = "words") {
    startNavigation(() => {
      router.replace(`/vocabulary?session=${id}${at === "words" ? "" : `&step=${at}`}`);
      router.refresh();
    });
  }

  async function callApi(action: string, extra: object = {}) {
    const response = await fetch("/api/vocabulary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Không thể kết nối AI");
    return data;
  }

  /** Gói một việc có gọi AI: khoá nút, bắt lỗi, và nhớ cách chạy lại. */
  async function run(task: () => Promise<void>, fallbackMessage: string) {
    setBusy(true);
    setError("");
    setRetry(null);
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : fallbackMessage);
      setRetry(() => () => void run(task, fallbackMessage));
    } finally {
      setBusy(false);
    }
  }

  function generate() {
    void run(async () => {
      // Danh sách loại trừ đã sắp từ mới nhất trước ở server.
      const data = await callApi("generate", { learned: learnedTerms });
      const { sessionId: id } = await startLessonSession(data.lesson as VocabLesson, "APP");
      openSession(id);
    }, "Không tạo được bài học.");
  }

  function practice() {
    if (!sessionId) return;
    void run(async () => {
      const data = await callApi("practice", { sessionId });
      const { sessionId: id } = await startLessonSession(
        data.lesson as VocabLesson,
        "APP",
        data.practiceOfId as string,
      );
      openSession(id);
    }, "Không tạo được bài luyện tập.");
  }

  function submit() {
    if (!lesson || !sessionId) return;
    if (countAnswered(currentAnswers) < TOTAL_QUESTIONS && !confirmSubmit) {
      setConfirmSubmit(true);
      return;
    }
    setConfirmSubmit(false);

    // Chốt thời gian ngay lúc bấm nộp, thời gian chờ AI chấm không tính vào bài.
    const measured = readDurationSec(sessionId);

    void run(async () => {
      const data = await callApi("grade", { lesson, answers: currentAnswers });
      await recordGrade(sessionId, currentAnswers, data.grade as VocabGrade, "APP", measured);
      clearDraft(sessionId);
      finishExerciseTimer(sessionId);
      if (measured !== null) setLocalDuration(measured);
      setLocalGrade(data.grade as VocabGrade);
      goToStep("result");
      router.refresh();
    }, "Không chấm được bài.");
  }

  const working = busy || navigating;
  const remaining = TOTAL_QUESTIONS - countAnswered(currentAnswers);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 p-4 pb-28">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">
            {lesson ? lesson.title : "Học từ vựng hàng ngày"}
          </h1>
          <p className="text-sm text-foreground/55">TOEIC 550 · Tiếng Anh cho Java/IT</p>
        </div>

        {!session && (
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <button
              type="button"
              disabled={working}
              onClick={generate}
              className="flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
            >
              {working ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {working ? "Đang xử lý" : "Tạo bằng AI của app"}
            </button>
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
        )}
      </header>

      <LegacyMigration onDone={() => router.refresh()} />

      {error && <AiError message={error} onRetry={retry ?? undefined} />}

      {session && <StudySteps current={step} hasGrade={grade !== null} onChange={goToStep} />}

      {session?.lessonBroken && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Không đọc được dữ liệu của buổi học này.
        </p>
      )}

      {working && !lesson && <AiWaiting message="AI đang soạn bài, thường mất vài chục giây." />}

      {showImport && !session && (
        <ImportLesson learnedTerms={learnedTerms} onUse={(_, id) => openSession(id)} />
      )}

      {lesson && step === "words" && (
        <WordCarousel
          words={lesson.words}
          action={{ label: "Bắt đầu làm bài", onClick: () => goToStep("exercise") }}
        />
      )}

      {lesson && step === "exercise" && (
        <>
          {confirmSubmit && (
            <div className="space-y-2 rounded-xl border border-amber-900/15 bg-amber-50/70 p-3">
              <p className="text-sm text-amber-900">
                Còn {remaining} câu chưa làm, vẫn nộp bài? Câu bỏ trống được 0 điểm.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={submit}
                  className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Vẫn nộp
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-900/70"
                >
                  Quay lại làm tiếp
                </button>
              </div>
            </div>
          )}

          <ExerciseForm
            lesson={lesson}
            answers={currentAnswers}
            onChange={updateAnswers}
            onSubmit={submit}
            busy={working}
            timer={
              sessionId && grade === null ? (
                <ExerciseTimer sessionId={sessionId} running={!working} />
              ) : null
            }
            footer={
              sessionId ? (
                <ExportAnswers
                  lesson={lesson}
                  answers={currentAnswers}
                  sessionId={sessionId}
                  alreadyGraded={grade !== null}
                  onGraded={(imported) => {
                    const measured = readDurationSec(sessionId);
                    if (measured !== null) setLocalDuration(measured);
                    setLocalGrade(imported);
                    setError("");
                    clearDraft(sessionId);
                    finishExerciseTimer(sessionId);
                    goToStep("result");
                    router.refresh();
                  }}
                />
              ) : null
            }
          />
        </>
      )}

      {lesson && step === "result" && grade && (
        <GradeResult
          lesson={lesson}
          answers={currentAnswers}
          grade={grade}
          durationSec={durationSec}
          onPractice={practice}
          practiceBusy={working}
          onRestart={() => startNavigation(() => router.replace("/vocabulary"))}
        />
      )}

      {!session && <SessionList sessions={sessions} />}
    </main>
  );
}
