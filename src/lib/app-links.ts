/**
 * Đường dẫn tới app Thu chi (healing-fund).
 *
 * Hai app chạy trong hai container riêng và chỉ gặp nhau ở tầng tên miền: một
 * reverse proxy đứng trước, chuyển mọi thứ bắt đầu bằng đường dẫn này sang
 * container thu chi, còn lại sang app học. Vì thế các liên kết tới đây phải là
 * thẻ `a` thường, không phải `next/link`.
 *
 * Giá trị được dùng lại ở ba nơi, nên giữ trong một file để không lệch nhau:
 * thanh tab dưới, service worker, và Caddyfile của proxy.
 */
export const FUND_BASE_PATH = "/fund";

/** Đúng đường dẫn gốc, hoặc bất kỳ đường dẫn con nào, của app thu chi. */
export function isFundPath(pathname: string): boolean {
  return pathname === FUND_BASE_PATH || pathname.startsWith(`${FUND_BASE_PATH}/`);
}
