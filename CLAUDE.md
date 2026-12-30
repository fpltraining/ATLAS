# Đại học Tương lai (mã nội bộ ATLAS) · Personal Intelligence Academy

Người phụ trách: anh Han. Trả lời bằng tiếng Việt, ngắn gọn, thực tế.
Repo này **không liên quan** tới `ATLAS-Hoc` (ConnectLife, app học ngoại ngữ riêng của anh Han): không đụng tới repo đó.

## Sản phẩm (anh Han chốt 25/11/2026)

- Tên hiển thị: **Đại học Tương lai** (anh Han đổi 30/12/2026). Tên nội bộ vẫn là ATLAS: không đổi namespace `ATLAS.*`, khoá lưu, tên cache, đường dẫn repo. "ATLAS cũ" vẫn là tên của app cũ (`index.html`).
- Đại học Tương lai là đại học cá nhân với **đúng 7 học viện**: AI & Engineering, Business, Finance, Science, Future Technology, Leadership, Critical Thinking. Không có học viện thứ 8.
- **Không có tính năng học ngoại ngữ** (không học viện ngoại ngữ, không kho từ vựng, không luyện nghe nói). Giao diện tiếng Việt.
- **Bài học song ngữ Việt – Anh** (anh Han chốt 30/12/2026): mỗi bài có bản tiếng Anh đầy đủ ở `content/lessons/en-*.json` (ghép vào `lesson.en`, `build-lessons.mjs` kiểm cấu trúc khớp bản Việt; đã đủ 44/44 bài ngày 30/12/2026). Người học chọn Song ngữ / Tiếng Việt / English ở thanh dính đầu trang bài học, trang môn, mục lục và trang đọc giáo trình (`UI.langBar`, route có `lang: true`; anh Han yêu cầu 30/12/2026), hoặc ở Hồ sơ (`settings.lessonLang`, mặc định song ngữ). Song ngữ: đoạn dài xen kẽ từng câu Việt rồi Anh khi số câu khớp (`A.pairSentences`), không khớp thì cả đoạn. Mọi dòng tiếng Anh có loa (thường + Chậm), dùng **giọng trong máy** (Web Speech API, tự chọn giọng tiếng Anh tốt nhất; `settings.voice` chỉ còn `system`). Kokoro đã bỏ 30/12/2026: anh Han nghe thử trên iPad (cả q8 lẫn fp32) vẫn như robot, giọng máy nghe hay. Loa là công cụ đọc bài song ngữ (anh Han yêu cầu 30/12/2026), không phải khoá học ngoại ngữ.
- Trang chính `#/` là "Hôm nay học gì": các bước đánh số (ôn → học bài, có đầu vào/đầu ra → luyện tập trong bài → ghi một câu), "Học thêm (không bắt buộc)" và 3 con số tiến độ. Thứ tự bài (`A.nextLesson`): hết cấp Nền tảng các học viện rồi mới lên cấp cao; cùng cấp thì học viện ưu tiên trước. Môn đại học gợi ý: `A.suggestCourse`.
- Triết lý học: Learn → Recall → Explain → Apply → Build → Reflect → Master. Điểm năng lực chỉ tính từ bằng chứng (câu trả lời, bài tập, dự án), không tính lượt mở trang.
- Mỗi tính năng ghi rõ trạng thái: hoạt động thật / xem thử / chưa triển khai (mục `features` trong khối `atlas-content`). Không nút giả, không số liệu giả, không trích dẫn bịa.
- Finance chỉ mang tính giáo dục: không khuyên mua/bán cá nhân hoá, không cam kết lợi nhuận; số liệu ghi nguồn và ngày.

## Kiến trúc

