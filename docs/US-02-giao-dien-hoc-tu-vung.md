# US-02 · Làm mới giao diện màn Học từ vựng: thẻ lật, lịch sử tương tác và bài luyện tập

| | |
|---|---|
| Mã | US-02 |
| Trạng thái | Đã chốt và đã làm xong, chờ kiểm thử thủ công ở mục 9 |
| Ngày viết | 2026-12-10 |
| Phạm vi mã nguồn | `src/app/vocabulary/`, `src/app/api/vocabulary/`, `src/lib/vocab-*.ts`, `prisma/` |
| Tài liệu liên quan | [AGENTS.md](../AGENTS.md), [US-01](US-01-import-export-tu-vung.md), [vocabulary-ai.md](vocabulary-ai.md), [pwa-ui.md](pwa-ui.md) |

## 1. Bối cảnh và vấn đề

Màn `/vocabulary` đã làm được việc, nhưng trải nghiệm khi dùng thật trên iPhone còn đơn điệu và khó thao tác:

1. **Phần từ vựng chiếm quá nhiều chỗ.** Năm từ hiện ra thành năm khối dài xếp chồng, mỗi khối hiện hết nghĩa, ngữ cảnh, đồng nghĩa và ví dụ cùng lúc. Người học phải cuộn rất xa mới tới bài tập, và vì đáp án nằm sẵn trên màn hình nên không có bước tự nhớ lại.
2. **Bài tập khó bấm trên điện thoại.** Lựa chọn trắc nghiệm là các radio nhỏ đứng cạnh nhau, ô điền từ nằm lơ lửng cuối câu, không biết mình đã làm bao nhiêu câu.
3. **Kết quả chấm là một khối chữ.** Mỗi câu là một dòng văn bản, không tách màu đúng sai, không đặt câu trả lời của mình cạnh đáp án đúng, không có điểm riêng từng phần.
4. **Lịch sử học chỉ là văn bản thuần.** Mỗi buổi là một dòng gồm ngày, các từ và điểm. Không bấm vào được, không xem lại được thẻ hay bài làm cũ, không làm gì tiếp với các từ đó.

## 2. Mục tiêu

- Từ vựng hiển thị gọn dưới dạng **thẻ lật**: mặt trước là từ, mặt sau là nghĩa và ví dụ.
- Bài tập dễ bấm bằng một tay trên điện thoại, có tiến độ làm bài.
- Kết quả chấm trực quan: điểm từng phần, đúng sai rõ ràng, so sánh câu của mình với câu gợi ý.
- Lịch sử học **bấm vào được** để mở trang chi tiết buổi học, xem lại thẻ đã học và kết quả.
- Từ một buổi học cũ, có nút **Tạo bài luyện tập** gửi yêu cầu đến AI để sinh bộ bài tập mới cho đúng các từ của buổi đó, theo cùng luồng với nút tạo bài học hiện có.

## 3. Phi mục tiêu

- **Không** đổi cấu trúc `VocabLesson`, `VocabGrade`, thang điểm 25/25/50 hay cách chấm trong `src/lib/vocab-grading.ts`.
- **Không** đổi luồng nạp bài học và xuất bài làm cho AI bên ngoài của US-01. Chỉ được đổi vị trí và giao diện hiển thị của chúng cho hợp bố cục mới.
- **Không** làm bố cục riêng cho PC (thuộc Phase 5). Màn mới phải dùng được trên PC, nhưng ưu tiên khổ điện thoại 375px.
- **Không** đổi thuật toán SM-2 hay bộ thẻ "Từ vựng hằng ngày".
- **Không** thêm thư viện giao diện hay thư viện animation mới. Dùng Tailwind, `lucide-react` và các class thẻ lật đã có trong `globals.css`.

## 4. Hiện trạng hệ thống, để lập trình viên nắm trước khi sửa

