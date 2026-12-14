import assert from "node:assert/strict";
import { test } from "node:test";
import { createSessionToken, resolveStaleSession, verifySessionToken } from "@/lib/auth";

// Khoá giả chỉ dùng trong test. auth.ts chỉ đọc khoá lúc ký, nên đặt ở đây là kịp.
process.env.AUTH_SECRET = "khoa-gia-cho-test-it-nhat-ba-muoi-hai-ky-tu-0123456789";

const existsNever = async () => false;
const existsAlways = async () => true;

test("verifySessionToken tra ve id nguoi dung voi chuoi phien vua tao", async () => {
  const token = await createSessionToken("user-1");
  assert.equal(await verifySessionToken(token), "user-1");
});

test("verifySessionToken tu choi chuoi phien bi sua id", async () => {
  const [, expiresAt, signature] = (await createSessionToken("user-1")).split(".");
  assert.equal(await verifySessionToken(`user-2.${expiresAt}.${signature}`), null);
});

test("resolveStaleSession xoa cookie khi nguoi dung trong phien da bi xoa", async () => {
  const token = await createSessionToken("user-da-xoa");
  const seen: string[] = [];
  const result = await resolveStaleSession(token, async (userId) => {
    seen.push(userId);
    return false;
  });
  assert.deepEqual(result, { clearCookie: true, location: "/login" });
  assert.deepEqual(seen, ["user-da-xoa"]);
});

test("resolveStaleSession giu nguyen phien con tot va dua ve trang chu", async () => {
  const token = await createSessionToken("user-1");
  assert.deepEqual(await resolveStaleSession(token, existsAlways), {
    clearCookie: false,
    location: "/",
  });
});

test("resolveStaleSession xoa cookie hong ma khong tra database", async () => {
  let lookups = 0;
  const countLookups = async () => {
    lookups += 1;
    return true;
  };
  assert.deepEqual(await resolveStaleSession("chuoi.khong.hop-le", countLookups), {
    clearCookie: true,
    location: "/login",
  });
  assert.deepEqual(await resolveStaleSession(undefined, countLookups), {
    clearCookie: true,
    location: "/login",
  });
  assert.equal(lookups, 0);
  assert.deepEqual(await resolveStaleSession(undefined, existsNever), {
    clearCookie: true,
    location: "/login",
  });
});
