import assert from "node:assert/strict";
import { test } from "node:test";
import { pickEnglishVoice, type VoiceInfo } from "@/lib/speech";

function voice(lang: string, name: string, extra: Partial<VoiceInfo> = {}): VoiceInfo {
  return { lang, name, localService: false, default: false, ...extra };
}

test("pickEnglishVoice: không chọn giọng Việt dù đó là giọng mặc định", () => {
  const voices = [voice("vi-VN", "Linh", { default: true, localService: true }), voice("en-GB", "Daniel")];
  assert.equal(pickEnglishVoice(voices)?.name, "Daniel");
});

test("pickEnglishVoice: ưu tiên en-US, rồi en-GB, rồi tiếng Anh vùng khác", () => {
  const voices = [voice("en-AU", "Karen"), voice("en-GB", "Daniel"), voice("en-US", "Samantha")];
  assert.equal(pickEnglishVoice(voices)?.name, "Samantha");
  assert.equal(pickEnglishVoice(voices.slice(0, 2))?.name, "Daniel");
  assert.equal(pickEnglishVoice(voices.slice(0, 1))?.name, "Karen");
});

test("pickEnglishVoice: hiểu mã ngôn ngữ dạng en_US của Android", () => {
  const voices = [voice("vi_VN", "Viet"), voice("en_US", "English")];
  assert.equal(pickEnglishVoice(voices)?.name, "English");
});

test("pickEnglishVoice: cùng vùng thì ưu tiên giọng cài trong máy", () => {
  const voices = [voice("en-US", "Online"), voice("en-US", "Offline", { localService: true })];
  assert.equal(pickEnglishVoice(voices)?.name, "Offline");
});

test("pickEnglishVoice: máy không có giọng tiếng Anh thì trả null", () => {
  assert.equal(pickEnglishVoice([voice("vi-VN", "Linh")]), null);
  assert.equal(pickEnglishVoice([]), null);
});

test("pickEnglishVoice: không nhầm mã bắt đầu bằng en nhưng không phải tiếng Anh", () => {
  assert.equal(pickEnglishVoice([voice("eno", "X")]), null);
});