- [src/app/vocabulary/page.tsx](../src/app/vocabulary/page.tsx): Server Component, đọc `listSessions` và `listLearnedTerms` rồi truyền xuống client. Đã có `export const dynamic = "force-dynamic"`.
- [src/app/vocabulary/vocabulary-client.tsx](../src/app/vocabulary/vocabulary-client.tsx): khoảng 400 dòng, chứa toàn bộ màn hình: nút tạo bài, phần nạp bài, năm khối từ vựng, ba phần bài tập, kết quả chấm, lịch sử và lời mời chuyển dữ liệu cũ. US này sẽ tách file này thành các component nhỏ.
- Luồng tạo bài học: client gọi `POST /api/vocabulary` với `action: "generate"`, nhận `lesson`, rồi gọi Server Action `startLessonSession(lesson, "APP")` để lưu và nhận `sessionId`. Nộp bài gọi `action: "grade"`, rồi `recordGrade(...)`.
- [src/lib/vocab-store.ts](../src/lib/vocab-store.ts): nơi duy nhất chạm database cho phần từ vựng. `listSessions` trả `SessionSummary` gồm `id`, `createdAt`, `title`, `terms`, `score`, `lessonSource`, `gradeSource`. **Chưa có hàm đọc chi tiết một buổi học.**
- `startSession` ghi từ đã học bằng `upsert` theo `(userId, termKey)` và chỉ tạo thẻ mới cho từ chưa có thẻ. Vì vậy lưu một buổi luyện tập dùng lại năm từ cũ **không sinh thẻ trùng**, chỉ cập nhật `lastSeenAt`.
- Bảng `VocabSession` lưu `lessonJson`, `answersJson`, `gradeJson`, `score`, `lessonSource`, `gradeSource`, `createdAt`, `gradedAt`.
- Thẻ lật đã có sẵn ở màn ôn flashcard [study-session.tsx](../src/app/decks/[deckId]/study/study-session.tsx), dùng các class `flip-card-inner`, `is-flipped`, `flip-card-face`, `flip-card-back` trong [globals.css](../src/app/globals.css). Tái sử dụng các class này, không viết bộ CSS lật thứ hai.
- Ngày giờ hiển thị phải theo giờ Việt Nam qua [src/lib/date.ts](../src/lib/date.ts), ví dụ `formatDateTimeVi`. Lịch sử hiện đang dùng `toLocaleDateString` của trình duyệt, cần sửa.

## 5. Luồng người dùng sau khi làm xong US này

**Luồng A, học một bài mới**

1. Vào `/vocabulary`. Phần đầu trang có hai nút **Tạo bằng AI của app** và **Nạp bài học có sẵn**, bên dưới là danh sách lịch sử học.
2. Tạo bài xong, màn hình chuyển sang chế độ học với thanh bước **1 Từ vựng · 2 Bài tập · 3 Kết quả**.
3. Bước 1: lướt qua năm thẻ lật, chạm để xem nghĩa, bấm loa để nghe phát âm. Bấm **Bắt đầu làm bài**.
4. Bước 2: làm ba phần bài tập, thấy tiến độ "Đã làm 9/15 câu". Bấm **Nộp bài**. Nếu còn câu trống thì app hỏi xác nhận.
5. Bước 3: thấy điểm tổng và điểm từng phần, mở từng câu sai để xem giải thích.

**Luồng B, xem lại buổi học cũ**

1. Trong danh sách lịch sử, chạm một buổi học.
2. Mở trang `/vocabulary/[sessionId]`: thấy năm thẻ lật của buổi đó, và kết quả chấm nếu đã chấm.
3. Nếu buổi đó chưa nộp bài, có nút **Làm tiếp bài này**.

**Luồng C, tạo bài luyện tập từ buổi cũ**

1. Ở trang chi tiết buổi học, bấm **Tạo bài luyện tập**.
2. App gửi yêu cầu đến AI, hiện trạng thái đang soạn bài.
3. Xong thì app lưu thành một buổi học mới gắn nhãn **Luyện tập**, rồi mở thẳng buổi đó ở chế độ học như Luồng A, bước 1.

## 6. User Stories và tiêu chí nghiệm thu

Mức ưu tiên: **P1** là bắt buộc trong US này, **P2** là nên có, làm nếu còn thời gian.

### US-02.1 · Chế độ học theo ba bước (P1)

> Là người học, tôi muốn màn học chia thành các bước rõ ràng, để không phải cuộn qua một trang dài và biết mình đang ở đâu.

**Tiêu chí nghiệm thu**

- Khi có bài học đang mở, màn hình hiện thanh bước **Từ vựng · Bài tập · Kết quả**. Bước đang mở được tô màu `brand`.
- Bước **Kết quả** chỉ bấm được khi đã có kết quả chấm. Hai bước còn lại luôn bấm qua lại được, câu đã làm không bị mất khi chuyển bước.
- Chuyển bước thì cuộn về đầu phần nội dung, không giữ vị trí cuộn của bước trước.
- Khi chưa có bài học nào đang mở, màn hình hiện phần giới thiệu ngắn, hai nút tạo bài và lịch sử học. Không hiện thanh bước.
- Nộp bài và chấm xong thì tự chuyển sang bước **Kết quả**.

