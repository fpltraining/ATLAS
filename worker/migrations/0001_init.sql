-- ATLAS trên Cloudflare D1: tài khoản, phiên đăng nhập, đếm lượt AI Mentor, chặn đoán mật khẩu.
-- Gỡ: worker/rollback/0001_init_down.sql. Chạy lại nhiều lần không lỗi.
-- Không lưu mật khẩu gốc (chỉ bản băm PBKDF2), không lưu token gốc (chỉ SHA-256), không lưu nội dung hỏi Mentor.

CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,          -- chữ thường
  pw_hash    TEXT NOT NULL,                 -- base64 PBKDF2-SHA256
  pw_salt    TEXT NOT NULL,
  pw_iter    INTEGER NOT NULL,
  created_at TEXT NOT NULL                  -- ISO giờ VN (+07:00)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,              -- SHA-256 của token, token gốc chỉ nằm trên máy người dùng
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at INTEGER NOT NULL               -- ms
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS mentor_usage (
  user_id  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day      TEXT NOT NULL,                   -- YYYY-MM-DD theo giờ VN
  requests INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS auth_attempts (
  key          TEXT PRIMARY KEY,            -- 'login:<email>' hoặc 'signup:<ip>'
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL             -- ms
);
