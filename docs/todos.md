# Todo list và nhắc việc qua Telegram

Tính năng ngoài kế hoạch ban đầu, thêm sau khi deploy xong Phase 9.

## Tính năng Todo list cá nhân (ngoài kế hoạch ban đầu)

Thêm theo yêu cầu sau khi đã deploy xong Phase 9: mỗi user có một danh sách việc cần làm riêng tư (không liên quan tới học tiếng Anh), không ai khác thấy được, kể cả ADMIN.

- Model `Todo` (`userId`, `title`, `completed`) trong [prisma/schema.prisma](../prisma/schema.prisma), migration `add_todo`.
- [src/lib/todos.ts](../src/lib/todos.ts): `listTodos(userId)`, sắp xếp việc chưa xong lên trước.
- [src/app/todos/actions.ts](../src/app/todos/actions.ts): `createTodo`, `toggleTodo`, `deleteTodo` — mỗi action đều kiểm tra `todo.userId !== userId` trước khi sửa/xóa để đảm bảo không ai đụng được todo của người khác (kể cả đoán được ID).
- [src/app/todos/page.tsx](../src/app/todos/page.tsx): UI dùng toàn form server-rendered (không cần client JS), giống pattern xóa thẻ ở Phase 4 — nút tick/xóa đều là `<button type="submit">` trong `<form action={...bind(null, id)}>`.
- Thêm [src/components/bottom-nav.tsx](../src/components/bottom-nav.tsx): thanh tab dưới cùng kiểu app native (Học / Việc cần làm), vì app chạy fullscreen trên iPhone nên pattern tab bar phù hợp hơn menu thông thường. Dùng `fixed` (không phải `sticky`) để luôn ghim đáy màn hình bất kể nội dung trang ngắn hay dài, có padding `env(safe-area-inset-bottom)` để không bị vùng home indicator của iPhone che mất — phải thêm `viewportFit: "cover"` vào `viewport` export trong `layout.tsx` thì `env(safe-area-inset-bottom)` mới có giá trị thật trên iPhone có notch.
- Mọi trang `<main>` đều tăng `padding-bottom` lên `pb-28` để nội dung cuối trang không bị thanh tab bar che mất.

**Bug phát hiện khi thêm bottom nav:** `BottomNav` dùng `useSession()` (client hook), lúc SSR ban đầu trạng thái session là `"loading"` nên nav bị thiếu trong HTML đầu tiên (xác nhận qua curl, chỉ thấy nav sau khi hydrate). Sửa bằng cách lấy session ở `layout.tsx` (Server Component) qua `getServerSession`, truyền xuống `<SessionProvider session={session}>` trong [src/components/providers.tsx](../src/components/providers.tsx) — theo đúng khuyến nghị của NextAuth, tránh lượt fetch session dư thừa phía client và màn hình không bị "nháy" thiếu nav lúc tải trang.

Đã test qua curl: middleware chặn `/todos` khi chưa đăng nhập, empty state hiện đúng khi chưa có todo, cả 2 mục "đang làm" và "đã xong" hiển thị đúng sau khi seed dữ liệu thật, bottom nav xuất hiện ngay trong SSR HTML sau khi sửa lỗi session ở trên. Đã chạy lại `verify:srs` xác nhận không ảnh hưởng tính năng Flashcard.

## Todo theo ngày và màn hình thống kê

### Todo theo ngày
Thêm field `date` (kiểu `String`, dạng `"YYYY-MM-DD"`, không dùng `DateTime` để tránh toàn bộ rắc rối quy đổi múi giờ) vào model `Todo`. Vì server có thể chạy múi giờ khác (Docker container thường mặc định UTC) trong khi người dùng ở Việt Nam, mọi khái niệm "hôm nay" đều tính theo giờ Việt Nam (UTC+7) qua [src/lib/date.ts](../src/lib/date.ts) (`todayDateString`, `addDays`, `formatDateVi`), không dùng giờ hệ thống của server trực tiếp.

**Xử lý migration an toàn với dữ liệu thật đã có trên server:** thêm cột bắt buộc (`NOT NULL`) vào bảng đã có dữ liệu sẽ làm Prisma tự sinh migration lỗi (copy dữ liệu cũ nhưng cột mới không có giá trị). Đã tự sửa tay file migration ([prisma/migrations/20261021080445_add_todo_date/migration.sql](../prisma/migrations/20261021080445_add_todo_date/migration.sql)), backfill cột `date` cho các dòng cũ bằng `strftime('%Y-%m-%d', "createdAt", '+7 hours')` (quy đổi giờ tạo sang ngày theo giờ VN). Đã viết test độc lập bằng `better-sqlite3` xác nhận biểu thức quy đổi đúng trước khi áp dụng, vì migration này sẽ chạy thật trên dữ liệu production khi deploy.

