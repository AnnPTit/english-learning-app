import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildElectricStats,
  checkReading,
  cycleFor,
  dailyUsage,
  estimateCycle,
  parseMoney,
  parseReading,
  sanitizeBillingDay,
  type Reading,
} from "@/lib/rent";

test("parseMoney chap nhan dau cham va khoang trang, loai so vo ly", () => {
  assert.equal(parseMoney("3.500.000"), 3_500_000);
  assert.equal(parseMoney("3 500 000 đ"), 3_500_000);
  assert.equal(parseMoney(""), null);
  assert.equal(parseMoney("abc"), null);
  assert.equal(parseMoney("99999999999"), null);
});

test("parseReading chap nhan dau phay thap phan va lam tron 1 chu so", () => {
  assert.equal(parseReading("1234"), 1234);
  assert.equal(parseReading("1234,56"), 1234.6);
  assert.equal(parseReading(" 12.3 "), 12.3);
  assert.equal(parseReading("-5"), null);
  assert.equal(parseReading("12a"), null);
  assert.equal(parseReading(""), null);
});

test("sanitizeBillingDay chi nhan ngay 1 den 28", () => {
  assert.equal(sanitizeBillingDay(15), 15);
  assert.equal(sanitizeBillingDay("10"), 10);
  assert.equal(sanitizeBillingDay(31), 1);
  assert.equal(sanitizeBillingDay(0), 1);
});

test("cycleFor tinh ky theo ngay chot, ke ca qua nam moi", () => {
  assert.deepEqual(cycleFor("2026-12-13", 1), {
    start: "2026-12-01",
    end: "2026-12-31",
    nextStart: "2027-01-01",
    days: 31,
  });
  assert.deepEqual(cycleFor("2026-12-13", 15), {
    start: "2026-11-15",
    end: "2026-12-14",
    nextStart: "2026-12-15",
    days: 30,
  });
  assert.equal(cycleFor("2027-01-05", 10).start, "2026-12-10");
  assert.equal(cycleFor("2026-12-15", 15).start, "2026-12-15");
});

test("dailyUsage tinh hieu tung ngay va chia deu khi bo ngay", () => {
  const usage = dailyUsage([
    { date: "2026-12-03", reading: 110 },
    { date: "2026-12-01", reading: 100 },
    { date: "2026-12-02", reading: 104 },
  ]);
  assert.deepEqual(usage, [
    { date: "2026-12-02", kwh: 4, estimated: false },
    { date: "2026-12-03", kwh: 6, estimated: false },
  ]);

  const gap = dailyUsage([
    { date: "2026-12-01", reading: 100 },
    { date: "2026-12-04", reading: 109 },
  ]);
  assert.deepEqual(gap.map((day) => [day.date, day.kwh, day.estimated]), [
    ["2026-12-02", 3, true],
    ["2026-12-03", 3, true],
    ["2026-12-04", 3, true],
  ]);
});

test("dailyUsage coi chi so giam la khong dung dien", () => {
  const usage = dailyUsage([
    { date: "2026-12-01", reading: 500 },
    { date: "2026-12-02", reading: 20 },
  ]);
  assert.equal(usage[0].kwh, 0);
});

test("checkReading bat chi so nho hon ngay truoc hoac lon hon ngay sau", () => {
  const readings: Reading[] = [
    { date: "2026-12-01", reading: 100 },
    { date: "2026-12-05", reading: 130 },
  ];
  assert.equal(checkReading(readings, "2026-12-03", 120), null);
  assert.match(checkReading(readings, "2026-12-03", 90) ?? "", /từ 100 trở lên/);
  assert.match(checkReading(readings, "2026-12-03", 140) ?? "", /không được lớn hơn 130/);
  // Sua lai chinh ngay da ghi thi khong so voi chinh no.
  assert.equal(checkReading(readings, "2026-12-05", 125), null);
});

test("estimateCycle cong chi phi co dinh va du tinh tien dien ca ky", () => {
  const estimate = estimateCycle({
    readings: [
      { date: "2026-11-30", reading: 90 },
      { date: "2026-12-01", reading: 100 },
      { date: "2026-12-05", reading: 120 },
      { date: "2026-12-11", reading: 150 },
    ],
    today: "2026-12-11",
    billingDay: 1,
    electricPrice: 3_500,
    fixedCosts: [
      { name: "Tien phong", amount: 3_000_000 },
      { name: "Tien nuoc", amount: 100_000 },
    ],
  });

  // Ngay chot 01/12 la so dau ky, nen 10 kWh cua ngay 01/12 thuoc ky truoc.
  assert.equal(estimate.usedKwh, 50);
  assert.equal(estimate.measuredDays, 10);
  assert.equal(estimate.avgDailyKwh, 5);
  // Con 21 ngay den moc 01/01, moi ngay 5 kWh.
  assert.equal(estimate.projectedKwh, 155);
  assert.equal(estimate.todayKwh, 5);
  assert.equal(estimate.fixedTotal, 3_100_000);
  assert.equal(estimate.electricUsedCost, 175_000);
  assert.equal(estimate.electricProjectedCost, 542_500);
  assert.equal(estimate.totalSoFar, 3_275_000);
  assert.equal(estimate.totalProjected, 3_642_500);
});

test("estimateCycle khi chua co du lieu dien van cong chi phi co dinh", () => {
  const estimate = estimateCycle({
    readings: [{ date: "2026-12-10", reading: 100 }],
    today: "2026-12-11",
    billingDay: 1,
    electricPrice: 3_500,
    fixedCosts: [{ name: "Tien phong", amount: 2_000_000 }],
  });
  assert.equal(estimate.usedKwh, 0);
  assert.equal(estimate.avgDailyKwh, null);
  assert.equal(estimate.projectedKwh, null);
  assert.equal(estimate.todayKwh, null);
  assert.equal(estimate.totalSoFar, 2_000_000);
  assert.equal(estimate.totalProjected, null);
  assert.deepEqual(estimate.latest, { date: "2026-12-10", reading: 100 });
});

test("buildElectricStats gom theo ngay va theo ky", () => {
  const stats = buildElectricStats(
    [
      { date: "2026-11-20", reading: 0 },
      { date: "2026-11-25", reading: 20 },
      { date: "2026-12-01", reading: 50 },
      { date: "2026-12-02", reading: 58 },
      { date: "2026-12-03", reading: 61 },
    ],
    "2026-12-03",
    1,
    7,
    3,
  );

  assert.equal(stats.daily.length, 7);
  assert.equal(stats.daily[0].date, "2026-11-27");
  assert.deepEqual(stats.daily.at(-1), { date: "2026-12-03", kwh: 3, estimated: false });
  assert.equal(stats.daily.at(-2)?.kwh, 8);
  assert.deepEqual(stats.peakDay, { date: "2026-12-02", kwh: 8 });
  assert.equal(stats.readingCount, 5);

  assert.deepEqual(
    stats.cycles.map((cycle) => [cycle.start, cycle.kwh, cycle.current]),
    [
      ["2026-10-01", 0, false],
      ["2026-11-01", 50, false],
      ["2026-12-01", 11, true],
    ],
  );
});
