"use client";

import { Volume2 } from "lucide-react";
import type { VocabWord } from "@/lib/vocab-types";

/**
 * Một từ dưới dạng thẻ lật.
 *
 * Mặt trước chỉ có từ và phiên âm, để người học tự nhớ nghĩa trước khi xem.
 * Đó là lý do chính đổi từ danh sách dài sang thẻ lật: đọc sẵn nghĩa ngay bên
 * cạnh từ thì không còn bước nhớ lại nào cả.
 *
 * Chiều cao cố định cho cả hai mặt. Nếu để thẻ tự co giãn theo nội dung thì
 * lúc lật, cả băng trượt sẽ nhảy chiều cao theo từng thẻ.
 */

type Props = {
  word: VocabWord;
  flipped: boolean;
  onToggle: () => void;
};

function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

/** Nút loa. Chặn sự kiện nổi lên để nghe phát âm mà không lật thẻ. */
function SpeakButton({ text, label, tone }: { text: string; label: string; tone: "light" | "dark" }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        speak(text);
      }}
      className={`shrink-0 rounded-full p-1.5 transition-colors ${
        tone === "dark"
          ? "text-white/70 hover:bg-white/15 hover:text-white"
          : "text-foreground/40 hover:bg-indigo-50 hover:text-brand-dark"
      }`}
    >
      <Volume2 className="size-4" />
    </button>
  );
}

export function WordFlipCard({ word, flipped, onToggle }: Props) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${word.term}, ${flipped ? "đang xem nghĩa, chạm để xem lại từ" : "chạm để xem nghĩa"}`}
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onToggle();
        }
      }}
      className="relative h-72 w-full cursor-pointer select-none [perspective:1200px]"
    >
      <div className={`flip-card-inner relative h-full w-full ${flipped ? "is-flipped" : ""}`}>
        <div className="flip-card-face absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-indigo-950/10 bg-white p-6 text-center shadow-sm">
          <p className="text-3xl font-semibold text-foreground">{word.term}</p>
          <p className="text-sm text-foreground/50">{word.partOfSpeech}</p>
          <p className="font-mono text-sm text-foreground/40">{word.ipa}</p>
          <SpeakButton text={word.term} label={`Phát âm ${word.term}`} tone="light" />
          <p className="mt-2 text-xs text-foreground/35">Chạm để xem nghĩa</p>
        </div>

        <div className="flip-card-face flip-card-back absolute inset-0 overflow-y-auto rounded-2xl bg-brand p-5 text-white shadow-md shadow-indigo-200">
          <p className="text-lg font-semibold">{word.meaningVi}</p>
          <p className="mt-1 text-sm text-indigo-100">{word.context}</p>

          {word.synonyms.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {word.synonyms.map((synonym, index) => (
                <li key={index} className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
                  {synonym}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 border-t border-white/20 pt-3">
            <div className="flex items-start gap-1">
              <p className="flex-1 text-sm italic">{word.exampleEn}</p>
              <SpeakButton text={word.exampleEn} label="Phát âm câu ví dụ" tone="dark" />
            </div>
            <p className="mt-1 text-sm text-indigo-100">{word.exampleVi}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
