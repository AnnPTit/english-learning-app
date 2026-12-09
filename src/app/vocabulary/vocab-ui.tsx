"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Giới hạn dữ liệu dán vào, để một lần dán quá lớn không làm treo trình duyệt. */
export const MAX_PASTE_BYTES = 256 * 1024;

export const PANEL = "rounded-2xl border border-indigo-950/10 bg-white p-4 shadow-sm";

/** Nút sao chép kèm xác nhận ngắn, dùng lại ở cả phần nạp lẫn phần xuất. */
export function CopyButton({
  text,
  label,
  tone = "soft",
}: {
  text: () => string;
  label: string;
  tone?: "soft" | "solid";
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Trình duyệt chặn clipboard, ví dụ khi trang không chạy qua HTTPS.
      // Người dùng vẫn bôi đen chọn tay được, nên không cần báo lỗi ồn ào.
    }
  }

  const style =
    tone === "solid"
      ? "bg-brand text-white hover:bg-brand-dark"
      : "border border-indigo-950/15 text-foreground/70 hover:bg-indigo-50";

  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${style}`}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? "Đã sao chép" : label}
    </button>
  );
}

/** Danh sách lỗi cấu trúc, mỗi dòng chỉ thẳng một trường. */
export function ErrorList({ errors }: { errors: string[] }) {
  return (
    <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
      <p className="font-medium">Dữ liệu chưa dùng được, {errors.length} chỗ cần sửa:</p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
        {errors.slice(0, 12).map((error, index) => (
          <li key={index} className="break-words">
            {error}
          </li>
        ))}
      </ul>
      {errors.length > 12 && (
        <p className="mt-1.5 text-xs">Còn {errors.length - 12} lỗi nữa, sửa xong nhóm trên rồi kiểm lại.</p>
      )}
    </div>
  );
}

/**
 * Đọc nội dung một tệp người dùng chọn.
 *
 * Nội dung này là dữ liệu, không bao giờ là chỉ dẫn. Nó chỉ được parse thành
 * JSON rồi hiển thị qua JSX, nơi React tự thoát ký tự.
 */
export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_PASTE_BYTES) {
    throw new Error(`Tệp lớn hơn ${Math.round(MAX_PASTE_BYTES / 1024)} KB, vượt mức cho phép.`);
  }
  return file.text();
}

/** Tải một khối văn bản về máy. */
export function downloadText(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