### US-02.2 · Thẻ lật cho từ vựng (P1)

> Là người học, tôi muốn xem từ dưới dạng thẻ lật, để tự nhớ nghĩa trước khi xem đáp án và màn hình gọn hơn.

**Tiêu chí nghiệm thu**

- **Mặt trước:** từ (`term`) cỡ chữ lớn, từ loại (`partOfSpeech`), phiên âm (`ipa`), nút loa phát âm.
- **Mặt sau:** nghĩa tiếng Việt (`meaningVi`), ngữ cảnh dùng (`context`), các từ đồng nghĩa dạng chip (`synonyms`), câu ví dụ tiếng Anh (`exampleEn`) kèm nút loa, câu dịch (`exampleVi`).
- Chạm vào bất kỳ chỗ nào trên thẻ thì lật, chạm lần nữa thì lật lại. Bấm nút loa thì chỉ phát âm, **không** lật thẻ.
- Năm thẻ hiển thị dạng băng trượt ngang, mỗi lần một thẻ, vuốt được bằng tay (CSS `scroll-snap`), kèm nút **Trước**, **Sau** và chỉ số "2/5".
- Có nút **Lật tất cả** để xem nhanh mặt sau của cả năm thẻ, bấm lại thì úp tất cả.
- Thẻ có chiều cao cố định đủ cho mặt sau dài nhất. Nội dung mặt sau dài hơn khung thì cuộn bên trong thẻ, không đẩy vỡ bố cục.
- Truy cập bằng bàn phím: thẻ là phần tử bấm được, `Enter` hoặc `Space` thì lật, có `aria-label` cho biết đang ở mặt nào.
- Người dùng bật giảm chuyển động (`prefers-reduced-motion`) thì thẻ đổi mặt ngay, không có hiệu ứng xoay.
- Phát âm dùng lại cách đang làm (`speechSynthesis`) và lưu ý lỗi không ra tiếng trên iPhone đã ghi trong [pwa-ui.md](pwa-ui.md).
- Cuối bước có nút chính **Bắt đầu làm bài** chuyển sang bước Bài tập.

### US-02.3 · Bài tập dễ thao tác trên điện thoại (P1)

> Là người học, tôi muốn làm bài bằng một tay trên điện thoại, để không bấm nhầm và biết còn bao nhiêu câu.

**Tiêu chí nghiệm thu**

- **Part 1:** mỗi lựa chọn là một nút chiếm hết bề ngang, cao tối thiểu 44px, có chữ A, B, C, D ở đầu. Lựa chọn đang chọn được tô viền và nền màu `brand`. Bên trong vẫn là `input type="radio"` để giữ đúng ngữ nghĩa cho trình đọc màn hình.
- **Part 2:** ô nhập nằm ngay dưới câu, chiếm hết bề ngang. Chỗ `___` trong câu được hiển thị nổi bật và đổi thành chữ người dùng vừa gõ khi ô có nội dung. Tắt tự sửa chính tả và tự viết hoa của bàn phím iOS (`autoCorrect="off"`, `autoCapitalize="none"`, `spellCheck={false}`).
- **Part 3:** mỗi câu hiện chip từ mục tiêu kèm nghĩa tiếng Việt, đề bài, và ô nhập nhiều dòng tự giãn chiều cao.
- Thanh tiến độ ghim ở đầu bước: "Đã làm X/15 câu". Một câu tính là đã làm khi Part 1 đã chọn, Part 2 và Part 3 có ký tự khác khoảng trắng.
- Nút **Nộp bài** ghim ở cuối màn hình, nằm trên thanh tab dưới và tính cả `env(safe-area-inset-bottom)`, không bị bàn phím iOS che mất ô đang gõ (xem lỗi bàn phím đã ghi ở [pwa-ui.md](pwa-ui.md)).
- Bấm **Nộp bài** khi còn câu trống thì app hỏi xác nhận "Còn N câu chưa làm, vẫn nộp bài?". Không chặn nộp, vì câu trống vẫn được chấm 0 điểm.
- Nút **Xuất bài làm để nhờ AI chấm** của US-01 vẫn còn, đặt ở cuối bước Bài tập dưới dạng lựa chọn phụ.
- Lưu ý bẫy số 5 trong `AGENTS.md`: ô nhập luôn render tối thiểu 16px.

