# ATLAS · Kiến trúc

Ghi chú kiến trúc từ giai đoạn 1. Xem [README](../README.md) để biết tính năng hiện hành.

## Nguyên tắc

- Giữ stack đang chạy và quy ước của anh Han: **một file HTML, ES5 thuần, GitHub Pages**; máy chủ trên Cloudflare (anh Han chốt 30/12/2026, thay Supabase). Không đưa React, Next.js hay TypeScript vào phía trình duyệt (brief gợi ý các công nghệ này nhưng cũng dặn không ép đổi stack).
- Phần máy chủ duy nhất là Cloudflare Worker `atlas-academy` (`worker/`, TypeScript) với D1 (SQLite): đăng nhập, AI Mentor, đồng bộ tiến độ.
- Phase nào cũng phải chạy được ngay và không làm mất dữ liệu.

## Cấu trúc thư mục

```
index.html                 Bản cũ, giữ nguyên
next.html                  Đại Học H – ATLAS, bản dùng cho lộ trình 52 tuần
  <!-- BRAND-SPRITE -->       sprite SVG logo + icon (sinh bởi tools/build-brand.mjs)
  <script id="atlas-config">  cấu hình công khai (`apiBase`: địa chỉ Worker) — không chứa khoá bí mật
  <script id="atlas-content" type="application/json">  nội dung có số phiên bản
  <script id="atlas-core">    logic thuần ES5 (window.ATLAS), không đụng DOM
  <script id="atlas-ui-kit">  component, khung app, router, lưu dữ liệu (window.UI)
  <script id="atlas-ui-illo"> minh hoạ SVG/HTML vẽ từ dữ liệu
  <script id="atlas-lessons"> JSON bài học (sinh bằng tools/build-lessons.mjs, không sửa tay)
  <script id="atlas-engine">  lộ trình, ôn tập, sổ lỗi, năng lực, nhiệm vụ ngày (logic thuần, có test)
  <script id="atlas-ui-design">   bộ nhận diện, dữ liệu ATLAS cũ (chỉ đọc)
  <script id="atlas-ui-learn">    chào mừng, thiết lập, tổng quan, học viện, nhiệm vụ hôm nay
  <script id="atlas-ui-lesson">   trình đọc bài 13 mục
  <script id="atlas-ui-review">   ôn tập; trang "chưa triển khai" của Project Lab, Vault, Mentor, Tiến độ
  <script id="atlas-ui-progress"> Sổ lỗi, đánh giá đầu vào, Tiến độ
  <script id="atlas-ui-build">    Project Lab, Knowledge Vault, đồ thị tri thức
  <script id="atlas-ui-mentor">   đăng nhập (email + mật khẩu qua Worker, XMLHttpRequest), trang AI Mentor
  <script id="atlas-ui-sync">     đồng bộ dữ liệu học lên D1 (GET/PUT /sync, hỏi khi hai bên cùng sửa)
  <script id="atlas-ui-settings"> hồ sơ học, giao diện, sao lưu / khôi phục
  <script id="atlas-ui-boot"> khởi động
brand/                     logo, icon (SVG + PNG) — xem docs/DESIGN_SYSTEM.md
tools/build-brand.mjs      nguồn hình học duy nhất của logo và icon
tools/es5-check.mjs        soát cú pháp ES5 và các hàm chỉ có trên iOS mới
tools/test/*.test.mjs      kiểm thử lõi (Node, chạy khối atlas-core trong vm)
tools/browser-check.mjs    soát bằng Chromium thật, cỡ iPad và iPhone (cần Playwright)
worker/                    Cloudflare Worker: src/ (app.ts, auth.ts, lib.ts, index.ts), migrations/ + rollback/ (D1)
supabase/                  SQL Supabase viết từ Phase 1, chưa từng chạy; giữ làm tham khảo cho đồng bộ trên D1
docs/                      PRODUCT_MAP, ARCHITECTURE, MIGRATION
```

Vì sao chia khối trong một file: vẫn đúng một file để anh Han tải lên GitHub bằng tay, nhưng nội dung không nằm rải rác trong code (yêu cầu Phần 12) và lõi kiểm thử được bằng Node.

Khi nội dung bài học lớn dần (ước chừng trên 1,5 MB), chuyển bài học sang bảng D1 hoặc file tĩnh (id + version), app tải khi cần và lưu tạm trên máy. Chưa làm.

## Bộ nhớ trình duyệt: dùng chung với các app khác

Mọi app GitHub Pages của anh Han cùng origin `https://fpltraining.github.io`, nên dùng chung localStorage, IndexedDB và Cache Storage (khoảng 5 MB localStorage cho cả origin trên Safari).

