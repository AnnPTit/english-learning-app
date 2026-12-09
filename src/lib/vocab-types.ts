export type VocabWord = {
  term: string;
  partOfSpeech: string;
  ipa: string;
  meaningVi: string;
  synonyms: string[];
  context: string;
  exampleEn: string;
  exampleVi: string;
};

export type VocabLesson = {
  title: string;
  words: VocabWord[];
  multipleChoice: { question: string; options: string[]; answer: number; explanation: string }[];
  fillBlanks: { sentence: string; answer: string }[];
  writingPrompts: string[];
};

export type VocabGrade = {
  score: number;
  multipleChoice: { correct: boolean; feedback: string }[];
  fillBlanks: { correct: boolean; expected: string; feedback: string }[];
  writing: { score: number; errors: string[]; suggested: string; feedback: string }[];
  summary: string;
};

export const ITEMS_PER_PART = 5;

const WORD_TEXT_FIELDS = ["term", "partOfSpeech", "ipa", "meaningVi", "context", "exampleEn", "exampleVi"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function asTextList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(asText).filter(Boolean);
  if (typeof value === "string") return value.split(/[,;]/).map((item) => item.trim()).filter(Boolean);
  return [];
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Đổi đáp án dạng 2, "2", "C" hay "C. text" sang chỉ số 0 đến 3. */
function toOptionIndex(value: unknown, options: string[]): number {
  if (typeof value === "number") return value;
  const text = asText(value);
  if (/^[0-3]$/.test(text)) return Number(text);
  const letter = /^([A-Da-d])(?:$|[.):\s])/.exec(text);
  if (letter) return letter[1].toUpperCase().charCodeAt(0) - 65;
  return options.findIndex((option) => option.toLowerCase() === text.toLowerCase());
}

/**
 * Đảm bảo câu điền từ có đúng một chỗ trống "___". Model hay viết thành
 * "_____" hoặc quên đục lỗ, trong khi đáp án vẫn nằm ngay trong câu.
 */
function normalizeBlank(sentence: string, answer: string): string {
  const unified = sentence.replace(/_{2,}/g, "___");
  if (unified.includes("___") || !answer) return unified;
  return unified.replace(new RegExp(`\\b${escapeRegExp(answer)}\\b`, "i"), "___");
}

/**
 * Sửa những lệch định dạng nhỏ mà model hay mắc, để không phải gọi lại model
 * chỉ vì chúng. Dữ liệu sau bước này vẫn phải qua `describeLessonProblem`.
 */
export function normalizeLesson(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;

  const words = asArray(raw.words)
    .slice(0, ITEMS_PER_PART)
    .map((item) => {
      const word = isRecord(item) ? item : {};
      return {
        ...Object.fromEntries(WORD_TEXT_FIELDS.map((key) => [key, asText(word[key])])),
        synonyms: asTextList(word.synonyms),
      };
    });

  const multipleChoice = asArray(raw.multipleChoice)
    .slice(0, ITEMS_PER_PART)
    .map((item) => {
      const question = isRecord(item) ? item : {};
      // Giao diện tự thêm chữ A, B, C, D trước mỗi lựa chọn.
      const options = asTextList(question.options)
        .slice(0, 4)
        .map((option) => option.replace(/^[A-D][.)]\s+/, ""));
      return {
        question: asText(question.question),
        options,
        answer: toOptionIndex(question.answer, options),
        explanation: asText(question.explanation),
      };
    });

  const fillBlanks = asArray(raw.fillBlanks)
    .slice(0, ITEMS_PER_PART)
    .map((item) => {
      const blank = isRecord(item) ? item : {};
      const answer = asText(blank.answer);
      return { sentence: normalizeBlank(asText(blank.sentence), answer), answer };
    });

  const writingPrompts = asArray(raw.writingPrompts)
    .slice(0, ITEMS_PER_PART)
    .map((item) => (isRecord(item) ? asText(item.prompt ?? item.text) : asText(item)));

  return { title: asText(raw.title), words, multipleChoice, fillBlanks, writingPrompts };
}

/** Mô tả lỗi đầu tiên tìm thấy trong bài học, hoặc null nếu bài học hợp lệ. */
export function describeLessonProblem(x: unknown): string | null {
  if (!isRecord(x)) return "dữ liệu không phải JSON object";
  const v = x as Partial<VocabLesson>;
  if (typeof v.title !== "string") return "thiếu title";

  for (const part of ["words", "multipleChoice", "fillBlanks", "writingPrompts"] as const) {
    const list = v[part];
    if (!Array.isArray(list) || list.length !== ITEMS_PER_PART) {
      return `${part} phải có đúng ${ITEMS_PER_PART} phần tử`;
    }
  }

  for (const [i, word] of v.words!.entries()) {
    const record = word as unknown as Record<string, unknown>;
    if (!WORD_TEXT_FIELDS.every((key) => typeof record[key] === "string" && record[key] !== "")) {
      return `words[${i}] thiếu trường văn bản`;
    }
    if (!Array.isArray(word.synonyms) || !word.synonyms.every((s) => typeof s === "string")) {
      return `words[${i}].synonyms phải là mảng chuỗi`;
    }
  }

  for (const [i, q] of v.multipleChoice!.entries()) {
    if (typeof q.question !== "string" || !q.question) return `multipleChoice[${i}] thiếu question`;
    if (!Array.isArray(q.options) || q.options.length !== 4 || !q.options.every((o) => typeof o === "string" && o)) {
      return `multipleChoice[${i}] phải có đúng 4 lựa chọn`;
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      return `multipleChoice[${i}].answer phải là số nguyên 0 đến 3`;
    }
    if (typeof q.explanation !== "string") return `multipleChoice[${i}] thiếu explanation`;
  }

  for (const [i, q] of v.fillBlanks!.entries()) {
    if (typeof q.sentence !== "string" || (q.sentence.match(/___/g) ?? []).length !== 1) {
      return `fillBlanks[${i}].sentence phải chứa đúng một ___`;
    }
    if (typeof q.answer !== "string" || !q.answer) return `fillBlanks[${i}] thiếu answer`;
  }

  if (!v.writingPrompts!.every((p) => typeof p === "string" && p)) return "writingPrompts có đề bị trống";
  return null;
}

export function validLesson(x: unknown): x is VocabLesson {
  return describeLessonProblem(x) === null;
}
