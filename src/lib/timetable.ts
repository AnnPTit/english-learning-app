/**
 * Logic thuần của thời khoá biểu tuần. Mỗi hoạt động là một Todo có
 * `inTimetable = true`, nên ở đây chỉ lo phần tuần, giờ và kiểm tra dữ liệu.
 */
import { addDays, isDateString } from "@/lib/date";

export const MAX_TITLE_LENGTH = 80;
export const MAX_NOTE_LENGTH = 200;

/** Nhãn ngắn và đầy đủ, xếp từ thứ Hai đến Chủ nhật. */
export const WEEKDAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
export const WEEKDAY_NAMES = [
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
  "Chủ nhật",
] as const;

export type TimetableActivity = {
  id: string;
  title: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  note: string | null;
  completed: boolean;
  skipped: boolean;
  sortOrder: number;
  remindAt: string | null;
};

/** Vị trí trong tuần, thứ Hai là 0 và Chủ nhật là 6. */
export function weekdayIndex(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day + 6) % 7;
}

/** Ngày thứ Hai của tuần chứa `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

/** Bảy ngày của tuần, từ thứ Hai đến Chủ nhật. */
export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/**
 * Chuẩn hoá giờ về dạng "HH:MM". Chấp nhận "7:05", "07:05", "7h05", "7h".
 * Trả về `null` khi để trống và `undefined` khi không đọc được.
 */
export function parseTime(raw: string): string | null | undefined {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  const match = /^(\d{1,2})(?:[:h](\d{2})?)?$/.exec(value);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  if (hours > 23 || minutes > 59) return undefined;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export type ActivityInput = {
  title: string;
  dates: string[];
  startTime: string;
  endTime: string;
  note: string;
  remind: boolean;
};

export type ValidActivity = {
  title: string;
  dates: string[];
  startTime: string | null;
  endTime: string | null;
  note: string | null;
  remind: boolean;
};

/** Kiểm tra dữ liệu người dùng gửi lên. Trả về lỗi tiếng Việt hoặc dữ liệu đã chuẩn hoá. */
export function validateActivity(
  input: ActivityInput,
): { ok: true; value: ValidActivity } | { ok: false; error: string } {
  const title = input.title.trim().replace(/\s+/g, " ");
  if (!title) return { ok: false, error: "Hãy nhập tên hoạt động." };
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `Tên hoạt động tối đa ${MAX_TITLE_LENGTH} ký tự.` };
  }

  const dates = [...new Set(input.dates)];
  if (dates.length === 0) return { ok: false, error: "Hãy chọn ít nhất một ngày trong tuần." };
  if (dates.length > 7 || dates.some((date) => !isDateString(date))) {
    return { ok: false, error: "Ngày của hoạt động không hợp lệ." };
  }
  if (new Set(dates.map(weekStartOf)).size !== 1) {
    return { ok: false, error: "Các ngày phải nằm trong cùng một tuần." };
  }

  const startTime = parseTime(input.startTime);
  const endTime = parseTime(input.endTime);
  if (startTime === undefined) return { ok: false, error: "Giờ bắt đầu không hợp lệ." };
  if (endTime === undefined) return { ok: false, error: "Giờ kết thúc không hợp lệ." };
  if (endTime && !startTime) return { ok: false, error: "Hãy nhập giờ bắt đầu trước giờ kết thúc." };
  if (startTime && endTime && endTime <= startTime) {
    return { ok: false, error: "Giờ kết thúc phải sau giờ bắt đầu." };
  }
  if (input.remind && !startTime) {
    return { ok: false, error: "Muốn nhắc lúc bắt đầu thì cần có giờ bắt đầu." };
  }

  const note = input.note.trim();
  if (note.length > MAX_NOTE_LENGTH) {
    return { ok: false, error: `Ghi chú tối đa ${MAX_NOTE_LENGTH} ký tự.` };
  }

  return {
    ok: true,
    value: {
      title,
      dates: dates.sort(),
      startTime,
      endTime,
      note: note || null,
      remind: input.remind,
    },
  };
}

