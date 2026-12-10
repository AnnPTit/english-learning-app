import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

/**
 * Trang thay cho 404 mặc định của Next.js khi mở một buổi học không có thật.
 *
 * Trang mặc định viết bằng tiếng Anh và nền tối, lạc hẳn với phần còn lại của
 * app. Nội dung ở đây cố ý không nói id đó có tồn tại hay không, vì buổi học
 * của người khác cũng rơi vào đúng trang này.
 */
export default function SessionNotFound() {
  return (
    <div className="space-y-4 py-10 text-center">
      <SearchX className="mx-auto size-10 text-foreground/25" />
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Không mở được buổi học này</h1>
        <p className="text-sm text-foreground/55">
          Buổi học không tồn tại hoặc không thuộc tài khoản của bạn.
        </p>
      </div>
      <Link
        href="/vocabulary"
        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white shadow-sm shadow-indigo-300 transition-colors hover:bg-brand-dark"
      >
        <ArrowLeft className="size-4" />
        Về lịch sử học
      </Link>
    </div>
  );
}
