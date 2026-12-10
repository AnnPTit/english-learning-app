import assert from "node:assert/strict";
import { test } from "node:test";
import { draftKey, isBlankDraft, parseDraft } from "@/lib/vocab-draft";
import { readAnswers } from "@/lib/vocab-grading";

test("draftKey gan nhap voi dung mot buoi hoc", () => {
  assert.equal(draftKey("abc"), "vocab-draft-v1-abc");
  assert.notEqual(draftKey("abc"), draftKey("xyz"));
});

test("parseDraft doc lai bai lam da luu", () => {
  const answers = readAnswers({
    multipleChoice: [0, 1, -1, -1, -1],
    fillBlanks: ["invoice", "", "", "", ""],
    writing: ["Mot cau.", "", "", "", ""],
  });
  const parsed = parseDraft(JSON.stringify(answers));
  assert.deepEqual(parsed, answers);
});

test("parseDraft bu du nam cau khi nhap cu thieu phan tu", () => {
  const parsed = parseDraft(JSON.stringify({ multipleChoice: [2], fillBlanks: ["a"] }));
  assert.equal(parsed?.multipleChoice.length, 5);
  assert.equal(parsed?.multipleChoice[0], 2);
  assert.equal(parsed?.multipleChoice[4], -1);
  assert.equal(parsed?.writing.length, 5);
});

test("parseDraft tra null khi khong co nhap hay nhap hong", () => {
  assert.equal(parseDraft(null), null);
  assert.equal(parseDraft(""), null);
  assert.equal(parseDraft("{khong phai json"), null);
  assert.equal(parseDraft("12"), null);
});

test("isBlankDraft phan biet bai trang voi bai da lam", () => {
  assert.equal(isBlankDraft(readAnswers({})), true);
  assert.equal(isBlankDraft(readAnswers({ fillBlanks: ["   "] })), true);
  assert.equal(isBlankDraft(readAnswers({ fillBlanks: ["invoice"] })), false);
  assert.equal(isBlankDraft(readAnswers({ multipleChoice: [0] })), false);
});
