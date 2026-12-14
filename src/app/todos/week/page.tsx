import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { addDays, formatDateShortVi, isDateString, todayDateString } from "@/lib/date";
import { summarizeWeek, weekStartOf } from "@/lib/timetable";
import { getWeekPlan } from "@/lib/timetable-store";
import { WeekPlanner } from "./week-planner";

export const dynamic = "force-dynamic";

const NAV_BUTTON =
  "flex size-9 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark";

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const { week } = await searchParams;
  const today = todayDateString();
  const weekStart = weekStartOf(week && isDateString(week) ? week : today);
  const weekEnd = addDays(weekStart, 6);
  const thisWeek = weekStartOf(today);

  const user = await getCurrentUser();
  const { activities, previousCount, otherCounts } = await getWeekPlan(user.id, weekStart);
  const summary = summarizeWeek(weekStart, activities);
  const percent = summary.total > 0 ? Math.round((summary.done / summary.total) * 100) : 0;
  const weekLabel =
    weekStart === thisWeek ? "Tuần này" : weekStart === addDays(thisWeek, 7) ? "Tuần sau" : weekStart === addDays(thisWeek, -7) ? "Tuần trước" : null;

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-5 p-4 pb-28">
      <div className="pt-2">
        <Link href="/todos" className="inline-flex items-center gap-0.5 text-sm text-foreground/50 hover:text-brand-dark">
          <ChevronLeft className="size-4" />
          Việc cần làm
        </Link>
        <h1 className="mt-1 text-xl font-semibold text-foreground">Thời khoá biểu</h1>
        <p className="text-sm text-foreground/50">
          Lên kế hoạch cho cả tuần. Mỗi hoạt động cũng hiện trong Việc cần làm của ngày đó.
        </p>
      </div>

      <div className="rounded-2xl border border-indigo-950/5 bg-white p-3 shadow-sm shadow-indigo-950/5">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/todos/week?week=${addDays(weekStart, -7)}`} aria-label="Tuần trước" className={NAV_BUTTON}>
            <ChevronLeft className="size-5" />
          </Link>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">
              {formatDateShortVi(weekStart)} đến {formatDateShortVi(weekEnd)}/{weekEnd.slice(0, 4)}
            </p>
            {weekLabel && weekStart === thisWeek ? (
              <p className="text-xs text-foreground/45">{weekLabel}</p>
            ) : (
              <p className="text-xs text-foreground/45">
                {weekLabel && <span>{weekLabel} · </span>}
                <Link href="/todos/week" className="text-brand-dark underline underline-offset-2">
                  Về tuần này
                </Link>
              </p>
            )}
          </div>
          <Link href={`/todos/week?week=${addDays(weekStart, 7)}`} aria-label="Tuần sau" className={NAV_BUTTON}>
            <ChevronRight className="size-5" />
          </Link>
        </div>

        {summary.total > 0 && (
          <div className="mt-2.5 space-y-1.5 border-t border-indigo-950/5 pt-2.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-foreground/55">Đã xong trong tuần</span>
              <span className="font-medium text-foreground">
                {summary.done}/{summary.total} hoạt động
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-indigo-950/5"
              role="progressbar"
              aria-label="Tiến độ trong tuần"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
      </div>

      <WeekPlanner
        key={weekStart}
        weekStart={weekStart}
        today={today}
        activities={activities}
        summary={summary.days}
        otherCounts={otherCounts}
        previousCount={previousCount}
      />
    </main>
  );
}
