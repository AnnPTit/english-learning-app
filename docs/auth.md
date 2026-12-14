# Đăng nhập và xác thực

Mục đầu tiên là cách đang chạy hiện tại. Các mục sau là lịch sử, giữ lại để hiểu vì sao code có hình dạng như bây giờ.

## Thêm màn đăng nhập cho app học tiếng Anh

Từ đầu app chạy không có lớp xác thực nào, mọi request đều được coi là của user ADMIN duy nhất trong database, trong khi app vẫn mở ra internet qua Cloudflare Tunnel. Ai biết tên miền là xem và sửa được dữ liệu. Đây cũng là điều kiện phải xử lý trước khi ghép thêm app thu chi vào cùng tên miền, vì phần thu chi không được thừa hưởng tình trạng này.

### Cách làm
Phiên đăng nhập là một cookie có chữ ký, không thêm thư viện ngoài và không có bảng session trong database.

- [src/lib/auth.ts](../src/lib/auth.ts): nội dung phiên chỉ gồm id người dùng và thời điểm hết hạn, kèm chữ ký HMAC SHA-256 để máy chủ biết chuỗi đó do chính mình phát ra. Toàn bộ file dùng Web Crypto chứ không dùng module `crypto` của Node, nhờ vậy cùng một đoạn mã chạy được cả trong file proxy chạy ở môi trường Edge lẫn trong Server Action. File này cố tình không import Prisma, vì proxy nạp nó ở mỗi request và kéo client database vào sẽ làm proxy không chạy được.
- [src/proxy.ts](../src/proxy.ts): chặn mọi đường dẫn với khách chưa đăng nhập. Đặt ở đây thay vì kiểm tra trong từng page, để trang mới thêm sau này mặc định đã được bảo vệ. Danh sách mở gồm `/login`, `/api/session/clear` (xem mục "Phiên trỏ tới người dùng đã bị xoá"), `/api/health` cho healthcheck của Docker, `/api/notify` vốn đã có lớp bảo vệ riêng bằng `x-notify-secret`, cùng `/manifest.webmanifest` và `/serwist` của phần PWA.
- [src/lib/current-user.ts](../src/lib/current-user.ts): `getCurrentUser` giữ nguyên chữ ký hàm nên hơn hai mươi chỗ gọi sẵn có không phải sửa gì, chỉ đổi phần thân từ "lấy user ADMIN đầu tiên" sang "đọc phiên, không có thì chuyển về `/login`". Thêm `getSessionUser` trả về `null` cho layout dùng.
- [src/app/login/](../src/app/login/): màn đăng nhập cùng hai Server Action `signIn` và `signOut`. Form hoạt động được cả khi JavaScript chưa kịp tải, nhờ progressive enhancement sẵn có của Server Action.
- [src/app/layout.tsx](../src/app/layout.tsx): thanh trên và thanh tab dưới chỉ hiện khi đã đăng nhập. Nhờ vậy màn đăng nhập dùng chung layout mà vẫn trống trải, không phải tách route group riêng.
- [src/components/header.tsx](../src/components/header.tsx): thêm nút đăng xuất kèm tên người dùng.

### Vài điểm đáng nhớ
- Next.js 16 đổi tên `middleware` thành `proxy`, file cũ vẫn chạy nhưng build in ra cảnh báo deprecated. Đã đặt thẳng tên mới là `src/proxy.ts` với hàm export tên `proxy`.
- Khi email không tồn tại, `signIn` vẫn đem mật khẩu so với một hash bcrypt cố định. Nếu không, thời gian trả lời của hai trường hợp khác nhau và người lạ dựa vào đó đoán được email nào có trong hệ thống.
- Có bộ đếm số lần thử sai giữ trong bộ nhớ tiến trình, tối đa 8 lần cho mỗi email trong 15 phút. Container khởi động lại là mất. Mục đích chỉ là làm chậm việc dò mật khẩu tự động, không phải một lớp chống tấn công đầy đủ.
- Tham số `next` dùng để quay lại đúng trang sau khi đăng nhập được kiểm tra ở cả page lẫn Server Action, và loại riêng chuỗi bắt đầu bằng hai dấu gạch chéo vì trình duyệt coi đó là đường dẫn tuyệt đối sang tên miền khác.

### Phiên trỏ tới người dùng đã bị xoá
Lỗi gặp khi thử tính năng mới trên máy dev: xoá một user khỏi `dev.db` trong lúc trình duyệt vẫn giữ cookie phiên của user đó, sau đó mọi trang báo chuyển hướng quá nhiều lần. Proxy chỉ kiểm tra chữ ký nên coi request là đã đăng nhập và đẩy `/login` về `/`, còn `getCurrentUser` không tìm thấy user nên đẩy `/` về `/login`. Trên production, admin xoá một thành viên đang đăng nhập cũng sẽ gây ra đúng vòng lặp này.

