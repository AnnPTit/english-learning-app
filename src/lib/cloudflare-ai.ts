/**
 * Gọi Cloudflare Workers AI và nhận về một JSON object.
 *
 * Vài lựa chọn ảnh hưởng trực tiếp tới thời gian phản hồi:
 * - Model Gemma 4 bật chế độ suy luận (thinking) theo mặc định, sinh thêm rất
 *   nhiều token ẩn trước khi trả lời. Các tác vụ ở đây đều có cấu trúc rõ ràng
 *   và được kiểm tra lại bằng code, nên tắt đi qua `enable_thinking: false`.
 * - Mỗi yêu cầu được gọi tối đa hai lần. Lỗi nhỏ do code tự sửa được (xem
 *   tham số `accept`), chỉ khi dữ liệu thật sự hỏng mới gọi lại model.
 *
 * Phản hồi của model không đi ra ngoài trang, kể cả dạng câu lệnh cURL để gỡ
 * lỗi, vì URL gọi Cloudflare có kèm account ID và prompt đầy đủ.
 */

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const REQUEST_TIMEOUT_MS = 120_000;
const MAX_ATTEMPTS = 2;

const SYSTEM_PROMPT =
  "You are an English teacher. Reply with exactly one valid JSON object and nothing else: no markdown fences, comments or prose.";

export type AcceptResult<T> =
  | { ok: true; value: T }
  /** `fallback` là dữ liệu dùng tạm được nếu đến cuối vẫn chưa có bản đạt. */
  | { ok: false; problem: string; fallback?: T };

export type AskJsonOptions<T> = {
  prompt: string;
  /** Giới hạn trên cho số token trả về, để chặn phản hồi chạy lan man. */
  maxTokens: number;
  temperature: number;
  /** Chuẩn hoá dữ liệu model trả về, rồi cho biết có dùng được hay không. */
  accept: (data: unknown) => AcceptResult<T>;
};

type ModelReply = { text: string; truncated: boolean };

function readCredentials() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim().replace(/^Bearer\s+/i, "");
  if (!account || !token) {
    throw new Error("Chưa cấu hình CLOUDFLARE_ACCOUNT_ID và CLOUDFLARE_API_TOKEN ở server.");
  }
  return { account, token };
}

async function callModel(prompt: string, maxTokens: number, temperature: number): Promise<ModelReply> {
  const { account, token } = readCredentials();
  const url = `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`;
  const requestBody = {
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    max_completion_tokens: maxTokens,
    temperature,
    chat_template_kwargs: { enable_thinking: false },
  };
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Cloudflare AI request failed:", error);
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Cloudflare AI phản hồi quá chậm (quá 2 phút). Thử lại sau hoặc kiểm tra trạng thái dịch vụ.");
    }
    throw new Error("Không kết nối được Cloudflare AI. Kiểm tra mạng và thử lại.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = Array.isArray(payload?.errors)
      ? payload.errors
          .map((item: { message?: string }) => item.message)
          .filter(Boolean)
          .join("; ")
      : "";
    throw new Error(
      `Cloudflare AI trả lỗi ${response.status}${detail ? `: ${detail}` : ""}. Kiểm tra token, quyền Workers AI và Account ID.`,
    );
  }

  const choice = payload?.result?.choices?.[0];
  const text = choice?.message?.content ?? payload?.result?.response ?? payload?.result?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Cloudflare AI không trả nội dung văn bản; kiểm tra model và định dạng phản hồi API.");
  }
  return { text, truncated: choice?.finish_reason === "length" };
}

/**
 * Lấy JSON object từ phản hồi của model. Chịu được việc model bọc trong khối
 * markdown, chèn thêm chữ trước hoặc sau, hay để thừa dấu phẩy cuối mảng.
 */
export function parseJson(text: string): unknown {
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  try {
    return JSON.parse(clean);
  } catch {
    // Thử tách JSON object ra khỏi phần chữ xung quanh ở bên dưới.
  }

  const start = clean.indexOf("{");
  if (start < 0) throw new Error("Không tìm thấy JSON object trong phản hồi.");
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < clean.length; i += 1) {
    const ch = clean[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) {
      return JSON.parse(clean.slice(start, i + 1).replace(/,\s*([}\]])/g, "$1"));
    }
  }
  throw new Error("JSON object bị thiếu dấu đóng.");
}

/**
 * Gửi prompt, nhận JSON và kiểm tra bằng `accept`. Nếu chưa đạt thì gọi lại
 * đúng một lần, kèm lý do cụ thể để model sửa, thay vì gửi lại cả khối JSON
 * hỏng làm prompt dài thêm.
 *
 * Bản dùng tạm được (`fallback`) gặp ở lần gọi nào cũng được giữ lại tới cuối.
 * Nếu không giữ thì một lần gọi lại hỏng hẳn sẽ xoá mất kết quả tuy chưa ưng ý
 * nhưng vẫn dùng được của lần trước, và người dùng nhận lỗi thay vì nhận bài.
 */
export async function askJson<T>(options: AskJsonOptions<T>): Promise<T> {
  let note = "";
  let problem = "";
  let spare: { value: T } | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const reply = await callModel(options.prompt + note, options.maxTokens, options.temperature);

    let data: unknown;
    try {
      data = parseJson(reply.text);
    } catch {
      problem = reply.truncated
        ? "phản hồi bị cắt cụt vì quá dài, hãy viết mỗi trường ngắn gọn hơn"
        : "phản hồi không phải JSON hợp lệ";
      note = `\n\nYour previous reply was rejected: ${problem}. Return the complete JSON object again.`;
      continue;
    }

    const result = options.accept(data);
    if (result.ok) return result.value;
    if (result.fallback) spare = { value: result.fallback };

    problem = result.problem;
    note = `\n\nYour previous reply was rejected: ${problem}. Return the complete corrected JSON object again.`;
  }

  if (spare) return spare.value;
  throw new Error(`AI trả dữ liệu không dùng được sau ${MAX_ATTEMPTS} lần thử: ${problem}.`);
}
