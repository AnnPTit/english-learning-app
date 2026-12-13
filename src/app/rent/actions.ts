"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { isDateString, todayDateString } from "@/lib/date";
import { MAX_MONEY, parseReading, sanitizeBillingDay, type FixedCost } from "@/lib/rent";
import { deleteReading, saveReading, saveRentSettings } from "@/lib/rent-store";

/**
 * Mọi thao tác lấy người dùng từ phiên đăng nhập và kiểm lại dữ liệu client
 * gửi lên, vì client có thể gửi bất cứ thứ gì.
 */

export type CalculateInput = {
  electricPrice: number;
  billingDay: number;
  fixedCosts: FixedCost[];
  /** Ngày ghi chỉ số, mặc định hôm nay. */
  date: string;
  /** Chỉ số công tơ người dùng gõ, để trống nếu chỉ sửa chi phí cố định. */
  reading: string;
};

export type CalculateResult = { ok: true } | { ok: false; error: string };

const MAX_COSTS = 20;
const MAX_NAME_LENGTH = 40;

function isMoney(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_MONEY;
}

/** Lưu chi phí cố định, ghi chỉ số điện (nếu có) rồi để trang tính lại. */
export async function calculateRent(input: CalculateInput): Promise<CalculateResult> {
  const user = await getCurrentUser();

  if (!isMoney(input.electricPrice) || input.electricPrice === 0) {
    return { ok: false, error: "Giá điện cần là số tiền lớn hơn 0." };
  }
  if (!Array.isArray(input.fixedCosts) || input.fixedCosts.length > MAX_COSTS) {
    return { ok: false, error: `Tối đa ${MAX_COSTS} khoản chi phí cố định.` };
  }

  const fixedCosts: FixedCost[] = [];
  for (const cost of input.fixedCosts) {
    const name = typeof cost?.name === "string" ? cost.name.trim().slice(0, MAX_NAME_LENGTH) : "";
    if (!isMoney(cost?.amount)) return { ok: false, error: `Số tiền của "${name || "khoản chưa đặt tên"}" không hợp lệ.` };
    if (!name && cost.amount === 0) continue; // dòng trống, bỏ qua
    if (!name) return { ok: false, error: "Có khoản chi phí chưa đặt tên." };
    fixedCosts.push({ name, amount: cost.amount });
  }

  const today = todayDateString();
  const date = typeof input.date === "string" && isDateString(input.date) ? input.date : today;
  if (date > today) return { ok: false, error: "Không ghi chỉ số cho ngày trong tương lai." };

  const readingText = typeof input.reading === "string" ? input.reading.trim() : "";
  const reading = readingText ? parseReading(readingText) : null;
  if (readingText && reading === null) {
    return { ok: false, error: "Chỉ số công tơ cần là một số, ví dụ 12345 hoặc 12345,6." };
  }

  // Ghi chỉ số trước: chỉ số sai thì báo lỗi và chưa đổi gì cả.
  if (reading !== null) {
    const error = await saveReading(user.id, date, reading);
    if (error) return { ok: false, error };
  }

  await saveRentSettings(user.id, {
    electricPrice: input.electricPrice,
    billingDay: sanitizeBillingDay(input.billingDay),
    fixedCosts,
  });

  revalidatePath("/rent");
  revalidatePath("/rent/stats");
  return { ok: true };
}

export async function removeReading(date: string): Promise<void> {
  const user = await getCurrentUser();
  if (typeof date !== "string" || !isDateString(date)) return;
  await deleteReading(user.id, date);
  revalidatePath("/rent");
  revalidatePath("/rent/stats");
}
