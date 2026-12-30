# Dịch sẵn một cuốn giáo trình (mỗi phiên một môn)

Nhiệm vụ: dịch sẵn TRỌN cuốn giáo trình của môn `<môn>` (tên môn ghi trong lời nhắn mở đầu phiên) sang tiếng Việt cho app Đại học Tương lai. Anh Han đã duyệt chạy song song nhiều phiên, mỗi phiên một môn. Chỉ làm môn `<môn>`, không sửa tệp nào ngoài `books-vi/<môn>/`.

Cách làm (đọc CLAUDE.md trước, mục "Bản dịch giáo trình dịch sẵn"):
1. `npm i --no-save acorn@8` rồi `node tools/books-vi.mjs --extract <môn>` (dùng Playwright có sẵn, tải chữ gốc OpenStax từ raw.githubusercontent.com).
2. Lặp: `python3 tools/vi-batch.py <môn> show 9000` → dịch toàn bộ các đoạn in ra → lưu bằng
   `python3 tools/vi-batch.py <môn> put <<'EOF'` … `EOF`, mỗi đoạn dịch cách nhau bằng một dòng chỉ có `@@`, đúng thứ tự và đúng số lượng.
   Lặp đến khi `show` in `DONE`.
3. Quy tắc dịch: tiếng Việt tự nhiên, dễ hiểu cho người không giỏi tiếng Anh; GIỮ NGUYÊN mọi ký hiệu ⟦n⟧ (công thức/code); GIỮ ĐÚNG SỐ CÂU của mỗi đoạn (app xen kẽ từng câu Việt – Anh); thuật ngữ chuyên môn lần đầu kèm tiếng Anh trong ngoặc, ví dụ "đạo hàm (derivative)"; tên riêng, số liệu, đơn vị giữ nguyên; code, kết quả in ra của chương trình, bảng số thì giữ nguyên; dòng ghi nguồn ảnh: "nguồn ảnh: chỉnh sửa từ tác phẩm của …". Không tóm tắt, không bỏ đoạn, không thêm ý.
4. Cứ khoảng 5 mục xong (xem số "done x/y" sau mỗi put) và khi xong hết: đóng gói và đẩy lên:
   ```
   node tools/books-vi.mjs --pack <môn> && node tools/books-vi.mjs --check
   git add books-vi/<môn> && git commit -m "Dịch sẵn <môn>: x/y mục"   # tên môn thật thay cho <môn>
   git fetch origin claude/happy-allen-qm16ke && git merge --no-edit FETCH_HEAD && git push origin HEAD:claude/happy-allen-qm16ke
   git fetch origin main && git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main
   ```
   Bị từ chối vì phiên khác vừa đẩy thì fetch + merge lại rồi đẩy lại (các phiên khác chỉ sửa thư mục books-vi/<môn khác>, không xung đột). Anh Han cho phép đẩy thẳng lên main khi soát đạt (CLAUDE.md). Không force-push, không rebase.
5. Làm liên tục đến khi xong trọn cuốn, không dừng giữa chừng để hỏi. Ngữ cảnh dài sẽ tự tóm tắt; bộ nhớ dịch nằm ở .cache và các tệp đã đẩy ở books-vi/<môn>/ nên làm tiếp được. Nếu phiên bị khởi động lại mất .cache: chạy lại bước 1, công cụ tự nạp lại bản dịch đã đóng gói.
6. Xong thì trả lời ngắn: môn, số mục, commit cuối.
7. Nếu phiên dừng vì hết hạn mức (usage limit) rồi được nhắn "tiếp tục": chạy `python3 tools/vi-batch.py <môn> status`; nếu .cache còn thì làm tiếp từ bước 2, mất thì làm lại bước 1. Trước khi làm tiếp, đẩy ngay phần đã dịch xong (bước 4).
