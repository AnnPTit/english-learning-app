# PWA, giao diện và các lỗi riêng của iOS

Manifest, service worker, design system và những lỗi chỉ gặp trên iPhone.

### Phase 8: PWA hóa cho iPhone (hoàn thành)
- [src/app/manifest.ts](../src/app/manifest.ts): dùng convention có sẵn của Next.js (không cần viết route thủ công), tự động phục vụ ở `/manifest.webmanifest` và tự chèn `<link rel="manifest">`.
- Icon: [scripts/generate-icons.ts](../scripts/generate-icons.ts) tự vẽ icon 192x192, 512x512, và apple-touch-icon 180x180 bằng cách thao tác pixel thô + `zlib` có sẵn của Node (không cần cài thư viện xử lý ảnh nào). Đã xác nhận cả 3 file là PNG hợp lệ, đúng kích thước bằng `System.Drawing` của Windows. Chạy lại `npx tsx scripts/generate-icons.ts` nếu muốn đổi màu/thiết kế icon.
- Meta tag trong [src/app/layout.tsx](../src/app/layout.tsx): `appleWebApp` (Next.js Metadata API) tự sinh `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style`, và `mobile-web-app-capable` (tag chuẩn mới). Đã thêm thủ công qua `metadata.other` tag cũ `apple-mobile-web-app-capable` vì Next.js 16 không tự sinh tag này nữa, trong khi nó vẫn cần thiết để splash screen hoạt động trên các bản iOS trước 26.
- Service worker: dùng **Serwist** (`@serwist/turbopack`), KHÔNG dùng `next-pwa` như dự tính ban đầu vì `next-pwa` không hỗ trợ Turbopack (bundler mặc định của project này). `@serwist/turbopack` biên dịch service worker qua esbuild, không cần hook vào bundler. File nguồn ở [src/app/sw.ts](../src/app/sw.ts) (cần `/// <reference lib="webworker" />` ở đầu file vì tsconfig chính dùng lib "dom", xung đột với kiểu `ServiceWorkerGlobalScope`), route handler compile ở [src/app/serwist/[path]/route.ts](../src/app/serwist/[path]/route.ts), đăng ký qua `SerwistProvider` trong [src/components/providers.tsx](../src/components/providers.tsx).
- Đã cập nhật `src/middleware.ts` để các đường dẫn `serwist`, `manifest.webmanifest`, `icons`, `apple-touch-icon.png` không bị chặn bởi màn hình đăng nhập.
- Đã test thực tế bằng curl: `/manifest.webmanifest`, `/icons/icon-192.png`, `/apple-touch-icon.png`, `/serwist/sw.js` đều trả về 200 kể cả khi chưa đăng nhập; đã xác nhận cả 2 meta tag `apple-mobile-web-app-capable` và `mobile-web-app-capable` đều xuất hiện trong HTML.

**Giới hạn đã biết:** chưa test được thật trên iPhone (bấm "Thêm vào màn hình chính", mở app từ icon, kiểm tra chạy standalone không hiện thanh địa chỉ) vì phiên này không có thiết bị/trình duyệt thật để thao tác. Cần tự test sau khi deploy xong Phase 9 (phải có HTTPS thật qua domain mới test được trên iPhone, Add to Home Screen không hoạt động đáng tin cậy qua `http://localhost`).

## Thiết kế lại giao diện (sau khi deploy thành công)

Sau khi xác nhận app chạy ổn trên production, đã thiết kế lại toàn bộ UI cho đẹp và chuyên nghiệp hơn bản MVP ban đầu (vốn chỉ có border đen trắng đơn giản). Design system áp dụng, các phase sau (5, 6, 7) nên theo đúng quy ước này để nhất quán:

