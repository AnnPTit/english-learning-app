/**
 * Bóc một JSON object ra khỏi phản hồi của AI.
 *
 * Model hay trả JSON kèm dấu rào Markdown, kèm một câu dẫn phía trước, hoặc
 * thừa dấu phẩy trước dấu đóng. Hàm này chịu được cả ba, vì bắt người dùng tự
 * dọn trước khi dán vào app thì phiền mà không được gì.
 *
 * Dùng chung cho cả luồng server gọi AI lẫn luồng người dùng dán JSON vào.
 */
export function parseAiJson(text: string): unknown {
  const clean = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  try {
    return JSON.parse(clean);
  } catch {
    // Không phải JSON thuần. Thử tìm một object nằm lẫn trong văn xuôi.
  }

  const start = clean.indexOf("{");
  if (start < 0) throw new Error("Không tìm thấy JSON object trong nội dung.");

  // Duyệt từng ký tự để tìm dấu đóng khớp với dấu mở đầu tiên. Phải theo dõi
  // chuỗi và ký tự thoát, nếu không một dấu ngoặc nằm trong câu ví dụ sẽ làm
  // lệch phép đếm.
  let depth = 0;
  let quoted = false;
  let escaped = false;

  for (let i = start; i < clean.length; i += 1) {
    const char = clean[i];

    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }

    if (char === '"') quoted = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        const candidate = clean.slice(start, i + 1).replace(/,\s*([}\]])/g, "$1");
        return JSON.parse(candidate);
      }
    }
  }

  throw new Error("JSON object bị thiếu dấu đóng.");
}
