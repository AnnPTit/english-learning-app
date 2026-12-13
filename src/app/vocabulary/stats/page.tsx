import Link from "next/link";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { formatDateShortVi, formatDateVi, todayDateString } from "@/lib/date";
import { DAILY_RANGE, describeDay, TREND_SIZE } from "@/lib/vocab-stats";
import { getVocabStats } from "@/lib/vocab-store";
import { formatDurationWords } from "@/lib/vocab-timer";
import { DailyTimeChart, PartBars, ScoreTrendChart } from "./stats-charts";

export const dynamic = "force-dynamic";

/**
 * Thống kê kết quả học từ vựng: các con số tổng quan, điểm từng bài gần đây,
 * điểm trung bình theo từng phần bài tập, và thời gian làm bài mỗi ngày.
 *
 * Mọi phép tính nằm trong `src/lib/vocab-stats.ts`, trang này chỉ hiển thị.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={`${CARD} space-y-0.5`}>
      <p className="text-xs text-foreground/55">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      {note && <p className="text-xs text-foreground/50">{note}</p>}
    </div>
  );
}

export default async function VocabularyStatsPage() {
  const user = await getCurrentUser();
  const stats = await getVocabStats(user.id);
  const today = todayDateString();

  const timedInRange = stats.daily.some((day) => day.durationSec > 0);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 p-4 pb-28">
      <Link
        href="/vocabulary"
        className="inline-flex items-center gap-1.5 text-sm text-foreground/60 transition-colors hover:text-brand-dark"
      >
        <ArrowLeft className="size-4" />
        Học từ vựng
      </Link>

      <header>
        <h1 className="text-xl font-semibold">Thống kê học từ vựng</h1>
        <p className="text-sm text-foreground/55">Tính trên các bài đã chấm điểm.</p>
      </header>

      {stats.gradedCount === 0 ? (
        <section className="rounded-2xl border border-dashed border-indigo-950/15 p-8 text-center">
          <BarChart3 className="mx-auto size-8 text-foreground/25" />
          <p className="mt-3 text-sm font-medium">Chưa có bài nào được chấm</p>
          <p className="mt-1 text-sm text-foreground/55">
            Làm và nộp bài đầu tiên, thống kê sẽ xuất hiện ở đây.
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Bài đã chấm" value={stats.gradedCount.toLocaleString("vi-VN")} />
            <Tile
              label="Điểm trung bình"
              value={`${stats.averageScore ?? 0}/100`}
              note={stats.bestScore !== null ? `Cao nhất ${stats.bestScore}` : undefined}
            />
            <Tile label="Từ đã học" value={stats.learnedWords.toLocaleString("vi-VN")} />
            <Tile
              label="Thời gian làm bài"
              value={formatDurationWords(stats.totalDurationSec)}
              note={
                stats.averageDurationSec !== null
                  ? `Trung bình ${formatDurationWords(stats.averageDurationSec)} mỗi bài`
                  : "Chưa có bài nào được đo"
              }
            />
          </div>

          <section className={`${CARD} space-y-2`}>
            <div>
              <h2 className="font-semibold">Điểm từng bài</h2>
              <p className="text-xs text-foreground/55">
                {stats.trend.length < TREND_SIZE
                  ? `${stats.trend.length} bài đã chấm, cũ nhất bên trái`
                  : `${TREND_SIZE} bài gần nhất, cũ nhất bên trái`}
              </p>
            </div>
            <ScoreTrendChart points={stats.trend} />
          </section>

          {stats.parts.length > 0 && (
            <section className={`${CARD} space-y-3`}>
              <div>
                <h2 className="font-semibold">Tỉ lệ điểm theo phần</h2>
                <p className="text-xs text-foreground/55">
                  Điểm trung bình so với điểm tối đa của từng phần, trên {stats.partSampleSize} bài
                </p>
              </div>
              <PartBars parts={stats.parts} />
            </section>
          )}

          <section className={`${CARD} space-y-2`}>
            <div>
              <h2 className="font-semibold">Thời gian làm bài mỗi ngày</h2>
              <p className="text-xs text-foreground/55">{DAILY_RANGE} ngày gần nhất, tính bằng phút</p>
            </div>
            {timedInRange ? (
              <DailyTimeChart days={stats.daily} today={today} />
            ) : (
              <p className="rounded-xl bg-indigo-950/5 p-3 text-sm text-foreground/60">
                Chưa có số đo thời gian trong {DAILY_RANGE} ngày qua. Từ nay mỗi bài làm sẽ được
                đồng hồ ghi lại.
              </p>
            )}
          </section>

          <details className={`${CARD} text-sm`}>
            <summary className="cursor-pointer font-medium">Xem số liệu dạng bảng</summary>

            <table className="mt-3 w-full text-left">
              <caption className="pb-1 text-left text-xs text-foreground/55">Điểm từng bài</caption>
              <thead className="text-xs text-foreground/55">
                <tr>
                  <th className="py-1 font-normal">Ngày</th>
                  <th className="py-1 font-normal">Bài học</th>
                  <th className="py-1 text-right font-normal">Điểm</th>
                </tr>
              </thead>
              <tbody>
                {[...stats.trend].reverse().map((point) => (
                  <tr key={point.id} className="border-t border-indigo-950/5">
                    <td className="py-1.5 pr-2 tabular-nums">{formatDateShortVi(point.date)}</td>
                    <td className="py-1.5 pr-2">
                      <Link href={`/vocabulary/${point.id}`} className="underline underline-offset-2">
                        {point.title}
                      </Link>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{point.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="mt-4 w-full text-left">
              <caption className="pb-1 text-left text-xs text-foreground/55">Thời gian mỗi ngày</caption>
              <tbody>
                {[...stats.daily].reverse().map((day) => (
                  <tr key={day.date} className="border-t border-indigo-950/5">
                    <td className="py-1.5 pr-2">{day.date === today ? "Hôm nay" : formatDateVi(day.date)}</td>
                    <td className="py-1.5 text-right text-foreground/70">{describeDay(day)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </main>
  );
}
