import { getCurrentUser } from "@/lib/current-user";
import { listLearnedTerms, listSessions } from "@/lib/vocab-store";
import VocabularyClient from "./vocabulary-client";

export const dynamic = "force-dynamic";

export default async function VocabularyPage() {
  const user = await getCurrentUser();

  // Lịch sử và danh sách từ đã học đọc ở server, để client không phải gọi thêm
  // một vòng nữa chỉ để vẽ trang lần đầu.
  const [sessions, learnedTerms] = await Promise.all([
    listSessions(user.id),
    listLearnedTerms(user.id),
  ]);

  return <VocabularyClient sessions={sessions} learnedTerms={learnedTerms} />;
}
