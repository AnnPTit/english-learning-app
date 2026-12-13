import Link from "next/link";
import { BarChart3, BookOpen, ChevronRight, RefreshCw, Sparkles } from "lucide-react";
import { formatDateTimeVi } from "@/lib/date";
import { scoreTone, type ScoreTone } from "@/lib/vocab-grading";
import { groupByDay } from "@/lib/vocab-history";
import type { SessionSummary } from "@/lib/vocab-store";
import { formatDuration } from "@/lib/vocab-timer";

/**
 * Lịch sử học, nhóm theo ngày và bấm vào được.
 *
 * Mốc ngày do `groupByDay` tính theo giờ Việt Nam. Trước đây mỗi buổi là một
 * dòng chữ không bấm được, nên những buổi đã học không dùng lại được vào việc gì.
 */

const TONE_BADGE: Record<ScoreTone, string> = {
  low: "bg-rose-100 text-rose-700",
  mid: "bg-amber-100 text-amber-700",
  high: "bg-emerald-100 text-emerald-700",
};

type Props = {
  sessions: SessionSummary[];
  /** Bằng giới hạn của `listSessions`. Đủ số này thì có thể còn buổi cũ hơn chưa hiện. */
  limit?: number;
};

export function SessionList({ sessions, limit = 60 }: Props) {
  if (sessions.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-indigo-950/15 p-8 text-center">
        <BookOpen className="mx-auto size-8 text-foreground/25" />
        <p className="mt-3 text-sm font-medium">Chưa có buổi học nào</p>
        <p className="mt-1 text-sm text-foreground/55">
          Tạo bài học đầu tiên để nhận 5 từ mới và luyện tập ngay.
        </p>
      </section>
    );
  }

  const groups = groupByDay(sessions);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Lịch sử học</h2>
        <Link
          href="/vocabulary/stats"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-brand-dark transition-colors hover:bg-indigo-50"
        >
          <BarChart3 className="size-4" />
          Thống kê
        </Link>
      </div>

      {groups.map((group) => (
        <div key={group.date} className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-foreground/45">
            {group.label}
          </h3>

          {group.items.map((session) => (
            <Link
              key={session.id}
              href={`/vocabulary/${session.id}`}
              className="flex items-center gap-3 rounded-2xl border border-indigo-950/10 bg-white p-3 shadow-sm transition-colors hover:bg-indigo-50/60"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-medium">{session.title}</p>
                  {session.practiceOfId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-1.5 py-0.5 text-[11px] text-foreground/60">
                      <RefreshCw className="size-2.5" />
                      Luyện tập
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-1.5 py-0.5 text-[11px] text-foreground/60">
                    <Sparkles className="size-2.5" />
                    {session.lessonSource === "IMPORT" ? "Nạp từ ngoài" : "AI của app"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {session.terms.map((term) => (
                    <span
                      key={term}
                      className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] text-brand-dark"
                    >
                      {term}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-foreground/40">
                  {formatDateTimeVi(session.createdAt)}
                  {session.durationSec !== null && (
                    <span className="tabular-nums"> · làm trong {formatDuration(session.durationSec)}</span>
                  )}
                </p>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium tabular-nums ${
                  session.score === null
                    ? "bg-indigo-950/5 text-foreground/50"
                    : TONE_BADGE[scoreTone(session.score)]
                }`}
              >
                {session.score === null ? "Chưa chấm" : `${session.score}/100`}
              </span>
              <ChevronRight className="size-4 shrink-0 text-foreground/30" />
            </Link>
          ))}
        </div>
      ))}

      {sessions.length >= limit && (
        <p className="text-center text-xs text-foreground/45">
          Chỉ hiển thị {limit} buổi gần nhất.
        </p>
      )}
    </section>
  );
}
