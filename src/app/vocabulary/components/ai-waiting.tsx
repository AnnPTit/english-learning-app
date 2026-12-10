"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";

/**
 * Khung chờ khi đang đợi AI, kèm số giây đã trôi.
 *
 * Model miễn phí có lúc mất gần một phút. Không hiện gì thì người dùng tưởng
 * app treo và bấm lại, nên đồng hồ ở đây vừa để trấn an vừa để họ biết là nên
 * chờ chứ không nên bấm nữa.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

export function AiWaiting({ message }: { message: string }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // setState nằm trong callback của bộ đếm, không chạy đồng bộ trong effect,
    // nên không vướng rule react-hooks/set-state-in-effect.
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className={`${CARD} space-y-3`} aria-live="polite">
      <div className="flex items-center gap-2 text-sm text-foreground/70">
        <LoaderCircle className="size-4 shrink-0 animate-spin text-brand" />
        <span className="flex-1">{message}</span>
        <span className="shrink-0 tabular-nums text-foreground/45">{seconds}s</span>
      </div>

      {/* Khung xám đúng hình dạng phần sắp hiện, để trang không nhảy khi có dữ liệu. */}
      <div className="h-64 animate-pulse rounded-2xl bg-indigo-950/5" />
      <div className="flex justify-center gap-2">
        <div className="h-8 w-8 animate-pulse rounded-full bg-indigo-950/5" />
        <div className="h-8 w-12 animate-pulse rounded-full bg-indigo-950/5" />
        <div className="h-8 w-8 animate-pulse rounded-full bg-indigo-950/5" />
      </div>
    </section>
  );
}

/** Thông báo lỗi kèm nút gửi lại đúng yêu cầu vừa hỏng. */
export function AiError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-medium text-white"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}
