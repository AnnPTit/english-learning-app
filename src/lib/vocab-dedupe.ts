import { checkLesson, normalizeLesson, validLesson, type VocabLesson } from "@/lib/vocab-types";
import type { AcceptResult } from "@/lib/cloudflare-ai";

/**
 * So trùng từ vựng theo "gốc từ", dùng khi sinh bài mới và khi nạp bài từ ngoài.
 *
 * `normalizeTerm` chỉ gộp hoa thường và khoảng trắng, nên "postpone",
 * "postponed", "to postpone" hay "postpone (v.)" bị coi là bốn từ khác nhau:
 * server không chặn và mỗi dạng còn được lưu thành một dòng riêng trong
 * VocabLearnedWord. Hàm ở đây đưa các dạng đó về cùng một khoá.
 *
 * Khoá này chỉ dùng để so, không lưu vào database. `termKey` trong database vẫn
 * là `normalizeTerm`, đổi nó thì các dòng cũ không còn khớp nữa.
 *
 * Cách tách đuôi cố ý thô: chấp nhận vài cặp như "meet" và "meeting" bị coi là
 * một, vì với người học đó vẫn là cùng một họ từ, còn bỏ sót một từ lặp lại thì
 * khó chịu hơn nhiều.
 */

const LEADING_WORDS = /^(?:to|a|an|the)\s+/;

/** Đưa một từ đơn về dạng gốc thô bằng cách bỏ đuôi biến thể thường gặp. */
function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("es")) w = w.slice(0, -2);
  else if (w.length > 2 && w.endsWith("s") && !/(?:ss|us|is)$/.test(w)) w = w.slice(0, -1);

  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  // "planning" thành "plann" rồi "plan", "submitted" thành "submitt" rồi "submit".
  if (w.length > 4 && w[w.length - 1] === w[w.length - 2] && !/(?:ss|ll)$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** Khoá so trùng theo gốc từ của một từ hoặc cụm từ. */
export function termRootKey(term: string): string {
  const cleaned = term
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(LEADING_WORDS, "");
  return cleaned.split(" ").filter(Boolean).map(stem).join(" ");
}

/** Tập khoá gốc từ của danh sách từ đã học, dựng một lần rồi tra nhiều lần. */
export function buildLearnedRoots(learned: string[]): Set<string> {
  return new Set(learned.map(termRootKey).filter(Boolean));
}

/** Những từ trong `candidates` có cùng gốc với một từ đã học. */
export function findRepeatedTerms(candidates: string[], learnedRoots: Set<string>): string[] {
  return candidates.filter((term) => learnedRoots.has(termRootKey(term)));
}

/**
 * Hàm `accept` cho việc sinh bài học mới.
 *
 * `rejected` gom mọi từ trùng đã gặp qua các lần gọi, để lời nhắc ở lần gọi sau
 * liệt kê đủ chứ không chỉ những từ của lần gần nhất. Nếu không, lần ba model
 * dễ quay lại đúng từ đã bị từ chối ở lần một.
 */
export function acceptNewLesson(
  raw: unknown,
  learnedRoots: Set<string>,
  rejected: Set<string>,
): AcceptResult<VocabLesson> {
  const lesson = normalizeLesson(raw);
  if (!validLesson(lesson)) {
    const check = checkLesson(lesson);
    return { ok: false, problem: check.ok ? "sai cấu trúc" : check.errors.slice(0, 3).join("; ") };
  }

  const repeated = findRepeatedTerms(lesson.words.map((w) => w.term), learnedRoots);
  if (repeated.length === 0) return { ok: true, value: lesson };

  for (const term of repeated) rejected.add(term.trim());
  // Từ trùng không làm bài học hỏng, nên vẫn giữ làm bản dự phòng nếu hết lượt gọi.
  return {
    ok: false,
    problem: `the learner already studied these terms, replace each with a different word that is not another form of it: ${JSON.stringify([...rejected])}`,
    fallback: lesson,
  };
}
