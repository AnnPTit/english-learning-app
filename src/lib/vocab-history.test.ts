import assert from "node:assert/strict";
import { test } from "node:test";
import { dayLabelVi, groupByDay } from "@/lib/vocab-history";

const TODAY = "2026-12-10";

test("dayLabelVi goi ten hom nay va hom qua", () => {
  assert.equal(dayLabelVi("2026-12-10", TODAY), "Hôm nay");
  assert.equal(dayLabelVi("2026-12-09", TODAY), "Hôm qua");
  assert.equal(dayLabelVi("2026-12-08", TODAY), "Thứ Ba, 08/12/2026");
});

test("dayLabelVi lui qua moc dau thang", () => {
  assert.equal(dayLabelVi("2026-11-30", "2026-12-01"), "Hôm qua");
});

test("groupByDay tinh ngay theo gio Viet Nam quanh moc nua dem", () => {
  // 16:30 UTC là 23:30 cùng ngày ở Việt Nam, 17:30 UTC là 00:30 ngày hôm sau.
  const groups = groupByDay(
    [
      { createdAt: "2026-12-09T17:30:00Z", id: "nua-dem-hom-sau" },
      { createdAt: "2026-12-09T16:30:00Z", id: "toi-hom-truoc" },
    ],
    TODAY,
  );

  assert.equal(groups.length, 2);
  assert.equal(groups[0].date, "2026-12-10");
  assert.equal(groups[0].label, "Hôm nay");
  assert.equal(groups[0].items[0].id, "nua-dem-hom-sau");
  assert.equal(groups[1].date, "2026-12-09");
  assert.equal(groups[1].label, "Hôm qua");
});

test("groupByDay gom nhieu buoi trong cung mot ngay", () => {
  const groups = groupByDay(
    [
      { createdAt: "2026-12-10T02:00:00Z", id: "a" },
      { createdAt: "2026-12-10T01:00:00Z", id: "b" },
      { createdAt: "2026-12-08T01:00:00Z", id: "c" },
    ],
    TODAY,
  );
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].items.map((x) => x.id), ["a", "b"]);
  assert.deepEqual(groups[1].items.map((x) => x.id), ["c"]);
});

test("groupByDay giu nguyen thu tu da truyen vao", () => {
  const groups = groupByDay(
    [
      { createdAt: "2026-12-08T01:00:00Z", id: "cu" },
      { createdAt: "2026-12-10T01:00:00Z", id: "moi" },
    ],
    TODAY,
  );
  assert.deepEqual(groups.map((g) => g.date), ["2026-12-08", "2026-12-10"]);
});

test("groupByDay voi danh sach rong tra ve mang rong", () => {
  assert.deepEqual(groupByDay([], TODAY), []);
});
