import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, CLEAR_SESSION_PATH, verifySessionToken } from "@/lib/auth";

/**
 * Đọc phiên của request hiện tại.
 *
 * `hasValidToken` cho biết cookie có chữ ký hợp lệ và còn hạn hay không, tách
 * riêng với `user` để phân biệt "chưa đăng nhập" với "phiên trỏ tới người dùng
 * đã bị xoá". `cache()` để layout và page trong cùng một request chỉ đọc
 * cookie và truy vấn database một lần.
 */
const readSession = cache(async () => {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  const userId = await verifySessionToken(token);
  if (!userId) return { hasValidToken: false, user: null };

  // Chữ ký hợp lệ vẫn có thể trỏ tới người dùng đã bị xoá, nên luôn đọc lại DB.
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return { hasValidToken: true, user };
});

/** Người dùng của phiên hiện tại, hoặc null nếu chưa đăng nhập. */
export async function getSessionUser() {
  return (await readSession()).user;
}

/**
 * Người dùng của phiên hiện tại, bắt buộc phải có.
 *
 * File proxy đã chặn khách chưa đăng nhập từ trước, nên nhánh redirect ở đây
 * chủ yếu là lưới an toàn cho Server Action và cho những đường đi mà proxy
 * không phủ tới.
 *
 * Riêng trường hợp cookie hợp lệ mà người dùng đã bị xoá thì không được chuyển
 * thẳng về /login: proxy vẫn thấy chữ ký đúng nên sẽ đẩy /login về /, thành
 * vòng lặp. Phải đi qua route xoá cookie trước.
 */
export async function getCurrentUser() {
  const { hasValidToken, user } = await readSession();
  if (!user) redirect(hasValidToken ? CLEAR_SESSION_PATH : "/login");
  return user;
}
