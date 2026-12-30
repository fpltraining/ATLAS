-- GỠ bản dịch giáo trình, ngược với worker/migrations/0003_books.sql. Không đụng tài khoản, phiên, dữ liệu học.
-- CẢNH BÁO: mất các bản dịch đã lưu (dịch lại được, tốn lượt gọi Claude). Sao lưu trước: npx wrangler d1 export atlas-academy --remote --output=sao-luu.sql
DROP TABLE IF EXISTS translate_usage;
DROP TABLE IF EXISTS book_vi;
