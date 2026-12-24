# Học từ vựng với Cloudflare Workers AI

Trang `/vocabulary`: tạo bài học và chấm bài bằng model, có code kiểm tra bao quanh.

## Tối ưu tốc độ phản hồi của trang Học từ vựng (Cloudflare Workers AI)

Trang `/vocabulary` dùng model miễn phí `@cf/google/gemma-4-26b-a4b-it`, thời gian chờ tạo bài và chấm bài rất lâu. Mục tiêu là giảm số token model phải sinh ra và số lần gọi model mà không làm giảm chất lượng bài học hay chất lượng chấm.

### Những thay đổi đã làm
- [src/lib/cloudflare-ai.ts](../src/lib/cloudflare-ai.ts): tách riêng lớp gọi Cloudflare. Model Gemma 4 bật chế độ suy luận (thinking) theo mặc định, sinh thêm rất nhiều token ẩn trước khi trả lời, nên mọi request đều gửi `chat_template_kwargs: { enable_thinking: false }`. Dùng `max_completion_tokens` thay cho `max_tokens` đã bị Cloudflare đánh dấu deprecated, và đặt `temperature` riêng cho từng tác vụ (0.7 khi tạo bài, 0.2 khi chấm).
- Mỗi yêu cầu chỉ gọi model tối đa hai lần. Trước đây trường hợp xấu nhất là bốn lần nối tiếp, và lần sửa còn gửi lại cả prompt gốc kèm khối JSON hỏng. Giờ lần gọi lại chỉ kèm lý do cụ thể bị loại.
- [src/lib/vocab-types.ts](../src/lib/vocab-types.ts): `normalizeLesson` tự sửa các lỗi định dạng nhỏ mà model hay mắc (đáp án dạng `"2"` hay `"C"`, lựa chọn có sẵn tiền tố `A.`, câu điền từ dùng `_____` hoặc quên đục lỗ, mảng thừa phần tử) để không phải gọi lại model chỉ vì chúng. `checkLesson` trả về danh sách lỗi cụ thể để làm lý do khi cần gọi lại.
- [src/lib/vocab-grading.ts](../src/lib/vocab-grading.ts): Part 1 chấm hoàn toàn bằng code, lời giải thích lấy từ trường `explanation` đã sinh lúc tạo bài. Part 2 khớp đáp án sau khi chuẩn hoá thì đúng luôn, bỏ trống thì sai luôn, chỉ câu có trả lời nhưng lệch đáp án mới gửi AI xét biến thể hợp lệ. Part 3 câu bỏ trống được 0 điểm ngay, không gửi AI. Tổng điểm do code cộng thay vì để AI tự cộng.
- [src/app/api/vocabulary/route.ts](../src/app/api/vocabulary/route.ts): prompt tạo bài ghi rõ giới hạn độ dài từng trường và yêu cầu câu hỏi thứ i của mỗi phần kiểm tra đúng từ thứ i, khớp với giao diện vốn hiển thị "Dùng từ words[i]" cho đề viết. Prompt chấm chỉ gửi những câu cần AI đánh giá, không gửi lại cả bài học. Danh sách từ đã học: xem mục "Chống lặp từ khi sinh bài mới" ở cuối file (đã thay cách cũ 100 từ trong prompt, 500 từ để kiểm tra).
- (Từ 24/12/2026 server tự đọc danh sách từ database, client không gửi `learned` nữa.) Quy ước thứ tự của `learned`: **từ mới nhất đứng đầu**, giống thứ tự sắp giảm dần theo thời gian học khi đọc từ database, nên server cắt từ đầu mảng. Trước đây client gửi theo thứ tự thời gian (cũ nhất đứng đầu) trong khi server cũng cắt từ đầu, tức là giữ lại những từ cũ nhất. Nơi nào cung cấp danh sách này về sau cũng phải giữ đúng quy ước, nếu không lỗi sẽ không báo gì mà AI cứ lặp lại từ vừa học.
- Bỏ hẳn `debugCurl` khỏi phản hồi API và khỏi giao diện. Chuỗi đó chứa Cloudflare account ID trong URL cùng toàn bộ prompt, không nên gửi xuống trình duyệt.
- Hằng số dùng chung nằm trong `vocab-types.ts`: `ITEMS_PER_PART` (5 câu mỗi phần), `OPTIONS_PER_QUESTION`, `WRITING_MAX_SCORE`. Component và script đều đọc từ đây, không viết lại số.
- [src/app/vocabulary/vocabulary-client.tsx](../src/app/vocabulary/vocabulary-client.tsx): sửa điểm Part 3 hiển thị `/20` thành `/10` cho khớp thang chấm, và gửi `learned` theo đúng quy ước từ mới nhất đứng đầu.