- Một file HTML, **ES5 thuần** (không arrow function, let/const, template literal, optional chaining), chạy được trên Safari iOS cũ.
- Bản mới là `next.html` (anh Han đã duyệt 30/12/2026). `index.html` là ATLAS cũ, **giữ nguyên, không đổi thành legacy.html** (anh Han chốt 30/12/2026).
- `next.html` gồm các khối: `atlas-config` (cấu hình công khai), `atlas-content` (JSON nội dung, sửa nội dung ở đây), `atlas-core` (logic thuần, không DOM, có test), `atlas-ui-kit` (component, khung app, router), `atlas-ui-illo` (minh hoạ), `atlas-ui-*` (các trang), `atlas-ui-boot` (khởi động). Sprite logo/icon nằm giữa `BRAND-SPRITE-BEGIN/END`, do `tools/build-brand.mjs` sinh ra.
- Host app: GitHub Pages (giữ nguyên). Máy chủ (đăng nhập, AI Mentor, sau này đồng bộ): Cloudflare Workers + D1 ở `worker/` (anh Han chốt 30/12/2026, thay Supabase). D1 `atlas-academy` đã tạo, đã chạy `0001_init.sql`.
- Giờ luôn là giờ Việt Nam: lưu chuỗi ISO có `+07:00` (`ATLAS.vnIso`).
- Chi tiết: `docs/PRODUCT_MAP.md`, `docs/ARCHITECTURE.md`, `docs/MIGRATION.md`.

## Dữ liệu: không được làm mất

- Khoá cũ `atlas_local_state_v1` **chỉ được đọc**: không sửa, không xoá. Dữ liệu mới ở `atlas_academy_state_v1`.
- Mọi app GitHub Pages của anh Han dùng chung bộ nhớ trình duyệt (`fpltraining.github.io`): không gọi `localStorage.clear()`, không xoá khoá của app khác, không đặt tên cache bắt đầu bằng `atlas-` (service worker của ATLAS-Hoc xoá các cache đó). Cache của ATLAS mới dùng tiền tố `atlasacademy-`.
- Giờ trong dữ liệu cũ là giờ VN nhưng gắn chữ `Z`: đổi bằng `ATLAS.fromLegacyTime`, không đọc thẳng bằng `new Date(x)`.
- Không đổi schema D1 khi chưa có SQL gỡ (`worker/rollback/`) và cách sao lưu.

## Bảo mật

- Không để khoá bí mật trong app: trình duyệt chỉ có địa chỉ Worker (`apiBase`) và token phiên. Worker lấy người dùng từ token phiên, không tin `user_id` do trình duyệt gửi.
- Mật khẩu chỉ lưu bản băm PBKDF2, token chỉ lưu SHA-256. Khoá Claude và `SIGNUP_EMAILS` nằm trong Worker Secrets.
- AI Mentor: bắt đăng nhập, giới hạn lượt và độ dài, không lưu nội dung hỏi trên máy chủ.

## Soát trước khi đẩy code

```bash
npm i --no-save acorn@8
```

```bash
node tools/es5-check.mjs
```

```bash
node --test tools/test/*.test.mjs
```

GitHub Actions chạy y hệt mỗi lần đẩy code. Anh Han cho phép (30/12/2026): soát đạt hết thì đẩy nhánh dev rồi đưa thẳng lên `main` (fast-forward), không cần hỏi lại. Soát bằng trình duyệt thật (cần Playwright, không chạy trong CI): `node tools/browser-check.mjs`.

## Tiến độ

