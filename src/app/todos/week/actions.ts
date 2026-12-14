"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { isDateString } from "@/lib/date";
import { validateActivity, weekStartOf, type ActivityInput } from "@/lib/timetable";
import { copyPreviousWeek, createActivities, updateActivity } from "@/lib/timetable-store";

/**
 * Hoạt động là Todo, nên sau mỗi thao tác làm mới cả nhánh `/todos` (danh sách
 * việc, thống kê và thời khoá biểu).
 */

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

function refresh() {
  revalidatePath("/todos", "layout");
}

/** Client có thể gửi bất cứ thứ gì, nên ép kiểu từng trường trước khi kiểm tra. */
function toInput(raw: ActivityInput): ActivityInput {
  return {
    title: String(raw?.title ?? ""),
    dates: Array.isArray(raw?.dates) ? raw.dates.map(String) : [],
    startTime: String(raw?.startTime ?? ""),
    endTime: String(raw?.endTime ?? ""),
    note: String(raw?.note ?? ""),
    remind: raw?.remind === true,
  };
}

export async function addActivity(raw: ActivityInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  const result = validateActivity(toInput(raw));
  if (!result.ok) return result;
  const count = await createActivities(user.id, result.value);
  refresh();
  return { ok: true, message: count > 1 ? `Đã thêm vào ${count} ngày.` : "Đã thêm hoạt động." };
}

export async function editActivity(id: string, raw: ActivityInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  const input = toInput(raw);
  if (input.dates.length !== 1) return { ok: false, error: "Hãy chọn đúng một ngày." };
  const result = validateActivity(input);
  if (!result.ok) return result;
  const error = await updateActivity(user.id, String(id), result.value);
  if (error) return { ok: false, error };
  refresh();
  return { ok: true };
}

export async function copyLastWeek(weekStart: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!isDateString(String(weekStart))) return { ok: false, error: "Tuần không hợp lệ." };
  const created = await copyPreviousWeek(user.id, weekStartOf(weekStart));
  refresh();
  return {
    ok: true,
    message: created > 0 ? `Đã chép ${created} hoạt động từ tuần trước.` : "Tuần này đã có đủ các hoạt động của tuần trước.",
  };
}
