import { getCurrentUser } from "@/lib/current-user";
import { getSessionDetail, listLearnedTerms, listSessions } from "@/lib/vocab-store";
import VocabularyClient from "./vocabulary-client";
import type { StudyStep } from "./components/study-steps";

export const dynamic = "force-dynamic";

/**
 * Buổi học đang mở nằm trong đường dẫn chứ không trong state của client, nên
 * tải lại trang không làm mất bài đang học, và ba lối vào một buổi học đều
 * dừng ở cùng một chỗ.
 */
function readStep(value: string | undefined, graded: boolean): StudyStep {
  if (value === "exercise" || value === "words") return value;
  if (value === "result" || graded) return "result";
  return "words";
}

type Props = {
  searchParams: Promise<{ session?: string; step?: string }>;
};

export default async function VocabularyPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  const { session: sessionId, step } = await searchParams;

  // Lịch sử và danh sách từ đã học đọc ở server, để client không phải gọi thêm
  // một vòng nữa chỉ để vẽ trang lần đầu.
  const [sessions, learnedTerms, session] = await Promise.all([
    listSessions(user.id),
    listLearnedTerms(user.id),
    sessionId ? getSessionDetail(user.id, sessionId) : Promise.resolve(null),
  ]);

  return (
    <VocabularyClient
      sessions={sessions}
      learnedTerms={learnedTerms}
      session={session}
      initialStep={readStep(step, session?.grade != null)}
    />
  );
}