| Khoá | Của app | ATLAS mới được làm gì |
|---|---|---|
| `atlas_local_state_v1` | ATLAS cũ | Chỉ đọc |
| `atlas_nav_more` và các khoá khác của ATLAS cũ | ATLAS cũ | Không đụng |
| `sb6` … `sb9` | Scouting Book (S-TayCoach) | Không đụng |
| Các khoá, cơ sở dữ liệu và cache của ConnectLife | ATLAS-Hoc | Không đụng |
| `atlas_academy_state_v1` | ATLAS mới | Đọc và ghi |

- `ATLAS.storage()` cố ý chỉ có `get` và `set`, không có hàm xoá.
- Cache Storage (khi có service worker ở Phase 3): tiền tố `atlasacademy-`. Không dùng `atlas-`, vì service worker của ATLAS-Hoc xoá mọi cache bắt đầu bằng `atlas-` khác phiên bản của nó.
- Chỉ lưu dữ liệu học trên máy, không lưu ảnh hay âm thanh vào localStorage.

## Dữ liệu ATLAS mới (`atlas-academy-state` v1)

Lưu trên máy dưới khoá `atlas_academy_state_v1`, dạng `{schema, version, savedAt, state}`.

```
state = {
  schema: "atlas-academy-state", version: 1,
  meta:     { createdAt, updatedAt, migratedFrom },
  profile:  { name, minutesPerDay, goal },
  plan:     { focusAcademy, legacyFocus, outcome, reviewDate, evidence },
  learning: { completions[], reviews[], attempts[], entryAssessment },
  evidence: { commitments[] },          // dự đoán và phép thử: bằng chứng "Áp dụng"
  projects: [],                         // Project Lab
  vault:    { notes[] },                // Knowledge Vault
  finance:  { assets[], debts[] },      // công cụ tài sản ròng
  journal:  { "YYYY-MM-DD": { minutes, understand, note, firstOpen } },
  unsorted: []                          // dữ liệu cũ không rõ loại: giữ lại, không bỏ
}
```

- Mọi mốc giờ là chuỗi ISO có `+07:00` (`ATLAS.vnIso`). Ngày dạng `YYYY-MM-DD` theo giờ Việt Nam (`ATLAS.vnDay`).
- `ATLAS.normalizeState` điền phần thiếu, bỏ mục hỏng có ghi lại, chạy lại nhiều lần ra cùng kết quả.
- Phase 4–6 sẽ thêm sổ lỗi sai, thẻ ôn theo khái niệm, bằng chứng năng lực, mốc dự án. Mỗi lần đổi cấu trúc: tăng `version` và viết hàm chuyển kèm test.

## Nội dung (`atlas-content`)

```
{ schema: "atlas-content", version, updated,
  levels[5], competencies[6],
  academies[7]: { id, no, code, name, vi, goal, notice?, branches[], levels{5 cấp: [{id, evidence, text}]}, projects[] },
  crossProjects[], legacyLessons[26], legacyFocusMap, features[] }
```

Phase 3 thêm `modules[]` và `lessons[]`:

- Mỗi bài có `id` cố định và `version`. Sửa nội dung thì tăng `version`, không đổi `id`; lịch sử học ghi `lessonId` kèm `version` đã học.
- Nguồn: `{title, author hoặc tổ chức, url, published nếu có, accessed, type}` với `type` là primary, secondary, opinion hoặc hypothesis. Thông tin chưa xác minh phải ghi rõ. Không bịa trích dẫn.
- Nội dung dễ cũ (công cụ AI, công nghệ, luật, số liệu tài chính) ghi ngày cập nhật.

## Máy chủ Cloudflare (Worker + D1)

- D1 `atlas-academy` (APAC) đã tạo 30/12/2026, đã chạy `worker/migrations/0001_init.sql`: `users` (mật khẩu băm PBKDF2-SHA256 100.000 vòng), `sessions` (chỉ SHA-256 của token, hết hạn 30 ngày), `mentor_usage` (lượt theo ngày giờ VN), `auth_attempts` (chặn đoán mật khẩu: 10 lần/15 phút mỗi email; tạo tài khoản 5 lần/giờ mỗi IP).
- Gỡ: `worker/rollback/0001_init_down.sql` (xoá mọi tài khoản).
- Chỉ email trong Secret `SIGNUP_EMAILS` được tạo tài khoản (`*` = mở cho mọi người). Không có đăng nhập ẩn danh.
- Đếm lượt nguyên tử: `INSERT … ON CONFLICT DO UPDATE … WHERE requests < limit RETURNING`; Claude lỗi thì hoàn lượt.
- Đồng bộ dữ liệu học chưa làm; `supabase/migrations/20261125_academy_state.sql` là bản thiết kế cũ (một dòng JSON mỗi người, lịch sử 60 bản, bản cũ không ghi đè bản mới), sẽ viết lại cho D1.

## AI Mentor (Phase 5: code xong, chờ anh Han deploy Worker theo `docs/PHASE5_SETUP.md`)

