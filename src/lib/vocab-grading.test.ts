import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGrade,
  countAnswered,
  planGrading,
  readAnswers,
  scoreTone,
  summarizeGrade,
  TOTAL_QUESTIONS,
} from "@/lib/vocab-grading";
import type { VocabGrade, VocabLesson } from "@/lib/vocab-types";

const TERMS = ["invoice", "warehouse", "deploy", "latency", "pipeline"];

function makeLesson(): VocabLesson {
  return {
    title: "Bai hoc kiem tra",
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
      question: `Cau ${i}`,
      options: ["mot", "hai", "ba", "bon"],
      answer,
      explanation: `Giai thich ${i}`,
    })),
    fillBlanks: TERMS.map((term) => ({ sentence: "We need ___ today.", answer: term })),
    writingPrompts: TERMS.map((term) => `Dat cau voi ${term}.`),
  };
}

function makeGrade(mcCorrect: number, fillCorrect: number, writingScores: number[]): VocabGrade {
  return {
    score: 0,
    multipleChoice: Array.from({ length: 5 }, (_, i) => ({ correct: i < mcCorrect, feedback: "" })),
    fillBlanks: Array.from({ length: 5 }, (_, i) => ({
      correct: i < fillCorrect,
      expected: TERMS[i],
      feedback: "",
    })),
    writing: writingScores.map((score) => ({ score, errors: [], suggested: "", feedback: "" })),
    summary: "",
  };
}

test("summarizeGrade cong diem tung phan theo thang 25/25/50", () => {
  const summary = summarizeGrade(makeGrade(4, 3, [10, 8, 6, 0, 9]));
  assert.equal(summary.multipleChoice, 20);
  assert.equal(summary.fillBlanks, 15);
  assert.equal(summary.writing, 33);
  assert.equal(summary.total, 68);
});

test("summarizeGrade cho bai lam dung het ra 100", () => {
  const summary = summarizeGrade(makeGrade(5, 5, [10, 10, 10, 10, 10]));
  assert.deepEqual(summary, { multipleChoice: 25, fillBlanks: 25, writing: 50, total: 100 });
});

test("summarizeGrade cho bai bo trong het ra 0", () => {
  assert.equal(summarizeGrade(makeGrade(0, 0, [0, 0, 0, 0, 0])).total, 0);
});

test("tong cua summarizeGrade khop voi score mà buildGrade tinh ra", () => {
  const lesson = makeLesson();
  const answers = readAnswers({
    multipleChoice: [0, 1, 2, 3, 3],
    fillBlanks: ["invoice", "warehouse", "", "latency", "pipeline"],
    writing: ["", "", "", "", ""],
  });
  const plan = planGrading(lesson, answers);
  const grade = buildGrade(plan, lesson, null);
  assert.equal(summarizeGrade(grade).total, grade.score);
});

test("countAnswered dem dung tung phan", () => {
  const answers = readAnswers({
    multipleChoice: [0, -1, 2, -1, -1],
    fillBlanks: ["invoice", "   ", "deploy", "", ""],
    writing: ["Mot cau.", "", "", "", ""],
  });
  assert.equal(countAnswered(answers), 5);
  assert.equal(TOTAL_QUESTIONS, 15);
});

test("countAnswered khong tinh cau chi co khoang trang", () => {
  const answers = readAnswers({ multipleChoice: [], fillBlanks: ["  ", "\t"], writing: ["\n"] });
  assert.equal(countAnswered(answers), 0);
});

test("countAnswered dem du 15 khi lam het", () => {
  const answers = readAnswers({
    multipleChoice: [0, 1, 2, 3, 0],
    fillBlanks: TERMS,
    writing: TERMS.map((t) => `Cau voi ${t}.`),
  });
  assert.equal(countAnswered(answers), TOTAL_QUESTIONS);
});

test("scoreTone chia muc theo nguong 50 va 80", () => {
  assert.equal(scoreTone(0), "low");
  assert.equal(scoreTone(49), "low");
  assert.equal(scoreTone(50), "mid");
  assert.equal(scoreTone(79), "mid");
  assert.equal(scoreTone(80), "high");
  assert.equal(scoreTone(100), "high");
});
