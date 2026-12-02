import { NextResponse } from "next/server";
import { notifyDueTodos } from "@/lib/notify-todos";

/** Cron gọi mỗi phút để gửi các nhắc việc riêng lẻ đã đến hạn. */
export async function GET(request: Request) {
  const secret = process.env.NOTIFY_SECRET;
  if (secret && request.headers.get("x-notify-secret") !== secret) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  const result = await notifyDueTodos();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
