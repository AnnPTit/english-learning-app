"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { formatDateVi } from "@/lib/date";
import { formatKwh } from "@/lib/rent";
import { removeReading } from "./actions";

export type ReadingRow = {
  date: string;
  reading: number;
  /** Số điện dùng so với lần ghi trước, null với lần ghi đầu tiên. */
  usedKwh: number | null;
  /** Lần ghi trước cách nhiều ngày, số điện là của cả khoảng đó. */
  spanDays: number;
};

/** Các lần ghi chỉ số gần đây, có nút xoá để sửa lần nhập nhầm. */
export function ReadingList({ rows, today }: { rows: ReadingRow[]; today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove(row: ReadingRow) {
    const label = row.date === today ? "hôm nay" : formatDateVi(row.date);
    if (!window.confirm(`Xoá chỉ số ${row.reading.toLocaleString("vi-VN")} của ngày ${label}?`)) return;
    startTransition(async () => {
      await removeReading(row.date);
      router.refresh();
    });
  }

  return (
    <ul className="divide-y divide-indigo-950/5">
      {rows.map((row) => (
        <li key={row.date} className="flex items-center gap-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm">{row.date === today ? "Hôm nay" : formatDateVi(row.date)}</p>
            <p className="text-xs text-foreground/55 tabular-nums">
              Chỉ số {row.reading.toLocaleString("vi-VN")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium tabular-nums">
              {row.usedKwh === null ? "Mốc đầu" : `+${formatKwh(row.usedKwh)}`}
            </p>
            {row.spanDays > 1 && <p className="text-xs text-foreground/50">gộp {row.spanDays} ngày</p>}
          </div>
          <button
            type="button"
            aria-label={`Xoá chỉ số ngày ${row.date}`}
            onClick={() => remove(row)}
            disabled={pending}
            className="flex size-9 items-center justify-center rounded-lg text-foreground/35 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          >
            <Trash2 className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