- `/todos` giờ có bộ điều hướng ngày (nút lùi/tiến + "Về hôm nay" khi đang xem ngày khác), chỉ hiện todo của đúng ngày đang xem. Thêm việc mới sẽ gắn vào ngày đang xem (không phải luôn luôn "hôm nay") — tiện nếu muốn lên kế hoạch việc cho ngày mai.
- [src/lib/todos.ts](../src/lib/todos.ts): `listTodosByDate`, và `getDailyStats(userId, numDays)` tổng hợp số việc/số việc đã xong theo từng ngày trong N ngày gần nhất (gộp trong JS sau khi query 1 lần, không dùng SQL `GROUP BY` để đơn giản và dễ debug hơn).

### Màn hình thống kê (`/todos/stats`)
Liệt kê 30 ngày gần nhất (mới nhất lên đầu), mỗit ngày hiện: "Không có việc" (xám, không có todo nào), "Hoàn thành X/X" (xanh lá, xong hết), hoặc "X/Y" kèm thanh tiến độ cam (còn thiếu). Bấm vào một ngày sẽ nhảy thẳng tới `/todos?date=...` của ngày đó. Có link truy cập từ icon biểu đồ ở góc phải trang `/todos`.

Đã test qua curl với dữ liệu thật trải trên 2 ngày (hôm nay 1/2 xong, hôm qua 2/2 xong): trang `/todos` lọc đúng theo ngày qua query param, trang `/todos/stats` hiển thị đúng "Hoàn thành 2/2" cho hôm qua và "1/2" (tiến độ cam) cho hôm nay, thứ trong tuần tính đúng. Đã xác nhận cả 2 route mới đều `ƒ (Dynamic)` trong build log (không lặp lại lỗi static-prerender). Đã kiểm tra rule CSS chống zoom có mặt trong file CSS build ra. Chạy lại `verify:srs` không bị ảnh hưởng.

## Lịch sử Todo: gộp mọi ngày (đã thay bằng xem theo ngày)

Trang `/todos` hiện hiển thị việc ở mọi ngày trong một danh sách. Ngày tạo vẫn được lưu trong `Todo.date` để giữ nguyên trang thống kê theo ngày. Người dùng có thể đánh dấu một việc là bỏ qua; việc này chuyển sang nhóm riêng và không xuất hiện trong danh sách nhắc Telegram, đồng thời có thể đưa lại vào danh sách cần làm. Trạng thái mới được lưu ở `Todo.skipped`.

Nhắc Todo tự động chạy cố định lúc **9:00 sáng** và **16:30** giờ Việt Nam (do tiến trình nhắc việc trong container tính theo giờ Việt Nam). Chỉ bật nhắc việc khi đã cấu hình Telegram Bot token và chat ID.

## Todo theo ngày, ưu tiên kéo thả và nhắc riêng từng việc

Trang `/todos` quay lại chế độ chọn ngày: việc được thêm vào ngày đang xem, có thể chọn ngày trong tương lai. Việc chưa hoàn thành từ các ngày trước được gom vào mục lưu trữ khi xem hôm nay; mỗi dòng hiển thị cả ngày dự kiến và ngày tạo. Ngày tạo vốn đã được lưu trong `Todo.createdAt`.

Thứ tự ưu tiên được lưu theo `Todo.sortOrder` trong từng ngày. Người dùng có thể kéo tay nắm, hoặc dùng nút lên/xuống. Mỗi việc hỗ trợ nhắc sau 30 phút, sau một giờ, hoặc đặt thời điểm cụ thể theo giờ Việt Nam. Tiến trình nhắc việc kiểm tra nhắc riêng mỗi phút; hai bản tổng hợp hàng ngày lúc 9:00 và 16:30 vẫn được giữ lại.

## Thông báo nhắc Todo qua Telegram Bot

Gửi tin nhắn nhắc todo chưa hoàn thành trong ngày qua Telegram Bot, hỗ trợ cả cron tự động và gọi tay qua API.

### Cách hoạt động
- [src/lib/telegram.ts](../src/lib/telegram.ts): module gửi tin nhắn qua Telegram Bot API (chỉ dùng `fetch()` có sẵn, không cần thêm thư viện).
- [src/lib/notify-todos.ts](../src/lib/notify-todos.ts): logic tổng hợp todo chưa xong hôm nay và gửi tin nhắn dạng: "Bạn còn 3 việc chưa xong (đã xong 2/5): 1. ... 2. ... 3. ..." kèm link mở app.
- [src/app/api/notify/route.ts](../src/app/api/notify/route.ts): `GET /api/notify` — endpoint gọi tay khi cần. Bảo vệ bằng header `x-notify-secret` khớp `NOTIFY_SECRET` trong env (tránh người lạ gọi spam).

