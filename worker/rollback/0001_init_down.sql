-- GỠ toàn bộ bảng ATLAS trên D1, ngược với worker/migrations/0001_init.sql.
-- CẢNH BÁO: xoá mọi tài khoản và phiên đăng nhập. Dữ liệu học trên máy người dùng không bị ảnh hưởng.
DROP TABLE IF EXISTS auth_attempts;
DROP TABLE IF EXISTS mentor_usage;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
