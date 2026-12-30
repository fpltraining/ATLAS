-- Đồng bộ dữ liệu học (30/12/2026). Chỉ THÊM bảng mới, không đổi bảng cũ. Chạy lại nhiều lần không lỗi.
-- Gỡ: worker/rollback/0002_sync_down.sql. Sao lưu trước khi gỡ: npx wrangler d1 export atlas-academy --remote --output=sao-luu.sql
-- Mỗi tài khoản một bản dữ liệu học (JSON giống file sao lưu của app). Người dùng lấy từ token phiên, không từ trình duyệt.

CREATE TABLE IF NOT EXISTS learning_state (
  user_id    TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  rev        INTEGER NOT NULL,              -- tăng 1 mỗi lần ghi; máy gửi kèm rev đang có để không ghi đè bản mới hơn
  data       TEXT NOT NULL,                 -- JSON atlas-academy-export
  bytes      INTEGER NOT NULL,
  updated_at TEXT NOT NULL,                 -- ISO giờ VN (+07:00)
  updated_ms INTEGER NOT NULL
);

-- Bản cũ được giữ lại khi bị thay (tối đa 10 bản mỗi tài khoản) để không mất dữ liệu.
CREATE TABLE IF NOT EXISTS learning_backups (
  id       INTEGER PRIMARY KEY,               -- tăng dần (rowid)
  user_id  TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  rev      INTEGER NOT NULL,
  data     TEXT NOT NULL,
  bytes    INTEGER NOT NULL,
  reason   TEXT NOT NULL,                   -- 'periodic' | 'override' | 'device'
  saved_at TEXT NOT NULL,
  saved_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS learning_backups_user ON learning_backups (user_id, id);
