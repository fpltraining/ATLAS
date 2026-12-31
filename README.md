# Đại Học H – ATLAS

**Nếu mỗi ngày chỉ có một tiếng, hôm nay nên học gì và bao giờ cần ôn lại?**

ATLAS là ứng dụng tự học bằng tiếng Việt. Mỗi buổi có một việc cụ thể để làm, một đoạn để đọc và một câu hỏi để thử giải thích lại bằng lời của bạn.

**[Học thử 3 phút](https://fpltraining.github.io/ATLAS/next.html#/demo)** · **[Vào lộ trình 52 tuần](https://fpltraining.github.io/ATLAS/next.html#/lo-trinh)** · [Xem video 43 giây](https://fpltraining.github.io/ATLAS/docs/media/atlas.mp4) · [Tiến độ dịch và nguồn](docs/STATUS.md)

[![Màn hình Hôm nay với đồng hồ 60 phút và bài chia giờ học](docs/media/dashboard.webp)](https://fpltraining.github.io/ATLAS/next.html)

## Bắt đầu từ một việc nhỏ

1. Mở [bài thử về trí nhớ](https://fpltraining.github.io/ATLAS/next.html#/demo). Nhìn ba khung hình, che hình, thử kể lại rồi lật thẻ. Bản thử không ghi điểm hoặc tạo lịch ôn.
2. Chọn **Bắt đầu học**, giữ mức **60 phút** để vào lộ trình. Học trên trình duyệt không cần tài khoản. Các mức khác mở kế hoạch linh hoạt.
3. Buổi đầu dành 15 phút quan sát, 25 phút đọc và 20 phút thực hành. Các buổi sau có thể dành một phần thời gian cho thẻ đến hạn. Khi hết giờ, hôm sau bạn có thể học tiếp bước đang dở.
4. Đánh dấu mục sách đã đọc xong nếu muốn ôn. Thẻ sách chỉ đủ điều kiện từ ngày hôm sau theo giờ Việt Nam. Thử nhớ trước, sau đó tự chấm để ứng dụng lên lịch ôn.

## Có gì trong ứng dụng?

| Thành phần | Có thể làm gì? |
|---|---|
| 52 tuần, 364 buổi | Khám phá một chủ đề mỗi tuần, đọc 32 mục sách chính và 20 bài đọc bổ sung, giải thích và thực hành. |
| 7 học viện | AI và kỹ thuật, kinh doanh, tài chính, khoa học, công nghệ tương lai, lãnh đạo và tư duy phản biện. |
| Thư viện OpenStax | Đọc 32 giáo trình ngay trong ứng dụng. Chọn song ngữ Việt – Anh ở mục đã dịch. Một số mục vẫn chỉ có tiếng Anh. |
| 20.000 thẻ giáo trình | 5.000 thẻ cốt lõi, 8.000 thẻ quan trọng và 7.000 thẻ mở rộng. Nhiều thẻ trích tự động, đang được rà nội dung và bổ sung hình. |
| Ôn cách quãng | Lộ trình và thẻ sách dùng công thức dài hạn của [FSRS-5](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm) theo ngày. Xem kết quả tự chấm ở các khoảng 7–29, 30–89 và từ 90 ngày giữa hai lượt ôn. |
| Thực hành | Sổ tay, sổ lỗi, dự án, tự đánh giá tuần, tháng, quý và cuối năm. |

| Thư viện | Đọc song ngữ | Tiến độ |
|---|---|---|
| ![Bìa và bộ lọc sách](docs/media/library.webp) | ![Ví dụ về trí nhớ](docs/media/reader.webp) | ![Thống kê tự chấm](docs/media/progress.webp) |

Lộ trình giúp xây dựng nền tảng. Không yêu cầu hoàn thành 32 cuốn hoặc 20.000 thẻ trong một năm. Kết quả do người học tự chấm, không phải chứng nhận năng lực. ATLAS không cấp bằng hay tín chỉ chính thức.

## Nội dung, quyền riêng tư và giới hạn

- [Danh sách từng cuốn, nguồn, giấy phép và độ phủ](docs/STATUS.md). OpenStax thuộc Đại học Rice. ATLAS là dự án độc lập. Bản Việt có AI hỗ trợ, có thể có sai sót và chưa được OpenStax phê chuẩn. Hãy đối chiếu nguyên bản khi cần. Hình AI chỉ minh họa.
- Tiến độ lưu trong trình duyệt. Hãy xuất bản sao ở **Hồ sơ & dữ liệu** trước khi xóa dữ liệu trang hoặc chuyển máy. Đăng xuất vẫn để lại dữ liệu học trên thiết bị. Tránh dùng chung hồ sơ trình duyệt.
- Cần mạng để tải sách và hình. Đồng bộ tài khoản, Mentor và một số bài thi cần máy chủ, tùy quyền truy cập và hạn mức. Đăng ký có thể bị giới hạn. Không nhập bí mật vào nội dung gửi Mentor.
- [Điều kiện sử dụng](LICENSE.md) · [Bảo mật và phạm vi kiểm tra](SECURITY.md). Mã được công khai để tham khảo. Không mặc định rằng mọi tài nguyên đều có cùng giấy phép.

## Dành cho người phát triển

Bản hiện tại là **next.html**. Tệp index.html là ứng dụng cũ, được giữ để bảo toàn dữ liệu và hỗ trợ chuyển đổi.

Sau khi có bản sao hợp lệ, có thể chạy bản tĩnh bằng Python 3. Trước khi chạy riêng, đặt `apiBase` thành chuỗi rỗng trong khối `atlas-config` của next.html để tắt kết nối tới máy chủ dự án. Nếu cần đồng bộ, cấu hình Worker và D1 của bạn theo [tài liệu thiết lập](docs/PHASE5_SETUP.md) và chỉ cho phép tên miền của bạn. Không đưa khóa máy chủ vào HTML.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Mở [trang cục bộ](http://127.0.0.1:8080/next.html). Chỉ phục vụ máy cá nhân. Không công khai thư mục làm việc có chứa cache và dữ liệu nội bộ.

### Kiểm tra trước khi đề nghị thay đổi

Dùng Node.js 22.18+ và Python 3.10+ tại thư mục gốc.

```sh
npm install --no-save --no-audit --no-fund acorn@8 @electric-sql/pglite@0.2.17 playwright
npx playwright install chromium
node tools/es5-check.mjs
node tools/build-lessons.mjs --check
node tools/build-program.mjs --check
node tools/build-books.mjs --check
node tools/books-vi.mjs --check
python3 tools/book-cards.py
python3 tools/card-tiers.py
python3 tools/release-status.py --check
node --test tools/test/*.test.mjs
node tools/launch-check.mjs
```

Xem [kiến trúc](docs/ARCHITECTURE.md), [quy trình dịch](docs/DICH_SACH.md) và [quy trình thẻ](docs/THE_ON_SACH.md). Khi bổ sung bản dịch hoặc thẻ, chạy `python3 tools/release-status.py` rồi kiểm tra thay đổi trong docs/STATUS.md. Giữ mã định danh bài và thẻ để bảo toàn lịch ôn.

### Góp ý

[Đề xuất cải tiến hoặc báo lỗi](https://github.com/fpltraining/ATLAS/issues). Với lỗi dịch, vui lòng ghi tên sách, mã mục, một đoạn ngắn cần sửa, đề xuất và nguồn đối chiếu. Với lỗi giao diện, cho biết thiết bị, trình duyệt và các bước tái hiện. Che thông tin cá nhân trong ảnh. Không đăng công khai dữ liệu tài khoản hoặc bản sao lưu.