/** Việc có giờ xếp theo giờ, việc không có giờ xếp sau, cùng giờ thì theo thứ tự thêm. */
export function compareActivities(
  a: Pick<TimetableActivity, "startTime" | "sortOrder">,
  b: Pick<TimetableActivity, "startTime" | "sortOrder">,
): number {
  if (a.startTime !== b.startTime) {
    if (a.startTime === null) return 1;
    if (b.startTime === null) return -1;
    return a.startTime < b.startTime ? -1 : 1;
  }
  return a.sortOrder - b.sortOrder;
}

/** Ví dụ "19:00 đến 20:30", "Từ 19:00", hoặc chuỗi rỗng khi không có giờ. */
export function formatTimeRange(startTime: string | null, endTime: string | null): string {
  if (!startTime) return "";
  return endTime ? `${startTime} đến ${endTime}` : `Từ ${startTime}`;
}

/** Thời điểm bắt đầu của hoạt động theo giờ Việt Nam. */
export function startInstant(date: string, startTime: string): Date {
  return new Date(`${date}T${startTime}:00+07:00`);
}

/** Lời nhắc hiện tại có đúng là "nhắc lúc bắt đầu" của hoạt động hay không. */
export function isStartReminder(
  remindAt: Date | string | null,
  date: string,
  startTime: string | null,
): boolean {
  if (!remindAt || !startTime) return false;
  return new Date(remindAt).getTime() === startInstant(date, startTime).getTime();
}

/**
 * Giờ nhắc sau khi sửa hoạt động. Bật nhắc thì nhắc đúng giờ bắt đầu mới. Tắt
 * nhắc thì chỉ xoá lời nhắc nếu nó là nhắc lúc bắt đầu, còn lời nhắc đặt riêng
 * ở màn Việc cần làm thì giữ nguyên.
 */
export function nextRemindAt(options: {
  remind: boolean;
  date: string;
  startTime: string | null;
  current: Date | null;
  previousDate: string;
  previousStartTime: string | null;
}): Date | null {
  const { remind, date, startTime, current, previousDate, previousStartTime } = options;
  if (remind && startTime) return startInstant(date, startTime);
  if (isStartReminder(current, previousDate, previousStartTime)) return null;
  return current;
}

type CopySource = Pick<TimetableActivity, "title" | "date" | "startTime" | "endTime" | "note">;

/**
 * Các hoạt động cần tạo khi chép tuần trước sang tuần này. Bỏ qua hoạt động đã
 * có sẵn (cùng ngày, cùng tên, cùng giờ) để bấm chép hai lần không bị trùng.
 */
export function planCopy(previousWeek: CopySource[], targetWeek: CopySource[]): CopySource[] {
  const key = (item: CopySource) => `${item.date}|${item.title.toLowerCase()}|${item.startTime ?? ""}`;
  const existing = new Set(targetWeek.map(key));
  const result: CopySource[] = [];
  for (const item of previousWeek) {
    const copy = { ...item, date: addDays(item.date, 7) };
    if (existing.has(key(copy))) continue;
    existing.add(key(copy));
    result.push(copy);
  }
  return result;
}

export type DaySummary = { date: string; total: number; done: number };

/** Số hoạt động và số đã xong mỗi ngày, không tính việc đã bỏ qua. */
export function summarizeWeek(
  weekStart: string,
  activities: Pick<TimetableActivity, "date" | "completed" | "skipped">[],
): { days: DaySummary[]; total: number; done: number } {
  const days = weekDates(weekStart).map((date) => ({ date, total: 0, done: 0 }));
  for (const activity of activities) {
    if (activity.skipped) continue;
    const day = days.find((d) => d.date === activity.date);
    if (!day) continue;
    day.total += 1;
    if (activity.completed) day.done += 1;
  }
  return {
    days,
    total: days.reduce((sum, d) => sum + d.total, 0),
    done: days.reduce((sum, d) => sum + d.done, 0),
  };
}
