"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RefreshCw } from "lucide-react";
import type { VocabLesson } from "@/lib/vocab-types";
import { startLessonSession } from "../actions";
import { AiError } from "./ai-waiting";

/**
 * Sinh một bộ bài tập mới cho đúng các từ của buổi học này.
 *
 * Chỉ gửi lên `sessionId`. Server tự đọc buổi gốc theo người đang đăng nhập,
 * nên không ai luyện tập được trên buổi học của người khác, và cũng không ai
 * gửi lên một bài tự chế rồi bảo đó là buổi học cũ của mình.
 */
export function PracticeButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const working = busy || navigating;

  async function create() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "practice", sessionId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không thể kết nối AI");

      const { sessionId: id } = await startLessonSession(
        data.lesson as VocabLesson,
        "APP",
        data.practiceOfId as string,
      );
      startNavigation(() => {
        router.replace(`/vocabulary?session=${id}`);
        router.refresh();
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tạo được bài luyện tập.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={working}
        onClick={() => void create()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
      >
        {working ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
        {working ? "Đang soạn" : "Tạo bài luyện tập"}
      </button>

      {working && (
        <p className="text-center text-xs text-foreground/50">
          AI đang soạn bài luyện tập, thường mất vài chục giây.
        </p>
      )}
      {error && <AiError message={error} onRetry={() => void create()} />}
    </div>
  );
}
