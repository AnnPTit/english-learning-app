"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, SESSION_MAX_AGE_SECONDS, createSessionToken } from "@/lib/auth";

export type LoginState = { error: string | null };

/**
 * Một hash bcrypt hợp lệ của chuỗi ngẫu nhiên, không khớp với mật khẩu nào.
 *
 * Khi email không tồn tại, vẫn đem mật khẩu nhập vào so với hash này để thời
 * gian trả lời của hai trường hợp là như nhau. Nếu không, người lạ có thể dựa
 * vào việc trả lời nhanh hay chậm để đoán email nào có trong hệ thống.
 */
const DUMMY_HASH = "$2a$10$vVCrE.wL8bEK1VSHI/6m1uLk2ScwW6gELB6y0XaaF4g4vKM3u4E1e";

/** Tối đa 8 lần thử sai cho mỗi email trong 15 phút. */
const MAX_ATTEMPTS = 8;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Bộ đếm số lần thử sai, giữ trong bộ nhớ tiến trình.
 *
 * Container khởi động lại là mất, và nhiều tiến trình thì mỗi tiến trình đếm
 * riêng. Chấp nhận được với một app dùng trong nhà: mục đích chỉ là làm chậm
 * việc dò mật khẩu tự động, không phải một lớp chống tấn công đầy đủ.
 */
const failedAttempts = new Map<string, { count: number; firstFailedAt: number }>();

function tooManyAttempts(email: string): boolean {
  const record = failedAttempts.get(email);
  if (!record) return false;

  if (Date.now() - record.firstFailedAt > ATTEMPT_WINDOW_MS) {
    failedAttempts.delete(email);
    return false;
  }
  return record.count >= MAX_ATTEMPTS;
}

function recordFailure(email: string): void {
  const record = failedAttempts.get(email);
  if (!record || Date.now() - record.firstFailedAt > ATTEMPT_WINDOW_MS) {
    failedAttempts.set(email, { count: 1, firstFailedAt: Date.now() });
    return;
  }
  record.count += 1;
}

/**
 * Chỉ nhận đường dẫn nội bộ bắt đầu bằng một dấu gạch chéo.
 *
 * Chuỗi "//evil.example" cũng là đường dẫn tuyệt đối với trình duyệt, nên phải
 * loại riêng, nếu không tham số next thành chỗ để chuyển hướng người dùng sang
 * trang khác.
 */
function safeRedirectTarget(raw: FormDataEntryValue | null): string {
  const value = typeof raw === "string" ? raw : "";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeRedirectTarget(formData.get("next"));

  if (!email || !password) {
    return { error: "Bạn nhập giúp cả email và mật khẩu nhé." };
  }

  if (tooManyAttempts(email)) {
    return { error: "Sai quá nhiều lần. Bạn chờ khoảng 15 phút rồi thử lại giúp." };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordMatches) {
    recordFailure(email);
    return { error: "Email hoặc mật khẩu chưa đúng." };
  }

  failedAttempts.delete(email);

  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE, await createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  redirect(next);
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
  redirect("/login");
}
