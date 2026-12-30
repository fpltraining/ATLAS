# Phase 5: bật đăng nhập và AI Mentor (Cloudflare)

Anh Han chốt 30/12/2026: phần máy chủ chạy trên **Cloudflare Workers + D1**, không dùng Supabase. App vẫn để trên GitHub Pages.

Phần đã có:

- `worker/`: Worker `atlas-academy`.
  - Đăng nhập bằng email và mật khẩu. Mật khẩu chỉ lưu bản băm PBKDF2, token phiên chỉ lưu bản băm SHA-256, phiên dùng được 30 ngày.
  - Sai mật khẩu 10 lần thì khoá 15 phút.
  - AI Mentor có 6 chế độ, giới hạn lượt hỏi mỗi ngày theo giờ VN, lượt bị trừ sẽ được hoàn nếu Claude lỗi.
  - Có test chạy thật trên SQLite và đã chạy thử bằng `wrangler dev`.
- **D1 `atlas-academy`**: em đã tạo ngày 30/12/2026 trên tài khoản Cloudflare của anh (vùng APAC) và đã chạy `worker/migrations/0001_init.sql`. Id đã điền sẵn trong `worker/wrangler.toml`.
  - Gỡ: `worker/rollback/0001_init_down.sql`. Lệnh này xoá mọi tài khoản.
- **`next.html`**: trang `#/mentor` và hộp "Tài khoản" ở `#/settings`. Khi chưa có địa chỉ Worker, trang chỉ báo "AI Mentor chưa bật".

Máy chủ không lưu nội dung câu hỏi hay câu trả lời, chỉ lưu số lượt đã hỏi. Muốn giữ câu trả lời thì bấm "Lưu vào Vault" (lưu trên máy).

Anh còn làm 4 bước, **chỉ bấm trên web**, không cần Terminal, khoảng 15 phút.

## Bước 1. Lấy khoá Claude (5 phút)

1. Vào https://platform.claude.com, đăng nhập.
2. Bấm **API Keys** → **Create Key** → đặt tên `atlas` → **Create**.
3. Bấm copy khoá (bắt đầu bằng `sk-ant-`). Dán tạm vào Ghi chú trên máy. Khoá chỉ hiện một lần.
4. Nếu Console đòi nạp tiền: vào **Billing**, nạp ít thôi (ví dụ 5–10 USD).

Đừng gửi khoá này cho ai, kể cả em.

## Bước 2. Cho Cloudflare lấy code từ GitHub (5 phút)

1. Vào https://dash.cloudflare.com → menu trái **Workers & Pages** (có thể nằm trong **Compute**).
2. Bấm **Create** → **Import a repository** (hoặc "Connect to Git").
3. Lần đầu, Cloudflare xin quyền GitHub: chọn tài khoản `fpltraining`, cho phép repo `atlas`.
4. Chọn repo **atlas**, rồi điền:
   - **Project name**: `atlas-academy` (phải đúng tên này)
   - **Branch**: `claude/happy-allen-qm16ke`
   - **Root directory** (mở mục Advanced nếu không thấy): `worker`
   - Các ô khác để nguyên.
5. Bấm **Deploy**. Chờ 1–2 phút tới khi thấy **Success**.

## Bước 3. Dán khoá vào Cloudflare (3 phút)

Trong trang Worker `atlas-academy` vừa tạo → **Settings** → **Variables and Secrets** → **Add**. Thêm 2 dòng, mỗi dòng chọn loại **Secret**:

| Tên (gõ đúng y hệt) | Giá trị |
|---|---|
| `ANTHROPIC_API_KEY` | khoá Claude ở bước 1 |
| `SIGNUP_EMAILS` | email anh dùng để đăng nhập ATLAS |

Bấm **Deploy** (hoặc **Save**).

## Bước 4. Gửi em địa chỉ (1 phút)

Ở trang Worker, chỗ **Domains & Routes** (hoặc ngay đầu trang) có địa chỉ dạng `https://atlas-academy.<tên-anh>.workers.dev`.

