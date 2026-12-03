import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Người dùng của phiên hiện tại, hoặc null nếu chưa đăng nhập.
 *
 * `cache()` để layout và page trong cùng một request chỉ đọc cookie và truy vấn
 * database một lần.
 */
export const getSessionUser = cache(async () => {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  const userId = await verifySessionToken(token);
  if (!userId) return null;

  // Chữ ký hợp lệ vẫn có thể trỏ tới người dùng đã bị xoá, nên luôn đọc lại DB.
  return prisma.user.findUnique({ where: { id: userId } });
});

/**
 * Người dùng của phiên hiện tại, bắt buộc phải có.
 *
 * File proxy đã chặn khách chưa đăng nhập từ trước, nên nhánh redirect ở đây
 * chủ yếu là lưới an toàn cho Server Action và cho những đường đi mà proxy
 * không phủ tới.
 */
export async function getCurrentUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
