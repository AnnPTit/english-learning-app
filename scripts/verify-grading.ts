/**
 * Kiểm tra phần chấm bài và phần chuẩn hoá dữ liệu model trả về.
 *
 * Chạy bằng `npm run verify:grading`. Không gọi mạng và không chạm database,
 * nên chạy được cả trên máy chưa có khoá Cloudflare.
 */

import { acceptAiGrading, buildGrade, normalizeAnswer, planGrading, readAnswers } from "@/lib/vocab-grading";
import { checkLesson, normalizeLesson, validLesson, type VocabLesson } from "@/lib/vocab-types";
import { parseAiJson } from "@/lib/vocab-json";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail = ""): void {
  if (condition) {
    passed += 1;
    console.log(`  dat   ${name}`);
  } else {
    failed += 1;
    console.log(`  HONG  ${name}${detail ? ` (${detail})` : ""}`);
  }
}

function makeWord(term: string) {
  return {
    term,
    partOfSpeech: "noun",
    ipa: "/x/",
    meaningVi: `nghia cua ${term}`,
    synonyms: ["dong nghia"],
    context: "ngu canh",
    exampleEn: `This is ${term}.`,
    exampleVi: "Day la vi du.",
  };
}

const TERMS = ["invoice", "warehouse", "deploy", "latency", "pipeline"];

const lesson: VocabLesson = {
  title: "Bai hoc kiem tra",
  words: TERMS.map(makeWord),
  multipleChoice: [0, 1, 2, 3, 0].map((answer, i) => ({
    question: `Cau ${i}`,
    options: ["mot", "hai", "ba", "bon"],
    answer,
    explanation: `Giai thich ${i}`,
  })),
  fillBlanks: TERMS.map((term) => ({ sentence: "We need ___ today.", answer: term })),
  writingPrompts: TERMS.map((term) => `Dat cau voi ${term}.`),
};

console.log("\nChuan hoa bai hoc model tra ve");
{
  const messy = {
    title: "  Bai hoc  ",
    words: TERMS.map(makeWord),
    multipleChoice: [
      { question: "Q0", options: ["A. mot", "B. hai", "C. ba", "D. bon"], answer: "C", explanation: "E0" },
      { question: "Q1", options: ["mot", "hai", "ba", "bon"], answer: "1", explanation: "E1" },
      { question: "Q2", options: ["mot", "hai", "ba", "bon"], answer: 2, explanation: "E2" },
      { question: "Q3", options: ["mot", "hai", "ba", "bon", "nam"], answer: 3, explanation: "E3" },
      { question: "Q4", options: ["mot", "hai", "ba", "bon"], answer: "mot", explanation: "E4" },
    ],
    fillBlanks: [
      { sentence: "We need _____ today.", answer: "invoice" },
      { sentence: "The warehouse is full.", answer: "warehouse" },
      ...TERMS.slice(2).map((term) => ({ sentence: "We need ___ today.", answer: term })),
    ],
    writingPrompts: TERMS.map((term) => ({ prompt: `Dat cau voi ${term}.` })),
  };
  const fixed = normalizeLesson(messy) as VocabLesson;
  check("dap an dang \"C\" thanh chi so 2", fixed.multipleChoice[0].answer === 2);
  check("dap an dang \"1\" thanh chi so 1", fixed.multipleChoice[1].answer === 1);
  check("dap an doc theo noi dung lua chon", fixed.multipleChoice[4].answer === 0);
  check("bo tien to \"A. \" trong lua chon", fixed.multipleChoice[0].options[0] === "mot");
  check("cat bot lua chon thua con 4", fixed.multipleChoice[3].options.length === 4);
  check("gop \"_____\" thanh \"___\"", fixed.fillBlanks[0].sentence === "We need ___ today.");
  check("duc lo khi model quen dat ___", fixed.fillBlanks[1].sentence.includes("___"));
  check("de dat cau dang object van doc duoc", fixed.writingPrompts[0] === "Dat cau voi invoice.");
  const verdict = checkLesson(fixed);
  check("bai hoc sau chuan hoa la hop le", validLesson(fixed), verdict.ok ? "" : verdict.errors.join("; "));
}

console.log("\nBoc JSON khoi phan hoi lan chu");
{
  check("bo khoi ```json", (parseAiJson('```json\n{"a":1}\n```') as { a: number }).a === 1);
  check("bo chu truoc va sau", (parseAiJson('Day la ket qua: {"a":2} Cam on!') as { a: number }).a === 2);
  check("bo dau phay thua", (parseAiJson('Ket qua: {"a":[1,2,],}') as { a: number[] }).a.length === 2);
}