### Lịch nhắc việc tự động trong Docker
- [scripts/notify-scheduler.mjs](../scripts/notify-scheduler.mjs): tiến trình Node chạy nền, mỗi phút gọi `/api/notify/reminders` và gọi `/api/notify` lúc 9:00 và 16:30 giờ Việt Nam. Log có tiền tố `[notify]`, chỉ ghi mã HTTP và các trường số, không ghi nội dung việc.
- [src/lib/notify-schedule.mjs](../src/lib/notify-schedule.mjs): phần tính lịch (việc nào đến hạn trong phút nào), viết bằng JavaScript thuần để `node` chạy thẳng trong container, có test trong `notify-schedule.test.ts`.
- [scripts/entrypoint.sh](../scripts/entrypoint.sh): chạy migration, bật tiến trình nhắc việc khi đã có `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID`, rồi start Next.js.

**Sự cố 14/12/2026, lý do bỏ cron:** trước đây entrypoint cài lịch bằng `crontab` của gói `cron` (apt). Image trên TV box không có `crontab` dù Dockerfile có bước cài, và vì entrypoint dùng `set -e` nên container thoát trước khi start Next.js, khởi động lại liên tục và app ngừng phục vụ hoàn toàn. Từ đó: lịch nhắc việc chạy bằng Node, không phụ thuộc gói apt nào, và lỗi ở phần nhắc việc không bao giờ được làm dừng container. Stage `runner` hiện chỉ cài `openssl` cho Prisma. Nguyên nhân gốc vì sao file của bước apt không có trong image trên TV box vẫn chưa xác định (xem [infra-deploy.md](infra-deploy.md)).

### Biến môi trường mới
| Biến | Mô tả |
|------|-------|
| `TELEGRAM_BOT_TOKEN` | Token bot từ @BotFather |
| `TELEGRAM_CHAT_ID` | Chat ID nhận tin nhắn |
| `NOTIFY_SECRET` | Secret bảo vệ endpoint `/api/notify` (tùy chọn) |
| Lịch gửi | Cố định 9:00 và 16:30 theo giờ Việt Nam |

### Việc cần làm trên server
Thêm 4 biến trên vào `.env.production`, rồi `docker compose up -d` để container tạo lại với env mới.

## Gọn lại form thêm việc và chuyển hẹn giờ vào từng việc

Theo phản hồi khi dùng thật trên iPhone, form thêm việc trước đó nhồi quá nhiều thứ vào một khối: tên việc, ô chọn thời điểm nhắc, ô chọn nhắc sau. Trên màn hình hẹp, ô `datetime-local` khi để trống không hiện chữ nào nên trông giống một khung bị lỗi, còn hàng chọn ngày thì bị chật vì nhãn và ô nhập chen nhau.

### Những thay đổi đã làm
- [src/app/todos/page.tsx](../src/app/todos/page.tsx): form thêm việc giờ chỉ còn ô nhập tên và nút thêm. Hai ô hẹn giờ đã được gỡ khỏi đây.
- Hàng chọn ngày được tách thành hai dòng, nhãn ở trên và ô chọn ngày chiếm hết bề ngang bên dưới. Nguyên nhân gốc của việc bị chật là rule chống zoom `input { font-size: max(16px, 1rem) }` trong `globals.css` nằm ngoài layer nên thắng cả class `text-xs` của Tailwind, vì vậy mọi ô nhập luôn render ở 16px dù đặt class cỡ nhỏ. Các màn hình sau cần tính trước điều này khi xếp ô nhập chung một hàng.
- Ô chọn ngày đổi từ `value` sang `defaultValue`, trước đó là input có `value` mà không có `onChange` nên React cảnh báo và ô không gõ lại được.
- [src/app/todos/todo-list.tsx](../src/app/todos/todo-list.tsx): tên việc trở thành nút bấm, chạm vào sẽ mở bảng hẹn giờ ngay dưới dòng đó, chạm lần nữa thì đóng. Bảng này thay cho khối `details` cũ, mỗi lúc chỉ mở một việc. Việc đã xong hoặc đã bỏ qua vẫn hiển thị tên dạng chữ thường, không mở được bảng hẹn giờ.
- Ô `datetime-local` trong bảng hẹn giờ luôn có sẵn giá trị gợi ý, là 9:00 của ngày việc đó nếu còn ở tương lai, nếu không thì một giờ kể từ bây giờ. Nhờ vậy ô không bao giờ hiện ra trống trơn. Hàm gợi ý chỉ chạy sau khi người dùng chạm mở bảng nên không gây lệch nội dung lúc hydrate. Ô dùng `key` theo `remindAt` để được dựng lại và nhận giá trị mới sau khi bấm nút nhắc nhanh.
- [src/app/todos/actions.ts](../src/app/todos/actions.ts): `createTodo` bỏ hẳn phần đọc `remindAt` và `remindAfter`. Việc mới luôn không có giờ nhắc.

