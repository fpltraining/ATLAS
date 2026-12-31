# Dịch giáo trình Đại Học H

Kiểm tra phiên đang chạy để tránh dịch trùng. Đồng bộ bằng `git fetch origin main` và `git merge --ff-only origin/main`. Khi lịch sử phân nhánh, dừng xuất bản để kiểm tra. Ưu tiên bài và mục lục sắp học, các bài chính còn thiếu trong [lộ trình](STATUS.md) và nhóm 600 thẻ đầu. Giữ nguyên mã mục và bản gốc.

Cách làm (đọc CLAUDE.md trước, mục "Bản dịch giáo trình dịch sẵn"):
1. `npm i --no-save acorn@8` rồi `node tools/books-vi.mjs --extract <môn>` (dùng Playwright có sẵn, tải chữ gốc OpenStax từ raw.githubusercontent.com).
2. Lặp: `python3 tools/vi-batch.py <môn> show 9000` → dịch toàn bộ các đoạn in ra → lưu bằng
   `python3 tools/vi-batch.py <môn> put <<'EOF'` … `EOF`, mỗi đoạn dịch cách nhau bằng một dòng chỉ có `@@`, đúng thứ tự và đúng số lượng.
   Lặp đến khi `show` in `DONE`.
3. Quy tắc dịch: tiếng Việt tự nhiên, dễ hiểu cho người không giỏi tiếng Anh; GIỮ NGUYÊN mọi ký hiệu ⟦n⟧ (công thức/code); GIỮ ĐÚNG SỐ CÂU của mỗi đoạn (app xen kẽ từng câu Việt – Anh); thuật ngữ chuyên môn lần đầu kèm tiếng Anh trong ngoặc, ví dụ "đạo hàm (derivative)"; tên riêng, số liệu, đơn vị giữ nguyên; code, kết quả in ra của chương trình, bảng số thì giữ nguyên; dòng ghi nguồn ảnh: "nguồn ảnh: chỉnh sửa từ tác phẩm của …". Không tóm tắt, không bỏ đoạn, không thêm ý.
4. Đối chiếu từng đoạn với nguyên bản, kể cả phần không có cảnh báo. Chỉ đóng gói bản đã duyệt bằng `node tools/books-vi.mjs --pack <môn>`. Chọn từng đường dẫn đã duyệt để đưa vào commit. Kiểm tra danh sách bằng `git diff --cached --name-only` và `git diff --cached --check`.
5. Chạy `python .cache/validate.py` nếu có, `node tools/books-vi.mjs --check`, `node tools/es5-check.mjs` và `node --test tools/test/*.test.mjs`. Chỉ commit khi đạt. Người có quyền xuất bản kiểm tra lại `git fetch origin main` và `git merge-base --is-ancestor origin/main HEAD` trước khi đẩy lần lượt `git push origin HEAD:codex/books-vi` và `git push origin HEAD:main`. Nếu bị từ chối, kiểm tra thay đổi trên máy chủ. Không đẩy cưỡng bức.
6. So sánh từng tệp đã đăng trên GitHub Pages với bản đã duyệt. Cập nhật báo cáo bằng `python tools/release-status.py`, kiểm tra với `python tools/release-status.py --check` và commit báo cáo riêng. Khi mất bộ nhớ đệm, trích xuất lại từ bước 1 rồi đối chiếu với các tệp đã xuất bản.