- **Màu sắc:** brand color `#4f46e5` (indigo-600, khớp với màu trong manifest/icon PWA đã tạo ở Phase 8), định nghĩa qua CSS variable `--brand`/`--brand-dark` và Tailwind `@theme inline` trong [globals.css](../src/app/globals.css) — dùng `bg-brand`, `text-brand-dark` thay vì hardcode `indigo-600`. Nền trang màu `#f8fafc` (slate-50) thay vì trắng tinh, tạo chiều sâu nhẹ.
- **Đã bỏ dark mode tự động** (media query `prefers-color-scheme`) vì các component chưa có biến thể dark, tránh tình trạng nửa sáng nửa tối khó đọc. Chỉ có một theme sáng duy nhất cho toàn bộ app.
- **Icon:** dùng thư viện `lucide-react` (nhẹ, tree-shakeable, nét line rõ ràng hợp với phong cách tối giản).
- **Card pattern:** `rounded-2xl border border-indigo-950/5 bg-white p-4 shadow-sm shadow-indigo-950/5` — dùng lại pattern này cho mọi khối nội dung (deck card, form, danh sách thẻ) để đồng bộ.
- **Button pattern:** nút chính `rounded-xl bg-brand ... shadow-sm shadow-indigo-300 hover:bg-brand-dark`, nút phụ dạng ghost/icon-only với hover nhẹ `hover:bg-indigo-50`.
- **Input pattern:** `rounded-xl border border-indigo-950/10 ... focus:border-brand focus:ring-2 focus:ring-brand/20`.
- **Màn hình học flashcard** ([study-session.tsx](../src/app/decks/[deckId]/study/study-session.tsx)): thêm hiệu ứng lật thẻ 3D thật (CSS `transform-style: preserve-3d` + `rotateY`, định nghĩa trong `globals.css` bằng class `.flip-card-inner`/`.flip-card-face`), thanh progress bar hiển thị tiến độ phiên học, 4 nút đánh giá đổi từ nút màu đặc sang nền nhạt + icon (X/Frown/Smile/Sparkle) cho tinh tế hơn.
- Đã test lại toàn bộ qua curl với dữ liệu thật sau khi redesign (trang chủ, chi tiết deck, màn hình học đều render đúng nội dung), và chạy lại `npm run verify:srs` xác nhận logic SRS không bị ảnh hưởng.

**Giới hạn đã biết:** không có công cụ xem trước trình duyệt nào kết nối trong phiên này (thử dùng Claude Preview nhưng bị chặn bởi bộ lọc an toàn khi tạo file cấu hình `.claude/launch.json`), nên chưa tự mắt thấy được hiệu ứng lật thẻ 3D và các animation hover chạy mượt thế nào — chỉ xác nhận được cấu trúc HTML/class đúng qua curl. Cần tự mở app thật để đánh giá cảm quan cuối cùng.

## Fix lỗi zoom bàn phím iOS

Safari trên iOS tự động zoom cả trang khi focus vào `<input>`/`<textarea>` có `font-size` nhỏ hơn 16px — toàn bộ input trong app trước đó dùng `text-sm` (14px) nên bị lỗi này. Thay vì sửa từng input (dễ sót, phải nhớ áp dụng cho input thêm sau này), đã thêm rào chắn toàn cục trong [src/app/globals.css](../src/app/globals.css): `input, textarea, select { font-size: max(16px, 1rem); }`. Đồng thời đổi class Tailwind từ `text-sm` sang `text-base` trên các input hiện có để class khớp với kích thước thật render ra.

## Phát âm không có tiếng trên iPhone, và lỗi bàn phím che nửa màn hình trang Luyện tập

### Phát âm không ra tiếng
Nguyên nhân xác nhận qua thực tế: **công tắc im lặng vật lý** của iPhone đang bật (hạt cam hiện ra). iOS tắt tiếng Web Speech API khi bật công tắc này — đây là hành vi mặc định của iOS, không phải lỗi code. Gạt công tắc về chế độ rung chuông là nghe được ngay. Không có cách nào phía web app bỏ qua được công tắc này (khác với app native có thể tự khai báo audio session category để phớt lờ).

### Từ tiếng Anh bị đọc bằng giọng Việt (24/12/2026)
Báo lỗi: trên điện thoại, nút loa đọc từ tiếng Anh bằng giọng tiếng Việt. Hai nguyên nhân:

1. Thẻ lật (`word-flip-card.tsx`) và trang kết quả (`grade-result.tsx`) có hàm `speak` riêng, tạo `SpeechSynthesisUtterance` mà **không đặt `lang`**. Trang khai báo `<html lang="vi">` và điện thoại cài tiếng Việt, nên máy dùng giọng Việt.
2. Kể cả khi đã đặt `lang = "en-US"` (như `speak-button.tsx` cũ), Safari iOS và vài bản Chrome Android vẫn có thể bỏ qua `lang` nếu không gán `voice`.