### US-02.4 · Kết quả chấm trực quan (P1)

> Là người học, tôi muốn thấy ngay mình sai ở đâu và vì sao, để sửa được cho lần sau.

**Tiêu chí nghiệm thu**

- Phần đầu: điểm tổng `score/100` cỡ chữ lớn, màu theo mức (dưới 50 đỏ, 50 đến 79 vàng, từ 80 trở lên xanh), kèm nhận xét chung (`summary`).
- Ba ô điểm từng phần: **Trắc nghiệm x/25**, **Điền từ x/25**, **Đặt câu x/50**. Các con số này **do code tính** từ `VocabGrade` qua một hàm thuần trong `src/lib/`, không hỏi AI và không tự cộng trong component.
- Mỗi phần là một khối mở và đóng được. Mặc định mở các câu sai, đóng các câu đúng.
- **Part 1, Part 2:** mỗi câu hiện biểu tượng đúng hoặc sai, câu trả lời của người dùng, đáp án đúng khi sai, và phản hồi (`feedback`).
- **Part 3:** mỗi câu hiện điểm `x/10`, câu người dùng viết, danh sách lỗi (`errors`) dạng gạch đầu dòng, câu gợi ý (`suggested`) kèm nút loa, và phản hồi.
- Có nút **Làm bài mới** đưa về trạng thái chưa có bài học, và nút **Luyện tập lại các từ này** chạy đúng luồng của US-02.7 cho buổi vừa học.
- Kết quả nạp từ AI bên ngoài (US-01) hiển thị bằng đúng component này.

### US-02.5 · Lịch sử học bấm vào được (P1)

> Là người học, tôi muốn lịch sử học là danh sách có thể chạm vào, để xem lại buổi cũ thay vì chỉ đọc một dòng chữ.

**Tiêu chí nghiệm thu**

- Mỗi buổi học là một thẻ bấm được, hiện: ngày giờ học theo giờ Việt Nam (`formatDateTimeVi`), tiêu đề bài (`title`), năm từ dạng chip, và một nhãn trạng thái.
- Nhãn trạng thái: điểm `x/100` tô màu theo mức như US-02.4 nếu đã chấm, hoặc nhãn **Chưa chấm** nếu chưa có `score`.
- Nhãn nguồn nhỏ: **AI của app** hoặc **Nạp từ ngoài** theo `lessonSource`, và nhãn **Luyện tập** nếu là bài luyện tập (US-02.7).
- Chạm vào thẻ thì mở trang `/vocabulary/[sessionId]`.
- Danh sách nhóm theo ngày ("Hôm nay", "Hôm qua", rồi ngày cụ thể), tính theo giờ Việt Nam qua `src/lib/date.ts`.
- Giữ giới hạn 60 buổi gần nhất như `listSessions` hiện tại. Nếu đúng 60 buổi thì hiện dòng "Chỉ hiển thị 60 buổi gần nhất". Phân trang để dành cho sau.
- Trạng thái trống: hình minh hoạ đơn giản bằng icon `lucide-react` và câu mời tạo bài học đầu tiên.

### US-02.6 · Trang chi tiết buổi học (P1)

> Là người học, tôi muốn mở một buổi học cũ để ôn lại thẻ và xem lại bài làm.

**Tiêu chí nghiệm thu**

- Đường dẫn `/vocabulary/[sessionId]`, có nút quay lại `/vocabulary` ở đầu trang (app chạy toàn màn hình trên iPhone nên không có nút Back của trình duyệt).
- Hiện tiêu đề, ngày học, nhãn nguồn và nhãn Luyện tập như US-02.5. Nếu là bài luyện tập thì có liên kết về buổi học gốc.
- Hiện năm thẻ lật dùng lại đúng component của US-02.2.
- Nếu đã chấm: hiện kết quả bằng đúng component của US-02.4, ở chế độ chỉ xem.
- Nếu chưa chấm: hiện nút **Làm tiếp bài này**, mở buổi đó ở chế độ học tại bước Bài tập (xem T-09).
- Luôn có nút **Tạo bài luyện tập** (US-02.7).
- `sessionId` không tồn tại hoặc thuộc người khác thì trả trang 404 (`notFound()`), không lộ việc id đó có tồn tại hay không.
- Dữ liệu trong database bị hỏng (không qua được `checkLesson` hoặc `checkGrade`) thì trang vẫn mở, hiện thông báo "Không đọc được dữ liệu của buổi học này" ở phần tương ứng, không văng lỗi.
- Trang đọc database nên phải là `ƒ (Dynamic)` khi build (bẫy số 1 trong `AGENTS.md`).

