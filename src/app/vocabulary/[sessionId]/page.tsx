import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { formatDateTimeVi } from "@/lib/date";
import { getCurrentUser } from "@/lib/current-user";
import { getSessionDetail } from "@/lib/vocab-store";
import { GradeResult } from "../components/grade-result";
import { PracticeButton } from "../components/practice-button";
import { WordCarousel } from "../components/word-carousel";

export const dynamic = "force-dynamic";

/**
 * Xem lại một buổi học cũ.
 *
 * `getSessionDetail` lọc theo cả người dùng, nên buổi của người khác và id
 * không tồn tại cùng ra 404. Hai trường hợp phải giống nhau, nếu không trang
 * này trở thành chỗ dò xem id nào đang tồn tại.
 *
 * App chạy toàn màn hình trên iPhone nên không có nút Back của trình duyệt,
 * phải tự đặt đường quay lại ở đầu trang.
 */

type Props = { params: Promise<{ sessionId: string }> };

export default async function SessionDetailPage({ params }: Props) {
  const user = await getCurrentUser();
  const { sessionId } = await params;

  const session = await getSessionDetail(user.id, sessionId);
  if (!session) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 p-4 pb-28">
      <Link
        href="/vocabulary"
        className="inline-flex items-center gap-1.5 text-sm text-foreground/60 transition-colors hover:text-brand-dark"
      >
        <ArrowLeft className="size-4" />
        Lịch sử học
      </Link>

      <header className="space-y-2">
        <h1 className="text-xl font-semibold">{session.title}</h1>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-foreground/55">
          <span>{formatDateTimeVi(session.createdAt)}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-1.5 py-0.5">
            <Sparkles className="size-2.5" />
            {session.lessonSource === "IMPORT" ? "Nạp từ ngoài" : "AI của app"}
          </span>
          {session.practiceOfId && (
            <Link
              href={`/vocabulary/${session.practiceOfId}`}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-1.5 py-0.5 underline underline-offset-2"
            >
              <RefreshCw className="size-2.5" />
              Luyện tập · xem buổi gốc
            </Link>
          )}
        </div>
      </header>

      {session.lesson ? (
        <WordCarousel words={session.lesson.words} />
      ) : (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Không đọc được dữ liệu của buổi học này.
        </p>
      )}

      {session.gradeBroken && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Không đọc được kết quả chấm của buổi học này.
        </p>
      )}

      {session.lesson && session.grade && (
        <GradeResult
          lesson={session.lesson}
          answers={session.answers}
          grade={session.grade}
          durationSec={session.durationSec}
          readOnly
        />
      )}

      {session.lesson && !session.grade && !session.gradeBroken && (
        <Link
          href={`/vocabulary?session=${session.id}&step=exercise`}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-950/10 px-4 py-2.5 text-sm font-medium text-foreground/70 transition-colors hover:bg-indigo-50"
        >
          <PenLine className="size-4" />
          Làm tiếp bài này
        </Link>
      )}

      {session.lesson && <PracticeButton sessionId={session.id} />}
    </main>
  );
}