- Bấm thử: thêm `/health` vào cuối địa chỉ, phải thấy `{"ok":true}`.
- Copy địa chỉ gửi em. Địa chỉ này công khai, gửi chat được. Em điền vào app và đẩy code.

Lần sau em sửa code Worker, Cloudflare tự cập nhật, anh không phải làm lại.

## Thử

1. Mở `next.html#/settings`, mục **Tài khoản** → **Tạo tài khoản** bằng email đã khai trong `SIGNUP_EMAILS`.
2. Mở một bài, bấm **Hỏi AI Mentor về bài này**, hỏi một câu. Thử cả 6 chế độ.
3. Xem số lượt: Cloudflare Dashboard → **Storage & Databases → D1 → atlas-academy → Console**, chạy `SELECT day, requests FROM mentor_usage;`

### Lỗi thường gặp

| Thấy | Sửa |
|---|---|
| "AI Mentor chưa bật" | Bước 4 |
| "Email này chưa được mở đăng ký" | Bước 3, đặt lại `SIGNUP_EMAILS` |
| "Khoá Claude trên máy chủ chưa đúng" | Bước 1 và 3, đặt lại `ANTHROPIC_API_KEY` |
| "Không kết nối được máy chủ" | Worker chưa lên (bước 2), hoặc chụp màn hình gửi em |
| "Hôm nay đã dùng hết … lượt" | Chờ sang ngày (giờ VN) hoặc tăng `MENTOR_DAILY_LIMIT` |

Log chỉ ghi chế độ, model, số token và lý do dừng. Không ghi khoá, email, mật khẩu hay nội dung câu hỏi.

## Sau khi chạy được

Báo em để:

- chuyển "AI Mentor" sang **Hoạt động thật**;
- làm tiếp đồng bộ dữ liệu học lên D1 (có sao lưu và test trước).

`supabase/migrations/20261125_academy_state.sql` là bản viết sẵn cho Supabase, chưa từng chạy; khi làm đồng bộ trên D1 sẽ thay bằng migration D1.

## Phụ lục: cách dùng Terminal (không bắt buộc)

Trong thư mục `atlas/worker`: `npm install`, `npx wrangler login`, `npx wrangler deploy`, rồi `npx wrangler secret put ANTHROPIC_API_KEY` và `npx wrangler secret put SIGNUP_EMAILS`.

## Đồng bộ dữ liệu học (30/12/2026)

Bảng mới: `worker/migrations/0002_sync.sql` (`learning_state`: mỗi tài khoản một bản; `learning_backups`: tối đa 10 bản cũ).
Chỉ thêm bảng, không đổi bảng cũ. Gỡ: `worker/rollback/0002_sync_down.sql`.

Sao lưu D1 trước khi gỡ hoặc sửa:

```bash
npx wrangler d1 export atlas-academy --remote --output=sao-luu.sql
```

Chạy bảng mới (đã chạy trên D1 thật ngày 30/12/2026):

```bash
npx wrangler d1 execute atlas-academy --remote --file=migrations/0002_sync.sql
```

Địa chỉ (đều cần token phiên; tài khoản lấy từ token, không từ dữ liệu gửi lên):
- `GET /sync`: bản hiện có `{ rev, data, updated_at }` hoặc `{ rev: 0, data: null }`.
- `PUT /sync` `{ baseRev, data, override? }`: ghi nếu `baseRev` đúng bản đang có, lệch thì 409. Bản bị thay được giữ lại mỗi 6 giờ một lần, hoặc ngay khi người dùng chọn "Dùng bản trên máy này".
- `POST /sync/backup` `{ baseRev: 0, data }`: giữ bản trên máy trước khi người dùng chọn lấy bản máy chủ.
- `DELETE /sync`: xoá dữ liệu học và các bản lưu của tài khoản (nút trong Hồ sơ).
Giới hạn 1,5 MB mỗi bản.
