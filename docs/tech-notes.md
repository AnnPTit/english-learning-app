# Nhật ký kỹ thuật chung

Những quyết định và bài học không thuộc riêng một tính năng nào.

### Phase 1: Khởi tạo project
Next.js App Router + TypeScript + Tailwind. Prisma với datasource SQLite, migration đầu tiên với model User tối thiểu để xác nhận pipeline chạy đúng.

## Nhật ký kỹ thuật (ghi lại các quyết định quan trọng để phase sau không bị lặp lại vấn đề)

### Phase 1 (hoàn thành)
- Scaffold bằng `create-next-app` (App Router, TypeScript, Tailwind v4, Turbopack).
- Bản `prisma` mới nhất trên npm là `8.0.0-rc.23` (release candidate, CLI khác hẳn, hướng tới Prisma Postgres). Đã ghim về bản ổn định `7.10.1` cho cả `prisma` và `@prisma/client`.
- Prisma 7 bắt buộc dùng driver adapter khi khởi tạo `PrismaClient` (không tự đọc `DATABASE_URL` ngầm như bản cũ). Đã dùng `@prisma/adapter-better-sqlite3` (gói `PrismaBetterSqlite3`, lưu ý chữ thường "ql3" chứ không phải "QL3").
- `better-sqlite3` là native module (cần build khi cài). Khi viết Dockerfile ở Phase 9 cần image có sẵn toolchain build (hoặc dùng multi-stage build cài đặt rồi copy `node_modules` sang image runtime nhẹ hơn).
- Generator `prisma-client` xuất client ra `src/generated/prisma/client.ts` (không có `index.ts`), nên import phải là `@/generated/prisma/client`, không phải `@/generated/prisma`.
- Config Prisma nằm ở `prisma7.config.ts` (tên có số 7, do CLI tự đặt tên theo major version), không phải `prisma.config.ts`.
- File DB SQLite nằm ở gốc project: `./dev.db` (không nằm trong thư mục `prisma/`).
- Đã thêm API route `/api/health` (query `prisma.user.count()`) để vừa xác nhận pipeline DB hoạt động, vừa dùng làm healthcheck cho Docker ở Phase 9.
- Đã bỏ các thư mục `.claude/skills`, `.windsurf/skills`, `.agents/skills`, `skills-lock.json`, `AGENTS.md` mà `prisma init` tự sinh ra (tính năng đồng bộ skill cho AI agent, không cần cho dự án này).
- Repo git đã được khởi tạo tự động bởi `create-next-app` nhưng chưa có commit nào (chỉ commit khi được yêu cầu).

### Phase 2 (hoàn thành)
- NextAuth v4 ổn định (`4.24.15`), không dùng v5 (đang beta). Dùng `bcryptjs` thay vì `bcrypt` để tránh thêm native module.
- **Quan trọng — đã tắt `cacheComponents` trong `next.config.ts`:** bản scaffold mặc định của Next.js 16 bật sẵn `cacheComponents: true`, khiến Route Handler/Server Component không có dynamic API (cookies/headers) bị prerender tĩnh lúc build và đóng băng kết quả mãi mãi (phát hiện qua việc `/api/health` báo sai số user sau khi đã seed). Vì app này sau middleware gần như 100% là dữ liệu động theo từng user, đã tắt hẳn tính năng này thay vì phải nhớ gọi `connection()` ở từng route. Các phase sau (Flashcard, Quiz, Admin) không cần lo vụ cache tĩnh này nữa.
- Next.js 16 đã deprecate quy ước file `middleware.ts` (khuyến nghị đổi tên thành `proxy.ts`), hiện vẫn chạy được (chỉ có warning) nên chưa đổi, nhưng nếu sau này nâng cấp Next.js có thể cần chạy `npx @next/codemod@canary middleware-to-proxy .`
- `export { default } from "next-auth/middleware"` (cách dùng `withAuth` chuẩn của NextAuth v4) không được Next.js 16 nhận diện là function export hợp lệ. Đã viết middleware thủ công bằng `getToken` từ `next-auth/jwt` thay thế.

## Nâng cấp bảo mật Next.js 16.4.2 lên 16.5.0

Khi chạy `npm run build`, Next.js báo bản `16.4.2` dính một lỗ hổng bảo mật đã công bố và dừng lại để khuyến nghị nâng cấp. Đã chạy `npx next upgrade --agent=security` ngay trên checkout hiện tại theo lựa chọn của người dùng, không tách worktree riêng.

- Nâng `next` và `eslint-config-next` lên `16.5.0`. Đây là nâng cấp cùng major nên không cần chạy codemod hay theo hướng dẫn migration.
- Giữ nguyên quy ước ghim phiên bản chính xác của dự án, không để dấu mũ trong `package.json`, để image Docker build lại luôn ra đúng một phiên bản.
- Thêm `experimental.agentUpgrade: "security"` vào [next.config.ts](../next.config.ts) theo yêu cầu của quy trình nâng cấp. Bản `16.5.0` chấp nhận tùy chọn này, build không báo cảnh báo cấu hình lạ.
- Không kiểm tra được pull request trùng lặp vì máy chưa cài `gh`. Đã kiểm tra bằng git thay thế, repo chỉ có một nhánh `main` ở cả local và remote nên không có việc nâng cấp nào đang làm dở.

**Lint vỡ sau khi nâng cấp, đã sửa:** `eslint-config-next@16.5.0` bật thêm bộ rule của React Compiler, trong đó `react-hooks/set-state-in-effect` báo lỗi ở [todo-list.tsx](../src/app/todos/todo-list.tsx) chỗ `useEffect` gọi `setItems` để đồng bộ lại danh sách sau mỗi Server Action. Đã đổi sang cách React khuyến nghị cho tình huống này, là so sánh và chỉnh state ngay trong lúc render thay vì dùng effect, còn effect chỉ còn nhiệm vụ cập nhật ref phục vụ kéo thả. Các màn hình sau nếu cần đồng bộ state theo prop thì dùng luôn cách này, đừng gọi `setState` trong effect.

Đã kiểm tra sau nâng cấp: `npx next --version` trả về đúng `16.5.0`, build thành công và không còn cảnh báo bảo mật, toàn bộ route giữ nguyên kiểu render với `/todos` vẫn là `ƒ (Dynamic)`, `npx eslint` sạch lỗi, `npm run verify:srs` qua hết các phép thử, và các trang `/`, `/todos`, `/todos/stats`, `/decks/new`, `/api/health` đều trả về 200 với dữ liệu thật.
