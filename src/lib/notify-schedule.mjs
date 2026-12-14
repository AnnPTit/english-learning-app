// Lịch gửi nhắc việc qua Telegram, viết bằng JavaScript thuần (ESM) để
// scripts/notify-scheduler.mjs chạy được bằng `node` trong container mà không
// cần biên dịch TypeScript. Toàn bộ giờ giấc tính theo giờ Việt Nam (UTC+7).

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Các mốc gửi bản tổng hợp trong ngày, theo giờ Việt Nam. */
export const SUMMARY_TIMES_VN = ["09:00", "16:30"];

/**
 * Khoá của phút chứa thời điểm `date`, dạng "YYYY-MM-DDTHH:MM" theo giờ VN.
 * Dùng để mỗi phút chỉ xử lý đúng một lần.
 * @param {Date} date
 * @returns {string}
 */
export function vnMinuteKey(date) {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/**
 * Các việc cần chạy trong phút chứa `date`: nhắc riêng lẻ chạy mỗi phút,
 * bản tổng hợp chỉ chạy vào các mốc trong SUMMARY_TIMES_VN.
 * @param {Date} date
 * @returns {Array<"reminders" | "summary">}
 */
export function dueJobs(date) {
  /** @type {Array<"reminders" | "summary">} */
  const jobs = ["reminders"];
  if (SUMMARY_TIMES_VN.includes(vnMinuteKey(date).slice(11))) jobs.push("summary");
  return jobs;
}

/**
 * Số mili giây cần chờ tới đầu phút kế tiếp (cộng thêm một chút để chắc chắn
 * đã sang phút mới).
 * @param {Date} date
 * @returns {number}
 */
export function msUntilNextMinute(date) {
  return 60_000 - (date.getTime() % 60_000) + 50;
}
