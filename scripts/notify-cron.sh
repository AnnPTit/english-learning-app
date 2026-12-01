#!/bin/sh
# Cron script: gọi /api/notify bên trong container để gửi nhắc todo qua Telegram.
# Chạy bởi crond trong Docker lúc 9:00 và 16:30 giờ Việt Nam.

NOTIFY_URL="http://localhost:3000/api/notify"
SECRET="${NOTIFY_SECRET:-}"

if [ -n "$SECRET" ]; then
  RESPONSE=$(curl -sf -H "x-notify-secret: $SECRET" "$NOTIFY_URL" 2>&1)
else
  RESPONSE=$(curl -sf "$NOTIFY_URL" 2>&1)
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] notify: $RESPONSE"
