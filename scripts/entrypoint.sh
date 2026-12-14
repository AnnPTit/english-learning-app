#!/bin/sh
set -e

# --- 1. Chạy migration (giữ nguyên hành vi cũ) ---
npx prisma migrate deploy

# --- 2. Nhắc việc riêng lẻ mỗi phút và tổng hợp lúc 9:00, 16:30 giờ Việt Nam ---
# Chạy bằng tiến trình Node chạy nền thay cho cron hệ thống (xem docs/todos.md).
# Lỗi ở bước này không được làm dừng container: chỉ mất nhắc việc, app vẫn chạy.
if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
  echo "Setting up Todo reminders every minute and daily summaries at 09:00 and 16:30 Vietnam time"
  node /app/scripts/notify-scheduler.mjs &
else
  echo "Telegram not configured, skipping Todo reminder scheduler."
fi

# --- 3. Khởi động Next.js (foreground) ---
exec npm run start
