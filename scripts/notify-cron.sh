#!/bin/sh
# Cron script: gọi API nội bộ để gửi nhắc việc riêng lẻ hoặc bản tổng hợp.

MODE="${1:-summary}"
if [ "$MODE" = "reminders" ]; then
  NOTIFY_URL="http://localhost:3000/api/notify/reminders"
else
  NOTIFY_URL="http://localhost:3000/api/notify"
fi
SECRET="${NOTIFY_SECRET:-}"

if [ -n "$SECRET" ]; then
  RESPONSE=$(curl -sf -H "x-notify-secret: $SECRET" "$NOTIFY_URL" 2>&1)
else
  RESPONSE=$(curl -sf "$NOTIFY_URL" 2>&1)
fi

# Không ghi log rỗng mỗi phút khi chưa có nhắc việc đến hạn.
if [ "$MODE" = "reminders" ] && echo "$RESPONSE" | grep -q '"pendingCount":0'; then
  exit 0
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] notify: $RESPONSE"
