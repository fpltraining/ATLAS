# Phase 5: bật đăng nhập và AI Mentor

Hướng dẫn cho anh Han làm trên máy tính, khoảng 30–45 phút. Code đã có sẵn trong repo:

- `supabase/migrations/20261230_mentor_usage.sql`: bảng đếm lượt hỏi mỗi ngày (giờ VN). Gỡ bằng `supabase/rollback/20261230_mentor_usage_down.sql`.
- `supabase/functions/mentor/`: Edge Function gọi Claude. Khoá Claude chỉ nằm trong Secrets của Supabase.
- `next.html`: trang `#/mentor`, hộp "Tài khoản" ở `#/settings`. Khi chưa cấu hình, trang chỉ báo "AI Mentor chưa bật" và không giả lập câu trả lời.

Máy chủ **không lưu nội dung** câu hỏi hay câu trả lời, chỉ lưu số lượt đã hỏi. Muốn giữ câu trả lời thì bấm "Lưu vào Vault" (lưu trên máy).

## Bước 0. Chuẩn bị

- Tài khoản Supabase (đăng nhập bằng GitHub được).
- Tài khoản Claude Console (https://platform.claude.com), đã nạp tiền hoặc gắn thẻ. Đây là tài khoản riêng, khác gói claude.ai.
- Node.js 20 trở lên (để chạy `npx supabase`).
- Repo `fpltraining/atlas` trên máy, ở nhánh `claude/happy-allen-qm16ke`.

## Bước 1. Tạo project Supabase riêng cho ATLAS

Nên tách khỏi project của ConnectLife/ATLAS-Hoc để dữ liệu và hạn mức không lẫn nhau.

1. supabase.com → **New project**. Tên: `atlas-academy`. Region: **Southeast Asia (Singapore)**. Đặt mật khẩu database và cất kỹ.
2. Chờ project tạo xong (1–2 phút).
3. Ghi lại **Project ref**: là đoạn chữ trong địa chỉ `https://supabase.com/dashboard/project/<project-ref>`.

Gói miễn phí chỉ cho 2 project đang chạy. Nếu đã đủ 2, nói em: SQL của ATLAS chạy chung project cũ cũng được, vì không đụng bảng của app khác.

## Bước 2. Bật đăng nhập bằng email

Dashboard → **Authentication**:

1. **Sign In / Providers → Email**: bật. Chọn có bắt xác nhận email hay không:
   - Bật **Confirm email** thì an toàn hơn, nhưng tạo tài khoản xong phải mở thư xác nhận rồi mới đăng nhập được.
   - Chỉ anh dùng thì tắt cũng được.
2. **URL Configuration → Site URL**: `https://fpltraining.github.io/atlas/next.html`
3. Đăng nhập ẩn danh (Anonymous sign-ins): để **tắt**. ATLAS mới không dùng kiểu này.

## Bước 3. Chạy SQL đếm lượt

Dashboard → **SQL Editor → New query**. Dán toàn bộ `supabase/migrations/20261230_mentor_usage.sql` rồi bấm **Run**. Chạy lại lần nữa cũng không lỗi.

Kiểm tra: **Table Editor** có bảng `academy_mentor_usage`, có biểu tượng khoá (RLS bật).

Muốn gỡ: chạy `supabase/rollback/20261230_mentor_usage_down.sql`. Chỉ mất số lượt đã dùng.

SQL đồng bộ dữ liệu học (`20261125_academy_state.sql`) **chưa cần chạy**: phần đồng bộ chưa làm xong.

## Bước 4. Lấy khoá Claude

1. https://platform.claude.com → **API Keys → Create Key**. Đặt tên `atlas-mentor`.
2. Copy khoá (bắt đầu bằng `sk-ant-`). Khoá chỉ hiện một lần.
3. **Không** dán khoá vào chat, vào `next.html` hay commit lên GitHub. Khoá chỉ đi vào Secrets ở bước 5.
4. Nên đặt giới hạn chi tiêu tháng trong Console (**Settings → Limits**), ví dụ 10–20 USD.

## Bước 5. Đưa Edge Function lên

Mở Terminal ở thư mục repo `atlas`:

```bash
npx supabase@latest login
```

```bash
npx supabase@latest link --project-ref <project-ref>
```

Đặt khoá Claude vào Secrets. Dán khoá thật vào thay `sk-ant-...`:

```bash
npx supabase@latest secrets set ANTHROPIC_API_KEY=sk-ant-...
```

Không thích gõ khoá vào Terminal thì làm trên web: Dashboard → **Edge Functions → Secrets → Add new secret**, tên `ANTHROPIC_API_KEY`.

Đưa function lên. Mặc định function bắt người gọi phải đăng nhập (JWT):

```bash
npx supabase@latest functions deploy mentor
```

### Tuỳ chọn (Secrets, không bắt buộc)

| Tên | Mặc định | Ý nghĩa |
|---|---|---|
| `MENTOR_DAILY_LIMIT` | `30` | Số lượt hỏi mỗi người mỗi ngày (theo giờ VN), từ 1 đến 500 |
| `MENTOR_MODEL` | `claude-opus-5-6` | Model Claude. Opus 5.6 cần tài khoản Console để lưu dữ liệu 30 ngày (mặc định là vậy). Nếu tài khoản đã bật không lưu dữ liệu (ZDR), đặt `claude-opus-5-5` |
| `MENTOR_MAX_TOKENS` | `8000` | Độ dài tối đa một câu trả lời, từ 1000 đến 16000 |
| `MENTOR_ALLOWED_ORIGINS` | `https://fpltraining.github.io` | Trang web được gọi Mentor, cách nhau bằng dấu phẩy. Thử trên máy thì thêm `http://localhost:8000` |

Đổi model rẻ hơn hay tăng giới hạn lượt là quyết định của anh. Mỗi lượt hỏi được tính tiền theo token ở Claude Console.

## Bước 6. Điền cấu hình công khai vào next.html

Dashboard → **Project Settings → API Keys**:

- **Project URL**: `https://<project-ref>.supabase.co`
- **Publishable key** (`sb_publishable_...`), hoặc **anon** ở mục khoá cũ. Đây là khoá công khai, để trong app được vì bảng đã bật RLS.
- **Không bao giờ** dùng khoá `service_role` hay `sb_secret_...`.

Sửa khối `atlas-config` đầu `next.html`:

```js
var ATLAS_CONFIG = {
  supabaseUrl: 'https://<project-ref>.supabase.co',
  supabaseAnonKey: 'sb_publishable_...',
  mentorFunction: 'mentor'
};
```

Hoặc gửi em 2 giá trị này (đều là giá trị công khai), em điền và đẩy code.

## Bước 7. Thử

1. Mở `next.html#/settings`, mục **Tài khoản** → **Tạo tài khoản**, rồi **Đăng nhập**. Nếu bật Confirm email ở bước 2 thì xác nhận email trước.
2. Mở một bài, bấm **Hỏi AI Mentor về bài này**, hỏi một câu.
3. Thử cả 6 chế độ: Gợi mở, Dễ hiểu, Đào sâu, Dự án, Giám khảo, Ôn lỗi sai.
4. Kiểm tra số lượt: SQL Editor chạy `select * from public.academy_mentor_usage;`

### Lỗi thường gặp

| Thấy | Nguyên nhân | Sửa |
|---|---|---|
| "AI Mentor chưa bật" | `atlas-config` còn trống | Bước 6 |
| "Sai email hoặc mật khẩu" / "Email chưa xác nhận" | Đăng nhập | Bước 2, mở thư xác nhận |
| "Chưa kiểm tra được hạn mức" | Chưa chạy SQL | Bước 3 |
| "Khoá Claude trên máy chủ chưa đúng" | Secret sai hoặc thiếu | Bước 4–5, đặt lại `ANTHROPIC_API_KEY` |
| "Không kết nối được Mentor" | Function chưa lên, hoặc trang không nằm trong `MENTOR_ALLOWED_ORIGINS` | Bước 5; xem Dashboard → Edge Functions → mentor → Logs |
| "Hôm nay đã dùng hết … lượt" | Chạm giới hạn ngày | Chờ sang ngày (giờ VN) hoặc tăng `MENTOR_DAILY_LIMIT` |

Log của function chỉ ghi chế độ, model, số token và lý do dừng. Không ghi khoá, email hay nội dung câu hỏi.

## Sau khi chạy được

Báo em để:

- chuyển trạng thái "AI Mentor" sang **Hoạt động thật** trong `atlas-content`;
- làm tiếp đồng bộ dữ liệu học lên mây (chạy `20261125_academy_state.sql`, có sao lưu và test trước).

Em cũng có kết nối Supabase trong phiên làm việc này. Nếu anh muốn, em chạy bước 3 và bước 5 thay anh, sau khi anh xác nhận project. Riêng khoá Claude thì anh tự dán vào Secrets (bước 4–5), em không nhận khoá qua chat.

## Nếu Supabase không làm được: phương án Cloudflare

Anh Han đồng ý (30/12/2026): nếu Supabase vướng, có thể chạy phần gọi Claude bằng **Cloudflare Worker**. Khi đó:

- Đăng nhập vẫn nên dùng Supabase Auth (bước 1–2): Worker kiểm tra JWT của Supabase, không tự làm hệ thống tài khoản riêng.
- Khoá Claude để trong Secrets của Worker (`wrangler secret put ANTHROPIC_API_KEY`), không bao giờ xuống trình duyệt.
- Đếm lượt dùng Cloudflare KV hoặc D1 thay cho bảng `academy_mentor_usage`.
- Logic trong `supabase/functions/mentor/lib.ts` (chế độ, kiểm tra yêu cầu, prompt, đọc kết quả) dùng lại nguyên, chỉ thay phần vỏ `index.ts`.
- GitHub Pages vẫn giữ nguyên làm nơi host app; Cloudflare chỉ chạy phần máy chủ của Mentor.

Báo em nếu cần chuyển, em viết bản Worker kèm hướng dẫn riêng.