Cách sửa:
- Thêm route handler `GET /api/session/clear` ([route.ts](../src/app/api/session/clear/route.ts)), đường dẫn lưu ở hằng `CLEAR_SESSION_PATH` trong `src/lib/auth.ts` và đã thêm vào danh sách mở của proxy. Route này xoá cookie rồi chuyển về `/login`. Phải dùng route handler vì Server Component không được xoá cookie.
- `getCurrentUser` phân biệt hai trường hợp: không có phiên hợp lệ thì vẫn về `/login` như cũ, còn có phiên hợp lệ mà không còn user thì chuyển tới route xoá cookie.
- Route xoá cookie tự kiểm tra lại phiên qua `resolveStaleSession` trong `src/lib/auth.ts` và chỉ xoá khi phiên hỏng, hết hạn hoặc user không còn tồn tại. Phiên còn tốt thì giữ nguyên và đưa về `/`. Như vậy một đường link lạ trỏ tới route này không đăng xuất được người đang dùng bình thường. Hàm nhận việc tra user dưới dạng tham số, để `auth.ts` vẫn không phải import Prisma.
- Không sửa proxy để tra database, vì proxy chạy ở mỗi request và không được kéo Prisma vào.

### Biến môi trường mới
| Biến | Mô tả |
|------|-------|
| `AUTH_SECRET` | Khoá ký cookie phiên, bắt buộc, tối thiểu 32 ký tự. Đổi khoá đồng nghĩa với đăng xuất tất cả mọi người. |

`SEED_USERS` giữ nguyên tên nhưng đổi vai trò: trước đây chỉ để gắn chủ sở hữu dữ liệu, giờ chính là tài khoản đăng nhập. Chạy lại `prisma db seed` với mật khẩu khác cũng là cách đổi mật khẩu. Trong hai file mẫu `.env.example` và `.env.production.example`, giá trị đã được che bằng ba dấu sao.

### Đã kiểm tra
Chạy bản build thật với database thật, 16 phép thử ở mức HTTP đều đạt: mật khẩu sai và email lạ đều không được cấp phiên, đăng nhập đúng thì cookie trả về có `HttpOnly` và `SameSite=Lax`, có phiên thì mở được `/`, `/todos`, `/todos/stats`, `/decks/new`, cookie bị sửa chữ ký hoặc bị thay id người dùng đều bị đẩy về `/login`, đã đăng nhập mà vào `/login` thì bị đẩy về trang chủ, màn đăng nhập không kèm thanh tab, và `/api/health` vẫn mở cho healthcheck.

## Lịch sử

### Phase 2: Auth và phân quyền (hoàn thành)
NextAuth.js v4 (bản ổn định `4.24.15`, không dùng v5 vì v5 vẫn đang beta) với Credentials provider, mật khẩu hash bằng `bcryptjs` (dùng bản JS thuần thay vì `bcrypt` native để tránh thêm một native module nữa phải build khi đóng Docker, vì đã có `better-sqlite3` rồi). Đã thêm field `passwordHash` và `role` (ADMIN/MEMBER, default MEMBER) vào User, migration `add_user_auth_fields`.

Middleware (`src/middleware.ts`) chặn toàn bộ route trừ `/login`, `/api/auth/*`, `/api/health`, chuyển hướng về `/login` nếu chưa đăng nhập. Lưu ý: dùng `getToken` từ `next-auth/jwt` viết middleware thủ công thay vì re-export `next-auth/middleware` mặc định, vì Next.js 16 không nhận diện đúng cách re-export đó (báo lỗi "must export a function").

Script seed (`prisma/seed.ts`, chạy bằng `npx prisma db seed`) đọc danh sách tài khoản từ biến môi trường `SEED_USERS` (JSON) trong `.env`, không hardcode mật khẩu trong code. **Việc cần làm: sửa lại email/mật khẩu thật trong `.env` trước khi dùng thật** (hiện đang là giá trị mẫu `admin@family.local` / `doi-mat-khau-nay`).

Đã test thực tế toàn bộ luồng bằng curl: truy cập khi chưa đăng nhập bị redirect, đăng nhập đúng mật khẩu nhận session cookie và truy cập được, đăng nhập sai mật khẩu bị từ chối (401).

**Lưu ý cho Phase 9:** biến `NEXTAUTH_URL` trong `.env` hiện đang là `http://localhost:3000`, khi deploy thật phải đổi thành `https://app.web-rtc.cloud`.

## Đơn giản hóa đăng nhập: access key thay cho email/mật khẩu (ĐÃ BỊ THAY THẾ — xem mục "Bỏ hoàn toàn đăng nhập" ở cuối file)

Vì chỉ một mình bạn dùng app, đã bỏ hẳn đăng nhập email/mật khẩu, thay bằng một mã khóa đơn (access key) để giảm phiền phức — nhưng **không bỏ xác thực hoàn toàn**, vì app đang public ra cả internet qua Cloudflare Tunnel (`app.web-rtc.cloud`), ai biết domain cũng truy cập được nếu không có gì chặn.

