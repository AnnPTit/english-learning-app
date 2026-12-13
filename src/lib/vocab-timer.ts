/**
 * Đồng hồ đếm thời gian làm bài từ vựng.
 *
 * Đồng hồ chỉ chạy khi màn làm bài đang mở và đang hiện trên màn hình. Khoá
 * máy, chuyển sang app khác hay quay lại bước xem từ đều làm đồng hồ dừng, vì
 * con số này dùng để người học tự theo dõi tốc độ làm bài, không phải để tính
 * cả thời gian điện thoại nằm trên bàn.
 *
 * Trong bộ nhớ, đồng hồ gồm phần đã cộng dồn và mốc bắt đầu của đoạn đang
 * chạy. Trong localStorage chỉ lưu phần đã cộng dồn, không lưu mốc bắt đầu:
 * nếu trình duyệt bị tắt ngang mà chưa kịp dừng đồng hồ, lần mở sau không bị
 * cộng thêm cả khoảng thời gian app đóng.
 *
 * Phần tính toán tách khỏi phần đọc ghi localStorage để kiểm thử được mà không
 * cần trình duyệt, giống `vocab-draft.ts`.
 */

export type TimerState = {
  /** Thời gian đã cộng dồn từ các đoạn chạy trước, tính bằng mili giây. */
  elapsedMs: number;
  /** Mốc bắt đầu của đoạn đang chạy, hoặc null khi đồng hồ đang dừng. */
  runningSince: number | null;
};

/** Thời gian làm bài tối đa được ghi nhận. Quá mức này coi như dữ liệu hỏng. */
export const MAX_DURATION_SEC = 6 * 60 * 60;

export function createTimer(elapsedMs = 0): TimerState {
  return { elapsedMs: Math.max(0, elapsedMs), runningSince: null };
}

export function elapsedOf(state: TimerState, now: number): number {
  if (state.runningSince === null) return state.elapsedMs;
  // Đồng hồ hệ thống có thể bị chỉnh lùi, khi đó không được trừ bớt thời gian.
  return state.elapsedMs + Math.max(0, now - state.runningSince);
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.runningSince !== null) return state;
  return { elapsedMs: state.elapsedMs, runningSince: now };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.runningSince === null) return state;
  return { elapsedMs: elapsedOf(state, now), runningSince: null };
}

/** Đổi mili giây thành số giây nguyên để lưu database, hoặc null nếu không hợp lệ. */
export function toDurationSec(elapsedMs: number): number | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return null;
  const seconds = Math.round(elapsedMs / 1000);
  if (seconds < 1 || seconds > MAX_DURATION_SEC) return null;
  return seconds;
}

/** Kiểm lại số giây client gửi lên, vì client có thể gửi bất cứ thứ gì. */
export function sanitizeDurationSec(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 1 || value > MAX_DURATION_SEC) return null;
  return value;
}

/** Hiển thị dạng "mm:ss", hoặc "h:mm:ss" khi quá một giờ. */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Cách nói tự nhiên cho thống kê, ví dụ "1 giờ 5 phút" hay "12 phút". */
export function formatDurationWords(totalSeconds: number): string {
  const minutes = Math.round(Math.max(0, totalSeconds) / 60);
  if (minutes < 1) return totalSeconds > 0 ? "dưới 1 phút" : "0 phút";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

export function timerKey(sessionId: string): string {
  return `vocab-timer-v1-${sessionId}`;
}

/** Đọc số mili giây đã lưu. Dữ liệu hỏng hay thiếu thì coi như chưa làm giây nào. */
export function parseTimerElapsed(raw: string | null): number {
  if (!raw) return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, MAX_DURATION_SEC * 1000);
}

export function readTimerRaw(sessionId: string | null): string | null {
  if (!sessionId || typeof window === "undefined") return null;
  try {
    return localStorage.getItem(timerKey(sessionId));
  } catch {
    return null;
  }
}

export function writeTimerElapsed(sessionId: string, elapsedMs: number): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(timerKey(sessionId), String(Math.round(elapsedMs)));
  } catch {
    // Không ghi được thì chỉ mất số đo thời gian, bài làm vẫn nguyên.
  }
}

/** Thời gian làm bài đã đo của một buổi, để gửi kèm khi nộp bài. */
export function readDurationSec(sessionId: string | null): number | null {
  return toDurationSec(parseTimerElapsed(readTimerRaw(sessionId)));
}

export function clearTimer(sessionId: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(timerKey(sessionId));
  } catch {
    // Không xoá được thì thôi.
  }
}
