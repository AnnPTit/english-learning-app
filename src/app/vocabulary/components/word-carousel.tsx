"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import type { VocabWord } from "@/lib/vocab-types";
import { WordFlipCard } from "./word-flip-card";

/**
 * Năm thẻ từ vựng dưới dạng băng trượt ngang, mỗi lần một thẻ.
 *
 * Vuốt là thao tác tự nhiên nhất trên điện thoại, và việc chỉ thấy một thẻ mỗi
 * lúc giữ được bước tự nhớ lại. Vị trí hiện tại đọc từ sự kiện cuộn của chính
 * vùng trượt, nên vuốt tay và bấm nút Trước, Sau luôn khớp nhau mà không cần
 * thư viện nào.
 */

type Props = {
  words: VocabWord[];
  /** Nút chính ở cuối, ví dụ "Bắt đầu làm bài". Trang chi tiết không truyền. */
  action?: { label: string; onClick: () => void };
};

export function WordCarousel({ words, action }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState<boolean[]>(() => words.map(() => false));

  const allFlipped = flipped.every(Boolean);

  function scrollTo(next: number) {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(words.length - 1, next));
    track.scrollTo({ left: clamped * track.clientWidth, behavior: "smooth" });
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Từ vựng hôm nay</h2>
        <button
          type="button"
          onClick={() => setFlipped(words.map(() => !allFlipped))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-950/10 px-2.5 py-1.5 text-xs font-medium text-foreground/70 transition-colors hover:bg-indigo-50"
        >
          {allFlipped ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {allFlipped ? "Úp tất cả" : "Lật tất cả"}
        </button>
      </div>

      <div
        ref={trackRef}
        onScroll={(event) => {
          const track = event.currentTarget;
          if (track.clientWidth === 0) return;
          setIndex(Math.round(track.scrollLeft / track.clientWidth));
        }}
        className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {words.map((word, position) => (
          <div key={position} className="w-full shrink-0 snap-center">
            <WordFlipCard
              word={word}
              flipped={flipped[position] ?? false}
              onToggle={() =>
                setFlipped((current) => current.map((value, k) => (k === position ? !value : value)))
              }
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Thẻ trước"
          disabled={index === 0}
          onClick={() => scrollTo(index - 1)}
          className="rounded-full border border-indigo-950/10 p-2 text-foreground/60 transition-colors hover:bg-indigo-50 disabled:opacity-30"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p aria-live="polite" className="text-sm tabular-nums text-foreground/60">
          {index + 1}/{words.length}
        </p>
        <button
          type="button"
          aria-label="Thẻ sau"
          disabled={index >= words.length - 1}
          onClick={() => scrollTo(index + 1)}
          className="rounded-full border border-indigo-950/10 p-2 text-foreground/60 transition-colors hover:bg-indigo-50 disabled:opacity-30"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-dark"
        >
          {action.label}
        </button>
      )}
    </section>
  );
}
