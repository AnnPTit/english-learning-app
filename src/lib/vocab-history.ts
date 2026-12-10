import { formatDateVi, todayDateString, vnDateString } from "@/lib/date";

/**
 * Nhóm lịch sử học theo ngày.
 *
 * Mốc ngày tính theo giờ Việt Nam chứ không theo giờ máy chủ, vì container
 * chạy UTC: một buổi học lúc 0 giờ 30 đêm ở Việt Nam rơi vào ngày hôm trước
 * nếu tính theo UTC, và người học sẽ thấy nó nằm nhầm nhóm.
 */

export type DayGroup<T> = {
  /** Ngày lịch dạng "YYYY-MM-DD", dùng làm key khi render. */
  date: string;
  /** Nhãn hiển thị: "Hôm nay", "Hôm qua", hoặc ngày đầy đủ. */
  label: string;
  items: T[];
};

/** Nhãn tiếng Việt cho một ngày, so với hôm nay. */
export function dayLabelVi(date: string, today: string = todayDateString()): string {
  if (date === today) return "Hôm nay";

  const yesterday = new Date(`${today}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (date === yesterday.toISOString().slice(0, 10)) return "Hôm qua";

  return formatDateVi(date);
}

/**
 * Gom các mục theo ngày, giữ nguyên thứ tự đã truyền vào.
 *
 * Không tự sắp xếp lại, vì nguồn dữ liệu (`listSessions`) đã sắp mới nhất
 * trước, và sắp lại ở đây thì hai chỗ cùng chịu trách nhiệm một việc.
 */
export function groupByDay<T extends { createdAt: string }>(
  items: T[],
  today: string = todayDateString(),
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];

  for (const item of items) {
    const date = vnDateString(item.createdAt);
    const last = groups.at(-1);
    if (last && last.date === date) {
      last.items.push(item);
    } else {
      groups.push({ date, label: dayLabelVi(date, today), items: [item] });
    }
  }

  return groups;
}
