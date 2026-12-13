import Link from "next/link";
import { ChartColumn } from "lucide-react";
import { getCurrentUser } from "@/lib/current-user";
import { formatDateShortVi, todayDateString } from "@/lib/date";
import { daysBetween, estimateCycle, formatKwh, formatMoney } from "@/lib/rent";
import { getRentData } from "@/lib/rent-store";
import { RentForm } from "./rent-form";
import { ReadingList, type ReadingRow } from "./reading-list";

export const dynamic = "force-dynamic";

/**
 * Dự tính tiền trọ của kỳ hiện tại: chi phí cố định cộng tiền điện.
 *
 * Mọi con số trên trang do `estimateCycle` tính ở server từ chỉ số công tơ đã
 * lưu, nên bấm Tính toán xong chỉ cần tải lại dữ liệu là trang tự đúng.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";
const RECENT_READINGS = 10;

function Row({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p className={`text-sm ${strong ? "font-semibold" : ""}`}>{label}</p>
        {note && <p className="text-xs text-foreground/50">{note}</p>}
      </div>
      <p className={`shrink-0 tabular-nums ${strong ? "font-semibold" : "text-sm"}`}>{value}</p>
    </div>
  );
}

export default async function RentPage() {
  const user = await getCurrentUser();
  const data = await getRentData(user.id);
  const today = todayDateString();

  const estimate = estimateCycle({
    readings: data.readings,
    today,
    billingDay: data.billingDay,
    electricPrice: data.electricPrice,
    fixedCosts: data.fixedCosts,
  });
  const { cycle } = estimate;
  const price = formatMoney(data.electricPrice);

  const recent: ReadingRow[] = data.readings
    .map((item, index) => {
      const previous = data.readings[index - 1];
      return {
        date: item.date,
        reading: item.reading,
        usedKwh: previous ? Math.max(0, item.reading - previous.reading) : null,
        spanDays: previous ? daysBetween(previous.date, item.date) : 0,
      };
    })
    .reverse()
    .slice(0, RECENT_READINGS);

  return (
    <main className="mx-auto w-full max-w-md flex-1 space-y-4 p-4 pb-28">
      <div className="flex items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-xl font-semibold">Tiền trọ</h1>
          <p className="text-sm text-foreground/55">
            Kỳ {formatDateShortVi(cycle.start)} đến {formatDateShortVi(cycle.end)}
          </p>
        </div>
        <Link
          href="/rent/stats"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-brand-dark transition-colors hover:bg-indigo-50"
        >
          <ChartColumn className="size-4" />
          Thống kê điện
        </Link>
      </div>

      <RentForm
        today={today}
        electricPrice={data.electricPrice}
        billingDay={data.billingDay}
        fixedCosts={data.fixedCosts}
        latest={estimate.latest}
      />

      <section className={`${CARD} space-y-2`}>
        <div className="text-center">
          <p className="text-xs text-foreground/55">
            {estimate.totalProjected !== null ? "Dự kiến cả kỳ" : "Tạm tính đến nay"}
          </p>
          <p className="text-3xl font-semibold">
            {formatMoney(estimate.totalProjected ?? estimate.totalSoFar)}
          </p>
          {estimate.todayKwh !== null && (
            <p className="mt-1 inline-flex rounded-full bg-indigo-950/5 px-2.5 py-1 text-xs text-foreground/70">
              Hôm nay dùng {formatKwh(estimate.todayKwh)}
            </p>
          )}
        </div>

        <div className="divide-y divide-indigo-950/5 border-t border-indigo-950/5 pt-1">
          {data.fixedCosts
            .filter((cost) => cost.amount > 0)
            .map((cost, index) => (
              <Row key={`${cost.name}-${index}`} label={cost.name} value={formatMoney(cost.amount)} />
            ))}
          <Row
            label="Tiền điện đến nay"
            value={formatMoney(estimate.electricUsedCost)}
            note={`${formatKwh(estimate.usedKwh)} × ${price}`}
          />
          <Row label="Tạm tính đến nay" value={formatMoney(estimate.totalSoFar)} strong />
          {estimate.projectedKwh !== null && estimate.electricProjectedCost !== null && (
            <Row
              label="Tiền điện dự kiến cả kỳ"
              value={formatMoney(estimate.electricProjectedCost)}
              note={`Khoảng ${formatKwh(estimate.projectedKwh)}, trung bình ${formatKwh(estimate.avgDailyKwh ?? 0)} mỗi ngày`}
            />
          )}
        </div>

        {estimate.projectedKwh === null && (
          <p className="rounded-xl bg-indigo-950/5 p-3 text-xs text-foreground/60">
            Cần ít nhất hai lần ghi chỉ số trong kỳ (tính cả chỉ số ngày chốt) để dự kiến tiền điện cả kỳ.
          </p>
        )}
      </section>

      {recent.length > 0 && (
        <section className={`${CARD} space-y-1`}>
          <h2 className="font-semibold">Chỉ số đã ghi</h2>
          <ReadingList rows={recent} today={today} />
        </section>
      )}
    </main>
  );
}
