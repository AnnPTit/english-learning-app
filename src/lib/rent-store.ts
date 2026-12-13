import { prisma } from "@/lib/prisma";
import {
  checkReading,
  DEFAULT_BILLING_DAY,
  DEFAULT_ELECTRIC_PRICE,
  DEFAULT_FIXED_COSTS,
  type FixedCost,
  type Reading,
} from "@/lib/rent";

/**
 * Nơi duy nhất chạm database cho phần tiền trọ. Mọi phép tính nằm trong
 * `rent.ts`, ở đây chỉ đọc và ghi.
 */

export type RentData = {
  electricPrice: number;
  billingDay: number;
  fixedCosts: FixedCost[];
  /** Chỉ số công tơ, cũ nhất trước. */
  readings: Reading[];
};

export async function getRentData(userId: string): Promise<RentData> {
  const [setting, costs, readings] = await Promise.all([
    prisma.rentSetting.findUnique({ where: { userId } }),
    prisma.rentCost.findMany({ where: { userId }, orderBy: { sortOrder: "asc" } }),
    prisma.electricReading.findMany({
      where: { userId },
      orderBy: { date: "asc" },
      select: { date: true, reading: true },
    }),
  ]);

  return {
    electricPrice: setting?.electricPrice ?? DEFAULT_ELECTRIC_PRICE,
    billingDay: setting?.billingDay ?? DEFAULT_BILLING_DAY,
    // Chưa lưu lần nào thì gợi ý sẵn các khoản thường gặp với số tiền 0. Đã lưu
    // rồi thì tôn trọng danh sách người dùng đặt, kể cả khi nó rỗng.
    fixedCosts: setting ? costs.map((cost) => ({ name: cost.name, amount: cost.amount })) : DEFAULT_FIXED_COSTS,
    readings,
  };
}

/** Lưu giá điện, ngày chốt số và thay toàn bộ danh sách chi phí cố định. */
export async function saveRentSettings(
  userId: string,
  settings: { electricPrice: number; billingDay: number; fixedCosts: FixedCost[] },
): Promise<void> {
  await prisma.$transaction([
    prisma.rentSetting.upsert({
      where: { userId },
      create: { userId, electricPrice: settings.electricPrice, billingDay: settings.billingDay },
      update: { electricPrice: settings.electricPrice, billingDay: settings.billingDay },
    }),
    prisma.rentCost.deleteMany({ where: { userId } }),
    prisma.rentCost.createMany({
      data: settings.fixedCosts.map((cost, index) => ({
        userId,
        name: cost.name,
        amount: cost.amount,
        sortOrder: index,
      })),
    }),
  ]);
}

/**
 * Ghi chỉ số công tơ của một ngày, ghi đè nếu ngày đó đã có.
 *
 * Kiểm tra lại với chỉ số các ngày xung quanh ngay trước khi ghi, để hai lần
 * bấm từ hai máy không tạo ra chuỗi chỉ số đi lùi.
 */
export async function saveReading(userId: string, date: string, value: number): Promise<string | null> {
  const readings = await prisma.electricReading.findMany({
    where: { userId },
    orderBy: { date: "asc" },
    select: { date: true, reading: true },
  });
  const error = checkReading(readings, date, value);
  if (error) return error;

  await prisma.electricReading.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, reading: value },
    update: { reading: value },
  });
  return null;
}

export async function deleteReading(userId: string, date: string): Promise<void> {
  await prisma.electricReading.deleteMany({ where: { userId, date } });
}
