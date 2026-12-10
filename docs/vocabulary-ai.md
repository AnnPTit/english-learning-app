# Học từ vựng với Cloudflare Workers AI

Trang `/vocabulary`: tạo bài học và chấm bài bằng model, có code kiểm tra bao quanh.

## Tối ưu tốc độ phản hồi của trang Học từ vựng (Cloudflare Workers AI)

Trang `/vocabulary` dùng model miễn phí `@cf/google/gemma-4-26b-a4b-it`, thời gian chờ tạo bài và chấm bài rất lâu. Mục tiêu là giảm số token model phải sinh ra và số lần gọi model mà không làm giảm chất lượng bài học hay chất lượng chấm.

### Những thay đổi đã làm
- [src/lib/cloudflare-ai.ts](../src/lib/cloudflare-ai.ts): tách riêng lớp gọi Cloudflare. Model Gemma 4 bật chế độ suy luận (thinking) theo mặc định, sinh thêm rất nhiều token ẩn trước khi trả lời, nên mọi request đều gửi `chat_template_kwargs: { enable_thinking: false }`. Dùng `max_completion_tokens` thay cho `max_tokens` đã bị Cloudflare đánh dấu deprecated, và đặt `temperature` riêng cho từng tác vụ (0.7 khi tạo bài, 0.2 khi chấm).
- Mỗi yêu cầu chỉ gọi model tối đa hai lần. Trước đây trường hợp xấu nhất là bốn lần nối tiếp, và lần sửa còn gửi lại cả prompt gốc kèm khối JSON hỏng. Giờ lần gọi lại chỉ kèm lý do cụ thể bị loại.
- [src/lib/vocab-types.ts](../src/lib/vocab-types.ts): `normalizeLesson` tự sửa các lỗi định dạng nhỏ mà model hay mắc (đáp án dạng `"2"` hay `"C"`, lựa chọn có sẵn tiền tố `A.`, câu điền từ dùng `_____` hoặc quên đục lỗ, mảng thừa phần tử) để không phải gọi lại model chỉ vì chúng. `describeLessonProblem` nêu rõ lỗi đầu tiên để làm lý do khi cần gọi lại.
- [src/lib/vocab-grading.ts](../src/lib/vocab-grading.ts): Part 1 chấm hoàn toàn bằng code, lời giải thích lấy từ trường `explanation` đã sinh lúc tạo bài. Part 2 khớp đáp án sau khi chuẩn hoá thì đúng luôn, bỏ trống thì sai luôn, chỉ câu có trả lời nhưng lệch đáp án mới gửi AI xét biến thể hợp lệ. Part 3 câu bỏ trống được 0 điểm ngay, không gửi AI. Tổng điểm do code cộng thay vì để AI tự cộng.
- [src/app/api/vocabulary/route.ts](../src/app/api/vocabulary/route.ts): prompt tạo bài ghi rõ giới hạn độ dài từng trường và yêu cầu câu hỏi thứ i của mỗi phần kiểm tra đúng từ thứ i, khớp với giao diện vốn hiển thị "Dùng từ words[i]" cho đề viết. Prompt chấm chỉ gửi những câu cần AI đánh giá, không gửi lại cả bài học. Danh sách từ đã học chỉ đưa 100 từ gần nhất vào prompt; server vẫn kiểm tra trùng với 500 từ gần nhất và gọi lại một lần nếu trùng, lần cuối vẫn trùng thì dùng luôn vì bài học không hỏng.
- Quy ước thứ tự của `learned`: **từ mới nhất đứng đầu**, giống thứ tự sắp giảm dần theo thời gian học khi đọc từ database, nên server cắt từ đầu mảng. Trước đây client gửi theo thứ tự thời gian (cũ nhất đứng đầu) trong khi server cũng cắt từ đầu, tức là giữ lại những từ cũ nhất. Nơi nào cung cấp danh sách này về sau cũng phải giữ đúng quy ước, nếu không lỗi sẽ không báo gì mà AI cứ lặp lại từ vừa học.
- Bỏ hẳn `debugCurl` khỏi phản hồi API và khỏi giao diện. Chuỗi đó chứa Cloudflare account ID trong URL cùng toàn bộ prompt, không nên gửi xuống trình duyệt.
- Tên hằng số trong `vocab-types.ts` (`ITEMS_PER_LESSON`, `OPTIONS_PER_QUESTION`, `WRITING_MAX_SCORE`) đặt trùng với nhánh đưa lịch sử học vào database, để khi rebase hai bên ít phải gộp tay.
- [src/app/vocabulary/vocabulary-client.tsx](../src/app/vocabulary/vocabulary-client.tsx): sửa điểm Part 3 hiển thị `/20` thành `/10` cho khớp thang chấm, và gửi `learned` theo đúng quy ước từ mới nhất đứng đầu.

### Lưu ý
- JSON mode (`response_format`) có trong schema API của model nhưng Gemma 4 không nằm trong danh sách model hỗ trợ chính thức của Cloudflare, nên chưa dùng. Nếu thử sau này thì vẫn phải giữ bước kiểm tra bằng code.
- Hình dạng `VocabGrade` trả về cho client giữ nguyên, lịch sử cũ trong `localStorage` vẫn đọc được.

### Đã kiểm tra
`npm run build` thành công, `/api/vocabulary` và `/vocabulary` vẫn là `ƒ (Dynamic)`. ESLint sạch trên các file mới sửa. Script thử riêng xác nhận phần chuẩn hoá bài học, tách JSON khỏi phản hồi lẫn chữ, chấm Part 1 và Part 2 bằng code, ghép kết quả AI theo id và cộng tổng điểm đều đúng. Chưa đo thời gian phản hồi thật với Cloudflare vì máy phát triển không có `CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_API_TOKEN`.

## Test tự động và log cho lớp gọi AI

Phần gọi model và phần chấm bài giờ có test chạy bằng `npm run test`, nằm cạnh code nguồn trong `src/lib/*.test.ts`. Test không gọi Cloudflare thật mà thay `fetch` bằng phản hồi giả, nên chạy nhanh, miễn phí và chạy được trên mọi máy.

- [cloudflare-ai.test.ts](../src/lib/cloudflare-ai.test.ts): `parseJson` chịu được markdown, chữ thừa và dấu phẩy cuối mảng; `askJson` gọi lại đúng một lần kèm lý do, dùng `fallback` ở lần cuối, báo lỗi rõ khi Cloudflare trả mã lỗi.
- [vocab-types.test.ts](../src/lib/vocab-types.test.ts): `normalizeLesson` sửa các lệch định dạng mà model hay mắc, `describeLessonProblem` nêu đúng lỗi đầu tiên.
- [vocab-grading.test.ts](../src/lib/vocab-grading.test.ts): phần nào code tự chấm, phần nào gửi AI, ghép kết quả theo id hoặc theo vị trí, và tổng điểm do code cộng.

Mỗi lần gọi `askJson` ghi đúng một dòng log dạng `[ai] {...}` gồm tên tác vụ (`lesson` hoặc `grading`), kết quả (`ok`, `fallback`, `failed`, `error`), tổng thời gian, và từng lần gọi model với thời gian, số token, có bị cắt cụt hay không, lý do bị loại. Log cố tình không chứa prompt hay bài làm của học viên. Trên server xem bằng:

```bash
docker compose logs app | grep '\[ai\]'
```
