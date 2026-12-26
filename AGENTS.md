# AGENTS.md

Quy tắc chung cho mọi AI agent làm việc trong repo này (Claude Code đọc qua `CLAUDE.md`, Codex đọc trực tiếp file này). Giữ file ngắn: chi tiết đặt trong `docs/`, ở đây chỉ ghi những điều agent cần biết trước khi sửa code.

## Dự án

Web app PWA học tiếng Anh cho cá nhân và gia đình: flashcard theo SM-2, luyện tập, học từ vựng hằng ngày với AI, kèm todo list nhắc việc qua Telegram. Next.js 16 (App Router, TypeScript), Tailwind 4, Prisma 7 với SQLite, Cloudflare Workers AI. Self-host trên một TV box ARM64, mở ra internet qua Cloudflare Tunnel.

## Bắt đầu và kết thúc mỗi phiên

1. Đầu phiên: đọc mục **Đang làm dở** và **Việc tiếp theo** trong [PLAN.md](PLAN.md). Chủ dự án làm việc trên hai máy với hai agent khác nhau, mục này là chỗ bàn giao.
2. Trước khi sửa một tính năng: đọc file tương ứng trong [docs/](docs/) để biết các quyết định và lỗi đã gặp.
3. Cuối phiên: cập nhật **Đang làm dở** trong `PLAN.md`, và ghi quyết định kỹ thuật mới vào đúng file trong `docs/`. Không viết nhật ký dài vào `PLAN.md`.

## Lệnh

| Lệnh | Khi nào dùng |
|---|---|
| `npm run check` | **Bắt buộc pass trước khi báo xong việc.** Gồm typecheck, lint và test |
| `npm run test` | Chạy riêng test (`src/**/*.test.ts`, dùng `node:test` qua `tsx`) |
| `npm run build` | Khi thêm hoặc sửa trang, route có đọc DB (xem bẫy số 1 bên dưới) |
| `npm run verify:srs` | Khi sửa thuật toán SRS. Chạy trên DB thật ở máy dev và tự dọn dữ liệu test |
| `npm run dev` | Chạy app ở `http://localhost:3000` |

## Bản đồ code

- `src/app/`: các trang. `decks/` flashcard và luyện tập, `todos/` việc cần làm và thời khoá biểu tuần (`todos/week`), `rent/` dự tính tiền trọ và thống kê điện, `vocabulary/` học từ vựng với AI, `login/` đăng nhập, `api/` route handler.
- `src/proxy.ts`: chặn mọi đường dẫn khi chưa đăng nhập. Đường dẫn công khai mới phải thêm vào danh sách mở ở đây.
- `src/lib/cloudflare-ai.ts`: gọi model, tách JSON, gọi lại tối đa một lần, ghi log `[ai]`.
- `src/lib/vocab-types.ts`: kiểu dữ liệu bài học, chuẩn hoá và kiểm tra output của model.
- `src/lib/vocab-grading.ts`: chấm bài. Code chấm phần khách quan, AI chỉ chấm phần cần ngữ cảnh.
- `src/lib/srs.ts`: thuật toán SM-2 thuần hàm. `src/lib/decks.ts`: truy vấn thẻ đến hạn và lưu kết quả ôn.
- `src/lib/auth.ts`: ký và kiểm tra cookie phiên bằng Web Crypto.
- `src/lib/rent.ts`: tính tiền trọ và số điện từ chỉ số công tơ. `src/lib/rent-store.ts`: đọc ghi database cho phần này.
- `src/lib/timetable.ts`: tuần, giờ và kiểm tra dữ liệu của thời khoá biểu. Hoạt động được lưu thẳng trong bảng `Todo` (`inTimetable = true`).
- `src/components/charts.tsx`: biểu đồ cột và phần dùng chung của các biểu đồ vẽ tay bằng SVG.
- `prisma/schema.prisma`, `prisma/migrations/`: schema và migration. Config Prisma ở `prisma7.config.ts`.

