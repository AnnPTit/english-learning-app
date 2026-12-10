# Flashcard, SRS, phát âm và luyện tập

Bộ từ, thẻ, thuật toán SM-2, màn hình học, phát âm, luyện tập và IPA.

### Phase 3: Data model và thuật toán SRS (hoàn thành)
Model Deck (bộ từ, `isPublic` để phân biệt deck chung cả nhà do admin tạo hay deck riêng của từng user), Card (term, meaning, example), ReviewLog. Vì deck có thể dùng chung, `ReviewLog` lưu trạng thái SM-2 theo từng cặp (user, card) chứ không phải theo card — mỗi người trong nhà học chung một deck nhưng tiến độ ôn tập độc lập nhau.

Thuật toán SM-2 thuần hàm ở [src/lib/srs.ts](../src/lib/srs.ts) (`reviewCard`), lớp truy vấn ở [src/lib/decks.ts](../src/lib/decks.ts) (`getDueCards`, `submitReview`). 4 nút đánh giá trên UI (Quên/Khó/Dễ/Rất dễ) ánh xạ sang quality score 0/3/4/5 của SM-2 qua `RATING_TO_QUALITY`.

Đã viết [scripts/verify-srs.ts](../scripts/verify-srs.ts) (chạy bằng `npm run verify:srs`) test trực tiếp trên database thật: tạo deck/card thật, ôn thử với nhiều mức đánh giá, kiểm tra interval/easeFactor/repetition khớp đúng công thức SM-2 chuẩn, kiểm tra thẻ quá hạn mới hiện lại trong danh sách cần ôn, dọn dữ liệu test sau khi xong. Nên giữ lại script này để chạy kiểm tra hồi quy khi sửa thuật toán ở các phase sau.

### Phase 4: Giao diện học Flashcard (mobile first) (hoàn thành)
- `/` : trang chủ liệt kê deck thấy được (của mình + deck chung public), hiện số thẻ và số thẻ cần ôn hôm nay.
- `/decks/new` : tạo deck mới.
- `/decks/[deckId]` : xem danh sách thẻ, thêm từ mới, xóa từ (chỉ chủ deck hoặc ADMIN mới sửa được, kiểm tra qua `assertCanEditDeck` trong [src/app/decks/actions.ts](../src/app/decks/actions.ts)).
- `/decks/[deckId]/study` : màn hình học — Server Component lấy thẻ đến hạn (`getDueCards`), truyền vào Client Component [study-session.tsx](../src/app/decks/[deckId]/study/study-session.tsx) xử lý lật thẻ và 4 nút đánh giá, gọi thẳng Server Action `submitReviewAction` (không qua form, gọi trực tiếp trong `startTransition`).
- Thêm `Header` (hiện tên user + nút đăng xuất) vào layout gốc, chỉ hiện khi đã đăng nhập.

Đã test thực tế qua curl: route lồng nhau (`/decks/new`, `/decks/[id]`) đều bị middleware chặn đúng khi chưa đăng nhập; sau khi login, tạo deck/card trực tiếp trong DB rồi curl lại `/`, `/decks/[id]`, `/decks/[id]/study` xác nhận hiển thị đúng dữ liệu (tên deck, số thẻ, số thẻ cần ôn, nội dung từng thẻ, màn hình học hiện đúng thẻ đầu tiên).

**Giới hạn đã biết:** chưa test được tương tác thật trong trình duyệt (bấm lật thẻ, bấm nút đánh giá) vì không có công cụ điều khiển trình duyệt nào đang kết nối trong phiên này — phần này chỉ được xác nhận qua đọc code và test SSR tĩnh. Nên tự mở app thử trên điện thoại/máy tính và báo lại nếu có lỗi khi bấm nút thật.

## Phát âm và luyện tập từ vựng (hoàn thành Phase 6, phạm vi đổi theo yêu cầu thực tế)

Yêu cầu ban đầu của Phase 6 trong kế hoạch là "trắc nghiệm ngữ pháp", nhưng khi thực hiện thực tế người dùng yêu cầu cụ thể hơn: phát âm từ vựng + 2 dạng bài fill-in-the-blank (không phải trắc nghiệm). Đánh dấu hoàn thành Phase 6 với phạm vi này.

### Phát âm
[src/components/speak-button.tsx](../src/components/speak-button.tsx): dùng **Web Speech API** (`SpeechSynthesisUtterance`) có sẵn trong trình duyệt (kể cả Safari iOS), không cần dịch vụ TTS bên ngoài hay API key, không tốn phí, không cần cấu hình gì thêm trên server. Giới hạn: chất lượng giọng đọc phụ thuộc vào engine TTS của từng thiết bị/trình duyệt, không kiểm soát được giọng chính xác như dịch vụ TTS trả phí (Google/Amazon Polly...).

