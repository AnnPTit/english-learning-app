/**
 * App chỉ dùng cho người Việt Nam, nên mọi khái niệm "ngày" đều tính theo giờ
 * Việt Nam (UTC+7) bất kể server (Docker container) đang chạy múi giờ gì.
 */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const VN_TIME_ZONE = "Asia/Bangkok";

const WEEKDAYS_VI = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

/** Trả về ngày hôm nay theo giờ VN, dạng "YYYY-MM-DD". */
export function todayDateString(): string {
  return new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Cộng/trừ số ngày vào một chuỗi "YYYY-MM-DD" (thuần lịch, không liên quan múi giờ). */
export function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Hiển thị đẹp, ví dụ "Thứ Ba, 21/10/2026". */
export function formatDateVi(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const weekday = WEEKDAYS_VI[d.getUTCDay()];
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${weekday}, ${day}/${month}/${year}`;
}

/** Hiển thị ngắn, ví dụ "21/10". */
export function formatDateShortVi(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}`;
}

/** Kiểm tra chuỗi ngày lịch YYYY-MM-DD hợp lệ. */
export function isDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Parse giá trị datetime-local theo múi giờ Việt Nam, không phụ thuộc timezone của server. */
export function parseDateTimeLocalVi(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    throw new Error("Thời gian nhắc không hợp lệ");
  }

  const [datePart, timePart] = trimmed.split("T");
  const [hours, minutes] = timePart.split(":").map(Number);
  if (!isDateString(datePart) || hours > 23 || minutes > 59) {
    throw new Error("Thời gian nhắc không hợp lệ");
  }

  const date = new Date(`${trimmed}:00+07:00`);
  if (Number.isNaN(date.getTime())) throw new Error("Thời gian nhắc không hợp lệ");
  return date;
}

/** Chuyển Date sang giá trị datetime-local theo giờ Việt Nam. */
export function toDateTimeLocalVi(date: Date | null): string {
  if (!date) return "";
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/** Hiển thị thời điểm theo giờ Việt Nam, ví dụ "23:00, 02/12/2026". */
export function formatDateTimeVi(date: Date | string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date));
}

/**
 * Ngày lịch theo giờ Việt Nam của một thời điểm, dạng "YYYY-MM-DD".
 *
 * Khác `todayDateString` ở chỗ nhận vào thời điểm cụ thể, nên dùng được cho dữ
 * liệu cũ và kiểm thử được quanh mốc nửa đêm.
 */
export function vnDateString(date: Date | string): string {
  return new Date(new Date(date).getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}
