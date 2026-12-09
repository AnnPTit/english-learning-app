/**
 * Kiểu dữ liệu và luật kiểm tra cho phần học từ vựng.
 *
 * Cả luồng gọi AI của app lẫn luồng người dùng nạp JSON từ AI bên ngoài đều đi
 * qua đúng những hàm kiểm tra ở đây, nên hai luồng không bao giờ chấp nhận hai
 * dạng dữ liệu khác nhau.
 */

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

/** Số từ và số câu của mỗi phần. Mọi mảng trong một bài học đều đúng số này. */
export const ITEMS_PER_PART = 5;
/** Số lựa chọn của một câu trắc nghiệm. */
export const OPTIONS_PER_QUESTION = 4;
/** Điểm tối đa cho mỗi câu đặt câu ở Part 3. */
export const WRITING_MAX_SCORE = 10;

/**
 * Kết quả kiểm tra. Khi hỏng thì `errors` nêu rõ sai ở trường nào, để màn hình
 * nạp dữ liệu chỉ thẳng chỗ sai thay vì chỉ báo "không hợp lệ".
 */
export type CheckResult = { ok: true } | { ok: false; errors: string[] };

/**
 * Dạng chuẩn hoá của một từ, dùng làm khoá so trùng.
 *
 * Gộp khoảng trắng thừa và đưa về chữ thường, để "Follow  Up" và "follow up"
 * được coi là một từ.
 */
export function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, " ");
}

const isString = (value: unknown): value is string => typeof value === "string";
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);

/** Trả về mảng nếu đúng độ dài, ngược lại ghi lỗi và trả null. */
function takeArray(value: unknown, field: string, length: number, errors: string[]): unknown[] | null {
  if (!Array.isArray(value)) {
    errors.push(`${field}: cần một mảng, đang là ${describe(value)}`);
    return null;
  }
  if (value.length !== length) {
    errors.push(`${field}: cần đúng ${length} phần tử, đang có ${value.length}`);
    return null;
  }
  return value;
}

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "một mảng";
  return typeof value;
}

function requireString(record: Record<string, unknown>, key: string, field: string, errors: string[]): void {
  if (!isString(record[key])) {
    errors.push(`${field}.${key}: cần chuỗi, đang là ${describe(record[key])}`);
  }
}

function asRecord(value: unknown, field: string, errors: string[]): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push(`${field}: cần một object, đang là ${describe(value)}`);
    return null;
  }
  return value as Record<string, unknown>;
}

const WORD_STRING_FIELDS = [
  "term",
  "partOfSpeech",
  "ipa",
  "meaningVi",
  "context",
  "exampleEn",
  "exampleVi",
] as const;

/* ------------------------------------------------------------------ *
 * Chuẩn hoá dữ liệu model trả về.
 *
 * Model hay sai vài chỗ nhỏ mà code tự sửa được: đáp án ghi "C" thay vì 2,
 * lựa chọn kèm sẵn tiền tố "A. ", câu điền từ dùng "_____" hoặc quên đục lỗ.
 * Sửa trước khi kiểm tra thì đỡ phải gọi lại model chỉ vì mấy chỗ đó. Dữ liệu
 * sau bước này vẫn phải qua `checkLesson`, nên đây là tiện lợi chứ không phải
 * một lối đi vòng qua luật kiểm tra.
 * ------------------------------------------------------------------ */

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