## Quy tắc bất biến

- **Output của AI luôn đi qua code kiểm tra** (hàm `accept` của `askJson`) trước khi dùng. Không đưa thẳng dữ liệu của model ra giao diện hay database.
- **Việc gì code làm chính xác được thì code làm**, ví dụ tổng điểm, so khớp đáp án, đếm phần tử. AI chỉ làm phần cần hiểu ngôn ngữ.
- Dữ liệu của học viên đưa vào prompt phải nằm trong khối `DATA` và được ghi rõ là không phải chỉ dẫn cho model.
- Log không được chứa prompt, bài làm hay thông tin cá nhân.
- Prompt gửi model viết bằng tiếng Anh. Comment trong code, thông báo lỗi và giao diện viết bằng tiếng Việt.
- Logic mới trong `src/lib/` phải có test đi kèm. Test không được gọi dịch vụ ngoài thật: thay `fetch` bằng phản hồi giả như trong `cloudflare-ai.test.ts`.
- Không đọc, in hay commit nội dung file `.env*` thật. Biến môi trường mới thì thêm tên vào `.env.example` và `.env.production.example`, giá trị để `***`.
- Không commit, push hay đổi nhánh khi chủ dự án chưa yêu cầu.

## Bẫy đã gặp nhiều lần

1. **Trang đọc DB bị prerender tĩnh.** Next.js có thể coi trang là tĩnh và đóng băng dữ liệu lúc build. Sau khi thêm trang hoặc route đọc DB, chạy `npm run build` và kiểm tra route đó là `ƒ (Dynamic)`. Nếu là `○ (Static)` thì thêm `export const dynamic = "force-dynamic";`. Lỗi này đã xảy ra hai lần.
2. **`src/lib/auth.ts` không được import Prisma**, vì proxy nạp file này ở mỗi request.
3. **Import Prisma client từ `@/generated/prisma/client`**, không phải `@/generated/prisma`.
4. **Không gọi `setState` trong `useEffect` để đồng bộ theo prop.** Lint của React Compiler sẽ báo lỗi. So sánh và chỉnh state ngay trong lúc render.
5. **Ô nhập luôn render tối thiểu 16px** do rule chống zoom của iOS trong `globals.css`, class `text-xs` hay `text-sm` không có tác dụng. Tính trước điều này khi xếp nhiều ô nhập trên một hàng.
6. **So trùng từ vựng dùng `termRootKey` trong `src/lib/vocab-dedupe.ts`, không dùng `normalizeTerm`.** `normalizeTerm` chỉ là khoá lưu database, coi "postpone" và "postponed" là hai từ khác nhau. Danh sách từ đã học phải đọc ở server, từ mới nhất đứng đầu.
7. **Mọi khái niệm "hôm nay" tính theo giờ Việt Nam** qua `src/lib/date.ts`, không dùng giờ hệ thống của server (container chạy UTC).
8. **Server chỉ dùng port `3001` ở host** để khớp route của Cloudflare Tunnel. Các port 3000, 80, 8080, 9000, 445 trên host đã bị chiếm.
9. **Stage `runner` của Dockerfile chỉ copy file cần lúc chạy**, không copy cả repo. Code chạy trong container mà cần thêm file (script import thêm file trong `src/lib`, thêm thư mục đọc lúc chạy) thì phải thêm vào danh sách `COPY`. Gói cần lúc chạy phải nằm trong `dependencies`, vì image cài bằng `npm ci --omit=dev`.

## Định nghĩa "xong việc"

- `npm run check` pass.
- Có test cho logic mới hoặc logic vừa sửa trong `src/lib/`.
- Nếu đụng tới trang hoặc route đọc DB: `npm run build` vẫn cho ra `ƒ (Dynamic)`.
- Đã cập nhật `PLAN.md` và file liên quan trong `docs/`.
- Báo rõ phần nào chưa kiểm chứng được, ví dụ cần iPhone thật hoặc cần token Cloudflare thật.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
