import Link from "next/link";
import { ArrowLeft, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { formatDateShortVi, formatDateVi, todayDateString } from "@/lib/date";
import { buildElectricStats, estimateCycle, formatKwh, formatMoney, STATS_CYCLES, STATS_DAYS } from "@/lib/rent";
import { getRentData } from "@/lib/rent-store";
import { CycleElectricChart, DailyElectricChart } from "./electric-charts";

export const dynamic = "force-dynamic";

/** Thống kê số điện đã dùng, tính từ các chỉ số công tơ đã ghi. */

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

export default async function ElectricStatsPage() {
  const user = await getCurrentUser();
  const data = await getRentData(user.id);
  const today = todayDateString();

  const stats = buildElectricStats(data.readings, today, data.billingDay);
  const estimate = estimateCycle({
    readings: data.readings,
    today,
    billingDay: data.billingDay,
    electricPrice: data.electricPrice,
    fixedCosts: data.fixedCosts,
  });
  const previousCycle = stats.cycles.at(-2);
  const hasDaily = stats.daily.some((day) => day.kwh !== null);
  const hasCycles = stats.cycles.some((cycle) => cycle.measuredDays > 0);

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-4 p-4 pb-28">
      <Link
        href="/rent"
        className="inline-flex items-center gap-1.5 text-sm text-foreground/60 transition-colors hover:text-brand-dark"
      >
        <ArrowLeft className="size-4" />
        Tiền trọ
      </Link>

      <header>
        <h1 className="text-xl font-semibold">Thống kê điện</h1>
        <p className="text-sm text-foreground/55">Tính từ các chỉ số công tơ đã ghi.</p>
      </header>

      {stats.readingCount < 2 ? (
        <section className="rounded-2xl border border-dashed border-indigo-950/15 p-8 text-center">
          <Zap className="mx-auto size-8 text-foreground/25" />
          <p className="mt-3 text-sm font-medium">Chưa đủ số liệu</p>
          <p className="mt-1 text-sm text-foreground/55">
            Ghi chỉ số công tơ ít nhất hai ngày ở trang Tiền trọ, thống kê sẽ xuất hiện ở đây.
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Tile
              label="Kỳ này đã dùng"
              value={formatKwh(estimate.usedKwh)}
              note={`Thành tiền ${formatMoney(estimate.electricUsedCost)}`}
            />
            <Tile
              label="Dự kiến cả kỳ"
              value={estimate.projectedKwh !== null ? formatKwh(estimate.projectedKwh) : "Chưa đủ số liệu"}
              note={
                estimate.electricProjectedCost !== null
                  ? `Khoảng ${formatMoney(estimate.electricProjectedCost)}`
                  : undefined
              }
            />
            <Tile
              label="Trung bình mỗi ngày"
              value={stats.avgDailyKwh !== null ? formatKwh(stats.avgDailyKwh) : "Chưa có"}
              note={
                stats.peakDay
                  ? `Trong ${STATS_DAYS} ngày qua, cao nhất ${formatKwh(stats.peakDay.kwh)} ngày ${formatDateShortVi(stats.peakDay.date)}`
                  : `Trong ${STATS_DAYS} ngày qua`
              }
            />
            <Tile
              label="Kỳ trước"
              value={previousCycle && previousCycle.measuredDays > 0 ? formatKwh(previousCycle.kwh) : "Chưa có"}
              note={
                previousCycle
                  ? `${formatDateShortVi(previousCycle.start)} đến ${formatDateShortVi(previousCycle.nextStart)}`
                  : undefined
              }
            />
          </div>

          <section className={`${CARD} space-y-2`}>
            <div>
              <h2 className="font-semibold">Số điện mỗi ngày</h2>
              <p className="text-xs text-foreground/55">
                {STATS_DAYS} ngày gần nhất, tính bằng kWh. Cột nhạt là ngày ước tính do không ghi chỉ số.
              </p>
            </div>
            {hasDaily ? (
              <DailyElectricChart days={stats.daily} today={today} />
            ) : (
              <p className="rounded-xl bg-indigo-950/5 p-3 text-sm text-foreground/60">
                Chưa có số liệu trong {STATS_DAYS} ngày qua.
              </p>
            )}
          </section>

          <section className={`${CARD} space-y-2`}>
            <div>
              <h2 className="font-semibold">Số điện theo kỳ</h2>
              <p className="text-xs text-foreground/55">
                {STATS_CYCLES} kỳ gần nhất, chốt số ngày {data.billingDay} hằng tháng. Cột nhạt là kỳ đang dùng.
              </p>
            </div>
            {hasCycles ? (
              <CycleElectricChart cycles={stats.cycles} />
            ) : (
              <p className="rounded-xl bg-indigo-950/5 p-3 text-sm text-foreground/60">Chưa có số liệu.</p>
            )}
          </section>

          <details className={`${CARD} text-sm`}>
            <summary className="cursor-pointer font-medium">Xem số liệu dạng bảng</summary>

            <table className="mt-3 w-full text-left">
              <caption className="pb-1 text-left text-xs text-foreground/55">Theo kỳ</caption>
              <tbody>
                {[...stats.cycles].reverse().map((cycle) => (
                  <tr key={cycle.start} className="border-t border-indigo-950/5">
                    <td className="py-1.5 pr-2">
                      {formatDateShortVi(cycle.start)} đến {formatDateShortVi(cycle.nextStart)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {cycle.measuredDays > 0 ? formatKwh(cycle.kwh) : "Chưa có"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="mt-4 w-full text-left">
              <caption className="pb-1 text-left text-xs text-foreground/55">Theo ngày</caption>
              <tbody>
                {[...stats.daily].reverse().map((day) => (
                  <tr key={day.date} className="border-t border-indigo-950/5">
                    <td className="py-1.5 pr-2">{day.date === today ? "Hôm nay" : formatDateVi(day.date)}</td>
                    <td className="py-1.5 text-right tabular-nums text-foreground/70">
                      {day.kwh === null ? "Chưa có" : `${formatKwh(day.kwh)}${day.estimated ? " (ước tính)" : ""}`}
                    </td>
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
