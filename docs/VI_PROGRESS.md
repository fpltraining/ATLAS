# Tiến độ dịch sẵn giáo trình (books-vi/)

Cập nhật tự động mỗi lần đẩy code: **2026-12-31 08:38 (giờ VN)**.

Từ 30/12/2026 17:50 đến 31/12/2026 03:20, Claude Duet dịch song song 11 cuốn (calculus-1, data-science, college-algebra, entrepreneurship, precalculus, marketing, intro-business, accounting, economics, business-law, business-ethics), đẩy lên `main`. Ngày 31/12 03:20 các luồng của Claude Duet dừng vì gói Claude chạm giới hạn tuần (mở lại 05/01/2027 07:00 giờ VN), nên hiện không có luồng nào giữ các cuốn này: phiên nào mở ra cũng có thể làm tiếp.

| Môn | Mục đã dịch | Mục lục | Trạng thái |
|---|---|---|---|
| python-programming | 115/115 | có | xong |
| precalculus | 49/87 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| calculus-1 | 55/55 | có | xong |
| college-algebra | 41/69 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| data-science | 53/59 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| intro-business | 109/153 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| marketing | 93/132 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| entrepreneurship | 42/79 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| business-ethics | 28/61 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| business-law | 47/47 | có | xong |
| economics | 99/182 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| accounting | 54/104 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| statistics | 9/102 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| physics | 5/283 | chưa | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| chemistry | 13/149 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| astronomy | 22/199 | chưa | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| intellectual-property | 8/54 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| physics-energy | 10/119 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| additive-manufacturing | 8/42 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| writing | 5/188 | chưa | dở, chưa ai giữ: phiên nào cũng làm tiếp được |
| college-success | 0/75 | có | dở, chưa ai giữ: phiên nào cũng làm tiếp được |

## Phiên mới làm tiếp thế nào

1. `git pull` (hoặc fetch + merge `origin/main`) trước khi làm: bản dịch mới nhất luôn ở `main`.
2. `node tools/books-vi.mjs --status` để xem số mục thật (bảng trên có thể chậm vài phút).
3. Chỉ dịch mục chưa có tệp trong `books-vi/<môn>/`. `tools/vi-batch.py` tự nạp các tệp đã đóng gói nên chỉ đưa ra đoạn chưa dịch.
4. Nếu Claude Duet còn đang dịch một cuốn (trạng thái "Claude Duet đang dịch" và giờ cập nhật gần đây), chọn cuốn khác để khỏi trùng việc.
5. Trước khi đẩy: pull lại, chạy es5-check, test, `books-vi --check`; không ghi đè tệp người khác vừa đẩy.
