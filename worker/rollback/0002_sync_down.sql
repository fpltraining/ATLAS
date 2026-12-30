-- GỠ đồng bộ dữ liệu học, ngược với worker/migrations/0002_sync.sql. Không đụng tài khoản, phiên, lượt Mentor.
-- CẢNH BÁO: xoá bản dữ liệu học trên máy chủ. Dữ liệu trên máy người dùng không bị ảnh hưởng.
-- Sao lưu trước: npx wrangler d1 export atlas-academy --remote --output=sao-luu.sql
DROP INDEX IF EXISTS learning_backups_user;
DROP TABLE IF EXISTS learning_backups;
DROP TABLE IF EXISTS learning_state;
