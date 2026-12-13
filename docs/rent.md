# Dự tính tiền trọ và thống kê điện

Trang `/rent` (tab **Tiền trọ** ở thanh dưới) dự tính tiền trọ của kỳ hiện tại. Trang `/rent/stats` thống kê số điện đã dùng, có biểu đồ.

## Cách dùng

- **Chi phí cố định:** danh sách khoản tự đặt tên (gợi ý sẵn Tiền phòng, Tiền nước, Internet, Phí dịch vụ với số tiền 0), kèm giá điện mỗi kWh và ngày chốt số hằng tháng (1 đến 28).
- **Số điện hôm nay:** người dùng gõ **chỉ số công tơ** (số trên đồng hồ điện), không phải số điện đã dùng. Bấm **Tính toán** thì chỉ số được lưu, số điện dùng hôm nay là hiệu với lần ghi trước. Ngày ghi mặc định là hôm nay, có thể chọn ngày cũ để ghi bù.
- Kết quả hiện ngay bên dưới: tạm tính đến nay và dự kiến cả kỳ, cùng danh sách 10 lần ghi gần nhất (có nút xoá để sửa lần nhập nhầm).

## Quyết định thiết kế

- **Chỉ lưu chỉ số công tơ, không lưu số điện từng ngày.** Bảng `ElectricReading` có một dòng cho mỗi ngày (`@@unique([userId, date])`, ghi lại thì ghi đè). Số điện từng ngày, trong kỳ và tiền điện đều tính trong [rent.ts](../src/lib/rent.ts), nên sửa hay xoá một chỉ số cũ thì mọi con số phía sau tự đúng theo.
- **Chỉ số phải không giảm theo ngày.** `checkReading` chặn chỉ số nhỏ hơn ngày trước hoặc lớn hơn ngày sau đã ghi, và được gọi lại ngay trước khi ghi trong `saveReading`. Nếu vẫn gặp chỉ số giảm (thay công tơ), `dailyUsage` coi như ngày đó dùng 0 kWh.
- **Ngày bỏ ghi được chia đều.** Hai lần ghi cách nhau nhiều ngày thì phần chênh lệch chia đều cho các ngày ở giữa và đánh dấu `estimated`. Biểu đồ vẽ các ngày này nhạt hơn và hộp số liệu ghi rõ "ước tính".
- **Kỳ tiền trọ:** bắt đầu từ ngày chốt số. Chỉ số ghi đúng ngày chốt là số đầu kỳ, nên số điện của chính ngày chốt thuộc kỳ trước. Kỳ tính đến ngày chốt của tháng sau (`nextStart`).
- **Dự kiến cả kỳ** = số điện đã dùng + trung bình mỗi ngày từ đầu kỳ × số ngày còn lại đến ngày chốt sau. Cần ít nhất hai lần ghi trong kỳ (tính cả chỉ số ngày chốt hoặc lần ghi trước đó) mới có số trung bình.
- **Giá điện một mức**, không tính bậc thang của EVN, vì phòng trọ thường thu một giá cố định mỗi kWh.
- Lưu chi phí cố định là thay toàn bộ danh sách (`deleteMany` rồi `createMany` trong một transaction), vì danh sách ngắn và người dùng sửa nó như một form.
- Action `calculateRent` ghi chỉ số trước, nếu chỉ số sai thì báo lỗi và chưa đổi gì cả. Client có thể gửi bất cứ thứ gì nên action kiểm lại số tiền, tên khoản, ngày (không cho ngày tương lai) và ngày chốt.

## Biểu đồ

- Dùng `ColumnChart` chung trong [src/components/charts.tsx](../src/components/charts.tsx), cùng phần đo bề ngang và hộp số liệu mà trang thống kê học từ vựng cũng dùng. Biểu đồ vẽ tay bằng SVG, không thêm thư viện.
- `/rent/stats` gồm bốn ô số (kỳ này đã dùng, dự kiến cả kỳ, trung bình mỗi ngày trong 30 ngày, kỳ trước), biểu đồ số điện 30 ngày gần nhất, biểu đồ tổng số điện 6 kỳ gần nhất (kỳ đang dùng vẽ nhạt), và bảng số liệu thu gọn.

## Đã kiểm tra

`npm run check` và `npm run build` pass, `/rent` và `/rent/stats` là `ƒ (Dynamic)`. Đã thử trên máy dev ở khổ 375px với 70 ngày dữ liệu mẫu: báo lỗi khi chỉ số nhỏ hơn lần trước, lưu chỉ số đúng, số tiền tính khớp, biểu đồ và hộp số liệu hiển thị đúng. Chưa thử trên iPhone thật.
