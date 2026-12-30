# Tiến độ dịch sẵn giáo trình (books-vi/)

Cập nhật tự động mỗi lần đẩy code: **2026-12-30 17:55 (giờ VN)**.

Từ 30/12/2026 khoảng 17:50, khi các phiên Claude Code hết giới hạn, Claude Duet (phiên trên đám mây, cùng gói Claude của anh Han) dịch tiếp 11 cuốn dưới đây song song, mỗi cuốn một luồng, đẩy lên `main` và nhánh `claude/project-thread-11ka20` từng đợt nhỏ (có gộp cả `claude/happy-allen-qm16ke`).

| Môn | Mục đã dịch | Mục lục | Trạng thái |
|---|---|---|---|
| python-programming | 115/115 | có | xong |
| precalculus | 12/87 | có | Claude Duet đang dịch |
| calculus-1 | 20/55 | có | Claude Duet đang dịch |
| college-algebra | 20/69 | có | Claude Duet đang dịch |
| data-science | 15/59 | có | Claude Duet đang dịch |
| intro-business | 21/153 | có | Claude Duet đang dịch |
| marketing | 29/132 | có | Claude Duet đang dịch |
| entrepreneurship | 11/79 | có | Claude Duet đang dịch |
| business-ethics | 0/61 | chưa | Claude Duet đang dịch |
| business-law | 0/47 | chưa | Claude Duet đang dịch |
| economics | 0/182 | chưa | Claude Duet đang dịch |
| accounting | 0/104 | chưa | Claude Duet đang dịch |

## Phiên mới làm tiếp thế nào

1. `git pull` (hoặc fetch + merge `origin/main`) trước khi làm: bản dịch mới nhất luôn ở `main`.
2. `node tools/books-vi.mjs --status` để xem số mục thật (bảng trên có thể chậm vài phút).
3. Chỉ dịch mục chưa có tệp trong `books-vi/<môn>/`. `tools/vi-batch.py` tự nạp các tệp đã đóng gói nên chỉ đưa ra đoạn chưa dịch.
4. Nếu Claude Duet còn đang dịch một cuốn (trạng thái "Claude Duet đang dịch" và giờ cập nhật gần đây), chọn cuốn khác để khỏi trùng việc.
5. Trước khi đẩy: pull lại, chạy es5-check, test, `books-vi --check`; không ghi đè tệp người khác vừa đẩy.