Đã gắn nút phát âm ở 3 chỗ: danh sách thẻ trong trang quản lý deck, mặt trước thẻ flashcard lúc ôn tập ([src/app/decks/[deckId]/study/study-session.tsx](../src/app/decks/[deckId]/study/study-session.tsx)), và màn hình luyện tập dạng nghe.

**Thay đổi cấu trúc khi thêm nút phát âm vào flashcard:** vùng lật thẻ trước đó là một thẻ `<button>` bao trọn cả mặt trước/sau — lồng thêm `<button>` phát âm bên trong sẽ là HTML không hợp lệ (button trong button) và gây xung đột sự kiện click. Đã đổi vùng lật thẻ từ `<button>` sang `<div role="button" tabIndex={0}>` với `onKeyDown` xử lý Enter/Space (giữ đúng accessibility), nút phát âm đặt làm phần tử anh em (sibling) định vị `absolute` đè lên góc trên, không còn xung đột sự kiện.

### Trang luyện tập (`/decks/[deckId]/quiz`)
Hoàn toàn chạy phía client (không cần Server Action nào) — dùng toàn bộ thẻ trong deck (không lọc theo lịch SRS như trang Ôn tập, vì đây là công cụ luyện tập bổ trợ chứ không phải một phần chu trình spaced repetition).

- [quiz-session.tsx](../src/app/decks/[deckId]/quiz/quiz-session.tsx): màn hình chọn dạng bài → làm bài → kết quả.
- 2 dạng bài: **Nghe điền từ** (phát âm tự động khi hiện câu hỏi, gõ lại từ nghe được) và **Nhìn nghĩa điền từ** (hiện nghĩa tiếng Việt, gõ từ tiếng Anh tương ứng).
- Chấm đúng/sai bằng so khớp chuỗi (bỏ qua hoa/thường và khoảng trắng thừa), không có fuzzy-match cho lỗi gõ nhỏ.
- Thứ tự câu hỏi xáo trộn ngẫu nhiên mỗi lần bắt đầu (kể cả khi bấm "Làm lại").
- Kết thúc hiện điểm số (X/Y câu đúng, %), không lưu lịch sử làm bài lâu dài vào DB (khác với mô tả gốc "lưu lịch sử làm bài" của Phase 6) — quyết định giữ đơn giản vì người dùng không yêu cầu xem lại lịch sử các lần luyện tập, có thể thêm sau nếu cần.
- Nút "Luyện tập" (màu nhạt hơn, phụ) đặt cạnh nút "Ôn tập" (chính) trong trang quản lý deck.

Đã test qua curl với dữ liệu thật: trang quản lý deck hiện đúng nút "Luyện tập" + nút phát âm cho từng thẻ (xác nhận qua `aria-label`), trang `/quiz` hiện đúng màn chọn dạng bài với cả 2 lựa chọn, trang học flashcard vẫn hoạt động đúng sau khi đổi cấu trúc button→div.

**Giới hạn đã biết:** không test được việc thực sự phát ra âm thanh, hay luồng gõ trả lời + kiểm tra đúng/sai bằng tương tác thật (cần JS chạy trong trình duyệt thật, không mô phỏng được qua curl) — đã xác nhận logic qua đọc code cẩn thận, cần tự thử trên điện thoại/máy tính thật và báo lại nếu phát âm không hoạt động hoặc có hành vi lạ.

## Phiên âm IPA cho từ vựng (tùy chọn)

Thêm field `ipa` (`String?`, tùy chọn — không bắt buộc nhập) vào model `Card`. Vì là cột nullable nên migration không cần backfill gì cho dữ liệu cũ (khác với trường hợp `Todo.date` trước đó).

- Form "Thêm từ mới" ở trang quản lý deck có thêm ô nhập IPA (placeholder gợi ý ví dụ `/əˈpiːl/`, font monospace cho dễ đọc ký tự phiên âm), để trống vẫn thêm từ được bình thường.
- Hiển thị IPA (nếu có) ở 2 chỗ: ngay cạnh từ trong danh sách thẻ của trang quản lý deck, và trên mặt trước thẻ flashcard lúc ôn tập (dưới từ, trên dòng "Chạm để xem nghĩa").

Đã test qua curl với dữ liệu thật (1 thẻ có IPA, 1 thẻ không có): cả form, danh sách thẻ, và màn hình ôn tập đều hiển thị đúng — thẻ có IPA thấy phiên âm, thẻ không có thì không hiện gì thừa. Chạy lại `verify:srs` không bị ảnh hưởng.

### Hiện nghĩa tiếng Việt khi trả lời đúng ở chế độ "Nghe điền từ"
Theo yêu cầu, khi người dùng gõ đúng từ ở chế độ nghe, dòng thông báo "Chính xác!" giờ hiện thêm nghĩa tiếng Việt (`Chính xác! Nghĩa: ...`) để củng cố trí nhớ luôn trong cùng một lượt, không cần tra lại. Chế độ "Nhìn nghĩa điền từ" không cần thêm vì nghĩa đã hiển thị sẵn làm câu hỏi.