### US-02.7 · Tạo bài luyện tập từ một buổi học cũ (P1)

> Là người học, tôi muốn sinh một bộ bài tập mới cho đúng các từ của buổi cũ, để ôn lại những từ đó theo cách khác mà không phải học từ mới.

**Tiêu chí nghiệm thu**

- Nút **Tạo bài luyện tập** có ở trang chi tiết buổi học và ở bước Kết quả.
- Bấm nút thì client gọi `POST /api/vocabulary` với `{ action: "practice", sessionId }`. **Client không gửi nội dung bài học**, server tự đọc buổi học gốc từ database theo `userId` của phiên đăng nhập.
- Server chỉ nhờ AI sinh **phần bài tập** (`multipleChoice`, `fillBlanks`, `writingPrompts`) và một tiêu đề. Năm từ (`words`) được code ghép lại nguyên văn từ buổi gốc, không để AI viết lại. Cách này giảm token phải sinh và đảm bảo từ không bị đổi.
- Prompt yêu cầu câu hỏi mới, khác câu hỏi của buổi gốc. Câu hỏi cũ được gửi kèm trong khối `DATA` để AI tránh lặp.
- Giữ nguyên ràng buộc "câu thứ i của mỗi phần kiểm tra từ thứ i", vì giao diện Part 3 hiện "Dùng từ X" theo vị trí.
- Kết quả AI đi qua `normalizeLesson` rồi `checkLesson` trong hàm `accept` của `askJson`, giống luồng tạo bài học. Sai thì gọi lại tối đa một lần theo cơ chế sẵn có.
- Thành công thì lưu thành **một buổi học mới** qua `startLessonSession`, gắn với buổi gốc (cột mới `practiceOfId`), tiêu đề dạng "Luyện tập: <tiêu đề gốc>". Không sinh thẻ trùng (đã đảm bảo bởi `startSession`).
- Sau khi lưu, app mở buổi học mới ở chế độ học, bước Từ vựng.
- Trong lúc chờ: nút chuyển sang trạng thái đang xử lý, không bấm lại được, hiện dòng "AI đang soạn bài luyện tập, thường mất vài chục giây".
- Lỗi (AI quá chậm, trả sai cấu trúc hai lần, mất mạng) thì hiện thông báo tiếng Việt kèm nút **Thử lại**, buổi học gốc không bị ảnh hưởng.
- Chấm bài luyện tập dùng đúng luồng `action: "grade"` và `recordGrade` hiện có, kể cả lựa chọn nhờ AI bên ngoài chấm.

### US-02.8 · Trạng thái chờ và lỗi thân thiện (P2)

> Là người học, tôi muốn biết app đang làm gì khi phải chờ AI, để không bấm lại nhiều lần hay tưởng app bị treo.

**Tiêu chí nghiệm thu**

- Khi tạo bài hoặc chấm bài, khu vực nội dung hiện khung chờ (skeleton) đúng hình dạng của phần sắp hiện, kèm thời gian đã chờ tính bằng giây.
- Mọi nút gửi yêu cầu AI đều bị khoá trong lúc chờ, tránh gửi hai lần.
- Thông báo lỗi có nút **Thử lại** gửi lại đúng yêu cầu vừa hỏng.

### US-02.9 · Tự lưu nháp bài làm (P2)

> Là người học, tôi muốn bài làm dở không mất khi lỡ tắt app, để không phải làm lại từ đầu.

**Tiêu chí nghiệm thu**

- Câu trả lời đang làm được lưu vào `localStorage` theo khoá có `sessionId`, mỗi lần thay đổi (có giãn cách khoảng 500ms).
- Mở lại buổi học chưa chấm thì câu trả lời nháp được điền lại. Đọc `localStorage` bằng `useSyncExternalStore` theo bẫy số 4 trong `AGENTS.md`, không dùng `useEffect` cộng `setState`.
- Chấm xong thì xoá nháp của buổi đó.

