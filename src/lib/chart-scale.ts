/** Phép tính dùng chung cho các biểu đồ vẽ tay. */

/** Làm tròn lên một mốc dễ đọc cho trục, ví dụ 7 thành 10, 23 thành 50. */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 5) return 5;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) {
    if (step * magnitude >= value) return step * magnitude;
  }
  return 10 * magnitude;
}
