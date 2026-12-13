"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import {
  clearTimer,
  createTimer,
  elapsedOf,
  formatDuration,
  parseTimerElapsed,
  pauseTimer,
  readTimerRaw,
  resumeTimer,
  writeTimerElapsed,
} from "@/lib/vocab-timer";

/**
 * Đồng hồ đếm thời gian làm bài, hiện ở thanh tiến độ phía trên bài tập.
 *
 * Số đo được ghi vào localStorage mỗi giây, nên tải lại trang hay lỡ tắt app
 * thì đồng hồ chạy tiếp từ chỗ cũ. Lúc nộp bài, màn cha đọc số đo bằng
 * `readDurationSec` rồi gọi `finishExerciseTimer` khi đã lưu điểm xong.
 *
 * Lần render đầu (cả trên server) hiện "--:--", số thật chỉ có sau khi đọc
 * localStorage ở trình duyệt, để không lệch nội dung lúc hydrate.
 */

/**
 * Buổi học đã nộp xong. Đồng hồ của buổi đó có thể vẫn còn gắn trên màn hình
 * thêm một nhịp trước khi React gỡ nó ra, và không được ghi lại số đo vừa xoá.
 */
const finishedSessions = new Set<string>();

export function finishExerciseTimer(sessionId: string): void {
  finishedSessions.add(sessionId);
  clearTimer(sessionId);
}

type Props = {
  sessionId: string;
  /** Tắt khi đang chờ chấm bài, để thời gian chờ AI không tính vào bài làm. */
  running: boolean;
};

export function ExerciseTimer({ sessionId, running }: Props) {
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);

  useEffect(() => {
    let timer = createTimer(parseTimerElapsed(readTimerRaw(sessionId)));

    const save = () => {
      if (!finishedSessions.has(sessionId)) {
        writeTimerElapsed(sessionId, elapsedOf(timer, Date.now()));
      }
    };
    const show = () => setElapsedMs(elapsedOf(timer, Date.now()));

    // Chỉ chạy khi được phép và màn hình đang hiện, ví dụ khoá máy là dừng.
    const sync = () => {
      const now = Date.now();
      const visible = document.visibilityState === "visible";
      timer = running && visible ? resumeTimer(timer, now) : pauseTimer(timer, now);
      save();
      show();
    };

    const first = setTimeout(sync, 0);
    const tick = setInterval(() => {
      show();
      if (timer.runningSince !== null) save();
    }, 1000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", save);

    return () => {
      clearTimeout(first);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", save);
      timer = pauseTimer(timer, Date.now());
      save();
    };
  }, [sessionId, running]);

  const label = elapsedMs === null ? "--:--" : formatDuration(elapsedMs / 1000);

  return (
    <span
      role="timer"
      aria-label={`Thời gian làm bài ${label}`}
      className="inline-flex items-center gap-1 tabular-nums text-foreground/70"
    >
      <Timer className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}