### Lưu ý
- JSON mode (`response_format`) có trong schema API của model nhưng Gemma 4 không nằm trong danh sách model hỗ trợ chính thức của Cloudflare, nên chưa dùng. Nếu thử sau này thì vẫn phải giữ bước kiểm tra bằng code.
- Hình dạng `VocabGrade` trả về cho client giữ nguyên, lịch sử cũ trong `localStorage` vẫn đọc được.

### Đã kiểm tra
`npm run build` thành công, `/api/vocabulary` và `/vocabulary` vẫn là `ƒ (Dynamic)`. ESLint sạch trên các file mới sửa. Script thử riêng xác nhận phần chuẩn hoá bài học, tách JSON khỏi phản hồi lẫn chữ, chấm Part 1 và Part 2 bằng code, ghép kết quả AI theo id và cộng tổng điểm đều đúng. Chưa đo thời gian phản hồi thật với Cloudflare vì máy phát triển không có `CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_API_TOKEN`.

## Test tự động và log cho lớp gọi AI

Phần gọi model và phần chấm bài giờ có test chạy bằng `npm run test`, nằm cạnh code nguồn trong `src/lib/*.test.ts`. Test không gọi Cloudflare thật mà thay `fetch` bằng phản hồi giả, nên chạy nhanh, miễn phí và chạy được trên mọi máy.

- [vocab-grading.test.ts](../src/lib/vocab-grading.test.ts): điểm từng phần do `summarizeGrade` cộng, `countAnswered` đếm câu đã làm, `scoreTone` chia mức điểm.
- [vocab-practice.test.ts](../src/lib/vocab-practice.test.ts): `acceptPracticeExercises` ghép từ gốc với bài tập AI, bỏ qua `words` do AI tự chế, báo đúng tên trường khi thiếu câu.
- [vocab-session.test.ts](../src/lib/vocab-session.test.ts): `parseSessionDetail` đọc dữ liệu hỏng mà không ném lỗi, chỉ bật cờ `lessonBroken` hoặc `gradeBroken`.
- [vocab-history.test.ts](../src/lib/vocab-history.test.ts), [date.test.ts](../src/lib/date.test.ts): nhóm lịch sử theo ngày và mốc nửa đêm giờ Việt Nam.
- [vocab-draft.test.ts](../src/lib/vocab-draft.test.ts): đọc và ghi bản nháp bài làm trong `localStorage`.

Phần gọi Cloudflare (`cloudflare-ai.ts`) và phần chuẩn hoá bài học (`vocab-types.ts`) hiện còn kiểm bằng hai script `npm run verify:vocab` và `npm run verify:grading`, chưa có test `node:test` đi kèm. Đây là việc còn nợ, đã ghi trong `PLAN.md`.

Mỗi lần gọi `askJson` ghi đúng một dòng log dạng `[ai] {...}` gồm tên tác vụ (`lesson` hoặc `grading`), kết quả (`ok`, `fallback`, `failed`, `error`), tổng thời gian, và từng lần gọi model với thời gian, số token, có bị cắt cụt hay không, lý do bị loại. Log cố tình không chứa prompt hay bài làm của học viên. Trên server xem bằng:

```bash
docker compose logs app | grep '\[ai\]'
```

## Bài luyện tập lại từ một buổi học cũ (US-02)

Từ trang chi tiết một buổi học, người học bấm **Tạo bài luyện tập** để xin một bộ câu hỏi mới cho đúng năm từ của buổi đó.