- [src/lib/auth.ts](../src/lib/auth.ts): chỉ còn 1 `CredentialsProvider` id `access-key` — so khớp `ACCESS_KEY` trong biến môi trường bằng `timingSafeEqual` (so sánh an toàn trước tấn công timing), nếu đúng thì tự động đăng nhập dưới danh nghĩa user có `role: ADMIN` đầu tiên trong DB (giữ nguyên toàn bộ model dữ liệu Deck/Todo gắn theo `userId` mà không cần sửa schema). Đã xóa provider email/mật khẩu và import `bcrypt` không dùng nữa (file `prisma/seed.ts` vẫn giữ `bcrypt` vì cột `passwordHash` trong DB vẫn `NOT NULL`, chỉ là cột này không còn dùng để đăng nhập nữa).
- Session kéo dài `maxAge: 180 ngày` thay vì mặc định của NextAuth, nên gần như không phải đăng nhập lại.
- [src/app/login/page.tsx](../src/app/login/page.tsx): chỉ còn 1 ô nhập mã khóa, không còn email/mật khẩu.
- Thêm biến môi trường `ACCESS_KEY` vào `.env`, `.env.example`, `.env.production.example`.

**Việc cần làm trên server:** thêm `ACCESS_KEY` vào `.env.production` (chọn một chuỗi dài, khó đoán — không dùng giá trị ngắn như lúc test local) rồi `docker compose up -d` để nạp lại env, sau đó dùng mã khóa đó để đăng nhập thay vì email/mật khẩu cũ.

Đã test qua curl: sai mã khóa bị từ chối (401), đúng mã khóa đăng nhập thành công và truy cập được trang chủ, trang `/login` chỉ còn hiện đúng 1 ô "Mã khóa".

## Bỏ hoàn toàn đăng nhập (thay thế access-key ở trên)

Sau khi dùng thử access-key, quyết định bỏ hẳn luôn — chấp nhận rủi ro app public ra internet không còn lớp bảo vệ nào, có thể thêm lại sau nếu cần.

**Đã xóa hoàn toàn:** `src/middleware.ts`, `src/lib/auth.ts`, `src/app/login/`, `src/app/api/auth/`, `src/types/next-auth.d.ts`, `src/components/sign-out-button.tsx`, dependency `next-auth`. Các biến môi trường `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `ACCESS_KEY` không còn cần thiết, đã xóa khỏi `.env`, `.env.example`, `.env.production.example` (server thật cũng nên xóa các biến này khỏi `.env.production` cho gọn, dù để thừa cũng không sao vì không còn code nào đọc tới).

**Giữ nguyên model dữ liệu** (`User`, `Role`, `passwordHash`) để dễ thêm lại đăng nhập sau này nếu cần — chỉ bỏ lớp xác thực, không đổi schema. Thêm [src/lib/current-user.ts](../src/lib/current-user.ts): hàm `getCurrentUser()` (bọc `React.cache()` để dedupe query trong cùng 1 request) lấy thẳng user có `role: ADMIN` đầu tiên trong DB, dùng thay cho `getServerSession()` ở mọi nơi (trang chủ, chi tiết deck, trang học, trang todos, và các Server Actions).

Header bỏ avatar/tên/nút đăng xuất (không còn ý nghĩa gì khi chỉ có 1 user cố định), chỉ còn logo + tên app. `BottomNav` bỏ check `useSession()`, luôn hiển thị.

**Bug phát hiện sau khi bỏ auth — lặp lại đúng bài học ở Phase 2:** sau khi bỏ `getServerSession()` (vốn đọc cookie nên luôn ép trang phải render động), Next.js tự coi `/` và `/todos` là có thể prerender tĩnh lúc build (do không còn tín hiệu "dynamic" nào), xác nhận qua build log đổi từ `ƒ (Dynamic)` sang `○ (Static)`. Nếu không sửa, dữ liệu deck/todo sẽ bị đóng băng từ lúc build mãi mãi. Đã thêm `export const dynamic = "force-dynamic";` vào [src/app/page.tsx](../src/app/page.tsx) và [src/app/todos/page.tsx](../src/app/todos/page.tsx) để khắc phục (cách này lần trước từng thất bại vì xung đột với `cacheComponents`, nhưng giờ `cacheComponents` đã tắt từ Phase 2 nên hoạt động bình thường). Các trang có route động như `/decks/[deckId]` tự động đã là dynamic sẵn (không cần thêm), `/decks/new` không đọc DB nên để tĩnh là đúng, không cần sửa.

**Bài học chung cho các phase sau:** mỗi khi thêm một trang/route mới có đọc dữ liệu từ DB, phải kiểm tra lại route đó trong build log có bị đánh dấu `○ (Static)` một cách sai lầm không — đây là lỗi dễ tái diễn nhất trong project này (đã xảy ra 2 lần).

Đã test qua curl: `/`, `/todos`, `/decks/new` đều truy cập trực tiếp được (HTTP 200, không còn redirect về `/login` vì `/login` đã không còn tồn tại), dữ liệu trang chủ hiển thị đúng. Chạy lại `verify:srs` xác nhận không ảnh hưởng tính năng Flashcard.
