# Thẻ ôn giáo trình Đại Học H

Ngân hàng có 20.000 thẻ từ 32 giáo trình, tách khỏi 364 thẻ lộ trình. Mỗi mục nội dung có ít nhất một thẻ. Bỏ qua các trang Preface. Khi bật lộ trình, mục được đánh dấu đã đọc trong learning.bookReads tự mở thẻ, kể cả mục đã đánh dấu trước khi nâng cấp. Bỏ dấu sẽ ẩn thẻ nhưng giữ kết quả.

## Nguồn và đối chiếu

Mỗi tệp content/recall/<môn>.json có khóa là mã mục. Thẻ dùng dạng mảng để tiết kiệm dung lượng. Ba trường đầu là loại, gợi ý và đoạn đối chiếu. Môn, mã mục và vị trí trong mảng xác định thẻ. Không sắp xếp lại hoặc tái sử dụng vị trí cho kiến thức khác vì sẽ làm sai lịch đã lưu.

- image dùng tên ảnh gốc làm gợi ý và có thể có mô tả thay thế ở trường thứ tư. Truy xuất media theo repo và SHA trong books/<môn>.json. Giữ cả chú thích và phần ghi công của tác giả.
- qa dùng câu hỏi và lời giải từ cùng bài tập. term dùng thuật ngữ hoặc chủ đề của một đoạn. section dùng tiêu đề nhỏ và đoạn đối chiếu trong phần đó. recap gợi nhớ phần tiếp theo của một đoạn. Các đoạn là trích dẫn tự động để người học tự đối chiếu, chưa được duyệt thủ công từng thẻ.
- custom là tình huống bổ sung bằng tiếng Việt, tùy chọn hai trường tên ảnh AI và mô tả. Ảnh bổ sung chỉ minh họa, không thay thế hình chuyên môn.

Nguồn văn bản và hình gốc là các giáo trình OpenStax của Rice University. Xem tên sách, nguồn, giấy phép áp dụng trong books/<môn>.json và ngay trên thẻ. Thẻ chuyển thể tuân theo giấy phép tương ứng của giáo trình, trừ tài nguyên có ghi công hoặc điều khoản riêng. Bản dịch và gợi ý của Đại Học H không phải bản dịch chính thức của OpenStax.

## Làm cùng mỗi đợt dịch

1. Chạy python tools/book-cards.py để kiểm tra số lượng, trùng lặp chính xác, nguồn và độ phủ bản Việt. Không cần sinh lại toàn bộ ngân hàng. App dùng nguyên văn khóa tiếng Anh để tra books-vi của đúng mục và SHA, tự dùng bản Việt khi có. Mục chưa dịch giữ nguyên trích dẫn tiếng Anh. Không cần dịch lại các đoạn này hoặc gọi API.
2. Khi đọc soát mục dịch mới, chỉ xem các thẻ của mục tương ứng trong content/recall. Kiểm tra ngữ cảnh, ảnh, thuật ngữ và đáp án. Rà bù cả mục cũ. Nếu cần, sửa thẻ tại đúng vị trí để làm rõ cùng kiến thức, ưu tiên ảnh thực tế sẵn có. Với thẻ chuyển sang custom, lưu cả mẫu trong tools/recall-examples.json. Không điền câu hỏi chung chung cho đủ số. Ghi mốc kiểm tra từng mục trong .cache/card-review.tsv.
3. Không chạy --build trong lịch tự động. Tùy chọn này phục vụ tái tạo bản đầu từ cache CNXML và vi-work của cùng phiên bản. catalog.json và khối atlas-book-catalog phải trùng nhau. Không đổi tổng số hoặc vị trí thẻ. Chạy python tools/book-cards.py, node tools/es5-check.mjs và node --test tools/test/*.test.mjs. Nếu có thay đổi nội dung thẻ, kiểm tra giao diện, commit riêng rồi kiểm chứng GitHub Pages như với minh họa.

## Hạn mức học

Ôn sách và ôn lộ trình dùng cùng đồng hồ trong app, tối đa 60 phút học và ôn mỗi ngày theo giờ Việt Nam. Thẻ sách đã học đến hạn được ưu tiên trước thẻ mới. Cho phép tối đa 5 thẻ sách mới mỗi ngày và giảm khi tồn đọng. Không xếp thêm bài để học bù. Chỉ lưu kết quả từng thẻ đã chấm, dùng lịch FSRS của lộ trình. Khi ẩn trang, đồng hồ tạm dừng. Thời gian đọc ở trang ngoài không được đo.