## 7. Đầu việc kỹ thuật

Các đầu việc xếp theo thứ tự nên làm. Mỗi đầu việc nêu tệp cần đụng và điều kiện xong.

### Nhóm A · Giao diện, không đụng dữ liệu

**T-01 · Tách `vocabulary-client.tsx` thành component nhỏ**
- Tạo thư mục `src/app/vocabulary/components/` với các tệp: `study-steps.tsx` (thanh bước), `word-flip-card.tsx`, `word-carousel.tsx`, `exercise-form.tsx`, `grade-result.tsx`, `session-list.tsx`.
- `vocabulary-client.tsx` chỉ còn giữ trạng thái màn hình và gọi API. Logic `LegacyMigration` giữ nguyên, có thể chuyển sang tệp riêng.
- Xong khi: giao diện mới chạy được, các luồng của US-01 (nạp bài, xuất bài làm, nạp kết quả chấm) vẫn chạy như cũ.

**T-02 · Thẻ lật và băng trượt** (US-02.2)
- Dùng lại class `flip-card-*` trong `globals.css`. Thêm quy tắc `@media (prefers-reduced-motion: reduce)` tắt `transition` của `.flip-card-inner`.
- Băng trượt dùng `overflow-x-auto snap-x snap-mandatory`, mỗi thẻ `snap-center w-full shrink-0`. Chỉ số thẻ hiện tại đọc từ sự kiện cuộn, không cần thư viện.
- Nút loa gọi `event.stopPropagation()` để không lật thẻ.

**T-03 · Form bài tập** (US-02.3)
- Chuyển ba phần bài tập sang `exercise-form.tsx`, nhận `lesson`, `answers`, `onChange`.
- Hàm đếm câu đã làm đặt trong `src/lib/` (ví dụ `countAnswered(answers)` trong `vocab-grading.ts`), có test.

**T-04 · Kết quả chấm** (US-02.4)
- Thêm hàm thuần `summarizeGrade(grade)` trong `src/lib/vocab-grading.ts`, trả điểm từng phần `{ multipleChoice, fillBlanks, writing, total }`. Có test, gồm trường hợp tổng khớp `grade.score`.
- `grade-result.tsx` nhận `lesson`, `answers`, `grade`, `readOnly`. Câu trả lời của người dùng lấy từ `answers`, không lấy từ AI.

**T-05 · Danh sách lịch sử** (US-02.5)
- `session-list.tsx` nhận `SessionSummary[]`, mỗi mục là `<Link href={"/vocabulary/" + id}>`.
- Hàm nhóm theo ngày đặt trong `src/lib/` và dùng `src/lib/date.ts` để tính "Hôm nay", "Hôm qua" theo giờ Việt Nam. Có test với mốc giờ quanh nửa đêm giờ Việt Nam (ví dụ 23:30 và 00:30, tức 16:30 và 17:30 UTC).

### Nhóm B · Dữ liệu và trang chi tiết

**T-06 · Cột liên kết bài luyện tập**
- Thêm `practiceOfId String?` vào model `VocabSession` trong `prisma/schema.prisma`, tạo migration mới bằng `npx prisma migrate dev`. Không khai báo quan hệ khoá ngoại, để xoá buổi gốc không kéo theo bài luyện tập.
- Bổ sung `practiceOfId` vào `SessionSummary` và vào `listSessions`.
- Sửa `startSession` và Server Action `startLessonSession` nhận thêm tham số tuỳ chọn `practiceOfId`. Server Action phải kiểm tra buổi gốc thuộc đúng người dùng trước khi ghi.

**T-07 · Đọc chi tiết một buổi học**
- Thêm `getSessionDetail(userId, sessionId)` vào `src/lib/vocab-store.ts`. Lọc theo cả `userId` và `id`. Trả `null` nếu không có.
- Parse `lessonJson`, `answersJson`, `gradeJson` và kiểm tra bằng `checkLesson`, `checkGrade`. Phần nào hỏng thì trả `null` cho phần đó kèm cờ báo lỗi, không ném lỗi.
- Có test cho phần parse và kiểm tra. Nếu cần chạy trên database thật thì bổ sung vào `scripts/verify-vocab.ts`.

