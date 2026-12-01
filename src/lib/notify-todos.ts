/**
 * Logic tổng hợp và gửi thông báo nhắc todo chưa hoàn thành qua Telegram.
 * Dùng chung cho cả API endpoint (gọi tay) và cron script (tự động).
 */

import { prisma } from "@/lib/prisma";
import { todayDateString, formatDateVi } from "@/lib/date";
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

  // Nhắc tất cả việc chưa hoàn thành và chưa bị bỏ qua.
  const pendingTodos = await prisma.todo.findMany({
    where: { completed: false, skipped: false },
    orderBy: { createdAt: "asc" },
  });

  if (pendingTodos.length === 0) {
    return { ok: true, message: "Không có việc nào cần nhắc", pendingCount: 0 };
  }

  // Đếm việc đang theo dõi (kể cả đã xong), không tính việc bị bỏ qua.
  const totalTodos = await prisma.todo.count({ where: { skipped: false } });
  const doneCount = totalTodos - pendingTodos.length;

  const lines = pendingTodos.map((t, i) => `  ${i + 1}. ${t.title}`);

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
