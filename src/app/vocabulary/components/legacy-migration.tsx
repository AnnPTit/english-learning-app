"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { migrateLegacyHistory } from "../actions";

/** Khoá localStorage của bản cũ, khi lịch sử còn nằm trong trình duyệt. */
const LEGACY_KEY = "daily-vocabulary-history-v1";
/** Đánh dấu đã hỏi chuyển dữ liệu cũ rồi, để không hỏi lại mỗi lần mở trang. */
const LEGACY_ASKED_KEY = "daily-vocabulary-migration-asked-v1";

/** localStorage không tự đổi dưới chân app, nên không cần đăng ký lắng nghe gì. */
const subscribeToNothing = () => () => {};

/** Số buổi học cũ còn nằm trong trình duyệt và chưa được hỏi tới. */
function readLegacyCount(): number {
  try {
    if (localStorage.getItem(LEGACY_ASKED_KEY)) return 0;
    const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
    return Array.isArray(raw) ? raw.length : 0;
  } catch {
    // Dữ liệu cũ hỏng thì coi như không có gì để chuyển.
    return 0;
  }
}

/**
 * Lời mời chuyển lịch sử cũ từ localStorage vào tài khoản.
 *
 * Chỉ hiện khi trình duyệt này thật sự còn dữ liệu cũ và người dùng chưa trả
 * lời lần nào. Từ chối thì dữ liệu cũ vẫn nằm nguyên trong localStorage, app
 * chỉ thôi hỏi lại.
 */
export function LegacyMigration({ onDone }: { onDone: () => void }) {
  // localStorage là trạng thái nằm ngoài React. Đọc nó bằng useSyncExternalStore
  // thay vì useEffect cộng setState: cách này không gây render dây chuyền, và
  // snapshot phía server trả 0 nên lần render đầu của server với của client
  // khớp nhau, không lệch lúc hydrate.
  const storedCount = useSyncExternalStore(subscribeToNothing, readLegacyCount, () => 0);
  const [answered, setAnswered] = useState(false);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [pending, startTransition] = useTransition();
  const count = answered ? 0 : storedCount;

  if (result) {
    return (
      <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
        Đã chuyển {result.imported} buổi học vào tài khoản
        {result.skipped > 0 ? `, bỏ qua ${result.skipped} buổi có dữ liệu hỏng` : ""}.
      </p>
    );
  }

  if (count === 0) return null;

  function accept() {
    startTransition(async () => {
      const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
      const outcome = await migrateLegacyHistory(raw);
      localStorage.removeItem(LEGACY_KEY);
      localStorage.setItem(LEGACY_ASKED_KEY, "done");
      setResult(outcome);
      onDone();
    });
  }

  function decline() {
    // Chỉ thôi hỏi lại. Dữ liệu cũ vẫn nằm nguyên trong localStorage.
    localStorage.setItem(LEGACY_ASKED_KEY, "declined");
    setAnswered(true);
  }

  return (
    <section className="space-y-2 rounded-xl border border-amber-900/15 bg-amber-50/60 p-3">
      <p className="text-sm text-amber-900">
        Trình duyệt này còn {count} buổi học cũ lưu ngoài tài khoản. Chuyển vào tài khoản thì chúng
        hiện được ở mọi thiết bị, và các từ trong đó cũng vào bộ thẻ để ôn lại.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={accept}
          className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          {pending ? "Đang chuyển" : "Chuyển vào tài khoản"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={decline}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-900/70"
        >
          Để sau
        </button>
      </div>
    </section>
  );
}
