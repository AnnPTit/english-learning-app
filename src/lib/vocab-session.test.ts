import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSessionDetail, type SessionRow } from "@/lib/vocab-session";
import type { VocabGrade, VocabLesson } from "@/lib/vocab-types";

const TERMS = ["invoice", "warehouse", "deploy", "latency", "pipeline"];

const lesson: VocabLesson = {
  title: "Tu vung cong so",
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

const grade: VocabGrade = {
  score: 70,
  multipleChoice: Array.from({ length: 5 }, () => ({ correct: true, feedback: "Tot" })),
  fillBlanks: TERMS.map((term) => ({ correct: true, expected: term, feedback: "Tot" })),
  writing: Array.from({ length: 5 }, () => ({ score: 8, errors: [], suggested: "ok", feedback: "" })),
  summary: "Lam tot",
};

function makeRow(overrides: Partial<SessionRow> = {}): SessionRow {
  return {
    id: "s1",
    createdAt: "2026-12-10T01:00:00.000Z",
    gradedAt: null,
    title: "Tu vung cong so",
    lessonJson: JSON.stringify(lesson),
    answersJson: null,
    gradeJson: null,
    score: null,
    lessonSource: "APP",
    gradeSource: null,
    practiceOfId: null,
    durationSec: null,
    ...overrides,
  };
}

test("doc duoc mot buoi hoc chua cham", () => {
  const detail = parseSessionDetail(makeRow());
  assert.equal(detail.lessonBroken, false);
  assert.equal(detail.lesson?.words.length, 5);
  assert.equal(detail.answers, null);
  assert.equal(detail.grade, null);
  assert.equal(detail.gradeBroken, false);
});

test("doc duoc mot buoi hoc da cham", () => {
  const detail = parseSessionDetail(
    makeRow({
      gradeJson: JSON.stringify(grade),
      score: 70,
      gradeSource: "IMPORT",
      gradedAt: "2026-12-10T02:00:00.000Z",
      answersJson: JSON.stringify({ multipleChoice: [0, 1, 2, 3, 0], fillBlanks: TERMS, writing: [] }),
    }),
  );
  assert.equal(detail.grade?.score, 70);
  assert.equal(detail.gradeSource, "IMPORT");
  assert.equal(detail.answers?.fillBlanks[0], "invoice");
  // readAnswers bu cho du nam cau du bai lam cu thieu phan tu.
  assert.equal(detail.answers?.writing.length, 5);
});

test("bai hoc hong thi bao hong chu khong nem loi", () => {
  const detail = parseSessionDetail(makeRow({ lessonJson: "{khong phai json" }));
  assert.equal(detail.lesson, null);
  assert.equal(detail.lessonBroken, true);
});

test("bai hoc dung JSON nhung sai cau truc cung bi coi la hong", () => {
  const detail = parseSessionDetail(makeRow({ lessonJson: JSON.stringify({ title: "thieu het" }) }));
  assert.equal(detail.lessonBroken, true);
});

test("ket qua cham hong thi chi phan cham bao hong, bai hoc van doc duoc", () => {
  const detail = parseSessionDetail(makeRow({ gradeJson: "{hong", score: 50 }));
  assert.equal(detail.lessonBroken, false);
  assert.equal(detail.grade, null);
  assert.equal(detail.gradeBroken, true);
});

test("chua cham thi khong bi coi la hong", () => {
  assert.equal(parseSessionDetail(makeRow({ gradeJson: null })).gradeBroken, false);
});

test("gia tri nguon la la quy ve APP", () => {
  const detail = parseSessionDetail(makeRow({ lessonSource: "LA_LUNG", gradeSource: "LA_LUNG" }));
  assert.equal(detail.lessonSource, "APP");
  assert.equal(detail.gradeSource, "APP");
});

test("giu lai lien ket toi buoi hoc goc", () => {
  assert.equal(parseSessionDetail(makeRow({ practiceOfId: "goc-1" })).practiceOfId, "goc-1");
});

test("giu nguyen thoi gian lam bai da luu", () => {
  assert.equal(parseSessionDetail(makeRow({ durationSec: 432 })).durationSec, 432);
  assert.equal(parseSessionDetail(makeRow()).durationSec, null);
});
