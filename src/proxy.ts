import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, CLEAR_SESSION_PATH, verifySessionToken } from "@/lib/auth";

/**
 * Chặn mọi đường dẫn với khách chưa đăng nhập, trừ các mục dưới đây.
 *
 * Đây là file "proxy" của Next.js 16, tên gọi mới của middleware. Đặt ở đây
 * thay vì kiểm tra trong từng page, để một trang mới thêm sau này mặc định đã
 * được bảo vệ mà không cần nhớ thêm gì.
 *
 * - /login là nơi đăng nhập, dĩ nhiên phải mở.
 * - /api/health là endpoint healthcheck của Docker, gọi từ bên trong container
 *   và không mang cookie. Chặn nó thì container luôn bị coi là hỏng.
 * - /api/notify đã có lớp bảo vệ riêng bằng header x-notify-secret, và cron
 *   bên trong container gọi nó cũng không mang cookie.
 * - /manifest.webmanifest cùng /serwist là phần PWA, trình duyệt tải trước khi
 *   người dùng kịp đăng nhập.
 * - CLEAR_SESSION_PATH xoá cookie phiên đã mồ côi. Nó tự kiểm tra phiên, chỉ
 *   xoá khi người dùng không còn tồn tại, và phải luôn tới được kể cả khi
 *   cookie đã hỏng hay hết hạn.
 */
const PUBLIC_PREFIXES = [
  "/login",
  CLEAR_SESSION_PATH,
  "/api/health",
  "/api/notify",
  "/manifest.webmanifest",
  "/serwist",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = Boolean(
    await verifySessionToken(request.cookies.get(AUTH_COOKIE)?.value),
  );

  if (signedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!signedIn && !isPublic(pathname)) {
    const loginUrl = new URL("/login", request.url);
    // Nhớ chỗ người dùng định vào để đăng nhập xong quay lại đúng đó.
    if (pathname !== "/") loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Bỏ qua tài nguyên tĩnh: chúng không chứa dữ liệu cá nhân, và chạy proxy
  // cho từng file ảnh chỉ làm chậm thêm.
  matcher: [
    "/((?!_next/static|_next/image|icons/|favicon.ico|apple-touch-icon.png|sw.js).*)",
  ],
};
