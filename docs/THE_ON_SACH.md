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

## Ba tầng kiến thức

Chạy `python tools/card-tiers.py --write` sau khi sửa thẻ và chạy lại không có `--write` để kiểm tra. Khối atlas-book-tiers trong next.html dùng một ký tự cho mỗi vị trí gốc. a, b, c lần lượt là cốt lõi (5.000), quan trọng (8.000), mở rộng (7.000). Chữ hoa đánh dấu thẻ có hình. Phân tầng tự động theo tỷ trọng của môn, ưu tiên ví dụ biên soạn, thuật ngữ, nội dung sát tiêu đề, hình có ngữ cảnh và độ phủ các mục. Đây là gợi ý học, chưa được chuyên gia duyệt từng thẻ. Kiểm tra lại khi rà nội dung và giữ nguyên ID.

Trong mỗi tầng, ưu tiên mục đã đọc, rồi mục và môn của tuần khi bật học trước, ưu tiên hình trong mỗi nhóm. Học trước được bật mặc định cả khi nâng cấp. App ghi nhớ lựa chọn tắt từ phiên bản này. Học trước chỉ mở thêm tầng cốt lõi và không đánh dấu đã đọc. Tắt tính năng sẽ ẩn các thẻ thuộc mục chưa đọc nhưng giữ lịch. Tiến độ đếm số thẻ đã chấm ít nhất một lần. Mục tiêu một năm là gặp trung bình khoảng 14 thẻ cốt lõi mỗi ngày.

## Hạn mức học

Khi bật lộ trình, cả học và ôn dùng chung 60 phút mỗi ngày theo giờ Việt Nam. Khi có thẻ sách, dành 25–35 phút ôn và làm quen thẻ, 15–25 phút đọc và 10 phút tự giải thích, vận dụng, liên hệ và kiểm tra. Ưu tiên các thẻ FSRS đến hạn. Khi ẩn trang, đồng hồ tạm dừng. Thời gian đọc ở trang ngoài không được đo.

Khởi đầu 15 thẻ sách mới. Lưu tối đa 30 kết quả gần nhất. Khi có ít nhất 5 lần ôn lại trong đó, tính tỷ lệ tự chấm Nhớ hoặc Dễ riêng trên lượt ôn lại. Từ 90% cho phép 20 thẻ, từ 80% cho phép 18, từ 70% cho phép 15, từ 50% cho phép 10, thấp hơn cho phép 5. Nếu chưa đủ lượt ôn lại, kết quả chấm lần đầu chỉ có thể làm giảm mức khởi đầu sau ít nhất 5 lần chấm. Giảm thêm theo thời gian trung bình, giờ còn lại và lượng thẻ đến hạn hôm nay và ngày mai. Không dồn chỉ tiêu sang ngày sau.

## Hình thực tế cho 5.000 thẻ cốt lõi

Chạy `python tools/core-visuals.py --limit 6` để tìm thẻ thiếu ảnh. Có thể lọc bằng `--course college-success` hoặc dùng `--originals` để xem hàng chờ rà hình gốc. Xem cả câu hỏi, đáp án và ảnh trước khi duyệt. Không suy diễn ảnh thật từ tên tệp hoặc mô tả. Với ảnh chụp gốc đã kiểm tra đúng bối cảnh, ghi cặp "môn/mục/vị trí" và tên tệp gốc vào tools/core-photos.json. Chỉ ghi khi đã xem ảnh.

Tạo cảnh minh họa thực tế bằng ImageGen, ưu tiên những chi tiết giúp tự suy luận. Đặt tệp nhẹ trong content/illustrations. Với thẻ chữ, thêm tên tệp và mô tả Việt ở trường 4–5. Với thẻ image có sơ đồ hoặc hình chuyên môn, giữ nguyên hình và mô tả gốc (trường 4 để trống nếu thiếu), bổ sung ví dụ đời thường ở trường 5–6. Không đổi mã hoặc thay đổi kiến thức để đạt chỉ tiêu. Kiểm tra thẻ trên app và đồng bộ mẫu custom. Chạy lại công cụ phân tầng, kiểm tra số liệu, giao diện và tài nguyên trên Pages. Chỉ tính hoàn tất sau khi hai hàng chờ đều trống và ảnh hiển thị đúng.

### Ưu tiên tháng đầu

Danh sách atlas-month trong next.html giữ cố định 600 mã cốt lõi của bốn môn đầu (105 Kỹ năng học tập, 189 Tâm lý học, 132 Triết học, 174 Toán đương đại). Khi bật học trước, thẻ mới trong nhóm này được ưu tiên đến khi hết, kể cả sau 30 ngày. Lịch ôn, giới hạn 60 phút và chế độ chỉ ôn mục đã đọc vẫn giữ nguyên. Hai hàng chờ core-visuals.py ưu tiên nhóm này. Duyệt theo mã, tránh lặp lại ảnh đã xem. Chạy kiểm thử để phát hiện nếu thay đổi phân tầng làm mất mã trong nhóm.
Sau khi xem hình gốc cần thêm ví dụ đời thực, ghi mã thẻ và tên ảnh gốc vào tools/core-supplements.json để chuyển sang hàng chờ tạo cảnh, tránh rà lặp. Thẻ tự rời hàng chờ sau khi bổ sung ảnh.
