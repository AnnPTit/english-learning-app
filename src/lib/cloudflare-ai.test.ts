import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { askJson } from "@/lib/cloudflare-ai";

/**
 * Không gọi Cloudflare thật: thay `fetch` bằng hàm trả lần lượt các phản hồi
 * giả, và đếm số lần được gọi.
 */
const realFetch = globalThis.fetch;
const realEnv = { account: process.env.CLOUDFLARE_ACCOUNT_ID, token: process.env.CLOUDFLARE_API_TOKEN };
let calls = 0;

function fakeReplies(replies: object[]) {
  calls = 0;
  globalThis.fetch = (async () => {
    const body = replies[Math.min(calls, replies.length - 1)];
    calls += 1;
    return new Response(
      JSON.stringify({ result: { choices: [{ message: { content: JSON.stringify(body) }, finish_reason: "stop" }] } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }) as typeof fetch;
}

/** Chỉ nhận object có `good: true`; object khác dùng làm dự phòng. */
function accept(data: unknown) {
  const value = data as { good?: boolean; n?: number };
  return value.good ? { ok: true as const, value } : { ok: false as const, problem: "chưa đạt", fallback: value };
}

beforeEach(() => {
  process.env.CLOUDFLARE_ACCOUNT_ID = "test-account";
  process.env.CLOUDFLARE_API_TOKEN = "test-token";
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env.CLOUDFLARE_ACCOUNT_ID = realEnv.account;
  process.env.CLOUDFLARE_API_TOKEN = realEnv.token;
  if (realEnv.account === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID;
  if (realEnv.token === undefined) delete process.env.CLOUDFLARE_API_TOKEN;
});

test("askJson: mặc định gọi tối đa hai lần rồi dùng bản dự phòng", async () => {
  fakeReplies([{ n: 1 }, { n: 2 }, { good: true, n: 3 }]);
  const value = await askJson({ prompt: "p", maxTokens: 10, temperature: 0, accept });
  assert.equal(calls, 2);
  assert.deepEqual(value, { n: 2 });
});

test("askJson: maxAttempts cho phép gọi thêm lần nữa", async () => {
  fakeReplies([{ n: 1 }, { n: 2 }, { good: true, n: 3 }]);
  const value = await askJson({ prompt: "p", maxTokens: 10, temperature: 0, accept, maxAttempts: 3 });
  assert.equal(calls, 3);
  assert.deepEqual(value, { good: true, n: 3 });
});

test("askJson: đạt ngay thì không gọi lại", async () => {
  fakeReplies([{ good: true, n: 1 }]);
  await askJson({ prompt: "p", maxTokens: 10, temperature: 0, accept, maxAttempts: 3 });
  assert.equal(calls, 1);
});
