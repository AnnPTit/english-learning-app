import { addDays } from "@/lib/date";

/**
 * Dự tính tiền trọ và số điện đã dùng.
 *
 * Database chỉ lưu chỉ số công tơ của từng ngày. Số điện dùng mỗi ngày, số
 * điện trong kỳ và tiền điện đều tính ở đây từ các chỉ số đó, nên sửa một chỉ
 * số cũ thì mọi con số phía sau tự đúng theo.
 *
 * Toàn bộ là hàm thuần, ngày là chuỗi "YYYY-MM-DD" theo giờ Việt Nam.
 */

export type Reading = { date: string; reading: number };
export type FixedCost = { name: string; amount: number };

/** Số điện dùng trong một ngày. */
export type DayUsage = {
  date: string;
  kwh: number;
  /**
   * Ngày này không có chỉ số riêng: số điện giữa hai lần ghi cách nhau nhiều
   * ngày được chia đều cho các ngày ở giữa.
   */
  estimated: boolean;
};

export type BillingCycle = {
  /** Ngày chốt số đầu kỳ. */
  start: string;
  /** Ngày cuối cùng của kỳ. */
  end: string;
  /** Ngày chốt số của kỳ sau, cũng là mốc đọc số cuối kỳ. */
  nextStart: string;
  days: number;
};

export const DEFAULT_ELECTRIC_PRICE = 3500;
export const DEFAULT_BILLING_DAY = 1;
export const MAX_BILLING_DAY = 28;
/** Giới hạn để chặn số gõ nhầm, không phải giới hạn thật của công tơ. */
export const MAX_READING = 9_999_999;
export const MAX_MONEY = 1_000_000_000;

export const DEFAULT_FIXED_COSTS: FixedCost[] = [
  { name: "Tiền phòng", amount: 0 },
  { name: "Tiền nước", amount: 0 },
  { name: "Internet", amount: 0 },
  { name: "Phí dịch vụ", amount: 0 },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Số ngày từ `from` đến `to`, âm nếu `to` đứng trước. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Đọc số tiền người dùng gõ, chấp nhận "3.500.000" hay "3 500 000". */
export function parseMoney(input: string): number | null {
  const digits = input.replace(/[^\d]/g, "");
  if (!digits) return null;
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value > MAX_MONEY) return null;
  return value;
}

/** Đọc chỉ số công tơ, chấp nhận dấu phẩy hoặc dấu chấm thập phân. */
export function parseReading(input: string): number | null {
  const text = input.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value > MAX_READING) return null;
  return round1(value);
}

export function sanitizeBillingDay(value: unknown): number {
  const day = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(day) || day < 1 || day > MAX_BILLING_DAY) return DEFAULT_BILLING_DAY;
  return day;
}

export function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

export function formatKwh(kwh: number): string {
  return `${round1(kwh).toLocaleString("vi-VN")} kWh`;
}

/** Kỳ tiền trọ chứa ngày `today`, bắt đầu từ ngày chốt số hằng tháng. */
export function cycleFor(today: string, billingDay: number): BillingCycle {
  const [year, month, day] = today.split("-").map(Number);
  const startMonth = day >= billingDay ? month - 1 : month - 2; // tháng tính từ 0
  const start = new Date(Date.UTC(year, startMonth, billingDay)).toISOString().slice(0, 10);
  const nextStart = new Date(Date.UTC(year, startMonth + 1, billingDay)).toISOString().slice(0, 10);
  return { start, end: addDays(nextStart, -1), nextStart, days: daysBetween(start, nextStart) };
}

/** Chỉ số của ngày `date` có hợp với các ngày trước và sau không. Trả về lỗi hoặc null. */
export function checkReading(readings: Reading[], date: string, value: number): string | null {
  const others = readings.filter((item) => item.date !== date);
  const before = others.filter((item) => item.date < date).at(-1);
  const after = others.find((item) => item.date > date);
  if (before && value < before.reading) {
    return `Chỉ số phải từ ${before.reading.toLocaleString("vi-VN")} trở lên, bằng hoặc lớn hơn chỉ số ngày ${before.date.split("-").reverse().join("/")}.`;
  }
  if (after && value > after.reading) {
    return `Chỉ số không được lớn hơn ${after.reading.toLocaleString("vi-VN")}, là chỉ số đã ghi ngày ${after.date.split("-").reverse().join("/")}.`;
  }
  return null;
}

/**
 * Số điện dùng từng ngày, từ ngày sau lần ghi đầu tiên đến ngày ghi cuối cùng.
 *
 * Số điện của ngày d là chỉ số ngày d trừ chỉ số lần ghi trước. Nếu hai lần ghi
 * cách nhau nhiều ngày thì phần chênh lệch được chia đều và đánh dấu là ước tính.
 */
export function dailyUsage(readings: Reading[]): DayUsage[] {
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date));
  const result: DayUsage[] = [];

  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    const gap = daysBetween(previous.date, current.date);
    if (gap <= 0) continue;
    // Công tơ bị thay hoặc nhập sai làm chỉ số giảm thì coi như không dùng điện.
    const perDay = Math.max(0, current.reading - previous.reading) / gap;
    for (let step = 1; step <= gap; step += 1) {
      result.push({ date: addDays(previous.date, step), kwh: perDay, estimated: gap > 1 });
    }
  }

  return result;
}

