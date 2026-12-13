"use client";

import { ColumnChart } from "@/components/charts";
import { formatDateShortVi, formatDateVi } from "@/lib/date";
import { formatKwh, type ChartDay, type CycleTotal } from "@/lib/rent";

/**
 * Hai biểu đồ cột của trang thống kê điện, dựng trên `ColumnChart` dùng chung.
 *
 * Cột nhạt là số liệu ước tính (ngày bỏ ghi, số điện được chia đều) hoặc kỳ
 * đang dùng dở. Hộp số liệu nói rõ điều đó bằng chữ, không chỉ bằng màu.
 */

const kwhTick = (value: number) => `${value.toLocaleString("vi-VN")}`;

export function DailyElectricChart({ days, today }: { days: ChartDay[]; today: string }) {
  return (
    <ColumnChart
      ariaLabel={`Số điện dùng mỗi ngày trong ${days.length} ngày gần nhất, tính bằng kWh`}
      formatTick={kwhTick}
      labels={{
        first: days.length ? formatDateShortVi(days[0].date) : "",
        last: days.at(-1)?.date === today ? "Hôm nay" : formatDateShortVi(days.at(-1)?.date ?? today),
      }}
      items={days.map((day) => ({
        key: day.date,
        value: day.kwh,
        muted: day.estimated,
        tooltip: (
          <>
            <p className="font-semibold">{day.date === today ? "Hôm nay" : formatDateVi(day.date)}</p>
            <p className="text-white/75">
              {day.kwh === null ? "Chưa có số liệu" : formatKwh(day.kwh)}
              {day.estimated && " (ước tính, chia đều từ lần ghi trước)"}
            </p>
          </>
        ),
      }))}
    />
  );
}

export function CycleElectricChart({ cycles }: { cycles: CycleTotal[] }) {
  return (
    <ColumnChart
      height={170}
      ariaLabel={`Tổng số điện của ${cycles.length} kỳ gần nhất, tính bằng kWh`}
      formatTick={kwhTick}
      labels={cycles.map((cycle) => `T${Number(cycle.start.slice(5, 7))}`)}
      items={cycles.map((cycle) => ({
        key: cycle.start,
        value: cycle.measuredDays > 0 ? cycle.kwh : null,
        muted: cycle.current,
        tooltip: (
          <>
            <p className="font-semibold">
              {formatDateShortVi(cycle.start)} đến {formatDateShortVi(cycle.nextStart)}
            </p>
            <p className="text-white/75">
              {cycle.measuredDays === 0
                ? "Chưa có số liệu"
                : `${formatKwh(cycle.kwh)}, có số liệu ${cycle.measuredDays}/${cycle.days} ngày`}
              {cycle.current && " (kỳ đang dùng)"}
            </p>
          </>
        ),
      }))}
    />
  );
}