/** Sửa những lệch định dạng nhỏ rồi trả dữ liệu lại cho `checkLesson` xét. */
export function normalizeLesson(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;

  const words = asArray(raw.words)
    .slice(0, ITEMS_PER_PART)
    .map((item) => {
      const word = isRecord(item) ? item : {};
      return {
        ...Object.fromEntries(WORD_STRING_FIELDS.map((key) => [key, asText(word[key])])),
        synonyms: asTextList(word.synonyms),
      };
    });

  const multipleChoice = asArray(raw.multipleChoice)
    .slice(0, ITEMS_PER_PART)
    .map((item) => {
      const question = isRecord(item) ? item : {};
      // Giao diện tự thêm chữ A, B, C, D trước mỗi lựa chọn.
      const options = asTextList(question.options)
        .slice(0, OPTIONS_PER_QUESTION)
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

/** Kiểm tra một bài học, trả về danh sách lỗi cụ thể khi hỏng. */
export function checkLesson(value: unknown): CheckResult {
  const errors: string[] = [];
  const lesson = asRecord(value, "bài học", errors);
  if (!lesson) return { ok: false, errors };

  if (!isString(lesson.title)) errors.push("title: cần chuỗi");

  const words = takeArray(lesson.words, "words", ITEMS_PER_PART, errors);
  if (words) {
    const seen = new Map<string, number>();
    words.forEach((item, index) => {
      const field = `words[${index}]`;
      const word = asRecord(item, field, errors);
      if (!word) return;
      for (const key of WORD_STRING_FIELDS) requireString(word, key, field, errors);
      if (!isStringArray(word.synonyms)) errors.push(`${field}.synonyms: cần mảng chuỗi`);

      // Năm từ phải khác nhau, nếu không bài học chỉ dạy bốn từ.
      if (isString(word.term)) {
        const key = normalizeTerm(word.term);
        const first = seen.get(key);
        if (first !== undefined) {
          errors.push(`${field}.term: "${word.term}" trùng với words[${first}].term trong cùng bài học`);
        } else {
          seen.set(key, index);
        }
      }
    });
  }

  const questions = takeArray(lesson.multipleChoice, "multipleChoice", ITEMS_PER_PART, errors);
  if (questions) {
    questions.forEach((item, index) => {
      const field = `multipleChoice[${index}]`;
      const question = asRecord(item, field, errors);
      if (!question) return;
      requireString(question, "question", field, errors);
      requireString(question, "explanation", field, errors);

      const options = takeArray(question.options, `${field}.options`, OPTIONS_PER_QUESTION, errors);
      if (options && !options.every(isString)) errors.push(`${field}.options: mọi lựa chọn phải là chuỗi`);

      // Đây là chỗ model hay sai nhất: trả "2" thay vì 2.
      const answer = question.answer;
      if (!Number.isInteger(answer) || (answer as number) < 0 || (answer as number) > OPTIONS_PER_QUESTION - 1) {
        errors.push(
          `${field}.answer: cần số nguyên 0 đến ${OPTIONS_PER_QUESTION - 1}, đang là ${JSON.stringify(answer)}`,
        );
      }
    });
  }

  const blanks = takeArray(lesson.fillBlanks, "fillBlanks", ITEMS_PER_PART, errors);
  if (blanks) {
    blanks.forEach((item, index) => {
      const field = `fillBlanks[${index}]`;
      const blank = asRecord(item, field, errors);
      if (!blank) return;
      requireString(blank, "answer", field, errors);
      if (!isString(blank.sentence)) {
        errors.push(`${field}.sentence: cần chuỗi`);
        return;
      }
      const marks = blank.sentence.match(/___/g)?.length ?? 0;
      if (marks !== 1) errors.push(`${field}.sentence: cần đúng một dấu ___, đang có ${marks}`);
    });
  }

  const prompts = takeArray(lesson.writingPrompts, "writingPrompts", ITEMS_PER_PART, errors);
  if (prompts && !prompts.every(isString)) errors.push("writingPrompts: mọi phần tử phải là chuỗi");

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

/** Kiểm tra một kết quả chấm, trả về danh sách lỗi cụ thể khi hỏng. */
export function checkGrade(value: unknown): CheckResult {
  const errors: string[] = [];
  const grade = asRecord(value, "kết quả chấm", errors);
  if (!grade) return { ok: false, errors };

  if (!Number.isFinite(grade.score) || (grade.score as number) < 0 || (grade.score as number) > 100) {
    errors.push(`score: cần số từ 0 đến 100, đang là ${JSON.stringify(grade.score)}`);
  }
  if (!isString(grade.summary)) errors.push("summary: cần chuỗi");

  const choices = takeArray(grade.multipleChoice, "multipleChoice", ITEMS_PER_PART, errors);
  choices?.forEach((item, index) => {
    const field = `multipleChoice[${index}]`;
    const entry = asRecord(item, field, errors);
    if (!entry) return;
    if (typeof entry.correct !== "boolean") errors.push(`${field}.correct: cần true hoặc false`);
    requireString(entry, "feedback", field, errors);
  });

  const blanks = takeArray(grade.fillBlanks, "fillBlanks", ITEMS_PER_PART, errors);
  blanks?.forEach((item, index) => {
    const field = `fillBlanks[${index}]`;
    const entry = asRecord(item, field, errors);
    if (!entry) return;
    if (typeof entry.correct !== "boolean") errors.push(`${field}.correct: cần true hoặc false`);
    requireString(entry, "expected", field, errors);
    requireString(entry, "feedback", field, errors);
  });

  const writing = takeArray(grade.writing, "writing", ITEMS_PER_PART, errors);
  writing?.forEach((item, index) => {
    const field = `writing[${index}]`;
    const entry = asRecord(item, field, errors);
    if (!entry) return;
    requireString(entry, "suggested", field, errors);
    requireString(entry, "feedback", field, errors);
    if (!isStringArray(entry.errors)) errors.push(`${field}.errors: cần mảng chuỗi`);
    if (
      !Number.isFinite(entry.score) ||
      (entry.score as number) < 0 ||
      (entry.score as number) > WRITING_MAX_SCORE
    ) {
      errors.push(`${field}.score: cần số từ 0 đến ${WRITING_MAX_SCORE}, đang là ${JSON.stringify(entry.score)}`);
    }
  });

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

export function validLesson(value: unknown): value is VocabLesson {
  return checkLesson(value).ok;
}

export function validGrade(value: unknown): value is VocabGrade {
  return checkGrade(value).ok;
}
