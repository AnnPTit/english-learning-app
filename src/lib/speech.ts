/**
 * Chọn giọng đọc tiếng Anh cho Web Speech API.
 *
 * Trang khai báo `<html lang="vi">`. Utterance không đặt `lang` sẽ đọc bằng
 * giọng mặc định của thiết bị, trên điện thoại cài tiếng Việt thì đó là giọng
 * Việt. Đặt `lang = "en-US"` thôi cũng chưa đủ: Safari iOS và vài bản Chrome
 * Android bỏ qua `lang` nếu không gán `voice`, nên phải tự chọn một giọng tiếng
 * Anh trong danh sách giọng của máy.
 *
 * File này không chạm `window` để test được bằng `node:test`.
 */

/** Phần của `SpeechSynthesisVoice` mà việc chọn giọng cần tới. */
export type VoiceInfo = {
  lang: string;
  name: string;
  localService: boolean;
  default: boolean;
};

export const ENGLISH_LANG = "en-US";

/** "en_US", "EN-us" đều về "en-us". Android có máy trả mã dùng gạch dưới. */
function normalizeLang(lang: string): string {
  return lang.trim().replace(/_/g, "-").toLowerCase();
}

/**
 * Điểm ưu tiên của một giọng, càng cao càng tốt; -1 là không phải tiếng Anh.
 * Ưu tiên giọng Mỹ, rồi Anh, rồi tiếng Anh vùng khác. Cùng vùng thì ưu tiên
 * giọng cài trong máy vì giọng mạng không đọc được khi mất mạng.
 */
function score(voice: VoiceInfo): number {
  const lang = normalizeLang(voice.lang);
  if (lang !== "en" && !lang.startsWith("en-")) return -1;

  let points = lang === "en-us" ? 30 : lang === "en-gb" ? 20 : 10;
  if (voice.localService) points += 4;
  if (voice.default) points += 2;
  return points;
}

/** Giọng tiếng Anh phù hợp nhất, hoặc null nếu máy không có giọng nào. */
export function pickEnglishVoice<T extends VoiceInfo>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const points = score(voice);
    if (points > bestScore) {
      best = voice;
      bestScore = points;
    }
  }
  return best;
}
