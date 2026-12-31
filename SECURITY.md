# Bảo mật và dữ liệu cá nhân

Dùng hồ sơ trình duyệt riêng. Ứng dụng lưu dữ liệu học và phiên đăng nhập trong bộ nhớ cục bộ theo nguồn web. Các trang chung nguồn có thể truy cập cùng vùng lưu trữ. Khi triển khai cho nhiều người, nên dùng một tên miền riêng, HTTPS và chỉ chạy mã đã kiểm tra. Đăng xuất không xóa sổ tay hoặc bản học cục bộ. Bảo vệ tệp sao lưu như dữ liệu cá nhân.

Đồng bộ có thể gửi bản học gồm sổ tay đến máy chủ. Khi đổi tài khoản hoặc có hai bản khác nhau, kiểm tra đúng tài khoản trước khi chọn. Không chấp thuận gửi bản của người khác. Dùng hồ sơ trình duyệt riêng cho từng tài khoản. Chức năng Mentor có thể gửi câu hỏi và ngữ cảnh cho dịch vụ AI bên thứ ba.

## Phạm vi kiểm tra

- Kiểm thử cục bộ với tài khoản mô phỏng và SQLite cho đăng ký, phiên, giới hạn lượt, phân tách dữ liệu, sao lưu và xung đột phiên bản. Không sử dụng khóa hoặc tài khoản thực trong kiểm thử.
- Kiểm thử trình duyệt với máy chủ giả lập cho xác nhận đồng bộ và thay đổi trong lúc đang gửi.
- Chưa kiểm định tải thực tế hoặc kiểm toán bảo mật độc lập. Trước khi mở rộng đăng ký, kiểm tra giới hạn chi phí, dung lượng D1, sao lưu, khả năng khôi phục và cấu hình CORS của bản triển khai. Giữ danh sách cho phép đăng ký nếu chưa có kế hoạch vận hành.

## Báo cáo riêng tư

Nếu phát hiện vấn đề, dùng mục **Security → Report a vulnerability** trên GitHub nếu được bật, hoặc liên hệ riêng với người quản lý kho. Không công bố token, mật khẩu, dữ liệu học hoặc thông tin cá nhân trong issue. Không kiểm thử trên tài khoản của người khác.
