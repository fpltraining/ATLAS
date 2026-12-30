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

Anh còn làm 4 bước, khoảng 15–20 phút.

## Bước 1. Lấy khoá Claude

1. https://platform.claude.com → **API Keys → Create Key**, đặt tên `atlas-mentor`. Đây là tài khoản Claude Console, khác gói claude.ai, và cần nạp tiền hoặc gắn thẻ.
2. Copy khoá (bắt đầu bằng `sk-ant-`). Khoá chỉ hiện một lần.
3. **Không** dán khoá vào chat, vào `next.html` hay lên GitHub.
4. Nên đặt giới hạn chi tiêu tháng: **Settings → Limits**, ví dụ 10–20 USD.

## Bước 2. Đăng nhập Cloudflare trên máy

Cần Node.js 20 trở lên. Mở Terminal ở thư mục `atlas/worker` (nhánh `claude/happy-allen-qm16ke`):

```bash
npm install
```

```bash
npx wrangler login
```

## Bước 3. Đặt Secrets rồi đưa Worker lên

Khoá Claude: chạy lệnh, rồi dán khoá khi được hỏi.

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

Email được tạo tài khoản: dán email của anh khi được hỏi. Nhiều email thì cách nhau bằng dấu phẩy.

```bash
npx wrangler secret put SIGNUP_EMAILS
```

Đưa Worker lên:

```bash
npx wrangler deploy
```

Lần đầu, wrangler có thể hỏi tạo subdomain `workers.dev`: chọn một tên bất kỳ. Xong lệnh, wrangler in ra địa chỉ dạng `https://atlas-academy.<tên>.workers.dev`. Mở `<địa chỉ>/health` phải thấy `{"ok":true}`.

Nếu lệnh `secret put` báo Worker chưa tồn tại: chạy `npx wrangler deploy` trước, rồi đặt Secrets sau.

### Tuỳ chọn (sửa `[vars]` trong `worker/wrangler.toml` rồi deploy lại)

| Tên | Mặc định | Ý nghĩa |
|---|---|---|
| `MENTOR_DAILY_LIMIT` | `30` | Số lượt hỏi mỗi người mỗi ngày (giờ VN), từ 1 đến 500 |
| `MENTOR_MODEL` | `claude-opus-5-6` | Model Claude. Opus 5.6 cần tài khoản Console lưu dữ liệu 30 ngày (mặc định là vậy). Nếu tài khoản bật không lưu dữ liệu (ZDR) thì đặt `claude-opus-5-5` |
| `MENTOR_MAX_TOKENS` | `8000` | Độ dài tối đa một câu trả lời, từ 1000 đến 16000 |
| `ALLOWED_ORIGINS` | `https://fpltraining.github.io` | Trang được gọi máy chủ. Thử trên máy thì thêm `,http://localhost:8000` |

Đổi model rẻ hơn hay tăng giới hạn lượt là quyết định của anh. Mỗi lượt hỏi tính tiền theo token ở Claude Console.

## Bước 4. Điền địa chỉ Worker vào next.html

Gửi em địa chỉ `https://atlas-academy.<tên>.workers.dev` (địa chỉ này công khai, gửi chat được), em điền và đẩy code. Hoặc anh tự sửa khối `atlas-config` đầu `next.html`:

```js
var ATLAS_CONFIG = {
  apiBase: 'https://atlas-academy.<tên>.workers.dev'
};
```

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
| "Không kết nối được máy chủ" | Worker chưa lên, hoặc trang không có trong `ALLOWED_ORIGINS`. Xem log bằng `npx wrangler tail` |
| "Hôm nay đã dùng hết … lượt" | Chờ sang ngày (giờ VN) hoặc tăng `MENTOR_DAILY_LIMIT` |

Log chỉ ghi chế độ, model, số token và lý do dừng. Không ghi khoá, email, mật khẩu hay nội dung câu hỏi.

## Sau khi chạy được

Báo em để:

- chuyển "AI Mentor" sang **Hoạt động thật**;
- làm tiếp đồng bộ dữ liệu học lên D1 (có sao lưu và test trước).

`supabase/migrations/20261125_academy_state.sql` là bản viết sẵn cho Supabase, chưa từng chạy; khi làm đồng bộ trên D1 sẽ thay bằng migration D1.