### Đã kiểm tra
Chạy thật bằng trình duyệt ở khổ màn hình điện thoại với dữ liệu trong database, không chỉ đọc code: thêm việc mới xác nhận không kèm giờ nhắc, chạm tên việc mở đúng bảng hẹn giờ, bấm Sau 30 phút và Sau 1 giờ lưu đúng mốc và dòng Nhắc lúc hiện ra, bấm Hủy nhắc xóa sạch mốc nhắc. Build lại xác nhận `/todos` vẫn là `ƒ (Dynamic)`.

## Thời khoá biểu tuần (`/todos/week`)

Lên kế hoạch trước cho một tuần: mỗi ngày từ thứ Hai đến Chủ nhật có các hoạt động, kèm giờ bắt đầu, giờ kết thúc và ghi chú (đều không bắt buộc). Mở từ nút **Lịch tuần** ở đầu trang `/todos`.

### Quyết định thiết kế
- **Hoạt động chính là một Todo**, không phải bảng riêng. Model `Todo` có thêm `inTimetable`, `startTime`, `endTime` ("HH:MM" giờ Việt Nam) và `note`, migration `add_todo_timetable` (chỉ thêm cột, dữ liệu cũ giữ nguyên). Nhờ vậy tick xong, bỏ qua, xoá hay hẹn giờ ở màn nào thì màn kia đổi theo, không có bước đồng bộ nào có thể lệch.
- Màn thời khoá biểu chỉ hiện Todo có `inTimetable = true`. Việc thường của ngày đó được báo bằng dòng "Còn N việc khác trong ngày", bấm vào mở `/todos?date=...`. Ngược lại, ở `/todos` hoạt động hiện nhãn **Lịch tuần · giờ**, bấm vào mở đúng tuần.
- Thêm một lần được nhiều ngày (ví dụ luyện nói thứ Tư, thứ Năm, thứ Sáu): tạo một Todo cho mỗi ngày, sau đó sửa từng cái riêng.
- Trong ngày, hoạt động có giờ xếp theo giờ, không có giờ xếp sau (`compareActivities`).
- **Chép tuần trước** tạo bản sao chưa xong của các hoạt động tuần trước sang tuần đang xem, bỏ qua hoạt động đã có (cùng ngày, cùng tên không phân biệt hoa thường, cùng giờ bắt đầu), nên bấm nhiều lần không bị trùng. Bản sao không mang theo lời nhắc.
- **Nhắc lúc bắt đầu** đặt `remindAt` đúng giờ bắt đầu, dùng lại cron nhắc riêng từng việc đã có. Khi sửa hoạt động mà bỏ tick, chỉ xoá lời nhắc nếu nó đúng là nhắc lúc bắt đầu; lời nhắc đặt riêng ở `/todos` được giữ (`nextRemindAt`).
- Bản tổng hợp Telegram lúc 9:00 và 16:30 **không** kể các hoạt động thời khoá biểu của những ngày chưa tới, để lên lịch cả tuần không làm tin nhắn dài thêm. Việc thường đặt cho ngày tương lai vẫn được nhắc như trước.
- Mọi action trong `/todos` giờ gọi `revalidatePath("/todos", "layout")` để làm mới cả danh sách, thống kê và thời khoá biểu.
- Logic thuần ở [src/lib/timetable.ts](../src/lib/timetable.ts) (có test), đọc ghi ở [src/lib/timetable-store.ts](../src/lib/timetable-store.ts).

### Đã kiểm tra
`npm run check` và `npm run build` pass, `/todos/week` là `ƒ (Dynamic)`. Đã chạy bản build trên máy dev ở khổ 375px: chép tuần trước, thêm một hoạt động vào ba ngày có bật nhắc (đã kiểm `remindAt` đúng giờ Việt Nam), tick xong ở lịch tuần thấy chuyển sang Đã xong ở `/todos`, báo lỗi khi giờ kết thúc trước giờ bắt đầu, chuyển hoạt động sang ngày khác và đổi giờ, xoá ở `/todos` thì lịch tuần mất theo. Chưa thử trên iPhone thật (ô chọn giờ của iOS) và chưa thử tin nhắn Telegram thật.