Cách sửa: mọi chỗ phát âm gọi chung `speak` trong [src/components/speak-button.tsx](../src/components/speak-button.tsx). Hàm này chọn giọng bằng `pickEnglishVoice` ([src/lib/speech.ts](../src/lib/speech.ts), có test): ưu tiên en-US, rồi en-GB, rồi tiếng Anh vùng khác, cùng vùng thì ưu tiên giọng cài trong máy, hiểu cả mã `en_US` của Android. Gán cả `voice` lẫn `lang`. Danh sách giọng của Chrome nạp bất đồng bộ nên có lắng nghe `voiceschanged`; lần bấm đầu tiên khi danh sách còn rỗng thì chỉ có `lang`.

Không tạo `SpeechSynthesisUtterance` riêng ở chỗ khác nữa. Chưa thử trên điện thoại thật. Nếu máy không cài giọng tiếng Anh nào thì vẫn phải vào cài đặt giọng đọc của máy để tải thêm.

### Bàn phím iOS che mất nửa màn hình ở trang Luyện tập
Nguyên nhân: `<html>`/`<body>` trước đó dùng `h-full` (tương đương `height: 100%` ở phần tử gốc, thực chất ăn theo chiều cao viewport "lớn nhất"/layout viewport) — đơn vị này **không tự co lại** khi bàn phím iOS hiện lên, nên nội dung bị bàn phím che mất một phần mà không có cách nào cuộn lên nhìn thấy đúng cách (phải tự cuộn dò).

Đã sửa trong [src/app/layout.tsx](../src/app/layout.tsx): đổi `html`/`body` sang dùng `h-dvh` (dynamic viewport height — đơn vị CSS hiện đại tự động co giãn theo bàn phím/thanh địa chỉ trình duyệt ẩn hiện), và cho `body` tự làm scroll container (`overflow-y-auto`) thay vì để `html`/document cuộn mặc định — giúp Header (`sticky`) và BottomNav (`fixed`) định vị đúng theo viewport thực tế đang hiển thị. Đồng thời bỏ `flex-1` ép căn giữa cứng ở khối câu hỏi trong [quiz-session.tsx](../src/app/decks/[deckId]/quiz/quiz-session.tsx) — trước đó nó cố chiếm hết khoảng trống dọc còn lại rồi căn giữa, khiến ô nhập liệu bị đẩy xuống thấp một cách không cần thiết khi không gian bị bàn phím ăn bớt.

Đã xác nhận qua curl: class `h-dvh` biên dịch đúng thành `height: 100dvh` trong CSS, HTML render ra đúng class mới. Không tự test được hiệu ứng co giãn thật khi bàn phím iOS bật lên (cần thiết bị thật), cần tự thử lại và báo kết quả.

**Cập nhật: `dvh` chưa đủ, vẫn phải cuộn khi bàn phím hiện lên.** Lý do: `dvh` (và mọi đơn vị viewport CSS) trên iOS Safari chỉ co giãn khi thanh địa chỉ ẩn/hiện, KHÔNG co giãn khi bàn phím ảo bật lên — đây là giới hạn riêng, đã biết của WebKit, không phải lỗi cấu hình. Giải pháp đúng: dùng **Visual Viewport API** (`window.visualViewport`), API này báo đúng vùng hiển thị thực tế kể cả khi có bàn phím.

Đã thêm [src/components/viewport-height-fix.tsx](../src/components/viewport-height-fix.tsx): component client rỗng (không render gì), chỉ chạy side-effect theo dõi sự kiện `resize` của `visualViewport`, gán chiều cao thực tế vào biến CSS `--app-height` trên `document.documentElement`. `html`/`body` trong [layout.tsx](../src/app/layout.tsx) đổi từ `h-dvh` sang `h-[var(--app-height)]` (Tailwind arbitrary value tham chiếu biến CSS). Có fallback `--app-height: 100dvh` trong `globals.css` phòng khi JS chưa kịp chạy hoặc bị tắt.

Thêm phòng hờ ở ô nhập của trang Luyện tập: `onFocus` gọi `scrollIntoView({ block: "center" })` sau 300ms (đợi animation bàn phím chạy xong mới cuộn, gọi ngay lúc focus sẽ cuộn sai vị trí vì layout chưa kịp co lại).