- Client chỉ gửi `{ action: "practice", sessionId }`. Server tự đọc buổi gốc theo `userId` của phiên đăng nhập, nên không ai xin được bài luyện tập cho buổi học của người khác, và client cũng không thể tự đặt nội dung bài học.
- **AI chỉ sinh phần bài tập**: `multipleChoice`, `fillBlanks`, `writingPrompts`. Năm từ được code ghép lại nguyên văn từ buổi gốc trong `acceptPracticeExercises`, nếu model tự ý trả về `words` thì phần đó bị bỏ qua. Cách này giảm số token phải sinh và bảo đảm bộ từ không bị đổi.
- **Tiêu đề do code đặt**, không nhờ AI. `practiceTitle()` ghép thành `Luyện tập: <tiêu đề gốc>` và không cộng dồn tiền tố khi luyện tập lại một bài vốn đã là bài luyện tập.
- Câu hỏi của buổi gốc được gửi kèm trong khối `DATA` để model tránh ra lại đúng câu cũ. Prompt luyện tập cố tình **không** có câu cấm dùng từ đã học, vì luyện tập chính là dùng lại từ cũ.
- Kết quả vẫn đi qua `normalizeLesson` rồi `checkLesson` trong hàm `accept` của `askJson`, dùng chung cơ chế gọi lại tối đa một lần.
- Bài luyện tập lưu thành một buổi học mới, trỏ về buổi gốc bằng cột `practiceOfId` của `VocabSession`. Cột này cố ý không khai báo quan hệ khoá ngoại, để xoá buổi gốc không kéo theo bài luyện tập.
- `startSession` vẫn `upsert` từ đã học theo `(userId, termKey)`, nên luyện tập lại năm từ cũ **không sinh thẻ trùng** trong bộ "Từ vựng hằng ngày", chỉ cập nhật `lastSeenAt`. Điều này được kiểm trong `npm run verify:vocab`.

Chi tiết đặc tả và các quyết định của chủ dự án nằm trong [US-02](US-02-giao-dien-hoc-tu-vung.md).

## Đồng hồ làm bài và thống kê

### Đồng hồ đếm thời gian làm bài
- Đồng hồ hiện ở thanh tiến độ phía trên bài tập ([exercise-timer.tsx](../src/app/vocabulary/components/exercise-timer.tsx)), chỉ khi buổi học chưa chấm. Nó đếm lên, không đếm ngược, vì mục đích là để người học tự theo dõi tốc độ chứ không phải giới hạn thời gian.
- **Chỉ đếm lúc màn làm bài đang mở và đang hiện trên màn hình.** Quay lại bước xem từ, khoá máy hay chuyển app (`visibilitychange`) đều làm đồng hồ dừng. Thời gian chờ AI chấm cũng không tính: số đo được chốt ngay lúc bấm nộp.
- Số đo ghi vào `localStorage` mỗi giây dưới khoá `vocab-timer-v1-<sessionId>`, nên tải lại trang thì chạy tiếp từ chỗ cũ. **Chỉ lưu phần đã cộng dồn, không lưu mốc bắt đầu**, để app bị tắt ngang thì lần sau không bị cộng thêm cả khoảng thời gian app đóng.
- Lúc nộp bài, `readDurationSec` đọc số giây rồi gửi kèm `recordGrade`. Server kiểm lại bằng `sanitizeDurationSec` (số nguyên từ 1 giây đến 6 giờ), giá trị sai thì bỏ qua chứ không làm hỏng việc lưu điểm. Lưu xong thì `finishExerciseTimer` xoá số đo và chặn đồng hồ còn gắn trên màn hình ghi lại.
- Kết quả lưu vào cột `VocabSession.durationSec` (giây, có thể rỗng). Nạp lại kết quả chấm từ AI bên ngoài cho một buổi đã chấm thì giữ số đo cũ, không ghi đè bằng rỗng.
- Phần tính toán thuần nằm trong [vocab-timer.ts](../src/lib/vocab-timer.ts), có test trong `vocab-timer.test.ts`.

