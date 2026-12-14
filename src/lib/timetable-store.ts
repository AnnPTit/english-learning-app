/**
 * Đọc ghi thời khoá biểu. Hoạt động được lưu thẳng trong bảng Todo với
 * `inTimetable = true`, nên màn Việc cần làm thấy ngay mà không cần đồng bộ.
 */
import { prisma } from "@/lib/prisma";
import { addDays } from "@/lib/date";
import {
  compareActivities,
  nextRemindAt,
  planCopy,
  startInstant,
  weekDates,
  type TimetableActivity,
  type ValidActivity,
} from "@/lib/timetable";

const activitySelect = {
  id: true,
  title: true,
  date: true,
  startTime: true,
  endTime: true,
  note: true,
  completed: true,
  skipped: true,
  sortOrder: true,
  remindAt: true,
} as const;

async function listRange(userId: string, from: string, to: string): Promise<TimetableActivity[]> {
  const rows = await prisma.todo.findMany({
    where: { userId, inTimetable: true, date: { gte: from, lte: to } },
    select: activitySelect,
  });
  return rows
    .map((row) => ({ ...row, remindAt: row.remindAt?.toISOString() ?? null }))
    .sort((a, b) => (a.date === b.date ? compareActivities(a, b) : a.date < b.date ? -1 : 1));
}

export async function getWeekPlan(userId: string, weekStart: string) {
  const dates = weekDates(weekStart);
  const weekEnd = dates[6];
  const [activities, previousCount, otherTodos] = await Promise.all([
    listRange(userId, weekStart, weekEnd),
    prisma.todo.count({
      where: { userId, inTimetable: true, date: { gte: addDays(weekStart, -7), lt: weekStart } },
    }),
    // Việc thường (không thuộc thời khoá biểu) chưa xong, để báo "còn N việc khác".
    prisma.todo.findMany({
      where: {
        userId,
        inTimetable: false,
        completed: false,
        skipped: false,
        date: { gte: weekStart, lte: weekEnd },
      },
      select: { date: true },
    }),
  ]);

  const otherCounts: Record<string, number> = {};
  for (const todo of otherTodos) otherCounts[todo.date] = (otherCounts[todo.date] ?? 0) + 1;

  return { activities, previousCount, otherCounts };
}

async function nextSortOrder(userId: string, date: string): Promise<number> {
  const last = await prisma.todo.findFirst({
    where: { userId, date },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return (last?.sortOrder ?? 0) + 1;
}

/** Tạo một hoạt động cho mỗi ngày đã chọn. */
export async function createActivities(userId: string, activity: ValidActivity): Promise<number> {
  for (const date of activity.dates) {
    await prisma.todo.create({
      data: {
        userId,
        date,
        title: activity.title,
        inTimetable: true,
        startTime: activity.startTime,
        endTime: activity.endTime,
        note: activity.note,
        sortOrder: await nextSortOrder(userId, date),
        remindAt: activity.remind && activity.startTime ? startInstant(date, activity.startTime) : null,
      },
    });
  }
  return activity.dates.length;
}

/** Sửa một hoạt động. Trả về lỗi tiếng Việt hoặc null khi thành công. */
export async function updateActivity(
  userId: string,
  id: string,
  activity: ValidActivity,
): Promise<string | null> {
  const current = await prisma.todo.findUnique({ where: { id } });
  if (!current || current.userId !== userId || !current.inTimetable) {
    return "Không tìm thấy hoạt động này, hãy tải lại trang.";
  }
  const date = activity.dates[0];
  const remindAt = nextRemindAt({
    remind: activity.remind,
    date,
    startTime: activity.startTime,
    current: current.remindAt,
    previousDate: current.date,
    previousStartTime: current.startTime,
  });

  await prisma.todo.update({
    where: { id },
    data: {
      title: activity.title,
      date,
      startTime: activity.startTime,
      endTime: activity.endTime,
      note: activity.note,
      remindAt,
      // Đổi giờ nhắc thì lời nhắc phải được gửi lại từ đầu.
      ...(remindAt?.getTime() !== current.remindAt?.getTime() ? { remindedAt: null } : {}),
      ...(date !== current.date ? { sortOrder: await nextSortOrder(userId, date) } : {}),
    },
  });
  return null;
}

/** Chép các hoạt động của tuần trước sang tuần `weekStart`, chưa đánh dấu xong. */
export async function copyPreviousWeek(userId: string, weekStart: string): Promise<number> {
  const previousStart = addDays(weekStart, -7);
  const [previous, current] = await Promise.all([
    listRange(userId, previousStart, addDays(weekStart, -1)),
    listRange(userId, weekStart, addDays(weekStart, 6)),
  ]);
  const copies = planCopy(previous, current);
  for (const copy of copies) {
    await prisma.todo.create({
      data: {
        userId,
        date: copy.date,
        title: copy.title,
        inTimetable: true,
        startTime: copy.startTime,
        endTime: copy.endTime,
        note: copy.note,
        sortOrder: await nextSortOrder(userId, copy.date),
      },
    });
  }
  return copies.length;
}
