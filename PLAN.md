# Kế hoạch: Web App Học Tiếng Anh (PWA, self-host)

File này chỉ giữ **trạng thái hiện tại**: việc đang làm dở, việc tiếp theo và những việc còn mở. Chi tiết từng tính năng, quyết định kỹ thuật và bài học đã gặp nằm trong thư mục [docs/](docs/). Quy tắc làm việc cho AI agent nằm trong [AGENTS.md](AGENTS.md).

Bối cảnh: dùng cho cá nhân và gia đình, truy cập được từ iPhone (cài lên màn hình chính như app) và từ PC qua trình duyệt. Server tự host trên Ubuntu tại nhà, mở ra internet qua Cloudflare Tunnel tại `app.web-rtc.cloud`.

Tech stack: Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Prisma 7 với SQLite, Serwist cho service worker, Cloudflare Workers AI cho trang học từ vựng. Đóng gói bằng Docker, GitHub Actions build image và gọi webhook để server tự deploy. Đăng nhập bằng cookie có chữ ký, tự viết, không dùng NextAuth (xem [docs/auth.md](docs/auth.md)).

## Đang làm dở

Cập nhật mục này trước khi rời máy, để agent ở máy khác (Claude ở công ty, Codex ở nhà) tiếp tục đúng chỗ.

- Nhánh `feat/agent-harness` (tạo từ `main` sau PR #8): bổ sung harness cho AI agent gồm `AGENTS.md`, lệnh `npm run check`, test tự động cho lớp gọi AI và phần chấm bài, log `[ai]` cho mỗi lần gọi model, và tách file kế hoạch này thành các tài liệu trong `docs/`. Chưa commit. Trên GitHub còn nhánh `feat/harness-engineering` chỉ có `AGENTS.md` và `docs/` bản cũ, nhánh mới này thay thế nó.
- Tối ưu tốc độ trang `/vocabulary` đã vào `main` qua PR #5, nhưng **chưa đo thời gian phản hồi thật** với Cloudflare vì máy phát triển chưa có `CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_API_TOKEN`.

## Việc tiếp theo

1. Thêm bước `npm run check` vào GitHub Actions và đặt nó chạy trước bước build và deploy. Hiện tại mỗi lần push lên `main` là deploy thẳng mà không qua kiểm tra nào.
2. Tạo bộ eval cho phần chấm bài AI: khoảng 15 đến 20 bài làm mẫu kèm khoảng điểm mong đợi, chạy thủ công mỗi khi đổi prompt hoặc đổi model.
3. Sau khi deploy, đọc các dòng log `[ai]` trên server để xem tỷ lệ phải gọi lại lần hai và thời gian phản hồi thực tế.

## Trạng thái các phase

- [x] Phase 0: Hạ tầng mạng (Cloudflare Tunnel, Docker trên Ubuntu)
- [x] Phase 1: Khởi tạo project (Next.js, TypeScript, Tailwind, Prisma, SQLite)
- [x] Phase 2: Auth và phân quyền bằng NextAuth. Đã gỡ bỏ, sau đó thay bằng màn đăng nhập tự viết.
- [x] Phase 3: Data model và thuật toán SRS (Deck, Card, ReviewLog, SM-2)
- [x] Phase 4: Giao diện học Flashcard (mobile first)
- [ ] Phase 5: Giao diện responsive cho PC. Tạm bỏ qua theo yêu cầu, quay lại sau.
- [x] Phase 6: Luyện tập từ vựng (nghe điền từ, nhìn nghĩa điền từ) và phát âm. Phạm vi thực tế khác mô tả gốc, không làm trắc nghiệm ngữ pháp.
- [ ] Phase 7: Trang quản trị (Admin dashboard). Tạm bỏ qua theo yêu cầu, quay lại sau.
- [x] Phase 8: PWA hóa cho iPhone (manifest, icon, service worker)
- [x] Phase 9: Đóng gói Docker và deploy lên Ubuntu. Đã deploy thật và xác nhận cài PWA trên iPhone chạy toàn màn hình.
- [ ] Phase 10: Mở rộng sau MVP. Phần phát âm và thống kê đã làm sớm hơn dự kiến.
- [x] Ngoài kế hoạch: Todo list cá nhân (`/todos`) kèm nhắc việc qua Telegram
- [x] Ngoài kế hoạch: Học từ vựng hằng ngày với AI (`/vocabulary`), lịch sử lưu trong database và nối với bộ thẻ
- [x] Ngoài kế hoạch: Nạp bài học và nhờ AI bên ngoài chấm ([US-01](docs/US-01-import-export-tu-vung.md))

Đánh dấu `[x]` mỗi khi hoàn thành một phase.

## Các phase chưa làm

### Phase 5: Giao diện responsive cho PC
Layout rộng hơn cho desktop (sidebar điều hướng, nhiều cột), phím tắt bàn phím khi học (1 đến 4 cho các mức đánh giá), table view để thêm và sửa từ vựng hàng loạt tiện hơn trên PC.

### Phase 7: Trang quản trị (Admin dashboard)
Route `/admin`, chỉ ADMIN truy cập. Quản lý user, quản lý Deck và Card chung cho cả nhà, import CSV, dashboard thống kê tiến độ từng thành viên, nút backup DB thủ công.

### Phase 10: Mở rộng sau MVP
Push notification nhắc ôn bài (iOS 16.4 trở lên hỗ trợ Web Push cho PWA đã cài), biểu đồ thống kê chi tiết, backup tự động định kỳ.

## Việc còn mở, chưa xác nhận đã làm

- Thu hồi và tạo mới token Docker Hub cùng các token Bearer trong `hooks.json`, vì chúng từng bị dán vào lịch sử chat lúc setup (xem [docs/infra-deploy.md](docs/infra-deploy.md)).

## Tài liệu chi tiết

| File | Nội dung |
|---|---|
| [docs/infra-deploy.md](docs/infra-deploy.md) | Server, Cloudflare Tunnel, Docker, GitHub Actions, webhook deploy |
| [docs/auth.md](docs/auth.md) | Đăng nhập hiện tại và lịch sử các cách xác thực đã thử |
| [docs/flashcard-srs.md](docs/flashcard-srs.md) | Deck, thẻ, SM-2, màn hình học, phát âm, luyện tập, IPA |
| [docs/pwa-ui.md](docs/pwa-ui.md) | PWA, design system, các lỗi riêng của iOS |
| [docs/todos.md](docs/todos.md) | Todo list, thống kê, nhắc việc qua Telegram |
| [docs/vocabulary-ai.md](docs/vocabulary-ai.md) | Trang học từ vựng: gọi AI, lưu database, nạp và xuất dữ liệu, test và log |
| [docs/US-01-import-export-tu-vung.md](docs/US-01-import-export-tu-vung.md) | Đặc tả tính năng nạp bài học và xuất bài làm |
| [docs/tech-notes.md](docs/tech-notes.md) | Nhật ký kỹ thuật chung, nâng cấp Next.js |
