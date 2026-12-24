"use client";

import { Volume2 } from "lucide-react";
import { ENGLISH_LANG, pickEnglishVoice } from "@/lib/speech";

/** Giọng tiếng Anh đã chọn, nhớ lại để không phải dò danh sách mỗi lần bấm. */
let englishVoice: SpeechSynthesisVoice | null = null;
let listening = false;

function refreshVoice() {
  englishVoice = pickEnglishVoice(window.speechSynthesis.getVoices());
}

/**
 * Chrome nạp danh sách giọng bất đồng bộ: lần gọi `getVoices()` đầu tiên có thể
 * trả mảng rỗng, rồi mới bắn sự kiện `voiceschanged`. Đăng ký một lần để lần
 * bấm sau có giọng đúng.
 */
function ensureVoice() {
  if (!listening) {
    listening = true;
    window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoice);
  }
  if (!englishVoice) refreshVoice();
}

/**
 * Phát âm tiếng Anh bằng Web Speech API có sẵn trong trình duyệt (kể cả Safari
 * iOS), không cần dịch vụ TTS bên ngoài hay API key.
 *
 * Mọi chỗ phát âm trong app phải gọi hàm này. Tạo `SpeechSynthesisUtterance`
 * riêng mà quên gán giọng thì điện thoại cài tiếng Việt sẽ đọc từ tiếng Anh
 * bằng giọng Việt (xem `src/lib/speech.ts`).
 */
export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  ensureVoice();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  // Gán cả giọng lẫn ngôn ngữ: có máy chỉ nghe theo `voice`, có máy chỉ theo `lang`.
  if (englishVoice) utterance.voice = englishVoice;
  utterance.lang = englishVoice?.lang.replace(/_/g, "-") || ENGLISH_LANG;
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

export function SpeakButton({
  text,
  className,
  size = "size-4",
}: {
  text: string;
  className?: string;
  size?: string;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      aria-label={`Phát âm "${text}"`}
      className={
        className ??
        "flex size-8 shrink-0 items-center justify-center rounded-full text-foreground/40 transition-colors hover:bg-indigo-50 hover:text-brand-dark"
      }
    >
      <Volume2 className={size} />
    </button>
  );
}