export type CycleEstimate = {
  cycle: BillingCycle;
  /** Số điện đã dùng trong kỳ, tính đến lần ghi gần nhất. */
  usedKwh: number;
  /** Số ngày trong kỳ đã có số liệu. */
  measuredDays: number;
  avgDailyKwh: number | null;
  /** Số điện dự kiến cả kỳ, theo mức dùng trung bình từ đầu kỳ. */
  projectedKwh: number | null;
  /** Số điện dùng hôm nay, null nếu hôm nay chưa ghi chỉ số. */
  todayKwh: number | null;
  latest: Reading | null;
  fixedTotal: number;
  electricUsedCost: number;
  electricProjectedCost: number | null;
  totalSoFar: number;
  totalProjected: number | null;
};

export function estimateCycle(input: {
  readings: Reading[];
  today: string;
  billingDay: number;
  electricPrice: number;
  fixedCosts: FixedCost[];
}): CycleEstimate {
  const { readings, today, billingDay, electricPrice, fixedCosts } = input;
  const cycle = cycleFor(today, billingDay);
  const upToToday = readings.filter((item) => item.date <= today);
  const usage = dailyUsage(upToToday);

  // Số điện của ngày chốt thuộc kỳ trước: chỉ số ngày chốt là số đầu kỳ này.
  const inCycle = usage.filter((day) => day.date > cycle.start && day.date <= cycle.nextStart);
  const usedKwh = inCycle.reduce((sum, day) => sum + day.kwh, 0);
  const measuredDays = inCycle.length;
  const avgDailyKwh = measuredDays > 0 ? usedKwh / measuredDays : null;

  const lastCovered = inCycle.at(-1)?.date ?? null;
  const remainingDays = lastCovered ? Math.max(0, daysBetween(lastCovered, cycle.nextStart)) : 0;
  const projectedKwh = avgDailyKwh === null ? null : usedKwh + avgDailyKwh * remainingDays;

  const todayUsage = usage.find((day) => day.date === today);
  const hasToday = upToToday.some((item) => item.date === today);
  const fixedTotal = fixedCosts.reduce((sum, cost) => sum + cost.amount, 0);
  const electricUsedCost = Math.round(usedKwh * electricPrice);
  const electricProjectedCost = projectedKwh === null ? null : Math.round(projectedKwh * electricPrice);

  return {
    cycle,
    usedKwh: round1(usedKwh),
    measuredDays,
    avgDailyKwh: avgDailyKwh === null ? null : round1(avgDailyKwh),
    projectedKwh: projectedKwh === null ? null : round1(projectedKwh),
    todayKwh: hasToday && todayUsage ? round1(todayUsage.kwh) : null,
    latest: [...upToToday].sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null,
    fixedTotal,
    electricUsedCost,
    electricProjectedCost,
    totalSoFar: fixedTotal + electricUsedCost,
    totalProjected: electricProjectedCost === null ? null : fixedTotal + electricProjectedCost,
  };
}

/** Một cột trên biểu đồ số điện theo ngày. */
export type ChartDay = { date: string; kwh: number | null; estimated: boolean };

/** Tổng số điện của một kỳ, cho biểu đồ theo kỳ. */
export type CycleTotal = {
  start: string;
  nextStart: string;
  kwh: number;
  /** Số ngày của kỳ đã có số liệu. */
  measuredDays: number;
  days: number;
  current: boolean;
};

export type ElectricStats = {
  daily: ChartDay[];
  cycles: CycleTotal[];
  /** Trung bình mỗi ngày trên các ngày có số liệu trong khoảng `daily`. */
  avgDailyKwh: number | null;
  peakDay: { date: string; kwh: number } | null;
  /** Tổng số điện trong khoảng `daily`. */
  rangeKwh: number;
  readingCount: number;
};

export const STATS_DAYS = 30;
export const STATS_CYCLES = 6;

export function buildElectricStats(
  readings: Reading[],
  today: string,
  billingDay: number,
  days = STATS_DAYS,
  cycleCount = STATS_CYCLES,
): ElectricStats {
  const usage = dailyUsage(readings.filter((item) => item.date <= today));
  const byDate = new Map(usage.map((day) => [day.date, day]));

  const firstDay = addDays(today, -(days - 1));
  const daily: ChartDay[] = Array.from({ length: days }, (_, index) => {
    const date = addDays(firstDay, index);
    const day = byDate.get(date);
    return { date, kwh: day ? round1(day.kwh) : null, estimated: day?.estimated ?? false };
  });

  const measured = daily.filter((day) => day.kwh !== null);
  const rangeKwh = measured.reduce((sum, day) => sum + (day.kwh ?? 0), 0);
  const peak = measured.reduce<ChartDay | null>(
    (best, day) => (best === null || (day.kwh ?? 0) > (best.kwh ?? 0) ? day : best),
    null,
  );

  const cycles: CycleTotal[] = [];
  let cursor = cycleFor(today, billingDay);
  for (let index = 0; index < cycleCount; index += 1) {
    const inCycle = usage.filter((day) => day.date > cursor.start && day.date <= cursor.nextStart);
    cycles.unshift({
      start: cursor.start,
      nextStart: cursor.nextStart,
      kwh: round1(inCycle.reduce((sum, day) => sum + day.kwh, 0)),
      measuredDays: inCycle.length,
      days: cursor.days,
      current: index === 0,
    });
    cursor = cycleFor(addDays(cursor.start, -1), billingDay);
  }

  return {
    daily,
    cycles,
    avgDailyKwh: measured.length ? round1(rangeKwh / measured.length) : null,
    peakDay: peak && peak.kwh !== null ? { date: peak.date, kwh: peak.kwh } : null,
    rangeKwh: round1(rangeKwh),
    readingCount: readings.length,
  };
}
