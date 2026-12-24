import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptNewLesson, buildLearnedRoots, findRepeatedTerms, termRootKey } from "@/lib/vocab-dedupe";
import type { VocabLesson } from "@/lib/vocab-types";

function makeLesson(terms: string[]): VocabLesson {
  return {
    title: "Tu vung cong so",
    words: terms.map((term) => ({
      term,
      partOfSpeech: "v.",
      ipa: "/x/",
      meaningVi: `nghia cua ${term}`,
      synonyms: ["dong nghia"],
      context: "ngu canh",
      exampleEn: `We ${term} it.`,
      exampleVi: "Vi du.",
    })),
    multipleChoice: [0, 1, 2, 3, 0].map((answer, i) => ({
      question: `Cau ${i}`,
      options: ["mot", "hai", "ba", "bon"],
      answer,
      explanation: "Giai thich",
    })),
    fillBlanks: terms.map((term) => ({ sentence: "We ___ it.", answer: term })),
    writingPrompts: terms.map((term) => `Dat cau voi ${term}.`),
  };
}

test("termRootKey: các dạng biến thể của cùng một từ cho cùng một khoá", () => {
  const root = termRootKey("postpone");
  for (const variant of ["Postpone", "postponed", "postpones", "postponing", "to postpone", "postpone (v.)", " POSTPONE "]) {
    assert.equal(termRootKey(variant), root, variant);
  }
});

test("termRootKey: cụm từ, gạch nối và đuôi -ies", () => {
  assert.equal(termRootKey("follow-up"), termRootKey("follow up"));
  assert.equal(termRootKey("Follow  Up"), termRootKey("follow-ups"));
  assert.equal(termRootKey("deadlines"), termRootKey("deadline"));
  assert.equal(termRootKey("priorities"), termRootKey("priority"));
  assert.equal(termRootKey("planning"), termRootKey("plan"));
  assert.equal(termRootKey("submitted"), termRootKey("submit"));
  assert.equal(termRootKey("processes"), termRootKey("process"));
});

test("termRootKey: từ khác nhau vẫn khác khoá", () => {
  assert.notEqual(termRootKey("follow up"), termRootKey("follow"));
  assert.notEqual(termRootKey("postpone"), termRootKey("cancel"));
  assert.notEqual(termRootKey("process"), termRootKey("proceed"));
  assert.notEqual(termRootKey("deploy"), termRootKey("deployment"));
  assert.notEqual(termRootKey("need"), termRootKey("ne"));
});

test("findRepeatedTerms: trả về đúng những từ trùng gốc với từ đã học", () => {
  const roots = buildLearnedRoots(["postpone", "invoice", "follow up"]);
  assert.deepEqual(
    findRepeatedTerms(["postponed", "deadline", "Invoices", "follow-up", "follow"], roots),
    ["postponed", "Invoices", "follow-up"],
  );
});

test("acceptNewLesson: bài không trùng thì nhận ngay", () => {
  const roots = buildLearnedRoots(["postpone"]);
  const result = acceptNewLesson(makeLesson(["invoice", "warehouse", "deploy", "latency", "pipeline"]), roots, new Set());
  assert.equal(result.ok, true);
});

test("acceptNewLesson: bài có từ đã học bị từ chối nhưng vẫn giữ làm dự phòng", () => {
  const roots = buildLearnedRoots(["postpone", "deadline"]);
  const rejected = new Set<string>();
  const lesson = makeLesson(["postponed", "warehouse", "deploy", "latency", "pipeline"]);

  const result = acceptNewLesson(lesson, roots, rejected);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.problem, /postponed/);
  assert.equal(result.fallback?.words[0].term, "postponed");
  assert.deepEqual([...rejected], ["postponed"]);
});

test("acceptNewLesson: lời nhắc gom mọi từ trùng qua các lần gọi", () => {
  const roots = buildLearnedRoots(["postpone", "deadline"]);
  const rejected = new Set<string>();
  acceptNewLesson(makeLesson(["postpone", "warehouse", "deploy", "latency", "pipeline"]), roots, rejected);

  const second = acceptNewLesson(makeLesson(["deadlines", "warehouse", "deploy", "latency", "pipeline"]), roots, rejected);
  assert.equal(second.ok, false);
  if (second.ok) return;
  assert.match(second.problem, /postpone/);
  assert.match(second.problem, /deadlines/);
});

test("acceptNewLesson: bài sai cấu trúc thì từ chối và không có dự phòng", () => {
  const result = acceptNewLesson({ title: "x", words: [] }, buildLearnedRoots([]), new Set());
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.fallback, undefined);
});
