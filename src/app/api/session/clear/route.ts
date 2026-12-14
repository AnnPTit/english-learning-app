import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, resolveStaleSession } from "@/lib/auth";

/**
 * Xoá cookie phiên đã mồ côi rồi đưa về /login.
 *
 * `getCurrentUser` chuyển hướng tới đây khi cookie có chữ ký hợp lệ nhưng
 * người dùng không còn trong database. Xem `CLEAR_SESSION_PATH` trong
 * `src/lib/auth.ts` để biết vì sao không xoá ngay trong trang được.
 */
export async function GET(request: NextRequest) {
  const { clearCookie, location } = await resolveStaleSession(
    request.cookies.get(AUTH_COOKIE)?.value,
    async (userId) =>
      (await prisma.user.findUnique({ where: { id: userId }, select: { id: true } })) !== null,
  );

  const response = NextResponse.redirect(new URL(location, request.url));
  if (clearCookie) response.cookies.delete(AUTH_COOKIE);
  return response;
}
