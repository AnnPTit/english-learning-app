import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPracticePrompt } from "@/lib/vocab-prompts";
import { acceptPracticeExercises, practiceTitle, previousQuestions } from "@/lib/vocab-practice";
import type { VocabLesson } from "@/lib/vocab-types";

const TERMS = ["invoice", "warehouse", "deploy", "latency", "pipeline"];

function makeLesson(title = "Tu vung cong so"): VocabLesson {
  return {
    title,
    words: TERMS.map((term) => ({
      term,
      partOfSpeech: "noun",
      ipa: "/x/",
      meaningVi: `nghia cua ${term}`,
      synonyms: ["dong nghia"],
      context: "ngu canh",
      exampleEn: `This is ${term}.`,
      exampleVi: "Day la vi du.",
    })),
    multipleChoice: [0, 1, 2, 3, 0].map((answer, i) => ({
      question: `Cau goc ${i}`,
      options: ["mot", "hai", "ba", "bon"],
      answer,
      explanation: `Giai thich ${i}`,
    })),
    fillBlanks: TERMS.map((term) => ({ sentence: "Cau goc ___ here.", answer: term })),
    writingPrompts: TERMS.map((term) => `Dat cau voi ${term}.`),
  };
}

function freshExercises() {
  return {
    multipleChoice: [0, 1, 2, 3, 0].map((answer, i) => ({
      question: `Cau moi ${i}`,
      options: ["mot", "hai", "ba", "bon"],
      answer,
      explanation: `Giai thich moi ${i}`,
    })),
    fillBlanks: TERMS.map((term) => ({ sentence: "Cau moi ___ today.", answer: term })),
    writingPrompts: TERMS.map((term) => `De moi voi ${term}.`),
  };
}

test("practiceTitle dat tien to mot lan duy nhat", () => {
  assert.equal(practiceTitle("Tu vung cong so"), "Luyện tập: Tu vung cong so");
  assert.equal(practiceTitle("Luyện tập: Tu vung cong so"), "Luyện tập: Tu vung cong so");
});

test("previousQuestions gom cau Part 1 va Part 2 cua buoi goc", () => {
  const list = previousQuestions(makeLesson());
  assert.equal(list.length, 10);
  assert.ok(list.includes("Cau goc 0"));
  assert.ok(list.includes("Cau goc ___ here."));
});

test("buildPracticePrompt kem du nam tu va khoi DATA", () => {
  const prompt = buildPracticePrompt(makeLesson().words, ["Cau goc 0"]);
  for (const term of TERMS) assert.ok(prompt.includes(term), `thieu tu ${term}`);
  assert.ok(prompt.includes("DATA:"));
  assert.ok(prompt.includes("Cau goc 0"));
});

test("buildPracticePrompt khong dan tranh tu da hoc, vi luyen tap la dung lai tu cu", () => {
  const prompt = buildPracticePrompt(makeLesson().words, []);
  assert.ok(!prompt.includes("Do not use any of these learned terms"));
});

test("acceptPracticeExercises nhan bai tap du va giu nguyen tu goc", () => {
  const original = makeLesson();
  const result = acceptPracticeExercises(freshExercises(), original);
  assert.ok(result.ok, result.ok ? "" : result.problem);
  if (!result.ok) return;
  assert.deepEqual(result.value.words.map((w) => w.term), TERMS);
  assert.equal(result.value.title, "Luyện tập: Tu vung cong so");
  assert.equal(result.value.multipleChoice[0].question, "Cau moi 0");
});

test("acceptPracticeExercises bo qua words neu model tu y tra ve", () => {
  const original = makeLesson();
  const result = acceptPracticeExercises(
    {
      ...freshExercises(),
      words: TERMS.map(() => ({
        term: "khac",
        partOfSpeech: "noun",
        ipa: "/y/",
        meaningVi: "nghia khac",
        synonyms: [],
        context: "khac",
        exampleEn: "Other.",
        exampleVi: "Khac.",
      })),
    },
    original,
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.deepEqual(result.value.words.map((w) => w.term), TERMS);
});

test("acceptPracticeExercises chuan hoa dap an dang \"C\" va tien to lua chon", () => {
  const exercises = freshExercises();
  exercises.multipleChoice[0] = {
    question: "Cau moi 0",
    options: ["A. mot", "B. hai", "C. ba", "D. bon"],
    answer: "C" as unknown as number,
    explanation: "Giai thich moi 0",
  };
  const result = acceptPracticeExercises(exercises, makeLesson());
  assert.ok(result.ok, result.ok ? "" : result.problem);
  if (!result.ok) return;
  assert.equal(result.value.multipleChoice[0].answer, 2);
  assert.equal(result.value.multipleChoice[0].options[0], "mot");
});

test("acceptPracticeExercises bao loi theo ten truong khi thieu cau", () => {
  const exercises = freshExercises();
  exercises.fillBlanks = exercises.fillBlanks.slice(0, 3);
  const result = acceptPracticeExercises(exercises, makeLesson());
  assert.ok(!result.ok);
  if (result.ok) return;
  assert.match(result.problem, /fillBlanks/);
});

test("acceptPracticeExercises tu choi du lieu khong phai object", () => {
  assert.equal(acceptPracticeExercises("khong phai object", makeLesson()).ok, false);
  assert.equal(acceptPracticeExercises(null, makeLesson()).ok, false);
});
