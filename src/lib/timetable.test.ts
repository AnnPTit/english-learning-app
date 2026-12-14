import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareActivities,
  formatTimeRange,
  isStartReminder,
  nextRemindAt,
  parseTime,
  planCopy,
  startInstant,
  summarizeWeek,
  validateActivity,
  weekDates,
  weekStartOf,
  weekdayIndex,
  type ActivityInput,
} from "@/lib/timetable";

test("weekStartOf luon tra ve thu Hai, ke ca khi la Chu nhat", () => {
  // 13/12/2026 là Chủ nhật, 14/12/2026 là thứ Hai.
  assert.equal(weekdayIndex("2026-12-13"), 6);
  assert.equal(weekdayIndex("2026-12-14"), 0);
  assert.equal(weekStartOf("2026-12-13"), "2026-12-07");
  assert.equal(weekStartOf("2026-12-14"), "2026-12-14");
  assert.equal(weekStartOf("2026-12-20"), "2026-12-14");
  // Tuần vắt qua năm mới.
  assert.equal(weekStartOf("2027-01-01"), "2026-12-28");
  assert.deepEqual(weekDates("2026-12-28").slice(-2), ["2027-01-02", "2027-01-03"]);
});

test("parseTime chuan hoa nhieu kieu go va phan biet trong voi sai", () => {
  assert.equal(parseTime("7:05"), "07:05");
  assert.equal(parseTime("19:30"), "19:30");
  assert.equal(parseTime("7h"), "07:00");
  assert.equal(parseTime("7h15"), "07:15");
  assert.equal(parseTime(" 21 "), "21:00");
  assert.equal(parseTime(""), null);
  assert.equal(parseTime("24:00"), undefined);
  assert.equal(parseTime("7:60"), undefined);
  assert.equal(parseTime("sáng"), undefined);
});

const base: ActivityInput = {
  title: "  Học   từ vựng ",
  dates: ["2026-12-15", "2026-12-15", "2026-12-17"],
  startTime: "20:00",
  endTime: "21:00",
  note: "",
  remind: true,
};

test("validateActivity chuan hoa ten, bo ngay trung va ghi chu rong", () => {
  const result = validateActivity(base);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.title, "Học từ vựng");
  assert.deepEqual(result.value.dates, ["2026-12-15", "2026-12-17"]);
  assert.equal(result.value.note, null);
  assert.equal(result.value.endTime, "21:00");
});

test("validateActivity chan cac truong hop sai", () => {
  const error = (patch: Partial<ActivityInput>) => {
    const result = validateActivity({ ...base, ...patch });
    return result.ok ? null : result.error;
  };
  assert.match(error({ title: "   " }) ?? "", /tên hoạt động/);
  assert.match(error({ dates: [] }) ?? "", /ít nhất một ngày/);
  assert.match(error({ dates: ["2026-12-15", "2026-12-21"] }) ?? "", /cùng một tuần/);
  assert.match(error({ dates: ["2026-02-30"] }) ?? "", /không hợp lệ/);
  assert.match(error({ endTime: "19:00" }) ?? "", /sau giờ bắt đầu/);
  assert.match(error({ startTime: "", endTime: "21:00" }) ?? "", /giờ bắt đầu trước/);
  assert.match(error({ startTime: "", endTime: "", remind: true }) ?? "", /cần có giờ bắt đầu/);
  assert.match(error({ note: "x".repeat(201) }) ?? "", /Ghi chú/);
  assert.equal(error({ startTime: "", endTime: "", remind: false }), null);
});

test("compareActivities xep viec co gio truoc, cung gio thi theo thu tu them", () => {
  const items = [
    { id: "a", startTime: null, sortOrder: 1 },
    { id: "b", startTime: "20:00", sortOrder: 3 },
    { id: "c", startTime: "07:00", sortOrder: 5 },
    { id: "d", startTime: "20:00", sortOrder: 2 },
    { id: "e", startTime: null, sortOrder: 0 },
  ];
  assert.deepEqual(items.sort(compareActivities).map((i) => i.id), ["c", "d", "b", "e", "a"]);
});

test("formatTimeRange", () => {
  assert.equal(formatTimeRange("19:00", "20:30"), "19:00 đến 20:30");
  assert.equal(formatTimeRange("19:00", null), "Từ 19:00");
  assert.equal(formatTimeRange(null, null), "");
});

test("startInstant tinh theo gio Viet Nam", () => {
  assert.equal(startInstant("2026-12-15", "07:30").toISOString(), "2026-12-15T00:30:00.000Z");
  assert.equal(startInstant("2026-12-15", "05:00").toISOString(), "2026-12-14T22:00:00.000Z");
});

test("nextRemindAt chi xoa loi nhac luc bat dau, giu loi nhac dat rieng", () => {
  const atStart = startInstant("2026-12-15", "20:00");
  const custom = new Date("2026-12-15T05:00:00Z");
  assert.equal(isStartReminder(atStart, "2026-12-15", "20:00"), true);
  assert.equal(isStartReminder(custom, "2026-12-15", "20:00"), false);

  const moved = nextRemindAt({
    remind: true,
    date: "2026-12-16",
    startTime: "21:00",
    current: atStart,
    previousDate: "2026-12-15",
    previousStartTime: "20:00",
  });
  assert.equal(moved?.toISOString(), startInstant("2026-12-16", "21:00").toISOString());

  const off = (current: Date | null) =>
    nextRemindAt({
      remind: false,
      date: "2026-12-15",
      startTime: "20:00",
      current,
      previousDate: "2026-12-15",
      previousStartTime: "20:00",
    });
  assert.equal(off(atStart), null);
  assert.equal(off(custom), custom);
  assert.equal(off(null), null);
});

test("planCopy doi sang tuan sau va bo qua hoat dong da co", () => {
  const previous = [
    { title: "Học từ vựng", date: "2026-12-08", startTime: "20:00", endTime: null, note: null },
    { title: "Luyện nói", date: "2026-12-09", startTime: null, endTime: null, note: "4 phút" },
  ];
  const target = [{ title: "học TỪ vựng", date: "2026-12-15", startTime: "20:00", endTime: null, note: null }];
  const copies = planCopy(previous, target);
  assert.deepEqual(copies, [{ title: "Luyện nói", date: "2026-12-16", startTime: null, endTime: null, note: "4 phút" }]);
  // Chép lần nữa sau khi đã chép thì không còn gì để tạo.
  assert.deepEqual(planCopy(previous, [...target, ...copies]), []);
});

test("summarizeWeek dem theo ngay va bo qua viec da bo qua", () => {
  const summary = summarizeWeek("2026-12-14", [
    { date: "2026-12-14", completed: true, skipped: false },
    { date: "2026-12-14", completed: false, skipped: false },
    { date: "2026-12-15", completed: false, skipped: true },
    { date: "2026-12-21", completed: true, skipped: false },
  ]);
  assert.equal(summary.total, 2);
  assert.equal(summary.done, 1);
  assert.deepEqual(summary.days[0], { date: "2026-12-14", total: 2, done: 1 });
  assert.deepEqual(summary.days[1], { date: "2026-12-15", total: 0, done: 0 });
});