### Trang thống kê `/vocabulary/stats`
- Vào từ nút **Thống kê** cạnh tiêu đề "Lịch sử học". Chỉ tính các buổi đã chấm.
- Gồm bốn ô số (bài đã chấm, điểm trung bình kèm điểm cao nhất, từ đã học, tổng thời gian làm bài), biểu đồ đường điểm của 20 bài gần nhất, thanh tỉ lệ điểm theo từng phần (Chọn đáp án /25, Điền từ /25, Đặt câu /50), biểu đồ cột số phút làm bài mỗi ngày trong 14 ngày, và bảng số liệu thu gọn ở cuối trang.
- Mọi phép tính nằm trong [vocab-stats.ts](../src/lib/vocab-stats.ts) (`buildVocabStats`, có test). Điểm từng phần tính lại bằng `summarizeGrade` từ `gradeJson`, kết quả chấm hỏng thì chỉ bị bỏ khỏi phần này. Mốc ngày theo giờ Việt Nam.
- **Biểu đồ vẽ tay bằng SVG**, không thêm thư viện biểu đồ, để bundle nhỏ trên PWA. Biểu đồ đo bề ngang thật bằng `ResizeObserver` rồi vẽ đúng số pixel, nên nét và chữ không co giãn. Mỗi biểu đồ chỉ có một chuỗi số liệu nên chỉ dùng màu brand, không cần chú thích màu. Chạm hoặc rê chuột để xem số liệu từng điểm.
- Các buổi làm trước khi có đồng hồ không có số đo thời gian, nên điểm trung bình thời gian chỉ tính trên các bài có đo, và biểu đồ thời gian hiện lời nhắc thay vì một biểu đồ trống khi 14 ngày qua chưa có số đo.

## Chống lặp từ khi sinh bài mới (24/12/2026)

Báo lỗi: từ "postpone" xuất hiện trong ba bài học khác nhau. Tìm ra bốn chỗ hở cùng lúc:

1. **So trùng quá chặt.** Khoá so là `normalizeTerm`, chỉ gộp hoa thường và khoảng trắng. "postponed", "to postpone", "postpone (v.)" đều lọt qua bước kiểm tra, rồi còn được lưu thành dòng riêng trong `VocabLearnedWord`, nên lần sau cũng không chặn được.
2. **Hết lượt gọi thì dùng luôn bản trùng.** Sinh bài chỉ được gọi model hai lần, lần hai vẫn trùng thì bài có từ cũ được dùng mà không báo gì.
3. **Prompt chỉ kèm 100 từ gần nhất.** Khi lịch sử dài hơn, model không còn thấy các từ cũ và hay quay lại những từ quen thuộc của chủ đề công sở.
4. **Danh sách loại trừ do client gửi lên.** Lấy từ props lúc mở trang, nên có thể cũ.

Cách sửa:

- [src/lib/vocab-dedupe.ts](../src/lib/vocab-dedupe.ts): `termRootKey` đưa từ về gốc thô (bỏ ngoặc, bỏ "to"/mạo từ đứng đầu, đổi gạch nối thành khoảng trắng, bỏ đuôi -s, -es, -ies, -ed, -ing, -e và phụ âm đôi). Khoá này **chỉ dùng để so**, không lưu vào database: `termKey` vẫn là `normalizeTerm` để các dòng cũ còn khớp. Chấp nhận vài cặp như "meet" và "meeting" bị coi là trùng.
- `acceptNewLesson` gom mọi từ trùng qua các lần gọi để lời nhắc lần sau liệt kê đủ.
- `askJson` có thêm tuỳ chọn `maxAttempts` (mặc định vẫn 2). Riêng sinh bài mới dùng 3, lần thứ ba chỉ chạy khi hai lần đầu vẫn trùng. Hết ba lần vẫn trùng thì vẫn dùng bản dự phòng, vì bài học không hỏng.
- Route `/api/vocabulary` tự đọc 2000 từ gần nhất từ database, đưa 300 từ vào prompt. Client không gửi `learned` nữa.
- Prompt nói rõ không dùng dạng khác hay cụm từ dựng quanh từ đã học.
- `findDuplicateTerms` (cảnh báo khi nạp bài từ ngoài) cũng so theo gốc từ, cho hai đường nhất quán.

Lưu ý: bài **luyện tập lại** cố ý dùng lại đúng năm từ của buổi gốc, nên trong lịch sử một từ vẫn có thể hiện nhiều lần nếu đã luyện lại. Đó không phải lỗi.

Chưa kiểm chứng với model thật vì máy dev không có token Cloudflare, và chưa dọn các dòng `VocabLearnedWord` trùng gốc đã lưu trên production (chúng không gây hại, chỉ làm danh sách loại trừ dài thêm).