Luồng: app → Worker `POST /mentor` (kèm token phiên) → tìm người dùng từ SHA-256 của token → lấy một lượt trong `mentor_usage` → dựng ngữ cảnh từ dữ liệu trình duyệt gửi (bài, ý chính, tối đa 5 lỗi sai; không gửi tên hay email) → gọi Claude (`worker/src/lib.ts`) → trả lời một lần (không stream). Không lưu hội thoại trên máy chủ.

- **Lớp nhà cung cấp:** `app.ts` nhận hàm `callClaude(params)` từ `index.ts` (SDK chính thức `@anthropic-ai/sdk`), nên test thay bằng Claude giả được. Đổi nhà cung cấp thì thay hàm này, app không đổi.
- **Model:** mặc định `claude-opus-5-6` (cần tài khoản Console lưu dữ liệu 30 ngày; tài khoản ZDR dùng `claude-opus-5-5`), đặt trong biến môi trường `MENTOR_MODEL` để đổi không cần sửa code. Đổi sang model rẻ hơn là quyết định của anh Han.
- **Effort:** Opus 5.5 không tắt được thinking và effort mặc định là `medium`, nên đặt rõ theo chế độ (gợi ý ban đầu: hỏi nhanh và ELI10 `low`; Socratic, Review Mistakes `medium`; Deep Dive, Examiner, Project Coach `high`). Đo trên câu hỏi thật ở Phase 5 rồi mới chốt.
- **An toàn khi model từ chối:** bật server-side fallback (`fallbacks: "default"`) như hàm `grade` của ATLAS-Hoc đang làm; luôn kiểm tra `stop_reason` trước khi đọc nội dung. Không prefill, không ép `tool_choice`.
- **Prompt caching:** phần hệ thống cố định (vai trò, luật chung, chế độ) đặt đầu và đánh dấu cache; ngữ cảnh người học (bài, cấp, lỗi gần đây) đặt sau; không chèn giờ hiện tại vào phần cố định. Đổi chế độ giữa hội thoại bằng system message chèn giữa hội thoại để không mất cache. Theo dõi `cache_read_input_tokens`.
- **6 chế độ:** Socratic Tutor, Explain Like I'm 10, Deep Dive, Project Coach, Examiner (chấm bằng structured output theo tiêu chí), Review Mistakes.
- **Giới hạn:** mỗi tin tối đa 4.000 ký tự, chỉ gửi kèm một số tin gần nhất, giới hạn lượt mỗi ngày mỗi người (cấu hình trong bảng), chưa nhận tệp tải lên.
- **Trung thực:** Mentor tách rõ điều đã biết, điều suy luận, điều chưa chắc; dùng nguồn ngoài thì ghi nguồn và ngày truy cập; không tra được thì nói thẳng là không tra được. Gợi ý từng bước khi người học bị kẹt, không làm hộ cả bài ngay.
- Chưa cấu hình thì hiện đúng trạng thái "AI Mentor chưa bật", không giả lập câu trả lời.
- Log không chứa khoá API, mật khẩu hay nội dung riêng tư không cần thiết.

## Bảo mật

- [x] Không có khoá bí mật phía trình duyệt (Phase 1 không gọi mạng nào).
- [x] Trang Phase 1 chỉ đọc; test chặn hàm ghi và xoá trong `atlas-ui`.
- [x] Phase 5: đăng nhập trên Worker, không tin `user_id` từ trình duyệt, mật khẩu và token chỉ lưu bản băm, khoá Claude trong Secrets.
- [ ] Đồng bộ: mỗi người chỉ đọc/ghi dữ liệu của mình (lọc theo người dùng lấy từ token), kiểm tra dữ liệu trước khi ghi.
- [ ] Phase 5: Edge Function kiểm tra JWT, rate limit, giới hạn độ dài, khoá Claude trong secrets, CORS chỉ cho phép địa chỉ của app.
- [ ] Phase 7: soát bảo mật toàn bộ, xuất và xoá dữ liệu cá nhân, kế hoạch sao lưu và khôi phục.

## Kiểm thử và CI

- `node tools/es5-check.mjs`: parse mọi khối script của `next.html` bằng acorn ở chế độ ES5, kiểm tra khối JSON, chặn `type="module"` và các hàm chỉ có trên iOS mới (`structuredClone`, `.at()`, `replaceAll`…).
- `node --test tools/test/*.test.mjs`: luật nội dung (đúng 7 học viện, đủ 5 cấp, không có học ngoại ngữ, bảng tính năng khớp tài liệu) và lõi (giờ VN, chỉ đọc, chuyển dữ liệu, sao lưu, không ghi đè).
- `.github/workflows/check.yml` chạy hai lệnh trên mỗi lần đẩy code.
- `node tools/browser-check.mjs`: mở `next.html` bằng Chromium ở cỡ iPad dọc, iPad ngang, iPhone; có và không có dữ liệu cũ; kiểm tra khoá cũ không đổi và không có lỗi console.
