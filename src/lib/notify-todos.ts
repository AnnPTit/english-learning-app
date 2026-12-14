/**
 * Tổng hợp việc chưa hoàn thành và gửi bản tổng hợp hoặc nhắc riêng từng việc qua Telegram.
 */

import { prisma } from "@/lib/prisma";
import { formatDateTimeVi, formatDateVi, todayDateString } from "@/lib/date";
import { sendTelegramMessage, isTelegramConfigured } from "@/lib/telegram";

export type NotifyResult = {
  ok: boolean;
  message: string;
  pendingCount?: number;
};

export async function notifyPendingTodos(): Promise<NotifyResult> {
  if (!isTelegramConfigured()) {
    return { ok: false, message: "Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID" };
  }

  const today = todayDateString();

  // Nhắc tất cả việc chưa hoàn thành và chưa bị bỏ qua, trừ hoạt động thời
  // khoá biểu của những ngày chưa tới (lên kế hoạch cả tuần thì không muốn
  // bị nhắc về thứ Bảy ngay từ thứ Hai).
  const notFuturePlan = { NOT: { inTimetable: true, date: { gt: today } } };
  const pendingTodos = await prisma.todo.findMany({
    where: { completed: false, skipped: false, ...notFuturePlan },
    orderBy: { createdAt: "asc" },
  });

  if (pendingTodos.length === 0) {
    return { ok: true, message: "Không có việc nào cần nhắc", pendingCount: 0 };
  }

  // Đếm việc đang theo dõi (kể cả đã xong), không tính việc bị bỏ qua.
  const totalTodos = await prisma.todo.count({ where: { skipped: false, ...notFuturePlan } });
  const doneCount = totalTodos - pendingTodos.length;

  const lines = pendingTodos.map((t, i) => `  ${i + 1}. ${escapeTelegramHtml(t.title)}`);

  const text = [
    `📋 <b>Nhắc việc — ${formatDateVi(today)}</b>`,
    ``,
    `Bạn còn <b>${pendingTodos.length}</b> việc chưa xong (đã xong ${doneCount}/${totalTodos} việc đang theo dõi):`,
    ``,
    ...lines,
    ``,
    `👉 <a href="https://app.web-rtc.cloud/todos">Mở danh sách</a>`,
  ].join("\n");

  const result = await sendTelegramMessage(text);

  if (!result.ok) {
    return { ok: false, message: `Gửi Telegram thất bại: ${result.error}` };
  }

  return { ok: true, message: `Đã nhắc ${pendingTodos.length} việc chưa xong`, pendingCount: pendingTodos.length };
}

function escapeTelegramHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Gửi một tin nhắn gộp cho các việc có thời gian nhắc đã đến hạn. */
export async function notifyDueTodos(): Promise<NotifyResult> {
  if (!isTelegramConfigured()) {
    return { ok: false, message: "Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID" };
  }

  const now = new Date();
  const dueTodos = await prisma.todo.findMany({
    where: {
      completed: false,
      skipped: false,
      remindAt: { not: null, lte: now },
      OR: [{ repeatUntilCompleted: true }, { remindedAt: null }],
    },
    orderBy: [{ remindAt: "asc" }, { createdAt: "asc" }],
  });

  if (dueTodos.length === 0) {
    return { ok: true, message: "Không có nhắc việc nào đến hạn", pendingCount: 0 };
  }

  const lines = dueTodos.map((todo) =>
    `• <b>${escapeTelegramHtml(todo.title)}</b> — ${formatDateTimeVi(todo.remindAt!)}${todo.repeatUntilCompleted ? " · sẽ nhắc lại sau 5 phút" : ""}`,
  );
  const text = [
    "⏰ <b>Đến giờ làm việc này</b>",
    "",
    ...lines,
    "",
    `👉 <a href="https://app.web-rtc.cloud/todos?date=${todayDateString()}">Mở danh sách</a>`,
  ].join("\n");

  const result = await sendTelegramMessage(text);
  if (!result.ok) {
    return { ok: false, message: `Gửi Telegram thất bại: ${result.error}` };
  }

  await prisma.$transaction(
    dueTodos.map((todo) => {
      const nextRemindAt = todo.repeatUntilCompleted
        ? new Date(todo.remindAt!.getTime() + (Math.floor((now.getTime() - todo.remindAt!.getTime()) / (5 * 60_000)) + 1) * 5 * 60_000)
        : todo.remindAt;
      return prisma.todo.updateMany({
        where: { id: todo.id, completed: false, skipped: false, remindAt: todo.remindAt },
        data: { remindedAt: now, ...(todo.repeatUntilCompleted ? { remindAt: nextRemindAt } : {}) },
      });
    }),
  );

  return { ok: true, message: `Đã nhắc ${dueTodos.length} việc đến hạn`, pendingCount: dueTodos.length };
}
