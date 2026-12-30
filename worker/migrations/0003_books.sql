-- Bản dịch tiếng Việt của giáo trình mở đọc trong app (30/12/2026). Chỉ THÊM bảng mới. Chạy lại nhiều lần không lỗi.
-- Gỡ: worker/rollback/0003_books_down.sql. Sao lưu trước khi gỡ: npx wrangler d1 export atlas-academy --remote --output=sao-luu.sql
-- Bản dịch dùng chung cho mọi tài khoản, khoá là mã băm SHA-256 của đoạn tiếng Anh gốc (máy chủ đã kiểm đoạn có trong giáo trình).

CREATE TABLE IF NOT EXISTS book_vi (
  hash       TEXT PRIMARY KEY,
  vi         TEXT NOT NULL,
  model      TEXT NOT NULL,
  chars      INTEGER NOT NULL,              -- độ dài đoạn tiếng Anh
  created_at TEXT NOT NULL                  -- ISO giờ VN (+07:00)
);

-- Hạn mức số lần gọi dịch mỗi ngày (giờ VN) cho mỗi tài khoản
CREATE TABLE IF NOT EXISTS translate_usage (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day     TEXT NOT NULL,
  calls   INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
