import { NextResponse } from "next/server";
import { notifyPendingTodos } from "@/lib/notify-todos";

/**
 * GET /api/notify — Gửi bản tổng hợp các việc chưa hoàn thành qua Telegram.
 * Dùng để gọi tay khi cần, hoặc bởi cron bên trong Docker.
 *
 * Bảo vệ bằng header x-notify-secret khớp NOTIFY_SECRET trong env,
 * tránh người lạ biết domain gọi spam tin nhắn Telegram.
 */
export async function GET(request: Request) {
  const secret = process.env.NOTIFY_SECRET;
  if (secret) {
    const provided = request.headers.get("x-notify-secret");
    if (provided !== secret) {
      return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await notifyPendingTodos();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