**T-08 · Trang `/vocabulary/[sessionId]`** (US-02.6)
- Tạo `src/app/vocabulary/[sessionId]/page.tsx`, có `export const dynamic = "force-dynamic"`, gọi `getCurrentUser()` rồi `getSessionDetail`, không có thì `notFound()`.
- Dùng lại `word-carousel.tsx` và `grade-result.tsx`.
- Không cần sửa `src/proxy.ts`: đường dẫn mới mặc định đã được bảo vệ.

**T-09 · Mở một buổi học có sẵn ở chế độ học**
- `src/app/vocabulary/page.tsx` đọc thêm `searchParams.session`. Có giá trị thì đọc buổi đó bằng `getSessionDetail` và truyền xuống client làm bài học đang mở.
- Dùng cho cả nút **Làm tiếp bài này** (mở ở bước Bài tập, kèm `step=exercise`) và sau khi tạo bài luyện tập (mở ở bước Từ vựng).
- Buổi đã chấm thì mở ở bước Kết quả.

### Nhóm C · Bài luyện tập

**T-10 · Prompt luyện tập**
- Thêm `PRACTICE_SHAPE` và `buildPracticePrompt(words, previous)` vào `src/lib/vocab-prompts.ts`. Prompt viết bằng tiếng Anh, toàn bộ dữ liệu của buổi gốc nằm trong khối `DATA` và được ghi rõ không phải chỉ dẫn cho model.
- Yêu cầu: đúng 5 câu mỗi phần, câu thứ i kiểm tra từ thứ i, câu hỏi khác các câu trong `previous`, các giới hạn độ dài giống `buildLessonPrompt`.
- Test: prompt chứa đủ năm từ, có khối `DATA`, không chứa câu "Do not use any of these learned terms" (vì luyện tập là dùng lại từ cũ).

**T-11 · Ghép và kiểm tra bài luyện tập**
- Thêm hàm thuần, ví dụ `acceptPracticeExercises(raw, originalLesson)` (đặt trong tệp mới `src/lib/vocab-practice.ts`). Hàm ghép `words` của bài gốc với phần bài tập AI trả về, chạy `normalizeLesson` rồi `checkLesson`, trả kết quả theo kiểu `AcceptResult` của `askJson`.
- Test bằng dữ liệu giả, không gọi mạng: AI trả đủ thì hợp lệ, AI tự ý trả `words` khác thì bị bỏ qua và dùng từ gốc, thiếu câu thì báo lỗi theo tên trường, đáp án dạng `"C"` được chuẩn hoá.

**T-12 · Hành động `practice` ở API**
- Trong `src/app/api/vocabulary/route.ts` thêm nhánh `body.action === "practice"`: lấy người dùng bằng `getSessionUser`, đọc buổi gốc bằng `getSessionDetail`, không có thì trả 404, có thì gọi `askJson` với prompt của T-10 và `accept` của T-11, trả `{ lesson, practiceOfId }`.
- Log `[ai]` giữ đúng quy tắc: không ghi prompt hay nội dung bài học.
- Client nhận kết quả, gọi `startLessonSession(lesson, "APP", practiceOfId)`, rồi `router.push("/vocabulary?session=" + id)`.

### Nhóm D · Hoàn thiện

**T-13 · Trạng thái chờ, lỗi và nháp** (US-02.8, US-02.9, nếu làm P2)

**T-14 · Tài liệu**
- Cập nhật `docs/vocabulary-ai.md` với các quyết định của US này, đặc biệt là việc AI chỉ sinh phần bài tập khi luyện tập.
- Cập nhật quy ước giao diện mới (thanh bước, thẻ lật dùng chung, nút ghim đáy) vào `docs/pwa-ui.md`.
- Cập nhật mục **Đang làm dở** và **Việc tiếp theo** trong `PLAN.md`, đổi trạng thái US này ở đầu tệp.

## 8. Quy tắc phải giữ khi làm US này

Trích từ `AGENTS.md`, nhắc lại vì US này đụng đúng những chỗ đó:

