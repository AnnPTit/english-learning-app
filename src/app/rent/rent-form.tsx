"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, LoaderCircle, Plus, X, Zap } from "lucide-react";
import { formatDateVi } from "@/lib/date";
import { MAX_BILLING_DAY, parseMoney, type FixedCost, type Reading } from "@/lib/rent";
import { calculateRent } from "./actions";

/**
 * Form dự tính tiền trọ.
 *
 * Ô chỉ số điện là thứ duy nhất thay đổi mỗi ngày nên nằm trên cùng, cạnh nút
 * Tính toán. Chi phí cố định nằm bên dưới, giữ nguyên giá trị đã lưu. Cả hai nút
 * đều gọi cùng một action: lưu chi phí cố định, ghi chỉ số nếu có, rồi để trang
 * tính lại ở server.
 */

const CARD = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";
const INPUT =
  "w-full rounded-xl border border-indigo-950/15 px-3 py-2 outline-none focus:border-brand disabled:bg-indigo-950/5";

type CostRow = { key: number; name: string; amount: string };

function formatAmount(value: number): string {
  return value === 0 ? "" : value.toLocaleString("vi-VN");
}

/** Giữ ô số tiền luôn có dấu chấm phân cách hàng nghìn trong lúc gõ. */
function reformatAmount(text: string): string {
  const value = parseMoney(text);
  return value === null ? "" : value.toLocaleString("vi-VN");
}

type Props = {
  today: string;
  electricPrice: number;
  billingDay: number;
  fixedCosts: FixedCost[];
  latest: Reading | null;
};

export function RentForm({ today, electricPrice, billingDay, fixedCosts, latest }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const [date, setDate] = useState(today);
  const [reading, setReading] = useState("");
  const [price, setPrice] = useState(formatAmount(electricPrice));
  const [day, setDay] = useState(String(billingDay));
  const [nextKey, setNextKey] = useState(fixedCosts.length);
  const [costs, setCosts] = useState<CostRow[]>(
    fixedCosts.map((cost, index) => ({ key: index, name: cost.name, amount: formatAmount(cost.amount) })),
  );

  function updateCost(key: number, patch: Partial<CostRow>) {
    setCosts((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    setSaved("");
  }

  function addCost() {
    setCosts((rows) => [...rows, { key: nextKey, name: "", amount: "" }]);
    setNextKey((key) => key + 1);
  }

  function submit(withReading: boolean) {
    setError("");
    setSaved("");
    const electricPriceValue = parseMoney(price);
    if (!electricPriceValue) {
      setError("Nhập giá điện cho mỗi kWh, ví dụ 3.500.");
      return;
    }
    if (withReading && !reading.trim()) {
      setError("Nhập chỉ số công tơ điện hôm nay trước khi tính.");
      return;
    }

    startTransition(async () => {
      const result = await calculateRent({
        electricPrice: electricPriceValue,
        billingDay: Number(day),
        fixedCosts: costs.map((row) => ({ name: row.name, amount: parseMoney(row.amount) ?? 0 })),
        date,
        reading: withReading ? reading : "",
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (withReading) setReading("");
      setSaved(withReading ? "Đã lưu chỉ số và tính lại." : "Đã lưu chi phí cố định.");
      router.refresh();
    });
  }

  return (
    <>
      <section className={`${CARD} space-y-3`}>
        <h2 className="flex items-center gap-2 font-semibold">
          <Zap className="size-4 text-brand" />
          Số điện hôm nay
        </h2>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-xs text-foreground/55">Chỉ số công tơ</span>
            <input
              value={reading}
              onChange={(event) => {
                setReading(event.target.value);
                setSaved("");
              }}
              inputMode="decimal"
              placeholder={latest ? latest.reading.toLocaleString("vi-VN") : "Ví dụ 12345"}
              disabled={pending}
              className={`${INPUT} tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-foreground/55">Ngày ghi</span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value || today)}
              disabled={pending}
              className={`${INPUT} min-w-0`}
            />
          </label>
        </div>

        {latest && (
          <p className="text-xs text-foreground/55">
            Lần ghi gần nhất: <span className="tabular-nums">{latest.reading.toLocaleString("vi-VN")}</span>{" "}
            ngày {latest.date === today ? "hôm nay" : formatDateVi(latest.date)}
          </p>
        )}

        <button
          type="button"
          onClick={() => submit(true)}
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:opacity-50"
        >
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Calculator className="size-4" />}
          {pending ? "Đang tính" : "Tính toán"}
        </button>

        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {saved && !error && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{saved}</p>}
      </section>

      <section className={`${CARD} space-y-3`}>
        <div>
          <h2 className="font-semibold">Chi phí cố định mỗi kỳ</h2>
          <p className="text-xs text-foreground/55">Các khoản không đổi theo ngày. Để trống số tiền nghĩa là 0 đ.</p>
        </div>

        <ul className="space-y-2">
          {costs.map((row) => (
            <li key={row.key} className="grid grid-cols-[1fr_7.5rem_auto] items-center gap-2">
              <input
                aria-label="Tên khoản chi phí"
                value={row.name}
                onChange={(event) => updateCost(row.key, { name: event.target.value })}
                placeholder="Tên khoản"
                maxLength={40}
                disabled={pending}
                className={INPUT}
              />
              <input
                aria-label={`Số tiền ${row.name || "khoản chi phí"}`}
                value={row.amount}
                onChange={(event) => updateCost(row.key, { amount: reformatAmount(event.target.value) })}
                inputMode="numeric"
                placeholder="0"
                disabled={pending}
                className={`${INPUT} text-right tabular-nums`}
              />
              <button
                type="button"
                aria-label={`Xoá khoản ${row.name || "chưa đặt tên"}`}
                onClick={() => setCosts((rows) => rows.filter((item) => item.key !== row.key))}
                disabled={pending}
                className="flex size-9 items-center justify-center rounded-lg text-foreground/40 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={addCost}
          disabled={pending}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark"
        >
          <Plus className="size-4" />
          Thêm khoản
        </button>

        <div className="grid grid-cols-2 gap-2 border-t border-indigo-950/5 pt-3">
          <label className="space-y-1">
            <span className="text-xs text-foreground/55">Giá điện (đ/kWh)</span>
            <input
              value={price}
              onChange={(event) => {
                setPrice(reformatAmount(event.target.value));
                setSaved("");
              }}
              inputMode="numeric"
              disabled={pending}
              className={`${INPUT} text-right tabular-nums`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-foreground/55">Ngày chốt số hằng tháng</span>
            <select
              value={day}
              onChange={(event) => {
                setDay(event.target.value);
                setSaved("");
              }}
              disabled={pending}
              className={INPUT}
            >
              {Array.from({ length: MAX_BILLING_DAY }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>
                  Ngày {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={() => submit(false)}
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-950/10 px-4 py-2.5 text-sm font-medium text-foreground/75 transition-colors hover:bg-indigo-50 disabled:opacity-50"
        >
          Lưu chi phí và tính lại
        </button>
      </section>
    </>
  );
}
