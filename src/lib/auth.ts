/**
 * Phiên đăng nhập dưới dạng cookie có chữ ký.
 *
 * Không dùng thư viện ngoài và không lưu phiên trong database: nội dung phiên
 * chỉ là id người dùng cùng thời điểm hết hạn, kèm một chữ ký HMAC để máy chủ
 * biết chuỗi đó do chính mình phát ra. Toàn bộ file dùng Web Crypto thay vì
 * module crypto của Node, nhờ vậy cùng một đoạn mã chạy được cả trong file
 * proxy (môi trường Edge) lẫn trong Server Action.
 *
 * File này cố tình không import Prisma. Proxy nạp nó ở mỗi request, nên kéo
 * theo cả client database vào đây sẽ làm proxy không chạy được.
 */

export const AUTH_COOKIE = "hoc_tieng_anh_session";

/**
 * Route handler xoá cookie phiên rồi đưa về /login.
 *
 * Dùng khi cookie có chữ ký hợp lệ nhưng người dùng trong đó đã bị xoá khỏi
 * database. Proxy chỉ kiểm tra chữ ký nên vẫn coi request là đã đăng nhập và
 * đẩy /login về /, còn trang thì không tìm thấy người dùng và đẩy / về /login,
 * thành vòng lặp chuyển hướng. Server Component không xoá được cookie, nên
 * việc xoá phải đi qua route handler này.
 */
export const CLEAR_SESSION_PATH = "/api/session/clear";

/** Phiên sống 30 ngày, đủ để không phải đăng nhập lại mỗi lần mở PWA. */
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const encoder = new TextEncoder();

function readSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "Thiếu biến môi trường AUTH_SECRET, hoặc chuỗi ngắn hơn 32 ký tự. " +
        'Sinh một chuỗi mới bằng: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"',
    );
  }
  return secret;
}

async function signingKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(readSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

function toBase64Url(bytes: ArrayBuffer): string {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(payload: string): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await signingKey(), encoder.encode(payload));
  return toBase64Url(signature);
}

/**
 * So sánh hai chữ ký trong thời gian không phụ thuộc vào vị trí ký tự khác
 * nhau đầu tiên, để người gọi không thể dò dần từng ký tự của chữ ký đúng.
 */
function equalsInConstantTime(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

/** Tạo chuỗi phiên cho một người dùng, dạng "userId.hạn.chữ ký". */
export async function createSessionToken(userId: string): Promise<string> {
  const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = `${userId}.${expiresAt}`;
  return `${payload}.${await sign(payload)}`;
}

/** Trả về id người dùng nếu chuỗi phiên hợp lệ và còn hạn, ngược lại trả null. */
export async function verifySessionToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [userId, expiresAtRaw, signature] = parts;
  if (!userId || !expiresAtRaw || !signature) return null;

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;

  const expected = await sign(`${userId}.${expiresAtRaw}`);
  return equalsInConstantTime(signature, expected) ? userId : null;
}

/**
 * Quyết định của route xoá phiên: có xoá cookie không và chuyển về đâu.
 *
 * Chỉ xoá khi phiên không còn dùng được, tức là chuỗi phiên sai, hết hạn, hoặc
 * người dùng trong đó không còn tồn tại. Phiên còn tốt thì giữ nguyên và đưa
 * về trang chủ, để một đường link lạ trỏ tới route này không đăng xuất được
 * người đang dùng bình thường.
 *
 * Việc tra người dùng được truyền vào dưới dạng hàm, vì file này không được
 * import Prisma (xem ghi chú đầu file).
 */
export async function resolveStaleSession(
  token: string | undefined,
  userExists: (userId: string) => Promise<boolean>,
): Promise<{ clearCookie: boolean; location: "/" | "/login" }> {
  const userId = await verifySessionToken(token);
  if (userId && (await userExists(userId))) {
    return { clearCookie: false, location: "/" };
  }
  return { clearCookie: true, location: "/login" };
}