**Giới hạn đã biết:** vẫn không tự test được trên thiết bị thật (cần iPhone thật, bàn phím ảo không mô phỏng được qua curl/code review). Đây là lần thử fix thứ 2 cho cùng vấn đề — nếu vẫn còn lỗi sau khi deploy, cần debug trực tiếp bằng Safari Web Inspector kết nối từ Mac (Settings > Safari > Advanced > Web Inspector trên iPhone, rồi Safari trên Mac > Develop > tên iPhone) để xem chính xác layout đang tính toán sai ở đâu, thay vì đoán tiếp.

## Quy ước giao diện của màn Học từ vựng (US-02)

Các quy ước dưới đây áp dụng cho mọi màn có nhiều bước hoặc có bài làm, không riêng `/vocabulary`.

### Thanh bước
- Màn học chia ba bước **Từ vựng · Bài tập · Kết quả**, dựng trong [study-steps.tsx](../src/app/vocabulary/components/study-steps.tsx). Bước đang mở tô nền `brand`, bước chưa mở được thì `disabled` chứ không ẩn đi, để người học biết trước luồng có mấy bước.
- Bước nào đang mở nằm trong URL (`/vocabulary?session=...&step=...`), không nằm trong state. Nhờ vậy bấm quay lại, mở lại app hay chia sẻ đường dẫn đều về đúng chỗ, và trang chi tiết chỉ cần trỏ `?session=...&step=exercise` là mở được bài đang làm dở.

### Thẻ lật dùng chung
- Thẻ lật của từ vựng dùng lại đúng các class `.flip-card-inner`, `.is-flipped`, `.flip-card-face`, `.flip-card-back` đã có sẵn trong [globals.css](../src/app/globals.css) cho màn ôn flashcard. Không viết bộ CSS lật thứ hai.
- Đã thêm `@media (prefers-reduced-motion: reduce) { .flip-card-inner { transition: none; } }`. Người bật giảm chuyển động thì thẻ đổi mặt ngay, không xoay.
- Thẻ cao cố định `h-72`, mặt sau dài hơn thì cuộn bên trong thẻ. Nút loa gọi `event.stopPropagation()`, nếu không thì mỗi lần nghe phát âm là thẻ lật theo.
- Băng trượt ([word-carousel.tsx](../src/app/vocabulary/components/word-carousel.tsx)) dùng `snap-x snap-mandatory overflow-x-auto`, chỉ số thẻ hiện tại đọc từ sự kiện cuộn. Không thêm thư viện carousel.

### Nút ghim đáy
- Nút hành động chính của một bước dài (Nộp bài) ghim ở đáy màn hình, cách đáy đúng `calc(4rem + env(safe-area-inset-bottom))`: `4rem` cho thanh tab dưới, phần còn lại cho vạch home của iPhone. Dùng lại con số này cho mọi nút ghim đáy sau này.
- Ô nhập luôn render tối thiểu 16px vì rào chắn chống zoom trong `globals.css`. Khi xếp nhiều ô trên một hàng phải tính trước chiều rộng, `text-xs` không có tác dụng.

### Hỏi xác nhận không dùng hộp thoại của trình duyệt
- Khi nộp bài còn câu trống, app hiện một khối xác nhận ngay trong trang ("Còn N câu chưa làm, vẫn nộp bài?"), không gọi `window.confirm`. App chạy toàn màn hình trên iPhone nên hộp thoại mặc định của Safari trông lạc lõng và có lúc bị thanh hệ thống che.

### Trạng thái chờ và lỗi
- [ai-waiting.tsx](../src/app/vocabulary/components/ai-waiting.tsx) hiện khung chờ đúng hình dạng phần sắp hiện, kèm số giây đã chờ. Mọi nút gửi yêu cầu AI bị khoá trong lúc chờ.
- Lỗi hiện bằng tiếng Việt kèm nút **Thử lại** gửi lại đúng yêu cầu vừa hỏng.

### Đọc localStorage mà không lệch hydrate
- Bản nháp bài làm ([vocab-draft.ts](../src/lib/vocab-draft.ts)) đọc qua `useSyncExternalStore` với `getServerSnapshot` trả `null`. Đây là cách duy nhất được dùng trong repo này để đọc `localStorage`, vì lint của React Compiler cấm `setState` trong `useEffect` (bẫy số 4 trong `AGENTS.md`).