console.log("\nDoc bai lam");
{
  const answers = readAnswers({ multipleChoice: [0, 1], fillBlanks: ["  Invoice  "], writing: null });
  check("thieu phan tu thi coi nhu bo trong", answers.fillBlanks.length === 5 && answers.fillBlanks[4] === "");
  check("cau trac nghiem chua chon la -1", answers.multipleChoice[4] === -1);
  check("cat khoang trang hai dau", answers.fillBlanks[0] === "Invoice");
  check("chuan hoa bo hoa thuong va dau cau", normalizeAnswer(' "Invoice." ') === "invoice");
}

console.log("\nChia viec chan: code cham phan chac chan, AI cham phan con lai");
{
  const answers = readAnswers({
    multipleChoice: [0, 1, 2, 3, 3],
    fillBlanks: ["Invoice.", "", "deployed", "latency", "pipeline"],
    writing: ["My sentence.", "", "", "", ""],
  });
  const plan = planGrading(lesson, answers);
  check("Part 1 cau dung duoc cham bang code", plan.multipleChoice[0].correct);
  check("Part 1 cau sai nhan duoc dap an dung", !plan.multipleChoice[4].correct && plan.multipleChoice[4].feedback.includes("mot"));
  check("Part 2 khop sau chuan hoa la dung luon", plan.fillBlanks[0]?.correct === true);
  check("Part 2 bo trong la sai luon", plan.fillBlanks[1]?.correct === false);
  check("Part 2 lech dap an moi gui AI", plan.task.fillBlanks.map((x) => x.id).join(",") === "2");
  check("Part 3 bo trong duoc 0 diem ngay", plan.writing[1]?.score === 0);
  check("Part 3 co bai moi gui AI", plan.task.writing.map((x) => x.id).join(",") === "0");
}

console.log("\nGhep ket qua AI tra ve");
{
  const answers = readAnswers({
    multipleChoice: [0, 1, 2, 3, 0],
    fillBlanks: ["invoices", "warehouse", "deployment", "latency", "pipeline"],
    writing: ["", "", "", "", ""],
  });
  const plan = planGrading(lesson, answers);
  const ids = plan.task.fillBlanks.map((x) => x.id);
  check("gui AI dung hai cau lech dap an", ids.join(",") === "0,2");

  const missingOne = acceptAiGrading(
    { fillBlanks: [{ id: 2, correct: true, feedback: "Bien the hop le" }], writing: [], summary: "Tam on." },
    plan.task,
  );
  check(
    "model bo quen mot id thi bao thieu, khong ghep lech",
    !missingOne.ok && missingOne.problem.includes("id 0"),
    missingOne.ok ? "da nhan ket qua lech" : missingOne.problem,
  );

  const noIds = acceptAiGrading(
    {
      fillBlanks: [
        { correct: false, feedback: "Sai so nhieu" },
        { correct: true, feedback: "Chap nhan duoc" },
      ],
      writing: [],
      summary: "Tam on.",
    },
    plan.task,
  );
  check("model khong tra id nao thi ghep theo thu tu", noIds.ok && noIds.value.fillBlanks.get(2)?.correct === true);

  const full = acceptAiGrading(
    {
      fillBlanks: [
        { id: 0, correct: false, feedback: "Sai so nhieu" },
        { id: 2, correct: true, feedback: "Chap nhan duoc" },
      ],
      writing: [],
      summary: "Tam on.",
    },
    plan.task,
  );
  check("tra du id thi nhan", full.ok);
  if (full.ok) {
    const grade = buildGrade(plan, lesson, full.value);
    check("ket qua ve dung cau cua no", grade.fillBlanks[0].correct === false && grade.fillBlanks[2].correct === true);
    check("Part 2 cau khop san van giu nguyen", grade.fillBlanks[1].correct === true);
  }
}

console.log("\nCong diem");
{
  const perfect = readAnswers({
    multipleChoice: [0, 1, 2, 3, 0],
    fillBlanks: TERMS,
    writing: TERMS.map((t) => `A sentence with ${t}.`),
  });
  const plan = planGrading(lesson, perfect);
  const judged = acceptAiGrading(
    {
      fillBlanks: [],
      writing: plan.task.writing.map((x) => ({ id: x.id, score: 10, errors: [], suggested: "ok", feedback: "Tot" })),
      summary: "Rat tot.",
    },
    plan.task,
  );
  check("nhan ket qua cham toi da", judged.ok);
  if (judged.ok) {
    check("lam dung het duoc 100 diem", buildGrade(plan, lesson, judged.value).score === 100);
  }

  const blank = planGrading(lesson, readAnswers({}));
  check("bo trong het thi khong can goi AI", blank.task.fillBlanks.length === 0 && blank.task.writing.length === 0);
  check("bo trong het duoc 0 diem", buildGrade(blank, lesson, null).score === 0);
}

console.log(`\n${passed}/${passed + failed} phep thu dat.`);
if (failed > 0) process.exit(1);