- Phase 0, audit: xong 25/11/2026.
- Phase 1, bản đồ sản phẩm và kiến trúc: xong. `next.html` là trang kiểm tra chỉ đọc (dữ liệu cũ, thử chuyển, khung 7 học viện, trạng thái tính năng); lõi chuyển dữ liệu có test; SQL Supabase viết sẵn, chưa chạy.
- Phase 2, bộ nhận diện và design system: xong, chờ anh Han duyệt (`next.html#/design`, `docs/DESIGN_SYSTEM.md`). Hình học logo/icon chỉ sửa trong `tools/build-brand.mjs`.
- Phase 3a (nội dung): xong. 44 bài / 17 module (thêm 30/12/2026 module "Vững vàng trước áp lực" và bài "Kế hoạch tài chính khi thu nhập giảm", anh Han yêu cầu) ở khối `atlas-lessons`, sinh bằng `node tools/build-lessons.mjs` từ `content/lessons/*.json` (sửa nội dung ở đó, không sửa tay khối này). Liên kết nguồn soát bằng workflow "Liên kết nguồn".
- Phase 3b (giao diện học): xong ở `next.html`, chờ anh Han duyệt. Có: chào mừng + chuyển dữ liệu cũ (hỏi trước, khoá cũ chỉ đọc), thiết lập lộ trình, Tổng quan, 7 trang học viện, trình đọc bài 13 mục (câu hỏi, tự giải thích, áp dụng, hoàn thành), Nhiệm vụ hôm nay, Ôn tập cơ bản, Hồ sơ & dữ liệu (sao lưu/khôi phục).
- Đồng bộ dữ liệu học lên D1: xong 30/12/2026. Bảng `learning_state` + `learning_backups` (`worker/migrations/0002_sync.sql`, gỡ `worker/rollback/0002_sync_down.sql`). Worker `GET/PUT/DELETE /sync`, `POST /sync/backup`; app khối `atlas-ui-sync`, khoá máy `atlas_academy_sync_v1` (rev đã đồng bộ + có sửa chưa gửi). Không tự trộn: hai bên cùng sửa thì hỏi, bản không chọn được giữ trên máy chủ (tối đa 10 bản). Lõi `syncDecide` có test. Không đổi `index.html`.
- Phase 4 (đo năng lực): xong ở `next.html`, chờ anh Han duyệt. Sổ lỗi (`#/mistakes`: nguyên nhân, ghi chú, làm lại), đánh giá đầu vào (`#/assessment`: 2 câu mỗi học viện, gợi ý cấp bắt đầu, đặt học viện yếu làm ưu tiên; không tạo lỗi, không tính năng lực), Tiến độ (`#/progress`). Lõi: `updateMistake`, `buildAssessment`, `finishAssessment`, `weakestAcademies` có test.
- Phase 6 (Project Lab + Knowledge Vault): xong ở `next.html`. Dự án theo 5 bước, gắn chuẩn đầu ra, hoàn thành ghi bằng chứng "Tạo ra" (tự chấm); Vault có tìm không dấu, liên kết, liên kết ngược, thẻ ôn từ ghi chép, đồ thị tri thức. Lõi có test.
- Phase 5 (AI Mentor + đăng nhập): code xong ở `worker/` (test `tools/test/worker.test.mjs` chạy trên node:sqlite, đã thử `wrangler dev`) và `next.html` (`#/mentor`, đăng nhập ở `#/settings`). Đã chạy thật 30/12/2026: Worker `atlas-academy.truc-tiep.workers.dev` (Cloudflare tự build từ nhánh `claude/happy-allen-qm16ke`, thư mục `worker`), `apiBase` đã điền, `ai-mentor` là live. App trên GitHub Pages: `fpltraining.github.io/ATLAS/next.html` (chữ ATLAS viết hoa).
- Chương trình 120 tín chỉ = 5.400 giờ (anh Han chốt 30/12/2026: dùng giáo trình mở): 32 môn, tất cả dùng sách OpenStax (anh Han chốt 30/12/2026: thay 11 môn video bằng sách đọc song ngữ trong app; **cùng ngày 18:22 anh nói rõ không chốt bỏ các môn video Harvard/MIT**, xem mục Bài giảng video) ở `content/program.json`, sinh khối `atlas-program` bằng `node tools/build-program.mjs` (CI chạy `--check`). Trang `#/program`, `#/course/:id`: ghi giờ (tự khai, ghi rõ), bài tổng kết; qua môn = đủ 80% giờ + tổng kết ≥ 300 ký tự + bài thi cuối môn ≥ 70%. Bài thi: Worker `POST /exam` (`worker/src/exam.ts`, structured outputs, máy chủ tự tính điểm, dùng chung hạn mức Mentor, lỗi thì hoàn lượt, không lưu đề/bài làm); app lưu đề đang làm ở `learning.examDrafts`, kết quả ở `learning.courseExams` (điểm cao nhất). Bài cầu nối: mỗi môn có `bridges` (1–4 bài học của trường) trong `content/program.json`, `build-program.mjs` kiểm bài có thật; hiện ở trang môn và mục Học thêm (`A.courseBridges`, `A.nextBridge`). Không gọi là "bài ATLAS": gọi là bài học của trường.
- Gộp và giáo trình trong app (anh Han yêu cầu 30/12/2026): menu chỉ còn "Học viện & môn học"; trang học viện có cả bài học của trường và môn đại học của học viện đó (`UI.courseList`), `#/program` là trang tổng 120 tín chỉ. Cả 32 môn OpenStax đọc ngay trong app: `content/program.json` có `book {repo, sha, collection}` (ghim commit), `node tools/build-books.mjs` sinh mục lục `books/<môn>.json` + `worker/src/books.gen.ts` (CI chạy `--check`). App tải chữ gốc CNXML từ raw.githubusercontent.com, dịch qua Worker `POST /book/vi` (bắt đăng nhập; máy chủ tự tải bản gốc và chỉ dịch đoạn có thật trong đó; công thức giữ bằng ký hiệu ⟦n⟧; bản dịch lưu chung D1 `book_vi` theo SHA-256 đoạn gốc; hạn mức `translate_usage`, `TRANSLATE_DAILY_LIMIT` mặc định 300 lượt/ngày). Migration `0003_books.sql`, gỡ `worker/rollback/0003_books_down.sql`. Đã đọc mục nào: `learning.bookReads` (tự đánh dấu, không tính năng lực). Song ngữ giáo trình cũng xen kẽ từng câu Việt rồi Anh (`A.pairSentences`, máy dịch được dặn giữ đúng số câu), dịch theo nhóm tối đa 25 đoạn hoặc 3.000 ký tự (mỗi nhóm tốn 1 lượt), 4 nhóm song song, hiện dần từ trên xuống. Ghi nguồn + giấy phép CC BY-NC-SA ở cuối mỗi trang đọc, ghi rõ bản Việt là máy dịch. Code trong sách (Python) giữ nguyên, không dịch, hiện dạng khối code. Dữ liệu cũ của 11 môn đã thay (mã cs50x, mit-*, elements-ai, intro-cs-openstax) vẫn nằm trong dữ liệu học, chỉ không hiện.
- Bài giảng video Harvard/MIT giọng Việt (anh Han chốt 30/12/2026: giữ các môn này, đổi giọng đọc sang tiếng Việt, nguồn nào tốt thì dùng): **không bỏ lần nữa**. Khối `atlas-ui-video`, trang `#/videos`, `#/video/:môn/:bài`; dữ liệu `videos/index.json` + `videos/<môn>/<bài>.json` (`seg` = [giây, lời Việt]). Video nhúng từ YouTube chính thức, tắt tiếng gốc, giọng Việt trong máy đọc theo mốc giây, câu dài thì video đứng chờ. Là phần học thêm cạnh 32 môn, không đổi 120 tín chỉ. Nguồn từng môn, giấy phép, tiến độ, cách làm tiếp: `docs/VIDEO_VI.md`.
- Bản dịch giáo trình dịch sẵn, không trả tiền (anh Han chốt 30/12/2026: không đáng tốn tiền API cho phần dịch). Worker không gọi Claude để dịch trừ khi đặt biến `BOOK_TRANSLATE=on`; `/book/vi` chỉ trả bản dịch cũ đã lưu ở D1. Bản dịch mới do Claude Code dịch trong phiên làm việc (gói Claude của anh Han): `node tools/books-vi.mjs --extract <môn>` tách đoạn (dùng đúng bộ đọc của app) ra `.cache/vi-work/`, dịch thành `<mục>.vi.json` (mảng cùng thứ tự, giữ ⟦n⟧, giữ đúng số câu để xen kẽ), `--pack <môn>` ghi `books-vi/<môn>/<mục>.json` (khoá = đoạn tiếng Anh), CI chạy `--check`, `--status` xem tiến độ. App tải `books-vi/` từ GitHub Pages, không cần đăng nhập; mục chưa dịch sẵn hiện tiếng Anh. Thứ tự dịch: Python trước, các cuốn khác khi anh Han cần. Tiến độ từng cuốn và cách làm tiếp: `docs/VI_PROGRESS.md` (tự cập nhật mỗi lần đẩy; xem trước khi dịch để khỏi trùng việc với Claude Duet).
- Phiên đăng nhập lưu ở khoá `atlas_academy_auth_v1`; đăng xuất ghi rỗng (không dùng `removeItem`).
- Sau mỗi phase báo: đã kiểm tra gì, tệp nào đổi, tính năng nào chạy thật, test nào đã chạy và kết quả, việc còn lại. Còn lỗi nghiêm trọng thì không sang phase sau.
