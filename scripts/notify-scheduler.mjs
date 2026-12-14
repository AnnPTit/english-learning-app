// Tiến trình nền trong container: mỗi phút gọi /api/notify/reminders, và gọi
// /api/notify lúc 9:00, 16:30 giờ Việt Nam. Thay cho cron hệ thống, để image
// không phụ thuộc gói `cron` và `curl` cài bằng apt. Nếu tiến trình này lỗi thì
// chỉ mất nhắc việc, app Next.js vẫn chạy bình thường.

import { dueJobs, msUntilNextMinute, vnMinuteKey } from "../src/lib/notify-schedule.mjs";

const BASE_URL = "http://localhost:3000";
const PATHS = { reminders: "/api/notify/reminders", summary: "/api/notify" };
const SECRET = process.env.NOTIFY_SECRET || "";

function log(message) {
  console.log(`[notify] ${new Date().toISOString()} ${message}`);
}

/** Chỉ ghi các trường số và cờ ok, không ghi nội dung việc cần làm. */
function summarize(body) {
  if (!body || typeof body !== "object") return "";
  return Object.entries(body)
    .filter(([, value]) => typeof value === "number" || typeof value === "boolean")
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");
}

async function run(job) {
  try {
    const response = await fetch(BASE_URL + PATHS[job], {
      headers: SECRET ? { "x-notify-secret": SECRET } : {},
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.json().catch(() => null);
    // Không ghi log mỗi phút khi chưa có nhắc việc nào đến hạn.
    if (job === "reminders" && response.ok && body?.pendingCount === 0) return;
    log(`${job}: HTTP ${response.status} ${summarize(body)}`);
  } catch (error) {
    log(`${job}: lỗi gọi API (${error instanceof Error ? error.message : String(error)})`);
  }
}

let lastKey = "";

async function tick() {
  const now = new Date();
  const key = vnMinuteKey(now);
  if (key !== lastKey) {
    lastKey = key;
    for (const job of dueJobs(now)) await run(job);
  }
  setTimeout(tick, msUntilNextMinute(new Date()));
}

log("Bắt đầu lịch nhắc việc: mỗi phút, tổng hợp lúc 09:00 và 16:30 giờ Việt Nam");
// Chờ tới đầu phút kế tiếp để Next.js kịp khởi động trước lần gọi đầu tiên.
lastKey = vnMinuteKey(new Date());
setTimeout(tick, msUntilNextMinute(new Date()));
