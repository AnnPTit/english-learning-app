#!/bin/sh
set -e

# --- 1. Chạy migration (giữ nguyên hành vi cũ) ---
npx prisma migrate deploy

# --- 2. Nhắc việc riêng lẻ mỗi phút và tổng hợp lúc 9:00, 16:30 giờ Việt Nam ---
# Cron trong image Debian chạy theo UTC: 02:00 và 09:30 UTC tương ứng UTC+7.
if [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${TELEGRAM_CHAT_ID:-}" ]; then
  echo "Setting up Todo reminders every minute and daily summaries at 09:00 and 16:30 Vietnam time"

  # Truyền các biến môi trường cần thiết vào cron job (cron không kế thừa env)
  CRON_ENV_FILE="/tmp/notify-env.sh"
  echo "export NOTIFY_SECRET=\"${NOTIFY_SECRET:-}\"" > "$CRON_ENV_FILE"

  # Tạo crontab: source env rồi chạy script, log ra stdout của container
  {
    echo "* * * * * . $CRON_ENV_FILE && /app/scripts/notify-cron.sh reminders >> /proc/1/fd/1 2>&1"
    echo "0 2 * * * . $CRON_ENV_FILE && /app/scripts/notify-cron.sh summary >> /proc/1/fd/1 2>&1"
    echo "30 9 * * * . $CRON_ENV_FILE && /app/scripts/notify-cron.sh summary >> /proc/1/fd/1 2>&1"
  } | crontab -

  # Khởi động cron daemon chạy nền
  cron
  echo "Cron daemon started."
else
  echo "Telegram not configured, skipping Todo reminder cron setup."
fi

# --- 3. Khởi động Next.js (foreground) ---
exec npm run start
