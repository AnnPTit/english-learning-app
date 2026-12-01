/**
 * Module gửi tin nhắn qua Telegram Bot API.
 * Chỉ dùng fetch() có sẵn của Node.js, không cần thêm thư viện nào.
 */

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "";
const CHAT_ID = process.env.TELEGRAM_CHAT_ID ?? "";

function getApiUrl(method: string): string {
  return `https://api.telegram.org/bot${BOT_TOKEN}/${method}`;
}

/** Kiểm tra xem cấu hình Telegram đã đủ chưa. */
export function isTelegramConfigured(): boolean {
  return BOT_TOKEN.length > 0 && CHAT_ID.length > 0;
}

/** Gửi tin nhắn text (hỗ trợ HTML parse mode). */
export async function sendTelegramMessage(
  text: string,
  options?: { parseMode?: "HTML" | "MarkdownV2" },
): Promise<{ ok: boolean; error?: string }> {
  if (!isTelegramConfigured()) {
    return { ok: false, error: "TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID chưa được cấu hình" };
  }

  try {
    const res = await fetch(getApiUrl("sendMessage"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: options?.parseMode ?? "HTML",
      }),
    });

    const data = (await res.json()) as { ok: boolean; description?: string };
    if (!data.ok) {
      return { ok: false, error: data.description ?? "Telegram API trả về lỗi" };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