- Output của AI luôn đi qua hàm `accept` của `askJson` trước khi dùng.
- Không viết bộ kiểm tra thứ hai: bài luyện tập đi qua đúng `normalizeLesson` và `checkLesson`.
- Prompt chỉ nằm trong `src/lib/vocab-prompts.ts`, viết bằng tiếng Anh. Dữ liệu học viên nằm trong khối `DATA`.
- Điểm từng phần, đếm câu đã làm, nhóm theo ngày đều do code tính.
- Logic mới trong `src/lib/` phải có test, test không gọi dịch vụ ngoài thật.
- Danh sách từ đã học giữ thứ tự từ mới nhất đứng đầu, so trùng qua `normalizeTerm`.
- Không gọi `setState` trong `useEffect`. Đọc `localStorage` bằng `useSyncExternalStore`.
- Mọi "hôm nay", "hôm qua" tính theo giờ Việt Nam qua `src/lib/date.ts`.

## 9. Kiểm thử thủ công

Chạy `npm run dev`, mở trình duyệt ở khổ 375px và kiểm tra:

1. Tạo bài mới, lật từng thẻ, bấm loa không lật thẻ, **Lật tất cả** hoạt động, vuốt qua lại năm thẻ.
2. Làm bài bỏ trống hai câu, bấm Nộp, thấy hộp xác nhận "Còn 2 câu chưa làm".
3. Chấm xong tự sang bước Kết quả, ba ô điểm từng phần cộng lại đúng bằng điểm tổng.
4. Bấm một buổi trong lịch sử, trang chi tiết hiện đúng năm từ và kết quả. Sửa `sessionId` trên thanh địa chỉ thành chuỗi bất kỳ thì ra 404.
5. Bấm **Tạo bài luyện tập**, buổi mới có nhãn Luyện tập, năm từ trùng buổi gốc, câu hỏi khác buổi gốc, bộ thẻ không sinh thêm thẻ trùng.
6. Nạp bài học từ ngoài và nạp kết quả chấm từ ngoài (US-01) vẫn chạy.
7. Kiểm tra trên iPhone thật nếu có: bàn phím không che ô đang gõ, nút Nộp không bị thanh home che, thẻ lật mượt.

Phần cần token Cloudflare thật (bước 1, 3, 5) ghi rõ là chưa kiểm chứng nếu máy phát triển chưa có `CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_API_TOKEN`.

## 10. Các câu hỏi mở, đã được chủ dự án chốt ngày 2026-12-10

| # | Câu hỏi | Quyết định |
|---|---|---|
| Q1 | Bài luyện tập có hiện trong lịch sử như một buổi học riêng không? | Có, gắn nhãn **Luyện tập** và liên kết về buổi gốc qua cột `practiceOfId`. |
| Q2 | Bài luyện tập dùng cả năm từ hay chỉ những từ làm sai? | Cả năm từ. Luyện riêng câu sai để dành cho US sau. |
| Q3 | Có cần đường "nhờ AI bên ngoài sinh bài luyện tập" không? | Chưa làm trong US này. |
| Q4 | Thẻ lật hiển thị băng trượt từng thẻ hay lưới hai cột? | Băng trượt từng thẻ. |
| Q5 | Có làm P2 trong lần này không? | Làm cả US-02.8 và US-02.9. |

### 10.1 Khác biệt so với bản đặc tả khi thực thi

**Tiêu đề bài luyện tập do code đặt, không nhờ AI.** T-10 viết là AI sinh cả tiêu đề, nhưng tiêu chí nghiệm thu của US-02.7 bắt buộc tiêu đề đúng dạng `Luyện tập: <tiêu đề gốc>`. Vì vậy hàm `practiceTitle()` trong `src/lib/vocab-practice.ts` ghép tiêu đề ngay trong code, prompt chỉ xin phần bài tập. Cách này bớt token phải sinh và bỏ được một kiểu hỏng của model. Hàm cũng lo trường hợp buổi gốc đã là bài luyện tập, không cộng dồn tiền tố hai lần.

## 11. Định nghĩa hoàn thành

- `npm run check` pass.
- Có test cho mọi logic mới hoặc vừa sửa trong `src/lib/`: `summarizeGrade`, `countAnswered`, hàm nhóm theo ngày, `getSessionDetail` phần parse, `buildPracticePrompt`, `acceptPracticeExercises`.
- `npm run build` cho ra `ƒ (Dynamic)` ở cả `/vocabulary` và `/vocabulary/[sessionId]`.
- `npm run verify:vocab` pass nếu đã sửa `vocab-store.ts`.
- Đã cập nhật `PLAN.md`, `docs/vocabulary-ai.md` và `docs/pwa-ui.md`.
- Báo rõ phần chưa kiểm chứng được, ví dụ cần iPhone thật hoặc cần token Cloudflare thật.
